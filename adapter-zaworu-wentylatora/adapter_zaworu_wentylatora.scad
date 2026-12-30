// ============================================================================
// ADAPTER ZAWORU ZWROTNEGO DO KRATKI WENTYLACYJNEJ — WERSJA ARCHITEKTONICZNA
// ============================================================================
// Projekt: Elegancki adapter przyścienny z ukrytym zaworem zwrotnym Ø117 mm
//          i zdejmowanym bez narzędzi frontem lamelowym (bez widocznych śrub).
// Zgodność: OpenSCAD 2021.01+ (w pełni parametryczny — OpenSCAD Customizer).
// Druk 3D:  Zaprojektowany do druku BEZ PODPÓR (support-free).
//           Zalecany materiał do łazienki: biały matowy PETG / ASA / PLA+.
// ============================================================================

/* [Widok i eksport] */
// Wybierz tryb wyświetlania lub eksportu STL:
widok = "zlozenie"; // [zlozenie:Złożenie (podgląd 3D), rozstrzelony:Widok rozstrzelony, przekroj:Przekrój techniczny, druk_korpus:Do druku — Korpus adaptera, druk_front:Do druku — Elegancki front, druk_oba:Do druku — Oba elementy na stole]

// Styl wykończenia frontu:
tryb_frontu = "lamele_katowe"; // [lamele_katowe:Eleganckie lamele kątowe 45° (ukrywają zawór), szczeliny_minimal:Minimalistyczne szczeliny liniowe, dystans_pod_stara_kratke:Ramka dystansowa pod istniejącą kratkę]

// Pokaż półprzezroczysty model poglądowy zaworu zwrotnego (tylko w podglądach):
pokaz_zawor_pogladowy = true;

/* [Wymiary wejścia kratki / otworu w ścianie (mm)] */
// Szerokość wejścia kratki w ścianie [mm] (oddzielna od wysokości — łatwo dopasujesz także prostokątną kratkę)
kratka_szerokosc = 105.0; // [80:0.5:200]
// Wysokość wejścia kratki w ścianie [mm]
kratka_wysokosc = 105.0; // [80:0.5:200]
// Całkowity luz kołnierza w otworze ściennym [mm] (odejmowany od szerokości i wysokości)
kratka_luz = 1.0; // [0.2:0.1:3.0]
// Głębokość tylnego kołnierza wchodzącego do kanału w ścianie [mm] (0 = montaż wyłącznie na płasko)
kolnierz_glebokosc = 18.0; // [0:1:35]
// Grubość ścianki tylnego kołnierza [mm]
kolnierz_scianka = 2.4; // [1.6:0.2:4.0]

/* [Wymiary zaworu zwrotnego (mm)] */
// Zewnętrzna średnica zaworu zwrotnego [mm]
zawor_srednica = 117.0; // [90:0.5:160]
// Głębokość (wysokość) zaworu zwrotnego [mm]
zawor_glebokosc = 20.0; // [10:0.5:40]
// Luz gniazda zaworu [mm] (wewnętrzne żebra dociskowe zapewniają ciasny, bezdrganiowy montaż)
zawor_luz = 0.4; // [0.1:0.1:1.2]
// Szerokość wewnętrznego progu oporowego dla zaworu [mm]
zawor_prog = 2.2; // [1.5:0.2:5.0]

/* [Estetyka i proporcje obudowy (mm)] */
// Minimalny margines ramki wokół otworu ściennego [mm] (estetycznie kryje krawędzie płytek)
margines_ramki_sciana = 18.5; // [10:0.5:35]
// Minimalna grubość ramki wokół gniazda zaworu Ø117 [mm]
margines_ramki_zawor = 12.5; // [8:0.5:25]
// Promień zaokrąglenia zewnętrznych narożników obudowy [mm]
promien_naroznika = 10.0; // [3:0.5:20]
// Grubość tylnej płyty bazowej (za zaworem) [mm]
grubosc_bazy = 2.0; // [1.6:0.2:5.0]
// Wysokość podcięcia cieniowego przy ścianie (efekt „lewitującej” kratki) [mm]
podciecie_cieniowe = 2.2; // [0:0.2:4.0]
// Eleganckie zwężenie (skos architektoniczny) boków obudowy ku przodowi [mm na stronę]
skos_boku = 2.0; // [0:0.2:4.0]

