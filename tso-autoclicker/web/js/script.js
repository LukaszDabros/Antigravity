let allExplorers = [];
let allGeologists = [];
let activeTab = 'explorer'; // 'explorer', 'geologist', or 'collectibles'
let runMode = 'desktop'; // 'desktop' or 'cdp'
let bgHidden = false;
let bgPollTimer = null;

// Local State
let selectedExplorers = new Set();
let selectedGeologists = new Set();
let selectedSectors = new Set(['1', '2', '3', '4', '5', '6', '7', '8', '9']);
let individualTasks = {}; // name -> taskKey
let allPresets = { explorer: {}, geologist: {} };
let activePresetName = { explorer: '', geologist: '' };
let tabGlobalTasks = { explorer: 'short_treasure', geologist: 'stone' };

// DOM Elements
const unitGrid = document.getElementById('unitGrid');
const statusLine = document.getElementById('statusLine');
const bulkTaskSelect = document.getElementById('bulkTaskSelect');
const presetsBar = document.getElementById('presetsBar');
const presetSelect = document.getElementById('presetSelect');
const btnLoadPreset = document.getElementById('btnLoadPreset');
const btnSavePreset = document.getElementById('btnSavePreset');
const btnDeletePreset = document.getElementById('btnDeletePreset');
const presetModal = document.getElementById('presetModal');
const presetModalSummary = document.getElementById('presetModalSummary');
const presetNameInput = document.getElementById('presetNameInput');
const btnStart = document.getElementById('btnStart');
const btnStop = document.getElementById('btnStop');
const chkTurbo = document.getElementById('chkTurbo');
const lagBuffer = document.getElementById('lagBuffer');
const valLag = document.getElementById('valLag');
const valLagBadge = document.getElementById('valLagBadge');
const lagHint = document.getElementById('lagHint');
const calibContent = document.getElementById('calibContent');
const modeDesktop = document.getElementById('modeDesktop');
const modeCdp = document.getElementById('modeCdp');
const bgBrowserControls = document.getElementById('bgBrowserControls');
const bgStatusPill = document.getElementById('bgStatusPill');
const btnLaunchBg = document.getElementById('btnLaunchBg');
const btnToggleBg = document.getElementById('btnToggleBg');
const chkAutoPlay = document.getElementById('chkAutoPlay');
const shortcutHint = document.getElementById('shortcutHint');
const bulkActionsBar = document.getElementById('bulkActionsBar');
const collectiblesPanel = document.getElementById('collectiblesPanel');
const collectScope = document.getElementById('collectScope');
const sectorsConfig = document.getElementById('sectorsConfig');
const sectorChips = document.getElementById('sectorChips');
const collectLoops = document.getElementById('collectLoops');
const collectTolerance = document.getElementById('collectTolerance');
const valTolerance = document.getElementById('valTolerance');
const btnTestScan = document.getElementById('btnTestScan');
const testScanResult = document.getElementById('testScanResult');
const pinkyExtRow = document.getElementById('pinkyExtRow');
const pinkyExtStatus = document.getElementById('pinkyExtStatus');
const btnInstallPinky = document.getElementById('btnInstallPinky');
const btnClearCacheReload = document.getElementById('btnClearCacheReload');

// Task Definitions
const EXPLORER_TASKS = [
    {id: "short_treasure", name: "Krótkie Skarby"},
    {id: "medium_treasure", name: "Średnie Skarby"},
    {id: "long_treasure", name: "Długie Skarby"},
    {id: "very_long_treasure", name: "B. Długie Skarby"},
    {id: "prolonged_treasure", name: "Przedłużone Skarby"},
    {id: "artifact_treasure", name: "Artefakty"},
    {id: "adventure", name: "Przygody (Dowolne)"}
];

const GEOLOGIST_TASKS = [
    {id: "stone", name: "Kamień"},
    {id: "copper", name: "Miedź"},
    {id: "marble", name: "Marmur"},
    {id: "iron", name: "Żelazo"},
    {id: "coal", name: "Węgiel"},
    {id: "gold", name: "Złoto"},
    {id: "titanium", name: "Tytan"},
    {id: "saltpeter", name: "Saletra"},
    {id: "granite", name: "Granit"}
];

