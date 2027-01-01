# Application

`src/app/`, `src/main.ts`: start, loading, the loop, speed control, test parameters. One loop does everything:

`input → Game.update(dt) → cameras, weather → FrameInput → Renderer.render → interface → sound`

| File | What it does |
|---|---|
| `app.ts` | life of the page: menu, load, warm up, measure, drive, pause, finish, replay, faults |
| `scene.ts` | canvas, renderer and the parts that hook into it (`PARTS`); size of the picture |
| `frame.ts` | state of the game → `FrameInput`: lens, sun, haze, wind, shutter, look, plane of the road |
| `pace.ts` | how often a picture is drawn and how fine |
| `files.ts` | downloads with real progress, lasting store of the browser |
| `gate.ts` | pictures are decoded and compressed in turn, at most 67 million pixels at a time |
| `guard.ts` | tries every part out before it stays |
| `film.ts` | camera, car and weather of a frame of the film |
| `video.ts` | the replay as a video file |
| `loading.ts` `sound.ts` `machine.ts` `robot.ts` `params.ts` `stats.ts` `regions.ts` | progress, adapter for the audio, built-in graphics units, scripted keys, address, numbers, regions for `compare.py` |

## Start

**The menu comes first** (`App.front()`, `UI.front()`): it lies on the still picture of the stage, and nothing of the stage is downloaded until somebody starts. Then the loading screen comes, and the drive begins by itself. Back in the menu after a drive everything is there already and a start is immediate. Loaded at once, without this menu (`App.early`): a page with `go=1` of a player who has a name, the page of a race, everything with parameters for tests, and everything with `ONLINE`, because the search for an opponent needs the game.

Before the start there is no `Game` and no `Scene`: whatever the menu can call has to work without them (`App.use()` only keeps the settings).

1. WebGPU first, while the menu is open, then the download. Without WebGPU, without a graphics card, with a missing file or a lost driver a page of the interface says so in plain words.
2. All files come side by side (8 at a time, first what is needed first). Every part of the picture is loaded and draws two small test pictures inside of error scopes. A broken part is taken out again with everything that it has hooked in, one line in the console names it (`<name> is broken and stays out`), the game goes on without it. Only the road (`vital` in `PARTS`) is different: it is loaded a second time, and when that fails too the game does not start and a page says why. Without it the ground is a white hole.
3. Seven places of the stage are drawn behind the loading screen, so that no shader and no texture arrives while somebody drives. Until the measurement is over the picture has at most 1920 x 1080 pixels: the targets of a full Retina window would come on top of the peak of memory while loading.
4. `App.calibrate()` measures three sizes of the picture and `Pace` learns the cost of this machine. As long as nobody has chosen graphics or sharpness, the preset follows from that too, anew at every visit.

## The video of a replay

*Save video* on the time card runs the replay once from its beginning and records it (`video.ts`, `App.filmReplay()`): the canvas with `captureStream()`, the sound from a second output of the synthesiser (`GameAudio.tap()`), both into a `MediaRecorder`. So it takes as long as the replay, and nothing of the interface is in the picture. The file goes to the downloads of the browser, nothing is sent anywhere.

* MP4 (H.264) where the browser can write it, else WebM. A browser without either does not show the entry.
* A video cannot change its size: `Scene.hold()` keeps the canvas at no more than 1920 pixels on the long side, in even numbers. The speed control may still change the scale of the world picture behind it.
* Nobody winds or holds the replay meanwhile (`game.filming`), the camera can be changed. Esc ends it, and the file holds what was seen up to there.
* A hidden tab draws nothing: the recorder waits until it is seen again.
* The volumes of the settings apply: a silent game makes a silent video.
* The microphone is never in it: voice chat has an audio context of its own (`src/audio/radio.ts`). The page *Your data* says so; whoever changes what is recorded changes that page too.

Known and left for later (found by reading the code, not reproduced):

1. When the recorder fails in the middle, the replay goes on under "Recording video", and "Did not work" may be gone before the time card is back. `App.record()` should end the replay as soon as the recorder gives no file.
2. Started with a gamepad, the first picture of the video may be the scene behind the finish: `ui.update()` starts the recording after `G.update()` of the same picture. `drawGame()` should wait for `h.phase === 'replay'` before `record()`.
3. When `captureStream()` itself throws, the second output of the synthesiser stays connected: the call stands before the `try` in `VideoRecorder`.

