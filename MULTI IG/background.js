function buildIgtToken(dsUserId, sessionId) {
  const json = JSON.stringify({
    ds_user_id: String(dsUserId),
    sessionid: String(sessionId)
  });
  return "IGT:2:" + btoa(json);
}

function randomAndroidId() {
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(8)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return "android-" + hex;
}

async function getStableDevice() {
  const saved = await chrome.storage.local.get(["igDevice"]);
  if (saved?.igDevice?.deviceId && saved?.igDevice?.uuid && saved?.igDevice?.androidId) {
    return saved.igDevice;
  }
  const dev = {
    deviceId: crypto.randomUUID(),
    uuid: crypto.randomUUID(),
    androidId: randomAndroidId()
  };
  await chrome.storage.local.set({ igDevice: dev });
  return dev;
}

async function getIgSession() {
  const getC = async (name) => {
    const c = await chrome.cookies.get({ url: "https://www.instagram.com", name });
    return c?.value || "";
  };
  const dsUserId = await getC("ds_user_id");
  const sessionId = await getC("sessionid");
  const csrfToken = await getC("csrftoken");
  const rur = await getC("rur");
  const mid = await getC("mid");

  if (!dsUserId || !sessionId || !csrfToken) {
    throw new Error("Cookie IG (ds_user_id / sessionid / csrftoken) tidak lengkap. Pastikan sudah login di instagram.com.");
  }

  const igtToken = buildIgtToken(dsUserId, sessionId);
  const device = await getStableDevice();

  const headers = {
    "authorization": "Bearer " + igtToken,
    "ig-u-ds-user-id": dsUserId,
    "ig-intended-user-id": dsUserId,
    "x-csrftoken": csrfToken,
    "x-ig-app-id": "567067343352427",
    "x-ig-device-id": device.deviceId,
    "x-ig-android-id": device.androidId,
    "x-ig-app-locale": "en_US",
    "x-ig-device-locale": "en_US",
    "x-ig-connection-type": "WIFI",
    "x-fb-connection-type": "WIFI"
  };
  if (rur) headers["ig-u-rur"] = decodeURIComponent(rur);
  if (mid) headers["x-mid"] = mid;

  return { dsUserId, sessionId, csrfToken, device, headers };
}