function syncLagDisplay() {
    const val = parseFloat(lagBuffer.value).toFixed(1);
    valLag.innerText = val;
    if (valLagBadge) valLagBadge.innerText = val;
    if (chkTurbo.checked) {
        calibContent.classList.add('turbo-override');
        lagHint.innerText = "Tryb TURBO jest włączony — bot używa szybkich przerw 0.10–0.22s (odznacz TURBO, aby sterować tempem suwakiem).";
    } else {
        calibContent.classList.remove('turbo-override');
        const stepMs = Math.max(0.28, Math.min(2.0, parseFloat(val) * 0.65)).toFixed(2);
        lagHint.innerText = `Tempo suwaka: ${val}s między specjalistami, ~${stepMs}s między kliknięciami w oknie (działa od razu!).`;
    }
}

function persistSetting(key, value) {
    try { localStorage.setItem(key, String(value)); } catch (e) {}
    try { eel.save_user_settings({ [key]: value })(); } catch (e) {}
}

// INIT
async function init() {
    const data = await eel.get_initial_data()();
    allExplorers = data.explorers;
    allGeologists = data.geologists;

    let saved = {};
    try { saved = (await eel.load_user_settings()()) || {}; } catch (e) {}
    const getPref = (k, fallback) => {
        if (saved[k] !== undefined && saved[k] !== null) return String(saved[k]);
        const ls = localStorage.getItem(k);
        return ls !== null ? ls : fallback;
    };
    
    // Load stored settings and invoke Python callbacks properly with ()()
    const storedTurbo = getPref('turbo_mode', 'false') === 'true';
    chkTurbo.checked = storedTurbo;
    await eel.set_turbo_mode(storedTurbo)();
    
    const storedLag = getPref('lag_buffer_v2', '0.5');
    lagBuffer.value = storedLag;
    syncLagDisplay();
    await eel.update_lag_buffer(parseFloat(storedLag))();

    const storedMode = getPref('run_mode', 'desktop');
    await setRunMode(storedMode);

    if (chkAutoPlay) {
        chkAutoPlay.checked = getPref('auto_play', 'true') !== 'false';
        chkAutoPlay.onchange = () => persistSetting('auto_play', chkAutoPlay.checked);
    }

    // Load saved Collectibles settings
    collectScope.value = getPref('collect_scope', 'sectors');
    collectLoops.value = getPref('collect_loops', 'auto');
    collectTolerance.value = getPref('collect_tolerance', '30');
    valTolerance.innerText = collectTolerance.value;
    sectorsConfig.classList.toggle('hidden', collectScope.value !== 'sectors');
    renderSectorChips();

    // Load saved search presets and auto-restore last used preset for each tab
    try {
        const loaded = await eel.get_presets()();
        if (loaded && typeof loaded === 'object') {
            allPresets = {
                explorer: loaded.explorer || {},
                geologist: loaded.geologist || {}
            };
        }
    } catch (e) {}

    const lastExpPreset = getPref('last_preset_explorer', '');
    if (lastExpPreset && allPresets.explorer[lastExpPreset]) {
        applyPreset('explorer', lastExpPreset, true);
    }
    const lastGeoPreset = getPref('last_preset_geologist', '');
    if (lastGeoPreset && allPresets.geologist[lastGeoPreset]) {
        applyPreset('geologist', lastGeoPreset, true);
    }

    switchTab('explorer');
}

function renderSectorChips() {
    sectorChips.innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(sec => `
        <button type="button" class="sector-chip ${selectedSectors.has(sec) ? 'active' : ''}" onclick="toggleSector('${sec}')">${sec}</button>
    `).join('');
}

function toggleSector(sec) {
    if (selectedSectors.has(sec)) selectedSectors.delete(sec);
    else selectedSectors.add(sec);
    renderSectorChips();
}

document.getElementById('btnToggleAllSectors').onclick = () => {
    const all = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
    if (all.every(s => selectedSectors.has(s))) selectedSectors.clear();
    else all.forEach(s => selectedSectors.add(s));
    renderSectorChips();
};