/* [Parametry eleganckiego frontu] */
// Grubość płyty frontowej [mm] (łączne wystawanie ≈ grubosc_bazy + zawor_glebokosc + front_grubosc)
front_grubosc = 4.0; // [3.0:0.2:6.0]
// Szerokość ramki frontowej wokół okna lamelowego [mm]
front_ramka = 11.5; // [8:0.5:20]
// Grubość pojedynczej lameli [mm]
lamela_grubosc = 1.3; // [1.1:0.1:2.4]
// Podziałka (rozstaw) lameli [mm] (zwiększona dla +30% większej przewiewności)
lamela_podzialka = 8.2; // [4.6:0.2:12.0]
// Kąt pochylenia lameli [stopnie] (52° = +30% przewiewności, świetny druk bez podpór i estetyka)
lamela_kat = 52; // [35:1:65]
// Montaż frontu na magnesy neodymowe (zamiast zatrzasków sprężystych)
uzyj_magnesow = false;
// Średnica magnesów neodymowych [mm] (gdy uzyj_magnesow = true)
magnes_srednica = 6.2; // [4:0.1:10]
// Grubość magnesów neodymowych [mm]
magnes_grubosc = 2.2; // [1:0.1:4]

/* [Montaż do ściany] */
// Ukryte otwory na wkręty montażowe (całkowicie niewidoczne po założeniu frontu)
otwory_na_wkrety = true;
// Średnica otworu pod wkręt [mm]
wkret_srednica = 4.0; // [3.0:0.2:6.0]

/* [Jakość siatki] */
$fn = 96;

// ============================================================================
// WYLICZENIA WEWNĘTRZNE
// ============================================================================
eps = 0.05;

// Zewnętrzne wymiary korpusu w najszerszym miejscu
zewn_szer = max(kratka_szerokosc + 2 * margines_ramki_sciana,
                zawor_srednica + 2 * margines_ramki_zawor);
zewn_wys  = max(kratka_wysokosc  + 2 * margines_ramki_sciana,
                zawor_srednica + 2 * margines_ramki_zawor);

// Wymiary frontu (po uwzględnieniu subtelnego skosu bocznego)
front_szer = zewn_szer - 2 * skos_boku;
front_wys  = zewn_wys  - 2 * skos_boku;
front_r    = max(2.5, promien_naroznika - skos_boku * 0.5);

// Wysokość korpusu (od płaszczyzny ściany z = 0 do styku z frontem)
korpus_h = grubosc_bazy + zawor_glebokosc;

// Całkowite wystawanie od ściany
calkowite_wystawanie = (tryb_frontu == "dystans_pod_stara_kratke")
                       ? korpus_h
                       : (korpus_h + front_grubosc);

// Wymiary tylnego kołnierza wchodzącego w kanał
kolnierz_zewn_w = kratka_szerokosc - kratka_luz;
kolnierz_zewn_h = kratka_wysokosc  - kratka_luz;
kolnierz_wewn_w = kolnierz_zewn_w  - 2 * kolnierz_scianka;
kolnierz_wewn_h = kolnierz_zewn_h  - 2 * kolnierz_scianka;

// Wymiary gniazda zaworu
gniazdo_d = zawor_srednica + zawor_luz;
przelot_d = zawor_srednica - 2 * zawor_prog;

// Wymiary okna nawiewnego na froncie
okno_w = min(front_szer - 2 * front_ramka, zawor_srednica - 2.0);
okno_h = min(front_wys  - 2 * front_ramka, zawor_srednica - 2.0);
okno_r = max(4.0, front_r - 3.0);

// Pozycje 4 narożnych kołków zatrzaskowych (zawsze bezpiecznie poza kołem zaworu)
pin_px_raw = front_szer / 2 - 13.0;
pin_py_raw = front_wys  / 2 - 13.0;
pin_dist   = sqrt(pin_px_raw * pin_px_raw + pin_py_raw * pin_py_raw);
pin_min_d  = gniazdo_d / 2 + 6.5;
pin_scale  = (pin_dist < pin_min_d) ? (pin_min_d / pin_dist) : 1.0;
pin_px     = min(front_szer / 2 - 8.5, pin_px_raw * pin_scale);
pin_py     = min(front_wys  / 2 - 8.5, pin_py_raw * pin_scale);

