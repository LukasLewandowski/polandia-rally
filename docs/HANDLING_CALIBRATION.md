# Strojenie asfaltu — 16 października 2026

Problem zgłoszony przez gracza: samochód sprawiał wrażenie ślizgającego się po
asfalcie i słabo zacieśniał łuk pod gazem. Pierwsze nagranie referencyjne zawiera także
użycie ręcznego pod spacją, więc ciasnych obrotów z filmu nie traktowano jako
pomiaru zwykłego skrętu. Ten pierwszy film nie zawiera zapisu klawiszy ani
telemetrii sił opon. Dodatkowe nagranie gracza opisano poniżej.

## Sposób porównania

Publiczne moduły Rally Legends 1.4.3 uruchomiono lokalnie bez renderowania,
z samochodem Group A, ustawieniami Normal i identycznym polem wysokości jak
w naszym teście. Po ustabilizowaniu zawieszenia nadawano prędkość początkową,
prędkość obrotową kół zgodną z toczeniem i przez 2 s podawano stały skręt oraz
pełny gaz. Oba modele działały przy 120 Hz. Osie początkowego kierunku jazdy
zostały wyrównane, łącznie ze znakiem skrętu, aby oba auta skręcały w tę samą
stronę na tym samym terenie; nie było przeszkód ani krawędzi drogi.

To powtarzalne porównanie konkretnego manewru, nie odtworzenie nagrania ani
deklaracja identyczności obu modeli. Przyspieszanie i pełny przebieg poślizgu
nadal różnią się między grami. Pomiar kierunku prędkości jest ważniejszy niż
sam obrót nadwozia: auto obracające się bokiem, ale jadące prosto nie powinno
otrzymać dobrego wyniku.

| Start | Skręt | Zmiana kierunku jazdy wcześniej | Teraz | Referencja |
| --- | --- | --- | --- | --- |
| 50,4 km/h | 100% | 48,1° | 64,7° | 75,3° |
| 79,2 km/h | 100% | 37,9° | 52,3° | 54,0° |
| 79,2 km/h | 50% | 40,9° | 51,0° | 48,5° |

`node tests/tarmac-handling.mjs` wymaga osiągnięcia 80–130% referencyjnej
zmiany kierunku, kontroluje poślizg, uspokojenie po puszczeniu skrętu, oba
kierunki skrętu i różnice między asfaltem, szutrem oraz trawą. Sprawdzono,
że ten sam test nie przechodzi na poprzednim modelu.

