/**
 * Silnik interaktywnego quizu: 8 grudnia • Niepokalane Poczęcie NMP i Dzień Dziewcząt
 * Szkoły Sióstr Prezentek w Krakowie (ul. św. Jana 7)
 */

(function () {
  "use strict";

  const DATA = window.QUIZ_DATA;
  const MAX_TEAMS = 8;
  const MIN_TEAMS = 2;

  const TEAM_PALETTE = [
    "#2F78C6", // błękit maryjny
    "#16305C", // szkolny granat
    "#8C2347", // świąteczny bordowy
    "#C89634", // jubileuszowe złoto
    "#1F6E78", // morski
    "#5B4B9E", // fiolet
    "#2E7D52", // zieleń szmaragdowa
    "#B05E27"  // ciepły bursztyn
  ];

  const SCOPE_CONFIG = {
    random15: {
      baseCount: 15,
      soloLabel: "15 losowych pytań z puli 50",
      getPool: (all) => all
    },
    random10: {
      baseCount: 10,
      soloLabel: "10 losowych pytań z puli 50",
      getPool: (all) => all
    },
    random25: {
      baseCount: 25,
      soloLabel: "25 losowych pytań z puli 50",
      getPool: (all) => all
    },
    all: {
      baseCount: null,
      soloLabel: "Wszystkie 50 pytań!",
      getPool: (all) => all
    },
    prezentki: {
      baseCount: null,
      soloLabel: "8 pytań o szkołach i 8 grudnia",
      getPool: (all) => all.filter((q) => q.category === "prezentki")
    },
    "polki-sport": {
      baseCount: null,
      soloLabel: "18 pytań o Polkach i pasjach",
      getPool: (all) => all.filter((q) => ["polki", "sport"].includes(q.category))
    }
  };

  // ================= STAN APLIKACJI =================
  const state = {
    mode: "solo", // "solo" | "team"
    draftTeams: [
      { name: "Drużyna Zofii", color: TEAM_PALETTE[0] },
      { name: "Błękitna Drużyna", color: TEAM_PALETTE[1] }
    ],
    scope: "random15",
    timerEnabled: false,
    soundEnabled: true,

    playerName: "",
    teams: [],
    currentTeamIndex: 0,

    questions: [],
    currentIndex: 0,
    answered: false,

    score: 0,
    correctCount: 0,
    streak: 0,
    maxStreak: 0,

    hintsLeft: 2,
    fiftyLeft: 2,
    lifelinesUsed: 0,
    usedHintOnCurrent: false,
    usedFiftyOnCurrent: false,

    timerId: null,
    timeLeft: 30,

    history: [], // { question, chosenIndex, isCorrect, teamName, pointsEarned }
    quoteIndex: 0
  };

  // ================= ELEMENTY DOM =================
  const el = {
    screenStart: document.getElementById("screen-start"),
    screenQuiz: document.getElementById("screen-quiz"),
    screenResults: document.getElementById("screen-results"),

    btnBrandHome: document.getElementById("btn-brand-home"),
    btnSoundToggle: document.getElementById("btn-sound-toggle"),
    soundIcon: document.getElementById("sound-icon"),
    btnOpenQuotes: document.getElementById("btn-open-quotes"),

    modeSolo: document.getElementById("mode-solo"),
    modeTeam: document.getElementById("mode-team"),
    configSolo: document.getElementById("config-solo"),
    configTeam: document.getElementById("config-team"),
    inputPlayerName: document.getElementById("input-player-name"),
    teamCountBadge: document.getElementById("team-count-badge"),
    teamNamesGrid: document.getElementById("team-names-grid"),
    inputNewTeam: document.getElementById("input-new-team"),
    btnAddTeam: document.getElementById("btn-add-team"),
    scopeGrid: document.getElementById("scope-grid"),
    teamBalanceNote: document.getElementById("team-balance-note"),
    toggleTimer: document.getElementById("toggle-timer"),
    btnStartQuiz: document.getElementById("btn-start-quiz"),
    categoryCards: document.getElementById("category-cards"),

    teamScoreboard: document.getElementById("team-scoreboard"),
    btnQuitQuiz: document.getElementById("btn-quit-quiz"),
    hudCounter: document.getElementById("hud-counter"),
    hudCategory: document.getElementById("hud-category"),
    hudStreak: document.getElementById("hud-streak"),
    hudScore: document.getElementById("hud-score"),
    hudTimer: document.getElementById("hud-timer"),
    progressBarWrap: document.getElementById("progress-bar-wrap"),
    progressFill: document.getElementById("progress-fill"),

    turnBanner: document.getElementById("turn-banner"),
    btnHint: document.getElementById("btn-hint"),
    hintCount: document.getElementById("hint-count"),
    btnFifty: document.getElementById("btn-fifty"),
    fiftyCount: document.getElementById("fifty-count"),
    questionText: document.getElementById("question-text"),
    hintBox: document.getElementById("hint-box"),
    hintText: document.getElementById("hint-text"),
    optionsGrid: document.getElementById("options-grid"),

    feedbackPanel: document.getElementById("feedback-panel"),
    feedbackBadge: document.getElementById("feedback-badge"),
    feedbackPoints: document.getElementById("feedback-points"),
    feedbackExplanation: document.getElementById("feedback-explanation"),
    btnNextQuestion: document.getElementById("btn-next-question"),
    btnNextLabel: document.getElementById("btn-next-label"),

    resultsSoloBox: document.getElementById("results-solo-box"),
    resultsTeamBox: document.getElementById("results-team-box"),
    scoreRingFill: document.getElementById("score-ring-fill"),
    finalPercent: document.getElementById("final-percent"),
    finalFraction: document.getElementById("final-fraction"),
    rankPill: document.getElementById("rank-pill"),
    resultsTitle: document.getElementById("results-title"),
    resultsSubtitle: document.getElementById("results-subtitle"),
    resultsDesc: document.getElementById("results-desc"),
    metricPoints: document.getElementById("metric-points"),
    metricStreak: document.getElementById("metric-streak"),
    metricLifelines: document.getElementById("metric-lifelines"),
    teamWinnerTitle: document.getElementById("team-winner-title"),
    teamWinnerDesc: document.getElementById("team-winner-desc"),
    podiumGrid: document.getElementById("podium-grid"),

    btnPrintDiploma: document.getElementById("btn-print-diploma"),
    btnToggleReview: document.getElementById("btn-toggle-review"),
    btnPlayAgain: document.getElementById("btn-play-again"),
    breakdownList: document.getElementById("breakdown-list"),
    resultQuoteText: document.getElementById("result-quote-text"),
    resultQuoteAuthor: document.getElementById("result-quote-author"),
    resultQuoteRole: document.getElementById("result-quote-role"),
    btnNextQuote: document.getElementById("btn-next-quote"),
    reviewSection: document.getElementById("review-section"),
    reviewList: document.getElementById("review-list"),

    modalQuotes: document.getElementById("modal-quotes"),
    btnCloseQuotes: document.getElementById("btn-close-quotes"),
    modalQuoteText: document.getElementById("modal-quote-text"),
    modalQuoteAuthor: document.getElementById("modal-quote-author"),
    modalQuoteRole: document.getElementById("modal-quote-role"),
    modalQuoteCounter: document.getElementById("modal-quote-counter"),
    btnModalPrev: document.getElementById("btn-modal-prev"),
    btnModalNext: document.getElementById("btn-modal-next"),

    certRecipient: document.getElementById("cert-recipient"),
    certRankLine: document.getElementById("cert-rank-line"),
    certScoreLine: document.getElementById("cert-score-line"),
    certDate: document.getElementById("cert-date"),

    confettiCanvas: document.getElementById("confetti-canvas")
  };

  // ================= DŹWIĘKI (WEB AUDIO API) =================
  let audioCtx = null;

  function playTone(type) {
    if (!state.soundEnabled) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtx) audioCtx = new AudioContextClass();
      if (audioCtx.state === "suspended") audioCtx.resume();

      const now = audioCtx.currentTime;

      const makeNote = (freq, startOffset, duration, gainVal, wave = "sine") => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(gainVal, now + startOffset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + duration + 0.03);
      };

      if (type === "correct") {
        makeNote(523.25, 0, 0.16, 0.11, "triangle");
        makeNote(659.25, 0.09, 0.22, 0.11, "triangle");
        makeNote(783.99, 0.18, 0.28, 0.1, "sine");
      } else if (type === "wrong") {
        makeNote(280, 0, 0.16, 0.09, "sine");
        makeNote(220, 0.12, 0.26, 0.09, "sine");
      } else if (type === "fanfare") {
        makeNote(523.25, 0, 0.18, 0.1, "triangle");
        makeNote(659.25, 0.12, 0.18, 0.1, "triangle");
        makeNote(783.99, 0.24, 0.2, 0.11, "triangle");
        makeNote(1046.5, 0.36, 0.45, 0.12, "triangle");
      } else if (type === "hint") {
        makeNote(587.33, 0, 0.18, 0.08, "sine");
      }
    } catch (_) {
      // Ignoruj ograniczenia przeglądarki dot. audio
    }
  }

  // ================= POMOCNICZE =================
  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function getCategory(catId) {
    return DATA.categories.find((c) => c.id === catId) || DATA.categories[0];
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function pluralizePl(count, one, few, many) {
    const abs = Math.abs(count);
    const mod10 = abs % 10;
    const mod100 = abs % 100;
    if (abs === 1) return one;
    if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return few;
    return many;
  }

  function showScreen(name) {
    el.screenStart.classList.remove("screen--active");
    el.screenQuiz.classList.remove("screen--active");
    el.screenResults.classList.remove("screen--active");

    if (name === "start") el.screenStart.classList.add("screen--active");
    if (name === "quiz") el.screenQuiz.classList.add("screen--active");
    if (name === "results") el.screenResults.classList.add("screen--active");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ================= INICJALIZACJA EKRANU STARTOWEGO =================
  function renderCategoryOverview() {
    el.categoryCards.innerHTML = DATA.categories
      .map((cat) => {
        const count = DATA.questions.filter((q) => q.category === cat.id).length;
        return `
          <article class="cat-card">
            <div class="cat-card-head">
              <span class="cat-icon" style="background:${cat.color}" aria-hidden="true">${cat.icon}</span>
              <span class="cat-count">${count} pytań</span>
            </div>
            <h3>${escapeHtml(cat.name)}</h3>
            <p>${escapeHtml(cat.description)}</p>
          </article>
        `;
      })
      .join("");
  }

  // ================= ZARZĄDZANIE WŁASNYMI DRUŻYNAMI =================
  function renderTeamInputs() {
    const total = state.draftTeams.length;
    el.teamCountBadge.textContent = `${total} / ${MAX_TEAMS} drużyn`;
    el.btnAddTeam.disabled = total >= MAX_TEAMS;
    el.inputNewTeam.disabled = total >= MAX_TEAMS;
    el.inputNewTeam.placeholder =
      total >= MAX_TEAMS
        ? "Osiągnięto maksymalną liczbę 8 drużyn"
        : "Wpisz nazwę kolejnej drużyny (np. Rząd pod oknem)";

    el.teamNamesGrid.innerHTML = "";

    state.draftTeams.forEach((team, idx) => {
      const wrap = document.createElement("div");
      wrap.className = "team-input-wrap";

      const dot = document.createElement("span");
      dot.className = "team-color-dot";
      dot.style.background = team.color;
      dot.setAttribute("aria-hidden", "true");

      const input = document.createElement("input");
      input.type = "text";
      input.className = "text-input";
      input.maxLength = 28;
      input.value = team.name;
      input.setAttribute("aria-label", `Nazwa drużyny ${idx + 1}`);
      input.addEventListener("input", (e) => {
        state.draftTeams[idx].name = e.target.value;
      });

      wrap.appendChild(dot);
      wrap.appendChild(input);

      if (total > MIN_TEAMS) {
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "team-remove-btn";
        removeBtn.title = `Usuń drużynę ${team.name || idx + 1}`;
        removeBtn.setAttribute("aria-label", `Usuń drużynę ${idx + 1}`);
        removeBtn.textContent = "✕";
        removeBtn.addEventListener("click", () => {
          removeDraftTeam(idx);
        });
        wrap.appendChild(removeBtn);
      }

      el.teamNamesGrid.appendChild(wrap);
    });

    updateScopeLabels();
  }

  function addDraftTeam() {
    if (state.draftTeams.length >= MAX_TEAMS) return;
    const rawName = (el.inputNewTeam.value || "").trim();
    const nextNum = state.draftTeams.length + 1;

    // Dobierz pierwszy wolny kolor z palety
    const usedColors = new Set(state.draftTeams.map((t) => t.color));
    const color =
      TEAM_PALETTE.find((c) => !usedColors.has(c)) ||
      TEAM_PALETTE[(nextNum - 1) % TEAM_PALETTE.length];

    state.draftTeams.push({
      name: rawName || `Drużyna ${nextNum}`,
      color
    });

    el.inputNewTeam.value = "";
    renderTeamInputs();

    if (!rawName) {
      const inputs = el.teamNamesGrid.querySelectorAll("input");
      const lastInput = inputs[inputs.length - 1];
      if (lastInput) {
        lastInput.focus();
        lastInput.select();
      }
    } else {
      el.inputNewTeam.focus();
    }
  }

  function removeDraftTeam(idx) {
    if (state.draftTeams.length <= MIN_TEAMS) return;
    state.draftTeams.splice(idx, 1);
    renderTeamInputs();
  }

  function setMode(mode) {
    state.mode = mode;
    const isSolo = mode === "solo";
    el.modeSolo.classList.toggle("mode-btn--active", isSolo);
    el.modeSolo.setAttribute("aria-selected", String(isSolo));
    el.modeTeam.classList.toggle("mode-btn--active", !isSolo);
    el.modeTeam.setAttribute("aria-selected", String(!isSolo));
    el.configSolo.classList.toggle("hidden", !isSolo);
    el.configTeam.classList.toggle("hidden", isSolo);
    updateScopeLabels();
  }

  // ================= PRZYGOTOWANIE PULI LOSOWYCH PYTAŃ =================
  function getScopePlan(scope, mode, teamCount) {
    const cfg = SCOPE_CONFIG[scope] || SCOPE_CONFIG.random15;
    const pool = cfg.getPool(DATA.questions);
    const available = pool.length;

    if (mode !== "team") {
      const totalQuestions = cfg.baseCount ? Math.min(cfg.baseCount, available) : available;
      return {
        pool,
        available,
        totalQuestions,
        perTeam: totalQuestions,
        rounds: totalQuestions,
        teamCount: 1,
        soloLabel: cfg.soloLabel
      };
    }

    const safeTeams = Math.max(MIN_TEAMS, teamCount || state.draftTeams.length);
    const maxRounds = Math.max(1, Math.floor(available / safeTeams));
    const rounds =
      cfg.baseCount === null
        ? maxRounds
        : Math.min(maxRounds, Math.max(1, Math.round(cfg.baseCount / safeTeams)));
    const totalQuestions = rounds * safeTeams;

    return {
      pool,
      available,
      totalQuestions,
      perTeam: rounds,
      rounds,
      teamCount: safeTeams,
      soloLabel: cfg.soloLabel
    };
  }

  function updateScopeLabels() {
    const isTeam = state.mode === "team";
    const teamCount = state.draftTeams.length;

    el.scopeGrid.querySelectorAll(".scope-chip").forEach((chip) => {
      const scope = chip.dataset.scope;
      const small = chip.querySelector("small");
      if (!small) return;

      const plan = getScopePlan(scope, state.mode, teamCount);
      if (isTeam) {
        const qWord = pluralizePl(plan.totalQuestions, "pytanie", "pytania", "pytań");
        small.textContent = `${plan.totalQuestions} ${qWord} (po ${plan.perTeam} na drużynę)`;
      } else {
        small.textContent = plan.soloLabel;
      }
    });

    if (el.teamBalanceNote) {
      el.teamBalanceNote.classList.toggle("hidden", !isTeam);
      if (isTeam) {
        const activePlan = getScopePlan(state.scope, "team", teamCount);
        const qWord = pluralizePl(activePlan.totalQuestions, "pytanie", "pytania", "pytań");
        const roundWord = pluralizePl(activePlan.rounds, "runda", "rundy", "rund");
        const perTeamWord = pluralizePl(activePlan.perTeam, "pytaniu", "pytania", "pytań");
        el.teamBalanceNote.textContent =
          `⚖️ Równy podział dla ${teamCount} drużyn: ${activePlan.totalQuestions} ${qWord} — ${activePlan.rounds} ${roundWord} (po ${activePlan.perTeam} ${perTeamWord} na drużynę).`;
      }
    }
  }

  function drawBalancedRandom(pool, targetCount) {
    if (targetCount >= pool.length) {
      return shuffle(pool);
    }

    const presentCategories = DATA.categories.filter((cat) =>
      pool.some((q) => q.category === cat.id)
    );
    if (presentCategories.length <= 1) {
      return shuffle(pool).slice(0, targetCount);
    }

    const perCategory = Math.max(1, Math.floor(targetCount / presentCategories.length));
    const picked = [];
    const leftovers = [];

    presentCategories.forEach((cat) => {
      const catQs = shuffle(pool.filter((q) => q.category === cat.id));
      picked.push(...catQs.slice(0, perCategory));
      leftovers.push(...catQs.slice(perCategory));
    });

    const needed = Math.max(0, targetCount - picked.length);
    return shuffle([...picked, ...shuffle(leftovers).slice(0, needed)]).slice(0, targetCount);
  }

  function buildQuestionPool(scope, mode, teamCount) {
    const plan = getScopePlan(scope, mode, teamCount);
    return drawBalancedRandom(plan.pool, plan.totalQuestions);
  }

  // ================= START QUIZU =================
  function startQuiz() {
    stopTimer();
    stopConfetti();

    state.timerEnabled = el.toggleTimer.checked;
    state.playerName = (el.inputPlayerName.value || "").trim();

    if (state.mode === "team") {
      state.teams = state.draftTeams.map((t, idx) => ({
        name: (t.name || "").trim() || `Drużyna ${idx + 1}`,
        color: t.color,
        score: 0,
        correct: 0,
        asked: 0,
        streak: 0
      }));
    } else {
      state.teams = [];
    }

    state.questions = buildQuestionPool(state.scope, state.mode, state.teams.length);
    state.currentIndex = 0;
    state.currentTeamIndex = 0;
    state.answered = false;

    state.score = 0;
    state.correctCount = 0;
    state.streak = 0;
    state.maxStreak = 0;

    state.hintsLeft = state.mode === "team" ? Math.max(2, state.teams.length) : 2;
    state.fiftyLeft = state.mode === "team" ? Math.max(2, state.teams.length) : 2;
    state.lifelinesUsed = 0;
    state.history = [];

    el.teamScoreboard.classList.toggle("hidden", state.mode !== "team");
    el.hudStreak.classList.toggle("hidden", state.mode === "team");
    el.hudScore.classList.toggle("hidden", state.mode === "team");
    el.turnBanner.classList.toggle("hidden", state.mode !== "team");
    el.hudTimer.classList.toggle("hidden", !state.timerEnabled);

    showScreen("quiz");
    renderTeamScoreboard();
    renderCurrentQuestion();
  }

  function renderTeamScoreboard() {
    if (state.mode !== "team") return;
    el.teamScoreboard.innerHTML = state.teams
      .map((team, idx) => {
        const active = idx === state.currentTeamIndex ? " team-pill--active" : "";
        return `
          <div class="team-pill${active}">
            <span class="team-pill-name">
              <span class="team-pill-dot" style="background:${team.color}"></span>
              ${escapeHtml(team.name)}
            </span>
            <span class="team-pill-score">${team.score} pkt</span>
          </div>
        `;
      })
      .join("");
  }

  // ================= RENDEROWANIE PYTANIA =================
  function renderCurrentQuestion() {
    stopTimer();
    const q = state.questions[state.currentIndex];
    const cat = getCategory(q.category);
    const total = state.questions.length;

    state.answered = false;
    state.usedHintOnCurrent = false;
    state.usedFiftyOnCurrent = false;

    el.hudCounter.textContent = `Pytanie ${state.currentIndex + 1} z ${total}`;
    el.hudCategory.textContent = `${cat.icon} ${cat.name}`;
    el.hudCategory.style.background = cat.color;

    el.hudStreak.innerHTML = `🔥 Seria: <strong>${state.streak}</strong>`;
    el.hudScore.innerHTML = `Wynik: <strong>${state.score}</strong> pkt`;

    const pct = Math.round((state.currentIndex / total) * 100);
    el.progressFill.style.width = `${pct}%`;
    el.progressBarWrap.setAttribute("aria-valuenow", String(pct));

    if (state.mode === "team") {
      const currentTeam = state.teams[state.currentTeamIndex];
      const currentRound = Math.floor(state.currentIndex / state.teams.length) + 1;
      const totalRounds = Math.max(1, Math.floor(total / state.teams.length));
      el.turnBanner.innerHTML =
        `Runda ${currentRound}/${totalRounds} • Tura drużyny: <strong>${escapeHtml(currentTeam.name)}</strong>`;
      renderTeamScoreboard();
    }

    el.questionText.textContent = q.question;

    el.hintBox.classList.add("hidden");
    el.hintText.textContent = q.hint || "";
    el.feedbackPanel.classList.add("hidden");
    el.feedbackPanel.classList.remove("feedback-panel--correct", "feedback-panel--wrong");

    updateLifelineButtons(q);

    const letters = ["A", "B", "C", "D"];
    el.optionsGrid.classList.toggle("options-grid--boolean", q.type === "boolean");
    el.optionsGrid.innerHTML = q.options
      .map(
        (opt, idx) => `
        <button type="button" class="option-btn" data-index="${idx}">
          <span class="option-key">${q.type === "boolean" ? idx + 1 : letters[idx]}</span>
          <span class="option-label">${escapeHtml(opt)}</span>
          <span class="option-status" aria-hidden="true"></span>
        </button>
      `
      )
      .join("");

    el.optionsGrid.querySelectorAll(".option-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        handleAnswer(Number(btn.dataset.index));
      });
    });

    if (state.timerEnabled) {
      startTimer();
    }
  }

  function updateLifelineButtons(q) {
    el.hintCount.textContent = String(state.hintsLeft);
    el.fiftyCount.textContent = String(state.fiftyLeft);

    el.btnHint.disabled = state.answered || state.hintsLeft <= 0 || state.usedHintOnCurrent || !q.hint;
    el.btnFifty.disabled =
      state.answered || state.fiftyLeft <= 0 || state.usedFiftyOnCurrent || q.options.length <= 2;
  }

  // ================= KOŁA RATUNKOWE =================
  function useHint() {
    const q = state.questions[state.currentIndex];
    if (state.answered || state.hintsLeft <= 0 || state.usedHintOnCurrent) return;
    state.hintsLeft -= 1;
    state.lifelinesUsed += 1;
    state.usedHintOnCurrent = true;
    el.hintBox.classList.remove("hidden");
    updateLifelineButtons(q);
    playTone("hint");
  }

  function useFiftyFifty() {
    const q = state.questions[state.currentIndex];
    if (state.answered || state.fiftyLeft <= 0 || state.usedFiftyOnCurrent || q.options.length <= 2) {
      return;
    }
    state.fiftyLeft -= 1;
    state.lifelinesUsed += 1;
    state.usedFiftyOnCurrent = true;

    const wrongIndices = q.options
      .map((_, idx) => idx)
      .filter((idx) => idx !== q.correctIndex);

    const toEliminate = shuffle(wrongIndices).slice(0, 2);
    toEliminate.forEach((idx) => {
      const btn = el.optionsGrid.querySelector(`.option-btn[data-index="${idx}"]`);
      if (btn) {
        btn.classList.add("option-btn--eliminated");
        btn.disabled = true;
      }
    });

    updateLifelineButtons(q);
    playTone("hint");
  }

  // ================= TIMER =================
  function startTimer() {
    stopTimer();
    state.timeLeft = 30;
    el.hudTimer.classList.remove("hud-timer--warn");
    el.hudTimer.innerHTML = `⏱ <strong>${state.timeLeft}</strong>s`;

    state.timerId = window.setInterval(() => {
      state.timeLeft -= 1;
      el.hudTimer.innerHTML = `⏱ <strong>${Math.max(0, state.timeLeft)}</strong>s`;
      if (state.timeLeft <= 7) {
        el.hudTimer.classList.add("hud-timer--warn");
      }
      if (state.timeLeft <= 0) {
        stopTimer();
        handleAnswer(-1);
      }
    }, 1000);
  }

  function stopTimer() {
    if (state.timerId !== null) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  // ================= OBSŁUGA ODPOWIEDZI =================
  function handleAnswer(chosenIndex) {
    if (state.answered) return;
    state.answered = true;
    stopTimer();

    const q = state.questions[state.currentIndex];
    const isTimeout = chosenIndex === -1;
    const isCorrect = chosenIndex === q.correctIndex;

    let pointsEarned = 0;
    let teamName = null;

    if (state.mode === "team") {
      const activeTeam = state.teams[state.currentTeamIndex];
      teamName = activeTeam.name;
      activeTeam.asked += 1;

      if (isCorrect) {
        state.correctCount += 1;
        activeTeam.correct += 1;
        activeTeam.streak += 1;
        const streakBonus = Math.min(60, (activeTeam.streak - 1) * 15);
        const timeBonus = state.timerEnabled ? Math.round(state.timeLeft) : 0;
        pointsEarned = 100 + streakBonus + timeBonus;
        activeTeam.score += pointsEarned;
        state.score += pointsEarned;
        playTone("correct");
      } else {
        activeTeam.streak = 0;
        playTone("wrong");
      }

      renderTeamScoreboard();
    } else if (isCorrect) {
      state.correctCount += 1;
      state.streak += 1;
      state.maxStreak = Math.max(state.maxStreak, state.streak);
      const streakBonus = Math.min(60, (state.streak - 1) * 15);
      const timeBonus = state.timerEnabled ? Math.round(state.timeLeft) : 0;
      pointsEarned = 100 + streakBonus + timeBonus;
      state.score += pointsEarned;
      playTone("correct");
    } else {
      state.streak = 0;
      playTone("wrong");
    }

    state.history.push({
      question: q,
      chosenIndex,
      isCorrect,
      teamName,
      pointsEarned
    });

    const buttons = el.optionsGrid.querySelectorAll(".option-btn");
    buttons.forEach((btn) => {
      const idx = Number(btn.dataset.index);
      btn.disabled = true;
      const statusSpan = btn.querySelector(".option-status");
      if (idx === q.correctIndex) {
        btn.classList.add("option-btn--correct");
        statusSpan.textContent = "✓";
      } else if (idx === chosenIndex) {
        btn.classList.add("option-btn--wrong");
        statusSpan.textContent = "✕";
      } else {
        btn.classList.add("option-btn--dim");
      }
    });

    el.hudStreak.innerHTML = `🔥 Seria: <strong>${state.streak}</strong>`;
    el.hudScore.innerHTML = `Wynik: <strong>${state.score}</strong> pkt`;
    updateLifelineButtons(q);

    el.feedbackPanel.classList.remove("hidden", "feedback-panel--correct", "feedback-panel--wrong");
    el.feedbackPanel.classList.add(isCorrect ? "feedback-panel--correct" : "feedback-panel--wrong");

    if (isCorrect) {
      el.feedbackBadge.textContent =
        state.mode === "team" ? `✓ Brawo, ${teamName}!` : "✓ Znakomita odpowiedź!";
      el.feedbackPoints.textContent = `+${pointsEarned} pkt`;
    } else if (isTimeout) {
      el.feedbackBadge.textContent = "⏱ Czas minął — warto zapamiętać!";
      el.feedbackPoints.textContent = "+0 pkt";
    } else {
      el.feedbackBadge.textContent = "✕ Tym razem nie trafiło — sprawdź ciekawostkę!";
      el.feedbackPoints.textContent = "+0 pkt";
    }

    el.feedbackExplanation.textContent = q.explanation;

    const isLast = state.currentIndex === state.questions.length - 1;
    el.btnNextLabel.textContent = isLast ? "Zobacz wyniki i dyplom" : "Następne pytanie";

    el.btnNextQuestion.focus({ preventScroll: true });
  }

  function nextQuestion() {
    if (!state.answered) return;
    if (state.currentIndex < state.questions.length - 1) {
      state.currentIndex += 1;
      if (state.mode === "team") {
        state.currentTeamIndex = (state.currentTeamIndex + 1) % state.teams.length;
      }
      renderCurrentQuestion();
    } else {
      finishQuiz();
    }
  }

  // ================= EKRAN WYNIKÓW I DYPLOM =================
  function finishQuiz() {
    stopTimer();
    el.progressFill.style.width = "100%";
    el.progressBarWrap.setAttribute("aria-valuenow", "100");

    const total = state.questions.length;
    const percent = Math.round((state.correctCount / total) * 100);
    const rank = DATA.ranks.find((r) => percent >= r.minPercent) || DATA.ranks[DATA.ranks.length - 1];

    if (state.mode === "solo") {
      el.resultsSoloBox.classList.remove("hidden");
      el.resultsTeamBox.classList.add("hidden");

      el.finalPercent.textContent = `${percent}%`;
      el.finalFraction.textContent = `${state.correctCount} / ${total}`;
      el.rankPill.textContent = `${rank.badge} ${rank.subtitle}`;

      const greetingName = state.playerName ? `${state.playerName} — ` : "";
      el.resultsTitle.textContent = `${greetingName}${rank.title}`;
      el.resultsSubtitle.textContent =
        "8 grudnia • Niepokalane Poczęcie NMP i Dzień Dziewcząt • Szkoły Sióstr Prezentek";
      el.resultsDesc.textContent = rank.description;

      el.metricPoints.textContent = `${state.score} pkt`;
      el.metricStreak.textContent = `${state.maxStreak}`;
      el.metricLifelines.textContent = `${state.lifelinesUsed}`;

      const circumference = 2 * Math.PI * 60;
      const offset = circumference - (percent / 100) * circumference;
      el.scoreRingFill.style.strokeDashoffset = String(circumference);
      requestAnimationFrame(() => {
        el.scoreRingFill.style.strokeDashoffset = String(offset);
      });

      populateDiploma({
        recipient: state.playerName || "Uczestniczka / Uczestnik Szkół Sióstr Prezentek",
        rankTitle: rank.title,
        scoreLine: `Wynik: ${state.correctCount} / ${total} poprawnych odpowiedzi (${percent}%) • ${state.score} pkt`
      });
    } else {
      el.resultsSoloBox.classList.add("hidden");
      el.resultsTeamBox.classList.remove("hidden");

      const sorted = state.teams
        .slice()
        .sort((a, b) => b.score - a.score || b.correct - a.correct);

      const topScore = sorted[0].score;
      const winners = sorted.filter((t) => t.score === topScore);

      if (winners.length === 1) {
        el.teamWinnerTitle.textContent = `Zwycięża: ${winners[0].name}!`;
      } else {
        el.teamWinnerTitle.textContent = `Remis na szczycie: ${winners.map((w) => w.name).join(" i ")}!`;
      }

      const medals = ["🥇", "🥈", "🥉"];
      el.podiumGrid.innerHTML = sorted
        .map((team, idx) => {
          const isWinner = team.score === topScore;
          const badge = medals[idx] || `${idx + 1}.`;
          return `
            <div class="podium-card${isWinner ? " podium-card--first" : ""}">
              <span class="podium-medal" aria-hidden="true">${badge}</span>
              <span class="podium-name">${escapeHtml(team.name)}</span>
              <span class="podium-score">${team.score} pkt</span>
              <span class="podium-meta">Poprawne: ${team.correct} z ${team.asked}</span>
            </div>
          `;
        })
        .join("");

      const winnerLabel = winners.map((w) => w.name).join(" & ");
      populateDiploma({
        recipient: winnerLabel,
        rankTitle: "Zwycięska Drużyna Szkolnego Quizu — 8 grudnia",
        scoreLine: `Wynik drużyny: ${topScore} pkt • Łączna skuteczność klasy: ${percent}% (${state.correctCount}/${total})`
      });
    }

    renderCategoryBreakdown();
    renderReviewList();
    el.reviewSection.classList.add("hidden");
    el.btnToggleReview.textContent = "📋 Przejrzyj odpowiedzi";

    state.quoteIndex = Math.floor(Math.random() * DATA.quotes.length);
    renderResultQuote();

    showScreen("results");
    playTone("fanfare");
    if (percent >= 50 || state.mode === "team") {
      launchConfetti();
    }
  }

  function populateDiploma({ recipient, rankTitle, scoreLine }) {
    el.certRecipient.textContent = recipient;
    el.certRankLine.textContent = `Tytuł: ${rankTitle}`;
    el.certScoreLine.textContent = scoreLine;

    const year = new Date().getFullYear();
    el.certDate.textContent = `Kraków, 8 grudnia ${year}`;
  }

  function renderCategoryBreakdown() {
    const statsByCat = {};
    state.history.forEach((item) => {
      const cid = item.question.category;
      if (!statsByCat[cid]) statsByCat[cid] = { correct: 0, total: 0 };
      statsByCat[cid].total += 1;
      if (item.isCorrect) statsByCat[cid].correct += 1;
    });

    const rows = DATA.categories
      .filter((cat) => statsByCat[cat.id])
      .map((cat) => {
        const s = statsByCat[cat.id];
        const p = Math.round((s.correct / s.total) * 100);
        return `
          <div class="breakdown-row">
            <div class="breakdown-meta">
              <span>${cat.icon} ${escapeHtml(cat.name)}</span>
              <span>${s.correct} / ${s.total} (${p}%)</span>
            </div>
            <div class="breakdown-bar">
              <div class="breakdown-fill" style="width:${p}%; background:${cat.color}"></div>
            </div>
          </div>
        `;
      });

    el.breakdownList.innerHTML = rows.join("");
  }

  function renderReviewList() {
    el.reviewList.innerHTML = state.history
      .map((item, idx) => {
        const q = item.question;
        const cat = getCategory(q.category);
        const chosenText =
          item.chosenIndex >= 0 ? q.options[item.chosenIndex] : "Brak odpowiedzi (czas minął)";
        const correctText = q.options[q.correctIndex];
        const teamBadge = item.teamName ? ` • ${escapeHtml(item.teamName)}` : "";
        return `
          <article class="review-item${item.isCorrect ? "" : " review-item--wrong"}">
            <div class="review-item-head">
              <span>Pytanie ${idx + 1} • ${cat.icon} ${escapeHtml(cat.shortName)}${teamBadge}</span>
              <span>${item.isCorrect ? "✓ Poprawnie" : "✕ Błędnie"}</span>
            </div>
            <p class="review-item-q">${escapeHtml(q.question)}</p>
            <p class="review-item-ans">
              ${item.isCorrect
            ? `<strong>Odpowiedź:</strong> ${escapeHtml(correctText)}`
            : `<strong>Wybrano:</strong> ${escapeHtml(chosenText)} &nbsp;|&nbsp; <strong>Poprawna:</strong> ${escapeHtml(correctText)}`
          }
            </p>
            <p class="review-item-exp">${escapeHtml(q.explanation)}</p>
          </article>
        `;
      })
      .join("");
  }

  // ================= CYTATY I MODAL =================
  function renderResultQuote() {
    const q = DATA.quotes[state.quoteIndex % DATA.quotes.length];
    el.resultQuoteText.textContent = `„${q.text}”`;
    el.resultQuoteAuthor.textContent = q.author;
    el.resultQuoteRole.textContent = q.role;
  }

  function renderModalQuote() {
    const total = DATA.quotes.length;
    const idx = ((state.quoteIndex % total) + total) % total;
    state.quoteIndex = idx;
    const q = DATA.quotes[idx];
    el.modalQuoteText.textContent = `„${q.text}”`;
    el.modalQuoteAuthor.textContent = q.author;
    el.modalQuoteRole.textContent = q.role;
    el.modalQuoteCounter.textContent = `${idx + 1} / ${total}`;
  }

  function openQuotesModal() {
    renderModalQuote();
    el.modalQuotes.classList.remove("hidden");
  }

  function closeQuotesModal() {
    el.modalQuotes.classList.add("hidden");
  }

  // ================= KONFETTI (BARWY SZKOŁY: BŁĘKIT, GRANAT, ZŁOTO, BIEL) =================
  let confettiFrame = null;
  let confettiParticles = [];

  function launchConfetti() {
    stopConfetti();
    const canvas = el.confettiCanvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const palette = ["#5CA4EB", "#2F78C6", "#16305C", "#C89634", "#F2D27A", "#8C2347"];
    confettiParticles = Array.from({ length: 120 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * -canvas.height * 0.6 - 20,
      w: 6 + Math.random() * 6,
      h: 10 + Math.random() * 8,
      color: palette[Math.floor(Math.random() * palette.length)],
      vx: (Math.random() - 0.5) * 2.4,
      vy: 2.2 + Math.random() * 3.4,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.14,
      opacity: 1
    }));

    let ticks = 0;

    function tick() {
      ticks += 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      let alive = 0;
      confettiParticles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.angle += p.spin;
        if (ticks > 140) {
          p.opacity = Math.max(0, p.opacity - 0.015);
        }
        if (p.opacity > 0 && p.y < canvas.height + 30) {
          alive += 1;
          ctx.save();
          ctx.globalAlpha = p.opacity;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
      });

      if (alive > 0 && ticks < 260) {
        confettiFrame = requestAnimationFrame(tick);
      } else {
        stopConfetti();
      }
    }

    confettiFrame = requestAnimationFrame(tick);
  }

  function stopConfetti() {
    if (confettiFrame !== null) {
      cancelAnimationFrame(confettiFrame);
      confettiFrame = null;
    }
    const ctx = el.confettiCanvas.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, el.confettiCanvas.width, el.confettiCanvas.height);
  }

  // ================= ZDARZENIA I SKRÓTY KLAWISZOWE =================
  function bindEvents() {
    el.btnBrandHome.addEventListener("click", (e) => {
      e.preventDefault();
      stopTimer();
      stopConfetti();
      showScreen("start");
    });

    el.btnSoundToggle.addEventListener("click", () => {
      state.soundEnabled = !state.soundEnabled;
      el.btnSoundToggle.setAttribute("aria-pressed", String(state.soundEnabled));
      el.soundIcon.textContent = state.soundEnabled ? "🔊" : "🔇";
    });

    el.btnOpenQuotes.addEventListener("click", openQuotesModal);
    el.btnCloseQuotes.addEventListener("click", closeQuotesModal);
    el.modalQuotes.addEventListener("click", (e) => {
      if (e.target === el.modalQuotes) closeQuotesModal();
    });
    el.btnModalPrev.addEventListener("click", () => {
      state.quoteIndex -= 1;
      renderModalQuote();
    });
    el.btnModalNext.addEventListener("click", () => {
      state.quoteIndex += 1;
      renderModalQuote();
    });

    el.modeSolo.addEventListener("click", () => setMode("solo"));
    el.modeTeam.addEventListener("click", () => setMode("team"));

    el.btnAddTeam.addEventListener("click", addDraftTeam);
    el.inputNewTeam.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        addDraftTeam();
      }
    });

    el.scopeGrid.querySelectorAll(".scope-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        el.scopeGrid.querySelectorAll(".scope-chip").forEach((c) => c.classList.remove("scope-chip--active"));
        chip.classList.add("scope-chip--active");
        state.scope = chip.dataset.scope;
        updateScopeLabels();
      });
    });

    el.btnStartQuiz.addEventListener("click", startQuiz);

    el.btnQuitQuiz.addEventListener("click", () => {
      stopTimer();
      showScreen("start");
    });

    el.btnHint.addEventListener("click", useHint);
    el.btnFifty.addEventListener("click", useFiftyFifty);
    el.btnNextQuestion.addEventListener("click", nextQuestion);

    el.btnPrintDiploma.addEventListener("click", () => {
      window.print();
    });

    el.btnToggleReview.addEventListener("click", () => {
      const isHidden = el.reviewSection.classList.toggle("hidden");
      el.btnToggleReview.textContent = isHidden ? "📋 Przejrzyj odpowiedzi" : "▲ Ukryj odpowiedzi";
      if (!isHidden) {
        el.reviewSection.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });

    el.btnPlayAgain.addEventListener("click", () => {
      stopConfetti();
      showScreen("start");
    });

    el.btnNextQuote.addEventListener("click", () => {
      state.quoteIndex = (state.quoteIndex + 1) % DATA.quotes.length;
      renderResultQuote();
    });

    // Skróty klawiszowe do wygodnego prowadzenia lekcji na tablicy
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !el.modalQuotes.classList.contains("hidden")) {
        closeQuotesModal();
        return;
      }

      if (!el.screenQuiz.classList.contains("screen--active")) return;
      if (e.target && ["INPUT", "TEXTAREA"].includes(e.target.tagName)) return;

      const key = e.key.toLowerCase();
      if (!state.answered) {
        const map = { "1": 0, "2": 1, "3": 2, "4": 3, a: 0, b: 1, c: 2, d: 3 };
        if (key in map) {
          const idx = map[key];
          const btn = el.optionsGrid.querySelector(`.option-btn[data-index="${idx}"]`);
          if (btn && !btn.disabled) {
            e.preventDefault();
            handleAnswer(idx);
          }
        }
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        nextQuestion();
      }
    });
  }

  // ================= START APLIKACJI =================
  renderCategoryOverview();
  renderTeamInputs();
  bindEvents();
})();