collectScope.onchange = () => {
    persistSetting('collect_scope', collectScope.value);
    sectorsConfig.classList.toggle('hidden', collectScope.value !== 'sectors');
};

collectLoops.onchange = () => {
    persistSetting('collect_loops', collectLoops.value);
};

collectTolerance.oninput = () => {
    valTolerance.innerText = collectTolerance.value;
    persistSetting('collect_tolerance', collectTolerance.value);
};

btnTestScan.onclick = async () => {
    btnTestScan.disabled = true;
    testScanResult.innerText = 'Skanowanie...';
    try {
        const res = await eel.test_scan_collectibles(parseInt(collectTolerance.value, 10), runMode)();
        testScanResult.innerText = res.message;
        statusLine.innerText = res.message;
    } catch (e) {
        testScanResult.innerText = 'Błąd testu skanowania.';
    }
    btnTestScan.disabled = false;
};

async function setRunMode(mode) {
    runMode = (mode === 'cdp') ? 'cdp' : 'desktop';
    persistSetting('run_mode', runMode);
    modeDesktop.classList.toggle('active', runMode === 'desktop');
    modeCdp.classList.toggle('active', runMode === 'cdp');
    bgBrowserControls.classList.toggle('hidden', runMode !== 'cdp');
    if (pinkyExtRow) pinkyExtRow.classList.toggle('hidden', runMode !== 'cdp');

    if (runMode === 'cdp') {
        shortcutHint.innerHTML = 'Tryb w tle aktywny — <strong>Twoja myszka pozostaje wolna!</strong> Zatrzymaj przyciskiem STOP.';
        refreshBgStatus();
        if (!bgPollTimer) {
            bgPollTimer = setInterval(() => {
                if (runMode === 'cdp') refreshBgStatus();
            }, 3000);
        }
    } else {
        shortcutHint.innerHTML = 'Awaryjne zatrzymanie: klawisz <strong>ESC</strong> lub róg ekranu';
    }
    await eel.set_run_mode(runMode)();
}

function updateBgStatusUI(st) {
    if (pinkyExtStatus) {
        if (st && st.pinky_installed) {
            pinkyExtStatus.classList.add('connected');
            pinkyExtStatus.innerText = '🟢 Pinky zainstalowany w profilu tła';
        } else {
            pinkyExtStatus.classList.remove('connected');
            pinkyExtStatus.innerText = '🟡 Brak Pinky w profilu tła';
        }
    }
    if (!st || !st.running) {
        bgStatusPill.classList.remove('connected');
        bgStatusPill.innerText = '⚪ Okno gry nieotwarte';
        btnToggleBg.disabled = true;
        btnLaunchBg.innerText = '🌐 Otwórz grę';
        bgHidden = false;
        btnToggleBg.innerText = '🙈 Schowaj w tle';
        return;
    }
    bgHidden = !!st.hidden;
    bgStatusPill.classList.add('connected');
    const stateLabel = bgHidden ? 'w tle (schowana)' : 'widoczna';
    const isGame = (st.tab_url || '').toLowerCase().includes('thesettlersonline');
    bgStatusPill.innerText = isGame
        ? `🟢 TSO gotowe (${stateLabel})`
        : `🟡 Przeglądarka otwarta (${stateLabel})`;
    btnLaunchBg.innerText = '🔄 Połącz ponownie';
    btnToggleBg.disabled = false;
    btnToggleBg.innerText = bgHidden ? '👁️ Pokaż okno' : '🙈 Schowaj w tle';
}

async function refreshBgStatus() {
    try {
        const st = await eel.get_background_status()();
        updateBgStatusUI(st);
    } catch (e) {
        // ignore transient poll errors
    }
}

modeDesktop.onclick = () => setRunMode('desktop');
modeCdp.onclick = () => setRunMode('cdp');

