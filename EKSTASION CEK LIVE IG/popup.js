// ==========================================================
// 1. ENGINE 3D GHOST RIDER SKULL ANATOMY & REALTIME FLAMES
// ==========================================================
const canvas = document.getElementById('canvas3d');
const ctx = canvas.getContext('2d');
const mainCard = document.getElementById('mainCard');

const width = canvas.width = 420;
const height = canvas.height = 600;
let mouseX = 0;
let mouseY = 0;
let targetX = 0;
let targetY = 0;
let isScanning = false;
let animTick = 0;

window.addEventListener('mousemove', (e) => {
  targetX = (e.clientX - width / 2);
  targetY = (e.clientY - height / 2);
});

// Partikel Bara Api Ambien Latar
const emberCount = 50;
const embers = [];
for (let i = 0; i < emberCount; i++) {
  embers.push({
    x: (Math.random() - 0.5) * 500,
    y: Math.random() * 600 - 300,
    z: (Math.random() - 0.5) * 400,
    speedY: Math.random() * 1.8 + 0.8,
    size: Math.random() * 2.2 + 0.8
  });
}

// Simulasi Kobaran Api Menjulang Ghost Rider (Hellfire)
const flameCount = 175;
const flames = [];

function spawnFlame(p) {
  // Emitter melingkupi kubah tengkorak
  const u = (Math.random() - 0.5) * 140;
  p.x = u;
  p.y = -65 - Math.random() * 55 - Math.abs(u) * 0.25;
  p.z = (Math.random() - 0.5) * 80;
  p.vy = -(Math.random() * 3.5 + 2.5);
  p.vx = (Math.random() - 0.5) * 1.6;
  p.vz = (Math.random() - 0.5) * 1.4;
  p.life = 0;
  p.maxLife = Math.random() * 30 + 18;
  p.size = Math.random() * 18 + 12;
  return p;
}

for (let i = 0; i < flameCount; i++) {
  const p = spawnFlame({});
  p.life = Math.random() * p.maxLife;
  flames.push(p);
}

