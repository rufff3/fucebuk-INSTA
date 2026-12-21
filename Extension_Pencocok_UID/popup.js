document.addEventListener('DOMContentLoaded', async () => {
  const inputSandi = document.getElementById('input-sandi');
  const btnSetSandi = document.getElementById('btn-set-sandi');
  const btnResetSandi = document.getElementById('btn-reset-sandi');
  const badgeLockStatus = document.getElementById('badge-lock-status');

  const toggleModeCookies = document.getElementById('toggle-mode-cookies');
  const cardModeToggle = document.getElementById('card-mode-toggle');
  const badgeModeStatus = document.getElementById('badge-mode-status');
  const descModeStatus = document.getElementById('desc-mode-status');

  const labelColLeft = document.getElementById('label-col-left');
  const badgeColLeft = document.getElementById('badge-col-left');
  const descColLeft = document.getElementById('desc-col-left');

  const labelColRight = document.getElementById('label-col-right');
  const badgeColRight = document.getElementById('badge-col-right');
  const descColRight = document.getElementById('desc-col-right');

  const inputCookies = document.getElementById('input-cookies');
  const inputRef = document.getElementById('input-ref');
  const btnGenerate = document.getElementById('btn-generate');
  const outputSukses = document.getElementById('output-sukses');
  const outputDobel = document.getElementById('output-dobel');
  const btnCopyAll = document.getElementById('btn-copy-all');
  const panelStatus = document.getElementById('panel-status');

  const valSukses = document.getElementById('val-sukses');
  const valDobel = document.getElementById('val-dobel');
  const valFixed = document.getElementById('val-fixed');
  const valMatched = document.getElementById('val-matched');
  const labelStatMatched = document.getElementById('label-stat-matched');

  let sandiTerkunci = "";

  function tampilkanStatus(pesan, tipe) {
    panelStatus.innerText = pesan;
    panelStatus.className = "";
    if (tipe === "ok") panelStatus.classList.add('status-ok');
    if (tipe === "warn") panelStatus.classList.add('status-warn');
    panelStatus.style.display = "block";

    setTimeout(() => {
      panelStatus.style.display = "none";
    }, 4500);
  }

  // Fungsi sinkronisasi antarmuka saat saklar mode diubah
  function updateTampilanMode(isGantiCookie) {
    if (isGantiCookie) {
      cardModeToggle.classList.add('active-mode');
      badgeModeStatus.innerText = "AKTIF";
      badgeModeStatus.className = "toggle-mode-badge badge-mode-cookie";
      descModeStatus.innerText = "Mode Aktif: Cookies kolom kiri diganti cookies fresh dari kolom kanan.";

      labelColLeft.innerText = "Akun / Cookies Sebelumnya";
      badgeColLeft.innerText = "Data Lama";
      descColLeft.innerHTML = "Data akun lama. Cookies-nya akan diganti dari kanan. Jika di kanan tidak ada, akun tetap dipertahankan.<br><b>Format:</b> <code>UID|Sandi|CookiesLama</code> / <code>UID|Sandi</code>.";

      labelColRight.innerText = "Cookies Baru (Sesi Fresh)";
      badgeColRight.innerText = "Baru";
      descColRight.innerHTML = "Cookies baru pengganti. Akun baru di sini yang belum ada di kiri juga akan dimasukkan otomatis.<br><b>Format:</b> <code>UID|Sandi|CookieBaru</code>, <code>UID|CookieBaru</code>, atau Cookie mentah.";

      labelStatMatched.innerText = "Cookie Baru";
      inputCookies.placeholder = "Paste data akun lama / cookies sebelumnya per baris...\n10001|PassLama|cookie_lama_1\n10002|PassLama|cookie_lama_2";
      inputRef.placeholder = "Paste cookies baru di sini per baris...\n10001|PassLama|sb=...; c_user=10001; (cookie baru)\n10003||sb=...; c_user=10003; (akun tambahan baru)";
    } else {
      cardModeToggle.classList.remove('active-mode');
      badgeModeStatus.innerText = "MATI";
      badgeModeStatus.className = "toggle-mode-badge badge-mode-sandi";
      descModeStatus.innerText = "Mati: Kolom kanan pencocok sandi | Nyala: Kolom kanan perbarui cookies";

      labelColLeft.innerText = "Data Utama (Sesi Aktif)";
      badgeColLeft.innerText = "Utama";
      descColLeft.innerHTML = "Data yang diproses. Jika ditumpuk data 2FA lama, baris berkuki otomatis diprioritaskan.<br><b>Format:</b> <code>UID|Sandi|Cookies</code>, <code>UID|Sandi|2FA</code>, atau Cookie mentah.";

      labelColRight.innerText = "Data Referensi Benar";
      badgeColRight.innerText = "Opsional";
      descColRight.innerHTML = "Pencocok sandi valid berdasarkan UID. Cookie lama diabaikan.<br><b>Format:</b> <code>UID|Sandi_Benar</code> atau baris akun lengkap.";

      labelStatMatched.innerText = "Sandi Cocok";
      inputCookies.placeholder = "Paste data akun per baris...\n1000123|sandiSalah|sb=...; c_user=1000123;\n1000123|sandiLama|2FAKEY123";
      inputRef.placeholder = "(Opsional) Data dengan sandi benar...\n1000123|SandiBenarValid\n1000124|SandiBenarValid|cookie_mati";
    }
  }

  // Load cache dari storage
  const cache = await chrome.storage.local.get(["sandi_tetap", "mode_ganti_cookie"]);
  if (cache.sandi_tetap) {
    sandiTerkunci = cache.sandi_tetap;
    inputSandi.value = sandiTerkunci;
    inputSandi.disabled = true;
    btnSetSandi.style.display = "none";
    btnResetSandi.style.display = "inline-block";
    badgeLockStatus.innerText = "Terkunci";
    badgeLockStatus.style.color = "#34d399";
  }

  if (cache.mode_ganti_cookie) {
    toggleModeCookies.checked = true;
    updateTampilanMode(true);
  } else {
    toggleModeCookies.checked = false;
    updateTampilanMode(false);
  }

  toggleModeCookies.addEventListener('change', async () => {
    const isAktif = toggleModeCookies.checked;
    await chrome.storage.local.set({ "mode_ganti_cookie": isAktif });
    updateTampilanMode(isAktif);
  });

  btnSetSandi.addEventListener('click', async () => {
    const txt = inputSandi.value.trim();
    if (!txt) {
      tampilkanStatus("Isi kata sandi terlebih dahulu!", "warn");
      return;
    }
    sandiTerkunci = txt;
    await chrome.storage.local.set({ "sandi_tetap": sandiTerkunci });

    inputSandi.disabled = true;
    btnSetSandi.style.display = "none";
    btnResetSandi.style.display = "inline-block";
    badgeLockStatus.innerText = "Terkunci";
    badgeLockStatus.style.color = "#34d399";
    tampilkanStatus("Kata sandi berhasil dikunci secara permanen.", "ok");
  });

  btnResetSandi.addEventListener('click', async () => {
    await chrome.storage.local.remove("sandi_tetap");
    sandiTerkunci = "";
    inputSandi.value = "";
    inputSandi.disabled = false;
    btnSetSandi.style.display = "inline-block";
    btnResetSandi.style.display = "none";
    badgeLockStatus.innerText = "Belum Dikunci";
    badgeLockStatus.style.color = "#64748b";
    tampilkanStatus("Kunci kata sandi dibuka kembali.", "warn");
  });

  // Ekstraksi komponen baris
  function parseBaris(baris) {
    const line = baris.trim();
    let rawUid = "";
    let rawPass = "";
    let rawCookie = "";

    if (line.includes('|')) {
      const parts = line.split('|');
      if (parts.length >= 3) {
        rawUid = parts[0].trim();
        rawPass = parts[1].trim();
        rawCookie = parts.slice(2).join('|').trim();
      } else if (parts.length === 2) {
        rawUid = parts[0].trim();
        rawPass = "";
        rawCookie = parts[1].trim();
      }
    } else {
      const matchFirstSpace = line.match(/\s+/);
      if (!matchFirstSpace) {
        rawUid = "";
        rawPass = "";
        rawCookie = line;
      } else {
        const firstSpacePos = matchFirstSpace.index;
        const firstToken = line.slice(0, firstSpacePos).trim();
        const afterFirst = line.slice(firstSpacePos + matchFirstSpace[0].length).trim();

        if (firstToken.includes('=')) {
          rawUid = "";
          rawPass = "";
          rawCookie = line;
        } else {
          rawUid = firstToken;
          const matchSecondSpace = afterFirst.match(/\s+/);
          if (matchSecondSpace) {
            const secondSpacePos = matchSecondSpace.index;
            const secondToken = afterFirst.slice(0, secondSpacePos).trim();
            const afterSecond = afterFirst.slice(secondSpacePos + matchSecondSpace[0].length).trim();

            if (secondToken.includes('=')) {
              rawPass = "";
              rawCookie = afterFirst;
            } else {
              rawPass = secondToken;
              rawCookie = afterSecond;
            }
          } else {
            if (afterFirst.includes('=')) {
              rawPass = "";
              rawCookie = afterFirst;
            } else {
              rawPass = afterFirst;
              rawCookie = "";
            }
          }
        }
      }
    }

    return { rawUid, rawPass, rawCookie };
  }

  // Membuat tabel referensi kata sandi valid (Mode Sandi)
  function buatMapReferensi(rawDataRef) {
    const mapRef = new Map();
    if (!rawDataRef) return mapRef;

    const barisList = rawDataRef.split("\n");
    for (let baris of barisList) {
      const line = baris.trim();
      if (!line) continue;

      let uid = "";
      let pass = "";

      const matchFb = line.match(/c_user=(\d+)/);
      const matchIg = line.match(/ds_user_id=(\d+)/);
      const cookieUid = matchFb ? matchFb[1] : (matchIg ? matchIg[1] : null);

      if (line.includes('|')) {
        const parts = line.split('|');
        uid = parts[0].trim();
        if (parts.length >= 2) {
          pass = parts[1].trim();
        }
      } else {
        const matchSpace = line.match(/\s+/);
        if (matchSpace) {
          uid = line.slice(0, matchSpace.index).trim();
          const sisa = line.slice(matchSpace.index + matchSpace[0].length).trim();
          const matchSpace2 = sisa.match(/\s+/);
          if (matchSpace2) {
            pass = sisa.slice(0, matchSpace2.index).trim();
          } else {
            pass = sisa;
          }
        }
      }

      if (pass) {
        if (uid) mapRef.set(uid, pass);
        if (cookieUid) mapRef.set(cookieUid, pass);
      }
    }
    return mapRef;
  }

  // Deteksi kepemilikan string cookie aktif
  function apakahPunyaCookie(cookieStr, lineStr) {
    if (!cookieStr && !lineStr) return false;
    const gabungan = `${cookieStr || ""} ${lineStr || ""}`;
    if (/c_user=\d+|ds_user_id=\d+|xs=[^;]+|datr=[^;]+|sessionid=[^;]+/i.test(gabungan)) {
      return true;
    }
    if (cookieStr && cookieStr.includes(';') && cookieStr.includes('=')) {
      return true;
    }
    return false;
  }

  // Parser khusus untuk baris cookies baru di kolom kanan
  function parseAkunBaruKanan(line) {
    const parsed = parseBaris(line);
    const matchFb = parsed.rawCookie.match(/c_user=(\d+)/) || line.match(/c_user=(\d+)/);
    const matchIg = parsed.rawCookie.match(/ds_user_id=(\d+)/) || line.match(/ds_user_id=(\d+)/);
    const cookieUid = matchFb ? matchFb[1] : (matchIg ? matchIg[1] : null);

    let finalUid = "";
    let wasFixed = false;
    if (cookieUid) {
      finalUid = cookieUid;
      if (parsed.rawUid && parsed.rawUid !== cookieUid) {
        wasFixed = true;
      }
    } else if (parsed.rawUid) {
      finalUid = parsed.rawUid;
    }

    let finalPass = parsed.rawPass;
    let finalCookie = parsed.rawCookie || line;

    // Jika format 2 kolom UID|CookieBaru
    if (line.includes('|')) {
      const parts = line.split('|');
      if (parts.length === 2) {
        const part2 = parts[1].trim();
        if (apakahPunyaCookie(part2, part2)) {
          finalCookie = part2;
          finalPass = "";
        }
      }
    }

    const hasCookie = apakahPunyaCookie(finalCookie, line);
    return { uid: finalUid, pass: finalPass, cookie: finalCookie, hasCookie, wasFixed, line };
  }

  // Pemrosesan utama
  btnGenerate.addEventListener('click', () => {
    const rawData = inputCookies.value.trim();
    const rawDataRef = inputRef.value.trim();
    const isModeGantiCookie = toggleModeCookies.checked;

    if (!rawData) {
      tampilkanStatus("Masukkan data pada area input kiri!", "warn");
      return;
    }

    if (isModeGantiCookie && !rawDataRef) {
      tampilkanStatus("Mode Ganti Cookies aktif! Masukkan cookies baru pada kolom kanan.", "warn");
      return;
    }

    // =========================================================================
    // CABANG LOGIKA 1: MODE GANTI / PERBARUI COOKIES (SAKLAR AKTIF)
    // =========================================================================
    if (isModeGantiCookie) {
      const barisKiriList = rawData.split("\n");
      const barisKananList = rawDataRef.split("\n");

      let mapKiri = new Map();
      let mapKanan = new Map();
      let listDobel = [];
      let countFixed = 0;
      let countCookieReplaced = 0;

      // 1. Proses data kolom kiri (Data Sebelumnya / Lama)
      barisKiriList.forEach(baris => {
        const line = baris.trim();
        if (!line) return;

        const { rawUid, rawPass, rawCookie } = parseBaris(line);
        const matchFb = rawCookie.match(/c_user=(\d+)/) || line.match(/c_user=(\d+)/);
        const matchIg = rawCookie.match(/ds_user_id=(\d+)/) || line.match(/ds_user_id=(\d+)/);
        const matchCookieUid = matchFb || matchIg;

        let finalUid = "";
        let wasFixed = false;

        if (matchCookieUid) {
          const cookieUid = matchCookieUid[1];
          if (rawUid && rawUid !== cookieUid) {
            finalUid = cookieUid;
            wasFixed = true;
          } else {
            finalUid = cookieUid;
          }
        } else if (rawUid) {
          finalUid = rawUid;
        }

        if (!finalUid) return;

        const hasCookie = apakahPunyaCookie(rawCookie, line);
        const cleanCookie = rawCookie ? rawCookie : line;

        const currentEntry = {
          uid: finalUid,
          pass: rawPass,
          cookie: cleanCookie,
          hasCookie,
          wasFixed,
          originalLine: line
        };

        if (mapKiri.has(finalUid)) {
          const existing = mapKiri.get(finalUid);
          if (!existing.hasCookie && currentEntry.hasCookie) {
            listDobel.push(`[DOBEL KIRI: ${finalUid}] | ${existing.originalLine}`);
            if (!currentEntry.pass && existing.pass) currentEntry.pass = existing.pass;
            mapKiri.set(finalUid, currentEntry);
          } else {
            listDobel.push(`[DOBEL KIRI: ${finalUid}] | ${line}`);
          }
        } else {
          mapKiri.set(finalUid, currentEntry);
        }
      });

      // 2. Proses data kolom kanan (Cookies Baru)
      barisKananList.forEach(baris => {
        const line = baris.trim();
        if (!line) return;

        const parsedKanan = parseAkunBaruKanan(line);
        if (!parsedKanan.uid) return;

        if (mapKanan.has(parsedKanan.uid)) {
          const existing = mapKanan.get(parsedKanan.uid);
          if (!existing.hasCookie && parsedKanan.hasCookie) {
            listDobel.push(`[DOBEL KANAN: ${parsedKanan.uid}] | ${existing.line}`);
            mapKanan.set(parsedKanan.uid, parsedKanan);
          } else {
            listDobel.push(`[DOBEL KANAN: ${parsedKanan.uid}] | ${line}`);
          }
        } else {
          mapKanan.set(parsedKanan.uid, parsedKanan);
        }
      });

      // 3. Verifikasi ketersediaan sandi untuk data gabungan
      let adaSandiKosong = false;
      for (const [uid, itemKiri] of mapKiri.entries()) {
        const itemKanan = mapKanan.get(uid);
        const passTersedia = itemKiri.pass || (itemKanan ? itemKanan.pass : "") || sandiTerkunci;
        if (!passTersedia) {
          adaSandiKosong = true;
          break;
        }
      }

      if (!adaSandiKosong) {
        for (const [uid, itemKanan] of mapKanan.entries()) {
          if (!mapKiri.has(uid)) {
            const passTersedia = itemKanan.pass || sandiTerkunci;
            if (!passTersedia) {
              adaSandiKosong = true;
              break;
            }
          }
        }
      }

      if (adaSandiKosong) {
        tampilkanStatus("Terdapat data tanpa kata sandi! Atur dan 'KUNCI' sandi terlebih dahulu.", "warn");
        return;
      }

      // 4. Penggabungan komprehensif (Full Outer Merge tanpa ada akun yang hilang)
      let listSukses = [];
      let setUidTerprosesKanan = new Set();

      // Prioritas 1: Olah semua akun kolom kiri
      for (const [uid, itemKiri] of mapKiri.entries()) {
        if (itemKiri.wasFixed) countFixed++;

        if (mapKanan.has(uid)) {
          // UID cocok: ganti cookie kiri dengan cookie baru dari kanan
          const itemKanan = mapKanan.get(uid);
          setUidTerprosesKanan.add(uid);

          const finalPass = itemKiri.pass || itemKanan.pass || sandiTerkunci;
          const finalCookie = itemKanan.cookie; // Cookie baru diterapkan

          listSukses.push(`${uid}|${finalPass}|${finalCookie}`);
          countCookieReplaced++;
        } else {
          // UID tidak ada di kanan: pertahankan data lama (tidak dibuang)
          const finalPass = itemKiri.pass || sandiTerkunci;
          listSukses.push(`${uid}|${finalPass}|${itemKiri.cookie}`);
        }
      }

      // Prioritas 2: Masukkan sisa akun kolom kanan yang tidak ada di kolom kiri
      for (const [uid, itemKanan] of mapKanan.entries()) {
        if (!setUidTerprosesKanan.has(uid)) {
          if (itemKanan.wasFixed) countFixed++;
          const finalPass = itemKanan.pass || sandiTerkunci;
          listSukses.push(`${uid}|${finalPass}|${itemKanan.cookie}`);
        }
      }

      outputSukses.value = listSukses.join("\n");
      outputDobel.value = listDobel.join("\n");

      valSukses.innerText = listSukses.length;
      valDobel.innerText = listDobel.length;
      valFixed.innerText = countFixed;
      valMatched.innerText = countCookieReplaced;

      if (listSukses.length > 0) {
        let pesanStatus = `Sukses Sinkronisasi: ${listSukses.length} akun total (${countCookieReplaced} cookies diperbarui), ${listDobel.length} duplikat dibuang.`;
        tampilkanStatus(pesanStatus, "ok");
      } else {
        tampilkanStatus("Tidak ditemukan akun atau cookies yang valid untuk diproses.", "warn");
      }
      return;
    }

    // =========================================================================
    // CABANG LOGIKA 2: MODE BENERIN SANDI (SAKLAR MATI / LOGIKA STANDAR)
    // =========================================================================
    const mapRef = buatMapReferensi(rawDataRef);
    const barisList = rawData.split("\n");

    let mapSukses = new Map();
    let listDobel = [];
    let passPerUid = new Map();

    for (let [uid, pass] of mapRef.entries()) {
      if (pass) passPerUid.set(uid, pass);
    }

    for (let baris of barisList) {
      if (!baris.trim()) continue;
      const parsed = parseBaris(baris);
      const matchFb = parsed.rawCookie.match(/c_user=(\d+)/) || baris.match(/c_user=(\d+)/);
      const matchIg = parsed.rawCookie.match(/ds_user_id=(\d+)/) || baris.match(/ds_user_id=(\d+)/);
      const tempUid = (matchFb ? matchFb[1] : (matchIg ? matchIg[1] : null)) || parsed.rawUid;
      if (tempUid && parsed.rawPass && !passPerUid.has(tempUid)) {
        passPerUid.set(tempUid, parsed.rawPass);
      }
    }

    let adaSandiKosong = false;
    for (let baris of barisList) {
      if (!baris.trim()) continue;
      const parsed = parseBaris(baris);
      const matchFb = parsed.rawCookie.match(/c_user=(\d+)/) || baris.match(/c_user=(\d+)/);
      const matchIg = parsed.rawCookie.match(/ds_user_id=(\d+)/) || baris.match(/ds_user_id=(\d+)/);
      const tempUid = (matchFb ? matchFb[1] : (matchIg ? matchIg[1] : null)) || parsed.rawUid;

      const adaPass = parsed.rawPass || (tempUid && passPerUid.has(tempUid)) || sandiTerkunci;
      if (!adaPass) {
        adaSandiKosong = true;
        break;
      }
    }

    if (adaSandiKosong) {
      tampilkanStatus("Terdapat data tanpa kata sandi! Atur dan 'KUNCI' sandi atau sertakan data referensi sandi.", "warn");
      return;
    }

    barisList.forEach(baris => {
      const line = baris.trim();
      if (!line) return;

      const { rawUid, rawPass, rawCookie } = parseBaris(line);

      const matchFb = rawCookie.match(/c_user=(\d+)/) || line.match(/c_user=(\d+)/);
      const matchIg = rawCookie.match(/ds_user_id=(\d+)/) || line.match(/ds_user_id=(\d+)/);
      const matchCookieUid = matchFb || matchIg;

      let finalUid = "";
      let wasFixed = false;

      if (matchCookieUid) {
        const cookieUid = matchCookieUid[1];
        if (rawUid && rawUid !== cookieUid) {
          finalUid = cookieUid;
          wasFixed = true;
        } else {
          finalUid = cookieUid;
        }
      } else if (rawUid) {
        finalUid = rawUid;
      }

      if (!finalUid) return;

      const hasCookie = apakahPunyaCookie(rawCookie, line);

      let finalPass = "";
      let wasPassMatched = false;

      if (mapRef.has(finalUid)) {
        finalPass = mapRef.get(finalUid);
        wasPassMatched = true;
      } else if (rawPass) {
        finalPass = rawPass;
      } else if (passPerUid.has(finalUid)) {
        finalPass = passPerUid.get(finalUid);
      } else {
        finalPass = sandiTerkunci;
      }

      // Cookie murni dari data kolom kiri
      const cleanCookie = rawCookie ? rawCookie : line;
      const formattedOutput = `${finalUid}|${finalPass}|${cleanCookie}`;

      const currentEntry = {
        finalUid,
        finalPass,
        cleanCookie,
        hasCookie,
        wasFixed,
        wasPassMatched,
        rawPass,
        originalLine: line,
        formattedOutput
      };

      if (mapSukses.has(finalUid)) {
        const existingEntry = mapSukses.get(finalUid);

        if (!existingEntry.hasCookie && currentEntry.hasCookie) {
          listDobel.push(`[DOBEL UID: ${finalUid}] | ${existingEntry.originalLine}`);

          if (!currentEntry.rawPass && existingEntry.rawPass && !mapRef.has(finalUid)) {
            currentEntry.finalPass = existingEntry.rawPass;
            currentEntry.formattedOutput = `${finalUid}|${currentEntry.finalPass}|${cleanCookie}`;
          }

          mapSukses.set(finalUid, currentEntry);
        } else {
          listDobel.push(`[DOBEL UID: ${finalUid}] | ${line}`);
        }
      } else {
        mapSukses.set(finalUid, currentEntry);
      }
    });

    let listSukses = [];
    let countFixed = 0;
    let countMatched = 0;

    for (const entry of mapSukses.values()) {
      listSukses.push(entry.formattedOutput);
      if (entry.wasFixed) countFixed++;
      if (entry.wasPassMatched) countMatched++;
    }

    outputSukses.value = listSukses.join("\n");
    outputDobel.value = listDobel.join("\n");

    valSukses.innerText = listSukses.length;
    valDobel.innerText = listDobel.length;
    valFixed.innerText = countFixed;
    valMatched.innerText = countMatched;

    if (listSukses.length > 0) {
      let pesanStatus = `Berhasil memproses ${listSukses.length} akun. ${listDobel.length} akun duplikat disisihkan.`;
      const detailPesan = [];
      if (countFixed > 0) detailPesan.push(`${countFixed} UID diperbaiki`);
      if (countMatched > 0) detailPesan.push(`${countMatched} sandi dicocokkan`);
      if (detailPesan.length > 0) {
        pesanStatus = `Sukses: ${listSukses.length} akun (${detailPesan.join(', ')}), ${listDobel.length} duplikat dibuang.`;
      }
      tampilkanStatus(pesanStatus, "ok");
    } else {
      tampilkanStatus("Tidak ditemukan UID atau cookies yang valid untuk diproses.", "warn");
    }
  });

  // Salin hasil ke clipboard
  btnCopyAll.addEventListener('click', () => {
    const isiOutput = outputSukses.value.trim();
    if (!isiOutput) {
      tampilkanStatus("Tidak ada data hasil untuk disalin!", "warn");
      return;
    }

    navigator.clipboard.writeText(isiOutput).then(() => {
      btnCopyAll.innerText = "TERSALIN!";
      btnCopyAll.style.backgroundColor = "#10b981";
      tampilkanStatus("Seluruh hasil berhasil disalin ke clipboard.", "ok");

      setTimeout(() => {
        btnCopyAll.innerText = "SALIN SEMUA";
        btnCopyAll.style.backgroundColor = "#2563eb";
      }, 2000);
    });
  });
});