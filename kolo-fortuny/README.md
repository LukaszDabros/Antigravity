# 🎡 Koło Fortuny – Teleturniej Web App

Nowoczesna, interaktywna aplikacja webowa teleturnieju **Koło Fortuny** stworzona z myślą o teleturniejach domowych, imprezach, szkołach oraz rzutnikach / ekranach TV.

---

## 🌟 Funkcje

- **📺 Tryb Studia TV & Panel Prowadzącego:**
  - Tablica liter 4x14 kafelków (klasyczny układ teleturniejowy).
  - Płynne animacje odsłaniania liter, trójwymiarowe kafelki i efekty świetlne.
  - Ukryty panel prowadzącego (wysuwana szuflada lub sterowanie z boku) do zarządzania stanem gry bez zdradzania haseł publiczności.
  - Synchronizacja czasu rzeczywistego w obrębie urządzeń/kart za pomocą `BroadcastChannel`.

- **🏆 Turniej 5 Rund & Punktacja:**
  - Rundy 1 do 5 ze wzrastającą stawką za poprawne odgadnięcie całego hasła:
    - Runda 1: **+1000 pkt**
    - Runda 2: **+2000 pkt**
    - Runda 3: **+3000 pkt**
    - Runda 4: **+4000 pkt**
    - Runda 5 (Finał): **+5000 pkt**
  - Automatyczne podium zwycięzców z konfetti po ukończeniu 5. rundy.
  - Edycja nazw i kolorów drużyn w panelu administratora (trwałość przy przełączaniu widoków).

- **⏱️ Inteligentny Timer na Odgadnięcie Hasła:**
  - Timer (`CZAS NA ODGADNIĘCIE HASŁA`) umieszczony ergonomicznie po lewej stronie ekranu.
  - Automatyczny start odliczania następuje **po zakończeniu animacji odsłaniania ostatniej odgadniętej litery** (np. jeśli w haśle są 4 litery „A”, timer włącza się dokładnie po odsłonięciu czwartej).
  - Konfigurowalny czas (np. 5s, 10s, 15s, 20s, 30s) z możliwością włączenia/wyłączenia w nagłówku i w panelu.
  - Dźwiękowe odliczanie sekundowe (przyciszone i nienachalne) oraz sygnał gongu końca czasu.

- **📚 Ponad 120 Haseł & 6 Kategorii Tematycznych:**
  - **🎄 Boże Narodzenie** (kolędy, pastorałki, tradycje świąteczne).
  - **⚽ Sport** (dyscypliny, wielkie turnieje, rekordy).
  - **🏛️ Historia** (wydarzenia, postacie, bitwy).
  - **🌍 Geografia** (stolice, pasma górskie, cuda natury).
  - **📖 Język polski** (znane i barwne przysłowia oraz powiedzenia).
  - **🌐 Poliglota** (słynne zwroty i idiomy obcojęzyczne).
  - Prawdziwa losowość haseł z mechanizmem tasowania (brak powtórzeń w trakcie rozgrywki).
  - **Dynamiczne tła tematyczne** dopasowujące się barwą i klimatem do wybranej kategorii.

- **🔊 Syntetyzator Audio (Web Audio API):**
  - Zero zewnętrznych plików MP3 – pełna niezależność i zerowe opóźnienia.
  - Efekty: obrót koła, dźwięk trafionej litery, pudło pojedynczej litery, **telewizyjny podwójny buzzer błędnie podanego hasła (`BZZT... BZZZT!`)**, gong rozwiązania, brawa publiczności, przyciszone cykanie timera.
  - W panelu mistrza gry dedykowany przycisk **`❌ Błędnie podane hasło`** zatrzymujący odliczanie, odtwarzający dźwięk błędu i przekazujący ruch kolejnej drużynie.

---

## 🚀 Jak uruchomić

Aplikacja jest w 100% statyczna (HTML5, Vanilla CSS3, JavaScript ES6+).

1. Otwórz plik `index.html` bezpośrednio w dowolnej nowoczesnej przeglądarce (Chrome, Edge, Firefox, Safari).
2. Lub uruchom prosty serwer HTTP:
   ```bash
   npx serve .
   # lub
   python -m http.server 8080
   ```
3. Otwórz `http://localhost:8080` na komputerze, laptopie lub Smart TV.

---

## 🕹️ Sterowanie

- **Klawiatura:** Wpisywanie liter bezpośrednio z klawiatury komputera odsłania kafelki na tablicy.
- **Wirtualna klawiatura:** Przyciski alfabetyczne na ekranie z polskimi znakami (`Ą, Ć, Ę, Ł, Ń, Ó, Ś, Ź, Ż`).
- **Skróty klawiszowe:**
  - `Spacja`: Uruchomienie / wstrzymanie odliczania timera.
  - `P`: Otwarcie / zamknięcie panelu prowadzącego.
  - `Enter`: Przejście do hasła / potwierdzenie rozwiązania.