function render3D() {
  ctx.clearRect(0, 0, width, height);
  animTick += 0.025;

  mouseX += (targetX - mouseX) * 0.06;
  mouseY += (targetY - mouseY) * 0.06;

  const fov = 380;
  const centerX = width / 2;
  const centerY = height / 2 - 5;

  // Sudut Rotasi 3D
  const radY = (mouseX * 0.003) + Math.sin(animTick * 0.7) * 0.05;
  const radX = -(mouseY * 0.003) + Math.cos(animTick * 0.5) * 0.04;
  const cosY = Math.cos(radY), sinY = Math.sin(radY);
  const cosX = Math.cos(radX), sinX = Math.sin(radX);

  function project3D(x, y, z) {
    let x1 = x * cosY - z * sinY;
    let z1 = x * sinY + z * cosY;
    let y2 = y * cosX - z1 * sinX;
    let z2 = y * sinX + z1 * cosX;
    const depth = z2 + 280;
    const scale = depth > 0 ? fov / (fov + depth) : 0;
    return {
      x: centerX + x1 * scale * 1.45,
      y: centerY + y2 * scale * 1.45,
      scale: scale,
      z: z2
    };
  }

  // 1. Pancaran Aura Crimson di Belakang Kepala
  const auraGrad = ctx.createRadialGradient(centerX, centerY - 40, 10, centerX, centerY - 40, 195);
  auraGrad.addColorStop(0, 'rgba(255, 60, 0, 0.48)');
  auraGrad.addColorStop(0.35, 'rgba(220, 10, 40, 0.28)');
  auraGrad.addColorStop(0.7, 'rgba(80, 0, 15, 0.12)');
  auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(centerX, centerY - 40, 195, 0, Math.PI * 2);
  ctx.fill();

  // 2. Partikel Bara Api Latar
  const emberSpeed = isScanning ? 3.5 : 1.2;
  for (let i = 0; i < emberCount; i++) {
    const e = embers[i];
    e.y -= e.speedY * emberSpeed;
    if (e.y < -280) {
      e.y = 280;
      e.x = (Math.random() - 0.5) * 500;
      e.z = (Math.random() - 0.5) * 400;
    }
    const scale = fov / (fov + e.z + 280);
    const projX = centerX + e.x * scale;
    const projY = centerY + e.y * scale;

    ctx.beginPath();
    ctx.arc(projX, projY, Math.max(0.6, e.size * scale), 0, Math.PI * 2);
    ctx.fillStyle = isScanning ? '#ff6600' : '#ff0033';
    ctx.globalAlpha = Math.max(0.2, (1 - (e.z + 200) / 600) * 0.7);
    ctx.fill();
  }
  ctx.globalAlpha = 1.0;

  // 3. Render Kobaran Api Ghost Rider (Additive Flame Layer)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < flameCount; i++) {
    const f = flames[i];
    f.life++;
    f.y += f.vy;
    f.x += f.vx + Math.sin(animTick * 4 + f.life * 0.15) * 1.1;
    f.z += f.vz;

    if (f.life >= f.maxLife) {
      spawnFlame(f);
    }

    const proj = project3D(f.x, f.y, f.z);
    if (proj.scale > 0) {
      const progress = f.life / f.maxLife;
      const currentRadius = f.size * proj.scale * (1 - progress * 0.65);

      const grad = ctx.createRadialGradient(proj.x, proj.y, 0, proj.x, proj.y, Math.max(1, currentRadius));
      if (progress < 0.25) {
        grad.addColorStop(0, 'rgba(255, 255, 220, 0.95)');
        grad.addColorStop(0.4, 'rgba(255, 175, 20, 0.8)');
        grad.addColorStop(1, 'rgba(255, 50, 0, 0)');
      } else if (progress < 0.65) {
        grad.addColorStop(0, 'rgba(255, 140, 20, 0.75)');
        grad.addColorStop(0.5, 'rgba(230, 30, 10, 0.45)');
        grad.addColorStop(1, 'rgba(160, 0, 20, 0)');
      } else {
        grad.addColorStop(0, 'rgba(230, 20, 0, 0.4)');
        grad.addColorStop(0.7, 'rgba(100, 0, 15, 0.2)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, Math.max(1, currentRadius), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 4. Pembentukan Jalur Vektor Anatomi Tengkorak
  function drawPath(points, close = true) {
    ctx.beginPath();
    const p0 = project3D(...points[0]);
    ctx.moveTo(p0.x, p0.y);
    for (let i = 1; i < points.length; i++) {
      const p = project3D(...points[i]);
      ctx.lineTo(p.x, p.y);
    }
    if (close) ctx.closePath();
  }

  // --- Siluet Tulang Luar Kranium (Cranial Skull Silhouette) ---
  const craniumContour = [
    [0, -135, 15],
    [32, -132, 12], [58, -118, 5], [78, -90, -5],
    [86, -60, 0], [74, -38, 12], [62, -30, 20],
    [88, -12, 28], [82, 14, 38], [66, 28, 42],
    [48, 32, 45], [44, 46, 42], [42, 60, 28],
    [24, 76, 40], [0, 80, 46],
    [-24, 76, 40], [-42, 60, 28], [-44, 46, 42],
    [-48, 32, 45], [-66, 28, 42], [-82, 14, 38], [-88, -12, 28],
    [-62, -30, 20], [-74, -38, 12], [-86, -60, 0],
    [-78, -90, -5], [-58, -118, 5], [-32, -132, 12]
  ];

  // Shading Dasar Solid Tengkorak
  drawPath(craniumContour);
  ctx.fillStyle = 'rgba(18, 2, 5, 0.95)';
  ctx.fill();

  // Garis Kontur Luar Tengkorak
  ctx.lineWidth = isScanning ? 2.4 : 1.8;
  ctx.strokeStyle = isScanning ? 'rgba(255, 90, 20, 0.98)' : 'rgba(255, 30, 60, 0.85)';
  ctx.shadowBlur = isScanning ? 20 : 12;
  ctx.shadowColor = '#ff2600';
  ctx.stroke();

  // --- Kerutan & Lekukan Alis Menukik Tajam (Furrowed Brow Ridge) ---
  const browRidge = [
    [-62, -42, 44], [-40, -48, 52], [-14, -40, 62],
    [0, -44, 65],
    [14, -40, 62], [40, -48, 52], [62, -42, 44]
  ];
  drawPath(browRidge, false);
  ctx.stroke();

  // Kerutan Dahi Vertikal (Menyeramkan)
  drawPath([[0, -78, 55], [0, -45, 65]], false);
  ctx.stroke();
  drawPath([[-14, -72, 52], [-8, -43, 62]], false);
  ctx.stroke();
  drawPath([[14, -72, 52], [8, -43, 62]], false);
  ctx.stroke();

  // Garis Temporal (Pelipis Cekung)
  drawPath([[-58, -85, 20], [-62, -32, 25]], false);
  ctx.stroke();
  drawPath([[58, -85, 20], [62, -32, 25]], false);
  ctx.stroke();

  // --- Rongga Soket Mata Besar & Menakutkan (Deep Dark Sockets) ---
  const leftEyeSocket = [
    [-14, -36, 58], [-38, -44, 52], [-54, -30, 42],
    [-52, -10, 42], [-32, 0, 48], [-16, -12, 54]
  ];
  const rightEyeSocket = [
    [14, -36, 58], [38, -44, 52], [54, -30, 42],
    [52, -10, 42], [32, 0, 48], [16, -12, 54]
  ];

  [leftEyeSocket, rightEyeSocket].forEach(socket => {
    drawPath(socket);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.98)';
    ctx.fill();
    ctx.stroke();
  });

  // --- Rongga Hidung Segitiga Terbalik (Inverted Piriform Cavity) ---
  const nasalCavity = [
    [0, -18, 62], [-12, 10, 52], [-3, 16, 50], [0, 8, 52], [3, 16, 50], [12, 10, 52]
  ];
  drawPath(nasalCavity);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.98)';
  ctx.fill();
  ctx.stroke();

  // Garis Sekat Tulang Pipi (Cheekbone Insets)
  drawPath([[-52, -8, 42], [-74, 10, 36], [-46, 22, 44]], false);
  ctx.stroke();
  drawPath([[52, -8, 42], [74, 10, 36], [46, 22, 44]], false);
  ctx.stroke();

  // --- Deretan Gigi & Rahang Tengkorak (Teeth & Jaw Alignment) ---
  drawPath([[-36, 42, 40], [36, 42, 40]], false);
  ctx.stroke();

  const toothLines = [
    [[-26, 32, 43], [-26, 52, 40]],
    [[-16, 30, 47], [-16, 54, 43]],
    [[-6, 29, 49], [-6, 55, 45]],
    [[6, 29, 49], [6, 55, 45]],
    [[16, 30, 47], [16, 54, 43]],
    [[26, 32, 43], [26, 52, 40]]
  ];
  toothLines.forEach(line => {
    drawPath(line, false);
    ctx.stroke();
  });

  drawPath([[-36, 28, 44], [0, 26, 52], [36, 28, 44]], false);
  ctx.stroke();
  drawPath([[-28, 56, 40], [0, 58, 46], [28, 56, 40]], false);
  ctx.stroke();

  // --- Bola Mata Kobaran Api Menembus Rongga Gelap ---
  const leftPupil = project3D(-34, -20, 44);
  const rightPupil = project3D(34, -20, 44);
  const eyeR = (isScanning ? 7.5 : 5.5) * leftPupil.scale;

  [leftPupil, rightPupil].forEach(eye => {
    if (eye.scale > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(eye.x, eye.y, eyeR * 2.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 70, 0, 0.45)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(eye.x, eye.y, eyeR, 0, Math.PI * 2);
      ctx.fillStyle = isScanning ? '#ffffff' : '#ffea00';
      ctx.shadowBlur = isScanning ? 28 : 20;
      ctx.shadowColor = '#ff3b00';
      ctx.fill();
      ctx.restore();
    }
  });

  ctx.globalAlpha = 1.0;
  ctx.shadowBlur = 0;

  requestAnimationFrame(render3D);
}
render3D();

// ==========================================
// 2. LOGIKA VALIDASI AKUN INSTAGRAM & CONVERT UID
// ==========================================
const inputData = document.getElementById('inputData');
const outputData = document.getElementById('outputData');
const startBtn = document.getElementById('startBtn');
const convertBtn = document.getElementById('convertBtn');
const copyBtn = document.getElementById('copyBtn');
const statusInfo = document.getElementById('statusInfo');
const liveCounter = document.getElementById('liveCounter');

const targetPasswordInput = document.getElementById('targetPasswordInput');
const passwordLockBtn = document.getElementById('passwordLockBtn');
const passwordLockStatus = document.getElementById('passwordLockStatus');

let savedTargetPassword = '';
let isPasswordLocked = false;

// Cegah kotak output diklik/difokuskan
outputData.addEventListener('mousedown', (e) => e.preventDefault());
outputData.addEventListener('focus', () => outputData.blur());

function updateOutputSafely(newValue) {
  const prevScrollTop = outputData.scrollTop;
  outputData.value = newValue;
  outputData.scrollTop = prevScrollTop;
}

function applyPasswordUiState(locked, passwordValue) {
  isPasswordLocked = locked;
  savedTargetPassword = passwordValue || '';
  targetPasswordInput.value = savedTargetPassword;
  targetPasswordInput.readOnly = locked;

  if (locked) {
    passwordLockStatus.textContent = 'TERKUNCI';
    passwordLockStatus.classList.add('locked');
    passwordLockBtn.textContent = 'RESET';
    passwordLockBtn.classList.add('is-reset');
  } else {
    passwordLockStatus.textContent = 'BELUM DIATUR';
    passwordLockStatus.classList.remove('locked');
    passwordLockBtn.textContent = 'KUNCI';
    passwordLockBtn.classList.remove('is-reset');
  }
}

chrome.storage.local.get(['target_default_password'], (res) => {
  const stored = res.target_default_password || '';
  if (stored) {
    applyPasswordUiState(true, stored);
  } else {
    applyPasswordUiState(false, '');
  }
});

passwordLockBtn.addEventListener('click', () => {
  if (isPasswordLocked) {
    chrome.storage.local.remove('target_default_password', () => {
      applyPasswordUiState(false, '');
      targetPasswordInput.focus();
      statusInfo.textContent = 'STATUS: SANDI DIRESET';
    });
  } else {
    const val = targetPasswordInput.value;
    if (!val) {
      statusInfo.textContent = 'STATUS: ISI SANDI DULU!';
      targetPasswordInput.focus();
      return;
    }
    chrome.storage.local.set({ target_default_password: val }, () => {
      applyPasswordUiState(true, val);
      statusInfo.textContent = 'STATUS: SANDI TERKUNCI';
    });
  }
});

function extractUidFromCookies(cookieStr) {
  if (!cookieStr) return null;
  const dsMatch = cookieStr.match(/\bds_user_id=(\d+)/i);
  if (dsMatch) return dsMatch[1];
  const sessMatch = cookieStr.match(/\bsessionid=(\d+)(?:%3A|:)/i);
  if (sessMatch) return sessMatch[1];
  return null;
}

function parseAccountLine(rawLine) {
  const clean = rawLine.trim();
  if (!clean) return null;

  let username = null;
  let uid = null;
  let password = null;
  let cookies = null;

  const hasCookiePair = /(?:ds_user_id|sessionid|csrftoken|mid|ig_did|datr)=/i.test(clean);

  if (clean.includes('|')) {
    const parts = clean.split('|').map((p) => p.trim()).filter(Boolean);
    const cookieIdx = parts.findIndex((p) => /(?:ds_user_id|sessionid|csrftoken|mid)=/i.test(p));

    if (cookieIdx !== -1) {
      cookies = parts[cookieIdx];
      uid = extractUidFromCookies(cookies);
      const beforeCookie = parts.slice(0, cookieIdx);
      if (beforeCookie.length >= 1) {
        if (/^\d+$/.test(beforeCookie[0])) {
          uid = uid || beforeCookie[0];
        } else {
          username = beforeCookie[0].replace(/^@/, '').trim();
        }
      }
      if (beforeCookie.length >= 2) {
        if (/^\d+$/.test(beforeCookie[1]) && !uid) {
          uid = beforeCookie[1];
        } else {
          password = beforeCookie[1];
        }
      }
    } else {
      if (/^\d+$/.test(parts[0])) {
        uid = parts[0];
      } else {
        username = parts[0].replace(/^@/, '').trim();
      }
      if (parts[1] && /^\d+$/.test(parts[1]) && !uid) {
        uid = parts[1];
      } else if (parts[1]) {
        password = parts[1];
      }
    }
  } else if (hasCookiePair) {
    const cookieStartMatch = clean.match(/(?:^|[\s,])((?:mid|ig_did|datr|csrftoken|ds_user_id|sessionid|rur|wd|dpr|ps_l|ps_n)=.+)$/i);
    if (cookieStartMatch) {
      cookies = cookieStartMatch[1].trim();
      uid = extractUidFromCookies(cookies);
      const prefix = clean.slice(0, cookieStartMatch.index).trim();
      if (prefix) {
        const prefixTokens = prefix.split(/[\s,]+/).filter(Boolean);
        for (const tok of prefixTokens) {
          if (/^\d+$/.test(tok)) {
            uid = uid || tok;
          } else if (!username) {
            username = tok.replace(/^@/, '').trim();
          } else if (!password) {
            password = tok;
          }
        }
      }
    } else {
      cookies = clean;
      uid = extractUidFromCookies(cookies);
    }
  } else {
    const tokens = clean.split(/[\s,]+/).filter(Boolean);
    if (tokens.length > 0) {
      if (/^\d+$/.test(tokens[0])) {
        uid = tokens[0];
      } else {
        username = tokens[0].replace(/^@/, '').trim();
      }
      if (tokens[1] && /^\d+$/.test(tokens[1]) && !uid) {
        uid = tokens[1];
      } else if (tokens[1]) {
        password = tokens[1];
      }
    }
  }

  return { username, uid, password, cookies, raw: clean };
}

async function isInstagramLive(username) {
  const cleanUser = username.toLowerCase().trim().replace(/^@/, '');
  if (!cleanUser) return false;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6500);

  try {
    const response = await fetch(`https://www.instagram.com/${encodeURIComponent(cleanUser)}/`, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    });

    clearTimeout(timeoutId);

    if (response.status === 404 || response.status === 410) {
      return false;
    }

    if (response.status === 429) {
      return 'RATE_LIMITED';
    }

    if (response.status !== 200) {
      return false;
    }

    const html = await response.text();
    const lowerHtml = html.toLowerCase();

    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim().toLowerCase() : '';

    const isDeadTitle =
      title.includes('page not found') ||
      title.includes('halaman tidak ditemukan') ||
      title.includes('halaman tidak tersedia') ||
      title.includes("sorry, this page isn't available") ||
      title.includes('content unavailable') ||
      title === 'instagram' ||
      title.startsWith('login') ||
      title.startsWith('masuk');

    if (isDeadTitle) {
      return false;
    }

    const cleanBody = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '').toLowerCase();
    const isDeadBody =
      cleanBody.includes('page not found') ||
      cleanBody.includes('halaman tidak ditemukan') ||
      cleanBody.includes("sorry, this page isn't available") ||
      cleanBody.includes('maaf, halaman ini tidak tersedia') ||
      cleanBody.includes('the link you followed may be broken') ||
      cleanBody.includes('tautan yang anda ikuti mungkin rusak');

    if (isDeadBody) {
      return false;
    }

    const hasUserInTitle =
      title.includes(`@${cleanUser}`) ||
      title.includes(`(${cleanUser})`) ||
      (title.includes(cleanUser) && title.includes('instagram'));

    const hasDeepLink =
      lowerHtml.includes(`instagram://user?username=${cleanUser}`) ||
      lowerHtml.includes(`/_u/${cleanUser}/`) ||
      lowerHtml.includes(`/_u/${cleanUser}`);

    const hasCanonical =
      lowerHtml.includes(`instagram.com/${cleanUser}/`) ||
      lowerHtml.includes(`instagram.com/${cleanUser}`);

    const hasUserMeta = lowerHtml.includes(`"username":"${cleanUser}"`);
    const hasProfileProps = lowerHtml.includes('"is_private"') || lowerHtml.includes('"profile_pic_url"');

    if (hasUserInTitle || hasDeepLink || (hasCanonical && hasProfileProps) || (hasUserMeta && hasProfileProps)) {
      return true;
    }

    return false;
  } catch (error) {
    clearTimeout(timeoutId);
    return false;
  }
}