Źródła referencji: [pojazd](https://www.rallylegends.xyz/js/vehicle/vehicle.js),
[nawierzchnie](https://www.rallylegends.xyz/js/core/surfaces.js),
[samochód i ustawienia](https://www.rallylegends.xyz/js/core/rally.js).
Pobrane moduły i narzędzie pomiarowe były używane jako lokalne artefakty
porównawcze. Kod gry pozostaje naszą implementacją; test nie pobiera kodu
referencyjnego z sieci.

## Zmiana zachowania

- Na asfalcie żądany skręt uwzględnia kierunek prędkości przedniej osi i szczyt
  przyczepności opony. Wciśnięcie klawisza do końca nie zwiększa bez końca
  poślizgu już przeciążonego przodu. Ręczny i kontra zachowują pełny zakres.
- Asfalt ma nieco wyższy szczyt przyczepności i wcześniejszą reakcję boczną.
  Niższe statyczne położenie środka masy ogranicza odciążanie wewnętrznych kół.
- Korekta AWD przy dodaniu gazu działa podczas kontry lub puszczenia skrętu;
  nie prostuje już każdego zwykłego zakrętu pod gazem. ESP śledzi skręt kierowcy
  z limitem zależnym od przyczepności kół i koryguje nadmierny poślizg.
  Nie działa przy ręcznym ani bez co najmniej dwóch obciążonych kół.
- Ręczny nadal odłącza napęd i blokuje tylko tylną oś. Próby fizyki obejmują
  ręczny → kontra → gaz na asfalcie, szutrze i śniegu, również bez ESP.
- Ślady na asfalcie i głośniejsze tarcie wymagają faktycznego przekroczenia
  przyczepności. Ślady łączą kolejne punkty kontaktu, zamiast układać obrócone
  prostokąty w kierunku koła. Przy zablokowanych oponach pojawia się dym.

## Kontrola w przeglądarce

`node tests/tarmac-browser.mjs` sprawdza rzeczywiste klawisze na Korsyce:
normalny skręt bez śladów poślizgu, spację blokującą tylne koła i zwiększającą
obrót, a następnie kontrę i wyjazd na gazie. Pozostałe testy obejmują cztery
odcinki, mieszane nawierzchnie pod kołami, ustawienia, ABS, ESP, pad, dotyk,
kamery, pauzę i metę. Wyniki i obrazy są w ignorowanym `test-artifacts/`.

## Nagranie gracza z klawiszami

Materiał: `Screen Recording 2026-10-16 at 12.24.51.mov`, 33,435 s,
3084 × 1678 px, średnio około 56 kl./s. Widać odcinek Grande Corniche Sunset
w Monako, prędkościomierz, nawierzchnię i historię naciśnięć w lewym dolnym
rogu. Strzałki i symbol spacji są czytelne. Ustawień asyst nie pokazano.
Film pozostaje lokalnym materiałem gracza i nie jest dołączony do repozytorium.

Czasy poniżej są przybliżonymi sekundami od początku filmu, nie czasem
odcinka widocznym w lewym górnym rogu.

| Fragment | Obserwacja | Znaczenie dla porównania |
| --- | --- | --- |
| ok. 0–4 s | Dojazd asfaltem, około 70–80 km/h, korekty kierunku | Reakcja na skręt i stabilność przed nawrotem |
| ok. 4–8 s | Hamowanie, lewy nawrót, w historii pojawia się spacja; przy 5,5 s prędkość wynosi 35 km/h i HUD pokazuje szuter; przy 7 s auto wraca na asfalt z 33 km/h | Oddzielny manewr ręcznym i przejście między nawierzchniami, a nie pomiar samej przyczepności asfaltu |
| ok. 8–23 s | Wyjazd i kolejne łuki; przy 16 s auto jedzie asfaltem około 81 km/h, później przyspiesza do około 120 km/h | Odzyskiwanie trakcji pod gazem, przejścia między skrętami i opóźnienie kamery |
| ok. 27–33 s | Drugi ciasny nawrót, kontakt z otoczeniem i wyjazd poza drogę; na końcu pojawia się komunikat powrotu na trasę | Analiza kolizji i pobocza; nie służy do wyznaczania czystej przyczepności asfaltu |

Wzorzec nawrotu: wytracenie prędkości → skręt i ręczny → zwolnienie ręcznego
oraz gaz → odzyskanie trakcji z ewentualną kontrą. Prędkości około 70–80 km/h
dotyczą dojazdu, a nie całego ciasnego obrotu. Przycięcie zakrętu obejmuje
kontakt z szutrem, co trzeba uwzględniać przy interpretowaniu toru jazdy.

Nakładka pokazuje historię naciśnięć i powtórzenia klawiszy, nie pełną tablicę
stanów keydown/keyup. Można odczytać kolejność działań, lecz nie należy
przypisywać wszystkim wciśnięciom dokładnych czasów trzymania i puszczania.
Bez stanu kamery, obciążeń kół i ustawień asyst z filmu nie wylicza się
jednoznacznie współczynnika μ ani prędkości obrotu bryły. Materiał uzupełnia
kontrolowane próby modeli; nie jest ich dokładnym logiem wejściowym.

## Poprawka przejścia między nawierzchniami

Próba po analizie nagrania wykryła zależność asysty skrętu od próbki podłoża
pod środkiem nadwozia. Wąski pas szutru pomiędzy śladami kół wyłączał limit
asfaltowy, mimo że wszystkie cztery opony nadal miały identyczny kontakt
z asfaltem. Po 0,15 s tego samego wejścia skręt wynosił 0,171 rad zamiast
0,158 rad. Różnica zaczynała się przy identycznych obciążeniach i materiałach
pod wszystkimi kołami; nie powodowały jej nierówności ani zawieszenie.

Asysta jest teraz obliczana po próbkowaniu bieżących kontaktów i wymianie
obciążeń przez stabilizatory. Wpływ ograniczenia asfaltowego jest proporcjonalny
do obciążenia przednich kół na asfalcie względem całej obciążonej przedniej
osi. Koło bez kontaktu lub bez obciążenia nie uczestniczy w tej decyzji.
Podłoże pod samym nadwoziem pozostaje informacją dla HUD. Ręczny i kontra
nadal omijają ten limit.

`node tests/surface-transitions.mjs` odtwarza błąd pasa pomiędzy kołami
(test nie przechodził przed poprawką), sprawdza reakcję na zmianę podłoża
przedniej osi w tym samym kroku fizyki oraz kontakt jednego koła z szutrem.
Obejmuje też hamowanie z około 80 do 35 km/h, 0,5 s ręcznego na luźnym
fragmencie, puszczenie ręcznego, gaz, kontrę i powrót na asfalt w obu
kierunkach, z ESP i bez niego. To kontrolowana próba wzorca manewru,
z umownie dobranymi czasami, a nie dokładny odczyt czasu trzymania klawiszy
z nagrania. Samochód odzyskuje napęd tylnej osi i kończy te próby przy
64–73 km/h z poślizgiem poniżej 0,1°. Wyniki wcześniejszych prób na jednolitym
asfalcie pozostają niezmienione.