async function igFetch(path, options = {}) {
  const sess = await getIgSession();
  const headers = { ...sess.headers, ...(options.headers || {}) };
  const res = await fetch("https://i.instagram.com" + path, {
    method: options.method || "GET",
    credentials: "omit",
    headers,
    body: options.body
  });
  const raw = await res.text();
  let data = null;
  try {
    data = JSON.parse(raw);
  } catch {}
  if (!res.ok || (data && data.status && data.status !== "ok")) {
    const errMsg = data?.message || data?.error_title || data?.error || `HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  return { status: res.status, data, raw, sess };
}

function base64ToBlob(dataUrl) {
  const parts = dataUrl.split(",");
  const mime = parts[0].match(/:(.*?);/)?.[1] || "image/jpeg";
  const bin = atob(parts[1]);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

async function getWebDtsg() {
  try {
    const tabs = await chrome.tabs.query({ url: "*://www.instagram.com/*" });
    if (tabs && tabs.length > 0) {
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tabs[0].id },
        world: "MAIN",
        func: () => {
          try {
            if (typeof require === "function") {
              const t = require("DTSGInitialData")?.token || require("DTSGInitData")?.token;
              if (t) return t;
            }
          } catch {}
          if (window.DTSGInitialData?.token) return window.DTSGInitialData.token;
          const html = document.documentElement.innerHTML;
          return (
            html.match(/"DTSGInitialData",\s*\[\],\s*\{"token":"([^"]+)"/)?.[1] ||
            html.match(/"token":"(NA[^"]+)"/)?.[1] ||
            ""
          );
        }
      });
      if (result) return result;
    }
  } catch {}
  const res = await fetch("https://www.instagram.com/", { credentials: "include" });
  const html = await res.text();
  const m =
    html.match(/"DTSGInitialData",\s*\[\],\s*\{"token":"([^"]+)"/) ||
    html.match(/"DTSGInitData"[^}]*"token":"([^"]+)"/) ||
    html.match(/"token":"(NA[^"]+)"/);
  return m?.[1] || "";
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    try {
      const type = msg?.type;

      if (type === "SET_BIO_TEXT") {
        const tabs = await chrome.tabs.query({ url: "*://www.instagram.com/*" });
        if (!tabs || tabs.length === 0) {
          throw new Error("Buka tab instagram.com terlebih dahulu lalu coba lagi.");
        }
        const [{ result }] = await chrome.scripting.executeScript({
          target: { tabId: tabs[0].id },
          world: "MAIN",
          args: [String(msg.bio || "")],
          func: async (bioText) => {
            try {
              const csrf = document.cookie.match(/csrftoken=([^;]+)/)?.[1] || "";
              const h = {
                "X-IG-App-ID": "936619743392459",
                "X-Requested-With": "XMLHttpRequest",
                "X-CSRFToken": csrf
              };
              const fRes = await fetch("/api/v1/accounts/edit/web_form_data/", {
                credentials: "include",
                headers: h
              });
              const fJson = await fRes.json();
              const fd = fJson?.form_data || {};

              let dtsg = "";
              try {
                if (typeof require === "function") {
                  dtsg = require("DTSGInitialData")?.token || require("DTSGInitData")?.token || "";
                }
              } catch {}
              if (!dtsg) dtsg = window.DTSGInitialData?.token || "";
              if (!dtsg) {
                const html = document.documentElement.innerHTML;
                dtsg =
                  html.match(/"DTSGInitialData",\s*\[\],\s*\{"token":"([^"]+)"/)?.[1] ||
                  html.match(/"token":"(NA[^"]+)"/)?.[1] ||
                  "";
              }
              let s = 0;
              for (let i = 0; i < dtsg.length; i++) s += dtsg.charCodeAt(i);
              const jazoest = dtsg ? "2" + s : "";

              const body = new URLSearchParams({
                biography: bioText,
                chaining_enabled: "on",
                external_url: fd.external_url || "",
                first_name: fd.first_name || "",
                username: fd.username || "",
                jazoest,
                fb_dtsg: dtsg
              });

              const eRes = await fetch("/api/v1/web/accounts/edit/", {
                method: "POST",
                credentials: "include",
                headers: {
                  ...h,
                  "Content-Type": "application/x-www-form-urlencoded"
                },
                body
              });
              const eRaw = await eRes.text();
              let eJson = {};
              try { eJson = JSON.parse(eRaw); } catch {}
              if (eRes.ok && eJson?.status === "ok") {
                return { ok: true, data: eJson };
              }
              return {
                ok: false,
                error: eJson?.message?.errors?.[0] || (typeof eJson?.message === "object" ? JSON.stringify(eJson.message) : eJson?.message) || eRaw.slice(0, 200) || `HTTP ${eRes.status}`
              };
            } catch (err) {
              return { ok: false, error: err?.message || String(err) };
            }
          }
        });
        sendResponse(result || { ok: false, error: "Gagal eksekusi di tab IG" });
        return;
      }

      if (type === "UPDATE_BIO_LINK") {
        const sess = await getIgSession();
        const updatedLinks = [{ url: msg.url, title: msg.title || msg.url, link_type: "external" }];
        const body = new URLSearchParams({
          _uid: sess.dsUserId,
          _uuid: sess.device.uuid,
          device_id: sess.device.deviceId,
          updated_links: JSON.stringify(updatedLinks)
        });
        const out = await igFetch("/api/v1/accounts/update_bio_links/", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
          body
        });
        sendResponse({ ok: true, data: out.data });
        return;
      }

      if (type === "CLEAR_BIO_LINKS") {
        const sess = await getIgSession();
        const curOut = await igFetch("/api/v1/accounts/current_user/?edit=true");
        const bioLinks = curOut.data?.user?.bio_links || [];
        const linkIds = bioLinks.map((b) => b.link_id).filter(Boolean);
        if (linkIds.length === 0) {
          sendResponse({ ok: true, removed: 0 });
          return;
        }
        const body = new URLSearchParams({
          signed_body: "SIGNATURE." + JSON.stringify({
            _uid: sess.dsUserId,
            _uuid: sess.device.uuid,
            link_ids: linkIds
          })
        });
        const out = await igFetch("/api/v1/accounts/remove_bio_links/", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
          body
        });
        sendResponse({ ok: true, removed: linkIds.length, data: out.data });
        return;
      }

      if (type === "CHANGE_PROFILE_PIC") {
        const sess = await getIgSession();
        const blob = base64ToBlob(msg.imageBase64);
        const uploadId = String(Date.now());
        const entityName = `fb_uploader_${uploadId}`;
        const ruploadParams = JSON.stringify({
          media_type: 1,
          upload_id: uploadId,
          upload_media_height: msg.height || 1080,
          upload_media_width: msg.width || 1080
        });
        const upRes = await fetch(`https://i.instagram.com/rupload_igphoto/${entityName}`, {
          method: "POST",
          credentials: "omit",
          headers: {
            ...sess.headers,
            "content-type": "application/octet-stream",
            "x-entity-type": "image/jpeg",
            "x-entity-name": entityName,
            "x-entity-length": String(blob.size),
            "offset": "0",
            "x-instagram-rupload-params": ruploadParams
          },
          body: blob
        });
        const upRaw = await upRes.text();
        let upJson = null;
        try { upJson = JSON.parse(upRaw); } catch {}
        if (!upRes.ok || upJson?.status !== "ok") {
          throw new Error(upJson?.message || `Upload foto profil gagal (HTTP ${upRes.status})`);
        }
        const body = new URLSearchParams({
          _uid: sess.dsUserId,
          _uuid: sess.device.uuid,
          _csrftoken: sess.csrfToken,
          use_fbuploader: "true",
          upload_id: uploadId
        });
        const out = await igFetch("/api/v1/accounts/change_profile_picture/", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
          body
        });
        sendResponse({ ok: true, data: out.data });
        return;
      }

      if (type === "UPLOAD_STORY") {
        const sess = await getIgSession();
        const blob = base64ToBlob(msg.imageBase64);
        const uploadId = String(Date.now());
        const entityName = `fb_uploader_${uploadId}`;
        const ruploadParams = JSON.stringify({
          media_type: 1,
          upload_id: uploadId,
          upload_media_height: msg.height || 1920,
          upload_media_width: msg.width || 1080,
          xsharing_user_ids: "[]"
        });

        const upRes = await fetch(`https://i.instagram.com/rupload_igphoto/${entityName}`, {
          method: "POST",
          credentials: "omit",
          headers: {
            ...sess.headers,
            "content-type": "application/octet-stream",
            "x-entity-type": "image/jpeg",
            "x-entity-name": entityName,
            "x-entity-length": String(blob.size),
            "offset": "0",
            "x-instagram-rupload-params": ruploadParams
          },
          body: blob
        });
        const upRaw = await upRes.text();
        let upJson = null;
        try { upJson = JSON.parse(upRaw); } catch {}
        if (!upRes.ok || upJson?.status !== "ok") {
          throw new Error(upJson?.message || `Upload foto story gagal (HTTP ${upRes.status})`);
        }

        const ts = Math.floor(Date.now() / 1000);
        const w = msg.width || 1080;
        const h = msg.height || 1920;
        const cfgParams = {
          _uid: sess.dsUserId,
          _uuid: sess.device.uuid,
          _csrftoken: sess.csrfToken,
          device_id: sess.device.androidId,
          composition_id: crypto.randomUUID(),
          upload_id: uploadId,
          source_type: "4",
          configure_mode: "1",
          creation_surface: "camera",
          capture_type: "normal",
          original_media_type: "photo",
          media_folder: "Camera",
          client_timestamp: String(ts),
          client_shared_at: String(ts - 5),
          timezone_offset: "25200",
          supported_capabilities_new: JSON.stringify([
            { name: "SUPPORTED_SDK_VERSIONS", value: "133.0,134.0,135.0,136.0,137.0,138.0,139.0,140.0,141.0,142.0" }
          ]),
          device: {
            manufacturer: "samsung",
            model: "SM-S918B",
            android_version: 33,
            android_release: "13"
          },
          edits: {
            crop_original_size: [w * 1.0, h * 1.0],
            filter_type: 0,
            filter_strength: 1.0
          },
          extra: {
            source_width: w,
            source_height: h
          }
        };
        if (msg.linkUrl) {
          const cleanUrl = /^https?:\/\//i.test(msg.linkUrl) ? msg.linkUrl : "https://" + msg.linkUrl;
          await igFetch("/api/v1/media/validate_reel_url/", {
            method: "POST",
            headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
            body: new URLSearchParams({
              url: cleanUrl,
              _uid: sess.dsUserId,
              _uuid: sess.device.uuid
            })
          });
          const tapModels = [
            {
              x: 0.5,
              y: 0.5,
              z: 0,
              width: 1.0,
              height: 1.0,
              rotation: 0.0,
              type: "story_link",
              is_sticker: true,
              selected_index: 0,
              tap_state: 0,
              link_type: "web",
              url: cleanUrl,
              tap_state_str_id: "link_sticker_default"
            }
          ];
          cfgParams.tap_models = JSON.stringify(tapModels);
          cfgParams.story_sticker_ids = "link_sticker_default";
        }
        const cfgBody = new URLSearchParams({
          signed_body: "SIGNATURE." + JSON.stringify(cfgParams)
        });
        const cfgOut = await igFetch("/api/v1/media/configure_to_story/", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
          body: cfgBody
        });
        sendResponse({ ok: true, data: cfgOut.data });
        return;
      }

      if (type === "RESOLVE_USER_ID") {
        let target = String(msg.target || "").trim().replace(/^@/, "");
        if (/^\d+$/.test(target)) {
          sendResponse({ ok: true, userId: target, username: target });
          return;
        }
        const out = await igFetch(`/api/v1/users/web_profile_info/?username=${encodeURIComponent(target)}`);
        const userId = out.data?.data?.user?.id;
        if (!userId) throw new Error(`Username @${target} tidak ditemukan.`);
        sendResponse({ ok: true, userId: String(userId), username: target });
        return;
      }

      if (type === "GRAB_FOLLOWERS") {
        const sess = await getIgSession();
        const userId = String(msg.userId);
        const maxTotal = Math.max(1, parseInt(msg.limit || "50", 10));
        let maxId = "";
        let list = [];
        let page = 0;
        while (list.length < maxTotal && page < 10) {
          page++;
          const q = new URLSearchParams({ count: "50" });
          if (maxId) q.set("max_id", maxId);
          const res = await fetch(`https://www.instagram.com/api/v1/friendships/${userId}/followers/?${q.toString()}`, {
            credentials: "include",
            headers: {
              "X-IG-App-ID": "936619743392459",
              "X-Requested-With": "XMLHttpRequest",
              "X-CSRFToken": sess.csrfToken
            }
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          const users = data?.users || [];
          for (const u of users) {
            const uId = u?.pk || u?.id;
            if (uId && list.length < maxTotal) {
              list.push({ id: String(uId), username: u.username || "" });
            }
          }
          if (!data?.next_max_id || users.length === 0) break;
          maxId = data.next_max_id;
          await new Promise((r) => setTimeout(r, 1500));
        }
        sendResponse({ ok: true, users: list });
        return;
      }

      if (type === "FOLLOW_ACTION") {
        const sess = await getIgSession();
        const action = msg.action === "unfollow" ? "destroy" : "create";
        const body = new URLSearchParams({
          _uid: sess.dsUserId,
          _uuid: sess.device.uuid,
          user_id: String(msg.userId)
        });
        const out = await igFetch(`/api/v1/friendships/${action}/${msg.userId}/`, {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
          body
        });
        sendResponse({ ok: true, data: out.data });
        return;
      }

      if (type === "GET_INBOX") {
        if (msg.folder === "friends") {
          const sess = await getIgSession();
          const out = await igFetch(`/api/v1/friendships/${sess.dsUserId}/following/?count=50`);
          const threads = (out.data?.users || []).map((u) => ({
            thread_id: "uid:" + String(u.pk),
            title: u.username || String(u.pk),
            is_group: false
          }));
          sendResponse({ ok: true, threads });
          return;
        }
        const folder = msg.folder === "pending" ? "pending_inbox" : "inbox";
        const out = await igFetch(`/api/v1/direct_v2/${folder}/?limit=20`);
        const threads = (out.data?.inbox?.threads || []).map((th) => ({
          thread_id: String(th.thread_id),
          title: th.thread_title || "Tanpa Judul",
          is_group: Boolean(th.is_group)
        }));
        sendResponse({ ok: true, threads });
        return;
      }

      if (type === "APPROVE_THREAD") {
        const sess = await getIgSession();
        const body = new URLSearchParams({
          _uid: sess.dsUserId,
          _uuid: sess.device.uuid
        });
        const out = await igFetch(`/api/v1/direct_v2/threads/${msg.threadId}/approve/`, {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
          body
        });
        sendResponse({ ok: true, data: out.data });
        return;
      }

      if (type === "SEND_DM") {
        const sess = await getIgSession();
        const targetRaw = String(msg.threadId || "").trim();
        const cleanId = targetRaw.startsWith("uid:") ? targetRaw.slice(4) : targetRaw;
        const dtsg = await getWebDtsg();
        const offlineId = (BigInt(Date.now()) * 1000000n + BigInt(Math.floor(Math.random() * 1000000))).toString();
        const vars = {
          ig_thread_igid: targetRaw.startsWith("uid:") ? null : cleanId,
          offline_threading_id: offlineId,
          recipient_igids: targetRaw.startsWith("uid:") ? [cleanId] : [],
          replied_to_client_context: null,
          replied_to_item_id: null,
          reply_to_message_id: null,
          sampled: null,
          text: { sensitive_string_value: String(msg.text || "") },
          mentions: [],
          mentioned_user_ids: [],
          commands: null,
          forwarded_from_thread_id: null,
          is_forwarded_from_own_message: null,
          send_attribution: "igd_web_chat_tab:in_thread"
        };
        const pBody = new URLSearchParams();
        pBody.append("av", sess.dsUserId);
        pBody.append("__d", "www");
        pBody.append("__user", "0");
        pBody.append("__a", "1");
        pBody.append("dpr", "1");
        pBody.append("fb_dtsg", dtsg);
        pBody.append("__spin_b", "trunk");
        pBody.append("__spin_t", Math.floor(Date.now() / 1000).toString());
        pBody.append("fb_api_caller_class", "RelayModern");
        pBody.append("fb_api_req_friendly_name", "IGDirectTextSendMutation");
        pBody.append("server_timestamps", "true");
        pBody.append("variables", JSON.stringify(vars));
        pBody.append("doc_id", "26911679871773184");

        const resSend = await fetch("https://www.instagram.com/api/graphql", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: pBody
        });
        if (!resSend.ok) throw new Error(`HTTP ${resSend.status}`);
        const resJson = await resSend.json();
        if (resJson?.data?.xig_direct_text_send_with_slide_messaging_response) {
          sendResponse({ ok: true, data: resJson });
        } else {
          throw new Error(resJson?.errors?.[0]?.message || "Gagal kirim DM via Web GraphQL");
        }
        return;
      }

      if (type === "CREATE_GROUP") {
        const sess = await getIgSession();
        const body = new URLSearchParams({
          _uid: sess.dsUserId,
          _uuid: sess.device.uuid,
          recipient_users: JSON.stringify(msg.uids.map(String)),
          thread_title: String(msg.title || "Grup Baru")
        });
        const out = await igFetch("/api/v1/direct_v2/create_group_thread/", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
          body
        });
        sendResponse({ ok: true, threadId: out.data?.thread_id || "", data: out.data });
        return;
      }

      if (type === "ADD_TO_GROUP") {
        const sess = await getIgSession();
        const body = new URLSearchParams({
          _uid: sess.dsUserId,
          _uuid: sess.device.uuid,
          user_ids: JSON.stringify(msg.uids.map(String))
        });
        const out = await igFetch(`/api/v1/direct_v2/threads/${msg.threadId}/add_user/`, {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
          body
        });
        sendResponse({ ok: true, data: out.data });
        return;
      }

      if (type === "LEAVE_GROUP") {
        const sess = await getIgSession();
        const body = new URLSearchParams({
          _uid: sess.dsUserId,
          _uuid: sess.device.uuid
        });
        const out = await igFetch(`/api/v1/direct_v2/threads/${msg.threadId}/leave/`, {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
          body
        });
        sendResponse({ ok: true, data: out.data });
        return;
      }

      sendResponse({ ok: false, error: "Perintah tidak dikenali." });
    } catch (err) {
      sendResponse({ ok: false, error: err?.message || String(err) });
    }
  })();
  return true;
});