btnLaunchBg.onclick = async () => {
    btnLaunchBg.disabled = true;
    statusLine.innerText = 'Uruchamianie dedykowanego okna Chrome dla TSO...';
    try {
        const autoPlay = chkAutoPlay ? !!chkAutoPlay.checked : true;
        const res = await eel.launch_background_browser(false, autoPlay)();
        updateBgStatusUI(res.status);
        statusLine.innerText = res.message;
    } catch (e) {
        statusLine.innerText = 'Błąd uruchamiania okna w tle.';
    }
    btnLaunchBg.disabled = false;
};

btnToggleBg.onclick = async () => {
    btnToggleBg.disabled = true;
    try {
        const res = await eel.toggle_background_window(!bgHidden)();
        updateBgStatusUI(res.status);
        statusLine.innerText = res.message;
    } catch (e) {
        statusLine.innerText = 'Nie udało się przełączyć widoczności okna.';
    }
    btnToggleBg.disabled = false;
};

btnInstallPinky.onclick = async () => {
    btnInstallPinky.disabled = true;
    statusLine.innerText = 'Otwieram stronę Pinky w Chrome Web Store...';
    try {
        const res = await eel.open_pinky_installer()();
        updateBgStatusUI(res.status);
        statusLine.innerText = res.message;
    } catch (e) {
        statusLine.innerText = 'Błąd otwierania instalatora Pinky.';
    }
    btnInstallPinky.disabled = false;
};

btnClearCacheReload.onclick = async () => {
    btnClearCacheReload.disabled = true;
    statusLine.innerText = 'Czyszczenie cache i odświeżanie gry...';
    try {
        const res = await eel.clear_bg_cache_and_reload()();
        updateBgStatusUI(res.status);
        statusLine.innerText = res.message;
    } catch (e) {
        statusLine.innerText = 'Błąd czyszczenia cache.';
    }
    btnClearCacheReload.disabled = false;
};

function switchTab(tab) {
    activeTab = tab;
    document.getElementById('tabExplorer').classList.toggle('active', tab === 'explorer');
    document.getElementById('tabGeologist').classList.toggle('active', tab === 'geologist');
    document.getElementById('tabCollectibles').classList.toggle('active', tab === 'collectibles');
    
    const isCollectibles = (tab === 'collectibles');
    if (presetsBar) presetsBar.classList.toggle('hidden', isCollectibles);
    bulkActionsBar.classList.toggle('hidden', isCollectibles);
    unitGrid.classList.toggle('hidden', isCollectibles);
    collectiblesPanel.classList.toggle('hidden', !isCollectibles);

    if (!isCollectibles) {
        const tasks = tab === 'explorer' ? EXPLORER_TASKS : GEOLOGIST_TASKS;
        bulkTaskSelect.innerHTML = tasks.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
        if (tabGlobalTasks[tab] && tasks.some(t => t.id === tabGlobalTasks[tab])) {
            bulkTaskSelect.value = tabGlobalTasks[tab];
        }
        renderPresetDropdown();
        renderGrid();
    }
}

function renderPresetDropdown() {
    if (!presetSelect || activeTab === 'collectibles') return;
    const map = allPresets[activeTab] || {};
    const names = Object.keys(map).sort((a, b) => a.localeCompare(b, 'pl'));
    const cur = activePresetName[activeTab] || '';

    presetSelect.innerHTML = `<option value="">— Wybierz szablon (${names.length}) —</option>` +
        names.map(name => {
            const p = map[name];
            const cnt = (p && Array.isArray(p.selectedUnits)) ? p.selectedUnits.length : 0;
            const esc = name.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
            return `<option value="${esc}">${esc} (${cnt})</option>`;
        }).join('');

    presetSelect.value = (cur && map[cur]) ? cur : '';
    const hasSelected = !!presetSelect.value;
    btnLoadPreset.disabled = !hasSelected;
    btnDeletePreset.disabled = !hasSelected;
}

