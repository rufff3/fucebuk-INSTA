const titleEl = document.getElementById("rainbowTitle");
const titleText = "IG All-in-One Helper";
titleEl.innerHTML = titleText
  .split("")
  .map((ch, idx) =>
    ch === " "
      ? " "
      : `<span class="rbChar" style="animation-delay:${(idx * 0.07).toFixed(2)}s">${ch}</span>`
  )
  .join("");

const logBox = document.getElementById("logBox");
function catatLog(teks, jenis = "INFO") {
  const waktu = new Date().toTimeString().split(" ")[0];
  const el = document.createElement("div");
  el.textContent = `[${waktu}] [${jenis}] ${teks}`;
  if (jenis === "GAGAL") el.style.color = "#ff4d4f";
  else if (jenis === "PERINGATAN") el.style.color = "#ffb74d";
  logBox.appendChild(el);
  while (logBox.childNodes.length > 200) logBox.removeChild(logBox.firstChild);
  logBox.scrollTop = logBox.scrollHeight;
}
document.getElementById("clearLog").onclick = () => { logBox.textContent = ""; };
const spBtn = document.getElementById("btnOpenSidePanel");
if (spBtn) {
  const isPopup = chrome.extension.getViews({ type: "popup" }).includes(window);
  spBtn.textContent = isPopup ? "Side Panel" : "Mode Popup";
  spBtn.onclick = async () => {
    try {
      const win = await chrome.windows.getCurrent();
      if (isPopup) {
        await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
        await chrome.sidePanel.open({ windowId: win.id });
        window.close();
      } else {
        await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false });
        await chrome.action.setPopup({ popup: "popup.html" });
        window.close();
      }
    } catch (e) {
      catatLog("Gagal ganti mode panel: " + e.message, "GAGAL");
    }
  };
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.add("active");
  });
});

function sendMsg(payload) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(payload, (res) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
      } else {
        resolve(res || { ok: false, error: "Respons kosong" });
      }
    });
  });
}

function readImageAsJpeg(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        resolve({
          imageBase64: canvas.toDataURL("image/jpeg", 0.92),
          width: canvas.width,
          height: canvas.height
        });
      };
      img.onerror = () => reject(new Error("File bukan gambar yang valid"));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Gagal membaca file"));
    reader.readAsDataURL(file);
  });
}

