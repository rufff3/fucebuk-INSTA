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
  logBox.scrollTop = logBox.scrollHeight;
}
document.getElementById("clearLog").onclick = () => { logBox.textContent = ""; };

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
      img.onload = () => {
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

// 1. Bio Link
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

function prepareStoryImage(file, linkUrl, linkText) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || img.width || 1080;
        const h = img.naturalHeight || img.height || 1920;
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);

        if (linkUrl) {
          const label = (linkText || linkUrl.replace(/^https?:\/\//, "")).slice(0, 42);
          const fontSize = Math.max(18, Math.round(w * 0.042));
          ctx.font = `bold ${fontSize}px 'Segoe UI', sans-serif`;
          const textW = ctx.measureText(label).width;
          const iconSize = Math.round(fontSize * 1.25);
          const gap = Math.round(fontSize * 0.16);
          const totalContentW = textW + gap + iconSize;
          const padX = Math.round(fontSize * 0.95);
          const pillW = Math.min(Math.round(w * 0.88), Math.max(Math.round(w * 0.44), totalContentW + padX * 2));
          const pillH = Math.round(fontSize * 2.1);
          const cx = Math.round(w * 0.5);
          const cy = Math.round(h * 0.55);
          const x0 = cx - pillW / 2;
          const y0 = cy - pillH / 2;
          const rad = Math.round(pillH * 0.35);

          ctx.save();
          ctx.shadowColor = "rgba(0,0,0,0.35)";
          ctx.shadowBlur = Math.round(fontSize * 0.5);
          ctx.shadowOffsetY = Math.round(fontSize * 0.15);
          ctx.fillStyle = "rgba(255,255,255,0.95)";
          ctx.beginPath();
          ctx.moveTo(x0 + rad, y0);
          ctx.lineTo(x0 + pillW - rad, y0);
          ctx.quadraticCurveTo(x0 + pillW, y0, x0 + pillW, y0 + rad);
          ctx.lineTo(x0 + pillW, y0 + pillH - rad);
          ctx.quadraticCurveTo(x0 + pillW, y0 + pillH, x0 + pillW - rad, y0 + pillH);
          ctx.lineTo(x0 + rad, y0 + pillH);
          ctx.quadraticCurveTo(x0, y0 + pillH, x0, y0 + pillH - rad);
          ctx.lineTo(x0, y0 + rad);
          ctx.quadraticCurveTo(x0, y0, x0 + rad, y0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          const startX = cx - totalContentW / 2;
          ctx.fillStyle = "#0064e0";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(label, startX, cy);

          // Gambar ikon rantai link warna merah di belakang kata-kata
          const ix = startX + textW + gap + iconSize / 2;
          const iy = cy;
          const lw = Math.max(3, Math.round(fontSize * 0.16));
          const rW = iconSize * 0.46;
          const rH = iconSize * 0.28;
          ctx.save();
          ctx.translate(ix, iy);
          ctx.rotate(-Math.PI / 4);
          ctx.shadowColor = "rgba(255,23,68,0.35)";
          ctx.shadowBlur = Math.round(fontSize * 0.22);
          ctx.strokeStyle = "#ff1744";
          ctx.lineWidth = lw;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.roundRect(-rW * 0.82, -rH / 2, rW, rH, rH / 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.roundRect(-rW * 0.18, -rH / 2, rW, rH, rH / 2);
          ctx.stroke();
          ctx.restore();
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

// 3. Upload Story
document.getElementById("btnUploadStory").onclick = async function () {
  const file = document.getElementById("storyFile").files?.[0];
  if (!file) return catatLog("Pilih file gambar story terlebih dahulu.", "PERINGATAN");
  const linkUrl = document.getElementById("storyLinkUrl").value.trim();
  const linkText = document.getElementById("storyLinkText").value.trim();
  this.disabled = true;
  this.textContent = "Mengunggah...";
  try {
    const imgData = await prepareStoryImage(file, linkUrl, linkText);
    const res = await sendMsg({ type: "UPLOAD_STORY", ...imgData, linkUrl, linkText });
    if (res.ok) catatLog(linkUrl ? `Story + Stiker Link berhasil diupload (${linkUrl}).` : "Story foto berhasil diupload.", "SUKSES");
    else catatLog(`Gagal upload story: ${res.error}`, "GAGAL");
  } catch (e) {
    catatLog(e.message, "GAGAL");
  }
  this.disabled = false;
  this.textContent = "Upload Story";
};

// 4. Grab Followers
document.getElementById("btnGrabFollowers").onclick = async function () {
  const target = document.getElementById("grabTarget").value.trim();
  const limit = document.getElementById("grabLimit").value || "50";
  if (!target) return catatLog("Masukkan username atau UID target.", "PERINGATAN");
  this.disabled = true;
  this.textContent = "Mengambil...";
  const rId = await sendMsg({ type: "RESOLVE_USER_ID", target });
  if (!rId.ok) {
    catatLog(`Gagal resolusi target: ${rId.error}`, "GAGAL");
    this.disabled = false;
    this.textContent = "Grab Followers";
    return;
  }
  catatLog(`Target UID: ${rId.userId}. Mengambil maksimal ${limit} followers...`, "INFO");
  const res = await sendMsg({ type: "GRAB_FOLLOWERS", userId: rId.userId, limit });
  if (res.ok) {
    const uids = res.users.map((u) => u.id);
    document.getElementById("uidList").value = uids.join("\n");
    catatLog(`Berhasil grab ${uids.length} UID follower.`, "SUKSES");
  } else {
    catatLog(`Gagal grab followers: ${res.error}`, "GAGAL");
  }
  this.disabled = false;
  this.textContent = "Grab Followers";
};

// 5. Mass Follow / Unfollow
async function runFollowBatch(action, btn, origLabel) {
  const uids = document.getElementById("uidList").value.trim().split("\n").map((x) => x.trim()).filter(Boolean);
  if (!uids.length) return catatLog("Daftar UID masih kosong.", "PERINGATAN");
  const delayMs = getDelayMs("delayFollow");
  btn.disabled = true;
  btn.textContent = "Memproses...";
  let suk = 0, fail = 0;
  for (let i = 0; i < uids.length; i++) {
    const res = await sendMsg({ type: "FOLLOW_ACTION", action, userId: uids[i] });
    if (res.ok) {
      suk++;
      catatLog(`[${i + 1}/${uids.length}] ${action.toUpperCase()} ${uids[i]} berhasil.`, "SUKSES");
    } else {
      fail++;
      catatLog(`[${i + 1}/${uids.length}] ${action.toUpperCase()} ${uids[i]} gagal: ${res.error}`, "GAGAL");
    }
    if (i < uids.length - 1 && delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
  }
  catatLog(`[REKAP ${action.toUpperCase()}] Total: ${uids.length} | Sukses: ${suk} | Gagal: ${fail}`, "INFO");
  btn.disabled = false;
  btn.textContent = origLabel;
}
document.getElementById("btnFollowAll").onclick = function () { runFollowBatch("follow", this, "Follow Semua"); };
document.getElementById("btnUnfollowAll").onclick = function () { runFollowBatch("unfollow", this, "Unfollow Semua"); };

// 6. Get Inbox / Pending
document.getElementById("btnGetInbox").onclick = async function () {
  const folder = document.getElementById("inboxFolder").value;
  this.disabled = true;
  this.textContent = "Mengambil...";
  const res = await sendMsg({ type: "GET_INBOX", folder });
  if (res.ok) {
    const ids = res.threads.map((t) => t.thread_id);
    document.getElementById("threadList").value = ids.join("\n");
    catatLog(`Berhasil mengambil ${ids.length} thread dari ${folder}.`, "SUKSES");
  } else {
    catatLog(`Gagal ambil ${folder}: ${res.error}`, "GAGAL");
  }
  this.disabled = false;
  this.textContent = "Ambil Target";
};

// 7. Approve Pending Threads
document.getElementById("btnApproveThreads").onclick = async function () {
  const tids = document.getElementById("threadList").value.trim().split("\n").map((x) => x.trim()).filter(Boolean);
  if (!tids.length) return catatLog("Daftar Thread ID masih kosong.", "PERINGATAN");
  const delayMs = getDelayMs("delayDm");
  this.disabled = true;
  this.textContent = "Memproses...";
  let suk = 0, fail = 0;
  for (let i = 0; i < tids.length; i++) {
    const res = await sendMsg({ type: "APPROVE_THREAD", threadId: tids[i] });
    if (res.ok) { suk++; catatLog(`[${i + 1}/${tids.length}] Thread ${tids[i]} diterima.`, "SUKSES"); }
    else { fail++; catatLog(`[${i + 1}/${tids.length}] Gagal terima ${tids[i]}: ${res.error}`, "GAGAL"); }
    if (i < tids.length - 1 && delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
  }
  catatLog(`[REKAP TERIMA] Total: ${tids.length} | Sukses: ${suk} | Gagal: ${fail}`, "INFO");
  this.disabled = false;
  this.textContent = "Terima Pending";
};

// 8. Send DM
document.getElementById("btnSendDm").onclick = async function () {
  const tids = document.getElementById("threadList").value.trim().split("\n").map((x) => x.trim()).filter(Boolean);
  const text = document.getElementById("dmText").value.trim();
  if (!tids.length || !text) return catatLog("Isi Thread ID dan Teks Pesan terlebih dahulu.", "PERINGATAN");
  const delayMs = getDelayMs("delayDm");
  this.disabled = true;
  this.textContent = "Mengirim...";
  let suk = 0, fail = 0;
  for (let i = 0; i < tids.length; i++) {
    const res = await sendMsg({ type: "SEND_DM", threadId: tids[i], text });
    if (res.ok) { suk++; catatLog(`[${i + 1}/${tids.length}] DM terkirim ke ${tids[i]}.`, "SUKSES"); }
    else { fail++; catatLog(`[${i + 1}/${tids.length}] Gagal DM ke ${tids[i]}: ${res.error}`, "GAGAL"); }
    if (i < tids.length - 1 && delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
  }
  catatLog(`[REKAP DM] Total: ${tids.length} | Sukses: ${suk} | Gagal: ${fail}`, "INFO");
  this.disabled = false;
  this.textContent = "Kirim DM";
};

// 9. Create Group
document.getElementById("btnCreateGroup").onclick = async function () {
  const uids = document.getElementById("uidList").value.trim().split("\n").map((x) => x.trim()).filter(Boolean);
  const title = document.getElementById("groupTitle").value.trim() || "Grup IG";
  if (uids.length < 2) return catatLog("Isi minimal 2 UID di tab Follower & Follow (Daftar UID) untuk membuat grup.", "PERINGATAN");
  this.disabled = true;
  this.textContent = "Membuat...";
  const res = await sendMsg({ type: "CREATE_GROUP", uids, title });
  if (res.ok) {
    catatLog(`Grup "${title}" berhasil dibuat (ID: ${res.threadId}).`, "SUKSES");
    if (res.threadId) {
      const box = document.getElementById("threadList");
      box.value = (box.value.trim() ? box.value.trim() + "\n" : "") + res.threadId;
    }
  } else {
    catatLog(`Gagal buat grup: ${res.error}`, "GAGAL");
  }
  this.disabled = false;
  this.textContent = "Buat Grup";
};

// 10. Add to Group
document.getElementById("btnAddGroup").onclick = async function () {
  const tids = document.getElementById("threadList").value.trim().split("\n").map((x) => x.trim()).filter(Boolean);
  const uids = document.getElementById("uidList").value.trim().split("\n").map((x) => x.trim()).filter(Boolean);
  if (!tids.length || !uids.length) return catatLog("Isi Thread ID grup dan Daftar UID terlebih dahulu.", "PERINGATAN");
  const delayMs = getDelayMs("delayDm");
  this.disabled = true;
  this.textContent = "Menambah...";
  let suk = 0, fail = 0;
  for (let i = 0; i < tids.length; i++) {
    const res = await sendMsg({ type: "ADD_TO_GROUP", threadId: tids[i], uids });
    if (res.ok) { suk++; catatLog(`[${i + 1}/${tids.length}] Berhasil add ${uids.length} UID ke grup ${tids[i]}.`, "SUKSES"); }
    else { fail++; catatLog(`[${i + 1}/${tids.length}] Gagal add ke grup ${tids[i]}: ${res.error}`, "GAGAL"); }
    if (i < tids.length - 1 && delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
  }
  catatLog(`[REKAP ADD GRUP] Total: ${tids.length} | Sukses: ${suk} | Gagal: ${fail}`, "INFO");
  this.disabled = false;
  this.textContent = "Add ke Grup";
};

// 11. Leave Group
document.getElementById("btnLeaveGroup").onclick = async function () {
  const tids = document.getElementById("threadList").value.trim().split("\n").map((x) => x.trim()).filter(Boolean);
  if (!tids.length) return catatLog("Daftar Thread ID grup masih kosong.", "PERINGATAN");
  const delayMs = getDelayMs("delayDm");
  this.disabled = true;
  this.textContent = "Keluar...";
  let suk = 0, fail = 0;
  for (let i = 0; i < tids.length; i++) {
    const res = await sendMsg({ type: "LEAVE_GROUP", threadId: tids[i] });
    if (res.ok) { suk++; catatLog(`[${i + 1}/${tids.length}] Berhasil keluar dari grup ${tids[i]}.`, "SUKSES"); }
    else { fail++; catatLog(`[${i + 1}/${tids.length}] Gagal keluar dari grup ${tids[i]}: ${res.error}`, "GAGAL"); }
    if (i < tids.length - 1 && delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
  }
  catatLog(`[REKAP KELUAR GRUP] Total: ${tids.length} | Sukses: ${suk} | Gagal: ${fail}`, "INFO");
  this.disabled = false;
  this.textContent = "Keluar Grup";
};