function applyPreset(tab, name, silent = false) {
    const map = allPresets[tab] || {};
    const preset = map[name];
    if (!preset) return false;

    const list = tab === 'explorer' ? allExplorers : allGeologists;
    const tasks = tab === 'explorer' ? EXPLORER_TASKS : GEOLOGIST_TASKS;
    const validNames = new Set(list.map(u => u.name));
    const validTaskIds = new Set(tasks.map(t => t.id));
    const targetSet = tab === 'explorer' ? selectedExplorers : selectedGeologists;

    targetSet.clear();
    // Clear previous individual task overrides for this tab's units so preset applies cleanly
    list.forEach(u => { delete individualTasks[u.name]; });

    if (preset.globalTask && validTaskIds.has(preset.globalTask)) {
        tabGlobalTasks[tab] = preset.globalTask;
        if (activeTab === tab) bulkTaskSelect.value = preset.globalTask;
    }

    (preset.selectedUnits || []).forEach(uName => {
        if (validNames.has(uName)) targetSet.add(uName);
    });

    const ind = preset.individualTasks || {};
    Object.keys(ind).forEach(uName => {
        if (validNames.has(uName) && validTaskIds.has(ind[uName])) {
            individualTasks[uName] = ind[uName];
        }
    });

    activePresetName[tab] = name;
    persistSetting(`last_preset_${tab}`, name);

    if (activeTab === tab) {
        renderPresetDropdown();
        renderGrid();
    }
    if (!silent) {
        statusLine.innerText = `📜 Wczytano szablon „${name}” (${targetSet.size} jedn.).`;
    }
    return true;
}

presetSelect.onchange = () => {
    const name = presetSelect.value;
    btnLoadPreset.disabled = !name;
    btnDeletePreset.disabled = !name;
    if (name) {
        applyPreset(activeTab, name, false);
    } else {
        activePresetName[activeTab] = '';
        persistSetting(`last_preset_${activeTab}`, '');
    }
};

btnLoadPreset.onclick = () => {
    const name = presetSelect.value;
    if (name) applyPreset(activeTab, name, false);
};

btnSavePreset.onclick = () => {
    if (activeTab === 'collectibles') return;
    const set = activeTab === 'explorer' ? selectedExplorers : selectedGeologists;
    if (set.size === 0) {
        alert('Najpierw zaznacz przynajmniej jedną jednostkę, aby zapisać szablon!');
        return;
    }
    const label = activeTab === 'explorer' ? 'odkrywców' : 'geologów';
    presetModalSummary.innerText = `Zapisze ${set.size} zaznaczonych ${label} oraz ich przypisane zadania.`;
    presetNameInput.value = activePresetName[activeTab] || '';
    presetModal.style.display = 'flex';
    setTimeout(() => { presetNameInput.focus(); presetNameInput.select(); }, 30);
};

async function confirmSavePresetAction() {
    const name = (presetNameInput.value || '').trim();
    if (!name) {
        alert('Wpisz nazwę szablonu (np. "Długie + Krótkie" albo "Marmur + Żelazo").');
        presetNameInput.focus();
        return;
    }
    const tab = activeTab;
    const list = tab === 'explorer' ? allExplorers : allGeologists;
    const set = tab === 'explorer' ? selectedExplorers : selectedGeologists;
    const selectedArr = list.filter(u => set.has(u.name)).map(u => u.name);
    const perUnit = {};
    selectedArr.forEach(uName => {
        perUnit[uName] = individualTasks[uName] || bulkTaskSelect.value;
    });

    const payload = {
        selectedUnits: selectedArr,
        globalTask: bulkTaskSelect.value,
        individualTasks: perUnit
    };

    try {
        const res = await eel.save_preset(tab, name, payload)();
        if (res && res.ok) {
            allPresets = res.presets;
            activePresetName[tab] = res.name;
            persistSetting(`last_preset_${tab}`, res.name);
            presetModal.style.display = 'none';
            renderPresetDropdown();
            statusLine.innerText = `💾 Zapisano szablon „${res.name}” (${selectedArr.length} jedn.).`;
        } else {
            alert((res && res.message) || 'Nie udało się zapisać szablonu.');
        }
    } catch (e) {
        alert('Błąd podczas zapisu szablonu.');
    }
}

document.getElementById('confirmSavePreset').onclick = confirmSavePresetAction;
document.getElementById('cancelSavePreset').onclick = () => {
    presetModal.style.display = 'none';
};
presetNameInput.onkeydown = (e) => {
    if (e.key === 'Enter') confirmSavePresetAction();
    else if (e.key === 'Escape') presetModal.style.display = 'none';
};

