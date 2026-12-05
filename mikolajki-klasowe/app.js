/* ==========================================================================
   Mikołajki Klasowe — Anonimowe Losowanie Wzajemne (Wersja z numerami)
   Cryptographic derangement + 40-bit Crockford Base32 codes
   + PHP server storage (api.php) with organizer password & local fallback
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'mikolajki_klasowe_state_v2';
  const API_MODE = 'numbered';
  const BASE32_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const MASK_SEED = 0x9e3779b9;
  const CHECKSUM_SEED = 0xa5c391d7;

  // =========================================================================
  // 1. CRYPTOGRAPHIC RANDOM & DERANGEMENT ENGINE
  // =========================================================================

  function randomUint32() {
    const buf = new Uint32Array(1);
    window.crypto.getRandomValues(buf);
    return buf[0];
  }

  function randomInt(maxExclusive) {
    if (maxExclusive <= 1) return 0;
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
    let r = randomUint32();
    while (r >= limit) {
      r = randomUint32();
    }
    return r % maxExclusive;
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function generateDerangement(n) {
    if (n < 2) {
      throw new Error('Do losowania potrzeba co najmniej 2 osób.');
    }
    const base = Array.from({ length: n }, (_, i) => i);
    for (let attempt = 0; attempt < 500; attempt++) {
      const candidate = shuffleArray(base);
      let valid = true;
      for (let i = 0; i < n; i++) {
        if (candidate[i] === i) {
          valid = false;
          break;
        }
      }
      if (valid) return candidate;
    }
    const cycle = shuffleArray(base);
    const perm = new Array(n);
    for (let i = 0; i < n; i++) {
      perm[cycle[i]] = cycle[(i + 1) % n];
    }
    return perm;
  }

  // =========================================================================
  // 2. SELF-CONTAINED SECRET CODE ENCODER / DECODER (MK-XXXX-XXXX)
  // =========================================================================

  function mix32(x) {
    let h = x >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return (h ^ (h >>> 16)) >>> 0;
  }

  function encodeTicketCode(myNum, myGender, targetNum, targetGender) {
    const g1 = myGender === 'girl' ? 1 : 0;
    const g2 = targetGender === 'girl' ? 1 : 0;
    if (myNum < 1 || myNum > 63 || targetNum < 1 || targetNum > 63 || myNum === targetNum) {
      throw new Error('Nieprawidłowe dane losu.');
    }

    const rawPayload = ((myNum & 0x3f) << 8) | (g1 << 7) | ((targetNum & 0x3f) << 1) | g2;
    const salt = randomInt(65536);
    const mask = mix32((salt ^ MASK_SEED) >>> 0) & 0x3fff;
    const maskedPayload = (rawPayload ^ mask) & 0x3fff;
    const checksum = mix32((((salt << 14) | rawPayload) ^ CHECKSUM_SEED) >>> 0) & 0x3ff;

    const packed = (BigInt(salt) << 24n) | (BigInt(maskedPayload) << 10n) | BigInt(checksum);
    let chars = '';
    for (let i = 7; i >= 0; i--) {
      const idx = Number((packed >> BigInt(i * 5)) & 31n);
      chars += BASE32_ALPHABET[idx];
    }
    return `MK-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
  }

  function decodeTicketCode(input) {
    if (!input || typeof input !== 'string') return null;

    let cleaned = input.trim().toUpperCase();
    const hashMatch = cleaned.match(/#KOD=([^\s&]+)/i);
    if (hashMatch && hashMatch[1]) {
      cleaned = decodeURIComponent(hashMatch[1]).toUpperCase();
    }

    if (cleaned.startsWith('MK-')) cleaned = cleaned.slice(3);
    else if (cleaned.startsWith('MK')) cleaned = cleaned.slice(2);

    cleaned = cleaned.replace(/[\s\-_]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    if (cleaned.length !== 8) return null;

    let packed = 0n;
    for (let i = 0; i < 8; i++) {
      const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
      if (idx === -1) return null;
      packed = (packed << 5n) | BigInt(idx);
    }

    const checksum = Number(packed & 0x3ffn);
    const maskedPayload = Number((packed >> 10n) & 0x3fffn);
    const salt = Number((packed >> 24n) & 0xffffn);

    const mask = mix32((salt ^ MASK_SEED) >>> 0) & 0x3fff;
    const rawPayload = (maskedPayload ^ mask) & 0x3fff;
    const expectedChecksum = mix32((((salt << 14) | rawPayload) ^ CHECKSUM_SEED) >>> 0) & 0x3ff;

    if (checksum !== expectedChecksum) return null;

    const myNum = (rawPayload >> 8) & 0x3f;
    const myGender = ((rawPayload >> 7) & 1) === 1 ? 'girl' : 'boy';
    const targetNum = (rawPayload >> 1) & 0x3f;
    const targetGender = (rawPayload & 1) === 1 ? 'girl' : 'boy';

    if (myNum < 1 || targetNum < 1 || myNum === targetNum) return null;

    return {
      myNum,
      myGender,
      targetNum,
      targetGender,
      normalizedCode: `MK-${cleaned.slice(0, 4)}-${cleaned.slice(4, 8)}`
    };
  }

  // Local password hashing helper (for offline/file:// fallback)
  function localPasswordHash(password, salt) {
    const str = `${salt}::${password}::mikolajki`;
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return `${(h1 >>> 0).toString(16)}-${(h2 >>> 0).toString(16)}`;
  }

  // =========================================================================
  // 3. DRAW GENERATION
  // =========================================================================

  function createDrawPayload(boysCount, girlsCount, pairingMode, numberingMode) {
    const total = boysCount + girlsCount;
    if (total < 2 || total > 63) {
      throw new Error('Łączna liczba uczestników musi wynosić od 2 do 63.');
    }
    if (pairingMode === 'same-gender') {
      if ((boysCount > 0 && boysCount < 2) || (girlsCount > 0 && girlsCount < 2)) {
        throw new Error('W trybie losowania w ramach tej samej płci każda niepusta grupa musi mieć co najmniej 2 osoby.');
      }
    }

    let genders = [...Array(boysCount).fill('boy'), ...Array(girlsCount).fill('girl')];
    if (numberingMode === 'shuffled') {
      genders = shuffleArray(genders);
    }

    const roster = genders.map((gender, idx) => ({ num: idx + 1, gender }));
    const tickets = [];

    if (pairingMode === 'same-gender') {
      const boys = roster.filter((p) => p.gender === 'boy');
      const girls = roster.filter((p) => p.gender === 'girl');
      [boys, girls].forEach((group) => {
        if (group.length === 0) return;
        const perm = generateDerangement(group.length);
        for (let i = 0; i < group.length; i++) {
          const giver = group[i];
          const receiver = group[perm[i]];
          tickets.push({
            myNum: giver.num,
            myGender: giver.gender,
            targetNum: receiver.num,
            targetGender: receiver.gender,
            code: encodeTicketCode(giver.num, giver.gender, receiver.num, receiver.gender)
          });
        }
      });
    } else {
      const perm = generateDerangement(roster.length);
      for (let i = 0; i < roster.length; i++) {
        const giver = roster[i];
        const receiver = roster[perm[i]];
        tickets.push({
          myNum: giver.num,
          myGender: giver.gender,
          targetNum: receiver.num,
          targetGender: receiver.gender,
          code: encodeTicketCode(giver.num, giver.gender, receiver.num, receiver.gender)
        });
      }
    }

    const receivers = new Set(tickets.map((t) => t.targetNum));
    if (receivers.size !== total || tickets.some((t) => t.myNum === t.targetNum)) {
      throw new Error('Błąd integralności losowania — spróbuj ponownie.');
    }

    const boyTickets = shuffleArray(tickets.filter((t) => t.myGender === 'boy'));
    const girlTickets = shuffleArray(tickets.filter((t) => t.myGender === 'girl'));

    return {
      boysCount,
      girlsCount,
      pairingMode,
      numberingMode,
      roster,
      boyQueue: boyTickets.map((t) => ({ code: t.code, claimed: false, handedOut: false })),
      girlQueue: girlTickets.map((t) => ({ code: t.code, claimed: false, handedOut: false }))
    };
  }

  // =========================================================================
  // 4. STORAGE ADAPTER (SERVER api.php WITH AUTOMATIC LOCAL FALLBACK)
  // =========================================================================

  let useServer = false;
  let publicState = { active: false };
  let unlockedEnvelopes = null; // { boyQueue, girlQueue } when unlocked by admin password
  let adminSessionPassword = null;
  let currentRevealedTicket = null;
  let isBusy = false;
  let toastTimer = null;
  let autoRefreshTimer = null;

  async function apiRequest(action, method = 'GET', body = null) {
    const url = `api.php?mode=${API_MODE}&action=${action}&_t=${Date.now()}`;
    const opts = {
      method,
      cache: 'no-store',
      headers: {}
    };
    if (body !== null) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const resp = await fetch(url, opts);
    const text = await resp.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('Serwer nie zwrócił odpowiedzi JSON (czy PHP jest włączone?).');
    }
    if (!resp.ok || !data.ok) {
      const err = new Error(data.error || `Błąd serwera (${resp.status}).`);
      err.status = resp.status;
      throw err;
    }
    return data;
  }

  function loadLocalRaw() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && Array.isArray(parsed.boyQueue) ? parsed : null;
    } catch {
      return null;
    }
  }

  function saveLocalRaw(state) {
    try {
      if (state) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  function localToPublic(raw) {
    if (!raw) return { active: false };
    return {
      active: true,
      createdAt: raw.createdAt,
      boysCount: raw.boysCount,
      girlsCount: raw.girlsCount,
      pairingMode: raw.pairingMode,
      numberingMode: raw.numberingMode,
      roster: raw.roster,
      remainingBoys: raw.boyQueue.filter((i) => !i.claimed).length,
      remainingGirls: raw.girlQueue.filter((i) => !i.claimed).length
    };
  }

  async function initStorage() {
    if (window.location.protocol !== 'file:') {
      try {
        const res = await apiRequest('state', 'GET');
        if (res && res.serverStorage) {
          useServer = true;
          publicState = res.state || { active: false };
          updateStorageBadge();
          renderAll();
          startAutoRefresh();
          return;
        }
      } catch {
        // Fallback to localStorage if PHP is unavailable (e.g. static preview)
      }
    }

    useServer = false;
    publicState = localToPublic(loadLocalRaw());
    updateStorageBadge();
    renderAll();
  }

  async function refreshState(silent = false) {
    if (useServer) {
      try {
        const res = await apiRequest('state', 'GET');
        publicState = res.state || { active: false };
        if (!publicState.active) {
          unlockedEnvelopes = null;
          adminSessionPassword = null;
        }
        renderAll();
        if (!silent) showToast('Odświeżono stan z serwera.');
      } catch (err) {
        if (!silent) showToast(err.message || 'Nie udało się odświeżyć stanu.');
      }
    } else {
      publicState = localToPublic(loadLocalRaw());
      renderAll();
      if (!silent) showToast('Odświeżono stan lokalny.');
    }
  }

  function startAutoRefresh() {
    clearInterval(autoRefreshTimer);
    autoRefreshTimer = setInterval(() => {
      if (useServer && publicState.active && !currentRevealedTicket && !document.hidden) {
        refreshState(true);
      }
    }, 12000);
  }

  async function createDrawOnBackend(drawPayload, adminPassword) {
    if (useServer) {
      const res = await apiRequest('create', 'POST', {
        adminPassword,
        draw: drawPayload
      });
      publicState = res.state;
    } else {
      const salt = String(randomInt(1000000));
      const fullState = {
        ...drawPayload,
        createdAt: new Date().toISOString(),
        passwordSalt: salt,
        passwordHash: localPasswordHash(adminPassword, salt)
      };
      saveLocalRaw(fullState);
      publicState = localToPublic(fullState);
    }
  }

  async function claimTicketOnBackend(gender) {
    if (useServer) {
      const res = await apiRequest('claim', 'POST', { gender });
      publicState = res.state;
      return res.code;
    } else {
      const raw = loadLocalRaw();
      if (!raw) throw new Error('Brak aktywnego losowania.');
      const queue = gender === 'boy' ? raw.boyQueue : raw.girlQueue;
      const item = queue.find((i) => !i.claimed);
      if (!item) throw new Error('Wszystkie losy dla tej płci zostały już odebrane.');
      item.claimed = true;
      saveLocalRaw(raw);
      publicState = localToPublic(raw);
      return item.code;
    }
  }

  async function unlockEnvelopesOnBackend(password) {
    if (useServer) {
      const res = await apiRequest('envelopes', 'POST', { adminPassword: password });
      return { boyQueue: res.boyQueue, girlQueue: res.girlQueue };
    } else {
      const raw = loadLocalRaw();
      if (!raw) throw new Error('Brak aktywnego losowania.');
      if (localPasswordHash(password, raw.passwordSalt) !== raw.passwordHash) {
        throw new Error('Nieprawidłowe hasło organizatora.');
      }
      return { boyQueue: raw.boyQueue, girlQueue: raw.girlQueue };
    }
  }

  async function toggleHandedOnBackend(gender, index, handedOut) {
    if (!adminSessionPassword) return;
    if (useServer) {
      await apiRequest('toggle_handed', 'POST', {
        adminPassword: adminSessionPassword,
        gender,
        index,
        handedOut
      });
    } else {
      const raw = loadLocalRaw();
      if (!raw) return;
      const queue = gender === 'boy' ? raw.boyQueue : raw.girlQueue;
      if (queue[index]) {
        queue[index].handedOut = handedOut;
        saveLocalRaw(raw);
      }
    }
  }

  async function resetDrawOnBackend(password) {
    if (useServer) {
      const res = await apiRequest('reset', 'POST', { adminPassword: password });
      publicState = res.state || { active: false };
    } else {
      const raw = loadLocalRaw();
      if (raw && localPasswordHash(password, raw.passwordSalt) !== raw.passwordHash) {
        throw new Error('Nieprawidłowe hasło organizatora. Losowanie nie zostało wyczyszczone.');
      }
      saveLocalRaw(null);
      publicState = { active: false };
    }
    unlockedEnvelopes = null;
    adminSessionPassword = null;
    currentRevealedTicket = null;
  }

  // =========================================================================
  // 5. DOM REFERENCES
  // =========================================================================

  const els = {
    storageBadge: document.getElementById('storageBadge'),
    hdrBoys: document.getElementById('hdrBoys'),
    hdrGirls: document.getElementById('hdrGirls'),

    tabBtns: document.querySelectorAll('.tab-btn'),
    tabPanels: document.querySelectorAll('.tab-panel'),

    // Setup
    kioskSetup: document.getElementById('kioskSetup'),
    boysCountInput: document.getElementById('boysCountInput'),
    girlsCountInput: document.getElementById('girlsCountInput'),
    stepperBtns: document.querySelectorAll('.stepper-btn'),
    totalPreviewCount: document.getElementById('totalPreviewCount'),
    setupNumberGrid: document.getElementById('setupNumberGrid'),
    adminPasswordInput: document.getElementById('adminPasswordInput'),
    toggleSetupPwdBtn: document.getElementById('toggleSetupPwdBtn'),
    setupError: document.getElementById('setupError'),
    startDrawBtn: document.getElementById('startDrawBtn'),

    // Active kiosk
    kioskActive: document.getElementById('kioskActive'),
    claimedTotal: document.getElementById('claimedTotal'),
    totalParticipants: document.getElementById('totalParticipants'),
    remainingBoys: document.getElementById('remainingBoys'),
    totalBoys: document.getElementById('totalBoys'),
    remainingGirls: document.getElementById('remainingGirls'),
    totalGirls: document.getElementById('totalGirls'),
    progressFill: document.getElementById('progressFill'),
    showNumberMapBtn: document.getElementById('showNumberMapBtn'),
    refreshStateBtn: document.getElementById('refreshStateBtn'),
    resetDrawBtn: document.getElementById('resetDrawBtn'),

    kioskPickScreen: document.getElementById('kioskPickScreen'),
    pickBoyBtn: document.getElementById('pickBoyBtn'),
    pickGirlBtn: document.getElementById('pickGirlBtn'),
    pickBoyRemaining: document.getElementById('pickBoyRemaining'),
    pickGirlRemaining: document.getElementById('pickGirlRemaining'),

    kioskRevealScreen: document.getElementById('kioskRevealScreen'),
    toggleBlurBtn: document.getElementById('toggleBlurBtn'),
    revealSensitiveContent: document.getElementById('revealSensitiveContent'),
    revealOwnBox: document.getElementById('revealOwnBox'),
    revealOwnNumber: document.getElementById('revealOwnNumber'),
    revealOwnGender: document.getElementById('revealOwnGender'),
    revealTargetBox: document.getElementById('revealTargetBox'),
    revealTargetNumber: document.getElementById('revealTargetNumber'),
    revealTargetGender: document.getElementById('revealTargetGender'),
    revealTargetHelp: document.getElementById('revealTargetHelp'),
    revealSecretCode: document.getElementById('revealSecretCode'),
    copyRevealCodeBtn: document.getElementById('copyRevealCodeBtn'),
    confirmAndHideBtn: document.getElementById('confirmAndHideBtn'),

    kioskDoneScreen: document.getElementById('kioskDoneScreen'),
    doneTotalCount: document.getElementById('doneTotalCount'),
    doneOpenEnvelopesBtn: document.getElementById('doneOpenEnvelopesBtn'),
    doneResetBtn: document.getElementById('doneResetBtn'),

    // Envelopes
    envelopesEmpty: document.getElementById('envelopesEmpty'),
    envelopesLocked: document.getElementById('envelopesLocked'),
    unlockEnvelopesForm: document.getElementById('unlockEnvelopesForm'),
    unlockEnvelopesInput: document.getElementById('unlockEnvelopesInput'),
    unlockEnvelopesError: document.getElementById('unlockEnvelopesError'),
    envelopesContent: document.getElementById('envelopesContent'),
    envelopesTopActions: document.getElementById('envelopesTopActions'),
    lockEnvelopesBtn: document.getElementById('lockEnvelopesBtn'),
    goToSetupFromEnvelopesBtn: document.getElementById('goToSetupFromEnvelopesBtn'),
    printTicketsBtn: document.getElementById('printTicketsBtn'),
    envBoyCount: document.getElementById('envBoyCount'),
    envGirlCount: document.getElementById('envGirlCount'),
    boyEnvelopesGrid: document.getElementById('boyEnvelopesGrid'),
    girlEnvelopesGrid: document.getElementById('girlEnvelopesGrid'),

    // Check code
    checkCodeForm: document.getElementById('checkCodeForm'),
    codeInput: document.getElementById('codeInput'),
    checkCodeError: document.getElementById('checkCodeError'),
    checkResultWrap: document.getElementById('checkResultWrap'),
    checkOwnBox: document.getElementById('checkOwnBox'),
    checkOwnNumber: document.getElementById('checkOwnNumber'),
    checkOwnGender: document.getElementById('checkOwnGender'),
    checkTargetBox: document.getElementById('checkTargetBox'),
    checkTargetNumber: document.getElementById('checkTargetNumber'),
    checkTargetGender: document.getElementById('checkTargetGender'),
    checkTargetHelp: document.getElementById('checkTargetHelp'),
    hideCheckResultBtn: document.getElementById('hideCheckResultBtn'),

    // Modals & print
    numberMapModal: document.getElementById('numberMapModal'),
    closeNumberMapModal: document.getElementById('closeNumberMapModal'),
    modalBoysCount: document.getElementById('modalBoysCount'),
    modalGirlsCount: document.getElementById('modalGirlsCount'),
    modalNumberGrid: document.getElementById('modalNumberGrid'),

    resetPasswordModal: document.getElementById('resetPasswordModal'),
    closeResetModal: document.getElementById('closeResetModal'),
    cancelResetModal: document.getElementById('cancelResetModal'),
    resetPasswordForm: document.getElementById('resetPasswordForm'),
    resetPasswordInput: document.getElementById('resetPasswordInput'),
    resetPasswordError: document.getElementById('resetPasswordError'),
    confirmResetSubmit: document.getElementById('confirmResetSubmit'),

    toast: document.getElementById('toast'),
    printArea: document.getElementById('printArea')
  };

  // =========================================================================
  // 6. HELPERS & RENDERING
  // =========================================================================

  function updateStorageBadge() {
    if (useServer) {
      els.storageBadge.textContent = '☁️ Zapis na serwerze';
      els.storageBadge.classList.remove('is-local');
      els.storageBadge.title = 'Dane są zapisywane po stronie serwera (PHP) i zabezpieczone hasłem organizatora.';
    } else {
      els.storageBadge.textContent = '💾 Tryb lokalny';
      els.storageBadge.classList.add('is-local');
      els.storageBadge.title = 'Otwarto bez serwera PHP — zapis działa lokalnie w tej przeglądarce.';
    }
  }

  function formatNumber(n) {
    return `#${String(n).padStart(2, '0')}`;
  }

  function genderMeta(gender) {
    if (gender === 'boy') {
      return {
        label: '👦 Chłopiec',
        short: 'Chł.',
        forLabel: 'chłopca',
        themeClass: 'theme-boy',
        badgeClass: 'badge-boy'
      };
    }
    return {
      label: '👧 Dziewczyna',
      short: 'Dz.',
      forLabel: 'dziewczyny',
      themeClass: 'theme-girl',
      badgeClass: 'badge-girl'
    };
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2600);
  }

  async function copyToClipboard(text, successMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      showToast(successMsg);
    } catch {
      showToast('Nie udało się skopiować — zaznacz kod ręcznie.');
    }
  }

  function switchTab(tabName) {
    els.tabBtns.forEach((btn) => {
      const isActive = btn.dataset.tab === tabName;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });
    els.tabPanels.forEach((panel) => {
      const isActive = panel.id === `panel-${tabName}`;
      panel.classList.toggle('active', isActive);
      panel.hidden = !isActive;
    });
  }

  function clampCount(val) {
    const num = parseInt(val, 10);
    if (Number.isNaN(num) || num < 0) return 0;
    if (num > 40) return 40;
    return num;
  }

  function renderNumberGrid(container, roster) {
    container.innerHTML = '';
    const frag = document.createDocumentFragment();
    roster.forEach((item) => {
      const meta = genderMeta(item.gender);
      const chip = document.createElement('div');
      chip.className = `num-chip ${item.gender === 'boy' ? 'num-chip-boy' : 'num-chip-girl'}`;
      chip.innerHTML = `<span>${item.num}</span><small>${meta.short}</small>`;
      chip.title = `Numer ${item.num} — ${item.gender === 'boy' ? 'Chłopiec' : 'Dziewczyna'}`;
      frag.appendChild(chip);
    });
    container.appendChild(frag);
  }

  function renderSetupPreview() {
    const boys = clampCount(els.boysCountInput.value);
    const girls = clampCount(els.girlsCountInput.value);
    const total = boys + girls;

    els.totalPreviewCount.textContent = String(total);
    if (!publicState.active) {
      els.hdrBoys.textContent = String(boys);
      els.hdrGirls.textContent = String(girls);
    }

    const previewRoster = [];
    for (let i = 1; i <= boys; i++) previewRoster.push({ num: i, gender: 'boy' });
    for (let i = 1; i <= girls; i++) previewRoster.push({ num: boys + i, gender: 'girl' });
    renderNumberGrid(els.setupNumberGrid, previewRoster);

    const groupedRadioLabel = document.querySelector('input[name="numberingMode"][value="grouped"] + span');
    if (groupedRadioLabel) {
      groupedRadioLabel.textContent =
        boys > 0 && girls > 0
          ? `Po kolei (1–${boys} Ch, ${boys + 1}–${total} Dz)`
          : `Po kolei (1–${total})`;
    }
  }

  function populateTicketBoxes(ticket, ownEls, targetEls) {
    const ownMeta = genderMeta(ticket.myGender);
    const targetMeta = genderMeta(ticket.targetGender);

    ownEls.box.className = `ticket-box ticket-own ${ownMeta.themeClass}`;
    ownEls.num.textContent = formatNumber(ticket.myNum);
    ownEls.gender.className = `gender-badge ${ownMeta.badgeClass}`;
    ownEls.gender.textContent = ownMeta.label;

    targetEls.box.className = `ticket-box ticket-target ${targetMeta.themeClass}`;
    targetEls.num.textContent = formatNumber(ticket.targetNum);
    targetEls.gender.className = `gender-badge ${targetMeta.badgeClass}`;
    targetEls.gender.textContent = targetMeta.label;
    targetEls.help.innerHTML = `Przygotuj prezent odpowiedni dla <strong>${targetMeta.forLabel}</strong> i napisz na paczce: <strong>Dla nr ${ticket.targetNum}</strong>.`;
  }

  function renderAll() {
    if (!publicState.active) {
      els.kioskSetup.hidden = false;
      els.kioskActive.hidden = true;
      els.envelopesEmpty.hidden = false;
      els.envelopesLocked.hidden = true;
      els.envelopesContent.hidden = true;
      els.envelopesTopActions.hidden = true;
      renderSetupPreview();
      return;
    }

    els.hdrBoys.textContent = String(publicState.boysCount);
    els.hdrGirls.textContent = String(publicState.girlsCount);

    els.kioskSetup.hidden = true;
    els.kioskActive.hidden = false;

    const total = publicState.boysCount + publicState.girlsCount;
    const remBoys = publicState.remainingBoys;
    const remGirls = publicState.remainingGirls;
    const claimed = total - remBoys - remGirls;
    const pct = total > 0 ? Math.round((claimed / total) * 100) : 0;

    els.claimedTotal.textContent = String(claimed);
    els.totalParticipants.textContent = String(total);
    els.remainingBoys.textContent = String(remBoys);
    els.totalBoys.textContent = String(publicState.boysCount);
    els.remainingGirls.textContent = String(remGirls);
    els.totalGirls.textContent = String(publicState.girlsCount);
    els.progressFill.style.width = `${pct}%`;

    els.pickBoyBtn.disabled = isBusy || remBoys === 0;
    els.pickGirlBtn.disabled = isBusy || remGirls === 0;
    els.pickBoyRemaining.textContent = remBoys === 0 ? 'Wszyscy już wylosowali' : `Wolnych losów: ${remBoys}`;
    els.pickGirlRemaining.textContent = remGirls === 0 ? 'Wszystkie już wylosowały' : `Wolnych losów: ${remGirls}`;

    if (currentRevealedTicket) {
      els.kioskPickScreen.hidden = true;
      els.kioskRevealScreen.hidden = false;
      els.kioskDoneScreen.hidden = true;
    } else if (remBoys === 0 && remGirls === 0) {
      els.kioskPickScreen.hidden = true;
      els.kioskRevealScreen.hidden = true;
      els.kioskDoneScreen.hidden = false;
      els.doneTotalCount.textContent = String(total);
    } else {
      els.kioskPickScreen.hidden = false;
      els.kioskRevealScreen.hidden = true;
      els.kioskDoneScreen.hidden = true;
    }

    // Envelopes tab (protected by admin password)
    els.envelopesEmpty.hidden = true;
    if (unlockedEnvelopes) {
      els.envelopesLocked.hidden = true;
      els.envelopesContent.hidden = false;
      els.envelopesTopActions.hidden = false;
      renderEnvelopes();
    } else {
      els.envelopesLocked.hidden = false;
      els.envelopesContent.hidden = true;
      els.envelopesTopActions.hidden = true;
    }
  }

  function renderEnvelopes() {
    if (!unlockedEnvelopes) return;
    els.envBoyCount.textContent = `${unlockedEnvelopes.boyQueue.length} kopert`;
    els.envGirlCount.textContent = `${unlockedEnvelopes.girlQueue.length} kopert`;
    buildEnvelopeGrid(els.boyEnvelopesGrid, unlockedEnvelopes.boyQueue, 'boy', 'Koperta Chłopiec');
    buildEnvelopeGrid(els.girlEnvelopesGrid, unlockedEnvelopes.girlQueue, 'girl', 'Koperta Dziewczyna');
  }

  function buildEnvelopeGrid(container, queue, genderKey, labelPrefix) {
    container.innerHTML = '';
    const frag = document.createDocumentFragment();

    queue.forEach((entry, idx) => {
      const card = document.createElement('div');
      card.className = `envelope-card ${entry.handedOut ? 'is-handed' : ''}`;

      const top = document.createElement('div');
      top.className = 'env-top';

      const title = document.createElement('span');
      title.className = 'env-title';
      title.textContent = `${labelPrefix} #${idx + 1}`;

      const checkLabel = document.createElement('label');
      checkLabel.className = 'env-check';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = Boolean(entry.handedOut);
      checkbox.addEventListener('change', async () => {
        entry.handedOut = checkbox.checked;
        card.classList.toggle('is-handed', entry.handedOut);
        try {
          await toggleHandedOnBackend(genderKey, idx, entry.handedOut);
        } catch (err) {
          showToast(err.message || 'Nie udało się zapisać statusu.');
        }
      });
      checkLabel.appendChild(checkbox);
      checkLabel.appendChild(document.createTextNode('Wydano'));

      top.appendChild(title);
      top.appendChild(checkLabel);

      const codePreview = document.createElement('div');
      codePreview.className = 'env-code-preview';
      codePreview.textContent = entry.code;

      const actions = document.createElement('div');
      actions.className = 'env-actions';

      const copyCodeBtn = document.createElement('button');
      copyCodeBtn.type = 'button';
      copyCodeBtn.className = 'btn btn-outline';
      copyCodeBtn.textContent = 'Kopiuj kod';
      copyCodeBtn.addEventListener('click', () => {
        copyToClipboard(entry.code, `Skopiowano kod (${labelPrefix} #${idx + 1})`);
      });

      const copyLinkBtn = document.createElement('button');
      copyLinkBtn.type = 'button';
      copyLinkBtn.className = 'btn btn-outline';
      copyLinkBtn.textContent = 'Kopiuj link';
      copyLinkBtn.addEventListener('click', () => {
        const baseUrl = window.location.href.split('#')[0];
        const shareUrl = `${baseUrl}#kod=${encodeURIComponent(entry.code)}`;
        copyToClipboard(shareUrl, `Skopiowano link (${labelPrefix} #${idx + 1})`);
      });

      actions.appendChild(copyCodeBtn);
      actions.appendChild(copyLinkBtn);

      card.appendChild(top);
      card.appendChild(codePreview);
      card.appendChild(actions);

      frag.appendChild(card);
    });

    container.appendChild(frag);
  }

  function buildPrintTickets() {
    if (!unlockedEnvelopes || !publicState.active) return;

    const allEnvelopes = [
      ...unlockedEnvelopes.boyQueue.map((item, i) => ({
        coverLabel: `LOS DLA CHŁOPCA (${i + 1}/${unlockedEnvelopes.boyQueue.length})`,
        code: item.code
      })),
      ...unlockedEnvelopes.girlQueue.map((item, i) => ({
        coverLabel: `LOS DLA DZIEWCZYNY (${i + 1}/${unlockedEnvelopes.girlQueue.length})`,
        code: item.code
      }))
    ];

    const cardsHtml = allEnvelopes
      .map((env) => {
        const decoded = decodeTicketCode(env.code);
        if (!decoded) return '';
        const ownG = decoded.myGender === 'boy' ? 'Chłopiec' : 'Dziewczyna';
        const targetG = decoded.targetGender === 'boy' ? 'Chłopiec' : 'Dziewczyna';
        return `
          <article class="print-ticket">
            <div class="print-cover">
              <span>${env.coverLabel}</span>
              <span class="print-fold-hint">✂ wytnij i złóż na pół</span>
            </div>
            <div class="print-secret">
              <div class="print-col">
                <small>Twój tajny numer</small>
                <strong>Nr ${decoded.myNum}</strong>
                <span>(${ownG})</span>
              </div>
              <div class="print-col">
                <small>Kupujesz prezent dla</small>
                <strong>Nr ${decoded.targetNum}</strong>
                <span>(${targetG})</span>
              </div>
            </div>
            <div class="print-code-line">
              Podpisz prezent: <strong>„Dla nr ${decoded.targetNum}”</strong> · Kod zapasowy: <strong>${env.code}</strong>
            </div>
          </article>
        `;
      })
      .join('');

    els.printArea.innerHTML = `
      <div class="print-header">
        <h1>Mikołajki Klasowe — Anonimowe Losy (${publicState.boysCount} Chłopców, ${publicState.girlsCount} Dziewczyn)</h1>
        <p>Wytnij karteczki, złóż każdą na pół tak, aby widoczna była tylko płeć na górze, i wrzuć do dwóch osobnych pudełek.</p>
      </div>
      <div class="print-grid">${cardsHtml}</div>
    `;
  }

  // =========================================================================
  // 7. EVENT HANDLERS
  // =========================================================================

  els.tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  els.stepperBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target);
      const delta = parseInt(btn.dataset.delta, 10);
      input.value = String(clampCount((parseInt(input.value, 10) || 0) + delta));
      els.setupError.hidden = true;
      renderSetupPreview();
    });
  });

  [els.boysCountInput, els.girlsCountInput].forEach((input) => {
    input.addEventListener('input', () => {
      els.setupError.hidden = true;
      renderSetupPreview();
    });
    input.addEventListener('blur', () => {
      input.value = String(clampCount(input.value));
      renderSetupPreview();
    });
  });

  els.toggleSetupPwdBtn.addEventListener('click', () => {
    const isPwd = els.adminPasswordInput.type === 'password';
    els.adminPasswordInput.type = isPwd ? 'text' : 'password';
    els.toggleSetupPwdBtn.textContent = isPwd ? '🙈' : '👁️';
  });

  // Start draw
  els.startDrawBtn.addEventListener('click', async () => {
    if (isBusy) return;
    const boys = clampCount(els.boysCountInput.value);
    const girls = clampCount(els.girlsCountInput.value);
    const pairingMode = document.querySelector('input[name="pairingMode"]:checked')?.value || 'all';
    const numberingMode = document.querySelector('input[name="numberingMode"]:checked')?.value || 'grouped';
    const adminPassword = els.adminPasswordInput.value;

    els.setupError.hidden = true;

    if (!adminPassword || adminPassword.length < 4) {
      els.setupError.textContent = 'Ustaw hasło organizatora (minimum 4 znaki) — będzie potrzebne do wyczyszczenia losowania.';
      els.setupError.hidden = false;
      els.adminPasswordInput.focus();
      return;
    }

    try {
      isBusy = true;
      els.startDrawBtn.disabled = true;
      const payload = createDrawPayload(boys, girls, pairingMode, numberingMode);
      await createDrawOnBackend(payload, adminPassword);
      els.adminPasswordInput.value = '';
      currentRevealedTicket = null;
      unlockedEnvelopes = null;
      adminSessionPassword = null;
      renderAll();
      showToast(useServer ? 'Losowanie zapisane na serwerze!' : 'Losowanie gotowe (tryb lokalny)!');
    } catch (err) {
      els.setupError.textContent = err.message;
      els.setupError.hidden = false;
      if (err.status === 409) {
        await refreshState(true);
      }
    } finally {
      isBusy = false;
      els.startDrawBtn.disabled = false;
    }
  });

  // Claim ticket
  async function handleClaim(gender) {
    if (isBusy || !publicState.active) return;
    try {
      isBusy = true;
      renderAll();
      const code = await claimTicketOnBackend(gender);
      const decoded = decodeTicketCode(code);
      if (!decoded) {
        throw new Error('Błąd odczytu wylosowanego kodu.');
      }
      currentRevealedTicket = { ...decoded, code };
      els.revealSensitiveContent.classList.remove('is-blurred');
      els.toggleBlurBtn.textContent = '🙈 Zasłoń na chwilę';

      populateTicketBoxes(
        currentRevealedTicket,
        { box: els.revealOwnBox, num: els.revealOwnNumber, gender: els.revealOwnGender },
        { box: els.revealTargetBox, num: els.revealTargetNumber, gender: els.revealTargetGender, help: els.revealTargetHelp }
      );
      els.revealSecretCode.textContent = code;
    } catch (err) {
      showToast(err.message || 'Nie udało się odebrać losu.');
      await refreshState(true);
    } finally {
      isBusy = false;
      renderAll();
    }
  }

  els.pickBoyBtn.addEventListener('click', () => handleClaim('boy'));
  els.pickGirlBtn.addEventListener('click', () => handleClaim('girl'));
  els.refreshStateBtn.addEventListener('click', () => refreshState(false));

  els.toggleBlurBtn.addEventListener('click', () => {
    const blurred = els.revealSensitiveContent.classList.toggle('is-blurred');
    els.toggleBlurBtn.textContent = blurred ? '👁️ Odsłoń ponownie' : '🙈 Zasłoń na chwilę';
  });

  els.copyRevealCodeBtn.addEventListener('click', () => {
    if (currentRevealedTicket) {
      copyToClipboard(currentRevealedTicket.code, 'Skopiowano Twój kod przypomnienia!');
    }
  });

  els.confirmAndHideBtn.addEventListener('click', () => {
    currentRevealedTicket = null;
    els.revealSensitiveContent.classList.remove('is-blurred');
    renderAll();
  });

  // Password-protected reset modal
  function openResetModal() {
    els.resetPasswordInput.value = '';
    els.resetPasswordError.hidden = true;
    els.resetPasswordModal.hidden = false;
    setTimeout(() => els.resetPasswordInput.focus(), 50);
  }

  function closeResetModal() {
    els.resetPasswordModal.hidden = true;
  }

  els.resetDrawBtn.addEventListener('click', openResetModal);
  els.doneResetBtn.addEventListener('click', openResetModal);
  els.closeResetModal.addEventListener('click', closeResetModal);
  els.cancelResetModal.addEventListener('click', closeResetModal);
  els.resetPasswordModal.addEventListener('click', (e) => {
    if (e.target === els.resetPasswordModal) closeResetModal();
  });

  els.resetPasswordForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pwd = els.resetPasswordInput.value;
    els.resetPasswordError.hidden = true;
    if (!pwd) {
      els.resetPasswordError.textContent = 'Wpisz hasło organizatora.';
      els.resetPasswordError.hidden = false;
      return;
    }

    try {
      els.confirmResetSubmit.disabled = true;
      await resetDrawOnBackend(pwd);
      closeResetModal();
      renderAll();
      showToast('Losowanie zostało wyczyszczone. Możesz rozpocząć nowe.');
    } catch (err) {
      els.resetPasswordError.textContent = err.message;
      els.resetPasswordError.hidden = false;
    } finally {
      els.confirmResetSubmit.disabled = false;
    }
  });

  // Unlock envelopes tab
  els.unlockEnvelopesForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pwd = els.unlockEnvelopesInput.value;
    els.unlockEnvelopesError.hidden = true;
    if (!pwd) {
      els.unlockEnvelopesError.textContent = 'Wpisz hasło organizatora.';
      els.unlockEnvelopesError.hidden = false;
      return;
    }
    try {
      const data = await unlockEnvelopesOnBackend(pwd);
      unlockedEnvelopes = data;
      adminSessionPassword = pwd;
      els.unlockEnvelopesInput.value = '';
      renderAll();
      showToast('Odblokowano panel kopert i wydruku.');
    } catch (err) {
      els.unlockEnvelopesError.textContent = err.message;
      els.unlockEnvelopesError.hidden = false;
    }
  });

  els.lockEnvelopesBtn.addEventListener('click', () => {
    unlockedEnvelopes = null;
    adminSessionPassword = null;
    renderAll();
    showToast('Zablokowano panel organizatora.');
  });

  els.doneOpenEnvelopesBtn.addEventListener('click', () => switchTab('envelopes'));
  els.goToSetupFromEnvelopesBtn.addEventListener('click', () => switchTab('kiosk'));

  els.printTicketsBtn.addEventListener('click', () => {
    if (!unlockedEnvelopes) return;
    buildPrintTickets();
    window.print();
  });

  // Number map modal
  els.showNumberMapBtn.addEventListener('click', () => {
    if (!publicState.active) return;
    els.modalBoysCount.textContent = String(publicState.boysCount);
    els.modalGirlsCount.textContent = String(publicState.girlsCount);
    renderNumberGrid(els.modalNumberGrid, publicState.roster || []);
    els.numberMapModal.hidden = false;
  });

  els.closeNumberMapModal.addEventListener('click', () => {
    els.numberMapModal.hidden = true;
  });

  els.numberMapModal.addEventListener('click', (e) => {
    if (e.target === els.numberMapModal) els.numberMapModal.hidden = true;
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!els.numberMapModal.hidden) els.numberMapModal.hidden = true;
      if (!els.resetPasswordModal.hidden) closeResetModal();
    }
  });

  // Check code tab
  function revealCodeInCheckTab(rawCode) {
    els.checkCodeError.hidden = true;
    const decoded = decodeTicketCode(rawCode);
    if (!decoded) {
      els.checkResultWrap.hidden = true;
      els.checkCodeError.textContent = 'Nieprawidłowy kod. Sprawdź, czy wpisano wszystkie 8 znaków po „MK-” (np. MK-7K4P-9C2E).';
      els.checkCodeError.hidden = false;
      return;
    }

    els.codeInput.value = decoded.normalizedCode;
    populateTicketBoxes(
      decoded,
      { box: els.checkOwnBox, num: els.checkOwnNumber, gender: els.checkOwnGender },
      { box: els.checkTargetBox, num: els.checkTargetNumber, gender: els.checkTargetGender, help: els.checkTargetHelp }
    );
    els.checkResultWrap.hidden = false;
  }

  els.checkCodeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    revealCodeInCheckTab(els.codeInput.value);
  });

  els.hideCheckResultBtn.addEventListener('click', () => {
    els.checkResultWrap.hidden = true;
    els.codeInput.value = '';
    if (window.location.hash.startsWith('#kod=')) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  });

  function checkHashForCode() {
    const hash = window.location.hash || '';
    const match = hash.match(/^#kod=(.+)$/i);
    if (match && match[1]) {
      const code = decodeURIComponent(match[1]);
      switchTab('check');
      revealCodeInCheckTab(code);
    }
  }

  window.addEventListener('hashchange', checkHashForCode);

  // =========================================================================
  // 8. INIT
  // =========================================================================

  renderSetupPreview();
  checkHashForCode();
  initStorage();
})();