async function getOrCreateIgTab() {
  const tabs = await chrome.tabs.query({ url: '*://*.instagram.com/*' });
  const existing = tabs.find(t => t.id && t.url && t.url.startsWith('https://www.instagram.com/'));
  if (existing) {
    return { tabId: existing.id, createdByUs: false };
  }

  const created = await chrome.tabs.create({ url: 'https://www.instagram.com/', active: false });
  await new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      chrome.tabs.onUpdated.removeListener(listener);
      resolve();
    };
    const listener = (tabId, changeInfo) => {
      if (tabId === created.id && changeInfo.status === 'complete') {
        setTimeout(finish, 800);
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
    setTimeout(finish, 12000);
  });

  return { tabId: created.id, createdByUs: true };
}

function resolveUidInPageContext(cleanUid) {
  return (async () => {
    let username = '';
    let lastStatus = 0;
    let rateLimited = false;

    const csrf = document.cookie.match(/csrftoken=([^;]+)/)?.[1] || '';
    const reqH = {
      'x-ig-app-id': '936619743392459',
      'x-asbd-id': '129477',
      'x-requested-with': 'XMLHttpRequest'
    };
    if (csrf) reqH['x-csrftoken'] = csrf;

    let lsd = '', dtsg = '';
    try { lsd = window.require('LSD')?.token || ''; } catch (e) {}
    try { dtsg = window.require('DTSGInitialData')?.token || window.require('DTSGInitData')?.token || ''; } catch (e) {}

    if (!lsd || !dtsg) {
      const h = document.documentElement.innerHTML || '';
      if (!lsd) {
        const lm = h.match(/"LSD",\[\],\{"token":"([^"]+)"\}/);
        if (lm && lm[1]) lsd = lm[1];
      }
      if (!dtsg) {
        const dm = h.match(/"DTSGInitialData",\[\],\{"token":"([^"]+)"\}/) || h.match(/"dtsg":\{"token":"([^"]+)"/);
        if (dm && dm[1]) dtsg = dm[1];
      }
    }

    const docIds = [];
    try {
      const dId = window.require('PolarisProfilePageContentQuery_instagramRelayOperation');
      if (dId) docIds.push(String(dId));
    } catch (e) {}
    for (const d of ['28036671149327607', '27937681195819736', '28717443601247930']) {
      if (!docIds.includes(d)) docIds.push(d);
    }

    const gqlVars = JSON.stringify({
      enable_integrity_filters: true,
      id: String(cleanUid),
      render_surface: 'PROFILE',
      __relay_internal__pv__PolarisCannesGuardianExperienceEnabledrelayprovider: true,
      __relay_internal__pv__PolarisCASB976ProfileEnabledrelayprovider: false,
      __relay_internal__pv__PolarisWebSchoolsEnabledrelayprovider: false,
      __relay_internal__pv__PolarisRepostsConsumptionEnabledrelayprovider: false,
      __relay_internal__pv__PolarisShortDramaEnabledrelayprovider: false
    });

    for (const docId of docIds) {
      if (username) break;
      try {
        const gH = Object.assign({}, reqH, {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-FB-Friendly-Name': 'PolarisProfilePageContentQuery'
        });
        if (lsd) gH['X-FB-LSD'] = lsd;
        const body = new URLSearchParams({
          __d: 'www',
          __a: '1',
          __comet_req: '7',
          fb_api_caller_class: 'RelayModern',
          fb_api_req_friendly_name: 'PolarisProfilePageContentQuery',
          doc_id: docId,
          server_timestamps: 'true',
          variables: gqlVars
        });
        if (lsd) body.set('lsd', lsd);
        if (dtsg) body.set('fb_dtsg', dtsg);
        const gRes = await fetch('https://www.instagram.com/api/graphql', {
          method: 'POST',
          headers: gH,
          body: body.toString()
        });
        lastStatus = gRes.status;
        if (gRes.status === 429) rateLimited = true;
        if (gRes.ok) {
          const txt = await gRes.text();
          if (!txt.includes('<!DOCTYPE') && !txt.includes('<html') && !txt.includes('<!doctype')) {
            const gData = JSON.parse(txt);
            if (gData?.data?.user?.username) username = gData.data.user.username;
          }
        }
      } catch (e) {}
    }

    if (!username) {
      for (const uUrl of [
        'https://www.instagram.com/api/v1/users/' + cleanUid + '/info/',
        'https://www.instagram.com/api/v1/users/' + cleanUid + '/usernameinfo/',
        'https://www.instagram.com/api/v1/feed/user/' + cleanUid + '/?count=1',
        'https://www.instagram.com/api/v1/feed/reels_media/?reel_ids=' + cleanUid,
        'https://www.instagram.com/api/v1/highlights/' + cleanUid + '/highlights_tray/'
      ]) {
        if (username) break;
        try {
          const res = await fetch(uUrl, { headers: reqH });
          lastStatus = res.status;
          if (res.status === 429) rateLimited = true;
          if (res.ok) {
            const txt = await res.text();
            if (!txt.includes('<!DOCTYPE') && !txt.includes('<html') && !txt.includes('<!doctype')) {
              const data = JSON.parse(txt);
              const un = data?.user?.username || data?.items?.[0]?.user?.username || data?.reels?.[cleanUid]?.user?.username || data?.reels_media?.[0]?.user?.username || data?.tray?.[0]?.user?.username;
              if (un) username = un;
            }
          }
        } catch (e) {}
      }
    }

    return {
      live: Boolean(username),
      username: username || null,
      rateLimited,
      lastStatus
    };
  })();
}

let activeIgTabSession = null;

async function resolveUidInfo(uid) {
  const cleanUid = String(uid || '').trim();
  if (!/^\d+$/.test(cleanUid)) return { live: false, username: null, lastStatus: 0 };

  try {
    if (!activeIgTabSession) {
      activeIgTabSession = await getOrCreateIgTab();
    }
    const execRes = await chrome.scripting.executeScript({
      target: { tabId: activeIgTabSession.tabId },
      world: 'MAIN',
      func: resolveUidInPageContext,
      args: [cleanUid]
    });
    return execRes?.[0]?.result || { live: false, username: null, lastStatus: 0 };
  } catch (e) {
    return { live: false, username: null, lastStatus: 0 };
  }
}

async function cleanupIgTabSession() {
  if (activeIgTabSession?.createdByUs && activeIgTabSession?.tabId) {
    try {
      await chrome.tabs.remove(activeIgTabSession.tabId);
    } catch (e) {}
  }
  activeIgTabSession = null;
}

async function processParallel(items, concurrency, taskHandler) {
  let index = 0;
  const workers = new Array(concurrency).fill(null).map(async () => {
    while (index < items.length) {
      const currentIndex = index++;
      await taskHandler(items[currentIndex], currentIndex);
    }
  });
  await Promise.all(workers);
}

startBtn.addEventListener('click', async () => {
  const lines = inputData.value.split('\n').filter(line => line.trim().length > 0);

  if (lines.length === 0) {
    statusInfo.textContent = 'STATUS: INPUT KOSONG';
    return;
  }

  startBtn.disabled = true;
  convertBtn.disabled = true;
  updateOutputSafely('');
  liveCounter.textContent = '0';
  isScanning = true;
  mainCard.classList.add('scanning');

  const activeAccounts = [];
  let completedCount = 0;
  let rateLimitHit = false;
  const CONCURRENCY = 2;

  await processParallel(lines, CONCURRENCY, async (rawLine) => {
    const parsed = parseAccountLine(rawLine);
    let displayLabel = '-';

    if (parsed) {
      if (parsed.username) {
        displayLabel = `@${parsed.username}`;
        const result = await isInstagramLive(parsed.username);
        if (result === 'RATE_LIMITED') {
          rateLimitHit = true;
        } else if (result === true) {
          activeAccounts.push(rawLine.trim());
          updateOutputSafely(activeAccounts.join('\n'));
          liveCounter.textContent = String(activeAccounts.length);
        }
      } else if (parsed.uid) {
        displayLabel = `UID:${parsed.uid}`;
        const uidRes = await resolveUidInfo(parsed.uid);
        if (uidRes.rateLimited) {
          rateLimitHit = true;
        } else if (uidRes.live) {
          activeAccounts.push(rawLine.trim());
          updateOutputSafely(activeAccounts.join('\n'));
          liveCounter.textContent = String(activeAccounts.length);
        }
      }
    }

    completedCount++;
    statusInfo.textContent = `PINDAI (${completedCount}/${lines.length}): ${displayLabel}`;
    await new Promise(res => setTimeout(res, 250));
  });

  await cleanupIgTabSession();
  isScanning = false;
  mainCard.classList.remove('scanning');
  startBtn.disabled = false;
  convertBtn.disabled = false;

  if (rateLimitHit) {
    statusInfo.textContent = `SELESAI (RATE LIMIT IG). AKTIF: ${activeAccounts.length}`;
  } else {
    statusInfo.textContent = `SELESAI. AKTIF: ${activeAccounts.length}/${lines.length}`;
  }
});

convertBtn.addEventListener('click', async () => {
  if (!isPasswordLocked || !savedTargetPassword) {
    statusInfo.textContent = 'STATUS: ATUR & KUNCI SANDI DULU!';
    targetPasswordInput.focus();
    return;
  }

  const lines = inputData.value.split('\n').filter(line => line.trim().length > 0);
  if (lines.length === 0) {
    statusInfo.textContent = 'STATUS: INPUT KOSONG';
    return;
  }

  startBtn.disabled = true;
  convertBtn.disabled = true;
  updateOutputSafely('');
  liveCounter.textContent = '0';
  isScanning = true;
  mainCard.classList.add('scanning');

  const convertedResults = [];
  let completedCount = 0;
  let rateLimitHit = false;
  const CONCURRENCY = 2;

  await processParallel(lines, CONCURRENCY, async (rawLine) => {
    const parsed = parseAccountLine(rawLine);
    let label = '-';

    if (parsed) {
      let resolvedUsername = parsed.username;

      if (!resolvedUsername && parsed.uid) {
        label = `UID:${parsed.uid}`;
        const uidRes = await resolveUidInfo(parsed.uid);
        if (uidRes.rateLimited) {
          rateLimitHit = true;
        } else if (uidRes.username) {
          resolvedUsername = uidRes.username;
        }
      } else if (resolvedUsername) {
        label = `@${resolvedUsername}`;
      }

      if (resolvedUsername) {
        const formatted = parsed.cookies
          ? `${resolvedUsername}|${savedTargetPassword}|${parsed.cookies}`
          : `${resolvedUsername}|${savedTargetPassword}`;
        convertedResults.push(formatted);
        updateOutputSafely(convertedResults.join('\n'));
        liveCounter.textContent = String(convertedResults.length);
      }
    }

    completedCount++;
    statusInfo.textContent = `CONVERT (${completedCount}/${lines.length}): ${label}`;
    await new Promise(res => setTimeout(res, 250));
  });

  await cleanupIgTabSession();
  isScanning = false;
  mainCard.classList.remove('scanning');
  startBtn.disabled = false;
  convertBtn.disabled = false;

  if (rateLimitHit) {
    statusInfo.textContent = `CONVERT (RATE LIMIT IG): ${convertedResults.length}/${lines.length}`;
  } else {
    statusInfo.textContent = `CONVERT SELESAI: ${convertedResults.length}/${lines.length}`;
  }
});

copyBtn.addEventListener('click', () => {
  if (!outputData.value.trim()) {
    statusInfo.textContent = 'STATUS: DATA KOSONG';
    return;
  }

  navigator.clipboard.writeText(outputData.value).then(() => {
    const originalText = copyBtn.textContent;
    copyBtn.textContent = 'TERSALIN!';
    setTimeout(() => {
      copyBtn.textContent = originalText;
    }, 1500);
  });
});