btnDeletePreset.onclick = async () => {
    const name = presetSelect.value;
    if (!name) return;
    if (!confirm(`Czy na pewno usunąć szablon „${name}”?`)) return;
    try {
        const res = await eel.delete_preset(activeTab, name)();
        if (res && res.presets) {
            allPresets = res.presets;
        }
        activePresetName[activeTab] = '';
        persistSetting(`last_preset_${activeTab}`, '');
        renderPresetDropdown();
        statusLine.innerText = `🗑️ Usunięto szablon „${name}”.`;
    } catch (e) {
        statusLine.innerText = 'Błąd podczas usuwania szablonu.';
    }
};

function renderGrid() {
    const list = activeTab === 'explorer' ? allExplorers : allGeologists;
    const taskNames = activeTab === 'explorer' ? EXPLORER_TASKS : GEOLOGIST_TASKS;
    const currentSet = activeTab === 'explorer' ? selectedExplorers : selectedGeologists;
    
    unitGrid.innerHTML = list.map(unit => {
        const isSelected = currentSet.has(unit.name);
        const taskKey = individualTasks[unit.name] || bulkTaskSelect.value;
        const taskName = taskNames.find(t => t.id === taskKey)?.name || "Domyślne";
        const defaultThumb = activeTab === 'explorer' ? 'assets/zwykly_odkrywca.png' : 'assets/zwykly_geolog.png';
        
        return `
            <div class="explorer-card ${isSelected ? 'selected' : ''} ${unit.is_dummy ? 'dummy-unit' : ''}" onclick="toggleUnit('${unit.name}')">
                <div class="card-header">
                    <img src="${unit.icon}" class="unit-thumb" onerror="this.src='${defaultThumb}'">
                    <div class="card-content">
                        <h3>${unit.name}</h3>
                        <div class="task-label">Zadanie: ${taskName}</div>
                        ${unit.is_dummy ? '<span class="dummy-badge">Brak grafiki</span>' : ''}
                    </div>
                </div>
                <button class="btn-settings" onclick="event.stopPropagation(); openSettings('${unit.name}')">⚙️</button>
            </div>
        `;
    }).join('');
}

function toggleUnit(name) {
    const set = activeTab === 'explorer' ? selectedExplorers : selectedGeologists;
    if (set.has(name)) set.delete(name);
    else set.add(name);
    renderGrid();
}

// BULK ACTIONS
document.getElementById('btnSelectAll').onclick = () => {
    const list = activeTab === 'explorer' ? allExplorers : allGeologists;
    const set = activeTab === 'explorer' ? selectedExplorers : selectedGeologists;
    const allActiveNames = list.map(u => u.name);
    const areAllSelected = allActiveNames.every(n => set.has(n));
    
    if (areAllSelected) allActiveNames.forEach(n => set.delete(n));
    else allActiveNames.forEach(n => set.add(n));
    
    renderGrid();
};

document.getElementById('btnSetAllTasks').onclick = () => {
    const list = activeTab === 'explorer' ? allExplorers : allGeologists;
    const set = activeTab === 'explorer' ? selectedExplorers : selectedGeologists;
    list.forEach(u => {
        if (set.has(u.name)) {
            individualTasks[u.name] = bulkTaskSelect.value;
        }
    });
    renderGrid();
};

bulkTaskSelect.onchange = () => {
    if (activeTab !== 'collectibles') tabGlobalTasks[activeTab] = bulkTaskSelect.value;
    renderGrid();
};

// TAB SWITCHING
document.getElementById('tabExplorer').onclick = () => switchTab('explorer');
document.getElementById('tabGeologist').onclick = () => switchTab('geologist');
document.getElementById('tabCollectibles').onclick = () => switchTab('collectibles');

