# Rally One

Grywalna gra rajdowa 3D w przeglądarce, zbudowana w Three.js. Projekt wykorzystuje własny kod i proceduralnie tworzoną trasę, samochód oraz scenerię. [Analiza Rally Legends: Blocks](./ANALIZA_RALLY_LEGENDS.md) wyjaśnia inspirację dla modelu jazdy.

## Uruchomienie

```bash
npm install
npm run dev
```

Otwórz adres podany przez Vite (domyślnie <http://localhost:5173>). Do wersji produkcyjnej służy `npm run build`; pliki trafią do `dist/`.

## Sterowanie

| Funkcja | Klawiatura | Pad | Ekran dotykowy |
| --- | --- | --- | --- |
| Gaz | W / strzałka w górę | prawy spust | GAZ |
| Hamulec / wsteczny po zatrzymaniu | S / strzałka w dół | lewy spust | HAM |
| Skręt | A/D lub strzałki | lewa gałka | ◀ / ▶ |
| Ręczny | Spacja | A | RĘCZNY |
| Kamera | C | — | — |
| Pauza | P / Esc | — | — |
| Restart odcinka | R | — | — |
| Pełny ekran | F | — | — |

W trybie automatycznym przytrzymanie hamulca po zatrzymaniu włącza bieg wsteczny. Aby wrócić do jazdy w przód, zatrzymaj auto i przytrzymaj gaz.

## Co jest w grze

- Odcinek punkt do punktu o długości ok. 1,66 km, z szutrem, asfaltem i poboczem o różnej przyczepności.
- Samochód AWD z turbosprężarką, automatycznymi biegami, uproszczonymi dyferencjałami o ograniczonym poślizgu, hamulcem ręcznym i ABS.
- Fizyka bryły 3D z czterema niezależnymi kołami, zawieszeniem opartym na kontakcie z terenem, przenoszeniem obciążenia i modelem opon uwzględniającym poślizg oraz opóźnienie reakcji.
- Sterowanie klawiaturą, padem i dotykiem; kamera pościgowa lub widok znad maski.
- Stoper, punkty kontrolne, pauza, restart i meta.

Model jazdy jest autorskim przybliżeniem typu simcade, przygotowanym do dalszego strojenia. Grafika powstaje z geometrii proceduralnej, materiałów i oświetlenia Three.js.

## Struktura

- `src/vehicle.js` — fizyka pojazdu i napędu.
- `src/track.js` — trasa, wysokość terenu, nawierzchnie i sceneria.
- `src/car.js` — model samochodu i animacja kół.
- `src/main.js` — pętla gry, sterowanie, kamera, HUD i stany gry.
- `src/style.css` — interfejs.

## Sprawdzenie

```bash
npm test
npm run test:browser
npm run build
```

Test przeglądarkowy wymaga lokalnej instalacji Chromium dla Playwright: `npx playwright install chromium`. `npm test` sprawdza fizykę przyspieszania, hamowania, cofania i przejezdność całego odcinka. `npm run test:browser` sprawdza interakcje oraz zapisuje zrzuty w `test-artifacts/browser-flow/`.
Przed testem przeglądarkowym uruchom `npm run dev` w osobnym terminalu.
