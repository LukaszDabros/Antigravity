// ===================================================================
// SYSTEM TRENINGOWY LASER V14.9 - SCHODKOWE PRZEDNIE POŁĄCZENIE KLAPKI
// ===================================================================
// Zmiany w wersji V14.9:
// 1. Usunięto pionową ściankę oporową U z wieczka (laser jest zablokowany śrubami).
// 2. Usunięto stare gniazdo przednie z obudowy i wieczka.
// 3. Dodano dwa boczne-przednie wypusty na wieczku ze schodkiem (offset w Z):
//    - Wypustki umieszczono tuż przy krawędziach (X=1 do 7 oraz X=w_sz-7 do w_sz-1).
//    - Wypustki są uniesione o 2mm (Z=2 do 4 w wieczku), tworząc schodek.
//    - Połączono je pionowym łącznikiem (riser) dla maksymalnej wytrzymałości.
// 4. Dodano w obudowie pasujące kieszenie w ściance działowej na wysokości Z=0.9 do 3.1.
// 5. Wyśrodkowany słupek montażowy M3 styczny do tylnej ścianki pozostał bez zmian.
// ===================================================================

$fn = 100; 

// Wymiary główne obudowy
dlugosc = 70; 
szerokosc_dolu = 36; 
wysokosc_pudelka = 26;
grubosc_scianki = 2.5;

// Wymiary komory i tulejki lasera
dia_lasera = 6.3;      // Pasowanie dla lasera 6.2mm
dia_wkladki = 11.5;    // Średnica tulejki
dlugosc_wkladki = 24;  // Skrócona tulejka

y_start = 27.2;        // Początek komory elektroniki (otwarty tył komory lasera)

// Moduł generujący odejmowany gwint wewnętrzny M3 (skok 0.5mm, średnica wewn. 2.5mm, zewn. 3.0mm)
module m3_internal_thread_sub(h) {
    union() {
        cylinder(d=2.5, h=h); // Rdzeń otworu pod gwint M3
        // Nacięcia gwintu (V-grooves) co 0.5mm
        for (z = [0.25 : 0.5 : h - 0.25]) {
            translate([0, 0, z])
                rotate_extrude()
                polygon(points=[
                    [1.25, -0.15],
                    [1.50, 0],
                    [1.25, 0.15],
                    [0, 0.15],
                    [0, -0.15]
                ]);
        }
    }
}

module obudowa_v14() {
    union() {
        difference() {
            // 1. Główna bryła obudowy
            union() {
                translate([-szerokosc_dolu/2, 0, 0]) 
                    cube([szerokosc_dolu, dlugosc, wysokosc_pudelka - 5]);
                hull() {
                    translate([-szerokosc_dolu/2, 0, wysokosc_pudelka - 5.1]) 
                        cube([szerokosc_dolu, dlugosc, 0.1]);
                    translate([-28/2, 0, wysokosc_pudelka + 2]) 
                        cube([28, dlugosc, 0.1]);
                }
                translate([-30/2, 0, wysokosc_pudelka]) 
                    cube([30, dlugosc, 10]);
            }

            // 2. Komora lasera (otwarta od tyłu na Y=27.2) i stożek przedni
            translate([0, -1, 12]) rotate([-90, 0, 0]) cylinder(d1=7, d2=11, h=4);
            translate([0, 3, 12]) rotate([-90, 0, 0]) cylinder(d=16, h=y_start - 3); // Długość komory = 24.2mm

            // 3. GWINTOWANE OTWORY REGULACJI M3 (Y=22, Z=12)
            // Śruba pionowa (wchodzi od dołu Z=-1, przez ściankę do wnętrza komory)
            translate([0, 22, -1]) 
                m3_internal_thread_sub(15); 
                
            // Śruba pozioma (wchodzi od prawej ścianki X=19 i przechodzi do X=4)
            translate([19, 22, 12]) rotate([0, -90, 0]) 
                m3_internal_thread_sub(15);

            // 4. Powiększona komora elektroniki (od Y=27.2 do Y=67.5)
            translate([-szerokosc_dolu/2 + grubosc_scianki, y_start, -1])
                cube([szerokosc_dolu - 2*grubosc_scianki, dlugosc - y_start - grubosc_scianki, wysokosc_pudelka - 5]);

            // 5. Otwór na przełącznik bistabilny 7.5x7.5mm (z boku obudowy, Y=45)
            translate([szerokosc_dolu/2 - 5, 45, 8]) 
                cube([10, 7.5, 7.5]); 

            // 6. SCHODKOWE GNIAZDA NA PRZEDNIE WYPUSTKI WIECZKA (X=[-14.5,-8.1] oraz X=[8.1,14.5])
            // Wycięte w ściance działowej na wysokości Z=0.9 do Z=3.1 (dla Z=1.0 do 3.0 schodka wieczka)
            // Głębokość Y=25.0 do Y=27.4 (2.4mm)
            // Lewa kieszeń:
            translate([-14.5, 25.0, 0.9]) 
                cube([6.4, 2.4, 2.2]);
            // Prawa kieszeń:
            translate([8.1, 25.0, 0.9]) 
                cube([6.4, 2.4, 2.2]);

            // 7. Szyna RIS (Standard Picatinny 21.2mm, kąt 45 stopni)
            translate([0, -1, wysokosc_pudelka + 10]) rotate([-90, 0, 0]) linear_extrude(height = dlugosc + 2) polygon(points=[
                [-7.9, -0.1], [7.9, -0.1],                   // Szyjka
                [10.7, 2.7],                                 // Skos dolny
                [10.7, 3.3],                                 // Szczyt
                [7.9, 6.1],                                  // Skos górny
                [-7.9, 6.1],                                 // Zamknięcie
                [-10.7, 3.3],
                [-10.7, 2.7]
            ]);
            
            // Otwór montażowy do śruby zaciskowej szyny RIS (M4)
            translate([-20, 15, wysokosc_pudelka + 4.5]) rotate([0, 90, 0]) 
                cylinder(d=4.2, h=40);
        }

