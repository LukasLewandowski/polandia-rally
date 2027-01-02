# Polandia Rally

[English version](README.md)

**Zagraj: <https://polandia-rally.automatedpandastudio.online>** (na komputerze z klawiaturą albo padem; menu jest od razu, pierwszy start pobiera około 250 MB)

Rajd w przeglądarce: dziewięć odcinków po 1,5 km (asfalt, szuter, błoto i śnieg) i cztery samochody. Po angielsku i po polsku, bez instalacji i bez silnika gier, wszystko rysuje WebGPU (TypeScript i WGSL).

> **Ta gra używa tego, co zrobił Matthew Abides.** Polandia Rally to zmieniona wersja jego gry RallyBench: kod, grafika, fizyka, dźwięk, pierwszy odcinek i samochód WILK (w oryginale VARG R4) pochodzą od niego. [Zagraj w oryginał](https://rallybenchbymatthewabides.xyz) · [repozytorium oryginału](https://github.com/matthewthedude/rallybench). Co zmieniliśmy: [Skąd to jest](#skąd-to-jest).

![Salmopol oczami kierowcy: suchy asfalt w niskim słońcu, przed autem nawrót](docs/pictures/salmopol_driver.jpg)

![Widok z kabiny: kierowca w kasku, ręce na kierownicy, kałuże na leśnej drodze](docs/pictures/cockpit.jpg)

| Stańczyki | Jakuszyce | Sto Zakrętów |
| --- | --- | --- |
| ![Stańczyki: szuter, błoto i kamienie spod kół](docs/pictures/gravel_mud.jpg) | ![Jakuszyce: ubity śnieg na otwartym płaskowyżu](docs/pictures/snow_far.jpg) | ![Sto Zakrętów: nawrót we mgle o zmierzchu](docs/pictures/skyggedal_hairpin.jpg) |

## Język

Gra startuje po angielsku. Na polski przełącza ją przycisk *Polski* na dole menu, a przeglądarka zapamiętuje wybór. To samo robi adres z `?lang=pl`.

## Odcinki i samochody

W menu, zaraz pod *Start*, jest wiersz *Odcinek i auto*. Otwiera stronę z kartami: u góry odcinki, pod nimi samochody. Ten sam wiersz jest po mecie, a nad nim *Następny odcinek*, który od razu wczytuje kolejny odcinek z listy z tym samym samochodem.

* `↑` `↓` przechodzi między odcinkami a samochodami, `←` `→` wybiera, `Enter` jedzie, `Esc` wraca i niczego nie zmienia. Tak samo działa pad (krzyżak lub gałka, A, B) i mysz.
* Inny odcinek lub samochód wczytuje stronę od nowa i start następuje sam. Przeglądarka pamięta ostatni wybór, a za pierwszym razem jest to Salmopol i LIS.
* Na karcie odcinka jest najlepszy czas samochodem, który jest właśnie wybrany.

| Odcinek | Nawierzchnia |
| --- | --- |
| Trollvei | mokry asfalt |
| Stańczyki | szuter |
| Jakuszyce | ubity śnieg |
| Sto Zakrętów | mokry asfalt |
| Salmopol | suchy asfalt |
| Biebrza | błoto |
| Jura | suchy szuter |
| Suche Trollvei | suchy asfalt, trasa Trollvei bez deszczu |
| Zimowe Trollvei | ubity śnieg, trasa Trollvei zimą |

Nazwy pochodzą z Polski, same trasy są zmyślone. W adresach i w kodzie odcinki mają dalej stare identyfikatory: `trollvei`, `nordskog`, `vinterhei`, `skyggedal`.

| Samochód | Numer | Napęd | Moc | Masa | Charakter |
| --- | --- | --- | --- | --- | --- |
| WILK | 5 | cztery koła | 370 KM | 1218 kg | wychodzi z każdego zakrętu, z gazem tył pomaga skręcać |
| LIS | 27 | przód | 140 KM | 820 kg | wolny na prostej, szybki w ciasnych zakrętach |
| ŁOŚ | 9 | tył | 230 KM | 1180 kg | długi i spokojny, poślizgiem steruje się gazem |
| RYŚ | 1 | cztery koła | 490 KM | 960 kg | poniżej 4000 obrotów prawie nic, potem wszystko naraz |

## Mistrzostwa

*Mistrzostwa* w menu to wszystkie odcinki po kolei, jednym samochodem, z łącznym czasem na końcu. Samochód wybiera się raz, na początku. Każdy odcinek jedzie się tylko raz: nie ma restartu, a kto porzuci odcinek albo odświeży stronę w trakcie, dostaje za niego 5:00 i jedzie dalej. Między odcinkami można zrobić przerwę, przeglądarka pamięta stan. Najlepszy łączny czas jest osobny dla każdego samochodu.

## Skąd to jest

To zmieniona wersja gry RallyBench, którą zrobił Matthew Abides razem z Claude. W oryginał zagrasz na [rallybenchbymatthewabides.xyz](https://rallybenchbymatthewabides.xyz), a jego kod jest w repozytorium [matthewthedude/rallybench](https://github.com/matthewthedude/rallybench). Odcinek Trollvei (w oryginale Trollvei 84), samochód WILK (w oryginale VARG R4), grafika, fizyka i dźwięk pochodzą od niego.

Co zmieniliśmy:

* odcinki i samochody są danymi w `src/content/`, więc można dodawać następne: [docs/content.md](docs/content.md);
* sześć nowych odcinków ułożonych z danych pierwszego: Stańczyki, Jakuszyce, Sto Zakrętów, Salmopol, Biebrza i Jura ([docs/stages.md](docs/stages.md));
* Trollvei także na suchym asfalcie i zimą;
* samochody mają krótkie polskie nazwy, a VARG R4 z oryginału to teraz WILK: czerwony, z numerem 5;
* interfejs jest po angielsku i po polsku, a odcinki mają polskie nazwy;
* najlepszy czas, duch i rekord są osobne dla każdego odcinka i samochodu;
* *Najlepsze czasy* w menu pokazują na jednej kartce najszybszy przejazd każdego odcinka każdym samochodem, a stamtąd całą tabelę świata dla każdej takiej pary; *Twoje dane* w menu mówią, co jest zapisywane i jak to usunąć;
* wyścig online i prośba o obserwowanie autora są ukryte (`src/content/features.ts`), a link do profilu autora zniknął z ekranu: grę i repozytorium oryginału podaje strona *Twórcy*.

Poprzednia wersja gry, zbudowana na three.js, jest pod tagiem `v0-threejs`.

## Budowanie i uruchomienie

Potrzebne są:

* [Node](https://nodejs.org) 22.18 lub nowszy (`node -v`) i git,
* przeglądarka z WebGPU na komputerze: Chrome lub Edge 113+, Safari 26, Firefox 141+ (Windows) albo 147+ (Mac z procesorem Apple),
* około 1,5 GB wolnego miejsca na dysku: dane gry są w repozytorium.

### Granie i praca nad kodem

```sh
git clone ADRES polandia-rally      # ADRES: zielony przycisk "Code" na stronie tego repozytorium na GitHubie
cd polandia-rally
npm ci                   # instaluje dokładnie to, co jest w package-lock.json
npm run dev              # potem otwórz http://localhost:5199
```

Pierwszy start trwa trochę dłużej, bo robi dane trzech odcinków. `Ctrl+C` zatrzymuje serwer. Po zmianie w kodzie odśwież stronę ręcznie: sama się nie przeładuje.

### Gotowa wersja

```sh
npm run build            # gotowe pliki w dist/, około 380 MB
npm run preview          # potem otwórz http://localhost:5198
```

`dist/` to folder ze statycznymi plikami. Może je podawać dowolny serwer WWW, ale poza `localhost` potrzebny jest HTTPS, bo bez niego WebGPU nie działa: [docs/hosting.md](docs/hosting.md).

### Inne polecenia

```sh
npm run lint && npm run typecheck
npm test                 # wszystkie testy jednostkowe, około minuty; potrzebny ffmpeg
npm run stages           # robi sześć nowych odcinków od nowa (dev, test i build robią to same, gdy trzeba)
```

### Gdy coś nie działa

* **Port jest zajęty**: wybierz inny przez `PORT=5201 npm run dev`, w PowerShellu `$env:PORT=5201; npm run dev`. Tak samo działa to dla `preview`.
* **Strona pisze, że brakuje WebGPU**: zaktualizuj przeglądarkę i włącz w jej ustawieniach akcelerację sprzętową. W Chrome stan WebGPU pokazuje `chrome://gpu`.
* **`dist/index.html` otwarty z dysku jest pusty**: gra potrzebuje serwera, użyj `npm run preview`.

Przydatne adresy:

* `/?stage=ID&car=ID` wybiera odcinek i samochód bez menu: `trollvei`, `nordskog`, `vinterhei`, `skyggedal`, `salmopol`, `biebrza`, `jura`, `trollvei-dry`, `trollvei-winter` oraz `varg-r4`, `rev`, `elg`, `jerv`,
* `/?lang=pl` albo `/?lang=en` ustawia język,
* `/?auto=1` prowadzi komputer,
* `/?film=150` pokazuje klatkę 150 filmu, z którego powstała gra.

## Sterowanie

| | Klawiatura | Pad |
| --- | --- | --- |
| Gaz, hamulec i wsteczny | `↑` `↓` lub `W` `S` | prawy, lewy spust |
| Skręt | `←` `→` lub `A` `D` | lewa gałka |
| Hamulec ręczny | `Spacja` | A |
| Bieg w górę, w dół | `E` `Q` | bumpery |
| Powrót na drogę (kara 5 s) | `R` | Y |
| Kamera, spojrzenie w tył | `C`, `V` | X, B |
| Pauza, restart | `Esc`, `Enter` | Menu, View |

Kamery to kolejno: zza ramienia kierowcy, z jego oczu, z maski i dwie zza auta. Za pierwszym razem gra zaczyna z jego oczu. Przeglądarka pamięta kamerę, więc następny odcinek zaczyna się z tą samą.

Kierownicę ustawia się w menu: **Sterowanie → Ustaw kierownicę**.

## Dokumentacja

Po angielsku, w [docs/](docs/README.md). Najważniejsze: [content.md](docs/content.md) (nowe odcinki i samochody), [ARCHITECTURE.md](docs/ARCHITECTURE.md) (jak to działa), [app.md](docs/app.md) (adresy i narzędzia do testów).

Zmiany z oryginału pobiera `git fetch rallybench`.

## Wesprzyj projekt

Polandia Rally jest darmowa, a jej kod można czytać, zmieniać i udostępniać w celach niekomercyjnych. Jeśli dobrze Ci się jeździ, możesz postawić mi kawę.

[![Postaw mi kawę](docs/pictures/coffee.pl.svg)](https://buymeacoffee.com/lukaszl)

Kawa wspiera tę wersję, czyli Polandia Rally. Oryginał zrobił Matthew Abides: [jego gra](https://rallybenchbymatthewabides.xyz), [jego repozytorium](https://github.com/matthewthedude/rallybench).

## Licencja

To, co Polandia Rally dodaje i zmienia: [PolyForm Noncommercial 1.0.0](LICENSE). Możesz grać, zmieniać i udostępniać, ale nie sprzedawać ani używać komercyjnie.

To, co pochodzi z oryginału Matthew Abidesa, zostaje na jego licencjach: kod [MIT](licences/rallybench/LICENSE), modele, tekstury, dźwięk i obrazy [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Dowód tych licencji](licences/rallybench/ORIGIN.md). Pełna lista źródeł: [CREDITS.md](CREDITS.md).
