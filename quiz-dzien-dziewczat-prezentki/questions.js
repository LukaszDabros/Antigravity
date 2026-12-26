/**
 * Baza 50 pytań, 6 kategorii, cytatów i rang dla Quizu:
 * 8 grudnia • Niepokalane Poczęcie NMP i Dzień Dziewcząt
 * Szkoły Sióstr Prezentek w Krakowie (ul. św. Jana 7)
 */

window.QUIZ_DATA = {
  categories: [
    {
      id: "prezentki",
      name: "Dziedzictwo Prezentek",
      shortName: "Prezentki",
      icon: "✦",
      color: "#1B3B73",
      description: "Bł. Zofia Czeska (1627), ul. św. Jana 7, Niepokalane Poczęcie NMP, błękitno-granatowe barwy i tradycje naszych szkół."
    },
    {
      id: "polki",
      name: "Wybitne Polki i Kraków",
      shortName: "Polki & Kraków",
      icon: "♛",
      color: "#2F6DB5",
      description: "Królowe, artystki, rzeźbiarki, noblistki i pionierki — od św. Jadwigi i Olgi Boznańskiej po Wisławę Szymborską i Olgę Tokarczuk."
    },
    {
      id: "nauka",
      name: "Kobiety Nauki i STEM",
      shortName: "Nauka & STEM",
      icon: "◈",
      color: "#1F5D78",
      description: "Noblistki, programistki Apollo 11, badaczki DNA i wynalazczynie, dzięki którym mamy m.in. Wi-Fi, loty w kosmos i nowoczesną medycynę."
    },
    {
      id: "sport",
      name: "Sport, Pasja i Przygoda",
      shortName: "Sport & Pasja",
      icon: "★",
      color: "#8A2444",
      description: "Polskie i światowe mistrzynie: Iga Świątek, Aleksandra Mirosław, Wanda Rutkiewicz, Justyna Kowalczyk, Anita Włodarczyk i pionierki wypraw."
    },
    {
      id: "swiat",
      name: "Kobiety Świata i Sztuki",
      shortName: "Świat & Sztuka",
      icon: "✿",
      color: "#4C5DA6",
      description: "Znane dziewczęta i kobiety ze świata literatury, malarstwa, mody, sportu i praw człowieka."
    },
    {
      id: "wartosci",
      name: "Odwaga, Dobro i Duchowość",
      shortName: "Wartości",
      icon: "🕊",
      color: "#9A7225",
      description: "Świadectwa serca, odwagi moralnej, wiary i „geniuszu kobiety” w Polsce i na świecie."
    }
  ],

  questions: [
    // ==================== 1. DZIEDZICTWO I TRADYCJA PREZENTEK (8) ====================
    {
      id: 1,
      category: "prezentki",
      type: "choice",
      question: "W naszych szkołach Dzień Dziewcząt tradycyjnie świętujemy 8 grudnia, w łączności z ważną uroczystością maryjną. Jaką?",
      options: [
        "Uroczystością Niepokalanego Poczęcia Najświętszej Maryi Panny",
        "Uroczystością Wniebowzięcia NMP",
        "Świętem Matki Bożej Gromnicznej",
        "Wspomnieniem Matki Bożej Różańcowej"
      ],
      correctIndex: 0,
      hint: "Właśnie to święto wpisuje się w maryjny charakter Szkół Sióstr Prezentek i piękne hasło dzisiejszego dnia!",
      explanation: "Uroczystość Niepokalanego Poczęcia NMP obchodzona 8 grudnia to w Szkołach Sióstr Prezentek również radosny Dzień Dziewcząt — przypomina o godności, pięknie kobiecości i odwadze Maryi!"
    },
    {
      id: 2,
      category: "prezentki",
      type: "choice",
      question: "W którym roku bł. Zofia z Maciejowskich Czeska uzyskała oficjalne zatwierdzenie pierwszej w Polsce zorganizowanej szkoły dla dziewcząt w Krakowie?",
      options: [
        "1584 r.",
        "1627 r.",
        "1715 r.",
        "1894 r."
      ],
      correctIndex: 1,
      hint: "W 2027 roku dzieło bł. Matki Zofii Czeskiej będzie obchodzić okrągłe 400-lecie!",
      explanation: "31 maja 1627 roku biskup krakowski Marcin Szyszkowski zatwierdził Dom Panieński Ofiarowania NMP założony przez Zofię Czeską. Była to pierwsza formalna szkoła żeńska na ziemiach polskich!"
    },
    {
      id: 3,
      category: "prezentki",
      type: "choice",
      question: "Przy jakiej krakowskiej ulicy mieścił się pierwszy Dom Panieński założony przez bł. Zofię Czeską, zanim siostry przeniosły się na ul. św. Jana 7?",
      options: [
        "Przy ul. Szpitalnej (nr 18)",
        "Przy ul. Floriańskiej (nr 12)",
        "Przy ul. Grodzkiej (nr 40)",
        "Przy ul. Kanoniczej (nr 5)"
      ],
      correctIndex: 0,
      hint: "To ulica Starego Miasta biegnąca w stronę Teatru im. Juliusza Słowackiego.",
      explanation: "Pierwsza szkoła dla dziewcząt bł. Zofii Czeskiej działała w kamienicy przy ul. Szpitalnej 18. W 1715 roku Siostry Prezentki objęły kościół św. Jana i zabudowania przy ul. św. Jana 7, gdzie szkoły działają do dziś."
    },
    {
      id: 4,
      category: "prezentki",
      type: "choice",
      question: "Jakie charakterystyczne barwy stroju szkolnego (codziennego i galowego) są wizytówką Szkół Sióstr Prezentek w Krakowie?",
      options: [
        "Jasnoniebieski (błękitny), granatowy i biały",
        "Zielony, czarny i żółty",
        "Bordowy i pomarańczowy",
        "Szary i fioletowy"
      ],
      correctIndex: 0,
      hint: "To klasyczne kolory maryjne i szkolne, które widzimy każdego dnia na korytarzach przy ul. św. Jana 7!",
      explanation: "Błękit (jasnoniebieski), głęboki granat i galowa biel to rozpoznawalne barwy strojów uczniowskich i identyfikacji Szkół Sióstr Prezentek — pięknie współgrające z tradycją maryjną."
    },
    {
      id: 5,
      category: "prezentki",
      type: "choice",
      question: "Od jakiego łacińskiego słowa pochodzi nazwa „Siostry Prezentki” i jakie święto patronalne obchodzą nasze szkoły 21 listopada?",
      options: [
        "Od słowa Praesentia (Obecność)",
        "Od słowa Praesentatio (Ofiarowanie) — Ofiarowanie NMP w Świątyni",
        "Od słowa Praeceptum (Nauczanie)",
        "Od słowa Prudentia (Roztropność)"
      ],
      correctIndex: 1,
      hint: "Pełna nazwa zgromadzenia to Zgromadzenie Panien Ofiarowania Najświętszej Maryi Panny.",
      explanation: "Łacińskie słowo Praesentatio oznacza ofiarowanie — nawiązuje do Ofiarowania NMP (21 listopada). Wychowawczo oznacza to odkrywanie własnych talentów i mądre dzielenie się nimi ze światem."
    },
    {
      id: 6,
      category: "prezentki",
      type: "choice",
      question: "Jak brzmi oficjalna dewiza wpisana w charyzmat Zgromadzenia Sióstr Prezentek i naszych szkół, a pod jakim tytułem czczona jest Maryja w sąsiednim kościele św. Jana?",
      options: [
        "„Bogu i Matce Jego chwała” • Matka Boża Świętojańska (Wolności / od Wykupu Niewolników)",
        "„Módl się i pracuj” • Matka Boża Śnieżna",
        "„Przez trudy do gwiazd” • Matka Boża Dobrej Rady",
        "„Wiedza to siła” • Matka Boża Zielna"
      ],
      correctIndex: 0,
      hint: "W ołtarzu głównym kościoła św. Jana wiszą słynne historyczne wota — m.in. autentyczne żelazne kajdany.",
      explanation: "Dewiza „Bogu i Matce Jego chwała” towarzyszy szkołom od XVII wieku, a w kościele św. Jana przy ul. św. Jana 7 znajduje się słynący łaskami obraz Matki Bożej Świętojańskiej oraz kaplica z relikwiami bł. Zofii Czeskiej."
    },
    {
      id: 7,
      category: "prezentki",
      type: "choice",
      question: "9 czerwca 2013 roku w Sanktuarium Bożego Miłosierdzia w Krakowie-Łagiewnikach odbyła się uroczysta beatyfikacja Matki Zofii Czeskiej. Z kim wspólnie została wtedy wyniesiona na ołtarze?",
      options: [
        "Z bł. Hanną Chrzanowską",
        "Z bł. Małgorzatą Łucją Szewczyk",
        "Z bł. Karoliną Kózkówną",
        "Ze św. Urszulą Ledóchowską"
      ],
      correctIndex: 1,
      hint: "Była to założycielka Zgromadzenia Córek Matki Bożej Bolesnej (Sióstr Serafitek).",
      explanation: "W krakowskich Łagiewnikach beatyfikowano wówczas dwie wielkie Polki: bł. Zofię Czeską (pionierkę edukacji dziewcząt) oraz bł. Małgorzatę Łucję Szewczyk."
    },
    {
      id: 8,
      category: "prezentki",
      type: "boolean",
      question: "PRAWDA CZY FAŁSZ: W czasie II wojny światowej, mimo niemieckiego zakazu prowadzenia polskich szkół, Siostry Prezentki w Krakowie organizowały tajne nauczanie (tajne komplety).",
      options: ["Prawda", "Fałsz"],
      correctIndex: 0,
      hint: "Dzieło edukacyjne szkół przetrwało zabory, obie wojny światowe i trudne czasy PRL.",
      explanation: "Prawda! Z ogromną odwagą siostry prowadziły w czasie okupacji tajne komplety, aby polska młodzież mogła kontynuować edukację i nie straciła wiary w wolną Polskę."
    },

    // ==================== 2. WYBITNE POLKI I KRAKÓW (10) ====================
    {
      id: 9,
      category: "polki",
      type: "choice",
      question: "Która wybitna kobieta z historii Krakowa zapisała w testamencie swoje osobiste klejnoty, aby w 1400 roku odnowić Akademię Krakowską (dzisiejszy Uniwersytet Jagielloński)?",
      options: [
        "Królowa Bona Sforza",
        "Św. Jadwiga Andegaweńska",
        "Królowa Anna Jagiellonka",
        "Św. Kinga"
      ],
      correctIndex: 1,
      hint: "Została koronowana na Wawelu w 1384 roku jako król Polski (rex Poloniae).",
      explanation: "Św. Jadwiga Królowa była nie tylko wybitną dyplomatką i poliglotką, ale także mecenaską nauki. Jej darowizna pozwoliła odnowić najstarszy polski uniwersytet — kilka minut spacerem od ul. św. Jana!"
    },
    {
      id: 10,
      category: "polki",
      type: "choice",
      question: "W 1894 roku na Uniwersytet Jagielloński przyjęto trzy pierwsze w historii studentki (Jadwigę Sikorską, Janinę Kosmowską i Stanisławę Dowgiałłównę). Jaki kierunek podjęły jako pionierki?",
      options: [
        "Prawo",
        "Farmację (na Wydziale Filozoficznym)",
        "Architekturę",
        "Geografię"
      ],
      correctIndex: 1,
      hint: "Jedna z nich założyła później w Krakowie pierwszą drogerię prowadzoną przez kobiety.",
      explanation: "Pierwsze studentki UJ zaczynały jako tzw. hospitantki — przed każdym semestrem musiały osobiście zdobywać zgodę każdego profesora. Ich wytrwałość otworzyła polskie uniwersytety dla kolejnych pokoleń dziewcząt!"
    },
    {
      id: 11,
      category: "polki",
      type: "choice",
      question: "Urodziła się w Krakowie i podbiła artystyczny Paryż. Jej najsłynniejszy obraz — „Dziewczynka z chryzantemami” — można podziwiać w Muzeum Narodowym w Krakowie. Kim była?",
      options: [
        "Olga Boznańska",
        "Zofia Stryjeńska",
        "Anna Bilińska",
        "Magdalena Abakanowicz"
      ],
      correctIndex: 0,
      hint: "Słynęła z niezwykle nastrojowych, „mglistych” portretów malowanych w subtelnych szarościach i błękitach.",
      explanation: "Olga Boznańska (1865–1940) to jedna z najwybitniejszych malarek polskiego modernizmu. „Dziewczynka z chryzantemami” (1894) zachwyca psychologiczną głębią spojrzenia młodej modelki."
    },
    {
      id: 12,
      category: "polki",
      type: "choice",
      question: "Zaledwie kilka kroków od ul. św. Jana znajduje się Narodowy Stary Teatr. Która słynna krakowska aktorka — podbijająca w XIX wieku także sceny USA — jest jego patronką?",
      options: [
        "Pola Negri",
        "Helena Modrzejewska",
        "Hanka Ordonówna",
        "Gabriela Zapolska"
      ],
      correctIndex: 1,
      hint: "Zasłynęła niezapomnianymi rolami w dramatach Szekspira i była jedną z pierwszych polskich gwiazd o światowej sławie.",
      explanation: "Helena Modrzejewska (1840–1909) zaczynała w Krakowie, a potem nauczyła się perfekcyjnie języka angielskiego i stała się wielką gwiazdą teatrów w Stanach Zjednoczonych — zawsze z dumą podkreślając polskie pochodzenie."
    },
    {
      id: 13,
      category: "polki",
      type: "choice",
      question: "Mieszkała w Krakowie, uwielbiała ironię, kolaże i „zdziwienie światem”. W 1996 roku otrzymała Literacką Nagrodę Nobla. O której poetce mowa?",
      options: [
        "Maria Pawlikowska-Jasnorzewska",
        "Wisława Szymborska",
        "Halina Poświatowska",
        "Agnieszka Osiecka"
      ],
      correctIndex: 1,
      hint: "W centrum Krakowa (przy ul. Karmelickiej) powstał piękny park nazwany jej imieniem.",
      explanation: "Wisława Szymborska (1923–2012) w swojej mowie noblowskiej powiedziała, że najważniejszym słowem dla twórców i naukowców jest „nie wiem” — bo ono otwiera drzwi do odkryć!"
    },
    {
      id: 14,
      category: "polki",
      type: "choice",
      question: "Która współczesna polska pisarka dołączyła do Wisławy Szymborskiej w elitarnym gronie noblistek, otrzymując Literacką Nagrodę Nobla (za rok 2018)?",
      options: [
        "Joanna Chmielewska",
        "Małgorzata Musierowicz",
        "Olga Tokarczuk",
        "Dorota Masłowska"
      ],
      correctIndex: 2,
      hint: "Napisała m.in. „Biegunów”, „Prawiek i inne czasy” oraz „Księgi Jakubowe”.",
      explanation: "Olga Tokarczuk jest piątą osobą z Polski (i drugą Polką po Wisławie Szymborskiej) uhonorowaną Literacką Nagrodą Nobla. W swoich książkach często stawia w centrum wrażliwość na drugiego człowieka i naturę."
    },
    {
      id: 15,
      category: "polki",
      type: "choice",
      question: "Jej obrazy (w tym słynny „Autoportret w zielonym bugatti”) osiągają zawrotne ceny na światowych aukcjach, a jej styl jest symbolem elegancji lat 20. Która Polka nazywana jest „królową art déco”?",
      options: [
        "Tamara Łempicka",
        "Katarzyna Kobro",
        "Alina Szapocznikow",
        "Mela Muter"
      ],
      correctIndex: 0,
      hint: "Jej obrazy kolekcjonują gwiazdy kina i muzyki z całego świata, a wystawy jej prac biją rekordy frekwencji m.in. w Krakowie!",
      explanation: "Tamara Łempicka (1898–1980) wypracowała natychmiast rozpoznawalny, nowoczesny styl pełen geometrycznych linii, światła i pewności siebie — stała się ikoną malarstwa i designu XX wieku."
    },
    {
      id: 16,
      category: "polki",
      type: "choice",
      question: "Nazywano ją „księżniczką malarstwa polskiego”. Pochodziła z Krakowa, a na Wystawie Światowej w Paryżu w 1925 roku zachwyciła świat niezwykle barwnymi obrazami inspirowanymi polskim folklorem i tańcami ludowymi. Kto to był?",
      options: [
        "Zofia Stryjeńska",
        "Maria Jarema",
        "Erna Rosenstein",
        "Zofia Rydet"
      ],
      correctIndex: 0,
      hint: "Aby móc studiować na Akademii Sztuk Pięknych w Monachium (zamkniętej wtedy dla kobiet!), obcięła włosy i przez rok uczyła się tam w przebraniu własnego brata!",
      explanation: "Zofia Stryjeńska (1891–1976) była wulkanem energii i talentu — tworzyła obrazy, scenografie, plakaty, a nawet wzory zabawek, zdobywając aż cztery Grand Prix w Paryżu."
    },
    {
      id: 17,
      category: "polki",
      type: "choice",
      question: "Jest jedną z najsłynniejszych rzeźbiarek świata — jej monumentalne, przestrzenne rzeźby z tkaniny i brązu stoją m.in. w Chicago, Hiroszimie i Warszawie, a jedną z form nazwano od jej nazwiska „abakanami”. O kim mowa?",
      options: [
        "Magdalena Abakanowicz",
        "Alina Szapocznikow",
        "Katarzyna Kozyra",
        "Krystyna Janda"
      ],
      correctIndex: 0,
      hint: "Pierwsza część nazwy „abakany” to początek jej nazwiska!",
      explanation: "Magdalena Abakanowicz (1930–2017) zrewolucjonizowała współczesną rzeźbę i pokazała, że tkanina może być potężnym materiałem artystycznym na skalę światową."
    },
    {
      id: 18,
      category: "polki",
      type: "choice",
      question: "Która polska poetka — studentka Uniwersytetu Jagiellońskiego i wybitna osobowość literackiego Krakowa lat 60. — pisała niezwykle przejmujące wiersze pełne afirmacji życia mimo ciężkiej choroby serca?",
      options: [
        "Halina Poświatowska",
        "Maria Konopnicka",
        "Narcyza Żmichowska",
        "Kazimiera Iłłakowiczówna"
      ],
      correctIndex: 0,
      hint: "Jej debiutancki tomik nosił tytuł „Hymn bałwochwalczy”, a dzięki zbiórce społecznej przeszła pionierską operację serca w USA.",
      explanation: "Halina Poświatowska (1935–1967) uczy wrażliwości na piękno każdej chwili. Jej wiersze wciąż należą do najczęściej czytanych i cytowanych przez młodych Polaków."
    },

    // ==================== 3. KOBIETY NAUKI I STEM (9) ====================
    {
      id: 19,
      category: "nauka",
      type: "choice",
      question: "Czym w historii światowej nauki absolutnie wyróżniają się dwie Nagrody Nobla zdobyte przez Marię Skłodowską-Curie?",
      options: [
        "Otrzymała je w dwóch różnych dziedzinach nauk przyrodniczych: z fizyki (1903) i z chemii (1911)",
        "Zdobyła obie w tym samym roku",
        "Otrzymała je z medycyny i literatury",
        "Była laureatką w wieku 20 lat"
      ],
      correctIndex: 0,
      hint: "Jeden z odkrytych przez nią pierwiastków — polon (Po) — nazwała na cześć Polski!",
      explanation: "Maria Skłodowska-Curie pozostaje jedyną kobietą i pierwszą osobą w historii, która zdobyła dwie Nagrody Nobla w dwóch różnych naukach ścisłych. Podczas I wojny światowej zorganizowała też mobilne aparaty rentgenowskie ratujące żołnierzy!"
    },
    {
      id: 20,
      category: "nauka",
      type: "choice",
      question: "W XIX wieku napisała pierwszy w historii algorytm komputerowy (dla Maszyny Analitycznej Charlesa Babbage’a) i przewidziała, że komputery będą tworzyć nawet muzykę. Kto to był?",
      options: [
        "Ada Lovelace",
        "Marie-Sophie Germain",
        "Emmy Noether",
        "Hypatia z Aleksandrii"
      ],
      correctIndex: 0,
      hint: "Na jej cześć nazwano nawet język programowania „Ada”.",
      explanation: "Ada Lovelace (1815–1852) uznawana jest za pierwszą programistkę świata. Łączyła ścisły umysł matematyczki z poetycką wyobraźnią!"
    },
    {
      id: 21,
      category: "nauka",
      type: "choice",
      question: "Która brytyjska badaczka wykonała słynne rentgenowskie „Zdjęcie 51”, które okazało się kluczowe dla odkrycia struktury podwójnej helisy DNA?",
      options: [
        "Jane Goodall",
        "Rosalind Franklin",
        "Barbara McClintock",
        "Rita Levi-Montalcini"
      ],
      correctIndex: 1,
      hint: "Jej wkład w biologię molekularną przez lata pozostawał w cieniu, ale dziś każda uczennica biologii zna jej nazwisko!",
      explanation: "Rosalind Franklin (1920–1958) była genialną fizykochemiczką. Bez jej precyzyjnych zdjęć krystalograficznych DNA odkrycie budowy materiału genetycznego byłoby o wiele trudniejsze."
    },
    {
      id: 22,
      category: "nauka",
      type: "choice",
      question: "Która hollywoodzka aktorka była jednocześnie genialną wynalazczynią — współautorką patentu, który stał się fundamentem dzisiejszych technologii Wi-Fi i Bluetooth?",
      options: [
        "Audrey Hepburn",
        "Hedy Lamarr",
        "Grace Kelly",
        "Greta Garbo"
      ],
      correctIndex: 1,
      hint: "Swoją technologię rozpraszania widma opracowała w czasie II wojny światowej wraz z kompozytorem George’em Antheilem.",
      explanation: "Hedy Lamarr udowodniła, że nigdy nie wolno oceniać ludzi po stereotypach! Między zdjęciami do filmów projektowała nowoczesne rozwiązania inżynieryjne, bez których dziś trudno wyobrazić sobie smartfony."
    },
    {
      id: 23,
      category: "nauka",
      type: "choice",
      question: "Jej bezbłędne obliczenia trajektorii lotów kosmicznych w NASA pozwoliły astronautom bezpiecznie polecieć na orbitę i w misji Apollo 11 na Księżyc (powstał o niej film „Ukryte działania”). Kim była?",
      options: [
        "Sally Ride",
        "Katherine Johnson",
        "Valentina Tereshkova",
        "Mae Jemison"
      ],
      correctIndex: 1,
      hint: "Astronauta John Glenn przed startem poprosił, by to właśnie ona sprawdziła ręcznie obliczenia nowego komputera NASA!",
      explanation: "Katherine Johnson (1918–2020) przełamała podwójne bariery — płci i segregacji rasowej — stając się jedną z najważniejszych matematyczek w historii podboju kosmosu."
    },
    {
      id: 24,
      category: "nauka",
      type: "choice",
      question: "Słynne zdjęcie z 1969 roku pokazuje ją stojącą obok stosu wydruków kodu wyższego od niej samej! Która inżynierka oprogramowania z MIT kierowała zespołem piszącym program pokładowy misji Apollo 11?",
      options: [
        "Margaret Hamilton",
        "Dorothy Vaughan",
        "Mary Jackson",
        "Radia Perlman"
      ],
      correctIndex: 0,
      hint: "To ona spopularyzowała samo pojęcie „inżynierii oprogramowania” (software engineering)!",
      explanation: "Margaret Hamilton zaprojektowała system wykrywania i obsługi błędów, który na minuty przed lądowaniem na Księżycu uratował misję Apollo 11 przed przeciążeniem komputera!"
    },
    {
      id: 25,
      category: "nauka",
      type: "choice",
      question: "Która światowej sławy brytyjska badaczka przyrody spędziła dekady wśród dzikich szympansów w Tanzanii, odkrywając m.in., że potrafią one wytwarzać i używać narzędzi?",
      options: [
        "Dian Fossey",
        "Jane Goodall",
        "Rachel Carson",
        "Sylvia Earle"
      ],
      correctIndex: 1,
      hint: "Założyła globalny młodzieżowy program edukacji ekologicznej „Roots & Shoots” i przez całe życie zachęcała młodych do ochrony przyrody.",
      explanation: "Jane Goodall całkowicie odmieniła współczesną zoologię i etologię, pokazując, jak niezwykłe są relacje społeczne i inteligencja zwierząt — a jej pasja zaczęła się od dziecięcego marzenia o Afryce!"
    },
    {
      id: 26,
      category: "nauka",
      type: "choice",
      question: "Łącząc dawną wiedzę ziołoleczniczą z nowoczesną chemią, odkryła artemizynę — lek przeciwko malarii, który uratował miliony istnień ludzkich. W 2015 r. dostała za to Nobla z medycyny. Kim jest?",
      options: [
        "Tu Youyou",
        "Jennifer Doudna",
        "Katalin Karikó",
        "May-Britt Moser"
      ],
      correctIndex: 0,
      hint: "Jest pierwszą kobietą z Chin, która otrzymała Nagrodę Nobla w dziedzinie nauki.",
      explanation: "Tu Youyou sprawdziła ponad 2000 dawnych receptur, zanim znalazła odpowiednią metodę ekstrakcji artemizyny. Była tak pewna skuteczności i bezpieczeństwa leku, że jako pierwsza przetestowała go na sobie!"
    },
    {
      id: 27,
      category: "nauka",
      type: "boolean",
      question: "PRAWDA CZY FAŁSZ: Pionierka informatyki Grace Hopper pomogła stworzyć pierwsze kompilatory (tłumaczące ludzki język na kod maszynowy) i spopularyzowała słowo „debugging” — po znalezieniu w komputerze prawdziwej ćmy!",
      options: ["Prawda", "Fałsz"],
      correctIndex: 0,
      hint: "W 1947 roku w zespole pracującym nad komputerem Harvard Mark II owad zablokował jeden z przekaźników i został wklejony do dziennika pokładowego.",
      explanation: "Prawda! Kontradmirał Grace Hopper była legendą informatyki. Jej motto brzmiało: „Najbardziej niebezpiecznym zdaniem w języku jest: zawsze tak robiliśmy”."
    },

    // ==================== 4. SPORT, PASJA I PRZYGODA (8) ====================
    {
      id: 28,
      category: "sport",
      type: "choice",
      question: "W 2020 roku, mając zaledwie 19 lat, Iga Świątek dokonała historycznego wyczynu w polskim tenisie. Co wtedy zdobyła jako pierwsza osoba z Polski?",
      options: [
        "Pierwszy w historii Polski tytuł wielkoszlemowy w grze pojedynczej (Roland Garros)",
        "Złoty medal olimpijski w deblu",
        "Puchar Wimbledonu w wieku 16 lat",
        "Mistrzostwo Polski w piłce ręcznej"
      ],
      correctIndex: 0,
      hint: "Turniej ten rozgrywany jest na słynnych paryskich kortach ziemnych.",
      explanation: "Iga Świątek wygrała Roland Garros w 2020 r. bez straty ani jednego seta, a później sięgała po kolejne tytuły wielkoszlemowe i przez wiele miesięcy była liderką światowego rankingu WTA — inspirując tysiące dziewcząt do sportu i dbania o trening mentalny!"
    },
    {
      id: 29,
      category: "sport",
      type: "choice",
      question: "Podczas Igrzysk Olimpijskich w Paryżu w 2024 roku Polka Aleksandra Mirosław zdobyła złoty medal i zachwyciła świat rekordowym tempem. W jakiej dyscyplinie?",
      options: [
        "W pływaniu stylem motylkowym",
        "We wspinaczce sportowej na czas",
        "W kolarstwie torowym",
        "W szermierce (szpada)"
      ],
      correctIndex: 1,
      hint: "Pokonanie 15-metrowej ściany zajmuje jej zaledwie nieco ponad 6 sekund!",
      explanation: "Aleksandra Mirosław pobiła w Paryżu własny rekord świata (6,06 s!) i wywalczyła złoty medal olimpijski — pokazując niesamowitą siłę, szybkość i koncentrację."
    },
    {
      id: 30,
      category: "sport",
      type: "choice",
      question: "16 października 1978 roku zapisał się podwójnie w historii Polski — dokładnie w dniu wyboru kard. Karola Wojtyły z Krakowa na papieża, która Polka jako pierwsza Europejka zdobyła Mount Everest?",
      options: [
        "Kinga Baranowska",
        "Wanda Rutkiewicz",
        "Anna Czerwińska",
        "Martyna Wojciechowska"
      ],
      correctIndex: 1,
      hint: "Św. Jan Paweł II powiedział jej później z uśmiechem: „Dobry Bóg tak chciał, że tego samego dnia weszliśmy tak wysoko”.",
      explanation: "Wanda Rutkiewicz (1943–1992) była jedną z najwybitniejszych himalaistek w historii świata — zdobyła osiem ośmiotysięczników, w tym jako pierwsza kobieta w historii piekielnie trudne K2!"
    },
    {
      id: 31,
      category: "sport",
      type: "choice",
      question: "Która legendarna polska lekkoatletka — nazywana „Pierwszą Damą Polskiego Sportu” — zdobyła aż 7 medali olimpijskich (w tym 3 złote) w biegach sprinterskich i skoku w dal?",
      options: [
        "Anita Włodarczyk",
        "Irena Szewińska",
        "Otylia Jędrzejczak",
        "Justyna Kowalczyk"
      ],
      correctIndex: 1,
      hint: "Jako pierwsza kobieta w historii złamała barierę 50 sekund w biegu na 400 metrów!",
      explanation: "Irena Szewińska (1946–2018) startowała na pięciu igrzyskach olimpijskich i wielokrotnie biła rekordy świata. Łączyła sport na światowym szczycie z ogromną klasą i kulturą osobistą."
    },
    {
      id: 32,
      category: "sport",
      type: "choice",
      question: "Która polska lekkoatletka zapisała się w światowej historii sportu jako pierwsza kobieta, która zdobyła trzy złote medale olimpijskie z rzędu w tej samej konkurencji indywidualnej (rzut młotem)?",
      options: [
        "Maria Andrejczyk",
        "Anita Włodarczyk",
        "Kamila Skolimowska",
        "Natalia Bukowiecka"
      ],
      correctIndex: 1,
      hint: "Złoto zdobywała kolejno w Londynie (2012), Rio de Janeiro (2016) i Tokio (2020/2021) — i przekroczyła magiczną granicę 82 metrów!",
      explanation: "Anita Włodarczyk jest absolutną legendą rzutu młotem, wielokrotną rekordzistką świata i przykładem niezwykłej sportowej konsekwencji."
    },
    {
      id: 33,
      category: "sport",
      type: "choice",
      question: "Pochodzi z małopolskiej Kasiny Wielkiej, zdobyła 5 medali olimpijskich (w tym 2 złote) i czterokrotnie wygrała Puchar Świata (Kryształową Kulę). O której polskiej mistrzyni mowa?",
      options: [
        "Justyna Kowalczyk",
        "Katarzyna Niewiadoma",
        "Otylia Jędrzejczak",
        "Maja Włoszczowska"
      ],
      correctIndex: 0,
      hint: "Zasłynęła m.in. bohaterskim złotym biegiem na 10 km w Soczi w 2014 roku mimo kontuzji stopy!",
      explanation: "Justyna Kowalczyk to jedna z najwybitniejszych biegaczek narciarskich w historii świata — ikona charakteru, pracowitości i hartu ducha z naszej Małopolski."
    },
    {
      id: 34,
      category: "sport",
      type: "choice",
      question: "W latach 1976–1978 na jachcie „Mazurek” dokonała czegoś, czego nie zrobiła przed nią żadna kobieta na świecie: samotnie opłynęła kulę ziemską! Kim była ta polska żeglarka?",
      options: [
        "Krystyna Chojnowska-Liskiewicz",
        "Zofia Noceti-Klepacka",
        "Agnieszka Skrzypulec",
        "Halina Konopacka"
      ],
      correctIndex: 0,
      hint: "Z wykształcenia była inżynierem budowy okrętów ze Stoczni Gdańskiej!",
      explanation: "Krystyna Chojnowska-Liskiewicz przepłynęła samotnie ponad 31 tysięcy mil morskich w 401 dni. Jej determinacja, wiedza inżynierska i spokój w najtrudniejszych sztormach przeszły do światowej historii żeglarstwa!"
    },
    {
      id: 35,
      category: "sport",
      type: "choice",
      question: "Która amerykańska pionierka lotnictwa zasłynęła w 1932 roku jako pierwsza kobieta na świecie, która samotnie przeleciała samolotem nad Oceanem Atlantyckim?",
      options: [
        "Amelia Earhart",
        "Bessie Coleman",
        "Walentina Tierieszkowa",
        "Jacqueline Cochran"
      ],
      correctIndex: 0,
      hint: "Jej słynne zdanie brzmi: „Najtrudniejsza jest decyzja, by zacząć — reszta to już tylko wytrwałość”.",
      explanation: "Amelia Earhart (1897–1937) pokonała Atlantyk w niemal 15 godzin mimo awarii przyrządów i oblodzenia skrzydeł, stając się symbolem odwagi i podążania za marzeniami."
    },

    // ==================== 5. KOBIETY ŚWIATA I SZTUKI (8) ====================
    {
      id: 36,
      category: "swiat",
      type: "choice",
      question: "W 2014 roku w wieku zaledwie 17 lat została najmłodszą laureatką Pokojowej Nagrody Nobla w historii za niezłomną walkę o prawo dziewcząt do chodzenia do szkoły. O kim mowa?",
      options: [
        "Greta Thunberg",
        "Malala Yousafzai",
        "Nadia Murad",
        "Rigoberta Menchú"
      ],
      correctIndex: 1,
      hint: "Pochodzi z Pakistanu, a jej słynne słowa brzmią: „Jedno dziecko, jeden nauczyciel, jedna książka i jeden długopis mogą zmienić świat”.",
      explanation: "Malala Yousafzai udowodniła, że głos nastolatki może poruszyć cały świat. Jej misja edukacji dziewcząt wspaniale łączy się z tym, co bł. Zofia Czeska zapoczątkowała w Krakowie już w 1627 roku!"
    },
    {
      id: 37,
      category: "swiat",
      type: "choice",
      question: "Jej powieści — takie jak „Duma i uprzedzenie” czy „Rozważna i romantyczna” — od ponad 200 lat podbijają serca czytelniczek i doczekały się dziesiątek ekranizacji. Która angielska pisarka je stworzyła?",
      options: [
        "Charlotte Brontë",
        "Jane Austen",
        "Agatha Christie",
        "Emily Brontë"
      ],
      correctIndex: 1,
      hint: "Jej inteligentne i pełne humoru bohaterki (jak Elizabeth Bennet) nie bały się mieć własnego zdania!",
      explanation: "Jane Austen (1775–1817) z niezwykłym dowcipem opisywała relacje międzyludzkie, przyjaźń i niezależność młodych kobiet. Jej wizerunek znalazł się nawet na brytyjskim banknocie 10-funtowym!"
    },
    {
      id: 38,
      category: "swiat",
      type: "choice",
      question: "Która kanadyjska pisarka stworzyła jedną z najbardziej ukochanych dziewczęcych bohaterek literatury — rudowłosą, pełną wyobraźni i ambicji Anię Shirley z „Ani z Zielonego Wzgórza”?",
      options: [
        "Lucy Maud Montgomery",
        "Louisa May Alcott",
        "Frances Hodgson Burnett",
        "Beatrix Potter"
      ],
      correctIndex: 0,
      hint: "Akcja jej powieści rozgrywa się na malowniczej Wyspie Księcia Edwarda.",
      explanation: "Lucy Maud Montgomery (1874–1942) pokazała przez postać Ani, że wyobraźnia, wrażliwość, ciężka praca i przyjaźń „bratnich dusz” potrafią odmienić świat wokół nas."
    },
    {
      id: 39,
      category: "swiat",
      type: "choice",
      question: "Stworzyła najsilniejszą i najbardziej niezależną dziewczynkę w literaturze dziecięco-młodzieżowej — Pippi Pończoszankę — oraz „Dzieci z Bullerbyn”. Która szwedzka pisarka jest ich autorką?",
      options: [
        "Tove Jansson",
        "Astrid Lindgren",
        "Selma Lagerlöf",
        "J.K. Rowling"
      ],
      correctIndex: 1,
      hint: "Kiedy w 1945 roku wydała „Pippi”, wiele osób było zaskoczonych jej energią, ale młodzi czytelnicy pokochali ją od pierwszej strony!",
      explanation: "Astrid Lindgren (1907–2002) stała się rzeczniczką praw dzieci na całym świecie. Powtarzała, że „w życiu trzeba mieć w sobie choć odrobinę odwagi Pippi”."
    },
    {
      id: 40,
      category: "swiat",
      type: "choice",
      question: "Słynęła z ekspresyjnych autoportretów, kolorowych tradycyjnych strojów, wianków z kwiatów i niezwykłej siły ducha mimo poważnych problemów zdrowotnych. O której meksykańskiej malarce mowa?",
      options: [
        "Georgia O’Keeffe",
        "Frida Kahlo",
        "Berthe Morisot",
        "Artemisia Gentileschi"
      ],
      correctIndex: 1,
      hint: "Jej charakterystyczny styl stał się jedną z najbardziej rozpoznawalnych ikon sztuki i mody na całym świecie.",
      explanation: "Frida Kahlo (1907–1954) zaczęła malować podczas długiej rekonwalescencji po wypadku. Potrafiła zamienić trudne doświadczenia w sztukę pełną kolorów, autentyczności i odwagi bycia sobą."
    },
    {
      id: 41,
      category: "swiat",
      type: "choice",
      question: "Na początku XX wieku uwolniła kobiety od niewygodnych gorsetów, wprowadzając do mody prostotę, dzianiny, swobodne kroje i ponadczasową „małą czarną”. Która francuska projektantka zmieniła historię stylu?",
      options: [
        "Coco Chanel",
        "Elsa Schiaparelli",
        "Vivienne Westwood",
        "Miuccia Prada"
      ],
      correctIndex: 0,
      hint: "Jej prawdziwe imię to Gabrielle, a słynne powiedzenie brzmi: „Moda przemija, styl pozostaje”.",
      explanation: "Gabrielle „Coco” Chanel (1883–1971) udowodniła, że elegancja i wygoda nie muszą się wykluczać — jej projekty do dziś inspirują świat mody."
    },
    {
      id: 42,
      category: "swiat",
      type: "choice",
      question: "Jest najbardziej utytułowaną gimnastyczką w historii sportu (ma elementy gimnastyczne nazwane jej nazwiskiem!), a świat podziwia ją także za odważne mówienie o zdrowiu psychicznym. Kto to?",
      options: [
        "Nadia Comăneci",
        "Simone Biles",
        "Naomi Osaka",
        "Katie Ledecky"
      ],
      correctIndex: 1,
      hint: "Na Igrzyskach w Paryżu w 2024 roku wróciła w wielkim stylu, zdobywając kolejne złote medale!",
      explanation: "Simone Biles pokazała młodym ludziom na całym świecie ważną lekcję: prawdziwa siła to nie tylko bicie rekordów, ale także odwaga, by zadbać o siebie, swoje granice i zdrowie psychiczne."
    },
    {
      id: 43,
      category: "swiat",
      type: "choice",
      question: "Jej poruszający „Dziennik” pisany w ukryciu w Amsterdamie w czasie II wojny światowej przetłumaczono na ponad 70 języków — to jeden z najważniejszych głosów nastolatki w literaturze świata. Kto go napisał?",
      options: [
        "Anne Frank",
        "Corrie ten Boom",
        "Edith Eger",
        "Rutka Laskier"
      ],
      correctIndex: 0,
      hint: "Swoje zapiski kierowała do wymyślonej przyjaciółki o imieniu Kitty.",
      explanation: "Anne Frank miała zaledwie 13–15 lat, gdy pisała swój dziennik. Mimo dramatycznych okoliczności zachwyca dojrzałością, talentem pisarskim i niezłomną wiarą w dobro w człowieku."
    },

    // ==================== 6. ODWAGA, DOBRO I DUCHOWOŚĆ (7) ====================
    {
      id: 44,
      category: "wartosci",
      type: "choice",
      question: "Podczas II wojny światowej uratowała wraz ze współpracownikami ok. 2500 żydowskich dzieci z warszawskiego getta i otrzymała tytuł Sprawiedliwej wśród Narodów Świata. Kto to był?",
      options: [
        "Irena Sendlerowa",
        "Zofia Nałkowska",
        "Maria Konopnicka",
        "Eliza Orzeszkowa"
      ],
      correctIndex: 0,
      hint: "Imiona i nowe adresy uratowanych dzieci zapisywała na karteczkach i zakopywała w słoikach pod jabłonią.",
      explanation: "Irena Sendlerowa kierowała referatem dziecięcym „Żegoty”. Jej życie pokazuje, że prawdziwe bohaterstwo rodzi się z codziennej wrażliwości na cierpienie drugiego człowieka."
    },
    {
      id: 45,
      category: "wartosci",
      type: "choice",
      question: "„Powiedzcie mojej babci, że zachowałam się jak trzeba” — to słowa z grypsu 17-letniej sanitariuszki AK, o której pamiętamy m.in. w szkolnych projektach patriotycznych (jak BohaterON). Kto je napisał?",
      options: [
        "Krystyna Krahelska",
        "Danuta Siedzikówna „Inka”",
        "Emilia Plater",
        "Wanda Krahelska"
      ],
      correctIndex: 1,
      hint: "Niosła pomoc rannym bez względu na to, po której stronie walczyli — była jeszcze nastolatką!",
      explanation: "Danuta Siedzikówna „Inka” (1928–1946) była sanitariuszką 5. Wileńskiej Brygady AK. Stała się symbolem moralnej odwagi, wierności zasadom i służby bliźniemu."
    },
    {
      id: 46,
      category: "wartosci",
      type: "choice",
      question: "Św. Jan Paweł II, bardzo bliski krakowskim szkołom Prezentek, napisał w 1995 roku „List do kobiet”. Jakiego słynnego określenia użył, opisując wyjątkową mądrość, wrażliwość i siłę kobiet?",
      options: [
        "„Geniusz kobiety”",
        "„Królewskie serce”",
        "„Złota równowaga”",
        "„Światło nauki”"
      ],
      correctIndex: 0,
      hint: "Pierwsze słowo tego wyrażenia kojarzy się z wyjątkowym talentem i przenikliwością.",
      explanation: "Św. Jan Paweł II dziękował kobietom za ich „geniusz” — dar łączenia intelektu z empatią i zauważania konkretnego człowieka w każdej sytuacji."
    },
    {
      id: 47,
      category: "wartosci",
      type: "choice",
      question: "Ta niezwykła krakowianka — beatyfikowana w 2018 roku w Łagiewnikach — była prekursorką pielęgniarstwa domowego i parafialnego w Polsce, a także bliską współpracowniczką kard. Karola Wojtyły. Kim była?",
      options: [
        "Bł. Hanna Chrzanowska",
        "Św. Urszula Ledóchowska",
        "Bł. Karolina Kózkówna",
        "Św. Kinga"
      ],
      correctIndex: 0,
      hint: "Organizowała opiekę nad chorymi w ich domach, a nawet rekolekcje i wakacje dla osób z niepełnosprawnościami!",
      explanation: "Bł. Hanna Chrzanowska (1902–1973) była genialną organizatorką i wspaniałym człowiekiem — pokazała, że profesjonalizm i nowoczesna wiedza medyczna mogą iść w parze z najgłębszym sercem."
    },
    {
      id: 48,
      category: "wartosci",
      type: "choice",
      question: "W krakowskich Łagiewnikach napisała słynny „Dzienniczek” przetłumaczony na dziesiątki języków i stała się znaną na całym świecie apostołką Bożego Miłosierdzia. O której świętej mowa?",
      options: [
        "Św. s. Faustynie Kowalskiej",
        "Św. Teresie od Dzieciątka Jezus",
        "Św. Ricie z Cascii",
        "Św. Hildegardzie z Bingen"
      ],
      correctIndex: 0,
      hint: "Na podstawie jej wizji powstał słynny na całym świecie obraz z podpisem „Jezu, ufam Tobie”.",
      explanation: "Św. s. Faustyna Kowalska (1905–1938) była prostą, niezwykle pogodną i uważną na drugiego człowieka zakonnicą — a jej przesłanie ufności i miłosierdzia z Krakowa obiegło cały świat!"
    },
    {
      id: 49,
      category: "wartosci",
      type: "choice",
      question: "Założyła Zgromadzenie Misjonarek Miłości, pomagała najuboższym w Indiach i na całym świecie, a w 1979 roku otrzymała Pokojową Nagrodę Nobla. O której świętej mowa?",
      options: [
        "Św. Matka Teresa z Kalkuty",
        "Św. Edyta Stein",
        "Św. Joanna d’Arc",
        "Św. Klara z Asyżu"
      ],
      correctIndex: 0,
      hint: "Powtarzała: „Nie każdy z nas może robić wielkie rzeczy, ale możemy robić małe rzeczy z wielką miłością”.",
      explanation: "Św. Matka Teresa z Kalkuty (1910–1997) poprosiła, by zamiast uroczystego bankietu noblowskiego przeznaczyć pieniądze na posiłki dla głodujących. Jej proste motto o „małych rzeczach z wielką miłością” inspiruje każdego dnia!"
    },
    {
      id: 50,
      category: "wartosci",
      type: "choice",
      question: "1 grudnia 1955 roku w Montgomery w USA spokojnie, lecz stanowczo odmówiła ustąpienia miejsca w autobusie, sprzeciwiając się niesprawiedliwemu prawu segregacji rasowej. Która bohaterka stała się symbolem walki o prawa człowieka?",
      options: [
        "Rosa Parks",
        "Harriet Tubman",
        "Eleanor Roosevelt",
        "Maya Angelou"
      ],
      correctIndex: 0,
      hint: "Jej odważny gest zapoczątkował bojkot autobusów i przełomowy ruch praw obywatelskich w Stanach Zjednoczonych.",
      explanation: "Rosa Parks (1913–2005) pokazała, że pojedynczy, spokojny gest w obronie ludzkiej godności może zmienić bieg historii całego kraju."
    }
  ],

  quotes: [
    {
      text: "Niepokalane Poczęcie przypomina o pięknie czystego serca, wewnętrznej wolności i odwadze, by marzyć o wielkich rzeczach.",
      author: "Życzenia na 8 grudnia • Dzień Dziewcząt",
      role: "Szkoły Sióstr Prezentek w Krakowie"
    },
    {
      text: "Niczego w życiu nie należy się bać, należy to tylko zrozumieć. Teraz jest czas, by zrozumieć więcej, żebyśmy mogli bać się mniej.",
      author: "Maria Skłodowska-Curie",
      role: "Dwukrotna laureatka Nagrody Nobla"
    },
    {
      text: "Jedno dziecko, jeden nauczyciel, jedna książka i jeden długopis mogą zmienić świat.",
      author: "Malala Yousafzai",
      role: "Najmłodsza laureatka Pokojowej Nagrody Nobla"
    },
    {
      text: "Dziękuję Ci, kobieto, za to, że jesteś kobietą! Zdolnością postrzegania właściwą Twojej kobiecości wzbogacasz zrozumienie świata.",
      author: "Św. Jan Paweł II",
      role: "Z „Listu do kobiet” (1995)"
    },
    {
      text: "Najtrudniejsza jest decyzja, by zacząć — reszta to już tylko wytrwałość.",
      author: "Amelia Earhart",
      role: "Pierwsza kobieta, która samotnie przeleciała nad Atlantykiem"
    },
    {
      text: "Nie każdy z nas może robić wielkie rzeczy, ale możemy robić małe rzeczy z wielką miłością.",
      author: "Św. Matka Teresa z Kalkuty",
      role: "Laureatka Pokojowej Nagrody Nobla"
    },
    {
      text: "Bądźcie odważne w marzeniach, wierne swoim wartościom i ciekawe świata — przed Wami stoi otworem każda droga!",
      author: "Dziedzictwo bł. Matki Zofii Czeskiej",
      role: "Założycielki pierwszej szkoły żeńskiej w Polsce (Kraków, 1627)"
    }
  ],

  ranks: [
    {
      minPercent: 90,
      badge: "♛",
      title: "Mistrzyni / Mistrz Dziedzictwa Zofii Czeskiej",
      subtitle: "Złota Gwiazda ul. św. Jana 7!",
      description: "Imponująca wiedza! Znakomicie znasz tradycję Szkół Sióstr Prezentek, krakowskie bohaterki oraz inspirujące kobiety z Polski i ze świata. Takie oczytanie i przenikliwość to prawdziwy powód do dumy!"
    },
    {
      minPercent: 70,
      badge: "✦",
      title: "Krakowska Odkrywczyni / Odkrywca",
      subtitle: "Błękitny Laur Prezentek",
      description: "Świetny wynik! Z łatwością łączysz wiedzę o słynnych Polkach, nauce, sporcie i kulturze. Jeszcze kilka ciekawostek i nic Cię nie zaskoczy!"
    },
    {
      minPercent: 45,
      badge: "◈",
      title: "Ambasadorka / Ambasador Dobrych Wartości",
      subtitle: "Srebrny Medal Ciekawości",
      description: "Bardzo dobry wynik! Wiele inspirujących postaci już znasz, a ten quiz właśnie podsunął Ci kilkanaście nowych historii kobiet, które zmieniały świat."
    },
    {
      minPercent: 0,
      badge: "✿",
      title: "Poszukiwaczka / Poszukiwacz Inspiracji",
      subtitle: "Każda wielka podróż zaczyna się od pytania!",
      description: "Jak mówiła Wisława Szymborska — słowa „nie wiem” otwierają drzwi do największych odkryć! Zagraj kolejną losową rundę i sprawdź, ile niesamowitych historii udało się zapamiętać."
    }
  ]
};