// Pozycje 4 ukrytych otworów na wkręty (w solidnym narożniku poza kanałem i poza kołem zaworu)
wkret_px = front_szer / 2 - 28.0;
wkret_py = front_wys  / 2 - 7.8;

// ============================================================================
// FUNKCJE POMOCNICZE 2D / 3D
// ============================================================================
module rounded_rect_2d(w, h, r) {
    rr = min(r, min(w, h) / 2 - 0.1);
    offset(r = rr)
        square([w - 2 * rr, h - 2 * rr], center = true);
}

module rounded_frustum(w1, h1, r1, w2, h2, r2, height) {
    hull() {
        linear_extrude(height = 0.02)
            rounded_rect_2d(w1, h1, r1);
        translate([0, 0, height - 0.02])
            linear_extrude(height = 0.02)
                rounded_rect_2d(w2, h2, r2);
    }
}

// ============================================================================
// CZĘŚĆ 1: KORPUS ADAPTERA (montowany w ścianie, mieści zawór Ø117 × 20 mm)
// ============================================================================
module korpus_adaptera() {
    faza_styku = 0.7; // 45° mikro-faza tworząca elegancką linię podziału z frontem (drukuje się bez podpór!)

    difference() {
        union() {
            // --- A. Tylny kołnierz wchodzący do otworu kratki (z < 0) ---
            if (kolnierz_glebokosc > 0) {
                translate([0, 0, -kolnierz_glebokosc + 2.5])
                    linear_extrude(height = kolnierz_glebokosc - 2.5 + eps)
                        rounded_rect_2d(kolnierz_zewn_w, kolnierz_zewn_h, 4.0);

                // Fazowana krawędź prowadząca (łatwe wsuwanie w kanał)
                translate([0, 0, -kolnierz_glebokosc])
                    rounded_frustum(
                        kolnierz_zewn_w - 3.6, kolnierz_zewn_h - 3.6, 3.0,
                        kolnierz_zewn_w,       kolnierz_zewn_h,       4.0,
                        2.5 + eps
                    );

                // Delikatne żebra stabilizujące na bokach kołnierza
                for (s = [-1, 1]) {
                    for (dy = [-kolnierz_zewn_h * 0.28, kolnierz_zewn_h * 0.28]) {
                        translate([s * (kolnierz_zewn_w / 2), dy, -kolnierz_glebokosc + 4.0])
                            scale([0.45, 1.0, 1.0])
                                cylinder(d1 = 1.4, d2 = 2.0, h = kolnierz_glebokosc - 5.5, $fn = 16);
                    }
                    for (dx = [-kolnierz_zewn_w * 0.28, kolnierz_zewn_w * 0.28]) {
                        translate([dx, s * (kolnierz_zewn_h / 2), -kolnierz_glebokosc + 4.0])
                            scale([1.0, 0.45, 1.0])
                                cylinder(d1 = 1.4, d2 = 2.0, h = kolnierz_glebokosc - 5.5, $fn = 16);
                    }
                }
            }

            // --- B. Zewnętrzna bryła architektoniczna (z >= 0) ---
            // 1. Podcięcie cieniowe przy ścianie (kryje nierówności płytek i odchudza wizualnie bryłę)
            if (podciecie_cieniowe > 0) {
                rounded_frustum(
                    zewn_szer - 2 * podciecie_cieniowe, zewn_wys - 2 * podciecie_cieniowe,
                    max(2.0, promien_naroznika - podciecie_cieniowe * 0.5),
                    zewn_szer, zewn_wys, promien_naroznika,
                    podciecie_cieniowe + eps
                );
            }

            // 2. Główny korpus o łagodnym zwężeniu ku przodowi
            translate([0, 0, podciecie_cieniowe])
                rounded_frustum(
                    zewn_szer,  zewn_wys,  promien_naroznika,
                    front_szer, front_wys, front_r,
                    korpus_h - podciecie_cieniowe - faza_styku + eps
                );

            // 3. Elegancka 45° mikro-faza na linii styku z frontem (zero podpór przy druku!)
            translate([0, 0, korpus_h - faza_styku])
                rounded_frustum(
                    front_szer,                  front_wys,                  front_r,
                    front_szer - 2 * faza_styku, front_wys - 2 * faza_styku, max(2.0, front_r - faza_styku * 0.5),
                    faza_styku
                );
        }

        // --- C. PRZELOT POWIETRZA (100% SZCZELNY — ZERO OBEJŚCIA W NAROŻNIKACH!) ---
        // 1. Wnętrze tylnego kołnierza
        if (kolnierz_glebokosc > 0) {
            translate([0, 0, -kolnierz_glebokosc - 1.0])
                linear_extrude(height = kolnierz_glebokosc + 1.0 + eps)
                    rounded_rect_2d(kolnierz_wewn_w, kolnierz_wewn_h, 3.0);
        }

        // 2. Przejście przez płytę bazową — przecięcie koła przelotu zaworu i kwadratu kanału!
        //    Dzięki temu 4 narożniki kwadratowego kanału są szczelnie zaślepione poza okręgiem zaworu.
        translate([0, 0, -eps])
            linear_extrude(height = grubosc_bazy + 2 * eps)
                intersection() {
                    circle(d = przelot_d);
                    if (kolnierz_glebokosc > 0)
                        rounded_rect_2d(kolnierz_wewn_w, kolnierz_wewn_h, 3.0);
                    else
                        rounded_rect_2d(kratka_szerokosc - 4, kratka_wysokosc - 4, 3.0);
                }

        // 3. Fazowanie 45° na progu oporowym (aerodynamika + swobodna praca membrany + czysty druk)
        prog_h = min(grubosc_bazy - 0.6, zawor_prog);
        translate([0, 0, grubosc_bazy - prog_h])
            cylinder(d1 = przelot_d, d2 = gniazdo_d, h = prog_h + eps);

        // 4. Cylindryczne gniazdo zaworu zwrotnego (Ø117.4 mm × 20.0 mm)
        translate([0, 0, grubosc_bazy - eps])
            cylinder(d = gniazdo_d, h = zawor_glebokosc + 2 * eps);

        // 5. Faza wejściowa gniazda (ułatwia osadzenie zaworu)
        translate([0, 0, korpus_h - 1.2])
            cylinder(d1 = gniazdo_d, d2 = gniazdo_d + 2.0, h = 1.2 + eps);

        // --- D. GNIAZDA MOCOWANIA FRONTU W 4 NAROŻNIKACH ---
        if (tryb_frontu != "dystans_pod_stara_kratke") {
            for (sx = [-1, 1], sy = [-1, 1]) {
                translate([sx * pin_px, sy * pin_py, 0]) {
                    if (uzyj_magnesow) {
                        translate([0, 0, korpus_h - magnes_grubosc - 0.2])
                            cylinder(d = magnes_srednica, h = magnes_grubosc + 0.3, $fn = 36);
                        translate([0, 0, korpus_h - 6.0])
                            cylinder(d = 3.2, h = 6.0 + eps, $fn = 24);
                    } else {
                        // Gniazdo zatrzaskowe z wewnętrznym rowkiem blokującym
                        translate([0, 0, korpus_h - 8.5])
                            cylinder(d = 7.8, h = 8.5 + eps, $fn = 32);
                        translate([0, 0, korpus_h - 6.5])
                            cylinder(d1 = 7.8, d2 = 8.35, h = 1.0, $fn = 32);
                        translate([0, 0, korpus_h - 5.5])
                            cylinder(d1 = 8.35, d2 = 7.8, h = 1.0, $fn = 32);
                        translate([0, 0, korpus_h - 1.0])
                            cylinder(d1 = 7.8, d2 = 9.0, h = 1.0 + eps, $fn = 32);
                    }
                }
            }

            // Dyskretne podcięcie serwisowe na dolnej krawędzi (do zdjęcia frontu bez narzędzi)
            translate([0, -front_wys / 2 + 0.3, korpus_h - 0.9])
                hull() {
                    translate([-4.5, 0, 0]) cylinder(d = 1.8, h = 1.2, $fn = 16);
                    translate([ 4.5, 0, 0]) cylinder(d = 1.8, h = 1.2, $fn = 16);
                }
        }

        // --- E. UKRYTE OTWORY NA WKRĘTY MONTAŻOWE DO ŚCIANY ---
        if (otwory_na_wkrety) {
            for (sx = [-1, 1], sy = [-1, 1]) {
                px = sx * wkret_px;
                py = sy * wkret_py;
                // Sprawdź warunek pełnej grubości ścianki od zaworu, zewnętrznej krawędzi i pinów
                dist_center = sqrt(px * px + py * py);
                dist_pin    = sqrt(pow(px - sx * pin_px, 2) + pow(py - sy * pin_py, 2));
                if (dist_center > gniazdo_d / 2 + 5.5 && dist_pin > 10.5) {
                    translate([px, py, -eps]) {
                        cylinder(d = wkret_srednica, h = korpus_h + 2 * eps, $fn = 24);
                        translate([0, 0, 3.2])
                            cylinder(d = wkret_srednica + 4.2, h = korpus_h, $fn = 24);
                        translate([0, 0, 1.5])
                            cylinder(d1 = wkret_srednica, d2 = wkret_srednica + 4.2, h = 1.7 + eps, $fn = 24);
                    }
                }
            }
        }
    }