const SVG_ICONS = {
  wa: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#25D366" stroke="#ffffff" stroke-width="3.5"/><path fill="#ffffff" d="M32 13c-10.5 0-19 8.3-19 18.6 0 3.5 1 6.9 2.9 9.8L13.5 51l9.9-2.6c2.7 1.4 5.6 2.1 8.6 2.1 10.5 0 19-8.3 19-18.6S42.5 13 32 13zm0 33.7c-2.8 0-5.5-.8-7.9-2.2l-.6-.3-5.9 1.5 1.6-5.7-.4-.6a14.8 14.8 0 0 1-2.4-8.1c0-8.4 7-15.2 15.6-15.2s15.6 6.8 15.6 15.2-7 15.4-15.6 15.4z"/><path fill="#ffffff" d="M40.6 35.8c-.5-.2-2.8-1.4-3.2-1.5-.4-.2-.7-.2-1 .2-.3.5-1.2 1.5-1.4 1.8-.3.3-.5.3-1 .1-2.7-1.3-4.5-2.4-6.3-5.4-.5-.8.5-.7 1.3-2.5.1-.3.1-.6 0-.8-.1-.2-1-2.5-1.4-3.4-.4-.9-.8-.8-1.1-.8h-.9c-.3 0-.8.1-1.2.6-.4.5-1.6 1.6-1.6 3.8s1.6 4.4 1.9 4.7c.2.3 3.2 4.9 7.8 6.9 2.9 1.2 4 1.3 5.4 1.1.9-.1 2.7-1.1 3.1-2.2.4-1.1.4-2 .3-2.2-.2-.2-.5-.3-1-.5z"/></svg>`,
  snapchat: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#FFFC00" stroke="#ffffff" stroke-width="3.5"/><path fill="#ffffff" stroke="#111111" stroke-width="2.4" stroke-linejoin="round" d="M32 15c-6.2 0-10.5 4.4-10.5 10.8 0 1.9.3 3.5.4 4.5-.9.5-2.3.5-3.1.2-.8-.3-1.4.2-1.4.9 0 .9 1.2 1.7 2.8 2.2.8.2 1 .8.6 1.6-1.2 2.5-3.4 4.7-6.3 5.7-.9.3-.9 1.5.1 1.9 1.7.7 3.7 1.1 4.6 1.7.5.4.5 1.3.9 2 .4.7 1.2.6 2.1.4 1.6-.4 3.2-.3 5 .7 1.6.9 3.1 1.8 4.8 1.8s3.2-.9 4.8-1.8c1.8-1 3.4-1.1 5-.7.9.2 1.7.3 2.1-.4.4-.7.4-1.6.9-2 .9-.6 2.9-1 4.6-1.7 1-.4 1-1.6.1-1.9-2.9-1-5.1-3.2-6.3-5.7-.4-.8-.2-1.4.6-1.6 1.6-.5 2.8-1.3 2.8-2.2 0-.7-.6-1.2-1.4-.9-.8.3-2.2.3-3.1-.2.1-1 .4-2.6.4-4.5C42.5 19.4 38.2 15 32 15z"/></svg>`,
  telegram: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#2AABEE" stroke="#ffffff" stroke-width="3.5"/><path fill="#ffffff" d="M46.8 18.6L14.5 31.1c-2.2.9-2.2 2.1-.4 2.7l8.3 2.6 19.2-12.1c.9-.6 1.7-.3 1.1.3L27.1 38.7l-.6 8.7c.9 0 1.3-.4 1.8-.9l4.3-4.1 8.9 6.6c1.6.9 2.8.4 3.2-1.5l5.8-27.2c.6-2.4-.9-3.5-3.7-2.7z"/></svg>`,
  tinder: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FD297B"/><stop offset="100%" stop-color="#FF655B"/></linearGradient></defs><circle cx="32" cy="32" r="30" fill="url(#tg)" stroke="#ffffff" stroke-width="3.5"/><path fill="#ffffff" d="M25.6 28.4c4.7-1.6 5.6-5.9 5-9.8 0-.4.3-.7.7-.5 5.4 2.6 11.7 8.4 11.7 17.2 0 6.7-5.2 12.2-12 12.2-7.1 0-12-5.1-12-12 0-4.2 2.1-8.2 5.4-10.6.4-.3.9 0 .8.5-.3 1.3-.1 2.4.4 3z"/></svg>`,
  ig: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="igg" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#feda75"/><stop offset="45%" stop-color="#d62976"/><stop offset="100%" stop-color="#4f5bd5"/></linearGradient></defs><rect x="3" y="3" width="58" height="58" rx="16" fill="url(#igg)" stroke="#ffffff" stroke-width="3.5"/><rect x="16" y="16" width="32" height="32" rx="9" fill="none" stroke="#ffffff" stroke-width="3.5"/><circle cx="32" cy="32" r="7.5" fill="none" stroke="#ffffff" stroke-width="3.5"/><circle cx="42" cy="22" r="2.3" fill="#ffffff"/></svg>`,
  link_ig: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="iglk" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#ff7a00"/><stop offset="50%" stop-color="#ff0069"/><stop offset="100%" stop-color="#d300c5"/></linearGradient></defs><g transform="rotate(-45 32 32)" fill="none" stroke="url(#iglk)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M25 20H18a12 12 0 0 0 0 24h7"/><path d="M39 20h7a12 12 0 0 1 0 24h-7"/><line x1="22" y1="32" x2="42" y2="32"/></g></svg>`,
  link_blue: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g transform="rotate(-45 32 32)" fill="none" stroke="#0064e0" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M25 20H18a12 12 0 0 0 0 24h7"/><path d="M39 20h7a12 12 0 0 1 0 24h-7"/><line x1="22" y1="32" x2="42" y2="32"/></g></svg>`,
  link_red: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g transform="rotate(-45 32 32)" fill="none" stroke="#ff1744" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M25 20H18a12 12 0 0 0 0 24h7"/><path d="M39 20h7a12 12 0 0 1 0 24h-7"/><line x1="22" y1="32" x2="42" y2="32"/></g></svg>`,
  link_pink: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g transform="rotate(-45 32 32)" fill="none" stroke="#ff4d94" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M25 20H18a12 12 0 0 0 0 24h7"/><path d="M39 20h7a12 12 0 0 1 0 24h-7"/><line x1="22" y1="32" x2="42" y2="32"/></g></svg>`,
  link_purple: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g transform="rotate(-45 32 32)" fill="none" stroke="#9c27b0" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M25 20H18a12 12 0 0 0 0 24h7"/><path d="M39 20h7a12 12 0 0 1 0 24h-7"/><line x1="22" y1="32" x2="42" y2="32"/></g></svg>`,
  link_white: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g transform="rotate(-45 32 32)" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M25 20H18a12 12 0 0 0 0 24h7"/><path d="M39 20h7a12 12 0 0 1 0 24h-7"/><line x1="22" y1="32" x2="42" y2="32"/></g></svg>`,
  link_black: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g transform="rotate(-45 32 32)" fill="none" stroke="#111111" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M25 20H18a12 12 0 0 0 0 24h7"/><path d="M39 20h7a12 12 0 0 1 0 24h-7"/><line x1="22" y1="32" x2="42" y2="32"/></g></svg>`
};

