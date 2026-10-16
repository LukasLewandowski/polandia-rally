# Rally One

Przeglądarkowa gra rajdowa w **Three.js**, inspirowana klasycznymi rajdami Colin McRae i zasadami symulacji Rally Legends. Własny model jazdy i proceduralne zasoby; projekt nie zawiera kodu ani modeli tych gier. To grywalna gra niezależna typu simcade, nie produkcja o skali ani fotorealizmie AAA.

## Uruchomienie

```bash
npm ci
npm run dev
```

Otwórz adres Vite (domyślnie http://localhost:5173). Wersja produkcyjna: `npm run build`, następnie `npm run preview`. Pliki `dist/` można opublikować na dowolnym hostingu statycznym obsługującym katalog główny strony. Gra, czcionki i zasoby są lokalne; działanie nie wymaga zewnętrznego API. Mowa pilota korzysta z głosów dostępnych w przeglądarce/systemie; przy braku polskiego głosu pozostają wskazówki wizualne.

## Zawartość

| Odcinek | Nawierzchnia | Długość | Otoczenie |
| --- | --- | --- | --- |
| Las Północny, Finlandia | Szuter | 1,68 km | Las, ciepłe światło |
| Col de Vizzavona, Korsyka | Asfalt | 1,67 km | Górski horyzont, oznaczenia jezdni |
| Zimowy Horyzont, Szwecja | Śnieg | 1,80 km | Zaśnieżony las, opady śniegu |
| Dolina Cieni, Walia | Błoto | 1,64 km | Deszcz, mgła, kałuże |

Trasy są fikcyjne. Samochód R1 ma masę 1230 kg, napęd AWD, turbo i sześciobiegowy automat. Fizyka działa w kroku 120 Hz: sprężyny i tłumienie, stabilizatory, przenoszenie obciążenia, ograniczenie łącznej siły opony, poślizg wzdłużny i boczny, ABS oraz ograniczony poślizg dyferencjałów. Każde koło próbkuje własny punkt kontaktu; wjazd połową auta na pobocze daje różną przyczepność na tej samej osi.

Obraz interpoluje pozycję, orientację i koła pomiędzy krokami fizyki, również na ekranach 90/144/165 Hz. Kamera pościgowa łączy kierunek nadwozia z kierunkiem ruchu w poślizgu, łagodnie zmienia pole widzenia, patrzy w stronę zakrętu i filtruje nierówności. Reaguje na skok i lądowanie; w początkowej części leśnego odcinka znajduje się prawdziwa hopka. Jej odległość od auta nie rośnie wskutek opóźnienia przy dużej prędkości. Kamera znad maski ma stałe mocowanie i filtrowany kierunek patrzenia.

Ręczny pod spacją rozłącza moment napędowy AWD i blokuje tylne koła, zostawiając przednie koła toczące się. Po puszczeniu ręcznego gaz kieruje więcej momentu na przód i pomaga ustawić nadwozie w kierunku jazdy. Można kontrować kierownicą i przyspieszyć na wyjściu z zakrętu również z wyłączonym ESP. Przy puszczeniu klawiszy skrętu działa łagodna kontra; przy dużej prędkości maksymalny skręt jest mniejszy. Pobocze zwiększa opór jazdy i nierówności oraz obniża przyczepność każdego koła. Poza śnieżną trasą opony trafiają w luźny śnieg o większym oporze.

Na asfalcie limit skrętu uwzględnia prędkość przedniej osi i zakres pracy opony, żeby pełne wciśnięcie klawisza nie powodowało ciągłego wypychania przodu. Jego wpływ zależy od aktualnej nawierzchni i obciążenia obu przednich kół, także przy cięciu zakrętu przez pobocze. Kontra i ręczny zachowują pełny zakres. Normalny skręt ma wyraźnie mocniejszy chwyt niż na szutrze, a ślady i dym pojawiają się przy rzeczywistym poślizgu. [Opis pomiarów i porównanie z Rally Legends](docs/HANDLING_CALIBRATION.md) oddziela zwykłe skręcanie od obrotu inicjowanego ręcznym.

W **Ustawieniach** dostępnych z menu i pauzy można w czasie odcinka zmienić asystę przyczepności (0–100%), siłę silnika (80–140%) oraz włączyć lub wyłączyć ABS i ESP. Wartości zapisują się w przeglądarce. Asysta zwiększa siłę kontaktu każdej opony do 50% względem surowego modelu, zachowując różnice nawierzchni i pobocza. ESP pomaga śledzić łuk wybrany kierownicą i ogranicza nadmierne znoszenie; ręczny je chwilowo wyłącza. Suwak silnika zmienia moment napędowy, a wyłączony ABS pozwala zablokować koła przy mocnym hamowaniu.

Niebieskie coupé ze złotymi felgami, wlotem na masce i dużym tylnym skrzydłem nawiązuje do Imprezy GC8 z epoki Colin McRae Rally 2. To własny model proceduralny i oryginalne malowanie, nie model wyeksportowany z tamtej gry.

Pył, błoto i śnieg gromadzą się osobno przy kołach i pokrywają karoserię proceduralnym shaderem. Podłoże steruje także cząsteczkami, śladami i dźwiękiem toczenia. Silnik ma syntezowany dźwięk zależny od obrotów i gazu. Są dwie kamery, odliczanie, wskazówki pilota, minimapa, telemetria opon, pauza, powrót na drogę z karą 5 s i lokalne rekordy każdego odcinka.

## Sterowanie

| Funkcja | Klawiatura | Pad / dotyk |
| --- | --- | --- |
| Gaz | W / ↑ | Prawy spust / GAZ |
| Hamulec, po zatrzymaniu wsteczny | S / ↓ | Lewy spust / HAM |
| Skręt | A/D / ←/→ | Lewa gałka / przyciski kierunku |
| Ręczny | Spacja | A / RĘCZNY |
| Kamera | C | — |
| Pauza | P / Esc | Przycisk II |
| Restart | R | Menu pauzy |
| Powrót na drogę (+5 s) | Q | Menu pauzy |
| Telemetria czterech kół | T | — |
| Dźwięk | M | Przycisk w menu |
| Pełny ekran | F | Przycisk w menu |

## Weryfikacja

```bash
npm test
npx playwright install chromium
npm run dev
# w drugim terminalu:
npm run test:browser
node tests/motion-browser.mjs # także pomiar rzeczywistych klatek z GPU
npm run build
```

Testy fizyki obejmują interpolację przy różnych częstotliwościach ekranu, blokowanie tylnej osi ręcznym, zmniejszenie poślizgu po dodaniu gazu, wpływ ustawień przyczepności, mocy, ABS i ESP, zachowanie kamery na hopce, rzeczywisty skok, ciągłość krawędzi drogi, opory pobocza, napęd, hamowanie, cofanie, różnice nawierzchni, mieszany kontakt kół, przyrost brudu i przejazd całej geometrii każdego odcinka przez sterownik testowy. Testy przeglądarkowe obejmują menu, ustawienia i ich zapis, odliczanie, sterowanie, pad, dotyk, kamery, pauzę, reset, powrót na drogę, rekordy i metę. Test interfejsu mety używa jawnego haka deweloperskiego do ustawienia auta przed metą; przejezdność całej trasy jest sprawdzana niezależnie w testach fizyki.

Zrzuty i wyniki są zapisywane w ignorowanym `test-artifacts/`. Haki `__rallyTest` są dostępne tylko w trybie deweloperskim. `render_game_to_text()` i `advanceTime(ms)` wspierają deterministyczne testy gry.

## Moduły

- `src/surfaces.js` — wspólne parametry nawierzchni, osadów i efektów.
- `src/stages.js`, `src/track.js` — cztery konfiguracje tras, geometria, teren i sceneria.
- `src/vehicle.js` — bryła samochodu, cztery koła, opony, zawieszenie i napęd.
- `src/motion.js` — interpolacja obrazu oraz dynamiczna kamera pościgowa i znad maski.
- `src/car.js` — model, malowanie, animacja kół, światła i shader zabrudzeń.
- `src/effects.js`, `src/audio.js` — cząsteczki, ślady, pogoda, dźwięki i pilot.
- `src/main.js` — cykl gry, sterowanie, kamery, menu, HUD i rekordy.

Ograniczenia: proceduralna grafika, brak deformacji karoserii i multiplayera; kałuże są efektem wizualnym na błotnistej nawierzchni. Dźwięk i zachowanie auta są autorskim przybliżeniem, a nie pomiarowym modelem prawdziwego samochodu. Kolizje obejmują teren i drzewa przy trasie. Rekordy zapisują się w lokalnej pamięci przeglądarki.

Źródło inspiracji technicznej: [analiza Rally Legends](ANALIZA_RALLY_LEGENDS.md). Fonty Barlow Condensed i DM Sans: SIL Open Font License, dołączone licencje w `public/fonts/`.