        // 8. WYPUSTKA POZYCJONUJĄCA TULEJKĘ (KEY/RIB)
        // Umieszczona w suficie komory (Z=19 do Z=20), zapobiega obracaniu się tulejki
        translate([-0.6, 7, 19]) 
            cube([1.2, 18, 1.0]);

        // 9. SŁUPEK MONTAŻOWY DLA ŚRUBY WSTECZNEJ WIECZKA (X=0, Y=64.5)
        // Średnica 6mm, przymocowany do sufitu (Z=21), schodzi do Z=1, styczny do tylnej ścianki
        difference() {
            translate([0, 64.5, 1]) 
                cylinder(d=6, h=20);
            translate([0, 64.5, 0.9]) 
                m3_internal_thread_sub(10.1);
        }
    }
}

module tulejka_v14() {
    // Pozycja do druku: przesunięta obok obudowy
    translate([szerokosc_dolu/2 + 15, 25, 0]) 
    difference() {
        union() {
            // Główny cylinder tulejki (średnica 11.5mm)
            cylinder(d=dia_wkladki, h=dlugosc_wkladki);
            
            // KOŁNIERZ PRZEGUBOWY ŚCIĘTY POD KĄTEM (Baryłka / Double-cone)
            // Średnica 15.7mm w najszerszym punkcie (Z=2), ścięta do 12.5mm na końcach (Z=0, Z=4).
            hull() {
                translate([0, 0, 0]) cylinder(d=12.5, h=0.1);
                translate([0, 0, 2]) cylinder(d=15.7, h=0.1);
                translate([0, 0, 4]) cylinder(d=12.5, h=0.1);
            }
            
            // DODATKOWE WYPUSTKI (BUMPS) NA ŚRUBY REGULACYJNE (na wysokości Z=19)
            translate([0, 5.75, 19]) rotate([90, 0, 0]) 
                cylinder(d=6, h=2, center=true);
            translate([5.75, 0, 19]) rotate([0, 90, 0]) 
                cylinder(d=6, h=2, center=true);
        }
        
        // Otwór na moduł lasera 6.2mm (średnica otworu 6.3mm)
        translate([0, 0, -1]) 
            cylinder(d=dia_lasera, h=dlugosc_wkladki + 2);
            
        // Podłużne nacięcie zaciskowe i pozycjonujące (szerokość 1.5mm)
        // Umieszczone z tyłu (-Y), co po obróceniu pozycjonuje je na górze obudowy (+Z)
        translate([-0.75, -10, -1]) 
            cube([1.5, 10, dlugosc_wkladki + 2]);

        // GWINTOWANE OTWORY M3 W WYPUSTKACH (na wysokości Z=19)
        translate([0, 3.5, 19]) rotate([-90, 0, 0]) 
            m3_internal_thread_sub(5);
        translate([3.5, 0, 19]) rotate([0, 90, 0]) 
            m3_internal_thread_sub(5);
    }
}

module wieczko_v14() {
    w_sz = szerokosc_dolu - 2*grubosc_scianki - 0.4;
    w_dl = dlugosc - y_start - grubosc_scianki - 0.4;
    y_screw = 64.5 - y_start; // Pozycja śruby w wieczku (37.3mm od przodu wieczka)
    
    // Pozycja do druku: przesunięte z boku
    translate([-w_sz/2, -w_dl - 10, 0]) 
    difference() {
        union() {
            cube([w_sz, w_dl, 2]); // Płytka główna wieczka
            
            // A. DWIE PRZEDNIE WYPUSTKI POZYCJONUJĄCE ZE SCHODKIEM (Y = -2 do 0, Z = 2 do 4)
            // Wypustki umieszczone blisko boków wieczka.
            // Każda wypustka posiada pionowy riser łączący ją solidnie z płytą wieczka.
            
            // Lewa wypustka schodkowa (X=1 do X=7)
            translate([1, -2, 2]) cube([6, 2, 2]);       // Sam wypust wsuwany
            translate([1, -0.5, 0]) cube([6, 0.5, 4]);    // Pionowy riser
            
            // Prawa wypustka schodkowa (X=w_sz-7 do X=w_sz-1)
            translate([w_sz - 7, -2, 2]) cube([6, 2, 2]); // Sam wypust wsuwany
            translate([w_sz - 7, -0.5, 0]) cube([6, 0.5, 4]); // Pionowy riser
        }

        // B. POPRAWIONY OTWÓR NA ŚRUBĘ Z TYŁU (Wyśrodkowany na osi X=0 w obudowie)
        // Otwór przelotowy d=3.2mm
        translate([w_sz/2, y_screw, -0.1]) 
            cylinder(d=3.2, h=3);
        // Podfrezowanie d=6.0mm o głębokości 1.0mm pod łeb śruby
        translate([w_sz/2, y_screw, -0.1]) 
            cylinder(d=6.0, h=1.1);
    }
}

// Wywołanie modułów w celu wygenerowania pełnego zestawu do druku:
obudowa_v14();
tulejka_v14();
wieczko_v14();
