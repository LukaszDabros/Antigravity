// Główny moduł logiki gry Koło Fortuny - Polskie Zwyczaje Świąteczne i kategorie tematyczne

const CONSONANTS = ['B', 'C', 'Ć', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ł', 'M', 'N', 'Ń', 'P', 'Q', 'R', 'S', 'Ś', 'T', 'V', 'W', 'X', 'Z', 'Ź', 'Ż'];
const VOWELS = ['A', 'Ą', 'E', 'Ę', 'I', 'O', 'Ó', 'U', 'Y'];

const CATEGORY_LABELS = {
  "BOZE_NARODZENIE": "🎄 Boże Narodzenie",
  "SPORT": "⚽ Sport",
  "HISTORIA": "🏛️ Historia",
  "GEOGRAFIA": "🌍 Geografia",
  "JEZYK_POLSKI": "📖 Język polski (przysłowia)",
  "POLIGLOTA": "🗣️ Poliglota (języki obce)",
  "ALL": "🎲 Różne kategorie"
};

// Wymiary planszy telewizyjnej (4 wiersze x 14 kolumn)
const BOARD_ROWS = 4;
const BOARD_COLS = 14;

const MIN_TEAMS = 2;
const MAX_TEAMS = 5;

const DEFAULT_TEAMS = [
  { id: 1, name: "Drużyna 1 (Niebieska)", label: "Drużyna 1 (Niebieska)", color: "#6bb0ff" },
  { id: 2, name: "Drużyna 2 (Złota)", label: "Drużyna 2 (Złota)", color: "#ffd700" },
  { id: 3, name: "Drużyna 3 (Czerwona)", label: "Drużyna 3 (Czerwona)", color: "#ff7675" },
  { id: 4, name: "Drużyna 4 (Zielona)", label: "Drużyna 4 (Zielona)", color: "#34d399" },
  { id: 5, name: "Drużyna 5 (Fioletowa)", label: "Drużyna 5 (Fioletowa)", color: "#c084fc" }
];

class WheelGame {
  constructor() {
    this.selectedCategory = localStorage.getItem('kolo_fortuny_category') || 'BOZE_NARODZENIE';
    this.phrases = getPhrasesByCategory(this.selectedCategory);
    this.currentPhraseIndex = 0;
    this.currentPhraseObj = null;

    // Struktura 5 rund z rosnącą premią
    this.currentRound = 1;
    this.maxRounds = 5;

    // Zapamiętane nazwy drużyn (aby zachować je przy zmianie liczby drużyn)
    this.savedTeamNames = {};
    try {
      const savedNamesRaw = localStorage.getItem('kolo_fortuny_team_names');
      if (savedNamesRaw) {
        const parsedNames = JSON.parse(savedNamesRaw);
        if (parsedNames && typeof parsedNames === 'object') {
          this.savedTeamNames = parsedNames;
        }
      }
    } catch (e) {}

    this.teams = DEFAULT_TEAMS.slice(0, 3).map(preset => ({
      id: preset.id,
      name: this.savedTeamNames[preset.id] || preset.name,
      score: 0,
      wins: 0
    }));

    // Wczytaj zapisane drużyny z localStorage jeśli istnieją (2-5 drużyn)
    try {
      const savedTeams = localStorage.getItem('kolo_fortuny_teams');
      if (savedTeams) {
        const parsed = JSON.parse(savedTeams);
        if (Array.isArray(parsed) && parsed.length >= MIN_TEAMS && parsed.length <= MAX_TEAMS) {
          this.teams = parsed.map((t, idx) => {
            const preset = DEFAULT_TEAMS[idx] || { id: idx + 1, name: `Drużyna ${idx + 1}` };
            return {
              id: preset.id,
              name: (t && t.name) ? t.name : (this.savedTeamNames[preset.id] || preset.name),
              score: Number(t && t.score) || 0,
              wins: Number(t && t.wins) || 0
            };
          });
          this.teams.forEach(t => {
            this.savedTeamNames[t.id] = t.name;
          });
        }
      }
    } catch (e) {}

    this.activeTeamIndex = 0;

    this.guessedLetters = new Set();
    this.revealedLetterCount = 0;
    this.totalLetterCount = 0;
    this.isAnimating = false;
    this.isRoundOver = false;
    this.revealSessionId = 0;

    // Obsługa timera na hasło po odsłonięciu ostatniej litery
    const savedTimerEnabled = localStorage.getItem('kolo_fortuny_timer_enabled');
    this.timerEnabled = savedTimerEnabled !== null ? (savedTimerEnabled === 'true') : true;

    const savedTimerDuration = localStorage.getItem('kolo_fortuny_timer_duration');
    this.timerDuration = savedTimerDuration ? parseInt(savedTimerDuration, 10) : 15;
    this.timerRemaining = this.timerDuration;
    this.timerInterval = null;
    this.isTimerActive = false;

    // Obsługa synchronizacji wieloekranowej (BroadcastChannel)
    this.channel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel('kolo_fortuny_sync');
      this.channel.onmessage = (event) => this.handleSyncMessage(event.data);
    }

    // Tryb wyświetlania (board = tylko ekran uczestników/TV, standard = normalny z ukrytym panelem, host = pulpit gospodarza)
    const urlParams = new URLSearchParams(window.location.search);
    this.mode = urlParams.get('mode') || 'standard';
  }

  init() {
    this.bindDOM();
    this.initKeyboard();

    // Jeśli otwieramy ekran w trybie rzutnika/TV, sprawdź czy jest zapisany stan
    let restoredState = false;
    if (this.mode === 'board') {
      try {
        const savedState = localStorage.getItem('kolo_fortuny_state');
        if (savedState) {
          const parsed = JSON.parse(savedState);
          if (parsed && parsed.phraseObj) {
            this.currentPhraseObj = parsed.phraseObj;
            this.currentRound = parsed.currentRound || 1;
            this.maxRounds = parsed.maxRounds || 5;
            this.activeTeamIndex = parsed.activeTeamIndex || 0;
            this.isRoundOver = !!parsed.isRoundOver;
            if (Array.isArray(parsed.teams) && parsed.teams.length >= MIN_TEAMS && parsed.teams.length <= MAX_TEAMS) {
              this.teams = parsed.teams;
            }
            if (this.activeTeamIndex >= this.teams.length) {
              this.activeTeamIndex = 0;
            }
            if (Array.isArray(parsed.guessedLetters)) this.guessedLetters = new Set(parsed.guessedLetters);
            if (typeof parsed.timerEnabled === 'boolean') this.timerEnabled = parsed.timerEnabled;
            if (parsed.timerDuration) this.timerDuration = parsed.timerDuration;

            const cleanLetters = this.currentPhraseObj.phrase.replace(/[^A-ZĄĆĘŁŃÓŚŹŻ]/g, '');
            this.totalLetterCount = cleanLetters.length;
            this.revealedLetterCount = 0;
            this.categoryEl.textContent = this.currentPhraseObj.category;
            this.renderBoard();
            this.syncKeyboardUI();
            this.updateRoundInfoUI();
            restoredState = true;
          }
        }
      } catch (e) {}
    }

    this.renderTeamsPodium();
    this.renderHostTeamInputs();
    this.updateTeamCountButtonsUI();

    if (!restoredState) {
      this.loadNewPhrase(null, this.mode !== 'board');
    }

    this.updateTeamsUI();
    this.updateRoundInfoUI();
    this.updateTimerControlsUI();
    this.setCategory(this.selectedCategory, false, this.mode !== 'board');
    this.applyModeRestrictions();

    // Jeśli jesteśmy w nowo otwartym oknie TV, poproś okno prowadzącego o bieżący stan
    if (this.mode === 'board' && this.channel) {
      this.channel.postMessage({ type: 'REQUEST_CURRENT_STATE' });
    }

    // Dźwięk przy pierwszym kliknięciu użytkownika (wymóg przeglądarek)
    document.addEventListener('click', () => audioFX.init(), { once: true });
  }

  getRoundBonus() {
    return this.currentRound * 1000;
  }

  updateRoundInfoUI() {
    const bonus = this.getRoundBonus();
    const roundDisplay = document.getElementById('currentRoundDisplay');
    const bonusDisplay = document.getElementById('currentBonusDisplay');
    const hostBonusPreview = document.getElementById('hostBonusPreview');

    if (roundDisplay) {
      roundDisplay.textContent = `${this.currentRound} / ${this.maxRounds}`;
    }
    if (bonusDisplay) {
      bonusDisplay.textContent = `+${bonus.toLocaleString('pl-PL')} pkt`;
    }
    if (hostBonusPreview) {
      hostBonusPreview.textContent = `+${bonus.toLocaleString('pl-PL')} pkt`;
    }
  }

  bindDOM() {
    this.categoryEl = document.getElementById('categoryName');
    this.boardGridEl = document.getElementById('letterBoardGrid');
    this.teamsPodiumEl = document.getElementById('teamsPodium');
    this.hostTeamNamesContainer = document.getElementById('hostTeamNamesContainer');
    this.hostTeamCountSelector = document.getElementById('hostTeamCountSelector');
    this.consonantsContainer = document.getElementById('consonantsRow');
    this.vowelsContainer = document.getElementById('vowelsRow');
    this.toastEl = document.getElementById('toastBanner');

    // Modale i panele
    this.solveModal = document.getElementById('solveModal');
    this.solveInput = document.getElementById('solveInput');
    this.resetModal = document.getElementById('resetConfirmModal');
    this.gameOverModal = document.getElementById('gameOverModal');
    this.hostDrawer = document.getElementById('hostDrawer');
    this.hostSecretToggleEl = document.getElementById('hostSecretToggle');
    this.hostSecretStatusEl = document.getElementById('hostSecretStatus');
    this.hostSecretPhraseEl = document.getElementById('hostSecretPhrase');
    this.hostHintEl = document.getElementById('hostHint');

    // Kliknięcie na tajne hasło lub podpowiedź w panelu administratora przełącza rozmycie (blur)
    this.isHostSecretBlurred = true;
    const handleSecretToggle = () => this.setHostSecretBlurred(!this.isHostSecretBlurred);
    [this.hostSecretToggleEl, this.hostHintEl].forEach(el => {
      if (!el) return;
      el.addEventListener('click', handleSecretToggle);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleSecretToggle();
        }
      });
    });

    // Przyciski główne
    document.getElementById('btnSolveModalOpen').addEventListener('click', () => this.openSolveModal());
    document.getElementById('btnCancelSolve').addEventListener('click', () => this.closeSolveModal());
    document.getElementById('btnConfirmSolve').addEventListener('click', () => this.handleSolveSubmit());
    document.getElementById('btnPassTurn').addEventListener('click', () => this.passTurn(true));

    // Reset gry
    const btnTopReset = document.getElementById('btnTopResetGame');
    if (btnTopReset) btnTopReset.addEventListener('click', () => this.openResetModal());
    const btnHostReset = document.getElementById('btnHostResetGame');
    if (btnHostReset) btnHostReset.addEventListener('click', () => this.openResetModal());
    document.getElementById('btnCancelReset').addEventListener('click', () => this.closeResetModal());
    document.getElementById('btnConfirmReset').addEventListener('click', () => this.confirmResetGame());
    document.getElementById('btnPlayAgain').addEventListener('click', () => this.confirmResetGame());

    // Panel prowadzącego
    document.getElementById('btnToggleHost').addEventListener('click', () => this.toggleHostDrawer());
    document.getElementById('btnCloseHost').addEventListener('click', () => this.toggleHostDrawer(false));
    document.getElementById('btnHostNextRound').addEventListener('click', () => this.nextRound());
    document.getElementById('btnHostAcceptSolve').addEventListener('click', () => this.hostAcceptSolve());
    const btnHostReject = document.getElementById('btnHostRejectSolve');
    if (btnHostReject) {
      btnHostReject.addEventListener('click', () => this.hostRejectSolve());
    }
    document.getElementById('btnHostOpenProjector').addEventListener('click', () => this.openProjectorWindow());
    document.getElementById('btnApplyCustomPhrase').addEventListener('click', () => this.applyCustomPhrase());

    // Kontrolki timera w panelu administratora i widget na ekranie
    this.timerWidget = document.getElementById('gameTimerWidget');
    this.timerSecondsDisplay = document.getElementById('timerSecondsDisplay');
    this.timerProgressBar = document.getElementById('timerProgressBar');
    this.timerStatusLabel = document.getElementById('timerStatusLabel');

    // Szybki przełącznik timera na górnym pasku
    const btnQuickTimer = document.getElementById('btnToggleTimerQuick');
    if (btnQuickTimer) {
      btnQuickTimer.addEventListener('click', () => {
        this.timerEnabled = !this.timerEnabled;
        try {
          localStorage.setItem('kolo_fortuny_timer_enabled', this.timerEnabled);
        } catch (e) {}
        if (!this.timerEnabled && this.isTimerActive) {
          this.stopCountdownTimer(true);
        }
        this.updateTimerControlsUI();
        this.broadcastState();
        this.showToast(this.timerEnabled ? `⏱️ Włączono odliczanie (${this.timerDuration}s po odsłonięciu ostatniej litery)` : '⏱️ Wyłączono odliczanie czasu', 'info', 2500);
      });
    }

    const timerCheckbox = document.getElementById('timerEnabledCheckbox');
    if (timerCheckbox) {
      timerCheckbox.checked = this.timerEnabled;
      timerCheckbox.addEventListener('change', (e) => {
        this.timerEnabled = e.target.checked;
        try {
          localStorage.setItem('kolo_fortuny_timer_enabled', this.timerEnabled);
        } catch (e) {}
        if (!this.timerEnabled && this.isTimerActive) {
          this.stopCountdownTimer(true);
        }
        this.updateTimerControlsUI();
        this.broadcastState();
      });
    }

    const timerInput = document.getElementById('timerDurationInput');
    if (timerInput) {
      timerInput.value = this.timerDuration;
      timerInput.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        if (!isNaN(val) && val > 0) {
          this.timerDuration = val;
          try {
            localStorage.setItem('kolo_fortuny_timer_duration', this.timerDuration);
          } catch (e) {}
          this.updateTimerControlsUI();
          this.broadcastState();
        }
      });
    }

    const btnStartTimer = document.getElementById('btnHostStartTimer');
    if (btnStartTimer) {
      btnStartTimer.addEventListener('click', () => {
        this.startCountdownTimer(this.timerDuration, false);
      });
    }

    const btnStopTimer = document.getElementById('btnHostStopTimer');
    if (btnStopTimer) {
      btnStopTimer.addEventListener('click', () => {
        this.stopCountdownTimer(true);
      });
    }

    // Wybór kategorii w panelu administratora
    const hostCatSelect = document.getElementById('hostCategorySelect');
    if (hostCatSelect) {
      hostCatSelect.value = this.selectedCategory;
      hostCatSelect.addEventListener('change', (e) => {
        this.setCategory(e.target.value, false);
      });
    }

    const btnApplyCategory = document.getElementById('btnHostApplyCategory');
    if (btnApplyCategory) {
      btnApplyCategory.addEventListener('click', () => {
        const val = hostCatSelect ? hostCatSelect.value : 'BOZE_NARODZENIE';
        this.setCategory(val, true);
      });
    }

    // Wybór liczby drużyn w panelu administratora (2, 3, 4, 5)
    if (this.hostTeamCountSelector) {
      this.hostTeamCountSelector.querySelectorAll('.btn-team-count').forEach(btn => {
        btn.addEventListener('click', () => {
          const count = parseInt(btn.dataset.count, 10);
          if (!isNaN(count)) {
            this.setTeamCount(count);
          }
        });
      });
    }

    // Wyciszenie dźwięku
    const btnMute = document.getElementById('btnToggleMute');
    if (btnMute) {
      btnMute.addEventListener('click', () => {
        const isMuted = audioFX.toggleMute();
        btnMute.innerHTML = isMuted ? '🔇 Wyciszony' : '🔊 Dźwięk';
      });
    }

    // Enter w modalu zgadywania
    this.solveInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.handleSolveSubmit();
      if (e.key === 'Escape') this.closeSolveModal();
    });

    // Obsługa klawiatury fizycznej (A-Z oraz polskie znaki)
    document.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (this.solveModal.classList.contains('active')) return;
      if (this.resetModal.classList.contains('active')) return;
      if (this.gameOverModal.classList.contains('active')) return;

      const key = e.key.toUpperCase();
      const allLetters = [...CONSONANTS, ...VOWELS];
      if (allLetters.includes(key)) {
        e.preventDefault();
        this.handleLetterSelect(key);
      }
    });
  }

  // Zmiana i ustawienie kategorii tematycznej
  setCategory(catKey, reloadNow = false, shouldBroadcast = true) {
    this.selectedCategory = catKey || 'BOZE_NARODZENIE';
    try {
      localStorage.setItem('kolo_fortuny_category', this.selectedCategory);
    } catch (e) {}

    this.phrases = getPhrasesByCategory(this.selectedCategory);

    // Aktualizacja odznaki tematycznej w nagłówku
    const badge = document.getElementById('currentThemeBadge');
    if (badge) {
      badge.textContent = CATEGORY_LABELS[this.selectedCategory] || this.selectedCategory;
    }

    const hostCatSelect = document.getElementById('hostCategorySelect');
    if (hostCatSelect && hostCatSelect.value !== this.selectedCategory) {
      hostCatSelect.value = this.selectedCategory;
    }

    // Dopasuj tło studia
    this.applyThemeForCategory(this.selectedCategory);

    if (reloadNow) {
      audioFX.playClick();
      this.loadNewPhrase(null);
      this.showToast(`Kategoria zmieniona na: ${CATEGORY_LABELS[this.selectedCategory]}!`, 'success');
    }

    if (shouldBroadcast) {
      this.broadcastState();
    }
  }

  // Zmiana klasy motywu tła na elemencie body w zależności od kategorii
  applyThemeForCategory(catKey) {
    const themeClasses = ['theme-BOZE_NARODZENIE', 'theme-SPORT', 'theme-HISTORIA', 'theme-GEOGRAFIA', 'theme-JEZYK_POLSKI', 'theme-POLIGLOTA', 'theme-ALL'];
    document.body.classList.remove(...themeClasses);

    let targetCat = catKey;
    if (targetCat === 'ALL' && this.currentPhraseObj) {
      const rawCat = (this.currentPhraseObj.category || '').toUpperCase();
      if (rawCat.includes('BOŻE') || rawCat.includes('BOZE')) targetCat = 'BOZE_NARODZENIE';
      else if (rawCat.includes('SPORT')) targetCat = 'SPORT';
      else if (rawCat.includes('HISTORIA')) targetCat = 'HISTORIA';
      else if (rawCat.includes('GEOGRAFIA')) targetCat = 'GEOGRAFIA';
      else if (rawCat.includes('JĘZYK') || rawCat.includes('JEZYK')) targetCat = 'JEZYK_POLSKI';
      else if (rawCat.includes('POLIGLOTA')) targetCat = 'POLIGLOTA';
    }

    const validTheme = targetCat || 'BOZE_NARODZENIE';
    document.body.classList.add(`theme-${validTheme}`);
  }

  applyModeRestrictions() {
    if (this.mode === 'board') {
      // Tryb czystego ekranu dla uczestników (np. na rzutnik lub TV)
      document.body.classList.add('projector-mode');
      const hostBtn = document.getElementById('btnToggleHost');
      if (hostBtn) hostBtn.style.display = 'none';
      const topReset = document.getElementById('btnTopResetGame');
      if (topReset) topReset.style.display = 'none';
      const headerControls = document.querySelector('.header-controls');
      if (headerControls) headerControls.style.display = 'none';
    }
  }

  // --- ZARZĄDZANIE TIMEREM ODLICZAJĄCYM CZAS NA HASŁO ---
  updateTimerControlsUI() {
    const timerCheckbox = document.getElementById('timerEnabledCheckbox');
    if (timerCheckbox && timerCheckbox.checked !== this.timerEnabled) {
      timerCheckbox.checked = this.timerEnabled;
    }

    const timerInput = document.getElementById('timerDurationInput');
    if (timerInput && parseInt(timerInput.value, 10) !== this.timerDuration) {
      timerInput.value = this.timerDuration;
    }

    const btnQuick = document.getElementById('btnToggleTimerQuick');
    if (btnQuick) {
      btnQuick.innerHTML = this.timerEnabled ? `⏱️ Timer: ${this.timerDuration}s (Wł.)` : '⏱️ Timer: Wył.';
      btnQuick.style.borderColor = this.timerEnabled ? 'var(--neon-blue)' : '';
      btnQuick.style.color = this.timerEnabled ? '#fff' : '#94a3b8';
    }

    if (this.timerWidget) {
      if (this.timerEnabled && !this.isRoundOver) {
        this.timerWidget.classList.add('visible');
        if (!this.isTimerActive) {
          this.timerWidget.classList.remove('active', 'urgent');
          this.timerWidget.classList.add('standby');
          this.updateTimerUI(this.timerDuration, this.timerDuration);
          if (this.timerStatusLabel) this.timerStatusLabel.textContent = '⏱️ Po odsłonięciu liter';
        }
      } else {
        this.timerWidget.classList.remove('visible', 'active', 'urgent', 'standby');
      }
    }
  }

  startCountdownTimer(seconds, isFullPhraseSolve = false) {
    if (this.isRoundOver) return;
    this.stopCountdownTimer(false);

    const dur = parseInt(seconds, 10) || this.timerDuration || 15;
    this.timerDuration = dur;
    this.timerRemaining = dur;
    this.isTimerActive = true;

    this.updateTimerUI(this.timerRemaining, this.timerDuration);

    if (this.timerWidget) {
      this.timerWidget.classList.remove('urgent', 'standby');
      this.timerWidget.classList.add('visible', 'active');
      if (this.timerStatusLabel) {
        this.timerStatusLabel.textContent = isFullPhraseSolve ? '🔥 Odgadnij hasło' : '🔥 Czas na odgadnięcie';
      }
    }

    if (isFullPhraseSolve) {
      this.showToast(`🔔 Wszystkie litery odkryte! Masz ${this.timerRemaining}s na odgadnięcie całego hasła!`, 'info', 4500);
    } else {
      this.showToast(`⏱️ Czas na odgadnięcie hasła: ${this.timerRemaining}s`, 'info', 2500);
    }

    audioFX.playTick(false);
    this.broadcastTimerEvent('TIMER_START', { remaining: this.timerRemaining, duration: this.timerDuration, isFullPhraseSolve });

    this.timerInterval = setInterval(() => {
      this.timerRemaining--;

      if (this.timerRemaining <= 0) {
        this.handleTimerExpired();
      } else {
        this.updateTimerUI(this.timerRemaining, this.timerDuration);
        const isUrgent = this.timerRemaining <= 5;
        if (isUrgent && this.timerWidget) {
          this.timerWidget.classList.add('urgent');
          if (this.timerStatusLabel) this.timerStatusLabel.textContent = '⚠️ Kończy się czas';
        }
        audioFX.playTick(isUrgent);
        this.broadcastTimerEvent('TIMER_TICK', { remaining: this.timerRemaining, duration: this.timerDuration });
      }
    }, 1000);
  }

  updateTimerUI(remaining, total) {
    if (this.timerSecondsDisplay) {
      this.timerSecondsDisplay.textContent = remaining;
    }
    if (this.timerProgressBar) {
      const pct = Math.max(0, Math.min(100, (remaining / total) * 100));
      this.timerProgressBar.style.width = `${pct}%`;
    }
  }

  stopCountdownTimer(manual = false) {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    this.isTimerActive = false;

    if (this.timerWidget) {
      this.timerWidget.classList.remove('active', 'urgent');
      if (this.timerEnabled && !this.isRoundOver) {
        this.timerWidget.classList.add('visible', 'standby');
        this.updateTimerUI(this.timerDuration, this.timerDuration);
        if (this.timerStatusLabel) this.timerStatusLabel.textContent = '⏱️ Po odsłonięciu liter';
      } else {
        this.timerWidget.classList.remove('visible', 'standby');
      }
    }

    if (manual) {
      this.showToast('Zatrzymano odliczanie czasu.', 'info', 2000);
    }

    this.broadcastTimerEvent('TIMER_STOP', {});
  }

  handleTimerExpired() {
    this.stopCountdownTimer(false);
    audioFX.playTimeUp();
    this.closeSolveModal();

    if (this.timerWidget && this.timerStatusLabel) {
      this.timerStatusLabel.textContent = '❌ Czas minął';
    }

    this.showToast(`⏰ Czas minął! Drużyna ${this.teams[this.activeTeamIndex].name} nie podała hasła w wyznaczonym czasie!`, 'error', 4500);
    this.passTurn(false);
    this.broadcastTimerEvent('TIMER_EXPIRED', {});
  }

  broadcastTimerEvent(type, payload) {
    if (!this.channel) return;
    this.channel.postMessage({ type, ...payload });
  }

  // Reset gry
  openResetModal() {
    audioFX.playClick();
    this.resetModal.classList.add('active');
  }

  closeResetModal() {
    this.resetModal.classList.remove('active');
  }

  confirmResetGame() {
    audioFX.playClick();
    this.stopCountdownTimer(false);
    this.currentRound = 1;
    this.teams.forEach(t => {
      t.score = 0;
      t.wins = 0;
    });
    this.activeTeamIndex = 0;

    this.closeResetModal();
    this.gameOverModal.classList.remove('active');

    this.loadNewPhrase(null);
    this.updateTeamsUI();
    this.updateRoundInfoUI();

    this.showToast('Gra została pomyślnie zresetowana! Runda 1 / 5.', 'info', 4000);
    this.broadcastState();
  }

  // Budowa wirtualnej klawiatury podzielonej na spółgłoski i samogłoski
  initKeyboard() {
    this.consonantsContainer.innerHTML = '';
    this.vowelsContainer.innerHTML = '';

    CONSONANTS.forEach(letter => {
      const btn = this.createLetterButton(letter, 'consonant');
      this.consonantsContainer.appendChild(btn);
    });

    VOWELS.forEach(letter => {
      const btn = this.createLetterButton(letter, 'vowel');
      this.vowelsContainer.appendChild(btn);
    });
  }

  createLetterButton(letter, type) {
    const btn = document.createElement('button');
    btn.className = `letter-btn letter-btn-${type}`;
    btn.textContent = letter;
    btn.dataset.letter = letter;
    btn.id = `btnLetter_${letter}`;
    btn.addEventListener('click', () => this.handleLetterSelect(letter));
    return btn;
  }

  // Synchronizuje wizualny stan wszystkich przycisków liter (trafione / wykreślone / czyste)
  syncKeyboardUI() {
    const normalizedPhrase = this.currentPhraseObj ? this.currentPhraseObj.phrase.toUpperCase() : '';
    document.querySelectorAll('.letter-btn').forEach(btn => {
      const letter = btn.dataset.letter || btn.textContent.trim();
      btn.classList.remove('status-hit', 'status-missed');
      if (this.guessedLetters.has(letter)) {
        if (normalizedPhrase.includes(letter)) {
          btn.classList.add('status-hit');
        } else {
          btn.classList.add('status-missed');
        }
      }
    });
  }

  // Rozmieszczenie słów w wierszach tablicy (centrowanie jak w teleturnieju)
  layoutPhraseOnBoard(phrase) {
    const words = phrase.toUpperCase().trim().split(/\s+/);
    const rows = Array.from({ length: BOARD_ROWS }, () => []);

    let currentRow = 0;
    if (words.length <= 2) {
      currentRow = 1;
    }

    let lineWords = [];
    let lineLength = 0;
    const rowCapacity = BOARD_COLS;

    words.forEach((word) => {
      const neededSpace = lineWords.length === 0 ? word.length : lineLength + 1 + word.length;
      if (neededSpace <= rowCapacity && currentRow < BOARD_ROWS) {
        lineWords.push(word);
        lineLength = neededSpace;
      } else {
        if (currentRow < BOARD_ROWS) {
          rows[currentRow] = lineWords;
          currentRow++;
          lineWords = [word];
          lineLength = word.length;
        }
      }
    });

    if (currentRow < BOARD_ROWS && lineWords.length > 0) {
      rows[currentRow] = lineWords;
    }

    const grid = [];
    for (let r = 0; r < BOARD_ROWS; r++) {
      const lineStr = (rows[r] || []).join(' ');
      const totalChars = lineStr.length;
      const startCol = Math.max(0, Math.floor((BOARD_COLS - totalChars) / 2));

      const rowGrid = Array(BOARD_COLS).fill(null);
      for (let i = 0; i < totalChars; i++) {
        if (startCol + i < BOARD_COLS) {
          const char = lineStr[i];
          rowGrid[startCol + i] = char === ' ' ? ' ' : char;
        }
      }
      grid.push(rowGrid);
    }

    return grid;
  }

  // Wczytanie nowego hasła i wygenerowanie planszy
  loadNewPhrase(indexOrRandom = null, shouldBroadcast = true) {
    this.stopCountdownTimer(false);

    if (typeof indexOrRandom === 'number') {
      this.currentPhraseIndex = indexOrRandom % this.phrases.length;
    } else {
      let nextIdx;
      if (this.phrases.length > 1) {
        let attempts = 0;
        do {
          nextIdx = Math.floor(Math.random() * this.phrases.length);
          attempts++;
        } while (nextIdx === this.currentPhraseIndex && attempts < 15);
      } else {
        nextIdx = 0;
      }
      this.currentPhraseIndex = nextIdx;
    }

    this.currentPhraseObj = this.phrases[this.currentPhraseIndex];
    this.guessedLetters.clear();
    this.isAnimating = false;
    this.isRoundOver = false;

    // Zlicz litery w haśle
    const cleanLetters = this.currentPhraseObj.phrase.replace(/[^A-ZĄĆĘŁŃÓŚŹŻ]/g, '');
    this.totalLetterCount = cleanLetters.length;
    this.revealedLetterCount = 0;

    // Kategoria
    this.categoryEl.textContent = this.currentPhraseObj.category;

    // Dopasuj tło studia do aktualnej tematyki
    this.applyThemeForCategory(this.selectedCategory);

    // Panel prowadzącego (jawne hasło i podpowiedź - domyślnie rozmyte dla bezpieczeństwa!)
    if (this.hostSecretPhraseEl) {
      this.hostSecretPhraseEl.textContent = this.currentPhraseObj.phrase;
    }
    if (this.hostHintEl) {
      this.hostHintEl.textContent = this.currentPhraseObj.hint || 'Brak dodatkowej podpowiedzi';
    }
    this.setHostSecretBlurred(true);

    // Render tablicy i reset stanu klawiszy
    this.renderBoard();
    this.syncKeyboardUI();

    this.updateRoundInfoUI();
    this.updateTimerControlsUI();
    this.showToast(`Runda ${this.currentRound} / ${this.maxRounds} rozpoczęta! Kategoria: ${this.currentPhraseObj.category}`, 'info');

    if (shouldBroadcast && this.mode !== 'board') {
      this.broadcastState();
    }
  }

  renderBoard() {
    this.revealSessionId++;
    this.boardGridEl.innerHTML = '';
    const gridData = this.layoutPhraseOnBoard(this.currentPhraseObj.phrase);

    gridData.forEach((row, rIdx) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'board-row';
      rowEl.id = `boardRow_${rIdx}`;

      row.forEach((char, cIdx) => {
        const tile = document.createElement('div');
        tile.className = 'board-tile';
        tile.id = `tile_${rIdx}_${cIdx}`;

        const inner = document.createElement('div');
        inner.className = 'tile-inner';

        if (char === null) {
          tile.classList.add('empty');
        } else if (char === ' ') {
          tile.classList.add('space');
        } else {
          // Litera do odgadnięcia
          tile.dataset.char = char;
          if (this.guessedLetters.has(char) || this.isRoundOver) {
            tile.classList.add('revealed');
            inner.innerHTML = `<span class="tile-letter">${char}</span>`;
          } else {
            tile.classList.add('hidden-letter');
          }
        }

        tile.appendChild(inner);
        rowEl.appendChild(tile);
      });

      this.boardGridEl.appendChild(rowEl);
    });
  }

  // Obsługa wytypowania litery
  async handleLetterSelect(letter) {
    if (this.isAnimating || this.isRoundOver) return;

    // Zatrzymujemy timer odliczania na czas animacji odsłaniania liter
    this.stopCountdownTimer(false);
    audioFX.init();

    // 1. Sprawdź czy litera była już wytypowana
    if (this.guessedLetters.has(letter)) {
      audioFX.playAlreadyPicked();
      this.showToast(`Litera "${letter}" została już wcześniej wybrana! Tracisz kolejkę.`, 'error');
      this.passTurn(false);
      this.broadcastState();
      return;
    }

    this.guessedLetters.add(letter);
    const btn = document.getElementById(`btnLetter_${letter}`);

    // Sprawdź czy litera jest w haśle
    const normalizedPhrase = this.currentPhraseObj.phrase.toUpperCase();
    const isPresent = normalizedPhrase.includes(letter);

    if (!isPresent) {
      // 2. Pudło - brak litery w haśle
      if (btn) {
        btn.classList.add('status-missed');
      }
      audioFX.playWrong();
      this.showToast(`Niestety, w haśle nie ma litery "${letter}"! Następna drużyna.`, 'error');
      this.passTurn(false);
      this.broadcastState();
      return;
    }

    // 3. Trafienie! Litera występuje w haśle
    if (btn) {
      btn.classList.add('status-hit');
    }

    this.isAnimating = true;

    // Znajdź wszystkie kafelki z tą literą
    const matchingTiles = Array.from(document.querySelectorAll(`.board-tile[data-char="${letter}"]`));
    const occurrences = matchingTiles.length;

    // KROK A: Podświetlenie kafelków (efekt jak w teleturnieju z hostessą)
    audioFX.playHighlight();
    matchingTiles.forEach(tile => {
      tile.classList.remove('hidden-letter');
      tile.classList.add('highlighted');
    });

    this.showToast(`Trafienie! Litera "${letter}" występuje ${occurrences} raz(y)!`, 'success');

    // KROK B: Sekwencyjne obracanie kafelków z dźwiękiem gongu/dingu
    await this.wait(650);
    if (this.isRoundOver) {
      this.isAnimating = false;
      return;
    }

    for (let i = 0; i < matchingTiles.length; i++) {
      if (this.isRoundOver) {
        this.isAnimating = false;
        return;
      }
      const tile = matchingTiles[i];
      tile.classList.remove('highlighted');
      tile.classList.add('revealed');
      tile.querySelector('.tile-inner').innerHTML = `<span class="tile-letter">${letter}</span>`;
      audioFX.playReveal(i);
      this.revealedLetterCount++;
      await this.wait(350);
    }

    if (this.isRoundOver) {
      this.isAnimating = false;
      return;
    }

    // Przyznanie punktów aktywnej drużynie (200 pkt za każdą odsłoniętą literę)
    const pointsGained = occurrences * 200;
    this.teams[this.activeTeamIndex].score += pointsGained;
    this.updateTeamsUI();

    this.isAnimating = false;
    this.broadcastState();

    // Sprawdź czy całe hasło zostało już odsłonięte literami
    const remainingHiddenTiles = document.querySelectorAll('.board-tile.hidden-letter');
    const isPhraseFullyRevealed = (remainingHiddenTiles.length === 0);

    if (isPhraseFullyRevealed || this.revealedLetterCount >= this.totalLetterCount) {
      // Całe hasło zostało odsłonięte -> zatrzymujemy odliczanie i kończymy rundę zwycięstwem
      this.isRoundOver = true;
      this.stopCountdownTimer(false);
      const bonus = this.getRoundBonus();
      this.teams[this.activeTeamIndex].score += bonus;
      this.updateTeamsUI();
      this.finishRoundWithVictory(`Brawo! Całe hasło odsłonięte przez: ${this.teams[this.activeTeamIndex].name}! (+${bonus.toLocaleString('pl-PL')} pkt premii)`);
    } else {
      // W haśle są jeszcze zakryte litery - po odsłonięciu płytki włącza się timer na odgadnięcie hasła
      if (this.timerEnabled && this.timerDuration > 0) {
        this.startCountdownTimer(this.timerDuration, false);
        this.showToast(`Trafienie! Litera "${letter}" x${occurrences} (+${pointsGained} pkt). Czas na odgadnięcie hasła: ${this.timerDuration}s!`, 'success', 3500);
      } else {
        this.showToast(`${this.teams[this.activeTeamIndex].name} zdobywa +${pointsGained} pkt i zachowuje ruch!`, 'success');
      }
    }
  }

  // Zmiana kolejki na kolejną drużynę
  passTurn(manual = false) {
    if (this.isAnimating || this.isRoundOver) return;

    if (this.isTimerActive) {
      this.stopCountdownTimer(false);
    }

    if (manual) {
      audioFX.playClick();
      this.showToast(`${this.teams[this.activeTeamIndex].name} oddaje kolejkę.`, 'info');
    }

    this.activeTeamIndex = (this.activeTeamIndex + 1) % this.teams.length;
    this.updateTeamsUI();
    this.broadcastState();
  }

  // Zmiana liczby drużyn (2-5)
  setTeamCount(newCount) {
    const count = Math.max(MIN_TEAMS, Math.min(MAX_TEAMS, parseInt(newCount, 10) || 3));
    if (count === this.teams.length) return;

    // Zachowaj aktualne nazwy drużyn
    this.teams.forEach(t => {
      this.savedTeamNames[t.id] = t.name;
    });

    const nextTeams = [];
    for (let i = 0; i < count; i++) {
      if (this.teams[i]) {
        nextTeams.push(this.teams[i]);
      } else {
        const preset = DEFAULT_TEAMS[i] || { id: i + 1, name: `Drużyna ${i + 1}` };
        nextTeams.push({
          id: preset.id,
          name: this.savedTeamNames[preset.id] || preset.name,
          score: 0,
          wins: 0
        });
      }
    }

    this.teams = nextTeams;
    if (this.activeTeamIndex >= this.teams.length) {
      this.activeTeamIndex = 0;
    }

    this.renderTeamsPodium();
    this.renderHostTeamInputs();
    this.updateTeamCountButtonsUI();
    this.updateTeamsUI();
    audioFX.playClick();
    this.showToast(`Ustawiono liczbę drużyn: ${count}`, 'info', 2500);
    this.broadcastState();
  }

  updateTeamCountButtonsUI() {
    if (!this.hostTeamCountSelector) return;
    this.hostTeamCountSelector.querySelectorAll('.btn-team-count').forEach(btn => {
      const btnCount = parseInt(btn.dataset.count, 10);
      btn.classList.toggle('active', btnCount === this.teams.length);
    });
  }

  renderTeamsPodium() {
    if (!this.teamsPodiumEl) return;
    this.teamsPodiumEl.innerHTML = '';
    this.teamsPodiumEl.style.setProperty('--team-count', this.teams.length);
    this.teamsPodiumEl.className = `teams-podium teams-count-${this.teams.length}`;

    this.teams.forEach((team, idx) => {
      const card = document.createElement('div');
      card.id = `teamCard${team.id}`;
      card.className = `team-card team-${team.id}`;
      if (idx === this.activeTeamIndex) {
        card.classList.add('active-turn');
      }

      const indicator = document.createElement('span');
      indicator.className = 'active-turn-indicator';
      indicator.textContent = 'RUCH DRUŻYNY';

      const input = document.createElement('input');
      input.type = 'text';
      input.id = `teamNameInput${team.id}`;
      input.className = 'team-name-input';
      input.value = team.name;
      input.title = 'Kliknij, aby zmienić nazwę drużyny';
      input.addEventListener('input', (e) => {
        const newName = e.target.value.trim() || `Drużyna ${team.id}`;
        this.teams[idx].name = newName;
        this.savedTeamNames[team.id] = newName;
        const hostInput = document.getElementById(`hostTeamNameInput${team.id}`);
        if (hostInput && hostInput !== document.activeElement) {
          hostInput.value = newName;
        }
        this.broadcastState();
      });

      const scoreDisplay = document.createElement('div');
      scoreDisplay.className = 'team-score-display';

      const scoreNum = document.createElement('span');
      scoreNum.id = `teamScore${team.id}`;
      scoreNum.className = 'team-score-num';
      scoreNum.textContent = team.score;

      const scoreUnit = document.createElement('span');
      scoreUnit.className = 'team-score-unit';
      scoreUnit.textContent = 'pkt';

      scoreDisplay.appendChild(scoreNum);
      scoreDisplay.appendChild(scoreUnit);

      card.appendChild(indicator);
      card.appendChild(input);
      card.appendChild(scoreDisplay);
      this.teamsPodiumEl.appendChild(card);
    });
  }

  renderHostTeamInputs() {
    if (!this.hostTeamNamesContainer) return;
    this.hostTeamNamesContainer.innerHTML = '';

    this.teams.forEach((team, idx) => {
      const preset = DEFAULT_TEAMS[idx] || { label: `Drużyna ${team.id}`, color: '#cbd5e1' };
      const wrapper = document.createElement('div');

      const label = document.createElement('label');
      label.style.cssText = `font-size: 0.75rem; color: ${preset.color}; font-weight: 700; display: block; margin-bottom: 2px;`;
      label.textContent = `${preset.label}:`;

      const input = document.createElement('input');
      input.type = 'text';
      input.id = `hostTeamNameInput${team.id}`;
      input.className = 'custom-phrase-input';
      input.placeholder = `Nazwa drużyny ${team.id}...`;
      input.value = team.name;
      input.addEventListener('input', (e) => {
        const newName = e.target.value.trim() || `Drużyna ${team.id}`;
        this.teams[idx].name = newName;
        this.savedTeamNames[team.id] = newName;
        const mainInput = document.getElementById(`teamNameInput${team.id}`);
        if (mainInput && mainInput !== document.activeElement) {
          mainInput.value = newName;
        }
        this.broadcastState();
      });

      wrapper.appendChild(label);
      wrapper.appendChild(input);
      this.hostTeamNamesContainer.appendChild(wrapper);
    });
  }

  updateTeamsUI() {
    this.teams.forEach((team, idx) => {
      const card = document.getElementById(`teamCard${team.id}`);
      const scoreNum = document.getElementById(`teamScore${team.id}`);
      const nameInput = document.getElementById(`teamNameInput${team.id}`);
      const hostNameInput = document.getElementById(`hostTeamNameInput${team.id}`);

      if (scoreNum) scoreNum.textContent = team.score;
      if (nameInput && nameInput !== document.activeElement && nameInput.value !== team.name) {
        nameInput.value = team.name;
      }
      if (hostNameInput && hostNameInput !== document.activeElement && hostNameInput.value !== team.name) {
        hostNameInput.value = team.name;
      }

      if (card) {
        if (idx === this.activeTeamIndex) {
          card.classList.add('active-turn');
        } else {
          card.classList.remove('active-turn');
        }
      }
    });
  }

  // Modal zgadywania całego hasła
  openSolveModal() {
    if (this.isAnimating || this.isRoundOver) return;
    audioFX.playClick();
    this.solveInput.value = '';
    this.solveModal.classList.add('active');
    setTimeout(() => this.solveInput.focus(), 100);
  }

  closeSolveModal() {
    this.solveModal.classList.remove('active');
  }

  handleSolveSubmit() {
    const guess = this.solveInput.value.trim().toUpperCase();
    this.closeSolveModal();

    if (!guess) return;

    const target = this.currentPhraseObj.phrase.toUpperCase().replace(/\s+/g, ' ');
    const normalizedGuess = guess.replace(/\s+/g, ' ');

    if (normalizedGuess === target) {
      // Prawidłowe odgadnięcie! Natychmiast zatrzymujemy czas i odsłaniamy hasło
      this.isRoundOver = true;
      this.isAnimating = false;
      this.stopCountdownTimer(false);
      const bonus = this.getRoundBonus();
      this.teams[this.activeTeamIndex].score += bonus;
      this.updateTeamsUI();
      this.revealAllTilesOnWin();
      this.finishRoundWithVictory(`${this.teams[this.activeTeamIndex].name} prawidłowo odgaduje hasło! (+${bonus.toLocaleString('pl-PL')} pkt)`);
    } else {
      // Błędna próba
      this.stopCountdownTimer(false);
      audioFX.playWrongPhrase();
      this.triggerBoardShakeError();
      const activeTeam = this.teams[this.activeTeamIndex];
      this.showToast(`Niestety, to nie jest poprawne hasło! Drużyna ${activeTeam.name} traci ruch.`, 'error', 4500);
      this.passTurn(false);
      if (this.channel) {
        this.channel.postMessage({ type: 'WRONG_PHRASE', teamName: activeTeam.name });
      }
      this.broadcastState();
    }
  }

  // Akceptacja hasła bezpośrednio przez prowadzącego
  hostAcceptSolve() {
    if (this.isRoundOver) return;
    this.isRoundOver = true;
    this.isAnimating = false;
    this.stopCountdownTimer(false);
    const bonus = this.getRoundBonus();
    this.teams[this.activeTeamIndex].score += bonus;
    this.updateTeamsUI();
    this.revealAllTilesOnWin();
    this.finishRoundWithVictory(`Prowadzący uznaje odgadnięcie hasła dla: ${this.teams[this.activeTeamIndex].name}! (+${bonus.toLocaleString('pl-PL')} pkt)`);
  }

  // Odrzucenie próby hasła bezpośrednio przez prowadzącego (błędnie podane hasło)
  hostRejectSolve() {
    if (this.isRoundOver) return;
    this.stopCountdownTimer(false);
    audioFX.playWrongPhrase();
    this.triggerBoardShakeError();
    const activeTeam = this.teams[this.activeTeamIndex];
    this.showToast(`❌ Błędnie podane hasło przez: ${activeTeam.name}! Następna drużyna.`, 'error', 4500);
    this.passTurn(false);
    if (this.channel) {
      this.channel.postMessage({ type: 'WRONG_PHRASE', teamName: activeTeam.name });
    }
    this.broadcastState();
  }

  // Efekt wstrząsu tablicy i czerwonego rozbłysku przy błędzie
  triggerBoardShakeError() {
    const boardFrame = document.querySelector('.board-outer-frame');
    if (boardFrame) {
      boardFrame.classList.remove('error-shake');
      void boardFrame.offsetWidth; // wymuszenie reflow dla powtórzenia animacji
      boardFrame.classList.add('error-shake');
      setTimeout(() => boardFrame.classList.remove('error-shake'), 500);
    }
  }

  // Odsłonięcie wszystkich pozostałych kafelków w animacji zwycięstwa
  async revealAllTilesOnWin(playSound = true) {
    const sessionId = ++this.revealSessionId;
    const unrevealedTiles = Array.from(document.querySelectorAll('.board-tile.hidden-letter, .board-tile.highlighted'));
    for (let i = 0; i < unrevealedTiles.length; i++) {
      if (sessionId !== this.revealSessionId) return;
      const tile = unrevealedTiles[i];
      const char = tile.dataset.char;
      tile.classList.remove('hidden-letter', 'highlighted');
      tile.classList.add('revealed');
      tile.querySelector('.tile-inner').innerHTML = `<span class="tile-letter">${char}</span>`;
      if (playSound) {
        audioFX.playReveal(i);
      }
      await this.wait(150);
    }
  }

  finishRoundWithVictory(message) {
    this.isRoundOver = true;
    this.stopCountdownTimer(false);
    this.teams[this.activeTeamIndex].wins += 1;
    audioFX.playVictory();
    this.updateTeamsUI();
    this.broadcastState();

    if (this.currentRound >= this.maxRounds) {
      // Koniec turnieju (5 rund)!
      this.showToast(`Wielki Finał zakończony!`, 'success', 5000);
      setTimeout(() => this.showFinalResults(), 1500);
    } else {
      this.showToast(`${message} Kliknij 'Następna runda' aby przejść do Rundy ${this.currentRound + 1}!`, 'success', 6000);
    }
  }

  showFinalResults() {
    // Sortuj drużyny według wyniku
    const sortedTeams = [...this.teams].sort((a, b) => b.score - a.score);
    const container = document.getElementById('finalPodiumContainer');
    if (!container) return;

    container.innerHTML = '';
    const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];

    sortedTeams.forEach((team, index) => {
      const card = document.createElement('div');
      card.className = `podium-card rank-${index + 1}`;
      card.innerHTML = `
        <div class="podium-left">
          <span class="podium-medal">${medals[index] || `${index + 1}.`}</span>
          <div class="podium-team-info">
            <span class="podium-team-name">${team.name}</span>
            <span class="podium-rounds-won">Wygranych rund: ${team.wins}</span>
          </div>
        </div>
        <div class="podium-score">${team.score.toLocaleString('pl-PL')} pkt</div>
      `;
      container.appendChild(card);
    });

    this.gameOverModal.classList.add('active');
    if (this.mode !== 'board' && this.channel) {
      this.channel.postMessage({ type: 'SHOW_FINAL_RESULTS' });
    }
  }

  nextRound() {
    audioFX.playClick();
    if (this.currentRound < this.maxRounds) {
      this.currentRound++;
    } else {
      this.currentRound = 1;
    }

    this.loadNewPhrase(null);
    this.updateRoundInfoUI();
  }

  // Wpisanie własnego hasła przez prowadzącego
  applyCustomPhrase() {
    const customPhrase = document.getElementById('customPhraseInput').value.trim();
    const customCat = document.getElementById('customCategoryInput').value.trim() || 'ŚWIĄTECZNA NIESPODZIANKA';
    const customHint = document.getElementById('customHintInput').value.trim() || 'Własne hasło prowadzącego';

    if (!customPhrase) {
      alert('Wpisz treść hasła!');
      return;
    }

    const words = customPhrase.split(/\s+/);
    if (words.length > 5) {
      alert('Zgodnie z zasadami hasło powinno mieć co najwyżej 5 słów!');
      return;
    }

    this.phrases.unshift({
      category: customCat.toUpperCase(),
      phrase: customPhrase.toUpperCase(),
      hint: customHint
    });

    document.getElementById('customPhraseInput').value = '';
    this.loadNewPhrase(0);
    this.showToast('Pomyślnie załadowano nowe hasło prowadzącego!', 'success');
  }

  // Narzędzie Toast
  showToast(message, type = 'info', duration = 3500) {
    if (!this.toastEl) return;
    this.toastEl.textContent = message;
    this.toastEl.className = `toast-banner show ${type}`;

    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      this.toastEl.classList.remove('show');
    }, duration);
  }

  setHostSecretBlurred(blurred) {
    this.isHostSecretBlurred = !!blurred;
    if (this.hostSecretToggleEl) {
      this.hostSecretToggleEl.classList.toggle('blurred', this.isHostSecretBlurred);
    }
    if (this.hostHintEl) {
      this.hostHintEl.classList.toggle('blurred', this.isHostSecretBlurred);
    }
    if (this.hostSecretStatusEl) {
      this.hostSecretStatusEl.textContent = this.isHostSecretBlurred ? '🙈 Ukryte' : '👁️ Widoczne (kliknij, aby ukryć)';
    }
  }

  toggleHostDrawer(forceState) {
    audioFX.playClick();
    // Dla bezpieczeństwa zawsze ponownie rozmyj hasło przy otwarciu lub zamknięciu panelu
    this.setHostSecretBlurred(true);
    if (typeof forceState === 'boolean') {
      this.hostDrawer.classList.toggle('open', forceState);
    } else {
      this.hostDrawer.classList.toggle('open');
    }
  }

  openProjectorWindow() {
    this.broadcastState();
    window.open('index.html?mode=board', 'KoloFortunyBoard', 'width=1280,height=800,menubar=no,toolbar=no');
    this.showToast('Otwarto ekran uczestników w nowym oknie (możesz przeciągnąć go na rzutnik/TV)!', 'info');
  }

  // Synchronizacja dwuekranowa (BroadcastChannel + localStorage)
  broadcastState() {
    const state = {
      phraseObj: this.currentPhraseObj,
      guessedLetters: Array.from(this.guessedLetters),
      teams: this.teams,
      activeTeamIndex: this.activeTeamIndex,
      isRoundOver: this.isRoundOver,
      currentRound: this.currentRound,
      maxRounds: this.maxRounds,
      selectedCategory: this.selectedCategory,
      timerEnabled: this.timerEnabled,
      timerDuration: this.timerDuration
    };

    // Zapis do localStorage gwarantuje, że nowo otwarte okna od razu widzą aktualny stan i nazwy drużyn
    try {
      localStorage.setItem('kolo_fortuny_teams', JSON.stringify(this.teams));
      localStorage.setItem('kolo_fortuny_team_names', JSON.stringify(this.savedTeamNames));
      localStorage.setItem('kolo_fortuny_state', JSON.stringify(state));
      localStorage.setItem('kolo_fortuny_category', this.selectedCategory);
    } catch (e) {}

    if (!this.channel) return;
    this.channel.postMessage({ type: 'STATE_UPDATE', state });
  }

  handleSyncMessage(data) {
    if (!data) return;

    // Odpowiedź na prośbę o aktualny stan od nowo otwartego okna uczestników
    if (data.type === 'REQUEST_CURRENT_STATE') {
      if (this.mode !== 'board') {
        this.broadcastState();
      }
      return;
    }

    // Synchronizacja zdarzeń timera na ekranie TV/rzutnika
    if (data.type === 'TIMER_START') {
      if (this.isRoundOver) return;
      this.isTimerActive = true;
      if (this.timerWidget) {
        this.timerWidget.classList.remove('urgent', 'standby');
        this.timerWidget.classList.add('visible', 'active');
        if (this.timerStatusLabel) {
          this.timerStatusLabel.textContent = data.isFullPhraseSolve ? '🔥 Odgadnij hasło' : '🔥 Czas na odgadnięcie';
        }
      }
      this.updateTimerUI(data.remaining, data.duration);
      audioFX.playTick(false);
      return;
    }

    if (data.type === 'TIMER_TICK') {
      if (this.isRoundOver) return;
      this.updateTimerUI(data.remaining, data.duration);
      if (data.remaining <= 5 && this.timerWidget) {
        this.timerWidget.classList.add('urgent');
        if (this.timerStatusLabel) this.timerStatusLabel.textContent = '⚠️ Kończy się czas';
      }
      audioFX.playTick(data.remaining <= 5);
      return;
    }

    if (data.type === 'TIMER_STOP') {
      this.isTimerActive = false;
      if (this.timerWidget) {
        this.timerWidget.classList.remove('active', 'urgent');
        if (this.timerEnabled && !this.isRoundOver) {
          this.timerWidget.classList.add('visible', 'standby');
          this.updateTimerUI(this.timerDuration, this.timerDuration);
          if (this.timerStatusLabel) this.timerStatusLabel.textContent = '⏱️ Po odsłonięciu liter';
        } else {
          this.timerWidget.classList.remove('visible', 'standby');
        }
      }
      return;
    }

    if (data.type === 'TIMER_EXPIRED') {
      if (this.timerWidget) {
        this.timerWidget.classList.remove('active', 'urgent');
        if (this.timerStatusLabel) this.timerStatusLabel.textContent = '❌ Czas minął';
      }
      audioFX.playTimeUp();
      return;
    }

    if (data.type === 'SHOW_FINAL_RESULTS') {
      this.showFinalResults();
      return;
    }

    if (data.type === 'WRONG_PHRASE') {
      audioFX.playWrongPhrase();
      this.triggerBoardShakeError();
      const teamLabel = data.teamName ? ` (${data.teamName})` : '';
      this.showToast(`❌ Błędnie podane hasło${teamLabel}!`, 'error', 4500);
      return;
    }

    if (data.type !== 'STATE_UPDATE') return;
    const { state } = data;

    const prevTeamCount = this.teams.length;
    if (Array.isArray(state.teams) && state.teams.length >= MIN_TEAMS && state.teams.length <= MAX_TEAMS) {
      this.teams = state.teams;
    }
    this.activeTeamIndex = Math.min(state.activeTeamIndex || 0, this.teams.length - 1);
    this.isRoundOver = !!state.isRoundOver;
    this.currentRound = state.currentRound;
    this.maxRounds = state.maxRounds;

    if (this.isRoundOver) {
      this.isTimerActive = false;
    }

    if (!this.isRoundOver && this.gameOverModal) {
      this.gameOverModal.classList.remove('active');
    }

    if (typeof state.timerEnabled === 'boolean') {
      this.timerEnabled = state.timerEnabled;
    }
    if (state.timerDuration) {
      this.timerDuration = state.timerDuration;
    }
    this.updateTimerControlsUI();

    if (state.selectedCategory && state.selectedCategory !== this.selectedCategory) {
      this.selectedCategory = state.selectedCategory;
      const badge = document.getElementById('currentThemeBadge');
      if (badge) badge.textContent = CATEGORY_LABELS[this.selectedCategory] || this.selectedCategory;
      const hostCatSelect = document.getElementById('hostCategorySelect');
      if (hostCatSelect) hostCatSelect.value = this.selectedCategory;
      this.applyThemeForCategory(this.selectedCategory);
    }

    if (prevTeamCount !== this.teams.length || (this.teamsPodiumEl && this.teamsPodiumEl.children.length !== this.teams.length)) {
      this.renderTeamsPodium();
      this.renderHostTeamInputs();
      this.updateTeamCountButtonsUI();
    }

    this.updateTeamsUI();
    this.updateRoundInfoUI();

    const incomingGuessed = Array.isArray(state.guessedLetters) ? state.guessedLetters : [];
    const incomingSet = new Set(incomingGuessed);
    const hasRemovedLetters = Array.from(this.guessedLetters).some(l => !incomingSet.has(l));
    const phraseChanged = !this.currentPhraseObj || !state.phraseObj || this.currentPhraseObj.phrase !== state.phraseObj.phrase;

    // Jeśli hasło uległo zmianie lub runda została zresetowana (wyczyszczone litery)
    if (phraseChanged || hasRemovedLetters) {
      this.currentPhraseObj = state.phraseObj;
      this.categoryEl.textContent = this.currentPhraseObj.category;
      this.guessedLetters = incomingSet;
      this.applyThemeForCategory(this.selectedCategory);
      this.renderBoard();
      this.syncKeyboardUI();
    } else {
      // Zaktualizuj nowo wybrane litery na planszy
      incomingGuessed.forEach(l => {
        if (!this.guessedLetters.has(l)) {
          this.guessedLetters.add(l);
          const matching = document.querySelectorAll(`.board-tile[data-char="${l}"]`);
          matching.forEach(tile => {
            tile.classList.remove('hidden-letter', 'highlighted');
            tile.classList.add('revealed');
            tile.querySelector('.tile-inner').innerHTML = `<span class="tile-letter">${l}</span>`;
          });
        }
      });

      // Zawsze zsynchronizuj kolory klawiatury (trafione na zielono, pudła przekreślone)
      this.syncKeyboardUI();

      // Jeśli runda została zakończona (np. "Uznaj ustne odgadnięcie hasła"), odsłoń wszystkie pozostałe ukryte kafelki
      if (this.isRoundOver) {
        const remainingHidden = document.querySelectorAll('.board-tile.hidden-letter, .board-tile.highlighted');
        if (remainingHidden.length > 0) {
          this.revealAllTilesOnWin(false);
        }
      }
    }
  }

  wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Inicjalizacja gry po załadowaniu dokumentu
window.addEventListener('DOMContentLoaded', () => {
  window.gameInstance = new WheelGame();
  window.gameInstance.init();
});
