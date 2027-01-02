# Stages and cars as data

This game is a changed [RallyBench](https://github.com/matthewthedude/rallybench) by Matthew Abides. There, stage and car stood all over the code. Here each of them is one entry in a list, and this page says what every field means, how to add an entry, and what is not data yet.

| File in `src/content/` | |
|---|---|
| `stages.ts` | `STAGES`, the list of stages, and `STAGE`, the one that this page drives |
| `cars.ts` | `CARS`, the list of cars, and `MODEL`, the one that this page drives |
| `choice.ts` | how a page finds its stage and its car |
| `files.ts` | asks for `stage/road.pack` and gets the file of the chosen stage |
| `keys.ts` | names under which the browser keeps best times, ghosts and records |
| `address.ts` | links that keep stage and car |
| `features.ts` | the switch for the parts that need a server |

## Choosing

**In the game**: the row *Stage and car* in the menu and after the finish opens a page with a card for every entry of `STAGES` and `CARS`. A new entry is there by itself. Enter with another choice goes to `addressOf('go=1', stage, car)`: the page loads and starts without a click (`go`, [app.md](app.md)). The logic is in `src/ui/pick.ts`, the page in `src/ui/pickpage.ts`.

**In the address**: `/?stage=ID&car=ID`. Both are decided once, while the page loads; another choice is another page. The rest of the code imports `STAGE` or `MODEL` and never asks again.

1. An ID in the address counts, and the browser remembers it (`trollvei84.last`).
2. Without one, the last choice counts.
3. Else `FIRST` in `src/content/choice.ts`: Salmopol and the LIS (`rev`).

* An unknown ID gives a warning in the console, then rules 2 and 3 count.
* **Pages for tests ignore the memory**: everything in `/test/`, and addresses with `film`, `shot`, `s`, `auto`, `keys`, `step`, `test` or `race`. Say `stage=` and `car=` there, or you get the first entries of the lists.
* In Node: `RALLY_STAGE=ID RALLY_CAR=ID node test/physics.test.ts`. An unknown ID is an error there.
* Links to another choice come from `addressOf('', stage, car)` in `address.ts`. It leaves out the first entry of a list only when the memory of the browser would not say something else.

**What is kept apart.** Best time, ghost and record belong to one stage *and* one car: `runKey(name)` is `trollvei84.NAME`, then `.STAGE` unless it is the first stage, then `@CAR` unless it is the first car. So:
* never change an `id` after somebody has driven with it;
* never change which entry is the **first** of a list. Append new ones.

## Rules for everybody

* With Trollvei and the WILK (`varg-r4`) nothing may change by accident: the fingerprint of the physics stays 211 and the pictures stay the same. See [Checking](#checking).
* Lists are appended to. Do not edit `TROLLVEI`, `VARG` or `VARG_HANDS` to suit a new entry; copy with `{ ...VARG, … }`.
* A new number that only one stage or car needs becomes a field, not an `if (STAGE.id === …)`. Give the existing entries the value that the code had before.
* `src/content/` imports only itself and types: it also runs in Node, on the server and in the audio thread. `choice.ts` imports nothing.
* Modules that Node loads too import with the ending `.ts`.

## Units

Metres, seconds, m/s, N, kg, radians in the physics; degrees where a field says so. Colours of light are linear.

* **World**: x east, y north, z up. Heading 0 = north, clockwise positive.
* **Stage**: `s` = metres along the centre line, `d` = metres to the right of it.
* **Car**: x right, y to the front, z up. The origin lies between the wheels on the ground. Wheels: front left, front right, rear left, rear right.
* `Curve` = `[[s, value], …]`: straight lines through the points; before the first and behind the last point the value stays.

---

# A stage

## Steps

1. Make the files (see [Files of a stage](#files-of-a-stage)) and put them into `public/assets/stages/ID/stage`, `…/sun` and `…/sky`.
2. Append an entry of type `Stage` to `STAGES` in `src/content/stages.ts`.
3. `npm run typecheck`, then drive: `/?stage=ID`, and let the computer drive: `/?stage=ID&auto=1`.
4. [Checking](#checking).

Then `node tools/boards.ts` (tables of times) and `node tools/roads.ts` (the line on its card).

A new weather on an old road needs no files: the entry is a copy that shares the folders. `TROLLVEI_DRY` and `TROLLVEI_WINTER` are made like that:

```ts
const TROLLVEI_DRY: Stage = {
  ...TROLLVEI, id: 'trollvei-dry', ground: 'dry', film: false, texts: { … }, still: 'ui/still_trollvei-dry.jpg',
  weather: { ...TROLLVEI.weather, rain: [[0, 0]], fog: … },
};
```
`rain` is what falls, on `snow` it is flakes. Water that lies on the road and the grip of the ground come from `ground`: with `'tarmac'` this example would still have puddles. Keep the `suns` of the old stage and the places where they shine: their shadows are baked. `sound: 'pack'` may stay, because it is the same road.

## Fields

### Name and size

| Field | Meaning | Limits |
|---|---|---|
| `id` | `?stage=ID`, name in the memory | small letters, digits, `-`; never changes |
| `texts.name` | on the yellow signs and in the title: "Trollvei". The player sees only this name, never the id | up to 15 letters, or it does not fit on its card; the sign in the menu is as long as the name |
| `texts.title` | "Special stage", in Polish "Odcinek specjalny": `tr('Special stage', 'Odcinek specjalny')`, see [ui.md](ui.md#language) | |
| `texts.surface` | "Wet tarmac", "Gravel", "Packed snow", in both languages like the title: on its card, below the title and in the line "Road" of the entry form. With `?ground=` the form names that ground instead | short |
| `ground` | what the road is made of; look, grip, sound and what falls from the sky follow from it, see [grounds.md](grounds.md) | `tarmac`, `dry`, `gravel`, `mud`, `snow` |
| `length` | length of the centre line | equal to `meta.length` in `track.pack`; at most about 1638 m, because `sdmap` keeps s as a 16-bit number × 20 |
| `planes` | two upright mirrors, at s = 0 and at s = `length`: a point `x, y` and the unit vector `tx, ty` that points **away** from the stage | the road is level and straight at both, or it breaks there |

The world behind both ends is the mirror image of the stage ([stage.md](stage.md)). A start at the origin that leads north has `{ x: 0, y: 0, tx: 0, ty: -1 }`. Any other start works too: `endsCode` in `src/render/stage_code.ts` puts the general mirror into the shader.

### Drive

| Field | Meaning | Limits |
|---|---|---|
| `start` | where the middle of the car stands | a few metres behind s = 0: Trollvei has 10 |
| `finish` | where the clock stops | leave about 100 m to brake |
| `splits` | split times, as fractions of `length` | **always three**, rising, between start and finish; run records and the server count on it |
| `runOut` | metres behind the finish where the computer has stopped | less than `length − finish` |
| `usualTime` | seconds of a good driver; pace of lights on the map | |
| `proof` | two places `[s, off, v]` of a short wild drive: place, how far the car is turned (rad), speed (m/s) | road or wood ahead for 3 s each |
| `warmUp` | `[s, camera]`, drawn once behind the loading screen | one for each kind of place: wood, open land, every sun; from the seat and from outside. What is missing here makes the first drive stutter |

From `proof` comes the **fingerprint**: the number of the physics on this stage with this car (`src/game/record.ts`). A run or ghost with another number is not used. A change of the car, of `track.pack` or of `proof` gives a new number, and old runs no longer count.

There is no field for pace notes: `paceNotes` in `src/game/stage.ts` finds them in the bends and crests of `track.pack`.

### Weather and light

| Field | Meaning |
|---|---|
| `weather.sun` | `Curve`: 0 = closed clouds, 1 = the sun is out |
| `weather.rain` | `Curve`: 0 = dry, 1 = downpour |
| `weather.fog` | `Curve`: 1 = the fog of `air` |
| `weather.sky` | `Curve`: 1 = the brightness of the baked sky |
| `weather.haze` | `Curve`: haze in front of the sun |
| `weather.wind` | mean wind, m/s: to the east, to the north |
| `suns[]` | holes in the clouds in the order of the road; the first one has `from: -Infinity` |
| `suns[].from` | from this s on it is this sun. Change where `weather.sun` is 0, or the light jumps |
| `suns[].azimuth`, `elevation` | degrees. `sun/sun.pack` must hold a baked sun within 6° of it |
| `suns[].color` | irradiance at normal incidence, linear; the brightest channel first |
| `suns[].evening` | true: sky, mist and light of `sky/evening.pack` come with it, as strong as this sun shines |

`air` is the fog of the closed sky. `FILM_AIR` is a good start: `{ ...FILM_AIR, thin: .001 }`.

| Field | Meaning |
|---|---|
| `air.color` | its colour under open sky |
| `air.thin` | density per metre, everywhere |
| `air.low`, `air.fall` | extra density near the ground; 1 / metres of height in which that gets e times less |
| `air.z` | height of the lowest land. A stage high above z = 0 has no ground fog without it |
| `air.mist` | banks of mist in the evening: `top` (height z), `fall` (metres in which they get e times thinner), `density` |

`evening` is the look under a sun with `evening: true`. Start with `FILM_EVENING`. It is needed even when no sun is an evening one; then it is not seen.

| Field | Meaning |
|---|---|
| `glitter` | share of the sun that the wet road does not mirror |
| `tone` | stops by which plants and land get darker |
| `closed` | share of the closed sky's light that is missing while a sun without `evening` is out |
| `sky.gain` | strength of the whole sky |
| `sky.zenith`, `horizon`, `horizonSun` | colour straight above, at the horizon, at the horizon below the sun |
| `sky.cloud`, `cloudLow`, `cloudSun` | the clouds in the same three places |
| `sky.glow` | light around the sun, three times `[colour, strength]`, from narrow to wide |
| `sun.color`, `gain` | the sun as the camera sees it, and the strength of everything below |
| `sun.edge`, `disc` | radius in degrees where its edge begins and ends; strength of the disc |
| `sun.wide`, `near` | two rings: strength, degrees in which they get e times weaker |
| `fog`, `fogSun` | colour of the fog, and of its glow towards the sun |

These numbers become constants in front of `ends.wgsl` and `ambient.wgsl` (`src/render/stage_code.ts`). A new field that a shader needs goes there.

### Cameras

`cameras.shots` are the cuts of the replay, `cameras.stop` is the last one, in front of which the car comes to rest. Together they go from before the start (`from: -99`) to `9999`, in order and without a gap: `to` of one is `from` of the next.

| Field of a `Shot` | Meaning |
|---|---|
| `name`, `from`, `to` | name for tests; used while the car is between these s |
| `kind` | `stand` on a tripod beside the road · `track` rides beside the car on a line along the road · `ride` drives in front of it or behind it · `drone` · `clamp` fixed to the body · `cockpit` · `chase` |
| `fov`, `fov2` | angle of view in degrees; with `stand`: when the car is far away, and when it is near |
| `near` | `stand`: distance in m at which `fov2` is reached |
| `s`, `d`, `h` | `stand`: its place and its height above the ground. `track`: `d` and `h` |
| `lead`, `lead2` | metres ahead of the car (negative: behind) at the beginning and at the end of the cut |
| `h`, `h2` | `drone`: height at the beginning and at the end |
| `x`, `y`, `z` | `clamp`: place in car space. `ride`: `x` to the side, `z` above the road |
| `aim` | point in car space at which it looks |

`stand` cameras must not be inside a tree: look at each one with `/?stage=ID&s=METRES&cam=trackside`. `cameras.stop.s` is about 16 m behind the place where a normal car stops; for a faster one the game moves it by itself, up to the end of the stage.

`menu` = `{ s, d, steer }`: where the car stands behind the menu and how far its front wheels are turned, −1 … 1. The camera looks at it from the front left, 8 m away; a dark place in the wood looks best.

### Files and the rest

| Field | Meaning |
|---|---|
| `assets.stage`, `.sun`, `.sky` | folders in `public/assets`. Two stages may share one |
| `still` | picture behind the loading bar and on the card of the stage, path in `public/assets`: [how to take it](#the-picture-of-a-stage) |
| `sound` | how open the wood is and where the road was repaired, for the ears. `'track'` = read from `track.pack`: **the right one for every new stage**. `'pack'` = baked into `audio/audio.pack`, which only fits the road of Trollvei |
| `film` | `false` for every new stage, also for a copy of Trollvei. `true` = `run.pack` with the drive of the film is there, for `?film=` and `?shot=` |

## Files of a stage

Formats: [ASSETS.md](ASSETS.md). How Trollvei's were made: [stage.md](stage.md), [road.md](road.md), [light.md](light.md), [sun.md](sun.md). Those scripts in `pipeline/` read the Blender project of the film; for another road their input has to be made first.

| File | Needed | |
|---|---|---|
| `stage/track.pack` | always | centre line, heights, water, dirt, solids. Physics, computer driver, map and pace notes need only this one, so **begin here**: with it `RALLY_STAGE=ID node test/physics.test.ts` runs without a picture. gzip only, without `vertex` or `index` hints: Node reads it |
| `stage/road.pack`, `land.pack` | always | meshes of road and land, in chunks along s |
| `stage/light.pack`, `ground_light.avif` | always | light of the closed sky |
| `stage/scatter.pack`, `litter.pack` | always | places of plants, stones, trees; leaves on the ground. The plants themselves are in `veg/`, the same for all stages |
| `stage/props.pack`, `props_*.avif` | always | posts, signs, tape, boards |
| `stage/tex.json`, `tex/` | always | textures of road and ground |
| `stage/run.pack` | only with `film: true` | |
| `sun/sun.pack`, `volume.avif`, `ground.avif` | always | where each sun reaches the ground |
| `sky/sky.pack`, `evening.pack` | always, both | may be shared: `sky: 'sky'` |

Rules that come from the code:

* The volumes of light lie in 3D textures: at most 2048 cells along the road.
* `scatter.pack` and `solids` must hold the mirrored plants behind both ends too, or the wood stops there.
* The width of the road is only free without an online race: `src/world/wide.ts` counts on 4.6 m of tarmac and on a verge that ends at 3.7 m.
* Boards for start and finish are things in `props.pack` and in `solids`. The fields `start` and `finish` do not move them.
* `h_road` reaches 4 m to both sides, `h_land` 24 m.

---

# A car

The names in the game are not those in the code: `varg-r4` / `VARG` = WILK, `rev` / `REV` = LIS, `elg` / `ELG` = ŁOŚ, `jerv` / `JERV` = RYŚ. Best times are kept under the ids, so these stay. The documents about physics and bodywork use the names of the code.

## Steps

1. Append an entry of type `CarModel` to `CARS` in `src/content/cars.ts`.
2. `npm run typecheck`, then `RALLY_CAR=ID node test/physics.test.ts`.
3. Let the computer drive it: `/?car=ID&auto=1`. It must reach the finish.
4. Listen to it, look at it from outside and from the seat. [Checking](#checking).
5. Take [its picture](#the-picture-of-a-car) for the page *Stage and car*, then `node test/pick.test.ts`.

With the body of the VARG, a new car is only this entry:

```ts
const KITE: CarModel = {
  id: 'kite-rs', texts: { name: 'KITE RS', about: tr('Light in front, and the tail comes when you ask.', 'Lekki przód, a tył wychodzi na zawołanie.') }, still: 'ui/car_kite-rs.jpg',
  physics: { ...VARG, bodyMass: 930, axles: 'rwd', torque: [0, 90, 130, 170, 200, 225, 235, 230, 215, 180], noBoost: 1, top: [13, 19, 25.5, 32, 39],
    ai: { ...VARG.ai, side: 5.6, plan: 135, power: 125, mass: 1060 } },
  hands: VARG_HANDS,
  sound: { ...VARG_R4.sound, order: [0, 2, 3, 1], trim: [1, .95, 1.05, .98], teeth: [37, 34, 31, 29, 27], whistle: 0 },
  lights: VARG_R4.lights,
  livery: { number: 42, paint: { body: '#d8d4c8', stripes: '#1d5fa8', rear: '#1b1b1d', roof: '#d8d4c8' }, flakes: [[.68, .66, .58], [.011, .011, .012], [.012, .114, .391]] },
  rival: VARG_R4.rival, plate: 'PO 123', body: { folder: 'car' },
};
```
`VARG_R4` has to stand above it in the file.

## Fields

| Field | Meaning |
|---|---|
| `id` | `?car=ID`, name in the memory; small letters, digits, `-`; never changes |
| `texts.name` | "WILK": a short word, on the entry form, on its card and on the car (sills, mudflaps, tailgate) |
| `texts.about` | its character in one short sentence, up to about 75 letters, on its card, in both languages. Power, weight and driven axles stand beside it and come from `physics`, so do not write them here |
| `still` | its picture on the card, path in `public/assets`: [how to take it](#the-picture-of-a-car) |
| `physics` | [below](#physics) |
| `hands` | [below](#hands) |
| `sound` | [below](#sound) |
| `lights` | shift lights on the dashboard: `from` = revs above which the first of ten is on, `step` = revs from light to light, `bar` = revs where the bar of the display begins |
| `livery.number` | start number, one or two digits |
| `livery.paint` | `null` = as the pictures of the model are painted, number included. Else `body`, `stripes`, `rear`, `roof` as `#rrggbb`: they replace cream, red, navy, and the field with the number on the roof. The areas are measured on the pictures of the VARG (4096² outside, 2048² below), so for another body it must be `null` until `src/render/paint.ts` knows it |
| `livery.flakes` | flakes of paint after a blow, linear colours: body, rear, stripes. Convert the paint from sRGB |
| `rival` | the second car of an online race: a livery with `paint`. Take another number and other colours than your own |
| `livery.paint.rims` | colour of the wheels, golden without it |
| `plate` | number plate up to the start number, which follows with two digits: `'CG 400'` and number 5 = CG 40005. Two or three letters say where a car is registered in Poland |
| `body.folder` | folder in `public/assets` with the model. `'car'` = the VARG |
| `body.shape` | bends the body of the VARG: [below](#a-body-bent-out-of-the-vargs) |
| `body.without` | parts of the VARG that this car does not have, by their names in `src/damage/types.ts`: `['spoiler', 'pod']` |

### Physics

`{ ...VARG, … }`: write only what differs. The way of the forces: [physics.md](physics.md). Pairs `[a, b]` are front, rear.

**Masses and size**

| Field | Meaning |
|---|---|
| `bodyMass`, `cornerMass` | kg; body on the springs, and one corner (wheel, hub, brake). Whole car = body + 4 corners |
| `Ipitch`, `Iroll`, `Iyaw` | moments of inertia of the whole car, kg m². They grow with the mass: scale them too |
| `cgY`, `cgZ` | centre of mass: in front of the middle, above the ground |
| `wheelbase`, `yFront`, `yRear` | `wheelbase = yFront − yRear`. The VARG has its wheels at 1.23 and −1.23: other values need a [bent body](#a-body-bent-out-of-the-vargs) |
| `trackHalf`, `tyreR`, `tyreW` | half the track, radius and width of a tyre. The model again |
| `halfW`, `nose`, `tail` | box for collisions, and the ends and sides of a bent body |

**Springs**

| Field | Meaning |
|---|---|
| `spring`, `damperBump`, `damperRebound` | N/m, N per m/s |
| `bumpDeep`, `reboundDeep`, `stopReturn`, `tyreReturn` | how much harder the dampers get deep in the travel; share of the push that rubber stops and tyres give back |
| `bar` | anti-roll bars, N per m of difference |
| `bumpStop`, `droopStop`, `bumpRate`, `bumpDamp`, `droopRate` | free travel up and down, stiffness of the rubber behind it |
| `tyreRate`, `tyreDamp`, `rimGap`, `rimRate` | the tyre as a spring, and the rim |
| `loadMax` | most that the ground pushes against one wheel, N |

**Tyres**

| Field | Meaning |
|---|---|
| `tarmac`, `dirt`, `soft` | a `GripSet` for each ground: `mu` friction, `peakX` and `peakY` slip at the peak along and across, `shape` loss beyond it (1 none, 1.5 a third), `roll` rolling resistance as a share of the load. `track.pack` says how much of each is under a wheel |
| `dig` | a sliding wheel pushes a wedge of loose ground ahead: braking force that this adds, as a share of the load, for a wheel that stands still. 0 on tarmac |
| `foot`, `room` | what the driver allows: wheelspin, and how far the tail comes round before the hands steer against it. 1 on tarmac |
| `lever` | how much hands and feet help with a handbrake and a key (`HANDS.pull`), 0 … 1. 1 on tarmac, 0 on gravel and snow |
| `sideMost`, `laneMost`, `laneFull` | side acceleration in g: what the road can give while the tail comes back; the most that following the road may ask for; what counts as all of it |
| `ai.grip`, `most`, `spin`, `lock` | the computer: grip it counts on (g), most side acceleration it asks for (m/s²), wheelspin and locking it allows |
| `on.gravel`, `on.snow` | the same fields for the other two grounds, see [below](#on-gravel-and-snow) |
| `loadRef`, `loadFade` | friction falls with the load: `mu · (1 − loadFade · (load / loadRef − 1))` |
| `relaxX`, `relaxY` | metres that a tyre rolls until its force follows |
| `rearGrip` | grip of the rear tyres against the front ones. Below 1 the tail comes round more easily |
| `wheelInertia`, `brush` | kg m²; grass and mud against a wheel beside the road, N per m/s |

**Engine**

| Field | Meaning |
|---|---|
| `idle`, `limiter` | rpm. The sound has a ceiling of 9500 rpm |
| `startRpm` | revs before the start |
| `engineInertia` | kg m² |
| `torque` | N m at full boost, one value every 1000 rpm **from 0**; the last value counts for all revs above |
| `noBoost` | share of the torque without boost; 1 = no turbo |
| `turbo` | revs where it wakes up, reaches full pressure, turns fully |
| `frictionA`, `frictionB` | friction of the engine, N m and N m per rad/s |

**Drive**

| Field | Meaning |
|---|---|
| `axles` | `'awd'`, `'rwd'`, `'fwd'`. `centre` and `frontShare` only count with `'awd'` |
| `top` | m/s in each gear at `topRpm`: as many values as gears, **up to 6** |
| `topReverse`, `topRpm` | |
| `up`, `down` | times of a gear change, s |
| `auto` | revs of the automatic gearbox: `up`, `land`, `brake`, `power`, `slide`, `roll`, `most`. An engine with another range needs its own, or it hunts between gears |
| `coast` | foot off the throttle: `drag` more engine brake, `front` share of the front axle, `lock` what is left of the centre lock |
| `pull` | handbrake: revs that the driver holds without and with throttle, seconds until the clutch opens and bites |
| `efficiency`, `clutchTorque`, `frontShare` | losses; N m; share of the torque for the front axle |
| `centre`, `front`, `rear` | differentials: `preload` N m, `ramp` share of the axle torque, `viscous` N m per rad/s |

**Brakes, air, steering**

| Field | Meaning |
|---|---|
| `brakeFront`, `brakeRear`, `handbrakeRear` | N m per wheel |
| `drag`, `liftFront`, `liftRear` | 0.5 · density of air · area · coefficient |
| `airY`, `airZ` | where the air pushes |
| `steerMax` | largest angle of the front wheels, rad |
| `steerRatio`, `steerWheelMax` | steering wheel: ratio around the middle, largest angle in degrees. The hands of the model fit 9 and 108 |
| `ackermann` | how much further the inner wheel turns |

**The computer driver**, `ai`: `side`, `push`, `stop` are the accelerations that it dares to use (m/s²), `top` its highest speed; `first` (acceleration below 20 m/s), `plan` and `power` (W/kg), `mass` (kg) and `brake` (m/s²) are what it **believes** about the car. If they promise more than the car can do, it leaves the road. Without boost or with one driven axle: lower them.

#### On gravel and snow

`physics.on` holds what is different on loose ground; every number there takes the place of the same one on tarmac. A car that starts with `...VARG` drives there like the VARG, which fits hardly any other: write `on: loose({ …gravel }, { …snow })`.

| Field of `loose()` | Meaning |
|---|---|
| `grip` | times the grip of the VARG, for all three kinds of ground of such a road |
| `rear` | grip of the rear tyres against the front ones, as `rearGrip` |
| `feel` | 0 … 1: how far the right foot of somebody with keys gives way when the wheels spin. For power that loose ground cannot take: with all four wheels spinning nothing steers |
| `foot`, `room`, `dig` … | see the comments in `cars.ts` |
| `ai` | what the computer driver dares there: `side`, `push`, `stop`, `top` |

`node test/matrix.test.ts ID` (ten seconds for all cars) drives the car over every stage on its ground, with the computer and with five people who only press keys. When it runs wide, take `side` or `top` back; when only the people do, look at `feel` and `rear`.

![The four cars on gravel and snow](pictures/cars-on-grounds.jpg)

### Hands

How a key becomes a turn of the steering wheel, and the steering help. [handling.md](handling.md) has the reasons, the comments in `cars.ts` every field. Start with `VARG_HANDS`. For a car that slides more easily, look at `catchFrom`, `catch`, `calm` and `spinHelp` first.

### Sound

The engine is made of its cylinders while you drive; there is no recording to replace.

| Field | Meaning |
|---|---|
| `order` | which cylinder fires as the 1st, 2nd, …, counted from 0. Its length is the number of cylinders |
| `trim` | how well each cylinder fills, around 1; as many as `order` |
| `shake` | shaking of the block: `[turns per working cycle, strength, phase]` |
| `limiter` | `cut` seconds without spark, `beat` seconds from cut to cut, `hold` how long it goes on, `from` revs from which it can work: a little below `physics.limiter` |
| `teeth`, `reverse`, `final` | whine of the straight-cut gears. `teeth` has as many values as `physics.top` |
| `whistle` | turbo at full speed, Hz; 0 = no turbo, no flutter. Fits `noBoost: 1` |
| `spool` | the turbo that is heard: `from`, `to` = revs between which the exhaust drives it, `full` = revs of full speed, `lag` = seconds it needs |
| `tyreR` | the same as `physics.tyreR` |

`audio.pack` holds five exhaust runners; more cylinders share them.

## The picture of a stage

The WILK (`varg-r4`) from behind, 1600 x 900, 100 to 200 kB. With the dev server running:

```
node tools/stages/look.mjs shots/ID stage=ID at=750 cams=chase w=1600 h=900 "more=car=varg-r4"
ffmpeg -y -i shots/ID/0750_chase.jpg -q:v 4 public/assets/ui/still_ID.jpg
```

Places of the present ones: `nordskog` 750, `vinterhei` 900, `skyggedal` 150, `jura` 600, `trollvei-dry` 388, `trollvei-winter` 560; `salmopol` 470 and `biebrza` 890 show a standing car (`node tools/shot.mjs "/?s=470&ui=0&w=1600&h=900&stage=salmopol&cam=chase&car=varg-r4"`). The number plate can be read on them: when plates or paint change, take them again, like the pictures of the cars.

## The picture of a car

All cars stand at the same place in the same light: Trollvei, 300 m, seen from the front left. With the dev server running:

```
node tools/look.mjs places out=shots/car_ID s=300 views=out:-38:5.6:1.1 w=1200 h=560 browsers=1 "more=&stage=trollvei&car=ID"
cp shots/car_ID/out_*_0300.jpg public/assets/ui/car_ID.jpg
sips -Z 1000 -s formatOptions 82 public/assets/ui/car_ID.jpg         # Mac; any other program will do: 1000 wide, about 150 kB
```
Without a picture the card shows the colours of the livery and the number on the door. When you change the paint, take the picture again.

## Another body

There are two ways: bend the body of the VARG, or bring a new model.

### A body bent out of the VARG's

![WILK, LIS, ŁOŚ and RYŚ](pictures/cars.jpg)

REV, ELG and JERV have no model of their own. While the page loads, one smooth function, `bend(x, y, z)` in `src/content/shape.ts`, moves every point of the outside: whole and damaged body, underside, floor, lamps, collision points, dents, the slits for steam. All of them go through the same function, so they still fit each other. `src/render/bent.ts` applies it to the meshes, `src/render/wing.ts` builds the big wing.

**The room of the driver stays**: between y = -.5 and .5 m nothing moves, so cockpit, seat and hands fit without a change. From there on the sheet is stretched to the front and to the back. Windows and roof keep their form.

Where things go is said by `physics`, always as the difference to the VARG:

| Field of `physics` | Moves |
|---|---|
| `yFront`, `yRear`, `wheelbase` | axles, with their arches and wings (`wheelbase` = `yFront` - `yRear`) |
| `nose`, `tail` | front and rear end with lamps, bumpers, exhaust |
| `trackHalf`, `halfW` | wheels, and the sheet over them. Move both by about the same, or the tyres stand out of the arches |
| `tyreR`, `tyreW` | size of the wheels. The arches keep theirs: more than 1 cm of radius should be looked at with the wheels turned |

What the physics does not know stands in `body.shape`, in metres, 0 = as on the VARG:

| Field | Meaning |
|---|---|
| `nose` | front end of the bonnet higher, lamps included |
| `deck` | sheet behind the rear window higher |
| `scoop` | height of the scoop on the roof, 1 = the VARG's, .35 = almost flat. There is a hole under it, so it cannot be left off |
| `lip` | lower edge of the front bumper: farther to the front, wider |
| `wing` | a wing on struts: `y`, `z` of its front edge, half its width, depth, height of the end plates. Add `'spoiler'` to `without` |

Then:

1. `node test/shape.test.ts ID` (one second): the driver's room is untouched, nothing folds over itself, no inner sheet comes through the paint. If it fails, the change is too steep for the place it names: move the ends less, or spread the transition in `bend()` over a longer way and only for cars like yours.
2. `node test/cars.test.ts ID` (three seconds): what the car does. Axles and widths are physics, so a new body drives differently.
3. Look at it from all sides, with the wheels turned, and after `&dmg=front:12,rear:8`.

The shaders know the VARG by numbers of their own. Every place that moves reads `1.977 + MORE_NOSE`; these constants come from `SHIFTS` in `shape.ts`, all of them 0 for the VARG. A new number about the outside must be written the same way: in TypeScript with `MOVED`, `bent()` or `bentLine()`.

Without `shape` nothing is touched, and the VARG keeps its data to the last bit.

### A new model

A new model needs a new folder with the sets `exterior`, `cabin`, `wheel`, `driver`, `under`, `floor`, `hurt` and `pano`, in the formats of [ASSETS.md](ASSETS.md); [car_outside.md](car_outside.md), [car_inside.md](car_inside.md) and [car_under.md](car_under.md) tell how the VARG's were baked. Put it into `public/assets/cars/ID` and write `body: { folder: 'cars/ID' }`. To try a folder without an entry: `/?carfiles=FOLDER`.

**That alone is not enough.** These numbers were measured on the VARG and still stand in the code. A body with the same wheels, seat and outline needs none of them; for any other, make them fields of `CarModel.body` first, with the present values for the VARG:

| Where | What |
|---|---|
| `src/game/cameras.ts` | eye of the driver, camera on the bonnet, limits of looking around, camera of the menu |
| `src/physics/hands.ts` | `RIM`: place, tilt and size of the steering wheel, grip of the hands (9 : 1, 108°) |
| `src/render/body.ts` | movement of driver, hands and lever |
| `src/render/paint.ts` | fields for the numbers, stickers that keep their colours |
| `src/render/wgsl/` | windows and glass in `car`, `windscreen` and `bits`. Lamps, tail, wheels and shade of the car in `outside`, `outside_light`, `lamp_inside` and `car_floor` follow `SHIFTS` |
| `src/content/shape.ts`, `src/render/bent.ts` | where `bend()` begins and ends, boxes of the scoop and of the raised letters: made for this one mesh |
| `src/render/outside.ts`, `below.ts`, `props.ts`, `src/physics/collide.ts`, `src/audio/space.ts` | outline, wheels, points of collision, places of the sources: the VARG's, moved by `MOVED` and `bent()` |
| `src/damage/` | `INFO_VARG` in `parts.ts` (boxes of bonnet, lamps, bumpers, spoiler …), edges in `model.ts`, `HULL` in `fall.ts`: the same |
| `src/fx/leaks.ts`, `emit.ts`, `*.wgsl` | roof and bonnet for rain and steam, exhaust, wheels that throw water: the same |

---

# Records, race and server

`src/content/features.ts` has two switches. `WORLD` is `true`: the world table of times, which needs one function and a database ([scores.md](scores.md)). Every stage has a table for each car. **After a new stage or car, or a change of the physics, run `node tools/boards.ts`**: the server takes times only for the tables in `src/net/boards.ts`, and `test/boards.test.ts` fails when the list is out of date.

`ONLINE` is `false`. It hides what needs a server of its own: the search for an opponent and the link for a friend, and the step "follow the author" before the first start. Nothing asks `/api/online` or `/api/race` then. The code stays, because the original goes on and will be merged again. New code for these parts belongs behind the same switch. The plan for the race with a friend: [race_plan.md](race_plan.md).

A page `/?race=CODE` still works by its address, for tests. If you switch it on again: stage and car of a friend come from the link, but **search and server know only one stage and one car**: `src/net/rules.ts` counts with a highest speed of 50 m/s for all cars, and the server drives every run again with the first entries unless it is started with `RALLY_STAGE` and `RALLY_CAR`.

# Checking

The development server runs on `PORT`, 5199 without it. Each worktree takes its own, and all tools and tests understand it: `PORT=5201 npm run dev`, `PORT=5201 node tools/shot.mjs …`. Only one browser with WebGPU runs at a time; the others wait for their turn, so take several pictures from one page.

**Your new entry**

```
npm run typecheck
RALLY_STAGE=ID RALLY_CAR=ID node test/physics.test.ts
node test/cars.test.ts ID                                              # what a car does, next to the others: times, grip, slides, computer, keys
node test/shape.test.ts ID                                             # a bent body
node test/matrix.test.ts ID                                            # every stage, computer and keys
node tools/same.mjs take shots/new only=solo "more=stage=ID&car=ID"     # needs the dev server
```
Some expectations in the tests are about Trollvei or the VARG themselves (length, times, places) and fail with another entry. Read what failed: a car that falls through the road or a computer that does not arrive is a fault, another time is not. `same.mjs` drives to places between 10 and 1480 m.

**That the old ones have not changed**

```
for t in test/*.test.ts; do node $t || echo "FAILED $t"; done           # fingerprint 211 is part of it
node tools/same.mjs take shots/before                                   # before your change; once more as shots/noise
node tools/same.mjs take shots/after
node tools/same.mjs compare shots/before shots/after noise=shots/noise
```
Spray and plants come out of the graphics card in no fixed order, so two runs of the same code differ a little; `noise=` says how much. With `more=no=plants,fx,bits,rain,probes` the restless parts are left out.