## The loop

* **Pictures in flight are limited to two** (three on displays above 80 Hz) with `queue.onSubmittedWorkDone()`. Without the limit Chrome lets a page queue more than a hundred pictures, answers late to the wheel and then stands still for half a second.
* The physics has its own fixed step inside of the game. `Pace.smooth()` turns the trembling clock of the browser into whole refreshes and gives the difference back slowly.
* In the pause the picture stays; it is drawn again only when something has changed. A hidden tab and a window without focus pause the drive.
* Nothing is allocated per picture in `src/app/`.

## Speed control (`pace.ts`)

Time of a picture = `fixed + output · size² + world · (size · scale)²`. `size` is the size of the output / pixels of the window (chosen behind the loading screen; during a drive it changes only when nothing else helps, or when it is much too coarse), `scale` the size of the world in front of the anti-aliasing (moves while driving, in steps of .05). `load` = measured / expected time: how heavy the place is and how busy the machine is.

* The start measurement stands at the start line. The heaviest places (low sun) cost up to 1.3 times as much, so `size` is chosen for them with the smallest scale; the scale then uses what is left in the lighter places.
* Too slow for .1–.35 s: the scale goes down to what fits. Enough room for 1.5–8 s: it goes up, large steps sooner than small ones. When the smallest scale is still too slow, `size` goes down, and only when the smallest size is too slow as well, every second refresh is used. 12 % of the time stay free.
* The machine may have been busy with something else while it was measured. So the three times are kept to shares that a graphics card can have (`shares`). When pictures out of the seat cost less than .8 of the expected time for two seconds, the costs are corrected (`relearn`) and a finer preset may follow, never a coarser one. With room for .1 more, `size` grows during a drive, by .25 at most at once; when a growth has to be taken back, the next one waits longer.
* Seat, outside and replay have a `load` each: from outside the cabin is missing and everything is cheaper, which says nothing about the next drive.
* Displays above 60 Hz: more than 60 pictures a second only when that costs hardly any sharpness.
* Presets: `PRESETS` holds the limits of scale and size, coarseness of the plants, size of the mirror picture in the road, steps through the sun beams, shape of the car in its shadow.
* Six seconds of slow pictures at the coarsest size on Windows with a graphics unit inside of the processor: a hint how to choose the real card.

## Address of the page