// SETTINGS MODAL
let currentSettingsUnit = null;
function openSettings(name) {
    currentSettingsUnit = name;
    const modal = document.getElementById('settingsModal');
    const taskSelect = document.getElementById('taskSelect');
    const tasks = activeTab === 'explorer' ? EXPLORER_TASKS : GEOLOGIST_TASKS;
    
    taskSelect.innerHTML = tasks.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
    taskSelect.value = individualTasks[name] || bulkTaskSelect.value;
    
    modal.style.display = 'flex';
}

document.getElementById('saveTask').onclick = () => {
    if (currentSettingsUnit) {
        individualTasks[currentSettingsUnit] = document.getElementById('taskSelect').value;
        const set = activeTab === 'explorer' ? selectedExplorers : selectedGeologists;
        set.add(currentSettingsUnit);
    }
    document.getElementById('settingsModal').style.display = 'none';
    renderGrid();
};

document.getElementById('cancelTask').onclick = () => {
    document.getElementById('settingsModal').style.display = 'none';
};

// BOT CONTROL
btnStart.onclick = async () => {
    const lagVal = parseFloat(lagBuffer.value);
    const turboVal = chkTurbo.checked;
    let config;

    if (activeTab === 'collectibles') {
        const scope = collectScope.value;
        const sectors = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].filter(s => selectedSectors.has(s));
        if (scope === 'sectors' && sectors.length === 0) {
            alert('Wybierz przynajmniej jeden sektor wyspy (1–9)!');
            return;
        }
        config = {
            type: 'collectibles',
            scope: scope,
            sectors: sectors,
            loops: collectLoops.value,
            tolerance: parseInt(collectTolerance.value, 10),
            lagBuffer: lagVal,
            turboMode: turboVal,
            runMode: runMode
        };
    } else {
        const set = activeTab === 'explorer' ? selectedExplorers : selectedGeologists;
        const list = activeTab === 'explorer' ? allExplorers : allGeologists;
        const activeUnits = list.filter(u => set.has(u.name));
        
        if (activeUnits.length === 0) {
            const typePlural = activeTab === 'explorer' ? 'odkrywcy' : 'geologa';
            alert(`Wybierz przynajmniej jednego ${typePlural}!`);
            return;
        }

        config = {
            type: activeTab,
            selectedUnits: activeUnits.map(u => u.name),
            globalTask: bulkTaskSelect.value,
            individualTasks: activeUnits.map(u => ({name: u.name, task: individualTasks[u.name] || bulkTaskSelect.value})),
            lagBuffer: lagVal,
            turboMode: turboVal,
            runMode: runMode
        };
    }

    btnStart.disabled = true;
    btnStop.disabled = false;
    statusLine.innerText = activeTab === 'collectibles' ? "Zbieranie znajdziek..." : "Bot pracuje...";
    
    await eel.run_bot(config)();
};

btnStop.onclick = () => {
    eel.stop_bot()();
    statusLine.innerText = "Zatrzymywanie...";
};

// SETTINGS SYNC (properly invoked with ()() so Python receives live updates!)
chkTurbo.onchange = async () => {
    persistSetting('turbo_mode', chkTurbo.checked);
    syncLagDisplay();
    await eel.set_turbo_mode(chkTurbo.checked)();
};

async function syncLagSliderToBackend() {
    syncLagDisplay();
    const val = parseFloat(lagBuffer.value);
    persistSetting('lag_buffer_v2', val);
    await eel.update_lag_buffer(val)();
}
lagBuffer.oninput = syncLagSliderToBackend;
lagBuffer.onchange = syncLagSliderToBackend;

// EEL CALLBACKS
eel.expose(on_bot_progress);
function on_bot_progress(count) {
    statusLine.innerText = activeTab === 'collectibles' ? `Zebrano: ${count}` : `Wysłano: ${count}`;
}

eel.expose(on_bot_finished);
function on_bot_finished(msg) {
    btnStart.disabled = false;
    btnStop.disabled = true;
    statusLine.innerText = msg;
}

eel.expose(on_status_update);
function on_status_update(msg) {
    statusLine.innerText = msg;
}

// TOGGLE CALIBRATION PANEL
document.getElementById('toggleCalib').onclick = () => {
    calibContent.classList.toggle('collapsed');
};

// Start
init();
