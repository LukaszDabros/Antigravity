/* ==========================================================================
   Mikołajki Klasowe — Wersja z Listą Imienną
   Cryptographic derangement + exclusions + encrypted MKI tokens
   + PHP server storage (api.php) with organizer password & local fallback
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'mikolajki_imienne_state_v2';
  const API_MODE = 'named';
  const TOKEN_PREFIX = 'MKI-';
  const TOKEN_VERSION = 1;
  const STREAM_SEED = 0x7f4a7c15;
  const CHECKSUM_SEED = 0x9e3779b9;

  const SAMPLE_BOYS = [
    'Jakub Kowalski',
    'Kacper Nowak',
    'Szymon Wiśniewski',
    'Filip Wójcik',
    'Michał Kamiński',
    'Antoni Lewandowski',
    'Jan Zieliński',
    'Aleksander Szymański',
    'Franciszek Woźniak',
    'Mikołaj Dąbrowski',
    'Wojciech Kozłowski',
    'Adam Jankowski'
  ];

  const SAMPLE_GIRLS = [
    'Zuzanna Mazur',
    'Julia Kwiatkowska',
    'Maja Krawczyk',
    'Hanna Kaczmarek',
    'Zofia Piotrowska',
    'Lena Grabowska',
    'Alicja Pawłowska',
    'Oliwia Michalska',
    'Amelia Król',
    'Maria Wieczorek',
    'Laura Jabłońska',
    'Emilia Wróbel',
    'Pola Nowakowska',
    'Natalia Majewska',
    'Wiktoria Olszewska',
    'Gabriela Stępień',
    'Nadia Malinowska',
    'Klara Jaworska'
  ];

  // =========================================================================
  // 1. CRYPTOGRAPHIC RANDOM & DERANGEMENT WITH EXCLUSIONS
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

  function solveGroupMatching(group, forbiddenSet) {
    const n = group.length;
    if (n < 2) {
      throw new Error('Do losowania potrzeba co najmniej 2 osób w grupie.');
    }

    const base = Array.from({ length: n }, (_, i) => i);
    for (let attempt = 0; attempt < 2500; attempt++) {
      const perm = shuffleArray(base);
      let ok = true;
      for (let i = 0; i < n; i++) {
        if (perm[i] === i || forbiddenSet.has(`${group[i].id}->${group[perm[i]].id}`)) {
          ok = false;
          break;
        }
      }
      if (ok) return perm;
    }

    const allowed = group.map((giver, i) => {
      const opts = [];
      for (let j = 0; j < n; j++) {
        if (i !== j && !forbiddenSet.has(`${giver.id}->${group[j].id}`)) {
          opts.push(j);
        }
      }
      return shuffleArray(opts);
    });

    if (allowed.some((opts) => opts.length === 0)) {
      throw new Error('Zbyt restrykcyjne wykluczenia — nie można ułożyć poprawnego losowania.');
    }

    const order = base.slice().sort((a, b) => allowed[a].length - allowed[b].length);
    const assignment = new Array(n).fill(-1);
    const used = new Array(n).fill(false);
    let steps = 0;
    const MAX_STEPS = 200000;

    function backtrack(pos) {
      if (pos === n) return true;
      if (++steps > MAX_STEPS) return false;
      const giverIdx = order[pos];
      const choices = allowed[giverIdx];
      for (let k = 0; k < choices.length; k++) {
        const targetIdx = choices[k];
        if (!used[targetIdx]) {
          used[targetIdx] = true;
          assignment[giverIdx] = targetIdx;
          if (backtrack(pos + 1)) return true;
          assignment[giverIdx] = -1;
          used[targetIdx] = false;
        }
      }
      return false;
    }

    if (backtrack(0)) return assignment;
    throw new Error('Nie udało się ułożyć losowania z podanymi wykluczeniami. Zmniejsz liczbę wykluczeń.');
  }

  // =========================================================================
  // 2. ENCRYPTED SELF-CONTAINED NAMED TICKET TOKEN (MKI-...)
  // =========================================================================

  function mix32(x) {
    let h = x >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return (h ^ (h >>> 16)) >>> 0;
  }

  function keystreamByte(salt, index) {
    return mix32(((salt * 0x10001) ^ ((index + 1) * STREAM_SEED)) >>> 0) & 0xff;
  }

  function computeChecksum16(salt, payloadBytes) {
    let h = (CHECKSUM_SEED ^ salt) >>> 0;
    for (let i = 0; i < payloadBytes.length; i++) {
      h = mix32((h ^ ((payloadBytes[i] + i * 31) >>> 0)) >>> 0);
    }
    return h & 0xffff;
  }

  function bytesToBase64Url(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function base64UrlToBytes(str) {
    let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function encodeNamedToken(giverName, giverGender, targetName, targetGender) {
    const payloadObj = {
      g: giverName,
      gg: giverGender === 'girl' ? 'g' : 'b',
      t: targetName,
      tg: targetGender === 'girl' ? 'g' : 'b'
    };

    const rawBytes = new TextEncoder().encode(JSON.stringify(payloadObj));
    const salt = randomInt(65536);
    const checksum = computeChecksum16(salt, rawBytes);

    const out = new Uint8Array(5 + rawBytes.length);
    out[0] = TOKEN_VERSION;
    out[1] = (salt >> 8) & 0xff;
    out[2] = salt & 0xff;
    out[3] = (checksum >> 8) & 0xff;
    out[4] = checksum & 0xff;

    for (let i = 0; i < rawBytes.length; i++) {
      out[5 + i] = rawBytes[i] ^ keystreamByte(salt, i);
    }

    return TOKEN_PREFIX + bytesToBase64Url(out);
  }

  function decodeNamedToken(input) {
    if (!input || typeof input !== 'string') return null;

    let cleaned = input.trim();
    const hashMatch = cleaned.match(/#los=([^\s&]+)/i);
    if (hashMatch && hashMatch[1]) {
      cleaned = decodeURIComponent(hashMatch[1]);
    }

    if (!cleaned.toUpperCase().startsWith(TOKEN_PREFIX)) return null;
    const body = cleaned.slice(TOKEN_PREFIX.length).replace(/\s+/g, '');
    if (!body) return null;

    try {
      const bytes = base64UrlToBytes(body);
      if (bytes.length < 7 || bytes[0] !== TOKEN_VERSION) return null;

      const salt = (bytes[1] << 8) | bytes[2];
      const checksum = (bytes[3] << 8) | bytes[4];
      const rawBytes = new Uint8Array(bytes.length - 5);

      for (let i = 0; i < rawBytes.length; i++) {
        rawBytes[i] = bytes[5 + i] ^ keystreamByte(salt, i);
      }

      if (computeChecksum16(salt, rawBytes) !== checksum) return null;

      const parsed = JSON.parse(new TextDecoder().decode(rawBytes));
      if (!parsed || typeof parsed.g !== 'string' || typeof parsed.t !== 'string') return null;
      if (!parsed.g.trim() || !parsed.t.trim() || parsed.g === parsed.t) return null;

      return {
        giverName: parsed.g,
        giverGender: parsed.gg === 'g' ? 'girl' : 'boy',
        targetName: parsed.t,
        targetGender: parsed.tg === 'g' ? 'girl' : 'boy',
        normalizedCode: TOKEN_PREFIX + body
      };
    } catch {
      return null;
    }
  }

  function localPasswordHash(password, salt) {
    const str = `${salt}::${password}::mikolajki_imienne`;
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
  // 3. PARSING LISTS & CREATING DRAW PAYLOAD
  // =========================================================================

  function parseNameList(rawText) {
    return rawText
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*\d+[\.\)\-]\s+/, '').trim())
      .filter((line) => line.length > 0);
  }

  function createNamedDrawPayload(boyNames, girlNames, pairingMode, exclusions) {
    const total = boyNames.length + girlNames.length;
    if (total < 2 || total > 100) {
      throw new Error('Wpisz od 2 do 100 osób, aby uruchomić losowanie.');
    }

    if (pairingMode === 'same-gender') {
      if ((boyNames.length > 0 && boyNames.length < 2) || (girlNames.length > 0 && girlNames.length < 2)) {
        throw new Error('W trybie losowania w ramach tej samej płci każda niepusta grupa musi liczyć co najmniej 2 osoby.');
      }
    }

    const seen = new Set();
    for (const name of [...boyNames, ...girlNames]) {
      const norm = name.toLocaleLowerCase('pl');
      if (seen.has(norm)) {
        throw new Error(`Powtórzone imię na liście: „${name}”. Dopisz np. pierwszą literę nazwiska, aby odróżnić osoby.`);
      }
      seen.add(norm);
    }

    const participants = [
      ...boyNames.map((name, idx) => ({ id: `b-${idx}`, name, gender: 'boy' })),
      ...girlNames.map((name, idx) => ({ id: `g-${idx}`, name, gender: 'girl' }))
    ];

    const nameToId = new Map(participants.map((p) => [p.name.toLocaleLowerCase('pl'), p.id]));
    const forbiddenSet = new Set();

    (exclusions || []).forEach((ex) => {
      const idA = nameToId.get(ex.fromName.toLocaleLowerCase('pl'));
      const idB = nameToId.get(ex.toName.toLocaleLowerCase('pl'));
      if (idA && idB && idA !== idB) {
        forbiddenSet.add(`${idA}->${idB}`);
        if (ex.mutual) forbiddenSet.add(`${idB}->${idA}`);
      }
    });

    const entries = [];

    if (pairingMode === 'same-gender') {
      const boys = participants.filter((p) => p.gender === 'boy');
      const girls = participants.filter((p) => p.gender === 'girl');
      [boys, girls].forEach((group) => {
        if (group.length === 0) return;
        const perm = solveGroupMatching(group, forbiddenSet);
        for (let i = 0; i < group.length; i++) {
          const giver = group[i];
          const receiver = group[perm[i]];
          entries.push({
            id: giver.id,
            name: giver.name,
            gender: giver.gender,
            code: encodeNamedToken(giver.name, giver.gender, receiver.name, receiver.gender),
            claimed: false,
            handedOut: false
          });
        }
      });
    } else {
      const perm = solveGroupMatching(participants, forbiddenSet);
      for (let i = 0; i < participants.length; i++) {
        const giver = participants[i];
        const receiver = participants[perm[i]];
        entries.push({
          id: giver.id,
          name: giver.name,
          gender: giver.gender,
          code: encodeNamedToken(giver.name, giver.gender, receiver.name, receiver.gender),
          claimed: false,
          handedOut: false
        });
      }
    }

    const decodedTargets = new Set();
    for (const e of entries) {
      const d = decodeNamedToken(e.code);
      if (!d || d.giverName === d.targetName) {
        throw new Error('Błąd weryfikacji losowania — spróbuj ponownie.');
      }
      decodedTargets.add(d.targetName);
    }
    if (decodedTargets.size !== total) {
      throw new Error('Błąd integralności parowania — spróbuj ponownie.');
    }

    return {
      pairingMode,
      boysCount: boyNames.length,
      girlsCount: girlNames.length,
      entries
    };
  }

  // =========================================================================
  // 4. STORAGE ADAPTER (SERVER api.php WITH AUTOMATIC LOCAL FALLBACK)
  // =========================================================================

  let useServer = false;
  let publicState = { active: false };
  let unlockedEntries = null; // Full entries with codes only when unlocked by admin password
  let adminSessionPassword = null;
  let exclusions = [];
  let pendingConfirmId = null;
  let currentRevealed = null;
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
      return parsed && Array.isArray(parsed.entries) ? parsed : null;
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
      entries: raw.entries.map((e) => ({
        id: e.id,
        name: e.name,
        gender: e.gender,
        claimed: Boolean(e.claimed)
      }))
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
        // Fallback to localStorage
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
          unlockedEntries = null;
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
      if (useServer && publicState.active && !currentRevealed && !pendingConfirmId && !document.hidden) {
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

  async function claimEntryOnBackend(entryId) {
    if (useServer) {
      const res = await apiRequest('claim', 'POST', { id: entryId });
      publicState = res.state;
      return res.code;
    } else {
      const raw = loadLocalRaw();
      if (!raw) throw new Error('Brak aktywnego losowania.');
      const entry = raw.entries.find((e) => e.id === entryId);
      if (!entry) throw new Error('Nie znaleziono osoby na liście.');
      if (entry.claimed) throw new Error('Ten los został już wcześniej odebrany.');
      entry.claimed = true;
      saveLocalRaw(raw);
      publicState = localToPublic(raw);
      return entry.code;
    }
  }

  async function unlockEnvelopesOnBackend(password) {
    if (useServer) {
      const res = await apiRequest('envelopes', 'POST', { adminPassword: password });
      return res.entries;
    } else {
      const raw = loadLocalRaw();
      if (!raw) throw new Error('Brak aktywnego losowania.');
      if (localPasswordHash(password, raw.passwordSalt) !== raw.passwordHash) {
        throw new Error('Nieprawidłowe hasło organizatora.');
      }
      return raw.entries;
    }
  }

  async function toggleHandedOnBackend(entryId, handedOut) {
    if (!adminSessionPassword) return;
    if (useServer) {
      await apiRequest('toggle_handed', 'POST', {
        adminPassword: adminSessionPassword,
        id: entryId,
        handedOut
      });
    } else {
      const raw = loadLocalRaw();
      if (!raw) return;
      const entry = raw.entries.find((e) => e.id === entryId);
      if (entry) {
        entry.handedOut = handedOut;
        saveLocalRaw(raw);
      }
    }
  }

  async function resetDrawOnBackend(password) {
    let previousNames = null;
    if (useServer) {
      const res = await apiRequest('reset', 'POST', { adminPassword: password });
      publicState = res.state || { active: false };
      previousNames = res.previousNames || null;
    } else {
      const raw = loadLocalRaw();
      if (raw && localPasswordHash(password, raw.passwordSalt) !== raw.passwordHash) {
        throw new Error('Nieprawidłowe hasło organizatora. Losowanie nie zostało wyczyszczone.');
      }
      if (raw) {
        previousNames = {
          boys: raw.entries.filter((e) => e.gender === 'boy').map((e) => e.name),
          girls: raw.entries.filter((e) => e.gender === 'girl').map((e) => e.name)
        };
      }
      saveLocalRaw(null);
      publicState = { active: false };
    }

    if (previousNames) {
      els.boysTextarea.value = (previousNames.boys || []).join('\n');
      els.girlsTextarea.value = (previousNames.girls || []).join('\n');
    }

    unlockedEntries = null;
    adminSessionPassword = null;
    pendingConfirmId = null;
    currentRevealed = null;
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
    setupTotalNames: document.getElementById('setupTotalNames'),
    loadSampleBtn: document.getElementById('loadSampleBtn'),
    clearListsBtn: document.getElementById('clearListsBtn'),
    boysTextarea: document.getElementById('boysTextarea'),
    girlsTextarea: document.getElementById('girlsTextarea'),
    boysListCount: document.getElementById('boysListCount'),
    girlsListCount: document.getElementById('girlsListCount'),
    exclCountBadge: document.getElementById('exclCountBadge'),
    exclPersonA: document.getElementById('exclPersonA'),
    exclPersonB: document.getElementById('exclPersonB'),
    exclMutual: document.getElementById('exclMutual'),
    addExclusionBtn: document.getElementById('addExclusionBtn'),
    exclusionsList: document.getElementById('exclusionsList'),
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
    refreshStateBtn: document.getElementById('refreshStateBtn'),
    resetDrawBtn: document.getElementById('resetDrawBtn'),

    kioskPickScreen: document.getElementById('kioskPickScreen'),
    kioskSearchInput: document.getElementById('kioskSearchInput'),
    boardBoyRem: document.getElementById('boardBoyRem'),
    boardGirlRem: document.getElementById('boardGirlRem'),
    boyBoardGrid: document.getElementById('boyBoardGrid'),
    girlBoardGrid: document.getElementById('girlBoardGrid'),

    kioskConfirmScreen: document.getElementById('kioskConfirmScreen'),
    confirmPersonName: document.getElementById('confirmPersonName'),
    confirmPersonGender: document.getElementById('confirmPersonGender'),
    cancelConfirmBtn: document.getElementById('cancelConfirmBtn'),
    proceedRevealBtn: document.getElementById('proceedRevealBtn'),

    kioskRevealScreen: document.getElementById('kioskRevealScreen'),
    toggleBlurBtn: document.getElementById('toggleBlurBtn'),
    revealSensitiveContent: document.getElementById('revealSensitiveContent'),
    revealOwnBox: document.getElementById('revealOwnBox'),
    revealOwnName: document.getElementById('revealOwnName'),
    revealOwnGender: document.getElementById('revealOwnGender'),
    revealTargetBox: document.getElementById('revealTargetBox'),
    revealTargetName: document.getElementById('revealTargetName'),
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

    // Check
    checkCodeForm: document.getElementById('checkCodeForm'),
    codeInput: document.getElementById('codeInput'),
    checkCodeError: document.getElementById('checkCodeError'),
    checkResultWrap: document.getElementById('checkResultWrap'),
    checkOwnBox: document.getElementById('checkOwnBox'),
    checkOwnName: document.getElementById('checkOwnName'),
    checkOwnGender: document.getElementById('checkOwnGender'),
    checkTargetBox: document.getElementById('checkTargetBox'),
    checkTargetName: document.getElementById('checkTargetName'),
    checkTargetGender: document.getElementById('checkTargetGender'),
    checkTargetHelp: document.getElementById('checkTargetHelp'),
    hideCheckResultBtn: document.getElementById('hideCheckResultBtn'),

    // Reset password modal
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

  function genderMeta(gender) {
    if (gender === 'boy') {
      return { label: '👦 Chłopiec', forLabel: 'chłopca', themeClass: 'theme-boy', badgeClass: 'badge-boy' };
    }
    return { label: '👧 Dziewczyna', forLabel: 'dziewczyny', themeClass: 'theme-girl', badgeClass: 'badge-girl' };
  }

  function showToast(msg) {
    els.toast.textContent = msg;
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
      showToast('Nie udało się skopiować — zaznacz tekst ręcznie.');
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

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateSetupCountsAndSelects() {
    const boys = parseNameList(els.boysTextarea.value);
    const girls = parseNameList(els.girlsTextarea.value);
    const total = boys.length + girls.length;

    els.boysListCount.textContent = String(boys.length);
    els.girlsListCount.textContent = String(girls.length);
    els.setupTotalNames.textContent = String(total);

    if (!publicState.active) {
      els.hdrBoys.textContent = String(boys.length);
      els.hdrGirls.textContent = String(girls.length);
    }

    const allNames = [...boys, ...girls];
    const prevA = els.exclPersonA.value;
    const prevB = els.exclPersonB.value;

    [els.exclPersonA, els.exclPersonB].forEach((sel, idx) => {
      sel.innerHTML = '';
      allNames.forEach((name) => {
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = name;
        sel.appendChild(opt);
      });
      if (idx === 0 && allNames.includes(prevA)) sel.value = prevA;
      if (idx === 1) {
        if (allNames.includes(prevB)) sel.value = prevB;
        else if (allNames.length > 1) sel.selectedIndex = 1;
      }
    });

    const lowerSet = new Set(allNames.map((n) => n.toLocaleLowerCase('pl')));
    exclusions = exclusions.filter(
      (ex) => lowerSet.has(ex.fromName.toLocaleLowerCase('pl')) && lowerSet.has(ex.toName.toLocaleLowerCase('pl'))
    );
    renderExclusionsList();
  }

  function renderExclusionsList() {
    els.exclCountBadge.textContent = String(exclusions.length);
    els.exclusionsList.innerHTML = '';
    exclusions.forEach((ex, idx) => {
      const chip = document.createElement('div');
      chip.className = 'excl-chip';
      const arrow = ex.mutual ? '↔' : '→';
      chip.innerHTML = `<span>${escapeHtml(ex.fromName)} ${arrow} ${escapeHtml(ex.toName)}</span>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'excl-remove';
      btn.textContent = '✕';
      btn.title = 'Usuń wykluczenie';
      btn.addEventListener('click', () => {
        exclusions.splice(idx, 1);
        renderExclusionsList();
      });
      chip.appendChild(btn);
      els.exclusionsList.appendChild(chip);
    });
  }

  function populateTicketBoxes(decoded, ownEls, targetEls) {
    const ownMeta = genderMeta(decoded.giverGender);
    const targetMeta = genderMeta(decoded.targetGender);

    ownEls.box.className = `ticket-box ticket-own ${ownMeta.themeClass}`;
    ownEls.name.textContent = decoded.giverName;
    ownEls.gender.className = `gender-badge ${ownMeta.badgeClass}`;
    ownEls.gender.textContent = ownMeta.label;

    targetEls.box.className = `ticket-box ticket-target ${targetMeta.themeClass}`;
    targetEls.name.textContent = decoded.targetName;
    targetEls.gender.className = `gender-badge ${targetMeta.badgeClass}`;
    targetEls.gender.textContent = targetMeta.label;
    targetEls.help.innerHTML = `Kup prezent dla <strong>${escapeHtml(decoded.targetName)}</strong> (${targetMeta.forLabel}) i podpisz paczkę jej/jego imieniem — bez swojego podpisu!`;
  }

  function renderKioskBoard() {
    if (!publicState.active) return;
    const query = (els.kioskSearchInput.value || '').trim().toLocaleLowerCase('pl');
    const entries = publicState.entries || [];

    const boys = entries.filter((e) => e.gender === 'boy');
    const girls = entries.filter((e) => e.gender === 'girl');

    const remB = boys.filter((e) => !e.claimed).length;
    const remG = girls.filter((e) => !e.claimed).length;

    els.boardBoyRem.textContent = remB === 0 ? 'Wszyscy gotowi' : `Pozostało: ${remB}`;
    els.boardGirlRem.textContent = remG === 0 ? 'Wszystkie gotowe' : `Pozostało: ${remG}`;

    renderPersonGrid(els.boyBoardGrid, boys, query, 'boy');
    renderPersonGrid(els.girlBoardGrid, girls, query, 'girl');
  }

  function renderPersonGrid(container, list, query, gender) {
    container.innerHTML = '';
    const frag = document.createDocumentFragment();
    const filtered = query
      ? list.filter((item) => item.name.toLocaleLowerCase('pl').includes(query))
      : list;

    if (filtered.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'Brak osób pasujących do wyszukiwania.';
      container.appendChild(empty);
      return;
    }

    filtered.forEach((entry) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `person-tile ${gender === 'boy' ? 'person-tile-boy' : 'person-tile-girl'}`;
      btn.disabled = Boolean(entry.claimed);

      const nameSpan = document.createElement('span');
      nameSpan.className = 'person-tile-name';
      nameSpan.textContent = entry.name;

      const statusSpan = document.createElement('span');
      statusSpan.className = 'person-tile-status';
      statusSpan.textContent = entry.claimed ? '✅ Los odebrany' : 'Kliknij, aby wylosować';

      btn.appendChild(nameSpan);
      btn.appendChild(statusSpan);

      if (!entry.claimed) {
        btn.addEventListener('click', () => openConfirmScreen(entry.id));
      }

      frag.appendChild(btn);
    });

    container.appendChild(frag);
  }

  function openConfirmScreen(entryId) {
    if (!publicState.active) return;
    const entry = (publicState.entries || []).find((e) => e.id === entryId);
    if (!entry || entry.claimed) return;

    pendingConfirmId = entry.id;
    const meta = genderMeta(entry.gender);
    els.confirmPersonName.textContent = entry.name;
    els.confirmPersonGender.className = `gender-badge ${meta.badgeClass}`;
    els.confirmPersonGender.textContent = meta.label;
    renderAll();
  }

  function renderEnvelopes() {
    if (!unlockedEntries) return;
    const boys = unlockedEntries.filter((e) => e.gender === 'boy');
    const girls = unlockedEntries.filter((e) => e.gender === 'girl');

    els.envBoyCount.textContent = `${boys.length} osób`;
    els.envGirlCount.textContent = `${girls.length} osób`;

    buildEnvelopeGrid(els.boyEnvelopesGrid, boys);
    buildEnvelopeGrid(els.girlEnvelopesGrid, girls);
  }

  function buildEnvelopeGrid(container, list) {
    container.innerHTML = '';
    const frag = document.createDocumentFragment();

    list.forEach((entry) => {
      const card = document.createElement('div');
      card.className = `envelope-card ${entry.handedOut ? 'is-handed' : ''}`;

      const top = document.createElement('div');
      top.className = 'env-top';

      const title = document.createElement('span');
      title.className = 'env-title';
      title.textContent = entry.name;

      const checkLabel = document.createElement('label');
      checkLabel.className = 'env-check';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = Boolean(entry.handedOut);
      checkbox.addEventListener('change', async () => {
        entry.handedOut = checkbox.checked;
        card.classList.toggle('is-handed', entry.handedOut);
        try {
          await toggleHandedOnBackend(entry.id, entry.handedOut);
        } catch (err) {
          showToast(err.message || 'Nie udało się zapisać statusu.');
        }
      });
      checkLabel.appendChild(checkbox);
      checkLabel.appendChild(document.createTextNode('Wysłano'));

      top.appendChild(title);
      top.appendChild(checkLabel);

      const actions = document.createElement('div');
      actions.className = 'env-actions';

      const copyLinkBtn = document.createElement('button');
      copyLinkBtn.type = 'button';
      copyLinkBtn.className = 'btn btn-outline';
      copyLinkBtn.textContent = 'Kopiuj link';
      copyLinkBtn.addEventListener('click', () => {
        const baseUrl = window.location.href.split('#')[0];
        const url = `${baseUrl}#los=${encodeURIComponent(entry.code)}`;
        copyToClipboard(url, `Skopiowano link dla: ${entry.name}`);
      });

      const copyCodeBtn = document.createElement('button');
      copyCodeBtn.type = 'button';
      copyCodeBtn.className = 'btn btn-outline';
      copyCodeBtn.textContent = 'Kopiuj kod';
      copyCodeBtn.addEventListener('click', () => {
        copyToClipboard(entry.code, `Skopiowano kod dla: ${entry.name}`);
      });

      actions.appendChild(copyLinkBtn);
      actions.appendChild(copyCodeBtn);

      card.appendChild(top);
      card.appendChild(actions);

      frag.appendChild(card);
    });

    container.appendChild(frag);
  }

  function buildPrintTickets() {
    if (!unlockedEntries || !publicState.active) return;

    const cardsHtml = unlockedEntries
      .map((entry) => {
        const d = decodeNamedToken(entry.code);
        if (!d) return '';
        const targetG = d.targetGender === 'boy' ? 'Chłopiec' : 'Dziewczyna';
        return `
          <article class="print-ticket">
            <div class="print-cover">
              <span>LOS DLA: ${escapeHtml(d.giverName)}</span>
              <span class="print-fold-hint">✂ wytnij i złóż na pół</span>
            </div>
            <div class="print-secret">
              <div class="print-col print-col-name">
                <small>Tajny Mikołaj</small>
                <strong>${escapeHtml(d.giverName)}</strong>
                <span>(nie zdradzaj nikomu!)</span>
              </div>
              <div class="print-col print-col-name">
                <small>Kupujesz prezent dla</small>
                <strong>${escapeHtml(d.targetName)}</strong>
                <span>(${targetG})</span>
              </div>
            </div>
            <div class="print-code-line print-code-line-small">
              Kod zapasowy: <strong>${escapeHtml(entry.code)}</strong>
            </div>
          </article>
        `;
      })
      .join('');

    els.printArea.innerHTML = `
      <div class="print-header">
        <h1>Mikołajki Klasowe — Losy Imienne (${publicState.boysCount} Chłopców, ${publicState.girlsCount} Dziewczyn)</h1>
        <p>Wytnij karteczki i złóż każdą na pół tak, aby na zewnątrz widoczne było wyłącznie „LOS DLA: Imię Nazwisko”.</p>
      </div>
      <div class="print-grid">${cardsHtml}</div>
    `;
  }

  function renderAll() {
    if (!publicState.active) {
      els.kioskSetup.hidden = false;
      els.kioskActive.hidden = true;
      els.envelopesEmpty.hidden = false;
      els.envelopesLocked.hidden = true;
      els.envelopesContent.hidden = true;
      els.envelopesTopActions.hidden = true;
      updateSetupCountsAndSelects();
      return;
    }

    els.hdrBoys.textContent = String(publicState.boysCount);
    els.hdrGirls.textContent = String(publicState.girlsCount);

    els.kioskSetup.hidden = true;
    els.kioskActive.hidden = false;

    const entries = publicState.entries || [];
    const total = entries.length;
    const remBoys = entries.filter((e) => e.gender === 'boy' && !e.claimed).length;
    const remGirls = entries.filter((e) => e.gender === 'girl' && !e.claimed).length;
    const claimed = total - remBoys - remGirls;
    const pct = total > 0 ? Math.round((claimed / total) * 100) : 0;

    els.claimedTotal.textContent = String(claimed);
    els.totalParticipants.textContent = String(total);
    els.remainingBoys.textContent = String(remBoys);
    els.totalBoys.textContent = String(publicState.boysCount);
    els.remainingGirls.textContent = String(remGirls);
    els.totalGirls.textContent = String(publicState.girlsCount);
    els.progressFill.style.width = `${pct}%`;

    if (currentRevealed) {
      els.kioskPickScreen.hidden = true;
      els.kioskConfirmScreen.hidden = true;
      els.kioskRevealScreen.hidden = false;
      els.kioskDoneScreen.hidden = true;
    } else if (pendingConfirmId) {
      els.kioskPickScreen.hidden = true;
      els.kioskConfirmScreen.hidden = false;
      els.kioskRevealScreen.hidden = true;
      els.kioskDoneScreen.hidden = true;
    } else if (remBoys === 0 && remGirls === 0) {
      els.kioskPickScreen.hidden = true;
      els.kioskConfirmScreen.hidden = true;
      els.kioskRevealScreen.hidden = true;
      els.kioskDoneScreen.hidden = false;
      els.doneTotalCount.textContent = String(total);
    } else {
      els.kioskPickScreen.hidden = false;
      els.kioskConfirmScreen.hidden = true;
      els.kioskRevealScreen.hidden = true;
      els.kioskDoneScreen.hidden = true;
      renderKioskBoard();
    }

    els.envelopesEmpty.hidden = true;
    if (unlockedEntries) {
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

  // =========================================================================
  // 7. EVENT HANDLERS
  // =========================================================================

  els.tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  [els.boysTextarea, els.girlsTextarea].forEach((ta) => {
    ta.addEventListener('input', () => {
      els.setupError.hidden = true;
      updateSetupCountsAndSelects();
    });
  });

  els.loadSampleBtn.addEventListener('click', () => {
    els.boysTextarea.value = SAMPLE_BOYS.join('\n');
    els.girlsTextarea.value = SAMPLE_GIRLS.join('\n');
    els.setupError.hidden = true;
    updateSetupCountsAndSelects();
    showToast('Wczytano przykładową klasę (12 chłopców + 18 dziewczyn).');
  });

  els.clearListsBtn.addEventListener('click', () => {
    els.boysTextarea.value = '';
    els.girlsTextarea.value = '';
    exclusions = [];
    els.setupError.hidden = true;
    updateSetupCountsAndSelects();
  });

  els.addExclusionBtn.addEventListener('click', () => {
    const a = els.exclPersonA.value;
    const b = els.exclPersonB.value;
    if (!a || !b || a === b) {
      showToast('Wybierz dwie różne osoby do wykluczenia.');
      return;
    }
    const mutual = els.exclMutual.checked;
    const exists = exclusions.some(
      (ex) =>
        (ex.fromName === a && ex.toName === b) ||
        (ex.mutual && ex.fromName === b && ex.toName === a)
    );
    if (exists) {
      showToast('To wykluczenie jest już na liście.');
      return;
    }
    exclusions.push({ fromName: a, toName: b, mutual });
    renderExclusionsList();
  });

  els.toggleSetupPwdBtn.addEventListener('click', () => {
    const isPwd = els.adminPasswordInput.type === 'password';
    els.adminPasswordInput.type = isPwd ? 'text' : 'password';
    els.toggleSetupPwdBtn.textContent = isPwd ? '🙈' : '👁️';
  });

  // Start draw
  els.startDrawBtn.addEventListener('click', async () => {
    if (isBusy) return;
    const boys = parseNameList(els.boysTextarea.value);
    const girls = parseNameList(els.girlsTextarea.value);
    const pairingMode = document.querySelector('input[name="pairingMode"]:checked')?.value || 'all';
    const adminPassword = els.adminPasswordInput.value;

    els.setupError.hidden = true;

    if (!adminPassword || adminPassword.length < 4) {
      els.setupError.textContent = 'Ustaw hasło organizatora (minimum 4 znaki) — będzie potrzebne do wyczyszczenia losowania i podglądu linków.';
      els.setupError.hidden = false;
      els.adminPasswordInput.focus();
      return;
    }

    try {
      isBusy = true;
      els.startDrawBtn.disabled = true;
      const payload = createNamedDrawPayload(boys, girls, pairingMode, exclusions);
      await createDrawOnBackend(payload, adminPassword);
      els.adminPasswordInput.value = '';
      pendingConfirmId = null;
      currentRevealed = null;
      unlockedEntries = null;
      adminSessionPassword = null;
      renderAll();
      showToast(useServer ? 'Losowanie zapisane na serwerze!' : 'Pary wylosowane (tryb lokalny)!');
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

  els.kioskSearchInput.addEventListener('input', () => renderKioskBoard());
  els.refreshStateBtn.addEventListener('click', () => refreshState(false));

  els.cancelConfirmBtn.addEventListener('click', () => {
    pendingConfirmId = null;
    renderAll();
  });

  els.proceedRevealBtn.addEventListener('click', async () => {
    if (isBusy || !publicState.active || !pendingConfirmId) return;
    const targetId = pendingConfirmId;

    try {
      isBusy = true;
      els.proceedRevealBtn.disabled = true;
      const code = await claimEntryOnBackend(targetId);
      const decoded = decodeNamedToken(code);
      if (!decoded) throw new Error('Błąd odczytu losu.');

      pendingConfirmId = null;
      currentRevealed = { ...decoded, code };

      els.revealSensitiveContent.classList.remove('is-blurred');
      els.toggleBlurBtn.textContent = '🙈 Zasłoń na chwilę';

      populateTicketBoxes(
        currentRevealed,
        { box: els.revealOwnBox, name: els.revealOwnName, gender: els.revealOwnGender },
        { box: els.revealTargetBox, name: els.revealTargetName, gender: els.revealTargetGender, help: els.revealTargetHelp }
      );
      els.revealSecretCode.textContent = code;
    } catch (err) {
      pendingConfirmId = null;
      showToast(err.message || 'Nie udało się odebrać losu.');
      await refreshState(true);
    } finally {
      isBusy = false;
      els.proceedRevealBtn.disabled = false;
      renderAll();
    }
  });

  els.toggleBlurBtn.addEventListener('click', () => {
    const blurred = els.revealSensitiveContent.classList.toggle('is-blurred');
    els.toggleBlurBtn.textContent = blurred ? '👁️ Odsłoń ponownie' : '🙈 Zasłoń na chwilę';
  });

  els.copyRevealCodeBtn.addEventListener('click', () => {
    if (currentRevealed) {
      copyToClipboard(currentRevealed.code, 'Skopiowano Twój zaszyfrowany kod!');
    }
  });

  els.confirmAndHideBtn.addEventListener('click', () => {
    currentRevealed = null;
    els.kioskSearchInput.value = '';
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

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.resetPasswordModal.hidden) closeResetModal();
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
      showToast('Wyczyszczono losowanie — możesz edytować listę.');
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
      const entries = await unlockEnvelopesOnBackend(pwd);
      unlockedEntries = entries;
      adminSessionPassword = pwd;
      els.unlockEnvelopesInput.value = '';
      renderAll();
      showToast('Odblokowano panel linków i wydruku.');
    } catch (err) {
      els.unlockEnvelopesError.textContent = err.message;
      els.unlockEnvelopesError.hidden = false;
    }
  });

  els.lockEnvelopesBtn.addEventListener('click', () => {
    unlockedEntries = null;
    adminSessionPassword = null;
    renderAll();
    showToast('Zablokowano panel organizatora.');
  });

  els.doneOpenEnvelopesBtn.addEventListener('click', () => switchTab('envelopes'));
  els.goToSetupFromEnvelopesBtn.addEventListener('click', () => switchTab('kiosk'));

  els.printTicketsBtn.addEventListener('click', () => {
    if (!unlockedEntries) return;
    buildPrintTickets();
    window.print();
  });

  // Check code tab
  function revealCodeInCheckTab(rawCode) {
    els.checkCodeError.hidden = true;
    const decoded = decodeNamedToken(rawCode);
    if (!decoded) {
      els.checkResultWrap.hidden = true;
      els.checkCodeError.textContent = 'Nieprawidłowy lub niepełny kod losu (powinien zaczynać się od „MKI-”).';
      els.checkCodeError.hidden = false;
      return;
    }

    els.codeInput.value = decoded.normalizedCode;
    populateTicketBoxes(
      decoded,
      { box: els.checkOwnBox, name: els.checkOwnName, gender: els.checkOwnGender },
      { box: els.checkTargetBox, name: els.checkTargetName, gender: els.checkTargetGender, help: els.checkTargetHelp }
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
    if (window.location.hash.startsWith('#los=')) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  });

  function checkHashForToken() {
    const hash = window.location.hash || '';
    const match = hash.match(/^#los=(.+)$/i);
    if (match && match[1]) {
      const token = decodeURIComponent(match[1]);
      switchTab('check');
      revealCodeInCheckTab(token);
    }
  }

  window.addEventListener('hashchange', checkHashForToken);

  // =========================================================================
  // 8. INIT
  // =========================================================================

  els.boysTextarea.value = SAMPLE_BOYS.join('\n');
  els.girlsTextarea.value = SAMPLE_GIRLS.join('\n');
  updateSetupCountsAndSelects();
  checkHashForToken();
  initStorage();
})();