function loadSvgImage(type) {
  return new Promise((resolve) => {
    const svg = SVG_ICONS[type];
    if (!svg) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  });
}

function drawBadgeIcon(ctx, type, cx, cy, size, loadedSvg) {
  if (!type || type === "none") return;
  if (loadedSvg) {
    ctx.drawImage(loadedSvg, cx - size / 2, cy - size / 2, size, size);
    return;
  }
  const emojiMap = {
    heart: "❤️",
    love_pink: "🩷",
    fire: "🔥",
    star: "⭐",
    sparkle: "✨",
    arrow: "➡️"
  };
  const em = emojiMap[type];
  if (em) {
    ctx.save();
    ctx.font = `${Math.round(size * 0.92)}px 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(em, cx, cy + size * 0.04);
    ctx.restore();
  }
}

function getStickerTheme(bgKey) {
  const themes = {
    pink_lavender: { bg1: "#ffb3d9", bg2: "#d8b4fe", text: "#5b0e6b", outline: "#ffffff", border: "#ffffff" },
    rose_peach: { bg1: "#ff9ebb", bg2: "#ffd1b3", text: "#7a1038", outline: "#ffffff", border: "#ffffff" },
    lilac_sky: { bg1: "#e0c3fc", bg2: "#8ec5fc", text: "#2c1654", outline: "#ffffff", border: "#ffffff" },
    cherry_pink: { bg1: "#ff4d88", bg2: "#ff99c8", text: "#ffffff", outline: "#9e0b40", border: "#ffffff" },
    berry_violet: { bg1: "#c850c0", bg2: "#8b5cf6", text: "#ffffff", outline: "#4a0072", border: "#ffffff" },
    cotton_candy: { bg1: "#ffafcc", bg2: "#bde0fe", text: "#1d3557", outline: "#ffffff", border: "#ffffff" },
    pink_pastel: { bg1: "#ffd1e3", bg2: "#ffc2db", text: "#0064e0", outline: "#ffffff", border: "#ffffff" },
    white: { bg1: "#ffffff", bg2: "#f5f7fa", text: "#0064e0", outline: "#ffffff", border: "#e0e6ed" },
    black: { bg1: "#1a1a24", bg2: "#0e0e14", text: "#ffffff", outline: "#000000", border: "#ffffff" },
    gradient_ig: { bg1: "#ff5f6d", bg2: "#ffc371", text: "#ffffff", outline: "#880e4f", border: "#ffffff" }
  };
  return themes[bgKey] || themes.pink_lavender;
}

async function buildStickerOverlay(w, h, linkUrl, linkText, iconFront, iconBack, colorTop, colorBottom, splitPct) {
  const ov = document.createElement("canvas");
  ov.width = w;
  ov.height = h;
  if (!linkUrl) return ov;
  const ctx = ov.getContext("2d");
  const label = (linkText || linkUrl.replace(/^https?:\/\//, "")).slice(0, 42);
  const fontSize = Math.max(20, Math.round(w * 0.048));
  ctx.font = `900 ${fontSize}px 'Segoe UI', Arial, sans-serif`;
  const textW = ctx.measureText(label).width;

  const hasFront = iconFront && iconFront !== "none";
  const hasBack = iconBack && iconBack !== "none";
  const frontSize = hasFront ? Math.round(fontSize * 1.10) : 0;
  const backSize = hasBack ? Math.round(fontSize * 1.10) : 0;
  const gapF = hasFront ? Math.round(fontSize * 0.18) : 0;
  const gapB = hasBack ? Math.round(fontSize * 0.18) : 0;

  const totalContentW = frontSize + gapF + textW + gapB + backSize;
  const padX = Math.round(fontSize * 0.75);
  const pillW = Math.min(Math.round(w * 0.9), totalContentW + padX * 2);
  const pillH = Math.round(fontSize * 2.05);
  const cx = Math.round(w * 0.5);
  const cy = Math.round(h * 0.55);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.065);

  const x0 = -pillW / 2;
  const y0 = -pillH / 2;
  const rad = pillH / 2;
  const pct = Math.max(0, Math.min(100, isNaN(parseFloat(splitPct)) ? 50 : parseFloat(splitPct)));
  const cLeft = colorTop || "#ff4d88";
  const cRight = colorBottom || "#9c27b0";

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.38)";
  ctx.shadowBlur = Math.round(fontSize * 0.55);
  ctx.shadowOffsetY = Math.round(fontSize * 0.16);
  if (pct <= 0) {
    ctx.fillStyle = cLeft;
  } else if (pct >= 100) {
    ctx.fillStyle = cRight;
  } else {
    const sp = 1 - pct / 100;
    const bgGrd = ctx.createLinearGradient(x0, -14, x0 + pillW, 14);
    bgGrd.addColorStop(0, cLeft);
    bgGrd.addColorStop(Math.max(0, sp - 0.1), cLeft);
    bgGrd.addColorStop(Math.min(1, sp + 0.1), cRight);
    bgGrd.addColorStop(1, cRight);
    ctx.fillStyle = bgGrd;
  }
  ctx.beginPath();
  ctx.roundRect(x0, y0, pillW, pillH, rad);
  ctx.fill();
  ctx.restore();

  ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.14));
  ctx.strokeStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(x0, y0, pillW, pillH, rad);
  ctx.stroke();

  ctx.lineWidth = Math.max(1.5, Math.round(fontSize * 0.05));
  ctx.strokeStyle = "rgba(255,255,255,0.65)";
  ctx.beginPath();
  ctx.roundRect(x0 + 5, y0 + 5, pillW - 10, pillH - 10, rad - 5);
  ctx.stroke();

  let curX = -totalContentW / 2;
  const frontSvg = hasFront ? await loadSvgImage(iconFront) : null;
  const backSvg = hasBack ? await loadSvgImage(iconBack) : null;
  if (hasFront) {
    drawBadgeIcon(ctx, iconFront, curX + frontSize / 2, 0, frontSize, frontSvg);
    curX += frontSize + gapF;
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(4, Math.round(fontSize * 0.22));
  ctx.strokeStyle = "#4a0040";
  ctx.strokeText(label, curX, 1);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(label, curX, 1);
  curX += textW + gapB;

  if (hasBack) {
    drawBadgeIcon(ctx, iconBack, curX + backSize / 2, 0, backSize, backSvg);
  }
  ctx.restore();
  return ov;
}

function prepareStoryImage(file, linkUrl, linkText, iconFront, iconBack, colorTop, colorBottom, splitPct) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const w = img.naturalWidth || img.width || 1080;
        const h = img.naturalHeight || img.height || 1920;
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        if (linkUrl) {
          const ov = await buildStickerOverlay(w, h, linkUrl, linkText, iconFront, iconBack, colorTop, colorBottom, splitPct);
          ctx.drawImage(ov, 0, 0);
        }
        resolve({
          imageBase64: canvas.toDataURL("image/jpeg", 0.92),
          width: w,
          height: h
        });
      };
      img.onerror = () => reject(new Error("File bukan gambar yang valid"));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Gagal membaca file"));
    reader.readAsDataURL(file);
  });
}

function getDelayMs(inputId) {
  const sec = parseFloat(document.getElementById(inputId).value);
  return Math.max(0, (isNaN(sec) ? 0.5 : sec) * 1000);
}

// 0. Simpan Bio Profil
document.getElementById("btnSaveBio").onclick = async function () {
  const bio = document.getElementById("bioText").value.trim();
  this.disabled = true;
  this.textContent = "Menyimpan...";
  const res = await sendMsg({ type: "SET_BIO_TEXT", bio });
  if (res.ok) catatLog("Bio profil berhasil diperbarui.", "SUKSES");
  else catatLog(`Gagal simpan bio: ${res.error}`, "GAGAL");
  this.disabled = false;
  this.textContent = "Simpan Bio";
};

// 1. Link Profil
document.getElementById("btnBioLink").onclick = async function () {
  const url = document.getElementById("bioUrl").value.trim();
  const title = document.getElementById("bioTitle").value.trim();
  if (!url) return catatLog("URL link tidak boleh kosong.", "PERINGATAN");
  this.disabled = true;
  this.textContent = "Memproses...";
  const res = await sendMsg({ type: "UPDATE_BIO_LINK", url, title });
  if (res.ok) catatLog(`Link berhasil dipasang: ${url}`, "SUKSES");
  else catatLog(`Gagal pasang link: ${res.error}`, "GAGAL");
  this.disabled = false;
  this.textContent = "Pasang Link";
};

document.getElementById("btnClearBioLink").onclick = async function () {
  this.disabled = true;
  this.textContent = "Menghapus...";
  const res = await sendMsg({ type: "CLEAR_BIO_LINKS" });
  if (res.ok) catatLog(res.removed === 0 ? "Tidak ada link untuk dihapus." : `Berhasil menghapus ${res.removed} link.`, "SUKSES");
  else catatLog(`Gagal hapus link: ${res.error}`, "GAGAL");
  this.disabled = false;
  this.textContent = "Hapus Semua Link";
};

// 2. Foto Profil
document.getElementById("btnChangePfp").onclick = async function () {
  const file = document.getElementById("pfpFile").files?.[0];
  if (!file) return catatLog("Pilih file gambar foto profil terlebih dahulu.", "PERINGATAN");
  this.disabled = true;
  this.textContent = "Mengunggah...";
  try {
    const imgData = await readImageAsJpeg(file);
    const res = await sendMsg({ type: "CHANGE_PROFILE_PIC", ...imgData });
    if (res.ok) catatLog("Foto profil berhasil diperbarui.", "SUKSES");
    else catatLog(`Gagal ganti foto profil: ${res.error}`, "GAGAL");
  } catch (e) {
    catatLog(e.message, "GAGAL");
  }
  this.disabled = false;
  this.textContent = "Ganti Foto Profil";
};

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error("Gagal konversi video"));
    r.readAsDataURL(blob);
  });
}

function prepareVideoStory(file, linkUrl, linkText, iconFront, iconBack, colorTop, colorBottom, splitPct) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const vid = document.createElement("video");
    vid.preload = "auto";
    vid.playsInline = true;

    vid.onloadedmetadata = async () => {
      try {
        const w = (vid.videoWidth || 720) & ~1;
        const h = (vid.videoHeight || 1280) & ~1;
        const duration = vid.duration || 5;
        const mp4Mime = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/mp4"].find((m) =>
          typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)
        );

        if (!linkUrl || !mp4Mime) {
          vid.currentTime = Math.min(0.2, duration);
          vid.onseeked = async () => {
            const c = document.createElement("canvas");
            c.width = w;
            c.height = h;
            c.getContext("2d").drawImage(vid, 0, 0, w, h);
            const thumbBase64 = c.toDataURL("image/jpeg", 0.85);
            URL.revokeObjectURL(url);
            const videoBase64 = await blobToBase64(file);
            resolve({ videoBase64, thumbBase64, width: w, height: h, duration });
          };
          return;
        }

        const overlay = await buildStickerOverlay(w, h, linkUrl, linkText, iconFront, iconBack, colorTop, colorBottom, splitPct);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");

        // Silent audio routing so audio is recorded without playing aloud
        let audioCtx = null;
        let audioDest = null;
        try {
          audioCtx = new AudioContext();
          const srcNode = audioCtx.createMediaElementSource(vid);
          audioDest = audioCtx.createMediaStreamDestination();
          srcNode.connect(audioDest);
        } catch {}

        const canvasStream = canvas.captureStream(30);
        const tracks = [...canvasStream.getVideoTracks()];
        if (audioDest) tracks.push(...audioDest.stream.getAudioTracks());
        const combined = new MediaStream(tracks);

        const chunks = [];
        const rec = new MediaRecorder(combined, { mimeType: mp4Mime, videoBitsPerSecond: 3500000 });
        rec.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };

        let thumbBase64 = "";
        let rafId = 0;
        const renderFrame = () => {
          ctx.drawImage(vid, 0, 0, w, h);
          ctx.drawImage(overlay, 0, 0);
          if (!thumbBase64) thumbBase64 = canvas.toDataURL("image/jpeg", 0.85);
          if (!vid.paused && !vid.ended) {
            rafId = requestAnimationFrame(renderFrame);
          }
        };

        rec.onstop = async () => {
          cancelAnimationFrame(rafId);
          URL.revokeObjectURL(url);
          if (audioCtx) audioCtx.close().catch(() => {});
          try {
            const mp4Blob = new Blob(chunks, { type: "video/mp4" });
            const videoBase64 = await blobToBase64(mp4Blob);
            resolve({ videoBase64, thumbBase64, width: w, height: h, duration });
          } catch (e) {
            reject(e);
          }
        };

        vid.onended = () => {
          if (rec.state !== "inactive") rec.stop();
        };

        rec.start(250);
        await vid.play();
        renderFrame();
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };

    vid.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("File video tidak valid atau format tidak didukung (gunakan MP4)."));
    };
    vid.src = url;
  });
}

// 3. Upload Story (Foto & Video + Stiker Link)
document.getElementById("btnUploadStory").onclick = async function () {
  const file = document.getElementById("storyFile").files?.[0];
  if (!file) return catatLog("Pilih file gambar atau video MP4 terlebih dahulu.", "PERINGATAN");
  const linkUrl = document.getElementById("storyLinkUrl").value.trim();
  const linkText = document.getElementById("storyLinkText").value.trim();
  const iconFront = document.getElementById("storyIconFront").value;
  const iconBack = document.getElementById("storyIconBack").value;
  const colorTop = document.getElementById("storyColorTop").value;
  const colorBottom = document.getElementById("storyColorBottom").value;
  const splitPct = document.getElementById("storyColorSplit").value;
  this.disabled = true;
  this.textContent = "Mengunggah...";
  try {
    if (file.type.startsWith("video/")) {
      catatLog(linkUrl ? "Merender stiker link ke video MP4 (mohon tunggu sesuai durasi video)..." : "Menyiapkan Story Video MP4...", "INFO");
      const vidData = await prepareVideoStory(file, linkUrl, linkText, iconFront, iconBack, colorTop, colorBottom, splitPct);
      catatLog("Mengunggah video Story ke Instagram...", "INFO");
      const res = await sendMsg({ type: "UPLOAD_VIDEO_STORY", ...vidData, linkUrl, linkText });
      if (res.ok) catatLog(linkUrl ? `Story Video + Stiker Link berhasil diupload (${linkUrl}).` : "Story Video berhasil diupload.", "SUKSES");
      else catatLog(`Gagal upload Story Video: ${res.error}`, "GAGAL");
    } else {
      const imgData = await prepareStoryImage(file, linkUrl, linkText, iconFront, iconBack, colorTop, colorBottom, splitPct);
      const res = await sendMsg({ type: "UPLOAD_STORY", ...imgData, linkUrl, linkText });
      if (res.ok) catatLog(linkUrl ? `Story + Stiker Link berhasil diupload (${linkUrl}).` : "Story foto berhasil diupload.", "SUKSES");
      else catatLog(`Gagal upload story: ${res.error}`, "GAGAL");
    }
  } catch (e) {
    catatLog(e.message, "GAGAL");
  }
  this.disabled = false;
  this.textContent = "Upload Story";
};

// 3b. Deteksi Story & Jadikan Sorotan
document.getElementById("btnDetectStory").onclick = async function () {
  this.disabled = true;
  this.textContent = "Mendeteksi...";
  document.getElementById("hlMediaIds").value = "";
  const res = await sendMsg({ type: "DETECT_MY_STORIES" });
  if (res.ok) {
    document.getElementById("hlMediaIds").value = res.mediaIds.join("\n");
    catatLog(`Ditemukan ${res.mediaIds.length} Story aktif!`, "SUKSES");
  } else {
    catatLog(`Gagal deteksi Story: ${res.error}`, "GAGAL");
  }
  this.disabled = false;
  this.textContent = "Deteksi Story Saya";
};

document.getElementById("btnCreateHighlight").onclick = async function () {
  const mediaIds = document.getElementById("hlMediaIds").value.trim().split("\n").map((x) => x.trim()).filter(Boolean);
  if (mediaIds.length === 0) return catatLog("Deteksi Story terlebih dahulu.", "PERINGATAN");
  const title = (document.getElementById("hlTitle").value.trim() || "Highlights").slice(0, 16);
  this.disabled = true;
  this.textContent = "Membuat...";
  const res = await sendMsg({ type: "CREATE_HIGHLIGHT", mediaIds, title });
  if (res.ok) {
    catatLog(`Sorotan "${title}" berhasil dibuat (${mediaIds.length} Story).`, "SUKSES");
  } else {
    catatLog(`Gagal buat sorotan: ${res.error}`, "GAGAL");
  }
  this.disabled = false;
  this.textContent = "Jadikan Sorotan";
};

// 4. Grab Followers (Live per batch, ringan hanya simpan UID)
let isGrabbing = false;
document.getElementById("btnGrabFollowers").onclick = async function () {
  if (isGrabbing) {
    isGrabbing = false;
    this.textContent = "Grab Followers";
    this.style.background = "";
    catatLog("Proses grab dihentikan oleh pengguna.", "PERINGATAN");
    return;
  }
  const target = document.getElementById("grabTarget").value.trim();
  const maxTotal = Math.max(1, parseInt(document.getElementById("grabLimit").value || "50", 10));
  if (!target) return catatLog("Masukkan username atau UID target.", "PERINGATAN");

  isGrabbing = true;
  this.textContent = "Stop";
  this.style.background = "linear-gradient(90deg, #e53935, #d32f2f)";
  const uidBox = document.getElementById("uidList");
  uidBox.value = "";
  const seen = new Set();
  const collected = [];

  const rId = await sendMsg({ type: "RESOLVE_USER_ID", target });
  if (!rId.ok) {
    catatLog(`Gagal resolusi target: ${rId.error}`, "GAGAL");
    isGrabbing = false;
    this.textContent = "Grab Followers";
    this.style.background = "";
    return;
  }

  catatLog(`Target UID: ${rId.userId}. Mulai grab maksimal ${maxTotal} UID...`, "INFO");
  const delayMs = getDelayMs("delayFollow");
  let cursor = "";
  let mode = "rest";

  while (isGrabbing && collected.length < maxTotal) {
    const res = await sendMsg({ type: "GRAB_FOLLOWERS_PAGE", userId: rId.userId, cursor, mode });
    if (!isGrabbing) break;
    if (!res.ok) {
      if (res.rateLimit) {
        catatLog("Terkena limit Instagram (429). Menunggu 10 detik...", "PERINGATAN");
        await new Promise((r) => setTimeout(r, 10000));
        continue;
      }
      catatLog(`Grab berhenti: ${res.error}`, "GAGAL");
      break;
    }
    mode = res.mode || mode;
    let addedNow = 0;
    for (const uid of (res.uids || [])) {
      if (collected.length >= maxTotal) break;
      if (!seen.has(uid)) {
        seen.add(uid);
        collected.push(uid);
        addedNow++;
      }
    }
    if (addedNow > 0) {
      uidBox.value = collected.join("\n");
      catatLog(`Berhasil grab +${addedNow} UID (Total: ${collected.length}/${maxTotal})`, "SUKSES");
    }
    if (!res.nextCursor || collected.length >= maxTotal || (res.uids || []).length === 0) {
      break;
    }
    cursor = res.nextCursor;
    if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
  }

  catatLog(`[REKAP GRAB] Selesai! Total tersimpan: ${collected.length} UID.`, "INFO");
  isGrabbing = false;
  this.textContent = "Grab Followers";
  this.style.background = "";
};

// 5. Mass Follow (dengan tombol Stop merah)
let isFollowing = false;
document.getElementById("btnFollowAll").onclick = async function () {
  if (isFollowing) {
    isFollowing = false;
    this.textContent = "Follow";
    this.style.background = "";
    catatLog("Proses follow dihentikan oleh pengguna.", "PERINGATAN");
    return;
  }
  const uids = document.getElementById("uidList").value.trim().split("\n").map((x) => x.trim()).filter(Boolean);
  if (!uids.length) return catatLog("Daftar UID masih kosong.", "PERINGATAN");
  const delayMs = getDelayMs("delayFollow");
  isFollowing = true;
  this.textContent = "Stop";
  this.style.background = "linear-gradient(90deg, #e53935, #d32f2f)";
  let suk = 0, fail = 0;
  for (let i = 0; i < uids.length; i++) {
    if (!isFollowing) break;
    const res = await sendMsg({ type: "FOLLOW_ACTION", userId: uids[i] });
    if (!isFollowing) break;
    if (res.ok) {
      suk++;
      catatLog(`[${i + 1}/${uids.length}] FOLLOW ${uids[i]} ${res.note || "berhasil"}.`, "SUKSES");
    } else {
      fail++;
      catatLog(`[${i + 1}/${uids.length}] FOLLOW ${uids[i]} gagal: ${res.error}`, "GAGAL");
    }
    if (i < uids.length - 1 && isFollowing && delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
  }
  catatLog(`[REKAP FOLLOW] Total: ${uids.length} | Sukses: ${suk} | Gagal: ${fail}`, "INFO");
  isFollowing = false;
  this.textContent = "Follow";
  this.style.background = "";
};

const splitInp = document.getElementById("storyColorSplit");
if (splitInp) {
  splitInp.addEventListener("input", () => {
    document.getElementById("storySplitVal").textContent = splitInp.value + "%";
  });
}
