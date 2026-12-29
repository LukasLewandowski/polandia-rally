# rally-one

Rajd w przeglądarce: cztery odcinki po 1,5 km (asfalt, szuter i śnieg) i cztery samochody. Bez instalacji i bez silnika gier, wszystko rysuje WebGPU (TypeScript i WGSL).

![Widok z kabiny: kierowca w kasku, ręce na kierownicy, kałuże na leśnej drodze](docs/pictures/cockpit.jpg)

| Nordskog | Vinterhei | Skyggedal |
| --- | --- | --- |
| ![Nordskog: szuter, błoto i kamienie spod kół](docs/pictures/gravel_mud.jpg) | ![Vinterhei: ubity śnieg na otwartym płaskowyżu](docs/pictures/snow_far.jpg) | ![Skyggedal: nawrót we mgle o zmierzchu](docs/pictures/skyggedal_hairpin.jpg) |

## Odcinki i samochody

W menu, zaraz pod *Start stage*, jest wiersz *Stage and car*. Otwiera stronę z kartami: u góry odcinki, pod nimi samochody. Ten sam wiersz jest po mecie, więc od razu można jechać następny odcinek.

* `↑` `↓` przechodzi między odcinkami a samochodami, `←` `→` wybiera, `Enter` jedzie, `Esc` wraca i niczego nie zmienia. Tak samo działa pad (krzyżak lub gałka, A, B) i mysz.
* Inny odcinek lub samochód wczytuje stronę od nowa i start następuje sam. Przeglądarka pamięta ostatni wybór.
* Na karcie odcinka jest najlepszy czas samochodem, który jest właśnie wybrany.

| Odcinek | Nawierzchnia |
| --- | --- |
| Trollvei 84 | mokry asfalt |
| Nordskog 85 | szuter |
| Vinterhei 86 | ubity śnieg |
| Skyggedal 87 | mokry asfalt |

| Samochód | Numer | Napęd | Moc | Masa | Charakter |
| --- | --- | --- | --- | --- | --- |
| VARG R4 | 84 | cztery koła | 370 KM | 1218 kg | wychodzi z każdego zakrętu, z gazem tył pomaga skręcać |
| REV 1600 | 27 | przód | 140 KM | 820 kg | wolny na prostej, szybki w ciasnych zakrętach |
| ELG 28 | 9 | tył | 230 KM | 1180 kg | długi i spokojny, poślizgiem steruje się gazem |
| JERV | 1 | cztery koła | 490 KM | 960 kg | poniżej 4000 obrotów prawie nic, potem wszystko naraz |

## Skąd to jest

To zmieniona wersja gry [RallyBench](https://github.com/matthewthedude/rallybench), którą zrobił [Matthew Abides](https://x.com/matthewabides) razem z Claude. Odcinek Trollvei, samochód VARG R4, grafika, fizyka i dźwięk pochodzą od niego.

Co zmieniliśmy:

* odcinki i samochody są danymi w `src/content/`, więc można dodawać następne: [docs/content.md](docs/content.md);
* trzy nowe odcinki ułożone z danych Trollvei: Nordskog, Vinterhei i Skyggedal ([docs/stages.md](docs/stages.md));
* najlepszy czas, duch i rekord są osobne dla każdego odcinka i samochodu;
* światowa tabela czasów, wyścig online i prośba o obserwowanie autora są ukryte (`src/content/features.ts`). Czasy zostają na tym komputerze.

Poprzednia wersja gry, zbudowana na three.js, jest pod tagiem `v0-threejs`.

## Uruchomienie

Potrzebny jest Node 22.18 lub nowszy i przeglądarka z WebGPU na komputerze: Chrome lub Edge 113+, Safari 26, Firefox 141+ (Windows) albo 147+ (Mac z procesorem Apple).

```sh
npm install
npm run dev              # http://localhost:5199
PORT=5201 npm run dev    # inny port, np. dla drugiego worktree
npm run stages           # robi trzy nowe odcinki od nowa (dev i build robią to same, gdy trzeba)
npm run build            # gotowe pliki w dist/
npm run preview          # podgląd dist/ na http://localhost:5198
```

Przydatne adresy:

* `/?stage=ID&car=ID` wybiera odcinek i samochód bez menu: `trollvei`, `nordskog`, `vinterhei`, `skyggedal` oraz `varg-r4`, `rev`, `elg`, `jerv`,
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

Kierownicę ustawia się w menu: **Controls → Set up steering wheel**.

## Dokumentacja

Po angielsku, w [docs/](docs/README.md). Najważniejsze: [content.md](docs/content.md) (nowe odcinki i samochody), [ARCHITECTURE.md](docs/ARCHITECTURE.md) (jak to działa), [app.md](docs/app.md) (adresy i narzędzia do testów).

Zmiany z oryginału pobiera `git fetch rallybench`.

## Licencja

Kod: [MIT](LICENSE). Modele, tekstury, dźwięk i obrazy: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), autor: Matthew Abides. Pełna lista źródeł: [CREDITS.md](CREDITS.md).
