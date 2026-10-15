# Rally Legends: Blocks — fizyka jazdy i punkt wyjścia do własnej gry

Stan analizy: 15 października 2026. Źródłem są pliki JavaScript udostępniane przez [rallylegends.xyz](https://www.rallylegends.xyz/). To analiza kodu dostępnego w przeglądarce, a nie pomiary zachowania samochodu podczas jazdy. Gra może się później zmienić.

## Najważniejszy wniosek

Klockowa grafika nie oznacza prostej fizyki. Gra ma własny model samochodu 3D z czterema niezależnie liczonymi kołami. Wrażenie łatwego prowadzenia wynika częściowo z celowych ułatwień w sterowaniu i fizyce. Własna gra może wykorzystać podobne **zasady modelowania**, a jednocześnie mieć realistyczniejszą oprawę i inne strojenie samochodu.

## Jak działa model jazdy

- **Stały krok symulacji:** fizyka działa z częstotliwością 120 Hz (`1/120 s`). Obraz jest interpolowany między krokami, aby ruch był płynny przy innej częstotliwości renderowania. Integracja prędkości i położenia korzysta z metody semi-implicit Euler. Źródła: [pętla gry](https://www.rallylegends.xyz/js/game/game.js), [model pojazdu](https://www.rallylegends.xyz/js/vehicle/vehicle.js).
- **Bryła samochodu 3D:** model śledzi pozycję, prędkość, orientację, prędkość kątową, masę i momenty bezwładności. Każde koło może przyłożyć siłę i moment do bryły. Domyślny samochód ma masę 1230 kg, rozstaw osi 2,52 m i napęd 4×4. Źródła: [dane samochodów](https://www.rallylegends.xyz/js/core/rally.js), [model pojazdu](https://www.rallylegends.xyz/js/vehicle/vehicle.js).
- **Zawieszenie na czterech raycastach:** dla każdego koła gra sprawdza kontakt z terenem i liczy ugięcie sprężyny, tłumienie amortyzatora, ograniczniki skoku oraz stabilizatory. Obciążenie koła wpływa na siłę, jaką może wytworzyć opona. Źródło: [model pojazdu](https://www.rallylegends.xyz/js/vehicle/vehicle.js).
- **Opony:** osobno liczone są poślizg wzdłużny i boczny. Model przechowuje ugięcie powierzchni styku opony, uwzględnia opóźnienie reakcji opony, czułość na obciążenie i ograniczenie łącznej siły przy przyspieszaniu, hamowaniu oraz skręcaniu. Na luźnej nawierzchni dochodzą efekty „wgryzania się” opony i spychania materiału. To autorski model inspirowany fizyką opon, a nie pełna symulacja konstrukcji opony. Źródła: [model pojazdu](https://www.rallylegends.xyz/js/vehicle/vehicle.js), [krzywe przyczepności nawierzchni](https://www.rallylegends.xyz/js/core/surfaces.js).
- **Nawierzchnie:** asfalt, szuter, śnieg, błoto i lód mają osobne parametry przyczepności, poślizgu, oporu toczenia, nierówności i zapadania się koła. Przykładowe współczynniki szczytowej przyczepności w kodzie: asfalt `1.08`, szuter `0.74`, śnieg `0.56`, lód `0.30`. Są to parametry gry, a nie uniwersalne wartości dla prawdziwych opon. Źródło: [definicje nawierzchni](https://www.rallylegends.xyz/js/core/surfaces.js).
- **Napęd i hamowanie:** kod zawiera krzywą momentu silnika, turbo, sprzęgło, biegi, dynamikę obrotów kół, rozdział momentu między osie i dyferencjały o ograniczonym poślizgu. Jest też ABS, kontrola trakcji i hamulec ręczny. Źródło: [model pojazdu](https://www.rallylegends.xyz/js/vehicle/vehicle.js).
- **Kolizje:** bryła samochodu reaguje na teren i przeszkody, w tym drzewa i bariery. Źródło: [model pojazdu](https://www.rallylegends.xyz/js/vehicle/vehicle.js).

## Skąd bierze się łatwość prowadzenia

- Tryb **Normal** daje 15% dodatkowej przyczepności, ABS i lekką stabilizację. **Pro** wyłącza te pomoce. Łatwiejsze tryby dodają między innymi kontrolę trakcji oraz pomoc w skręcaniu. Źródło: [ustawienia trudności](https://www.rallylegends.xyz/js/core/rally.js).
- Przy sterowaniu klawiaturą maksymalny skręt maleje wraz z prędkością. Po puszczeniu klawisza sterowanie może lekko kontrować poślizg. To ważne, bo klawiatura daje tylko sygnał „w lewo / w prawo”, a nie płynny kąt kierownicy. Źródło: [obsługa wejścia](https://www.rallylegends.xyz/js/game/input.js).
- W modelu jest dodatkowy chwyt przy hamowaniu, tłumienie obrotu auta wokół osi pionowej oraz pomoc w stabilizacji i lądowaniu po skoku. Te elementy wpływają na odczucie jazdy, choć część z nich nie wynika bezpośrednio z rzeczywistej mechaniki samochodu. Źródło: [model pojazdu](https://www.rallylegends.xyz/js/vehicle/vehicle.js).

## Kierunek dla własnej gry

Cel roboczy: **przeglądarkowa gra rajdowa 3D z bardziej realistyczną oprawą i prowadzeniem typu simcade**. To propozycja do potwierdzenia przed wyborem technologii. Jeśli celem będzie gra instalowana na komputerze albo pełny symulator, wybór silnika i zakres fizyki trzeba rozważyć osobno.

1. **Grywalny wycinek:** jedno auto, jeden krótki odcinek szutrowy, kamera za samochodem, stoper i możliwość restartu.
2. **Fizyka jako osobny moduł:** stały krok symulacji, bryła 3D, cztery punkty kontaktu koła, zawieszenie, siły opon i napęd. Parametry samochodu i nawierzchni powinny być danymi, które można stroić bez zmiany kodu symulacji.
3. **Strojenie prowadzenia:** najpierw przyspieszanie, hamowanie i promień skrętu, później zachowanie przy poślizgu, przenoszenie masy, nierówności i skoki. Przydatny będzie ekran z prędkością, kątem poślizgu, obciążeniem i siłami każdego koła.
4. **Realistyczniejsza oprawa:** naturalny teren i droga, model samochodu o właściwych proporcjach, materiały, światło, pył, ślady opon, dźwięk nawierzchni i praca kamery. Grafika i fizyka mogą rozwijać się niezależnie.
5. **Dopiero potem zawartość:** kolejne samochody, nawierzchnie, odcinki, pilot, pogoda i rankingi.

Na starcie trzeba ustalić dwie rzeczy: **platformę** (przeglądarka czy gra instalowana) oraz **docelowy poziom realizmu jazdy** (przystępny simcade czy wymagający symulator). Od tego zależy dobór silnika, zakres modelu fizycznego i budżet na oprawę.

## Pliki referencyjne

- [Strona i lista ładowanych modułów](https://www.rallylegends.xyz/)
- [Fizyka pojazdu](https://www.rallylegends.xyz/js/vehicle/vehicle.js)
- [Nawierzchnie i krzywe przyczepności](https://www.rallylegends.xyz/js/core/surfaces.js)
- [Dane samochodów i poziomy trudności](https://www.rallylegends.xyz/js/core/rally.js)
- [Wejście: klawiatura, pad, ekran dotykowy](https://www.rallylegends.xyz/js/game/input.js)
- [Pętla gry i interpolacja](https://www.rallylegends.xyz/js/game/game.js)
- [Ustawienia auta](https://www.rallylegends.xyz/js/game/setup.js)

Własny projekt powinien implementować te idee niezależnie; przed wykorzystaniem cudzego kodu lub zasobów trzeba sprawdzić ich licencję.