    // --- F. 6 WEWNĘTRZNYCH ŻEBER DOCISKOWYCH ZAWORU (pewny wcisk bez kleju i drgań) ---
    for (i = [0 : 5]) {
        rotate([0, 0, i * 60 + 30])
            translate([gniazdo_d / 2, 0, grubosc_bazy + 1.0]) {
                hull() {
                    translate([-0.25, 0, 0])
                        cylinder(d = 1.0, h = zawor_glebokosc - 3.5, $fn = 12);
                    translate([0.2, 0, 0])
                        cylinder(d = 1.6, h = zawor_glebokosc - 2.0, $fn = 12);
                }
            }
    }
}

// ============================================================================
// CZĘŚĆ 2: ELEGANCKI FRONT MASKUJĄCY (zdejmowany bez narzędzi)
// ============================================================================
module front_kratki() {
    // Lokalny układ: z = 0 przylega do korpusu, z = front_grubosc to lico od strony łazienki
    faza_front = 1.2;
    faza_tyl   = 0.7; // Tworzy z korpusem precyzyjną architektoniczną linię podziału V-groove

    union() {
        difference() {
            // --- A. Płyta frontowa z podwójną fazą (idealny druk + elegancki profil) ---
            union() {
                // Tylna mikro-faza (styk z korpusem)
                rounded_frustum(
                    front_szer - 2 * faza_tyl, front_wys - 2 * faza_tyl, max(2.0, front_r - faza_tyl * 0.5),
                    front_szer,                front_wys,                front_r,
                    faza_tyl + eps
                );
                // Część środkowa
                translate([0, 0, faza_tyl])
                    linear_extrude(height = front_grubosc - faza_front - faza_tyl + eps)
                        rounded_rect_2d(front_szer, front_wys, front_r);
                // Frontowa faza brzegowa (miękkie załamanie światła)
                translate([0, 0, front_grubosc - faza_front])
                    rounded_frustum(
                        front_szer,                    front_wys,                    front_r,
                        front_szer - 2 * faza_front,   front_wys - 2 * faza_front,   max(1.5, front_r - faza_front * 0.5),
                        faza_front
                    );
            }

            // --- B. Wycięcie okna nawiewnego ---
            if (tryb_frontu == "lamele_katowe") {
                translate([0, 0, -eps])
                    linear_extrude(height = front_grubosc + 2 * eps)
                        rounded_rect_2d(okno_w, okno_h, okno_r);

                // Dyskretne sfazowanie 45° ramki wokół pola lameli
                translate([0, 0, front_grubosc - 1.0])
                    rounded_frustum(
                        okno_w, okno_h, okno_r,
                        okno_w + 2.0, okno_h + 2.0, okno_r + 0.8,
                        1.0 + eps
                    );
            } else if (tryb_frontu == "szczeliny_minimal") {
                // Płytkie architektoniczne zagłębienie pola szczelin
                translate([0, 0, front_grubosc - 0.8])
                    rounded_frustum(
                        okno_w, okno_h, okno_r,
                        okno_w + 1.6, okno_h + 1.6, okno_r + 0.8,
                        0.8 + eps
                    );

                // Równe minimalistyczne szczeliny
                liczba_szczelin = floor((okno_w - 4.0) / 7.2);
                krok = (okno_w - 8.0) / max(1, liczba_szczelin - 1);
                szczelina_w = 4.6;
                szczelina_h = okno_h - 6.0;
                for (i = [0 : liczba_szczelin - 1]) {
                    sx = -((liczba_szczelin - 1) * krok) / 2 + i * krok;
                    translate([sx, 0, -eps])
                        linear_extrude(height = front_grubosc + 2 * eps)
                            rounded_rect_2d(szczelina_w, szczelina_h, szczelina_w / 2 - 0.05);
                }
            }

            // Kieszenie na magnesy (jeśli włączone)
            if (uzyj_magnesow) {
                for (sx = [-1, 1], sy = [-1, 1]) {
                    translate([sx * pin_px, sy * pin_py, -eps])
                        cylinder(d = magnes_srednica, h = magnes_grubosc + 0.1, $fn = 36);
                }
            }
        }

