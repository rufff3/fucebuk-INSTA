import imaplib
import email
import email.utils
import html
from datetime import datetime, timezone
from email.header import decode_header
import re
import json
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

def decode_mime_words(header_value):
    if not header_value:
        return ""
    decoded_fragments = decode_header(header_value)
    text = ""
    for fragment, encoding in decoded_fragments:
        if isinstance(fragment, bytes):
            text += fragment.decode(encoding or "utf-8", errors="ignore")
        else:
            text += str(fragment)
    return text

def strip_html_tags(raw_html):
    if not raw_html:
        return ""
    cleaned = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", raw_html, flags=re.IGNORECASE | re.DOTALL)
    cleaned = re.sub(r"<[^>]+>", " ", cleaned)
    cleaned = html.unescape(cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()

def extract_otp_from_text(text):
    if not text:
        return None
    meta_match = re.search(
        r"(?:Confirmation|Verification|Security|One-time|Kode\s+konfirmasi|Kode\s+verifikasi|Kode\s+keamanan)\s*(?:code)?[:\s]*(\d{6,8})",
        text,
        re.IGNORECASE
    )
    if meta_match:
        return meta_match.group(1)

    html_block = re.search(r"letter-spacing:\s*2px;[^>]*>\s*(\d{6,8})\s*<", text, re.IGNORECASE)
    if html_block:
        return html_block.group(1)

    six_digit = re.search(r"(?<!#)\b(\d{6})\b", text)
    if six_digit:
        return six_digit.group(1)
    return None

def extract_otp_from_message(msg):
    subject = decode_mime_words(msg.get("Subject", ""))
    otp = extract_otp_from_text(subject)
    if otp:
        return otp

    plain_parts = []
    html_parts = []

    if msg.is_multipart():
        for part in msg.walk():
            ctype = part.get_content_type()
            if ctype == "text/plain":
                p = part.get_payload(decode=True)
                if p:
                    charset = part.get_content_charset() or "utf-8"
                    plain_parts.append(p.decode(charset, errors="ignore"))
            elif ctype == "text/html":
                p = part.get_payload(decode=True)
                if p:
                    charset = part.get_content_charset() or "utf-8"
                    html_parts.append(p.decode(charset, errors="ignore"))
    else:
        p = msg.get_payload(decode=True)
        if p:
            charset = msg.get_content_charset() or "utf-8"
            decoded = p.decode(charset, errors="ignore")
            if msg.get_content_type() == "text/html":
                html_parts.append(decoded)
            else:
                plain_parts.append(decoded)

    if plain_parts:
        otp = extract_otp_from_text(" ".join(plain_parts))
        if otp:
            return otp

    if html_parts:
        raw_html = " ".join(html_parts)
        otp = extract_otp_from_text(strip_html_tags(raw_html))
        if not otp:
            otp = extract_otp_from_text(raw_html)
        if otp:
            return otp

    return None

def normalize_gmail_address(addr):
    addr = (addr or "").strip().lower()
    if "@" not in addr:
        return addr
    local, domain = addr.rsplit("@", 1)
    if domain in ("gmail.com", "googlemail.com"):
        local = local.replace(".", "")
    return f"{local}@{domain}"

class GmailBridgeHandler(BaseHTTPRequestHandler):
    def _send_cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def do_OPTIONS(self):
        self.send_response(204)
        self._send_cors_headers()
        self.end_headers()

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/otp/batch":
            content_length = int(self.headers.get("Content-Length", 0))
            body = self.rfile.read(content_length)
            try:
                payload = json.loads(body.decode("utf-8"))
            except Exception:
                payload = {}

            main_email = payload.get("main", "").strip()
            app_pass = payload.get("pass", "").strip()
            target_emails = sorted(
                [e.strip().lower() for e in payload.get("targets", []) if e.strip()],
                key=len,
                reverse=True
            )

            response_data = {"success": False, "results": {}}
            mail = None

            if main_email and app_pass and target_emails:
                try:
                    mail = imaplib.IMAP4_SSL("imap.gmail.com", 993, timeout=15)
                    mail.login(main_email, app_pass)
                    mail.select("inbox")

                    status, messages = mail.uid("search", None, "ALL")
                    if status == "OK" and messages[0]:
                        all_uids = [int(x) for x in messages[0].split() if x.isdigit()]
                        recent_uids = sorted(all_uids, reverse=True)[:50]

                        if recent_uids:
                            uid_str = ",".join(str(u) for u in recent_uids)
                            status_fetch, fetch_data = mail.uid("fetch", uid_str, "(INTERNALDATE RFC822 UID)")

                            if status_fetch == "OK":
                                parsed_items = []
                                for item in fetch_data:
                                    if not isinstance(item, tuple):
                                        continue

                                    header_info = item[0].decode("utf-8", errors="ignore") if isinstance(item[0], bytes) else str(item[0])
                                    match_uid = re.search(r"\bUID\s+(\d+)", header_info, re.IGNORECASE)
                                    msg_uid = int(match_uid.group(1)) if match_uid else 0

                                    internal_dt = None
                                    match_idate = re.search(r'INTERNALDATE\s+"([^"]+)"', header_info, re.IGNORECASE)
                                    if match_idate:
                                        try:
                                            t_tuple = imaplib.Internaldate2tuple(
                                                f'INTERNALDATE "{match_idate.group(1)}"'.encode("utf-8")
                                            )
                                            if t_tuple:
                                                internal_dt = datetime.fromtimestamp(
                                                    email.utils.mktime_tz(t_tuple + (0,)) if len(t_tuple) == 9 else 0,
                                                    tz=timezone.utc
                                                )
                                        except Exception:
                                            internal_dt = None

                                    msg = email.message_from_bytes(item[1])
                                    parsed_items.append((msg_uid, msg, internal_dt))

                                # Urutkan UID secara descending agar pesan terbaru diproses terlebih dahulu
                                parsed_items.sort(key=lambda x: x[0], reverse=True)

                                for msg_uid, msg, internal_dt in parsed_items:
                                    all_receivers = (
                                        msg.get_all("Delivered-To", []) +
                                        msg.get_all("To", []) +
                                        msg.get_all("X-Original-To", [])
                                    )
                                    receiver_text = " ".join(decode_mime_words(h) for h in all_receivers).lower()
                                    receiver_addrs = [
                                        normalize_gmail_address(addr)
                                        for _, addr in email.utils.getaddresses(all_receivers)
                                        if addr
                                    ]

                                    matched_target = None
                                    for target in target_emails:
                                        if target in receiver_text or normalize_gmail_address(target) in receiver_addrs:
                                            matched_target = target
                                            break

                                    if not matched_target:
                                        continue

                                    # Lewati jika target sudah memperoleh pesan dengan UID paling baru
                                    if matched_target in response_data["results"]:
                                        continue

                                    otp = extract_otp_from_message(msg)

                                    if otp:
                                        age_seconds = 999999
                                        ref_dt = internal_dt
                                        if ref_dt is None:
                                            date_hdr = msg.get("Date")
                                            if date_hdr:
                                                try:
                                                    dt = email.utils.parsedate_to_datetime(date_hdr)
                                                    if dt.tzinfo is None:
                                                        dt = dt.replace(tzinfo=timezone.utc)
                                                    ref_dt = dt.astimezone(timezone.utc)
                                                except Exception:
                                                    ref_dt = None

                                        if ref_dt is not None:
                                            age_seconds = max(0, int((datetime.now(timezone.utc) - ref_dt).total_seconds()))

                                        response_data["results"][matched_target] = {
                                            "otp": otp,
                                            "msg_id": str(msg_uid),
                                            "age_seconds": age_seconds
                                        }

                    response_data["success"] = True
                except Exception as e:
                    response_data["error"] = str(e)
                finally:
                    if mail:
                        try:
                            mail.close()
                        except Exception:
                            pass
                        try:
                            mail.logout()
                        except Exception:
                            pass

            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self._send_cors_headers()
            self.end_headers()
            self.wfile.write(json.dumps(response_data).encode("utf-8"))
        else:
            self.send_response(404)
            self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/otp":
            params = parse_qs(parsed.query)
            target_sub_email = params.get("email", [""])[0].strip().lower()
            main_email = params.get("main", [""])[0].strip()
            app_pass = params.get("pass", [""])[0].strip()

            response_data = {"success": False, "otp": None, "msg_id": None}
            mail = None

            if main_email and app_pass:
                try:
                    mail = imaplib.IMAP4_SSL("imap.gmail.com", 993, timeout=15)
                    mail.login(main_email, app_pass)
                    mail.select("inbox")

                    status, messages = mail.uid("search", None, f'HEADER Delivered-To "{target_sub_email}"')
                    if (status != "OK" or not messages[0]) and target_sub_email:
                        status, messages = mail.uid("search", None, f'TO "{target_sub_email}"')

                    if status == "OK" and messages[0]:
                        uids = [int(x) for x in messages[0].split() if x.isdigit()]
                        if uids:
                            latest_uid = max(uids)
                            status_fetch, msg_data = mail.uid("fetch", str(latest_uid), "(RFC822 UID)")
                            if status_fetch == "OK":
                                for part in msg_data:
                                    if isinstance(part, tuple):
                                        msg = email.message_from_bytes(part[1])
                                        otp = extract_otp_from_message(msg)

                                        if otp:
                                            response_data["success"] = True
                                            response_data["otp"] = otp
                                            response_data["msg_id"] = str(latest_uid)
                    response_data["success"] = True
                except Exception as e:
                    response_data["error"] = str(e)
                finally:
                    if mail:
                        try:
                            mail.close()
                        except Exception:
                            pass
                        try:
                            mail.logout()
                        except Exception:
                            pass

            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self._send_cors_headers()
            self.end_headers()
            self.wfile.write(json.dumps(response_data).encode("utf-8"))
        else:
            self.send_response(404)
            self.end_headers()

if __name__ == "__main__":
    print("Bridge IMAP Gmail aktif di http://127.0.0.1:5000 ...")
    server = ThreadingHTTPServer(("127.0.0.1", 5000), GmailBridgeHandler)
    server.serve_forever()