| Parameter | Meaning |
|---|---|
| `stage=ID`, `car=ID` | what is driven, see [content.md](content.md). The browser remembers it, but pages for tests do not look at that |
| `lang=pl`, `lang=en` | language of the interface, see [ui.md](ui.md#language). Counts like the button in the menu and is remembered; without either it is English |
| `go=1` | start by itself as soon as everything is loaded: the page *Stage and car* sends it. It is taken out of the address at once, so a reload shows the menu. A player without a name sees the entry form first, and only then it loads |
| `go=1&cup=1` | the same as the next stage of the [championship](ui.md#championship). It counts only when that is the stage and the car that come next |
| `ground=tarmac,gravel,snow` | one of them, on any stage; without it the stage decides, see [grounds.md](grounds.md) |
| `race=CODE` | the page of an [online race](race.md): wide stage, two cars, room with this code. Anything that is no code gives the wide stage without a connection, for tests: `race=test&test=1` |
| `race=any` | the same page without a room yet: it looks for an opponent. As soon as there is one the address becomes `race=CODE&random=1`, and `&side=1` for the one who drives number 17 |
| `race=CODE&contact=off` | whoever opens a new room says whether the cars can hit each other: `on` or `off`, nothing = the connection decides. The page takes it out of the address at once, so a link that is passed on does not carry it |
| `race=CODE&way=served` | tests of the connection: `served` only over the server, `straight` over the network even between two pages of one browser |
| `film=1…560` | frame of the main shot: camera and car of the film, time stands still, 40 pictures, then `window.__ready` |
| `shot=NAME&f=N` | the other shots: `front side wheel rear hairpin jump drone final` |
| `mb=1` | motion blur; with `film=` the drive runs up to that frame |
| `s=300` | car standing on the road at 300 m; `cam=cockpit driver bonnet chase trackside free` |
| `ghost=12` | with `s=`: the car of a best run stands 12 m ahead |
| `auto=1` | the computer drives, starts at once (with `s=` from there) |
| `keys=ArrowUp:0-9,KeyC:4` | scripted keys, seconds after the start |
| `out=215&dist=6&up=1.6` | camera around the car: degrees, distance, height |
| `w= h= scale= quality=` | fixed size, fixed scale, `low medium high ultra` |
| `sun= rain= fog= lod= grain=` | instead of the values of the stage |
| `ui=0 audio=0 stats=1` | without interface, without sound, small table of times |
| `frames= live=1 step=60 hz=60` | pictures until ready; goes on afterwards; fixed time per picture; refresh rate of a display that does not exist (`hz` also loads the stage at once, without the menu before it) |
| `no=ground,props,sun,outside,probes,rain,fx,ghost,plants,car,film` | leaves parts out |
| `carfiles=FOLDER` | another folder in `public/assets` with the model of the car |

For tests: `__ready`, `__fail`, `__stats`, `__frames` (times of every picture), `__dump('world' | 'frame')` (linear picture, rgba16float as base64), `__regions(w)`, `__app`, `__R`. Pages with test parameters neither read nor write settings and best times.

## Tools

`PORT` says where the development server runs and where all tools and tests look for it, 5199 without it: `PORT=5201 npm run dev`, `PORT=5201 node tools/shot.mjs …`. So several worktrees can work side by side.

Unless it says otherwise, the tools need the development server (or `BASE=` address of a build) and use `tools/browser.mjs`.

* `node tools/bench.mjs [on=local] [hz=60] [s=10] [w= h= dpr=] [quality=] [scale=1]`: the computer drives, prints rate, 1 % low, late and longest pictures with their place, time of every pass. `hz=0` = as fast as possible. Times are only worth something when nobody else uses the graphics card. On Apple the passes overlap, there only `(gpu)` counts.
* `node test/pace.test.ts` (no server, no browser): the speed control with a pretended graphics card, heavy places and other programs that take their share.
* `node tools/drive.mjs [stage keys sizes tabs pad choice next front pages memory]`: a robot with real key events plays from the menu to the finish and back, tries wild keys, sizes of the window, other tabs, a gamepad that is pulled out, missing WebGPU, missing files, a lost driver, five restarts. Pictures in `shots/app/`, exit code 1 when a check fails. `skip=1250` shortens the stage; `slow=6 "more=&step=40"` for a computer that draws only a few pictures a second.
* `BUILD_DIR=… python tools/compare.py world 150 270`: film | game | difference with the same exposure and numbers per region.
* `node tools/crash.mjs out=shots/crash what=cut,side net=100 look=own,chase`: accidents of two cars as contact sheets, see [race.md](race.md).
* `node tools/manifest.mjs dist/assets`: part of the build, see below.

One browser with WebGPU runs at a time on a computer, whoever comes later waits (`tools/browser.mjs`). Tests of pages without WebGPU ask for a `light` one and do not wait for it.

## Build

`npm run build` → `dist/`, works from any folder of a web server. `manifest.mjs` writes the list of the data files (size, fingerprint), cuts files above 20 MB into pieces of 16 MB (many hosts refuse more than 25 MB) and drops test data; `check_release.mjs` looks for things that must not be published. The page asks for `file?v=fingerprint` and keeps the files in the Cache API (`trollvei-84`): the second visit loads nothing but the list, old versions are removed. `npm run preview` shows the result.

## Good to know

* `SHUTTER` keeps the blur of the film per second of movement: 1/60 s in the car, 1/100 s outside, × setting, × slow motion.
* Lens: 66° at 16 : 9 as in the film. The height stays, wide windows show more on both sides (up to 113°), tall ones more above and below.
* Outside, the colours go from the shot in the air to the last shot of the film with the second sun; the exposure follows the metered light on one curve, for up to 4 stops.
* Runs of the computer and of tests never count: `game.counts = false`, nothing is read from or written to the best times.
* A new part of the picture: a class with `load(loader)` and hooks into the renderer, one line in `PARTS`.
* `src/content/features.ts`: `WORLD` shows the world table, `ONLINE` hides the race online, the number of people and the step "follow the author". `test/ui.html` shows all of it, with `&release` what the game goes out with, with `&alone` nothing that needs a server.
