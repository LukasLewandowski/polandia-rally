# Polandia Rally

[Polska wersja](README.pl.md)

**Play: <https://polandia-rally.automatedpandastudio.online>** (a computer with a keyboard or a gamepad; the menu is there at once, the first start loads about 250 MB)

A rally in your browser: nine stages of 1.5 km each (tarmac, gravel, mud and snow) and four cars. In English and Polish, with nothing to install and no game engine: WebGPU draws everything (TypeScript and WGSL).

> **This game uses the work of Matthew Abides.** Polandia Rally is a modified version of the game RallyBench: the code, graphics, physics, sound, the first stage and the WILK car (VARG R4 in the original) come from it. [Play the original](https://rallybenchbymatthewabides.xyz) · [original repository](https://github.com/matthewthedude/rallybench). What we changed: [Where it comes from](#where-it-comes-from).

![Salmopol through the eyes of the driver: dry tarmac in the low sun, a hairpin ahead](docs/pictures/salmopol_driver.jpg)

![View from the cabin: the driver in a helmet, hands on the wheel, puddles on a forest road](docs/pictures/cockpit.jpg)

| Stańczyki | Jakuszyce | Sto Zakrętów |
| --- | --- | --- |
| ![Stańczyki: gravel, mud and stones from the wheels](docs/pictures/gravel_mud.jpg) | ![Jakuszyce: packed snow on an open plateau](docs/pictures/snow_far.jpg) | ![Sto Zakrętów: a hairpin in the fog at dusk](docs/pictures/skyggedal_hairpin.jpg) |

## Language

The game starts in English. The *Polski* button at the bottom of the menu switches it to Polish, and the browser remembers the choice. An address with `?lang=pl` does the same.

## Stages and cars

The *Stage and car* row is right under *Start stage* in the menu. It opens a page of cards: stages at the top, cars below. The same row appears after the finish, and above it *Next stage*, which loads the next one in the list with the same car.

* `↑` `↓` moves between stages and cars, `←` `→` chooses, `Enter` drives, `Esc` goes back and changes nothing. A gamepad (D-pad or stick, A, B) and the mouse work the same way.
* Another stage or car loads the page again and then starts by itself. The browser remembers the last choice; the first time it is Salmopol in the LIS.
* The card of a stage shows the best time with the car that is chosen right now.

| Stage | Surface |
| --- | --- |
| Trollvei | wet tarmac |
| Stańczyki | gravel |
| Jakuszyce | packed snow |
| Sto Zakrętów ("a hundred bends") | wet tarmac |
| Salmopol | dry tarmac |
| Biebrza | mud |
| Jura | dry gravel |
| Dry Trollvei | dry tarmac, the road of Trollvei without rain |
| Snowy Trollvei | packed snow, the road of Trollvei in winter |

The names come from Poland, the roads themselves are invented. In addresses and in the code the stages keep their old identifiers: `trollvei`, `nordskog`, `vinterhei`, `skyggedal`.

| Car | Number | Drive | Power | Weight | Character |
| --- | --- | --- | --- | --- | --- |
| WILK | 5 | four wheels | 370 hp | 1218 kg | pulls out of every corner, and on the throttle the tail helps to turn |
| LIS | 27 | front | 140 hp | 820 kg | slow on the straight, quick in tight corners |
| ŁOŚ | 9 | rear | 230 hp | 1180 kg | long and calm, the throttle steers the slide |
| RYŚ | 1 | four wheels | 490 hp | 960 kg | almost nothing below 4000 rpm, then everything at once |

## Championship

*Championship* in the menu is all stages one after the other in one car, with the total time at the end. You choose the car once, at the beginning. Each stage is driven only once: there is no restart, and whoever leaves a stage or loads the page again during it gets 5:00 for it and goes on. You can take a break between two stages, the browser remembers where you are. The best total is kept for every car.

## Where it comes from

This is a modified version of RallyBench, which Matthew Abides made together with Claude. You can play the original at [rallybenchbymatthewabides.xyz](https://rallybenchbymatthewabides.xyz), and its code is in the [matthewthedude/rallybench](https://github.com/matthewthedude/rallybench) repository. The Trollvei stage (Trollvei 84 in the original), the WILK car (VARG R4 in the original), the graphics, physics and sound come from the original.

What we changed:

* stages and cars are data in `src/content/`, so more can be added: [docs/content.md](docs/content.md);
* six new stages put together from the data of the first one: Stańczyki, Jakuszyce, Sto Zakrętów, Salmopol, Biebrza and Jura ([docs/stages.md](docs/stages.md));
* Trollvei also on dry tarmac and in winter;
* the cars have short Polish names, and the VARG R4 of the original is now the WILK: red, with number 5;
* the interface is in English and Polish, and the stages have Polish names;
* best time, ghost and record are separate for every stage and car;
* *Best times* in the menu shows the fastest run on every stage with each car on one sheet, and from there the whole world table of each pair; *Your data* in the menu says what is stored and how to remove it;
* the online race and the request to follow the author are hidden (`src/content/features.ts`), and the link to the author's profile is gone from the screen: the *Credits* page names the original game and its repository.

The previous version of the game, built on three.js, is under the tag `v0-threejs`.

## Building and running it

You need:

* [Node](https://nodejs.org) 22.18 or newer (`node -v`) and git,
* a desktop browser with WebGPU: Chrome or Edge 113+, Safari 26, Firefox 141+ (Windows) or 147+ (Macs with an Apple chip),
* about 1.5 GB of free disk space: the data of the game is in the repository.

### Play and develop

```sh
git clone ADDRESS polandia-rally    # ADDRESS: the green "Code" button on the GitHub page of this repository
cd polandia-rally
npm ci                   # installs exactly what package-lock.json says
npm run dev              # then open http://localhost:5199
```

The first start takes a little longer, because it makes the data of three stages. `Ctrl+C` stops the server. After a change in the code, reload the page yourself: it does not reload on its own.

### Finished build

```sh
npm run build            # finished files in dist/, about 380 MB
npm run preview          # then open http://localhost:5198
```

`dist/` is a folder of static files. Any web server can deliver it, but away from `localhost` it needs HTTPS, because WebGPU does not work without: [docs/hosting.md](docs/hosting.md).

### Other commands

```sh
npm run lint && npm run typecheck
npm test                 # all unit tests, about a minute; needs ffmpeg
npm run stages           # makes the six new stages again (dev, test and build do it themselves when needed)
```

### When something does not work

* **Port already in use**: choose another one with `PORT=5201 npm run dev`, in PowerShell `$env:PORT=5201; npm run dev`. The same works for `preview`.
* **The page says that WebGPU is missing**: update the browser and turn on hardware acceleration in its settings. In Chrome `chrome://gpu` shows the state of WebGPU.
* **`dist/index.html` opened from the disk stays empty**: the game needs a server, use `npm run preview`.

Useful addresses:

* `/?stage=ID&car=ID` chooses stage and car without the menu: `trollvei`, `nordskog`, `vinterhei`, `skyggedal`, `salmopol`, `biebrza`, `jura`, `trollvei-dry`, `trollvei-winter` and `varg-r4`, `rev`, `elg`, `jerv`,
* `/?lang=pl` or `/?lang=en` sets the language,
* `/?auto=1` lets the computer drive,
* `/?film=150` shows frame 150 of the film that the game grew out of.

## Controls

| | Keyboard | Gamepad |
| --- | --- | --- |
| Throttle, brake and reverse | `↑` `↓` or `W` `S` | right, left trigger |
| Steer | `←` `→` or `A` `D` | left stick |
| Handbrake | `Space` | A |
| Gear up, gear down | `E` `Q` | bumpers |
| Back to the road (5 s penalty) | `R` | Y |
| Camera, look back | `C`, `V` | X, B |
| Pause, restart | `Esc`, `Enter` | Menu, View |

The cameras are: behind the driver's shoulder, his own eyes, the bonnet, and two behind the car. The first time the game starts with his own eyes. The browser remembers the camera, so the next stage starts with the same one.

A steering wheel is set up in the menu: **Controls → Set up steering wheel**.

## Documentation

In [docs/](docs/README.md). Start with [content.md](docs/content.md) (new stages and cars), [ARCHITECTURE.md](docs/ARCHITECTURE.md) (how it works) and [app.md](docs/app.md) (addresses and testing tools).

`git fetch rallybench` gets changes from the original.

## Support the project

Polandia Rally is free and its source is open to read, change and share for noncommercial purposes. If you enjoy the drive, you can buy me a coffee.

[![Buy me a coffee](docs/pictures/coffee.svg)](https://buymeacoffee.com/lukaszl)

The coffee supports this version, Polandia Rally. Matthew Abides made the original: [the original game](https://rallybenchbymatthewabides.xyz), [its repository](https://github.com/matthewthedude/rallybench).

## Licence

What Polandia Rally adds and changes: [PolyForm Noncommercial 1.0.0](LICENSE). You may play, change and share it, but not sell it or use it commercially.

What comes from the original by Matthew Abides keeps his licences: code [MIT](licences/rallybench/LICENSE), models, textures, sound and pictures [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Proof of those licences](licences/rallybench/ORIGIN.md). Full list of sources: [CREDITS.md](CREDITS.md).