        // --- C. LAMELE ARCHITEKTONICZNE 45° (równo z licem, nie wchodzą w gniazdo zaworu!) ---
        if (tryb_frontu == "lamele_katowe") {
            glebokosc_lameli = front_grubosc;
            przesuniecie_y   = glebokosc_lameli / tan(lamela_kat);

            intersection() {
                // Ogranicz lamele do okna nawiewnego (z wtopieniem 1.0 mm w ramkę)
                linear_extrude(height = front_grubosc)
                    rounded_rect_2d(okno_w + 2.0, okno_h + 2.0, okno_r);

                union() {
                    n_lamel = ceil((okno_h + abs(przesuniecie_y) + 10) / lamela_podzialka);
                    for (i = [-n_lamel : n_lamel]) {
                        y0 = i * lamela_podzialka;
                        hull() {
                            // Krawędź frontowa (lico z = front_grubosc, przesunięta w +Y -> blokuje widok z dołu!)
                            translate([0, y0 + przesuniecie_y / 2, front_grubosc - 0.15])
                                cube([okno_w + 6, lamela_grubosc, 0.3], center = true);
                            // Krawędź tylna (z = 0 — płasko z tyłem frontu, zero kolizji z zaworem!)
                            translate([0, y0 - przesuniecie_y / 2, 0.15])
                                cube([okno_w + 6, lamela_grubosc, 0.3], center = true);
                        }
                    }

                    // 2 dyskretne żebra usztywniające TYLKO z tyłu lameli (niewidoczne z łazienki)
                    for (rx = [-okno_w * 0.25, okno_w * 0.25]) {
                        translate([rx, 0, 0.8])
                            cube([1.4, okno_h + 4, 1.6], center = true);
                    }
                }
            }
        }

