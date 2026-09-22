// Bogata baza haseł Koła Fortuny podzielona na kategorie tematyczne
// Każde hasło liczy od 2 do 5 słów

const GAME_PHRASES = {
  "BOZE_NARODZENIE": [
    { category: "BOŻE NARODZENIE", subCategory: "ZWYCZAJ WIGILIJNY", phrase: "DWANAŚCIE POTRAW WIGILIJNYCH", hint: "Tradycyjna liczba dań na stole wigilijnym" },
    { category: "BOŻE NARODZENIE", subCategory: "ZWYCZAJ WIGILIJNY", phrase: "DZIELENIE SIĘ OPŁATKIEM", hint: "Składanie sobie życzeń przed wieczerzą" },
    { category: "BOŻE NARODZENIE", subCategory: "ZWYCZAJ WIGILIJNY", phrase: "SIANKO POD BIAŁYM OBRUSEM", hint: "Symbol ubóstwa stajenki betlejemskiej" },
    { category: "BOŻE NARODZENIE", subCategory: "ZWYCZAJ WIGILIJNY", phrase: "SZUKANIE PIERWSZEJ GWIAZDKI", hint: "Znak do rozpoczęcia wieczerzy wigilijnej" },
    { category: "BOŻE NARODZENIE", subCategory: "ZWYCZAJ WIGILIJNY", phrase: "WOLNE MIEJSCE DLA WĘDROWCA", hint: "Dodatkowe nakrycie przy wigilijnym stole" },
    { category: "BOŻE NARODZENIE", subCategory: "TRADYCJA ŚWIĄTECZNA", phrase: "UBIERANIE PACHNĄCEJ CHOINKI", hint: "Ozdabianie świerku lub jodły bombkami i łańcuchami" },
    { category: "BOŻE NARODZENIE", subCategory: "TRADYCJA ŚWIĄTECZNA", phrase: "PASTERKA O PÓŁNOCY", hint: "Uroczysta msza święta w noc Bożego Narodzenia" },
    { category: "BOŻE NARODZENIE", subCategory: "TRADYCJA ŚWIĄTECZNA", phrase: "PIECZENIE KORZENNYCH PIERNIKÓW", hint: "Świąteczne wypieki z imbirem, cynamonem i miodem" },
    { category: "BOŻE NARODZENIE", subCategory: "TRADYCJA ŚWIĄTECZNA", phrase: "KOLĘDNICY Z GWIAZDĄ BETLEJEMSKĄ", hint: "Barwni goście odwiedzający domy w okresie świąt" },
    { category: "BOŻE NARODZENIE", subCategory: "ZWYCZAJ ŚWIĄTECZNY", phrase: "PREZENTY POD ŚWIĄTECZNĄ CHOINKĄ", hint: "Niespodzianki czekające na domowników po wieczerzy" },
    { category: "BOŻE NARODZENIE", subCategory: "KOLĘDA", phrase: "BÓG SIĘ RODZI MOC DRŻY", hint: "Jedna z najsłynniejszych polskich kolęd Franciszka Karpińskiego" },
    { category: "BOŻE NARODZENIE", subCategory: "KOLĘDA", phrase: "WŚRÓD NOCNEJ CISZY", hint: "Kolęda tradycyjnie otwierająca uroczystą Pasterkę" },
    { category: "BOŻE NARODZENIE", subCategory: "KOLĘDA", phrase: "CICHA NOC ŚWIĘTA NOC", hint: "Uznawana za najpopularniejszą kolędę na świecie" },
    { category: "BOŻE NARODZENIE", subCategory: "KOLĘDA", phrase: "DZISIAJ W BETLEJEM WESOŁA NOWINA", hint: "Radosna kolęda o narodzeniu w Betlejem" },
    { category: "BOŻE NARODZENIE", subCategory: "KOLĘDA", phrase: "PRZYBIEŻELI DO BETLEJEM PASTERZE", hint: "Kolęda o pasterzach grających Dzieciątku na lirze" },
    { category: "BOŻE NARODZENIE", subCategory: "PASTORAŁKA", phrase: "GORE GWIAZDA JEZUSOWI W OBŁOKU", hint: "Żywiołowa pastorałka góralska i ludowa" },
    { category: "BOŻE NARODZENIE", subCategory: "KOLĘDA", phrase: "PÓJDŹMY WSZYSCY DO STAJENKI", hint: "Znana kolęda zachęcająca do odwiedzenia stajenki" },
    { category: "BOŻE NARODZENIE", subCategory: "KOLĘDA", phrase: "LULAJŻE JEZUNIU MOJA PEREŁKO", hint: "Wzruszająca polska kołysanka dla Dzieciątka" },
    { category: "BOŻE NARODZENIE", subCategory: "KOLĘDA", phrase: "ANIOŁ PASTERZOM MÓWIŁ", hint: "Jedna z najstarszych polskich kolęd z XVI wieku" },
    { category: "BOŻE NARODZENIE", subCategory: "KOLĘDA", phrase: "GDY SIĘ CHRYSTUS RODZI", hint: "Tradycyjna kolęda o anielskim śpiewie Gloria" },
    { category: "BOŻE NARODZENIE", subCategory: "KOLĘDA", phrase: "W ŻŁOBIE LEŻY KTÓŻ POBIEŻY", hint: "Kolęda przypisywana Piotrowi Skardze" },
    { category: "BOŻE NARODZENIE", subCategory: "TRADYCJA", phrase: "SZOPKA Z DZIECIĄTKIEM W STAJENCE", hint: "Inscenizacja i dekoracja przedstawiająca narodziny" },
    { category: "BOŻE NARODZENIE", subCategory: "ZWYCZAJ", phrase: "BARSZCZ CZERWONY Z USZKAMI", hint: "Klasyczna zupa wigilijna z uszkami z grzybami" },
    { category: "BOŻE NARODZENIE", subCategory: "ZWYCZAJ", phrase: "KOMPOT Z SUSZONYCH OWOCÓW", hint: "Tradycyjny wigilijny napój z jabłek, śliwek i gruszek" },
    { category: "BOŻE NARODZENIE", subCategory: "ŚWIĘTO", phrase: "ŚWIĘTO TRZECH KRÓLI Z KADZIDŁEM", hint: "Uroczystość Objawienia Pańskiego szóstego stycznia" }
  ],

  "SPORT": [
    { category: "SPORT", subCategory: "PIŁKA NOŻNA", phrase: "RZUT KARNY W DOLNY RÓG", hint: "Strzał z jedenastu metrów tuż przy słupku" },
    { category: "SPORT", subCategory: "LEKKOATLETYKA", phrase: "SKOK O TYCZCE NAD POPRZECZKĄ", hint: "Techniczna dyscyplina ze skokami powyżej 6 metrów" },
    { category: "SPORT", subCategory: "IGRZYSKA", phrase: "ZŁOTY MEDAL IGRZYSK OLIMPIJSKICH", hint: "Najwyższe sportowe trofeum zdobywane co 4 lata" },
    { category: "SPORT", subCategory: "BIEGI", phrase: "BIEG MARATOŃSKI NA CZAS", hint: "Królewski dystans 42 kilometrów i 195 metrów" },
    { category: "SPORT", subCategory: "TENIS", phrase: "SERWIS PO PRZEKĄTNEJ KORTU", hint: "Uderzenie otwierające wymianę tenisową" },
    { category: "SPORT", subCategory: "KOSZYKÓWKA", phrase: "RZUT WOLNY ZZA ŁUKU", hint: "Trafienie do kosza z dystansu za 3 punkty" },
    { category: "SPORT", subCategory: "KOLARSTWO", phrase: "ŻÓŁTA KOSZULKA LIDERA WYŚCIGU", hint: "Maillot jaune noszony na Tour de France" },
    { category: "SPORT", subCategory: "SKOKI NARCIARSKIE", phrase: "SKOKI NARCIARSKIE NA MAMUCIE", hint: "Loty narciarskie powyżej dwustu metrów" },
    { category: "SPORT", subCategory: "PIŁKA NOŻNA", phrase: "BRAMKA STRZELONA Z PRZEWROTKI", hint: "Efektowne nożyce w powietrzu tyłem do bramki" },
    { category: "SPORT", subCategory: "SIATKÓWKA", phrase: "AS SERWISOWY W SIATKÓWCE", hint: "Punkt zdobyty bezpośrednio z pola zagrywki" },
    { category: "SPORT", subCategory: "SZTUKI WALKI", phrase: "CZARNY PAS W JUDO", hint: "Najwyższy stopień mistrzowski w japońskiej walce" },
    { category: "SPORT", subCategory: "PIŁKA NOŻNA", phrase: "FINAŁ LIGI MISTRZÓW", hint: "Najważniejsze klubowe starcie piłkarskie w Europie" },
    { category: "SPORT", subCategory: "FORMUŁA 1", phrase: "SZYBKI PIT STOP W BOKSIE", hint: "Wymiana czterech kół w bolidzie w niespełna 2 sekundy" },
    { category: "SPORT", subCategory: "PŁYWANIE", phrase: "STYL MOTYLKOWY NA BASENIE", hint: "Wymagający styl pływacki zwany potocznie delfinem" },
    { category: "SPORT", subCategory: "BOKS", phrase: "POTĘŻNY NOKAUT W DZIESIĄTEJ RUNDZIE", hint: "Cios kończący pojedynek bokserski przed czasem" },
    { category: "SPORT", subCategory: "HOKEJ", phrase: "STRZAŁ KRĄŻKIEM W SAMO OKIENKO", hint: "Precyzyjne uderzenie kijem hokejowym pod poprzeczkę" },
    { category: "SPORT", subCategory: "SZACHY", phrase: "SZACH I MAT W CENTRUM", hint: "Sytuacja bez wyjścia dla króla na szachownicy" },
    { category: "SPORT", subCategory: "ŻEGLARSTWO", phrase: "REGATY PRZY SILNYM WIETRZE", hint: "Wyścigi jachtów na otwartym akwenie wodnym" },
    { category: "SPORT", subCategory: "TENIS", phrase: "WIMBLEDON NA TRAWIASTEJ NAWIERZCHNI", hint: "Najstarszy i najbardziej prestiżowy turniej wielkoszlemowy" },
    { category: "SPORT", subCategory: "PIŁKA RĘCZNA", phrase: "RZUT ZE SKRZYDŁA DO BRAMKI", hint: "Dynamiczny wyskok skrzydłowego w pole karne" }
  ],

  "HISTORIA": [
    { category: "HISTORIA", subCategory: "ŚREDNIOWIECZE", phrase: "BITWA POD GRUNWALDEM", hint: "Zwycięstwo wojsk polsko-litewskich w 1410 roku" },
    { category: "HISTORIA", subCategory: "POLSKA XVIII W.", phrase: "UCHWALENIE KONSTYTUCJI TRZECIEGO MAJA", hint: "Pierwsza w Europie ustawa zasadnicza z 1791 roku" },
    { category: "HISTORIA", subCategory: "ŚREDNIOWIECZE", phrase: "KORONACJA BOLESŁAWA CHROBREGO", hint: "Pierwszy koronowany król Polski w 1025 roku" },
    { category: "HISTORIA", subCategory: "ŚREDNIOWIECZE", phrase: "CHRZEST POLSKI W GNIEŹNIE", hint: "Przyjęcie chrześcijaństwa przez Mieszka I w 966 roku" },
    { category: "HISTORIA", subCategory: "II WOJNA ŚWIATOWA", phrase: "POWSTANIE WARSZAWSKIE W SIERPNIU", hint: "Bohaterski zryw z 1944 roku trwający 63 dni" },
    { category: "HISTORIA", subCategory: "ODKRYCIA", phrase: "ODKRYCIE AMERYKI PRZEZ KOLUMBA", hint: "Dotarcie wyprawy do Wysp Bahama w 1492 roku" },
    { category: "HISTORIA", subCategory: "WSPÓŁCZESNOŚĆ", phrase: "UPADEK MURU BERLIŃSKIEGO", hint: "Koniec podziału Niemiec i zimnej wojny w 1989 roku" },
    { category: "HISTORIA", subCategory: "RENESANS", phrase: "HOŁD PRUSKI W KRAKOWIE", hint: "Uklęknięcie Albrechta przed Zygmuntem Starym w 1525 r." },
    { category: "HISTORIA", subCategory: "NOWOŻYTNOŚĆ", phrase: "REWOLUCJA FRANCUSKA I BASTYLIA", hint: "Zburzenie paryskiego więzienia w 1789 roku" },
    { category: "HISTORIA", subCategory: "POLSKA", phrase: "OBRONA ZAMKU NA WAWELU", hint: "Siedziba polskich monarchów nad Wisłą w Krakowie" },
    { category: "HISTORIA", subCategory: "I WOJNA ŚWIATOWA", phrase: "TRAKTAT WERSALSKI PO WOJNIE", hint: "Dokument pokojowy podpisany we Francji w 1919 roku" },
    { category: "HISTORIA", subCategory: "STAROŻYTNOŚĆ", phrase: "BUDOWA PIRAMID W GIZIE", hint: "Monumentalne grobowce faraonów nad Nilem" },
    { category: "HISTORIA", subCategory: "POLSKA", phrase: "ODZYSKANIE NIEPODLEGŁOŚCI W LISTOPADZIE", hint: "Powrót Polski na mapy świata w 1918 roku" },
    { category: "HISTORIA", subCategory: "ŚREDNIOWIECZE", phrase: "ZJAZD W GNIEŹNIE Z CESARZEM", hint: "Spotkanie Ottona III z Bolesławem Chrobrym w 1000 r." },
    { category: "HISTORIA", subCategory: "STAROŻYTNOŚĆ", phrase: "UPADEK CESARSTWA RZYMSKIEGO", hint: "Wydarzenie z 476 roku uznawane za koniec starożytności" },
    { category: "HISTORIA", subCategory: "NOWOŻYTNOŚĆ", phrase: "LĄDOWANIE CZŁOWIEKA NA KSIĘŻYCU", hint: "Misja Apollo 11 i słynny krok Neila Armstronga w 1969 r." },
    { category: "HISTORIA", subCategory: "POLSKA", phrase: "POWSTANIE LISTOPADOWE W WARSZAWIE", hint: "Zryw narodowy przeciw carskiemu zaborcy z 1830 roku" },
    { category: "HISTORIA", subCategory: "NOWOŻYTNOŚĆ", phrase: "WYNALAZEK DRUKU PRZEZ GUTENBERGA", hint: "Przełom w rozpowszechnianiu książek z połowy XV wieku" }
  ],

  "GEOGRAFIA": [
    { category: "GEOGRAFIA", subCategory: "GÓRY", phrase: "NAJWYŻSZY SZCZYT KORONY ZIEMI", hint: "Czomolungma wznosząca się na 8848 metrów n.p.m." },
    { category: "GEOGRAFIA", subCategory: "JEZIORA", phrase: "GŁĘBOKIE JEZIORO BAJKAŁ", hint: "Najstarsze i najgłębsze słodkowodne jezioro w Azji" },
    { category: "GEOGRAFIA", subCategory: "REGIONY", phrase: "PÓŁWYSEP SKANDYNAWSKI NA PÓŁNOCY", hint: "Skandynawia z fiordami Norwegii i lasami Szwecji" },
    { category: "GEOGRAFIA", subCategory: "PUSTYNIE", phrase: "PIASZCZYSTA PUSTYNIA SAHARA", hint: "Największa gorąca pustynia rozciągająca się w Afryce" },
    { category: "GEOGRAFIA", subCategory: "OCEANIA", phrase: "WIELKA RAFA KORALOWA", hint: "Podwodny cud natury u wybrzeży Australii" },
    { category: "GEOGRAFIA", subCategory: "RZEKI", phrase: "RZEKA AMAZONKA W AMERYCE", hint: "Rzeka o największym dorzeczu i przepływie na Ziemi" },
    { category: "GEOGRAFIA", subCategory: "WODOSPADY", phrase: "WODOSPAD NIAGARA NA GRANICY", hint: "Kaskady wody między jeziorem Erie i Ontario" },
    { category: "GEOGRAFIA", subCategory: "POLSKA", phrase: "TATRZAŃSKI PARK NARODOWY", hint: "Ochrona najwyższych polskich turni i kozic" },
    { category: "GEOGRAFIA", subCategory: "CIEŚNINY", phrase: "CIEŚNINA GIBRALTARSKA MIĘDZY KONTYNENTAMI", hint: "Wąski pas wody dzielący Europę od Afryki" },
    { category: "GEOGRAFIA", subCategory: "KRAJOBRAZY", phrase: "MALOWNICZE KANIONY W KOLORADO", hint: "Wielki Kanion wyżłobiony przez rzekę w Arizonie" },
    { category: "GEOGRAFIA", subCategory: "WULKANY", phrase: "WULKAN ETNA NA SYCYLII", hint: "Najwyższy i najbardziej aktywny wulkan w Europie" },
    { category: "GEOGRAFIA", subCategory: "OCEANY", phrase: "RÓW MARJAŃSKI NA PACYFIKU", hint: "Najgłębsze znane miejsce na dnie oceanu (ok. 11 km)" },
    { category: "GEOGRAFIA", subCategory: "WYSPY", phrase: "ZIELONA WYSPA GRENLANDIA", hint: "Największa wyspa świata pokryta lądolodem" },
    { category: "GEOGRAFIA", subCategory: "POLSKA", phrase: "KRAINA TYSIĄCA JEZIOR MAZURY", hint: "Region z jeziorami Śniardwy i Mamry" },
    { category: "GEOGRAFIA", subCategory: "AMERYKA PŁD.", phrase: "PASYMO GÓRSKIE ANDY", hint: "Najdłuższy łańcuch górski na Ziemi wzdłuż Pacyfiku" },
    { category: "GEOGRAFIA", subCategory: "AZJA", phrase: "SZCZYTY HIMALAJÓW W CHMURACH", hint: "Najwyższy łańcuch górski z wieloma ośmiotysięcznikami" },
    { category: "GEOGRAFIA", subCategory: "RZECZNE DELTY", phrase: "DELTA RZEKI NIL", hint: "Urodzajne ujście najdłuższej rzeki Afryki do morza" }
  ],

  "JEZYK_POLSKI": [
    { category: "JĘZYK POLSKI", subCategory: "PRZYSŁOWIE", phrase: "BEZ PRACY NIE MA KOŁACZY", hint: "Przysłowie o konieczności wysiłku dla osiągnięcia celu" },
    { category: "JĘZYK POLSKI", subCategory: "PRZYSŁOWIE", phrase: "GDY KOTA NIE MA MYSZY", hint: "Swawola i harce pod nieobecność przełożonego" },
    { category: "JĘZYK POLSKI", subCategory: "PRZYSŁOWIE", phrase: "CO DWIE GŁOWY TO NIE", hint: "Wspólne radzenie przynosi lepsze pomysły niż w pojedynkę" },
    { category: "JĘZYK POLSKI", subCategory: "PRZYSŁOWIE", phrase: "NIE WSZYSTKO ZŁOTO CO SIĘ", hint: "Ostrzeżenie przed ocenianiem rzeczy po samym blasku" },
    { category: "JĘZYK POLSKI", subCategory: "PRZYSŁOWIE", phrase: "KOMU W DROGĘ TEMU CZAS", hint: "Powiedzenie na pożegnanie przed wyruszeniem w trasę" },
    { category: "JĘZYK POLSKI", subCategory: "PRZYSŁOWIE", phrase: "APETYT ROŚNIE W MIARĘ JEDZENIA", hint: "Im więcej osiągamy, tym większe mamy wymagania" },
    { category: "JĘZYK POLSKI", subCategory: "PRZYSŁOWIE", phrase: "CUDZE CHWALICIE SWEGO NIE ZNACIE", hint: "Warto doceniać piękno i tradycję własnego kraju" },
    { category: "JĘZYK POLSKI", subCategory: "PRZYSŁOWIE", phrase: "KTO POD KIM DOŁKI KOPIE", hint: "Kto knuje intrygi przeciw innym, sam w nie wpada" },
    { category: "JĘZYK POLSKI", subCategory: "PRZYSŁOWIE", phrase: "LEPSZY WRÓBEL W GARŚCI", hint: "Pewna mała korzyść lepsza od niepewnego gołębia" },
    { category: "JĘZYK POLSKI", subCategory: "PRZYSŁOWIE", phrase: "BABA Z WOZU KONIOM LŻEJ", hint: "Humorystyczne powiedzenie o pozbyciu się problemu" },
    { category: "JĘZYK POLSKI", subCategory: "PRZYSŁOWIE", phrase: "ZIARNKO DO ZIARNA A BĘDZIE", hint: "Mądrość o cierpliwym i regularnym oszczędzaniu" },
    { category: "JĘZYK POLSKI", subCategory: "PRZYSŁOWIE", phrase: "JAK KUBA BOGU TAK BÓG", hint: "Zasada wzajemności w traktowaniu drugiego człowieka" },
    { category: "JĘZYK POLSKI", subCategory: "PRZYSŁOWIE", phrase: "GĄSKI SWÓJ JĘZYK MAJĄ", hint: "Mikołaj Rej: Polacy nie gęsi, iż swój język mają" },
    { category: "JĘZYK POLSKI", subCategory: "PRZYSŁOWIE", phrase: "KTO RANO WSTAJE TEMU BÓG", hint: "Mądrość zachęcająca do porannej pracowitości" },
    { category: "JĘZYK POLSKI", subCategory: "PRZYSŁOWIE", phrase: "CZŁOWIEK STRZELA A PAN BÓG", hint: "Losy ludzkich planów bywają nieprzewidywalne" },
    { category: "JĘZYK POLSKI", subCategory: "POWIEDZENIE", phrase: "OWINĄĆ SOBIE KOGOŚ WOKÓŁ PALCA", hint: "Całkowicie podporządkować sobie drugą osobę" },
    { category: "JĘZYK POLSKI", subCategory: "POWIEDZENIE", phrase: "WIERCIĆ DZIURĘ W BRZUCHU", hint: "Nieustannie i natrętnie o coś dopytywać" }
  ],

  "POLIGLOTA": [
    { category: "POLIGLOTA", subCategory: "ŁACINA", phrase: "CARPE DIEM QUAM MINIMUM", hint: "Horacy: Chwytaj dzień i jak najmniej ufaj przyszłości" },
    { category: "POLIGLOTA", subCategory: "ŁACINA", phrase: "VENI VIDI VICI", hint: "Cezar: Przybyłem, zobaczyłem, zwyciężyłem" },
    { category: "POLIGLOTA", subCategory: "ŁACINA", phrase: "ALEA IACTA EST", hint: "Cezar nad rzeką Rubikon: Kości zostały rzucone" },
    { category: "POLIGLOTA", subCategory: "HISZPAŃSKI", phrase: "HASTA LA VISTA BABY", hint: "Kultowe pożegnanie z filmu Terminator 2" },
    { category: "POLIGLOTA", subCategory: "ANGIELSKI", phrase: "ALL YOU NEED IS LOVE", hint: "Tytuł i refren słynnego przeboju The Beatles" },
    { category: "POLIGLOTA", subCategory: "ANGIELSKI", phrase: "TO BE OR NOT TO", hint: "Hamlet Szekspira: Być albo nie być" },
    { category: "POLIGLOTA", subCategory: "FRANCUSKI", phrase: "CEST LA VIE MON AMI", hint: "Takie jest życie, mój drogi przyjacielu" },
    { category: "POLIGLOTA", subCategory: "WŁOSKI", phrase: "LA DOLCE VITA", hint: "Włoskie powiedzenie o słodkim, beztroskim życiu" },
    { category: "POLIGLOTA", subCategory: "ŁACINA", phrase: "DEUS EX MACHINA", hint: "Niespodziewane rozwiązanie zawiłej intrygi" },
    { category: "POLIGLOTA", subCategory: "ŁACINA", phrase: "IN VINO VERITAS", hint: "Starożytna mądrość rzymska: W winie leży prawda" },
    { category: "POLIGLOTA", subCategory: "ANGIELSKI", phrase: "TIME IS MONEY MY FRIEND", hint: "Czas to pieniądz, mój przyjacielu" },
    { category: "POLIGLOTA", subCategory: "SUAHILI", phrase: "HAKUNA MATATA BEZ ZMARTWIEŃ", hint: "Afrykańskie motto oznaczające brak trosk" },
    { category: "POLIGLOTA", subCategory: "ANGIELSKI", phrase: "NO PAIN NO GAIN", hint: "Bez wysiłku i potu nie ma sukcesu" },
    { category: "POLIGLOTA", subCategory: "ŁACINA", phrase: "PER ASPERA AD ASTRA", hint: "Przez ciernie do gwiazd" },
    { category: "POLIGLOTA", subCategory: "ŁACINA", phrase: "COGITO ERGO SUM", hint: "Kartezjusz: Myślę, więc jestem" },
    { category: "POLIGLOTA", subCategory: "HISZPAŃSKI", phrase: "VIVA LA VIDA", hint: "Niech żyje życie – tytuł obrazu Fridy Kahlo i piosenki" },
    { category: "POLIGLOTA", subCategory: "FRANCUSKI", phrase: "DEJA VU PONOWNIE", hint: "Złudzenie, że przeżywa się daną chwilę po raz drugi" },
    { category: "POLIGLOTA", subCategory: "ŁACINA", phrase: "STATUS QUO W POLITYCE", hint: "Obecny, niezmieniony stan rzeczy" }
  ]
};

// Zgodność wsteczna z dotychczasowym kodem
const CHRISTMAS_PHRASES = GAME_PHRASES["BOZE_NARODZENIE"];

// Funkcja pobierająca listę haseł dla zadanej kategorii
function getPhrasesByCategory(categoryKey = "ALL") {
  if (categoryKey === "ALL") {
    let combined = [];
    Object.keys(GAME_PHRASES).forEach(key => {
      combined = combined.concat(GAME_PHRASES[key]);
    });
    return combined;
  }
  return GAME_PHRASES[categoryKey] || GAME_PHRASES["BOZE_NARODZENIE"];
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { GAME_PHRASES, CHRISTMAS_PHRASES, getPhrasesByCategory };
}
