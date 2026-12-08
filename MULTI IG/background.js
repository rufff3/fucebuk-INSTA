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
    throw new Error(typeof errMsg === "object" ? JSON.stringify(errMsg) : errMsg);
  }
  return { status: res.status, data, raw, sess };
}

async function igWebFetch(path, options = {}) {
  const sess = await getIgSession();
  const webHeaders = {
    "X-IG-App-ID": "936619743392459",
    "X-Requested-With": "XMLHttpRequest",
    "X-CSRFToken": sess.csrfToken,
    ...(options.headers || {})
  };
  const res = await fetch("https://www.instagram.com" + path, {
    method: options.method || "GET",
    credentials: "include",
    headers: webHeaders,
    body: options.body
  });
  const raw = await res.text();
  let data = null;
  try {
    data = JSON.parse(raw);
  } catch {}
  if (!res.ok || (data && data.status && data.status !== "ok")) {
    const errMsg = data?.message || data?.error_title || data?.error || `HTTP ${res.status}`;
    throw new Error(typeof errMsg === "object" ? JSON.stringify(errMsg) : errMsg);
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
          if (window.__DTSG_InitialData?.token) return window.__DTSG_InitialData.token;
          if (window.DTSGInitialData?.token) return window.DTSGInitialData.token;
          const inp = document.querySelector('[name="fb_dtsg"]')?.value;
          if (inp) return inp;
          for (const s of document.querySelectorAll("script")) {
            const m = s.textContent.match(/"token":"(NA[^"]+)"/) || s.textContent.match(/"token":"([^"]+)"/);
            if (m && m[1]) return m[1];
          }
          return "";
        }
      });
      if (result) return result;
    }
  } catch {}
  const res = await fetch("https://www.instagram.com/", { credentials: "include" });
  const html = await res.text();
  const m =
    html.match(/"DTSGInitialData",\s*\[\],\s*\{"token":"([^"]+)"/) ||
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
              let ajaxRev = "1057928458";
              try {
                if (typeof require === "function") {
                  ajaxRev = String(require("SiteData")?.server_revision || ajaxRev);
                }
              } catch {}
              const h = {
                "X-IG-App-ID": "936619743392459",
                "X-ASBD-ID": "129477",
                "X-IG-WWW-Claim": sessionStorage.getItem("www-claim-v2") || "0",
                "X-Instagram-AJAX": ajaxRev,
                "X-Requested-With": "XMLHttpRequest",
                "X-CSRFToken": csrf
              };
              let fd = {};
              try {
                const fRes = await fetch("/api/v1/accounts/edit/web_form_data/", { credentials: "include", headers: h });
                const fJson = await fRes.json();
                fd = fJson?.form_data || {};
              } catch {}
              if (!fd.username) {
                try {
                  const cRes = await fetch("/api/v1/web/accounts/current_user/", { credentials: "include", headers: h });
                  const cJson = await cRes.json();
                  const u = cJson?.user || {};
                  if (u.username) {
                    fd.username = u.username;
                    fd.first_name = u.full_name || u.username;
                    fd.external_url = u.external_url || "";
                  }
                } catch {}
              }
              if (!fd.username) {
                const html = document.documentElement.innerHTML;
                const um = html.match(/"username":"([^"]+)"/);
                const fm = html.match(/"full_name":"([^"]*)"/);
                if (um?.[1]) {
                  fd.username = um[1];
                  fd.first_name = fm?.[1] || um[1];
                }
              }

              let dtsg = "";
              try {
                if (typeof require === "function") {
                  dtsg = require("DTSGInitialData")?.token || require("DTSGInitData")?.token || "";
                }
              } catch {}
              if (!dtsg) dtsg = window.__DTSG_InitialData?.token || window.DTSGInitialData?.token || "";
              if (!dtsg) dtsg = document.querySelector('[name="fb_dtsg"]')?.value || "";
              if (!dtsg) {
                for (const sc of document.querySelectorAll("script")) {
                  const m = sc.textContent.match(/"token":"(NA[^"]+)"/) || sc.textContent.match(/"token":"([^"]+)"/);
                  if (m && m[1]) { dtsg = m[1]; break; }
                }
              }
              if (!dtsg) {
                const pHtml = await (await fetch("/accounts/edit/", { credentials: "include" })).text();
                dtsg =
                  pHtml.match(/"DTSGInitialData",\s*\[\],\s*\{"token":"([^"]+)"/)?.[1] ||
                  pHtml.match(/"token":"(NA[^"]+)"/)?.[1] ||
                  "";
              }
              let s = 0;
              for (let i = 0; i < dtsg.length; i++) s += dtsg.charCodeAt(i);
              const jazoest = dtsg ? "2" + s : "";

              if (!fd.username) {
                return { ok: false, error: "Gagal baca form profil (username kosong). Buka instagram.com/accounts/edit/ lalu coba lagi." };
              }
              const body = new URLSearchParams({
                biography: bioText,
                chaining_enabled: "on",
                external_url: fd.external_url || "",
                first_name: fd.first_name || "",
                username: fd.username,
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
                error: eJson?.message?.errors?.[0] || (typeof eJson?.message === "object" ? JSON.stringify(eJson.message) : eJson?.message) || eRaw.slice(0, 250) || `HTTP ${eRes.status}`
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

      if (type === "UPLOAD_VIDEO_STORY") {
        const sess = await getIgSession();
        const videoBlob = base64ToBlob(msg.videoBase64);
        const thumbBlob = base64ToBlob(msg.thumbBase64);
        const uploadId = String(Date.now());
        const rand = Math.floor(1000000000 + Math.random() * 8999999999);
        const uploadName = `${uploadId}_0_${rand}`;
        const waterfallId = crypto.randomUUID();
        const w = msg.width || 720;
        const h = msg.height || 1280;
        const duration = Number(msg.duration || 5);

        const ruploadParams = JSON.stringify({
          extract_cover_frame: "1",
          content_tags: "has-overlay",
          for_album: "1",
          retry_context: JSON.stringify({ num_step_auto_retry: 0, num_reupload: 0, num_step_manual_retry: 0 }),
          media_type: "2",
          xsharing_user_ids: JSON.stringify([sess.dsUserId]),
          upload_id: uploadId,
          upload_media_duration_ms: String(Math.round(duration * 1000)),
          upload_media_width: String(w),
          upload_media_height: String(h)
        });

        const initHeaders = {
          ...sess.headers,
          "x-instagram-rupload-params": ruploadParams,
          "x_fb_video_waterfall_id": waterfallId
        };
        const initRes = await fetch(`https://i.instagram.com/rupload_igvideo/${uploadName}`, {
          method: "GET",
          credentials: "omit",
          headers: initHeaders
        });
        if (!initRes.ok) throw new Error(`Init video upload gagal (HTTP ${initRes.status})`);

        const upRes = await fetch(`https://i.instagram.com/rupload_igvideo/${uploadName}`, {
          method: "POST",
          credentials: "omit",
          headers: {
            ...initHeaders,
            "offset": "0",
            "x-entity-name": uploadName,
            "x-entity-length": String(videoBlob.size),
            "content-type": "application/octet-stream",
            "x-entity-type": "video/mp4"
          },
          body: videoBlob
        });
        const upRaw = await upRes.text();
        let upJson = null;
        try { upJson = JSON.parse(upRaw); } catch {}
        if (!upRes.ok || (upJson?.status && upJson.status !== "ok")) {
          throw new Error(upJson?.message || `Upload video gagal (HTTP ${upRes.status})`);
        }

        // Upload cover thumbnail using same uploadId
        const thumbName = `${uploadId}_0_${Math.floor(1000000000 + Math.random() * 8999999999)}`;
        const thumbParams = JSON.stringify({
          media_type: "1",
          xsharing_user_ids: "[]",
          upload_id: uploadId
        });
        await fetch(`https://i.instagram.com/rupload_igphoto/${thumbName}`, {
          method: "POST",
          credentials: "omit",
          headers: {
            ...sess.headers,
            "content-type": "application/octet-stream",
            "x-entity-type": "image/jpeg",
            "x-entity-name": thumbName,
            "x-entity-length": String(thumbBlob.size),
            "offset": "0",
            "x-instagram-rupload-params": thumbParams
          },
          body: thumbBlob
        });

        const ts = Math.floor(Date.now() / 1000);
        const cfgParams = {
          _uid: sess.dsUserId,
          _uuid: sess.device.uuid,
          _csrftoken: sess.csrfToken,
          device_id: sess.device.androidId,
          composition_id: crypto.randomUUID(),
          upload_id: uploadId,
          source_type: "3",
          configure_mode: "1",
          creation_surface: "camera",
          capture_type: "normal",
          original_media_type: "video",
          camera_position: "back",
          client_timestamp: String(ts),
          client_shared_at: String(ts - 7),
          timezone_offset: "25200",
          length: duration,
          clips: [{ length: duration, source_type: "3", camera_position: "back" }],
          audio_muted: false,
          poster_frame_index: 0,
          supported_capabilities_new: JSON.stringify([
            { name: "SUPPORTED_SDK_VERSIONS", value: "133.0,134.0,135.0,136.0,137.0,138.0,139.0,140.0,141.0,142.0" }
          ]),
          device: {
            manufacturer: "samsung",
            model: "SM-S918B",
            android_version: 33,
            android_release: "13"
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

        let cfgOut = null;
        for (let attempt = 0; attempt < 12; attempt++) {
          await new Promise((r) => setTimeout(r, attempt === 0 ? 2500 : 5000));
          try {
            cfgOut = await igFetch("/api/v1/media/configure_to_story/?video=1", {
              method: "POST",
              headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
              body: cfgBody
            });
            break;
          } catch (e) {
            if (String(e.message).includes("Transcode not finished yet") && attempt < 11) {
              continue;
            }
            throw e;
          }
        }
        sendResponse({ ok: true, data: cfgOut?.data });
        return;
      }

      if (type === "DETECT_MY_STORIES") {
        let tabs = await chrome.tabs.query({ active: true, currentWindow: true, url: "*://www.instagram.com/*" });
        if (!tabs || tabs.length === 0) {
          tabs = await chrome.tabs.query({ url: "*://www.instagram.com/*" });
        }
        let mediaIds = [];
        if (tabs && tabs.length > 0) {
          const [{ result }] = await chrome.scripting.executeScript({
            target: { tabId: tabs[0].id },
            world: "MAIN",
            func: async () => {
              try {
                const csrf = document.cookie.match(/csrftoken=([^;]+)/)?.[1] || "";
                const uid = document.cookie.match(/ds_user_id=(\d+)/)?.[1] || "";
                if (!uid) return [];
                const html = document.documentElement.innerHTML;
                const dtsg = html.match(/"DTSGInitialData",\[\],\{"token":"([^"]+)"/)?.[1] || html.match(/"token":"(NA[^"]+)"/)?.[1] || "";
                const lsd = html.match(/"LSD",\[\],\{"token":"([^"]+)"/)?.[1] || "";
                const headers = {
                  "X-IG-App-ID": "936619743392459",
                  "X-ASBD-ID": "129477",
                  "X-Requested-With": "XMLHttpRequest",
                  "X-CSRFToken": csrf,
                  "Content-Type": "application/x-www-form-urlencoded",
                  "X-FB-Friendly-Name": "PolarisStoriesV3ReelPageStandaloneQuery"
                };
                if (lsd) headers["X-FB-LSD"] = lsd;
                const p = new URLSearchParams({
                  av: uid,
                  __user: "0",
                  __a: "1",
                  dpr: "1",
                  __comet_req: "7",
                  fb_dtsg: dtsg,
                  lsd,
                  fb_api_caller_class: "RelayModern",
                  fb_api_req_friendly_name: "PolarisStoriesV3ReelPageStandaloneQuery",
                  server_timestamps: "true",
                  variables: JSON.stringify({
                    media_id: null,
                    reel_ids_arr: [uid],
                    __relay_internal__pv__PolarisCommunityNoteStoriesLabelEnabledrelayprovider: true
                  }),
                  doc_id: "28449850404637481"
                });
                const gRes = await fetch("https://www.instagram.com/graphql/query", {
                  method: "POST",
                  credentials: "include",
                  headers,
                  body: p
                });
                if (gRes.ok) {
                  const gJson = await gRes.json();
                  const items = gJson?.data?.xdt_api__v1__feed__reels_media?.reels_media?.[0]?.items || [];
                  return items.map((it) => String(it.pk || it.id).split("_")[0]).filter(Boolean);
                }
              } catch {}
              return [];
            }
          });
          if (Array.isArray(result)) mediaIds = result;
        }
        if (mediaIds.length === 0) {
          const sess = await getIgSession();
          const out = await igFetch(`/api/v1/feed/user/${sess.dsUserId}/story/`);
          const items = out.data?.reel?.items || [];
          mediaIds = items.map((it) => String(it.pk || it.id).split("_")[0]).filter(Boolean);
        }
        if (mediaIds.length === 0) throw new Error("Tidak ada Story aktif saat ini.");
        sendResponse({ ok: true, mediaIds });
        return;
      }

      if (type === "CREATE_HIGHLIGHT") {
        const sess = await getIgSession();
        const mediaIds = (msg.mediaIds || []).map(String);
        if (mediaIds.length === 0) throw new Error("Daftar ID Story kosong.");
        const title = String(msg.title || "Highlights").slice(0, 16);
        const cover = JSON.stringify({
          media_id: mediaIds[0],
          crop_rect: "[0.0,0.21830457,1.0,0.78094524]"
        });
        const body = new URLSearchParams({
          signed_body: "SIGNATURE." + JSON.stringify({
            _uid: sess.dsUserId,
            _uuid: sess.device.uuid,
            creation_id: String(Date.now()),
            media_ids: JSON.stringify(mediaIds),
            cover,
            source: "self_profile",
            title
          })
        });
        const out = await igFetch("/api/v1/highlights/create_reel/", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
          body
        });
        sendResponse({ ok: true, data: out.data });
        return;
      }

      if (type === "RESOLVE_USER_ID") {
        let target = String(msg.target || "").trim().replace(/^@/, "");
        if (/^\d+$/.test(target)) {
          sendResponse({ ok: true, userId: target, username: target });
          return;
        }
        const sess = await getIgSession();
        const reqHeaders = {
          "X-IG-App-ID": "936619743392459",
          "X-ASBD-ID": "129477",
          "X-Requested-With": "XMLHttpRequest",
          "X-CSRFToken": sess.csrfToken
        };
        let userId = "";
        try {
          const pRes = await fetch(`https://www.instagram.com/${encodeURIComponent(target)}/`, { credentials: "include" });
          if (pRes.ok) {
            const html = await pRes.text();
            const esc = target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const m =
              html.match(/property="instapp:owner_user_id"\s+content="(\d+)"/i) ||
              html.match(/instagram:\/\/user\?id=(\d+)/i) ||
              html.match(/"owner_user_id":\s*"?(\d+)"?/i) ||
              html.match(/"page_id"\s*:\s*"profilePage_(\d+)"/i) ||
              html.match(new RegExp('"id"\\s*:\\s*"(\\d+)"[^}]{0,300}"username"\\s*:\\s*"' + esc + '"', "i")) ||
              html.match(new RegExp('"pk"\\s*:\\s*"(\\d+)"[^}]{0,300}"username"\\s*:\\s*"' + esc + '"', "i"));
            if (m?.[1]) userId = m[1];
          }
        } catch {}
        if (!userId) {
          try {
            const r = await fetch(`https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(target)}`, { credentials: "include", headers: reqHeaders });
            if (r.ok) {
              const j = await r.json();
              userId = String(j?.data?.user?.id || j?.data?.user?.pk || "");
            }
          } catch {}
        }
        if (!userId) {
          try {
            const r = await fetch(`https://www.instagram.com/api/v1/users/search/?q=${encodeURIComponent(target)}&count=10`, { credentials: "include", headers: reqHeaders });
            if (r.ok) {
              const j = await r.json();
              const found = (j.users || []).find((u) => u?.username?.toLowerCase() === target.toLowerCase());
              if (found) userId = String(found.pk || found.id || "");
            }
          } catch {}
        }
        if (!userId) throw new Error(`Username @${target} tidak ditemukan.`);
        sendResponse({ ok: true, userId, username: target });
        return;
      }

      if (type === "GRAB_FOLLOWERS_PAGE") {
        const sess = await getIgSession();
        const userId = String(msg.userId);
        const reqHeaders = {
          "X-IG-App-ID": "936619743392459",
          "X-ASBD-ID": "129477",
          "X-Requested-With": "XMLHttpRequest",
          "X-CSRFToken": sess.csrfToken
        };
        if (msg.mode === "gql") {
          const gAfter = msg.cursor || "";
          const gRes = await fetch(
            `https://www.instagram.com/graphql/query/?query_hash=c76146de99bb02f6415203be841dd25a&variables=${encodeURIComponent(JSON.stringify({ id: userId, include_reel: false, fetch_mutual: false, first: 50, after: gAfter }))}`,
            { credentials: "include", headers: reqHeaders }
          );
          if (gRes.status === 429) { sendResponse({ ok: false, rateLimit: true, error: "Rate limit (429)" }); return; }
          if (!gRes.ok) throw new Error(`HTTP ${gRes.status}`);
          const gData = await gRes.json();
          const edge = gData?.data?.user?.edge_followed_by;
          const uids = [];
          for (const ed of (edge?.edges || [])) {
            if (ed?.node?.id) uids.push(String(ed.node.id));
          }
          const nextCursor = (edge?.page_info?.has_next_page && edge?.page_info?.end_cursor) ? edge.page_info.end_cursor : "";
          sendResponse({ ok: true, uids, nextCursor, mode: "gql" });
          return;
        }

        const q = new URLSearchParams({ count: "50" });
        if (msg.cursor) q.set("max_id", msg.cursor);
        const res = await fetch(`https://www.instagram.com/api/v1/friendships/${userId}/followers/?${q.toString()}`, {
          credentials: "include",
          headers: reqHeaders
        });
        if (res.status === 429) { sendResponse({ ok: false, rateLimit: true, error: "Rate limit (429)" }); return; }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rawBody = await res.text();
        if (rawBody.includes("<!DOCTYPE") || rawBody.includes("<html")) {
          throw new Error("Instagram mengembalikan HTML (cek login/checkpoint).");
        }
        const data = JSON.parse(rawBody);
        const users = data?.users || [];
        if (users.length === 0 && !msg.cursor) {
          const gRes = await fetch(
            `https://www.instagram.com/graphql/query/?query_hash=c76146de99bb02f6415203be841dd25a&variables=${encodeURIComponent(JSON.stringify({ id: userId, include_reel: false, fetch_mutual: false, first: 50, after: "" }))}`,
            { credentials: "include", headers: reqHeaders }
          );
          if (gRes.ok) {
            const gData = await gRes.json();
            const edge = gData?.data?.user?.edge_followed_by;
            const uids = [];
            for (const ed of (edge?.edges || [])) {
              if (ed?.node?.id) uids.push(String(ed.node.id));
            }
            const nextCursor = (edge?.page_info?.has_next_page && edge?.page_info?.end_cursor) ? edge.page_info.end_cursor : "";
            sendResponse({ ok: true, uids, nextCursor, mode: "gql" });
            return;
          }
        }
        const uids = [];
        for (const u of users) {
          const uId = u?.pk || u?.id || u?.pk_id;
          if (uId) uids.push(String(uId));
        }
        const nextCursor = data?.next_max_id || "";
        sendResponse({ ok: true, uids, nextCursor, mode: "rest" });
        return;
      }

      if (type === "FOLLOW_ACTION") {
        let targetRaw = String(msg.userId || "").trim().replace(/^@/, "");
        if (!/^\d+$/.test(targetRaw)) {
          const sess = await getIgSession();
          const r = await fetch(`https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(targetRaw)}`, {
            credentials: "include",
            headers: { "X-IG-App-ID": "936619743392459", "X-ASBD-ID": "129477", "X-Requested-With": "XMLHttpRequest", "X-CSRFToken": sess.csrfToken }
          });
          if (r.ok) {
            const j = await r.json();
            targetRaw = String(j?.data?.user?.id || j?.data?.user?.pk || "");
          }
        }
        if (!/^\d+$/.test(targetRaw)) throw new Error(`Target tidak valid: ${msg.userId}`);

        let tabs = await chrome.tabs.query({ active: true, currentWindow: true, url: "*://www.instagram.com/*" });
        if (!tabs || tabs.length === 0) {
          tabs = await chrome.tabs.query({ url: "*://www.instagram.com/*" });
        }
        if (!tabs || tabs.length === 0) {
          throw new Error("Buka tab instagram.com terlebih dahulu untuk menjalankan Follow.");
        }
        const [{ result }] = await chrome.scripting.executeScript({
          target: { tabId: tabs[0].id },
          world: "MAIN",
          args: [targetRaw],
          func: async (uid) => {
            try {
              const csrf = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/)?.[1] || "";
              const viewerId = document.cookie.match(/(?:^|;\s*)ds_user_id=([^;]+)/)?.[1] || "";
              const html = document.documentElement.innerHTML;
              const getVal = (reg, def) => { const m = html.match(reg); return m ? m[1] : def; };
              const dtsg = getVal(/"DTSGInitialData",\[\],\{"token":"([^"]+)"/, getVal(/["']token["']:["'](NA[^"']+)["']/, document.querySelector('input[name="fb_dtsg"]')?.value || ""));
              const lsd = getVal(/"LSD",\[\],\{"token":"([^"]+)"/, document.querySelector('input[name="lsd"]')?.value || "");
              const hs = getVal(/"haste_session":"([^"]+)"/, "20703.HYP:instagram_web_pkg.2.1...0");
              const rev = getVal(/"rev":(\d+)/, getVal(/"server_revision":(\d+)/, "1046928129"));
              const hsi = getVal(/"hsi":"([^"]+)"/, "");
              const s = getVal(/"s":"([^"]+)"/, "");
              const spinR = getVal(/"spin_r":(\d+)/, rev);
              const spinB = getVal(/"spin_b":"([^"]+)"/, "trunk");
              const spinT = getVal(/"spin_t":(\d+)/, String(Math.floor(Date.now() / 1000)));
              const dyn = getVal(/"dyn":"([^"]+)"/, "");
              const csr = getVal(/"csr":"([^"]+)"/, "");
              let jazoest = "26125";
              if (dtsg) { let sum = 0; for (let j = 0; j < dtsg.length; j++) sum += dtsg.charCodeAt(j); jazoest = "2" + sum; }

              const reqHeaders = {
                "X-CSRFToken": csrf,
                "X-IG-App-ID": "936619743392459",
                "X-ASBD-ID": "129477",
                "X-FB-Friendly-Name": "usePolarisFollowMutation",
                "X-Requested-With": "XMLHttpRequest",
                "Accept": "*/*",
                "Content-Type": "application/x-www-form-urlencoded"
              };
              if (lsd) reqHeaders["X-FB-LSD"] = lsd;

              const payload = new URLSearchParams();
              payload.append("av", viewerId);
              payload.append("__user", "0");
              payload.append("__a", "1");
              payload.append("__req", Math.floor(Math.random() * 30 + 10).toString(36));
              payload.append("__hs", hs);
              payload.append("dpr", "1");
              payload.append("__ccg", "GOOD");
              payload.append("__rev", rev);
              if (s) payload.append("__s", s);
              if (hsi) payload.append("__hsi", hsi);
              if (dyn) payload.append("__dyn", dyn);
              if (csr) payload.append("__csr", csr);
              payload.append("__comet_req", "29");
              payload.append("fb_dtsg", dtsg);
              payload.append("jazoest", jazoest);
              if (lsd) payload.append("lsd", lsd);
              payload.append("__spin_r", spinR);
              payload.append("__spin_b", spinB);
              payload.append("__spin_t", spinT);
              payload.append("__jssesw", "1");
              payload.append("fb_api_caller_class", "RelayModern");
              payload.append("fb_api_req_friendly_name", "usePolarisFollowMutation");
              payload.append("variables", JSON.stringify({
                target_user_id: uid,
                container_module: "profile",
                nav_chain: "PolarisFeedRoot:feedPage:2:topnav-link,PolarisProfilePostsTabRoot:profilePage:3:unexpected"
              }));
              payload.append("server_timestamps", "true");
              payload.append("doc_id", "7275591572570580");

              const fRes = await fetch(window.location.origin + "/graphql/query", {
                method: "POST",
                headers: reqHeaders,
                body: payload.toString(),
                credentials: "include"
              });
              const rawBody = await fRes.text();
              if (rawBody.includes("<!DOCTYPE") || rawBody.includes("<html")) {
                return { ok: false, error: "Server mengembalikan HTML (cek checkpoint/login)." };
              }
              const fData = JSON.parse(rawBody);
              if (fData?.spam === true) return { ok: false, error: "Action Block / Spam" };
              const resData = fData?.data?.xdt_create_friendship;
              if (resData?.friendship_status?.following) {
                return { ok: true, note: resData.username ? `(@${resData.username})` : "" };
              }
              if (resData?.friendship_status?.outgoing_request) {
                return { ok: true, note: `(Requested${resData.username ? " @" + resData.username : ""})` };
              }
              if (fData?.errors?.length) {
                return { ok: false, error: fData.errors[0].message || JSON.stringify(fData.errors[0]) };
              }
              return { ok: false, error: fData?.message || "Status tidak berubah" };
            } catch (e) {
              return { ok: false, error: e?.message || String(e) };
            }
          }
        });
        sendResponse(result || { ok: false, error: "Gagal eksekusi Follow di tab IG" });
        return;
      }

      if (type === "GET_INBOX") {
        if (msg.folder === "friends") {
          const sess = await getIgSession();
          const out = await igWebFetch(`/api/v1/friendships/${sess.dsUserId}/following/?count=50`);
          const threads = (out.data?.users || []).map((u) => ({
            thread_id: "uid:" + String(u.pk || u.id),
            title: u.username || String(u.pk || u.id),
            is_group: false
          }));
          sendResponse({ ok: true, threads });
          return;
        }
        const folder = msg.folder === "pending" ? "pending_inbox" : "inbox";
        const out = await igWebFetch(`/api/v1/direct_v2/${folder}/?limit=20`);
        const threads = (out.data?.inbox?.threads || []).map((th) => ({
          thread_id: String(th.thread_id),
          title: th.thread_title || "Tanpa Judul",
          is_group: Boolean(th.is_group)
        }));
        sendResponse({ ok: true, threads });
        return;
      }

      if (type === "APPROVE_THREAD") {
        const out = await igWebFetch(`/api/v1/direct_v2/threads/${msg.threadId}/approve/`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" }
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
        const cleanUids = msg.uids.map((u) => String(u).replace(/^uid:/, ""));
        const body = new URLSearchParams({
          recipient_users: JSON.stringify(cleanUids),
          thread_title: String(msg.title || "Grup Baru")
        });
        const out = await igWebFetch("/api/v1/direct_v2/create_group_thread/", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body
        });
        sendResponse({ ok: true, threadId: out.data?.thread_id || "", data: out.data });
        return;
      }

      if (type === "ADD_TO_GROUP") {
        const cleanUids = msg.uids.map((u) => String(u).replace(/^uid:/, ""));
        const body = new URLSearchParams({
          user_ids: JSON.stringify(cleanUids)
        });
        const out = await igWebFetch(`/api/v1/direct_v2/threads/${msg.threadId}/add_user/`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body
        });
        sendResponse({ ok: true, data: out.data });
        return;
      }

      if (type === "LEAVE_GROUP") {
        const out = await igWebFetch(`/api/v1/direct_v2/threads/${msg.threadId}/leave/`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" }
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