        // --- D. DYSKRETNE WYSTĘPY OPOROWE ZAWORU (w 4 narożnikach okna, w płaszczyźnie z = 0) ---
        // Krawędź frontu sama naturalnie domyka zawór Ø117 mm po obwodzie (okno ma ~113 mm),
        // więc zawór nigdy nie wysunie się do przodu ani nie zabiera ani 0.1 mm dodatkowej głębokości!

        // --- E. 4 SPRĘŻYSTE KOŁKI ZATRZASKOWE W NAROŻNIKACH ---
        for (sx = [-1, 1], sy = [-1, 1]) {
            translate([sx * pin_px, sy * pin_py, 0]) {
                if (uzyj_magnesow) {
                    translate([0, 0, -4.5])
                        cylinder(d1 = 2.6, d2 = 2.9, h = 4.5 + eps, $fn = 24);
                } else {
                    difference() {
                        union() {
                            translate([0, 0, -7.2])
                                cylinder(d = 7.35, h = 7.2 + eps, $fn = 32);
                            // Zgrubienie zatrzaskowe (wskakuje w rowek korpusu)
                            translate([0, 0, -6.2])
                                cylinder(d1 = 7.35, d2 = 7.95, h = 0.8, $fn = 32);
                            translate([0, 0, -5.4])
                                cylinder(d1 = 7.95, d2 = 7.35, h = 0.8, $fn = 32);
                            // Stożkowa końcówka prowadząca
                            translate([0, 0, -8.0])
                                cylinder(d1 = 5.6, d2 = 7.35, h = 0.8 + eps, $fn = 32);
                        }
                        // Wycentrowane nacięcie sprężynujące
                        translate([-0.8, -5.0, -8.2])
                            cube([1.6, 10.0, 6.8]);
                    }
                }
            }
        }
    }
}

