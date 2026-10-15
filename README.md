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
npm run build
```

Testy fizyki obejmują napęd, hamowanie, cofanie, różnice nawierzchni, mieszany kontakt kół, przyrost brudu i rzeczywisty przejazd całej geometrii każdego odcinka przez sterownik testowy. Testy przeglądarkowe obejmują menu, odliczanie, sterowanie, pad, dotyk, kamery, pauzę, reset, powrót na drogę, rekordy i metę. Test interfejsu mety używa jawnego haka deweloperskiego do ustawienia auta przed metą; przejezdność całej trasy jest sprawdzana niezależnie w testach fizyki.

Zrzuty i wyniki są zapisywane w ignorowanym `test-artifacts/`. Haki `__rallyTest` są dostępne tylko w trybie deweloperskim. `render_game_to_text()` i `advanceTime(ms)` wspierają deterministyczne testy gry.

## Moduły

- `src/surfaces.js` — wspólne parametry nawierzchni, osadów i efektów.
- `src/stages.js`, `src/track.js` — cztery konfiguracje tras, geometria, teren i sceneria.
- `src/vehicle.js` — bryła samochodu, cztery koła, opony, zawieszenie i napęd.
- `src/car.js` — model, malowanie, animacja kół, światła i shader zabrudzeń.
- `src/effects.js`, `src/audio.js` — cząsteczki, ślady, pogoda, dźwięki i pilot.
- `src/main.js` — cykl gry, sterowanie, kamery, menu, HUD i rekordy.

Ograniczenia: proceduralna grafika, brak deformacji karoserii i multiplayera; kałuże są efektem wizualnym na błotnistej nawierzchni. Dźwięk i zachowanie auta są autorskim przybliżeniem, a nie pomiarowym modelem prawdziwego samochodu. Kolizje obejmują teren i drzewa przy trasie. Rekordy zapisują się w lokalnej pamięci przeglądarki.

Źródło inspiracji technicznej: [analiza Rally Legends](ANALIZA_RALLY_LEGENDS.md). Fonty Barlow Condensed i DM Sans: SIL Open Font License, dołączone licencje w `public/fonts/`.
