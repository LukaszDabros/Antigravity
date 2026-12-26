(() => {
  'use strict';

  const STORAGE_KEY = 'mikolajki_rozdanie_v1';

  const CATEGORY_META = {
    truth: { label: 'Prawda', emoji: '🗣️', className: 'cat-truth' },
    dare: { label: 'Wyzwanie', emoji: '🔥', className: 'cat-dare' },
    quiz: { label: 'Quiz', emoji: '🧠', className: 'cat-quiz' },
    riddle: { label: 'Zagadka', emoji: '🧩', className: 'cat-riddle' }
  };

  /**
   * 50 ręcznie przygotowanych zadań i pytań dla nastolatków (klasy 7-8 / liceum):
   * - 13 × Prawda
   * - 13 × Wyzwanie
   * - 12 × Quiz (A/B/C/D)
   * - 12 × Zagadka (matematyczna/logiczna, popkulturowa, osobista)
   */
  const TASK_BANK = [
    // ===================== PRAWDA (13) =====================
    {
      id: 't01',
      category: 'truth',
      emoji: '😬',
      question: 'Jaki był najgorszy prezent, jaki kiedykolwiek dostałeś/aś i jak zareagowałeś/aś?',
      note: 'Bądź szczery/a — liczy się dobra historia i reakcja na twarzy!'
    },
    {
      id: 't02',
      category: 'truth',
      emoji: '🕵️',
      question: 'Czy kiedykolwiek podglądałeś/aś albo macałeś/aś prezenty przed Wigilią? Przyznaj się, jak to zrobiłeś/aś!',
      note: 'Każdy choć raz potrząsał pudełkiem pod choinką…'
    },
    {
      id: 't03',
      category: 'truth',
      emoji: '♻️',
      question: 'Czy zdarzyło Ci się kiedyś przekazać nietrafiony prezent komuś innemu (tzw. regifting)? Co to było?',
      note: 'Bez obaw, na Mikołajkach wszystko zostaje w klasie!'
    },
    {
      id: 't04',
      category: 'truth',
      emoji: '🔇',
      question: 'Której świątecznej piosenki szczerze NIE znosisz, chociaż w grudniu leci wszędzie?',
      note: 'Możesz nawet podać powód — Mariah Carey i Wham! też się liczą.'
    },
    {
      id: 't05',
      category: 'truth',
      emoji: '🍽️',
      question: 'Opowiedz o najbardziej niezręcznej lub zabawnej sytuacji, jaka wydarzyła się podczas rodzinnej Wigilii.',
      note: 'Krótka, bezpieczna anegdota z rodzinnego stołu.'
    },
    {
      id: 't06',
      category: 'truth',
      emoji: '🎅',
      question: 'Która osoba z naszej klasy najlepiej sprawdziłaby się jako Święty Mikołaj w galerii handlowej i dlaczego?',
      note: 'Wskaż osobę i uzasadnij w jednym zdaniu!'
    },
    {
      id: 't07',
      category: 'truth',
      emoji: '🌟',
      question: 'Jaki był najlepszy prezent, jaki kiedykolwiek dostałeś/aś, i dlaczego zapamiętałeś/aś go na długo?',
      note: 'Może to być coś małego, co sprawiło mega radość.'
    },
    {
      id: 't08',
      category: 'truth',
      emoji: '🥟',
      question: 'Jakiej tradycyjnej potrawy wigilijnej nie możesz przełknąć i zawsze dyskretnie ją omijasz?',
      note: 'Karp, kutia, zupa grzybowa czy kompot z suszu?'
    },
    {
      id: 't09',
      category: 'truth',
      emoji: '📜',
      question: 'Gdyby Mikołaj sprawdził w tym roku Twój dziennik elektroniczny, za co najbardziej groziłaby Ci rózga?',
      note: 'Spóźnienia, nieprzygotowania czy gadanie na lekcji?'
    },
    {
      id: 't10',
      category: 'truth',
      emoji: '🤫',
      question: 'Ile miałeś/aś lat, kiedy odkryłeś/aś prawdę o Świętym Mikołaju i jak tajemnica wyszła na jaw?',
      note: 'Czy wujek miał za słabo przyklejoną brodę?'
    },
    {
      id: 't11',
      category: 'truth',
      emoji: '🎬',
      question: 'Jaki świąteczny film oglądasz co roku albo znasz prawie na pamięć, nawet jeśli udajesz, że to cringe?',
      note: 'Kevin, Grinch, Listy do M., a może świąteczna bajka?'
    },
    {
      id: 't12',
      category: 'truth',
      emoji: '⏰',
      question: 'Jaki jest Twój życiowy rekord kupowania prezentu na absolutnie ostatnią chwilę?',
      note: 'Przyznaj się, czy zdarzyło się 24 grudnia o 13:55!'
    },
    {
      id: 't13',
      category: 'truth',
      emoji: '🧸',
      question: 'O jakim prezencie marzyłeś/aś jako dziecko, ale nigdy go nie dostałeś/aś?',
      note: 'Kto wie, może w przyszłości sam/a go sobie kupisz!'
    },

    // ===================== WYZWANIE (13) =====================
    {
      id: 'd01',
      category: 'dare',
      emoji: '📱',
      question: 'Zadzwoń do wybranej osoby z rodziny (lub nagraj jej głosówkę) i złóż życzenia świąteczne, używając młodzieżowego slangu (np. sigma, rel, cringe, slay, aura).',
      note: 'Użyj przynajmniej 3 młodzieżowych słów — klasa sprawdza!',
      timerSeconds: 45
    },
    {
      id: 'd02',
      category: 'dare',
      emoji: '🚫',
      question: 'Złóż klasie 20-sekundowe życzenia świąteczne, NIE używając słów: „święta”, „Mikołaj”, „prezent” ani „choinka”!',
      note: 'Jeśli powiesz zakazane słowo, zaczynasz zdanie od nowa!',
      timerSeconds: 25
    },
    {
      id: 'd03',
      category: 'dare',
      emoji: '🎤',
      question: 'Wyrecytuj pierwszą zwrotkę dowolnej kolędy albo „Last Christmas” jak dramatyczny aktor filmowy lub raper!',
      note: 'Klasa może wystukać prosty bit na ławkach.',
      timerSeconds: 30
    },
    {
      id: 'd04',
      category: 'dare',
      emoji: '🎭',
      question: 'Świąteczne kalambury bez słów! Pokaż klasie hasło: „Ubieranie choinki, gdy kot atakuje bombki”.',
      note: 'Zero mówienia — klasa musi odgadnąć, zanim skończy się czas!',
      timerSeconds: 45
    },
    {
      id: 'd05',
      category: 'dare',
      emoji: '💛',
      question: 'Wymyśl w 25 sekund oryginalny, miły świąteczny komplement dla trzech osób siedzących najbliżej Ciebie.',
      note: 'Każdy komplement musi być inny i konkretny!',
      timerSeconds: 25
    },
    {
      id: 'd06',
      category: 'dare',
      emoji: '🎄',
      question: 'Stojąc na jednej nodze z rękami w górze jak choinka, wymień 8 rzeczy kojarzących się z zimą i świętami.',
      note: 'Nie opuszczaj nogi, dopóki nie skończysz!',
      timerSeconds: 25
    },
    {
      id: 'd07',
      category: 'dare',
      emoji: '🧣',
      question: 'Przejdź się środkiem klasy jak model/ka na pokazie mody, prezentując „niewidzialny najbrzydszy sweter świąteczny” i opisz go w 2 zdaniach.',
      note: 'Liczy się pewność siebie i świetna poza na końcu wybiegu!',
      timerSeconds: 30
    },
    {
      id: 'd08',
      category: 'dare',
      emoji: '🧦',
      question: 'Sprzedaj klasie zwykłą parę skarpetek jako najbardziej luksusowy prezent roku — w stylu reklamy z telezakupów!',
      note: 'Dodaj chwytliwe hasło reklamowe i „cenę promocyjną”!',
      timerSeconds: 30
    },
    {
      id: 'd09',
      category: 'dare',
      emoji: '🔤',
      question: 'Wymień 6 świątecznych lub zimowych słów zaczynających się na litery: P, R, E, Z, N, T!',
      note: 'Jedna litera = jedno słowo. Zegar tyka!',
      timerSeconds: 35
    },
    {
      id: 'd10',
      category: 'dare',
      emoji: '🥕',
      question: 'Odegraj w zwolnionym tempie (slow-motion) reakcję osoby, która otwiera wymarzony prezent… a w środku znajduje jedną marchewkę.',
      note: 'Pokaż najpierw zachwyt, a potem próbę ukrycia szoku!',
      timerSeconds: 25
    },
    {
      id: 'd11',
      category: 'dare',
      emoji: '🎵',
      question: 'Zanuć (bez słów, samo „la-la-la” lub „mhm”) melodię znanej świątecznej piosenki, aż ktoś z klasy zgadnie tytuł!',
      note: 'Nie wolno śpiewać tekstu ani pokazywać tytułu.',
      timerSeconds: 40
    },
    {
      id: 'd12',
      category: 'dare',
      emoji: '📖',
      question: 'Wymyśl na poczekaniu krótką świąteczną historię (3–4 zdania), w której pojawią się słowa: „pierogi”, „Wi-Fi” oraz „renifer”.',
      note: 'Im bardziej absurdalna fabuła, tym lepiej!',
      timerSeconds: 35
    },
    {
      id: 'd13',
      category: 'dare',
      emoji: '📺',
      question: 'Złóż całej klasie świąteczne życzenia w stylu komentatora meczu finałowego albo prezentera wiadomości o 19:30!',
      note: 'Pełna powaga albo maksymalne emocje jak przy golu w 90. minucie!',
      timerSeconds: 30
    },

    // ===================== QUIZ A/B/C/D (12) =====================
    {
      id: 'q01',
      category: 'quiz',
      emoji: '✈️',
      question: 'Dokąd poleciała rodzina McCallisterów w pierwszej części „Kevina samego w domu”, zostawiając Kevina w Chicago?',
      options: ['Do Londynu', 'Do Paryża', 'Do Rzymu', 'Do Nowego Jorku'],
      correctIndex: 1,
      explanation: 'W pierwszej części (1990) lecieli do Paryża. Dopiero w drugiej części Kevin poleciał sam do Nowego Jorku!'
    },
    {
      id: 'q02',
      category: 'quiz',
      emoji: '🍗',
      question: 'W którym kraju ogromną, popularną tradycją świąteczną jest zamawianie kubełka kurczaków z KFC na Wigilię?',
      options: ['W USA', 'W Wielkiej Brytanii', 'W Japonii', 'W Australii'],
      correctIndex: 2,
      explanation: 'W Japonii kolejki i rezerwacje w KFC na święta robi się z kilkutygodniowym wyprzedzeniem — tradycja zaczęła się od kampanii w 1974 r.!'
    },
    {
      id: 'q03',
      category: 'quiz',
      emoji: '🦌',
      question: 'Ile reniferów (łącznie z Rudolfem Czerwononosym) tradycyjnie ciągnie sanie Świętego Mikołaja?',
      options: ['6', '8', '9', '12'],
      correctIndex: 2,
      explanation: 'Jest ich 9: Dasher, Dancer, Prancer, Vixen, Comet, Cupid, Donner, Blitzen oraz Rudolf!'
    },
    {
      id: 'q04',
      category: 'quiz',
      emoji: '💿',
      question: 'W którym roku miała premierę kultowa piosenka „Last Christmas” duetu Wham!?',
      options: ['1979', '1984', '1991', '1997'],
      correctIndex: 1,
      explanation: '„Last Christmas” ukazało się w grudniu 1984 roku i od ponad 40 lat wraca co roku na listy przebojów!'
    },
    {
      id: 'q05',
      category: 'quiz',
      emoji: '⚡',
      question: 'Jaki magiczny prezent dostał Harry Potter w swoje pierwsze Boże Narodzenie w Hogwarcie?',
      options: ['Miotłę Nimbus 2000', 'Mapę Huncwotów', 'Pelerynę niewidkę', 'Zmieniacz czasu'],
      correctIndex: 2,
      explanation: 'Pelerynę niewidkę przekazał mu anonimowo Albus Dumbledore — wcześniej należała do taty Harry’ego.'
    },
    {
      id: 'q06',
      category: 'quiz',
      emoji: '🐶',
      question: 'Jak ma na imię wierny pies Grincha, któremu Grinch przywiązuje poroże renifera?',
      options: ['Rex', 'Max', 'Milo', 'Toby'],
      correctIndex: 1,
      explanation: 'Pies Grincha to Max — wierny towarzysz z jaskini na górze Crumpit!'
    },
    {
      id: 'q07',
      category: 'quiz',
      emoji: '📚',
      question: 'Na czym polega islandzka tradycja „Jólabókaflóð” obchodzona w wieczór wigilijny?',
      options: [
        'Na zimowej kąpieli w oceanie',
        'Na wręczaniu sobie książek i czytaniu ich przy czekoladzie',
        'Na budowaniu gigantycznych igloo',
        'Na wyścigach psich zaprzęgów'
      ],
      correctIndex: 1,
      explanation: '„Jólabókaflóð” to dosłownie „świąteczna powódź książek” — Islandczycy dostają książki w Wigilię i czytają je cały wieczór.'
    },
    {
      id: 'q08',
      category: 'quiz',
      emoji: '🌲',
      question: 'Który kraj od 1947 roku co roku przekazuje w prezencie wielką choinkę na Trafalgar Square w Londynie?',
      options: ['Szwecja', 'Kanada', 'Norwegia', 'Finlandia'],
      correctIndex: 2,
      explanation: 'To coroczne podziękowanie Norwegii dla Wielkiej Brytanii za wsparcie podczas II wojny światowej.'
    },
    {
      id: 'q09',
      category: 'quiz',
      emoji: '🍰',
      question: 'Jak nazywa się słynne włoskie ciasto świąteczne z bakaliami w kształcie wysokiej kopuły?',
      options: ['Tiramisu', 'Panettone', 'Cannoli', 'Focaccia'],
      correctIndex: 1,
      explanation: 'Panettone pochodzi z Mediolanu i jest włoskim symbolem Bożego Narodzenia.'
    },
    {
      id: 'q10',
      category: 'quiz',
      emoji: '🎙️',
      question: 'W którym roku wyszedł świąteczny megahit Mariah Carey „All I Want for Christmas Is You”?',
      options: ['1989', '1994', '2000', '2005'],
      correctIndex: 1,
      explanation: 'Piosenka miała premierę w 1994 roku i do dziś bije rekordy odtworzeń każdego grudnia!'
    },
    {
      id: 'q11',
      category: 'quiz',
      emoji: '⭐',
      question: 'Z jakiego kraju wywodzi się XVI-wieczna tradycja ubierania świątecznej choinki?',
      options: ['Z USA', 'Z Niemiec', 'Z Francji', 'Z Hiszpanii'],
      correctIndex: 1,
      explanation: 'Zwyczaj narodził się w XVI wieku na terenie dzisiejszych Niemiec (m.in. w Alzacji), a później rozprzestrzenił po świecie.'
    },
    {
      id: 'q12',
      category: 'quiz',
      emoji: '🔔',
      question: 'Jaki pierwszy prezent świąteczny wybiera główny bohater filmu „Ekspres Polarny” od Świętego Mikołaja?',
      options: ['Złoty bilet', 'Srebrny dzwoneczek z sań', 'Drewnianą kolejkę', 'Magiczny kompas'],
      correctIndex: 1,
      explanation: 'Srebrny dzwoneczek z sań Mikołaja słyszą tylko ci, którzy wciąż wierzą w magię świąt.'
    },

    // ===================== ZAGADKA (12) =====================
    {
      id: 'r01',
      category: 'riddle',
      subtype: 'Matematyczna / logiczna',
      emoji: '📱',
      question: 'Rok premiery pierwszego iPhone’a minus liczba miesięcy w roku — podaj wynik (albo pierwsze dwie cyfry!).',
      acceptedAnswers: ['19', '1995'],
      hint: 'Pierwszy iPhone zadebiutował w 2007 roku. Odejmij 12 miesięcy!',
      answerText: '2007 − 12 = 1995 (pierwsze dwie cyfry to 19).'
    },
    {
      id: 'r02',
      category: 'riddle',
      subtype: 'Popkulturowa',
      emoji: '📺',
      question: 'Liczba sezonów Twojego ulubionego serialu pomnożona przez 2 — podaj tytuł serialu i policz wynik w 10 sekund!',
      hint: 'Np. Stranger Things (5 × 2 = 10) albo Wednesday (2 × 2 = 4). Klasa sprawdza mnożenie!',
      answerText: 'Zadanie otwarte — liczy się podanie tytułu i poprawny wynik mnożenia!',
      timerSeconds: 10
    },
    {
      id: 'r03',
      category: 'riddle',
      subtype: 'Osobista',
      emoji: '🎂',
      question: 'Dzień urodzin Twojego najlepszego przyjaciela lub przyjaciółki — podaj dokładną datę bez sprawdzania w telefonie!',
      hint: 'Możesz dodać imię przyjaciela — jeśli jest w klasie, od razu potwierdzi!',
      answerText: 'Weryfikacja na żywo przez klasę (albo najlepszego przyjaciela 😉).'
    },
    {
      id: 'r04',
      category: 'riddle',
      subtype: 'Matematyczna / logiczna',
      emoji: '📅',
      question: 'Ile dokładnie dni dzieli Mikołajki (6 grudnia) od Wigilii (24 grudnia)?',
      acceptedAnswers: ['18', '18 dni'],
      hint: 'Wystarczy policzyć prostą różnicę: 24 minus 6.',
      answerText: '24 − 6 = 18 dni.'
    },
    {
      id: 'r05',
      category: 'riddle',
      subtype: 'Matematyczna / logiczna',
      emoji: '🎒',
      question: 'Mikołaj ma w worku 12 prezentów. Wszystkie oprócz 5 wypadły mu na śnieg. Ile prezentów zostało w worku?',
      acceptedAnswers: ['5', 'pięć', '5 prezentów'],
      hint: 'Przeczytaj bardzo uważnie słowo „oprócz” — nie odejmuj na siłę!',
      answerText: 'Zostało 5 prezentów (skoro wypadły wszystkie oprócz 5).'
    },
    {
      id: 'r06',
      category: 'riddle',
      subtype: 'Matematyczna / logiczna',
      emoji: '🐱',
      question: 'Na choince wisi 10 bombek. Każda z 3 osób wiesza jeszcze po 2, a potem kot strąca dokładnie połowę wszystkich bombek. Ile bombek zostało?',
      acceptedAnswers: ['8', 'osiem', '8 bombek'],
      hint: 'Najpierw oblicz 10 + (3 × 2), a potem podziel wynik przez 2.',
      answerText: '(10 + 6) ÷ 2 = 8 bombek.'
    },
    {
      id: 'r07',
      category: 'riddle',
      subtype: 'Matematyczna / logiczna',
      emoji: '🗓️',
      question: 'Ile miesięcy w roku ma 28 dni?',
      acceptedAnswers: ['12', 'wszystkie', 'dwanaście', 'wszystkie 12', 'każdy'],
      hint: 'Uwaga: w pytaniu nie ma słowa „tylko”!',
      answerText: 'Wszystkie 12 miesięcy — każdy miesiąc ma co najmniej 28 dni!'
    },
    {
      id: 'r08',
      category: 'riddle',
      subtype: 'Popkulturowa',
      emoji: '🏠',
      question: 'Liczba części „Kevina samego w domu” z Macaulayem Culkinem pomnożona przez tradycyjną liczbę potraw wigilijnych. Jaka to liczba?',
      acceptedAnswers: ['24'],
      hint: 'Macaulay Culkin zagrał w 2 częściach, a potraw na Wigilii jest tradycyjnie 12.',
      answerText: '2 × 12 = 24 (dokładnie jak dzień Wigilii!).'
    },
    {
      id: 'r09',
      category: 'riddle',
      subtype: 'Matematyczna / logiczna',
      emoji: '🕯️',
      question: 'Na wigilijnym stole paliło się 7 świeczek. Dwie zdmuchnąłeś/aś przed wyjściem z pokoju. Ile świeczek zostanie na stole następnego ranka?',
      acceptedAnswers: ['2', 'dwie', '2 świeczki'],
      hint: 'Pomyśl, co stanie się przez całą noc z 5 świeczkami, które nadal się paliły…',
      answerText: 'Zostaną 2 świeczki — te 5 zapalonych wypali się do końca!'
    },
    {
      id: 'r10',
      category: 'riddle',
      subtype: 'Popkulturowa',
      emoji: '⛏️',
      question: 'Ile bloków mieści się w jednym pełnym stacku w Minecrafcie minus liczba miesięcy w roku?',
      acceptedAnswers: ['52'],
      hint: 'Pełny stack w Minecrafcie to 64 bloki. Odejmij 12!',
      answerText: '64 − 12 = 52.'
    },
    {
      id: 'r11',
      category: 'riddle',
      subtype: 'Matematyczna / logiczna',
      emoji: '🧮',
      question: 'Zsumuj wszystkie cyfry daty Wigilii w zapisie 24.12 (czyli 2 + 4 + 1 + 2), a potem podnieś wynik do kwadratu. Ile wyszło?',
      acceptedAnswers: ['81'],
      hint: '2 + 4 + 1 + 2 = 9. Podnieś 9 do kwadratu (9 × 9).',
      answerText: '9² = 81.'
    },
    {
      id: 'r12',
      category: 'riddle',
      subtype: 'Osobista',
      emoji: '🏫',
      question: 'Zagadka klasowa: podaj z pamięci dokładną liczbę osób w naszej klasie oraz ulubiony tekst lub znak rozpoznawczy naszego wychowawcy!',
      hint: 'Nie licz palcem po ławkach — strzelaj z głowy, a klasa oceni!',
      answerText: 'Weryfikacja na żywo przez całą klasę!'
    }
  ];

  // =========================================================================
  // STATE
  // =========================================================================
  let state = {
    order: [],       // Array of 50 task IDs mapped to numbers 1..50
    completed: [],   // Array of completed slot numbers (1..50)
    mysteryMode: true
  };

  let activeBoardFilter = 'all';
  let activeCatalogFilter = 'all';
  let catalogSpoilersVisible = false;
  let activeSlotNumber = null; // 1..50 currently open in modal
  let isRouletteRunning = false;

  // Timer state
  let timerTotal = 0;
  let timerRemaining = 0;
  let timerInterval = null;

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  const els = {
    hdrCompleted: $('hdrCompleted'),
    hdrTotal: $('hdrTotal'),
    hdrRemaining: $('hdrRemaining'),
    doneCount: $('doneCount'),
    totalCount: $('totalCount'),
    remTruth: $('remTruth'),
    remDare: $('remDare'),
    remQuiz: $('remQuiz'),
    remRiddle: $('remRiddle'),
    progressFill: $('progressFill'),
    mysteryModeToggle: $('mysteryModeToggle'),
    categoryLegend: $('categoryLegend'),
    giftBoardGrid: $('giftBoardGrid'),
    allCompletedBanner: $('allCompletedBanner'),
    randomTileBtn: $('randomTileBtn'),
    shuffleBoardBtn: $('shuffleBoardBtn'),
    resetBoardBtn: $('resetBoardBtn'),
    bannerResetBtn: $('bannerResetBtn'),

    // Category tab
    pickCatTruth: $('pickCatTruth'),
    pickCatDare: $('pickCatDare'),
    pickCatQuiz: $('pickCatQuiz'),
    pickCatRiddle: $('pickCatRiddle'),
    catCountTruth: $('catCountTruth'),
    catCountDare: $('catCountDare'),
    catCountQuiz: $('catCountQuiz'),
    catCountRiddle: $('catCountRiddle'),
    pickAnyCategoryBtn: $('pickAnyCategoryBtn'),

    // Catalog tab
    toggleCatalogSpoilersBtn: $('toggleCatalogSpoilersBtn'),
    printTasksBtn: $('printTasksBtn'),
    catalogShuffleBtn: $('catalogShuffleBtn'),
    catalogSpoilerNotice: $('catalogSpoilerNotice'),
    catalogList: $('catalogList'),

    // Modal
    taskModal: $('taskModal'),
    modalNumberBadge: $('modalNumberBadge'),
    modalCategoryBadge: $('modalCategoryBadge'),
    modalSubtypeBadge: $('modalSubtypeBadge'),
    modalHeroEmoji: $('modalHeroEmoji'),
    taskModalTitle: $('taskModalTitle'),
    modalExtraNote: $('modalExtraNote'),
    modalQuizArea: $('modalQuizArea'),
    modalQuizOptions: $('modalQuizOptions'),
    modalQuizFeedback: $('modalQuizFeedback'),
    modalRiddleArea: $('modalRiddleArea'),
    riddleCheckForm: $('riddleCheckForm'),
    riddleAnswerInput: $('riddleAnswerInput'),
    modalRiddleFeedback: $('modalRiddleFeedback'),
    showHintBtn: $('showHintBtn'),
    revealAnswerBtn: $('revealAnswerBtn'),
    modalHintBox: $('modalHintBox'),
    modalAnswerBox: $('modalAnswerBox'),
    modalTimerArea: $('modalTimerArea'),
    timerValue: $('timerValue'),
    timerStartBtn: $('timerStartBtn'),
    timerResetBtn: $('timerResetBtn'),
    swapTaskBtn: $('swapTaskBtn'),
    undoDoneBtn: $('undoDoneBtn'),
    cancelTaskBtn: $('cancelTaskBtn'),
    completeTaskBtn: $('completeTaskBtn'),
    closeTaskModal: $('closeTaskModal'),

    toast: $('toast'),
    printArea: $('printArea'),
    confettiCanvas: $('confettiCanvas')
  };

  // =========================================================================
  // UTILITIES
  // =========================================================================
  function cryptoRandomInt(maxExclusive) {
    if (maxExclusive <= 1) return 0;
    const arr = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive;
    let rand = 0;
    do {
      crypto.getRandomValues(arr);
      rand = arr[0];
    } while (rand >= limit);
    return rand % maxExclusive;
  }

  function shuffleArray(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = cryptoRandomInt(i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function pad2(num) {
    return String(num).padStart(2, '0');
  }

  function formatTimer(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${pad2(m)}:${pad2(s)}`;
  }

  function normalizeAnswer(str) {
    return String(str || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  }

  function getTaskById(id) {
    return TASK_BANK.find((t) => t.id === id) || TASK_BANK[0];
  }

  function getTaskForSlot(slotNum) {
    const id = state.order[slotNum - 1];
    return getTaskById(id);
  }

  function isSlotCompleted(slotNum) {
    return state.completed.includes(slotNum);
  }

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('show');
    }, 2600);
  }

  // =========================================================================
  // PERSISTENCE
  // =========================================================================
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function loadState() {
    const validIds = new Set(TASK_BANK.map((t) => t.id));
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          Array.isArray(parsed.order) &&
          parsed.order.length === TASK_BANK.length &&
          parsed.order.every((id) => validIds.has(id)) &&
          new Set(parsed.order).size === TASK_BANK.length
        ) {
          state.order = parsed.order;
          state.completed = Array.isArray(parsed.completed)
            ? parsed.completed.filter((n) => Number.isInteger(n) && n >= 1 && n <= TASK_BANK.length)
            : [];
          state.mysteryMode = parsed.mysteryMode !== false;
          return;
        }
      }
    } catch {
      // Fall back to fresh state
    }

    state.order = shuffleArray(TASK_BANK.map((t) => t.id));
    state.completed = [];
    state.mysteryMode = true;
    saveState();
  }

  // =========================================================================
  // RENDERING
  // =========================================================================
  function getCategoryRemainingCounts() {
    const counts = { truth: 0, dare: 0, quiz: 0, riddle: 0 };
    for (let slot = 1; slot <= state.order.length; slot++) {
      if (!isSlotCompleted(slot)) {
        const task = getTaskForSlot(slot);
        counts[task.category]++;
      }
    }
    return counts;
  }

  function getAvailableSlots(category = null) {
    const slots = [];
    for (let slot = 1; slot <= state.order.length; slot++) {
      if (isSlotCompleted(slot)) continue;
      if (category && getTaskForSlot(slot).category !== category) continue;
      slots.push(slot);
    }
    return slots;
  }

  function renderStats() {
    const total = state.order.length;
    const done = state.completed.length;
    const remaining = total - done;
    const counts = getCategoryRemainingCounts();

    els.hdrCompleted.textContent = String(done);
    els.hdrTotal.textContent = String(total);
    els.hdrRemaining.textContent = String(remaining);

    els.doneCount.textContent = String(done);
    els.totalCount.textContent = String(total);
    els.remTruth.textContent = String(counts.truth);
    els.remDare.textContent = String(counts.dare);
    els.remQuiz.textContent = String(counts.quiz);
    els.remRiddle.textContent = String(counts.riddle);

    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    els.progressFill.style.width = `${pct}%`;

    els.mysteryModeToggle.checked = state.mysteryMode;
    els.categoryLegend.hidden = state.mysteryMode;

    els.randomTileBtn.disabled = remaining === 0 || isRouletteRunning;
    els.allCompletedBanner.hidden = remaining > 0;

    // Update Category Picker Cards
    const updateCatCard = (btn, countEl, count) => {
      countEl.textContent = count === 1 ? '1 wolne' : `${count} wolnych`;
      btn.disabled = count === 0;
    };
    updateCatCard(els.pickCatTruth, els.catCountTruth, counts.truth);
    updateCatCard(els.pickCatDare, els.catCountDare, counts.dare);
    updateCatCard(els.pickCatQuiz, els.catCountQuiz, counts.quiz);
    updateCatCard(els.pickCatRiddle, els.catCountRiddle, counts.riddle);
    els.pickAnyCategoryBtn.disabled = remaining === 0;
  }

  function renderBoard() {
    els.giftBoardGrid.innerHTML = '';
    const fragment = document.createDocumentFragment();

    for (let slot = 1; slot <= state.order.length; slot++) {
      const done = isSlotCompleted(slot);
      if (activeBoardFilter === 'available' && done) continue;
      if (activeBoardFilter === 'done' && !done) continue;

      const task = getTaskForSlot(slot);
      const meta = CATEGORY_META[task.category];

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gift-tile';
      btn.dataset.slot = String(slot);

      if (done) {
        btn.classList.add('is-done');
      } else if (!state.mysteryMode) {
        btn.classList.add('show-cat', meta.className);
      }

      const icon = done ? '✅' : state.mysteryMode ? '🎁' : meta.emoji;
      const tag = done ? 'Wydany' : state.mysteryMode ? 'Tajny los' : meta.label;

      btn.setAttribute(
        'aria-label',
        `Numerek ${slot}, ${done ? 'zadanie wykonane' : state.mysteryMode ? 'tajne zadanie' : meta.label}`
      );

      btn.innerHTML = `
        <span class="gift-tile-icon" aria-hidden="true">${icon}</span>
        <span class="gift-tile-num">#${pad2(slot)}</span>
        <span class="gift-tile-tag">${tag}</span>
      `;

      btn.addEventListener('click', () => {
        if (isRouletteRunning) return;
        openTaskModal(slot);
      });

      fragment.appendChild(btn);
    }

    if (fragment.childNodes.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.style.gridColumn = '1 / -1';
      empty.style.textAlign = 'center';
      empty.style.padding = '22px 0';
      empty.textContent =
        activeBoardFilter === 'done'
          ? 'Żaden prezent nie został jeszcze oznaczony jako wydany.'
          : 'Brak wolnych numerków w tym widoku.';
      fragment.appendChild(empty);
    }

    els.giftBoardGrid.appendChild(fragment);
  }

  function renderCatalog() {
    els.catalogList.innerHTML = '';
    els.catalogList.classList.toggle('is-spoiler-hidden', !catalogSpoilersVisible);
    els.catalogSpoilerNotice.hidden = catalogSpoilersVisible;
    els.toggleCatalogSpoilersBtn.textContent = catalogSpoilersVisible
      ? '🙈 Ukryj treści zadań'
      : '👁️ Pokaż treści zadań';

    const fragment = document.createDocumentFragment();

    for (let slot = 1; slot <= state.order.length; slot++) {
      const task = getTaskForSlot(slot);
      if (activeCatalogFilter !== 'all' && task.category !== activeCatalogFilter) continue;

      const meta = CATEGORY_META[task.category];
      const done = isSlotCompleted(slot);

      const card = document.createElement('div');
      card.className = `catalog-item${done ? ' is-done' : ''}`;

      let answerSummary = '';
      if (task.category === 'quiz') {
        answerSummary = `Odpowiedź: ${task.options[task.correctIndex]}`;
      } else if (task.category === 'riddle' && task.answerText) {
        answerSummary = `Rozwiązanie: ${task.answerText}`;
      }

      card.innerHTML = `
        <div class="catalog-item-top">
          <div class="catalog-item-left">
            <span class="catalog-num">#${pad2(slot)}</span>
            <span class="cat-dot ${meta.className}">${meta.emoji} ${meta.label}</span>
            ${done ? '<span class="env-status-pill">✅ Wydany</span>' : ''}
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-open-slot="${slot}">Otwórz</button>
        </div>
        <p class="catalog-text">${escapeHtml(task.question)}</p>
        ${answerSummary ? `<span class="catalog-answer-preview">${escapeHtml(answerSummary)}</span>` : ''}
      `;

      card.querySelector('[data-open-slot]').addEventListener('click', () => {
        openTaskModal(slot);
      });

      fragment.appendChild(card);
    }

    els.catalogList.appendChild(fragment);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderAll() {
    renderStats();
    renderBoard();
    renderCatalog();
  }

  // =========================================================================
  // ROULETTE RANDOM DRAW
  // =========================================================================
  function runRouletteDraw() {
    const available = getAvailableSlots();
    if (available.length === 0 || isRouletteRunning) return;

    // Ensure available tiles are visible on screen
    if (activeBoardFilter === 'done') {
      setBoardFilter('all');
    }

    isRouletteRunning = true;
    els.randomTileBtn.disabled = true;

    const targetSlot = available[cryptoRandomInt(available.length)];
    const tileMap = new Map();
    els.giftBoardGrid.querySelectorAll('.gift-tile').forEach((el) => {
      tileMap.set(Number(el.dataset.slot), el);
    });

    const totalSteps = Math.min(18, Math.max(8, available.length));
    let step = 0;
    let lastHighlighted = null;

    const tick = () => {
      if (lastHighlighted) {
        lastHighlighted.classList.remove('is-roulette');
      }

      step++;
      const currentSlot =
        step >= totalSteps
          ? targetSlot
          : available[cryptoRandomInt(available.length)];

      const tileEl = tileMap.get(currentSlot);
      if (tileEl) {
        tileEl.classList.add('is-roulette');
        lastHighlighted = tileEl;
      }

      if (step >= totalSteps) {
        setTimeout(() => {
          if (lastHighlighted) lastHighlighted.classList.remove('is-roulette');
          isRouletteRunning = false;
          renderStats();
          openTaskModal(targetSlot);
        }, 380);
      } else {
        const delay = 55 + step * 14;
        setTimeout(tick, delay);
      }
    };

    tick();
  }

  function drawFromCategory(category) {
    const available = getAvailableSlots(category);
    if (available.length === 0) {
      showToast('W tej kategorii wszystkie zadania zostały już wykorzystane!');
      return;
    }
    const chosenSlot = available[cryptoRandomInt(available.length)];
    openTaskModal(chosenSlot);
  }

  // =========================================================================
  // TASK MODAL + INTERACTIVE MECHANICS
  // =========================================================================
  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function setupTimer(seconds) {
    stopTimer();
    if (!seconds || seconds <= 0) {
      els.modalTimerArea.hidden = true;
      return;
    }
    timerTotal = seconds;
    timerRemaining = seconds;
    els.modalTimerArea.hidden = false;
    els.timerValue.textContent = formatTimer(timerRemaining);
    els.timerValue.classList.remove('is-zero');
    els.timerStartBtn.textContent = '▶️ Start';
  }

  function toggleTimer() {
    if (timerInterval) {
      stopTimer();
      els.timerStartBtn.textContent = '▶️ Wznów';
      return;
    }
    if (timerRemaining <= 0) {
      timerRemaining = timerTotal;
      els.timerValue.classList.remove('is-zero');
    }
    els.timerStartBtn.textContent = '⏸️ Pauza';
    timerInterval = setInterval(() => {
      timerRemaining--;
      els.timerValue.textContent = formatTimer(Math.max(0, timerRemaining));
      if (timerRemaining <= 0) {
        stopTimer();
        els.timerValue.classList.add('is-zero');
        els.timerStartBtn.textContent = '▶️ Od nowa';
        showToast('⏰ Czas minął!');
      }
    }, 1000);
  }

  function openTaskModal(slotNum) {
    activeSlotNumber = slotNum;
    const task = getTaskForSlot(slotNum);
    const meta = CATEGORY_META[task.category];
    const done = isSlotCompleted(slotNum);

    // Header badges
    els.modalNumberBadge.textContent = `Numerek #${pad2(slotNum)}`;
    els.modalCategoryBadge.textContent = `${meta.emoji} ${meta.label}`;
    els.modalCategoryBadge.className = `task-cat-pill ${meta.className}`;

    if (task.subtype) {
      els.modalSubtypeBadge.textContent = task.subtype;
      els.modalSubtypeBadge.hidden = false;
    } else {
      els.modalSubtypeBadge.hidden = true;
    }

    // Hero & question
    els.modalHeroEmoji.textContent = task.emoji || meta.emoji;
    els.taskModalTitle.textContent = task.question;

    if (task.note) {
      els.modalExtraNote.textContent = task.note;
      els.modalExtraNote.hidden = false;
    } else {
      els.modalExtraNote.hidden = true;
    }

    // Reset category-specific areas
    els.modalQuizArea.hidden = true;
    els.modalQuizFeedback.hidden = true;
    els.modalRiddleArea.hidden = true;
    els.modalRiddleFeedback.hidden = true;
    els.modalHintBox.hidden = true;
    els.modalAnswerBox.hidden = true;
    els.riddleAnswerInput.value = '';

    // QUIZ UI
    if (task.category === 'quiz') {
      els.modalQuizArea.hidden = false;
      els.modalQuizOptions.innerHTML = '';
      const letters = ['A', 'B', 'C', 'D'];

      task.options.forEach((optText, idx) => {
        const optBtn = document.createElement('button');
        optBtn.type = 'button';
        optBtn.className = 'quiz-opt-btn';
        optBtn.innerHTML = `
          <span class="quiz-opt-letter">${letters[idx]}</span>
          <span>${escapeHtml(optText)}</span>
        `;
        optBtn.addEventListener('click', () => handleQuizChoice(task, idx, optBtn));
        els.modalQuizOptions.appendChild(optBtn);
      });
    }

    // RIDDLE UI
    if (task.category === 'riddle') {
      els.modalRiddleArea.hidden = false;
      const hasCheckable = Array.isArray(task.acceptedAnswers) && task.acceptedAnswers.length > 0;
      els.riddleCheckForm.hidden = !hasCheckable;

      if (task.hint) {
        els.showHintBtn.hidden = false;
        els.modalHintBox.textContent = `💡 Podpowiedź: ${task.hint}`;
      } else {
        els.showHintBtn.hidden = true;
      }

      if (task.answerText) {
        els.revealAnswerBtn.hidden = false;
        els.modalAnswerBox.textContent = `✅ Rozwiązanie: ${task.answerText}`;
      } else {
        els.revealAnswerBtn.hidden = true;
      }
    }

    // TIMER UI
    setupTimer(task.timerSeconds || 0);

    // Footer buttons
    const otherAvailable = getAvailableSlots().filter((s) => s !== slotNum);
    els.swapTaskBtn.hidden = done || otherAvailable.length === 0;
    els.undoDoneBtn.hidden = !done;
    els.completeTaskBtn.hidden = done;

    els.taskModal.hidden = false;
    document.body.style.overflow = 'hidden';

    if (task.category === 'riddle' && !els.riddleCheckForm.hidden) {
      setTimeout(() => els.riddleAnswerInput.focus(), 80);
    }
  }

  function handleQuizChoice(task, chosenIdx, clickedBtn) {
    const allBtns = Array.from(els.modalQuizOptions.querySelectorAll('.quiz-opt-btn'));
    const isCorrect = chosenIdx === task.correctIndex;

    if (isCorrect) {
      allBtns.forEach((b, i) => {
        b.disabled = true;
        if (i === task.correctIndex) b.classList.add('is-correct');
      });
      els.modalQuizFeedback.className = 'task-feedback is-success';
      els.modalQuizFeedback.textContent = `🎉 Brawo! Poprawna odpowiedź! ${task.explanation || ''}`;
      els.modalQuizFeedback.hidden = false;
      fireConfetti(45);
    } else {
      clickedBtn.classList.add('is-wrong');
      clickedBtn.disabled = true;
      els.modalQuizFeedback.className = 'task-feedback is-error';
      els.modalQuizFeedback.textContent = '😅 Prawie! Spróbuj jeszcze raz albo poproś klasę o podpowiedź.';
      els.modalQuizFeedback.hidden = false;
    }
  }

  function handleRiddleCheck(e) {
    e.preventDefault();
    if (activeSlotNumber === null) return;
    const task = getTaskForSlot(activeSlotNumber);
    if (!task.acceptedAnswers) return;

    const input = normalizeAnswer(els.riddleAnswerInput.value);
    if (!input) {
      els.modalRiddleFeedback.className = 'task-feedback is-error';
      els.modalRiddleFeedback.textContent = 'Wpisz swoją odpowiedź przed sprawdzeniem.';
      els.modalRiddleFeedback.hidden = false;
      return;
    }

    const matched = task.acceptedAnswers.some((ans) => normalizeAnswer(ans) === input);
    if (matched) {
      els.modalRiddleFeedback.className = 'task-feedback is-success';
      els.modalRiddleFeedback.textContent = `🎉 Strzał w dziesiątkę! ${task.answerText}`;
      els.modalRiddleFeedback.hidden = false;
      els.modalAnswerBox.hidden = true;
      fireConfetti(45);
    } else {
      els.modalRiddleFeedback.className = 'task-feedback is-error';
      els.modalRiddleFeedback.textContent = '🤔 Jeszcze nie to! Możesz spróbować ponownie lub użyć podpowiedzi.';
      els.modalRiddleFeedback.hidden = false;
    }
  }

  function closeTaskModal() {
    stopTimer();
    els.taskModal.hidden = true;
    document.body.style.overflow = '';
    activeSlotNumber = null;
  }

  function completeActiveTask() {
    if (activeSlotNumber === null) return;
    const slot = activeSlotNumber;
    if (!isSlotCompleted(slot)) {
      state.completed.push(slot);
      saveState();
    }
    closeTaskModal();
    renderAll();
    fireConfetti(90);
    showToast(`🎁 Numerek #${pad2(slot)} zaliczony — prezent wydany!`);
  }

  function undoActiveTask() {
    if (activeSlotNumber === null) return;
    const slot = activeSlotNumber;
    state.completed = state.completed.filter((n) => n !== slot);
    saveState();
    closeTaskModal();
    renderAll();
    showToast(`↩️ Numerek #${pad2(slot)} wrócił do puli wolnych.`);
  }

  function swapActiveTask() {
    if (activeSlotNumber === null) return;
    const currentSlot = activeSlotNumber;
    const currentTask = getTaskForSlot(currentSlot);

    // Prefer same category if available, otherwise any other available slot
    let candidates = getAvailableSlots(currentTask.category).filter((s) => s !== currentSlot);
    if (candidates.length === 0) {
      candidates = getAvailableSlots().filter((s) => s !== currentSlot);
    }
    if (candidates.length === 0) {
      showToast('Nie ma już innych wolnych numerków do zamiany.');
      return;
    }
    const nextSlot = candidates[cryptoRandomInt(candidates.length)];
    showToast(`🔄 Koło ratunkowe! Wylosowano numerek #${pad2(nextSlot)}.`);
    openTaskModal(nextSlot);
  }

  // =========================================================================
  // SHUFFLE, RESET, PRINT
  // =========================================================================
  function shuffleNumbers() {
    if (state.completed.length > 0) {
      const ok = window.confirm(
        'Przetasowanie numerków przypisze zadania na nowo do numerów 1–50 i wyzeruje postęp rozdania. Kontynuować?'
      );
      if (!ok) return;
    }
    state.order = shuffleArray(TASK_BANK.map((t) => t.id));
    state.completed = [];
    saveState();
    renderAll();
    showToast('🔀 Wszystkie 50 zadań zostało losowo przetasowanych pod numerkami 1–50!');
  }

  function resetDistribution(alsoShuffle = false) {
    if (state.completed.length > 0) {
      const ok = window.confirm('Czy na pewno chcesz zresetować postęp rozdania wszystkich 50 prezentów?');
      if (!ok) return;
    }
    state.completed = [];
    if (alsoShuffle) {
      state.order = shuffleArray(TASK_BANK.map((t) => t.id));
    }
    saveState();
    renderAll();
    showToast(alsoShuffle ? '🎄 Rozdanie zresetowane i przetasowane!' : '↻ Wszystkie 50 numerków jest znowu wolnych!');
  }

  function printAllTasks() {
    const cardsHtml = state.order
      .map((id, idx) => {
        const slot = idx + 1;
        const task = getTaskById(id);
        const meta = CATEGORY_META[task.category];
        const letters = ['A', 'B', 'C', 'D'];

        let extraHtml = '';
        if (task.category === 'quiz') {
          const opts = task.options.map((o, i) => `${letters[i]}) ${escapeHtml(o)}`).join(' · ');
          extraHtml = `
            <p class="print-task-opts">${opts}</p>
            <div class="print-task-ans">Poprawna: ${letters[task.correctIndex]}) ${escapeHtml(task.options[task.correctIndex])}</div>
          `;
        } else if (task.category === 'riddle' && task.answerText) {
          extraHtml = `<div class="print-task-ans">Odpowiedź: ${escapeHtml(task.answerText)}</div>`;
        }

        return `
          <div class="print-task-card">
            <div class="print-task-head">
              <span>Numerek #${pad2(slot)}</span>
              <span>${meta.emoji} ${meta.label}${task.subtype ? ` · ${escapeHtml(task.subtype)}` : ''}</span>
            </div>
            <p class="print-task-q">${escapeHtml(task.question)}</p>
            ${extraHtml}
          </div>
        `;
      })
      .join('');

    els.printArea.innerHTML = `
      <div class="print-header">
        <h1>Mikołajki Klasowe — 50 zadań do rozdania prezentów</h1>
        <p>Wytnij karteczki, złóż i wrzuć do czapki Mikołaja albo używaj zgodnie z numerami na paczkach.</p>
      </div>
      <div class="print-task-grid">${cardsHtml}</div>
    `;

    window.print();
  }

  // =========================================================================
  // LIGHTWEIGHT FESTIVE CONFETTI
  // =========================================================================
  let confettiPieces = [];
  let confettiAnimId = null;

  function fireConfetti(count = 75) {
    const canvas = els.confettiCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#c1292e', '#164e3b', '#c9922b', '#2563eb', '#9333ea', '#f59e0b'];
    for (let i = 0; i < count; i++) {
      confettiPieces.push({
        x: canvas.width * (0.25 + Math.random() * 0.5),
        y: canvas.height * 0.35 + (Math.random() - 0.5) * 80,
        vx: (Math.random() - 0.5) * 11,
        vy: -Math.random() * 10 - 3,
        size: 6 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
        life: 1
      });
    }

    if (confettiAnimId) return;

    const step = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      confettiPieces = confettiPieces.filter((p) => p.life > 0.02 && p.y < canvas.height + 30);

      for (const p of confettiPieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.28;
        p.vx *= 0.99;
        p.rot += p.vrot;
        p.life -= 0.013;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        ctx.restore();
      }

      if (confettiPieces.length > 0) {
        confettiAnimId = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        confettiAnimId = null;
      }
    };

    confettiAnimId = requestAnimationFrame(step);
  }

  // =========================================================================
  // TABS & FILTERS
  // =========================================================================
  function switchTab(tabName) {
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      const active = panel.id === `panel-${tabName}`;
      panel.classList.toggle('active', active);
      panel.hidden = !active;
    });
  }

  function setBoardFilter(filter) {
    activeBoardFilter = filter;
    document.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.filter === filter);
    });
    renderBoard();
  }

  function setCatalogFilter(filter) {
    activeCatalogFilter = filter;
    document.querySelectorAll('[data-cat-filter]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.catFilter === filter);
    });
    renderCatalog();
  }

  // =========================================================================
  // EVENT BINDINGS & INIT
  // =========================================================================
  function bindEvents() {
    // Tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Board filters
    document.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => setBoardFilter(btn.dataset.filter));
    });

    // Catalog filters
    document.querySelectorAll('[data-cat-filter]').forEach((btn) => {
      btn.addEventListener('click', () => setCatalogFilter(btn.dataset.catFilter));
    });

    // Mystery mode toggle
    els.mysteryModeToggle.addEventListener('change', () => {
      state.mysteryMode = els.mysteryModeToggle.checked;
      saveState();
      renderStats();
      renderBoard();
    });

    // Board actions
    els.randomTileBtn.addEventListener('click', runRouletteDraw);
    els.shuffleBoardBtn.addEventListener('click', shuffleNumbers);
    els.resetBoardBtn.addEventListener('click', () => resetDistribution(false));
    els.bannerResetBtn.addEventListener('click', () => resetDistribution(true));

    // Category picker cards
    document.querySelectorAll('[data-pick-category]').forEach((btn) => {
      btn.addEventListener('click', () => drawFromCategory(btn.dataset.pickCategory));
    });
    els.pickAnyCategoryBtn.addEventListener('click', () => drawFromCategory(null));

    // Catalog actions
    els.toggleCatalogSpoilersBtn.addEventListener('click', () => {
      catalogSpoilersVisible = !catalogSpoilersVisible;
      renderCatalog();
    });
    els.catalogShuffleBtn.addEventListener('click', shuffleNumbers);
    els.printTasksBtn.addEventListener('click', printAllTasks);

    // Modal controls
    els.closeTaskModal.addEventListener('click', closeTaskModal);
    els.cancelTaskBtn.addEventListener('click', closeTaskModal);
    els.completeTaskBtn.addEventListener('click', completeActiveTask);
    els.undoDoneBtn.addEventListener('click', undoActiveTask);
    els.swapTaskBtn.addEventListener('click', swapActiveTask);

    els.taskModal.addEventListener('click', (e) => {
      if (e.target === els.taskModal) closeTaskModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !els.taskModal.hidden) {
        closeTaskModal();
      }
    });

    // Riddle controls
    els.riddleCheckForm.addEventListener('submit', handleRiddleCheck);
    els.showHintBtn.addEventListener('click', () => {
      els.modalHintBox.hidden = !els.modalHintBox.hidden;
    });
    els.revealAnswerBtn.addEventListener('click', () => {
      els.modalAnswerBox.hidden = !els.modalAnswerBox.hidden;
    });

    // Timer controls
    els.timerStartBtn.addEventListener('click', toggleTimer);
    els.timerResetBtn.addEventListener('click', () => {
      stopTimer();
      timerRemaining = timerTotal;
      els.timerValue.textContent = formatTimer(timerRemaining);
      els.timerValue.classList.remove('is-zero');
      els.timerStartBtn.textContent = '▶️ Start';
    });
  }

  loadState();
  bindEvents();
  renderAll();
})();