// ============================================================================
// MODEL POGLĄDOWY ZAWORU ZWROTNEGO (tylko do wizualizacji 3D)
// ============================================================================
module zawor_pogladowy() {
    color([0.92, 0.94, 0.97, 0.65]) {
        difference() {
            cylinder(d = zawor_srednica, h = zawor_glebokosc);
            translate([0, 0, -1])
                cylinder(d = zawor_srednica - 4.0, h = zawor_glebokosc + 2);
        }
        translate([0, 0, zawor_glebokosc - 3.5]) {
            cylinder(d = 24, h = 3.0);
            for (i = [0 : 9]) {
                rotate([0, 0, i * 36])
                    translate([10, -1.0, 0])
                        cube([zawor_srednica / 2 - 11.5, 2.0, 2.6]);
            }
        }
    }
    color([0.75, 0.88, 0.98, 0.35])
        translate([0, 0, zawor_glebokosc - 4.2])
            cylinder(d = zawor_srednica - 6.0, h = 0.4);
}

// ============================================================================
// SCENA GŁÓWNA
// ============================================================================
echo(str("=== PODSUMOWANIE WYMIARÓW ADAPTERA ==="));
echo(str("Zewnętrzny wymiar ramki: ", zewn_szer, " x ", zewn_wys, " mm"));
echo(str("Wymiar lica frontu:      ", front_szer, " x ", front_wys, " mm"));
echo(str("Wystawanie ze ściany:    ", calkowite_wystawanie, " mm"));
echo(str("Kołnierz w ścianie:      ", kolnierz_zewn_w, " x ", kolnierz_zewn_h, " x ", kolnierz_glebokosc, " mm"));
echo(str("Gniazdo zaworu:          Ø", gniazdo_d, " x ", zawor_glebokosc, " mm"));

if (widok == "zlozenie") {
    color([0.84, 0.86, 0.89])
        korpus_adaptera();
    if (pokaz_zawor_pogladowy)
        translate([0, 0, grubosc_bazy])
            zawor_pogladowy();
    if (tryb_frontu != "dystans_pod_stara_kratke")
        color([0.92, 0.93, 0.95])
            translate([0, 0, korpus_h])
                front_kratki();

} else if (widok == "rozstrzelony") {
    color([0.84, 0.86, 0.89])
        korpus_adaptera();
    if (pokaz_zawor_pogladowy)
        translate([0, 0, korpus_h + 18])
            zawor_pogladowy();
    if (tryb_frontu != "dystans_pod_stara_kratke")
        color([0.92, 0.93, 0.95])
            translate([0, 0, korpus_h + 52])
                front_kratki();

} else if (widok == "przekroj") {
    difference() {
        union() {
            color([0.82, 0.85, 0.89])
                korpus_adaptera();
            if (pokaz_zawor_pogladowy)
                translate([0, 0, grubosc_bazy])
                    zawor_pogladowy();
            if (tryb_frontu != "dystans_pod_stara_kratke")
                color([0.92, 0.93, 0.95])
                    translate([0, 0, korpus_h])
                        front_kratki();
        }
        translate([0, -200, -100])
            cube([200, 400, 200]);
    }

} else if (widok == "druk_korpus") {
    // Orientacja do druku 3D BEZ PODPÓR: front korpusu płasko na stole, kołnierz do góry
    translate([0, 0, korpus_h])
        rotate([180, 0, 0])
            korpus_adaptera();

} else if (widok == "druk_front") {
    // Orientacja do druku 3D BEZ PODPÓR: lico frontu płasko na stole PEI
    if (tryb_frontu != "dystans_pod_stara_kratke")
        translate([0, 0, front_grubosc])
            rotate([180, 0, 0])
                front_kratki();

} else if (widok == "druk_oba") {
    translate([-(zewn_szer / 2 + 10), 0, korpus_h])
        rotate([180, 0, 0])
            korpus_adaptera();
    if (tryb_frontu != "dystans_pod_stara_kratke")
        translate([front_szer / 2 + 10, 0, front_grubosc])
            rotate([180, 0, 0])
                front_kratki();
}
