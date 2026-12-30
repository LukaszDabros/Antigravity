# Couch Metal Drums — 9-Strefowy Zestaw Perkusyjny z Kanapy i Poduszek

Aplikacja łącząca **widzenie komputerowe (CV)** z **niskolatencyjnym wykrywaniem transjentów dźwiękowych (AudioWorklet)** do zamiany zwykłej kanapy, poduszek, podłokietników oraz dowolnych dodanych przedmiotów (książka, karton, puszka) w dynamiczny, 9-strefowy zestaw **metalowej perkusji**.

## Jak to działa?

1. **Widzenie komputerowe (`public/js/cv-engine.js`)**
   - Analizuje obraz z kamery internetowej (lub symulatora Wirtualnej Kanapy) do 60 FPS.
   - Dla każdej z 9+ stref wyznacza energię ruchu, środek ciężkości, **pionową prędkość zamachu w dół (`vy`)** oraz detekcję odbicia/wyhamowania uderzenia (odróżniając uderzenie od podnoszenia pałeczki).
   - Opcjonalne **śledzenie kolorowych końcówek pałeczek (HSV)** dla taśmy neonowej (zielonej, różowej, żółtej, cyjanowej).
   - **Auto-kalibracja strefy (uderz 3x)** — uderz 3 razy w dowolny dodany element kanapy, a strefa sama dopasuje swoją pozycję i rozmiar do wykrytej mapy ruchu.

2. **Detekcja transjentów dźwiękowych (`public/worklets/transient-processor.js`)**
   - Działa na wątku audio w blokach 128 próbek (~2.6 ms latencji).
   - Łączy energię RMS, zawartość wysokoczęstotliwościową (HFC — wyczuloną na klapnięcie pałeczki w poduszkę/pudełko), analizę STA/LTA oraz stosunek niskich częstotliwości (tąpnięcie stopą / kocioł).
   - Posiada **adaptacyjną kalibrację szumu pokoju** i **tłumienie głośników (Self-Ducking)** zapobiegające fałszywym wyzwalaniom.

3. **Fuzja CV + Audio (`public/js/fusion-engine.js`)**
   - Każdy wykryty transjent audio odpytuje 180 ms bufor historii CV (kompensując opóźnienie kamery USB), wskazuje trafioną strefę i wylicza końcową siłę uderzenia z fuzji:
     $$\text{Velocity} = w_{\text{audio}} \cdot F_{\text{audio}} + (1 - w_{\text{audio}}) \cdot V_{\text{wizualna}}$$
   - Obsługuje 3 tryby: **Fuzja CV+Audio**, **Hybrydowy**, oraz **Tylko Wizja CV** + **Asysta CV dla cichych pedałów** (stopy na dywanie).
   - Lewy pedał może działać jako **Double Bass (druga stopa metalowa)** lub **Pedał Hi-Hat (Open/Close + Chick)**.

4. **13 zestawów perkusyjnych (prawdziwe nagrania studyjne FLAC/WAV + klasyczne maszyny)**
   - **Akustyczne Studyjne:** Rock (*AVL Red Zeppelin Ludwig 26"*), Metal (*Salamander Drumkit*), Jazz (*Virtuosity Drums OH + Close Mic*), Fusion (*AVL Black Pearl*), Gospel (*Chops Hybrid*), Pop (*Pearl Master Studio + LinnDrum Clap*), Ambient (*Virtuosity Room Mics + 3.6s Cathedral*), Funk (*70s Dry + Cowbell*).
   - **Klasyczne Maszyny & Elektronika:** Disco (*LinnDrum LM-2 + Simmons SDS-5*), Acid/Techno (*Roland TR-909*), Hip-Hop/Trap (*Roland TR-808*), Lo-Fi (*Virtuosity Ribbon + Akai MPC60*), Synth Metal (*Trigger WAV*).
   - Dedykowane profile Master Bus DSP (EQ, kompresor, 8 typów pogłosów), 12 gatunkowych dem w `public/js/demo-grooves.js`, możliwość wgrania własnych `.wav`/`.mp3`, metronom i nagrywanie sesji.

## Uruchomienie

Po sklonowaniu repozytorium pobierz/wygeneruj lokalne próbki audio (~10 sekund, nie są trzymane w Gicie):

```powershell
cd couch-metal-drums
node scripts/generate-metal-samples.mjs
node scripts/download-studio-samples.mjs
node scripts/download-genre-kits.mjs
node server.mjs
```

Następnie otwórz w przeglądarce Chrome lub Edge:
`http://127.0.0.1:4173`
