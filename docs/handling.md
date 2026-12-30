# Handling

What the car should be: somebody who has never played reaches the finish on the first or second try, and somebody who knows rally games can throw the car into a slide on purpose, hold it there with the throttle and catch it. Keys first, a gamepad second. How the steering works is in [physics.md](physics.md); this page is about how it was tuned and what to watch when somebody changes it.

## People made of code

Nobody can judge a car by numbers alone, but a hundred beginners cannot be asked after every change. So `test/feel.people.ts` has people that see the road as far as a person sees it, react 180 to 360 ms late, press keys only on or off, judge bends wrong, brake too late, forget to lift, panic, steer against a slide too late or not at all, and press R when they are stuck. Three kinds: never played, plays sometimes, good. They drive the real game (`Game.update`), rules and rescue included.

| command | what it tells |
|---|---|
| `node test/feel.ts [n=100] [help=0,.5,1] [fps=30] [jitter=.5] [gearbox=manual]` | who arrives, time, resets, hits, metres beside the road, spins, the longest stand; `map=1`: where |
| `node test/feel.slides.ts [help=.5]` | five ways into a slide on an endless plane: angle, how long, does it swing over to the other side afterwards |
| `node test/feel.slides.ts bends=1` | a robot with keys that wants to go through six bends of the stage sideways |
| `node test/feel.bend.ts [car=varg-r4,rev,elg,jerv] [v=70,100]` | too fast into a bend: how many metres until the car goes 30° and 60° another way, with the foot off, brake, handbrake or gas; says whether the goals below are met |
| `node test/feel.steps.ts` | what a short tap and a held key do, at six speeds |
| `node test/feel.input.ts` | keyboard and gamepad, from the event to the front wheels |

All of them take `set=h.catch:.5,p.tarmac.mu:.9` to try other numbers of `HANDS` and `CAR` (`src/physics/params.ts`) without changing a file. Differences below 4 s between two tables of 100 people are chance: take more people, or other ones (`seed=1001`).

## Before and after

Three rounds. The first one made slides possible, the second one gave more grip on tarmac and made brake and handbrake help, the third one gave more grip on gravel and snow.

### Third round: grip on gravel and snow

A player said again: too easy to fly off the road. On Trollvei 84 that was no longer so, but the second round had left gravel and snow as they were. Measured on the road of each stage itself (`RALLY_STAGE=nordskog node test/feel.ts road=own n=24`), VARG, help .5, 24 people per line:

| stage | people | middle time | resets | beside the road |
|---|---|---|---|---|
| Stańczyki, gravel | never played | 76 → 64 s | .3 → .1 | 169 → 44 m |
| | sometimes | 79 → 57 s | 1.0 → .1 | 243 → 55 m |
| | good | 85 → 64 s | 1.4 → .9 | 233 → 90 m |
| Jakuszyce, snow | never played | 119 → 94 s | .5 → .3 | 722 → 506 m |
| | sometimes | 120 → 93 s | .9 → .8 | 836 → 487 m |
| | good | 123 → 94 s | 1.3 → 1.3 | 728 → 411 m |

What changed is the friction of the tyres, in `on.gravel` and `on.snow` of `src/content/cars.ts`. The numbers of the VARG; the other cars get theirs from them by their `grip`:

| | gravel | snow |
|---|---|---|
| `tarmac.mu`, the hard part of the road | .74 → .89 | .46 → .55 |
| `dirt.mu`, what lies loose on it | .68 → .82 | .50 → .60 |
| `soft.mu`, the land beside it | .56 → .64 | .50 → .58 |
| `sideMost`, `laneMost`, `laneFull`: what the hands believe the road can carry, g | .68, .40, .62 → .82, .48, .74 | .45, .33, .50 → .54, .40, .60 |
| `ai.side`, `ai.stop`: what the computer dares in bends and on the brake, m/s² | 5.0, 4.8 → 5.8, 5.6 | 3.35, 3.0 → 4.0, 3.6 |
| 100 to 0 km/h with the brake key | 53.7 → 45.3 m | 79.5 → 67.2 m |
| steady circle | .55 → .66 g | .37 → .46 g |

The other numbers of `ai` went along. Weight, engine, springs, brakes and the handbrake are as they were: the car stops earlier only because the tyres hold more, and the help for the handbrake (`lever`) is still 0 on loose ground. Best times and ghosts from before were driven with less grip and are easier to beat now.

Snow stops there because it has to stay below half the grip of tarmac (`grounds.test.ts`). These people judge a bend as if it were tarmac, so they are too fast on snow; somebody who learns the ground does better than the table.

Tarmac was not touched. On Sto Zakrętów beginners still spend 235 m beside the road and need 2 resets, the others 92 and 32 m: that is the road with its hairpins.

### Second round: grip on tarmac, brake and handbrake

A player said: too little grip on tarmac, very easy to fly off the road in a bend, and neither the brake nor the handbrake helps much to stay on it. `feel.bend.ts` agreed: with brake and key the VARG needed more road for the first 30° than with the foot off, and with the handbrake 60 to 80 % more for 60°.

Goals, for every car, on tarmac, with keys and help .5, from 70 and from 100 km/h (`cars.test.ts` holds them):

* brake and key: 30° in at most 90 % and 60° in at most 80 % of the metres with the foot off, without a spin
* handbrake for half a second, then gas: 60° in fewer metres than with the foot off, and the tail does not swing over. Whoever goes on holding it turns the car round

Metres of the VARG until its way has turned by 30° / 60°:

| | 70 km/h before | after | 100 km/h before | after |
|---|---|---|---|---|
| foot off | 22 / 32 | 19 / 27 | 44 / 66 | 37 / 55 |
| brake held | 24 / 26 | 16 / 20 | 47 / 53 | 32 / 40 |
| handbrake .5 s, then gas | 26 / 56 | 17 / 25 | 60 / 106 | 35 / 53 |

All cars, in % of the metres with the foot off (brake: 30° / 60°, handbrake: 60°):

| | `tarmac.mu` | brake, 70 km/h | brake, 100 km/h | handbrake, 70 km/h | handbrake, 100 km/h |
|---|---|---|---|---|---|
| goal | | 90 / 80 | 90 / 80 | below 100 | below 100 |
| VARG | .95 → 1.2 | 107 / 83 → 84 / 74 | 107 / 80 → 86 / 73 | 179 → 94 | 160 → 96 |
| REV | .98 → 1.24 | 89 / 76 → 81 / 67 | 116 / 81 → 85 / 68 | 150 → 87 | 144 → 90 |
| ELG | .93 → 1.175 | 97 / 79 → 82 / 71 | 108 / 82 → 88 / 76 | 122 → 90 | 120 → 96 |
| JERV | 1.11 → 1.4 | 89 / 80 → 83 / 71 | 105 / 80 → 85 / 71 | 216 → 90 | 252 → 87 |

People, 100 per line, VARG on Trollvei:

| help | people | middle time | in 110 s | resets | beside the road |
|---|---|---|---|---|---|
| 0 | never played | 121 → 110 s | 25 → 46 % | 1.3 → 1.1 | 448 → 352 m |
| 0 | sometimes | 98 → 83 s | 84 → 99 % | 1.0 → .6 | 363 → 227 m |
| 0 | good | 92 → 74 s | 92 → 100 % | 1.2 → .8 | 288 → 149 m |
| .5 (as set) | never played | 85 → 67 s | 89 → 99 % | .7 → .1 | 200 → 49 m |
| .5 | sometimes | 74 → 57 s | 100 → 100 % | .4 → 0 | 180 → 6 m |
| .5 | good | 69 → 54 s | 100 → 100 % | .5 → .1 | 149 → 32 m |
| 1 | never played | 80 → 67 s | 96 → 100 % | .4 → .1 | 152 → 38 m |
| 1 | sometimes | 69 → 57 s | 100 → 100 % | .4 → 0 | 136 → 5 m |
| 1 | good | 62 → 54 s | 100 → 100 % | .3 → 0 | 112 → 30 m |

Why 1.2: people who never played spend 119 m beside the road at .95, 89 at 1.05, 71 at 1.1, 63 at 1.15, 56 at 1.2, 47 at 1.25 and 52 at 1.3 (help .5, other people than above). From 1.2 on hardly anything is won. The numbers of hands and feet do as much as the grip: 1.2 without them gives 125 m.

Slides on purpose are still there. Largest angle at 60 / 80 / 100 km/h, help .5, VARG:

| | before | after |
|---|---|---|
| key and full throttle | 26 / 24 / 21° | 30 / 27 / 25° |
| foot off the throttle and key | 13 / 19 / 20° | 13 / 22 / 24° |
| stab of the brake and key | 18 / 17 / 16° | 19 / 16 / 16° |
| flick to the other side first | 15 / 18 / 21° | 14 / 18 / 22° |
| handbrake for .4 s and key | 29 / 33 / 37° | 25 / 31 / 30° |

The robot that goes through 30 bends sideways enters them at a speed set for the old grip (`press=.72`). At the same share of the new one (`press=.9`):

| | through on the road | spins | angle on average |
|---|---|---|---|
| VARG | 26 → 21 | 0 → 3 | 25 → 29° |
| REV | 18 → 15 | 0 → 2 | 20 → 24° |
| ELG | 24 → 23 | 1 → 3 | 30 → 28° |
| JERV | 18 → 15 | 3 → 7 | 27 → 33° |

So a slide through a bend is a little harder to place than it was. At the old speed only 13 of 30 work with the VARG: it turns tighter than the robot expects and leaves the road on the inside.

### First round: slides

The same 100 people per line. "Before" is the first car: safe, but it ran as if on rails. These numbers are from before the second round.

| help | people | middle time | in 110 s | resets | beside the road |
|---|---|---|---|---|---|
| 0 | never played | 125 → 128 s | 17 → 21 % | 1.7 → 1.5 | 556 → 453 m |
| 0 | sometimes | 101 → 98 s | 68 → 84 % | 1.4 → 1.0 | 407 → 360 m |
| 0 | good | 79 → 92 s | 100 → 94 % | 1.2 → 1.1 | 194 → 290 m |
| .5 (as set) | never played | 102 → 87 s | 67 → 85 % | 1.2 → .8 | 340 → 208 m |
| .5 | sometimes | 83 → 74 s | 95 → 100 % | .8 → .4 | 264 → 180 m |
| .5 | good | 61 → 69 s | 100 → 100 % | .2 → .5 | 102 → 150 m |
| 1 | never played | 96 → 80 s | 78 → 97 % | 1.1 → .4 | 291 → 150 m |
| 1 | sometimes | 77 → 69 s | 98 → 100 % | .7 → .5 | 206 → 136 m |
| 1 | good | 56 → 61 s | 100 → 100 % | .1 → .2 | 56 → 111 m |

Beginners got faster: they run wide less often and spend less time beside the road. Good ones lost time: the simulated ones do not use slides to get round a bend, they only have to deal with them. At 30, 60 and 144 pictures per second, with uneven ones and with the manual gearbox the times are the same within chance.

Slides on purpose at 80 km/h with help .5, largest angle:

| | before | after |
|---|---|---|
| key and full throttle | 6° | 24° |
| foot off the throttle and key | 5° | 19° |
| stab of the brake and key | 5° | 17° |
| flick to the other side first | 7° | 18° |
| handbrake for .4 s and key | 22° | 33° |
| bends of the stage, sideways and on the road | 22 of 30, 13° on average | 26 of 30, 25° |

After letting go the tail was back in .7 to .9 s, today in .5 to .8 s, and it does not swing over to the other side.

## What made the difference

1. **A key asks for side force, not for a turning speed.** The first car held the turning speed that the road could carry, which is exactly what keeps a tail from coming out. Now the front wheels point where the front axle goes, the key adds the slip.
2. **The help catches late and gently.** It steers against the slide only from an angle on (`catchFrom`, more with a key into the slide: `dare`) and does the rest by calming the car once no key is pressed (`calmHelp`). Strong catching looked safe and was worse for everybody: it threw the car over to the other side.
3. **The front axle holds against the rear one while the tail comes back** (`hold`, `back`, `meet`), so it does not whip.
4. **A stab of the brake lets the tail come round, a brake that stays down does not** (`stab`, `sure`). Beginners keep brake and key down together: that used to turn the car by up to 60°.
5. **The wheel in the picture is slower than the front wheels** (`src/physics/hands.ts`): the car answers in the first picture after the key, hands and arms follow as fast as hands can.
6. **A nose that comes round too fast makes the way longer.** That was why brake and handbrake did not help: the nose turned faster than the way of the car could follow, the tail went out, the hands steered against it, and for half a second the car went straight on. So with brake and key the rear tyres get back the side force that braking takes from them (`cling`), and the hands never turn the car faster than the road can carry (`steady`). Both together: with neither, 30° takes 110 % of the metres with the foot off, with one of them 91 or 100 %, with both 86 % (VARG, 100 km/h). More bite for the front tyres while braking was tried and was not needed.
7. **The handbrake brakes in front too, and the gas waits** (`pull`). While it is up the left foot brakes the front wheels, which keep their side force, and the tail comes out. Afterwards the tail is held as in 6, and the right foot stays off for up to two seconds, as long as the key is down: full throttle at once pushed the car wide. A key against the slide, or none, ends that. It is physics bent for fun; without help (0) none of 6 and 7 is there.
8. **Only on tarmac does the handbrake get that help** (`lever`: 1, on gravel and snow 0). There the tail comes round more slowly, and with the help it hardly came out: 20° instead of 27° on gravel with half of it. The help of the brake works on all grounds.

## Turning the numbers

| the car … | try |
|---|---|
| does not want to slide | `slip` up to 1.35; after a stab of the brake `lockTurn` up (1.5: 23° instead of 16°) |
| comes round too far with the handbrake | `catchFrom` and `dare` down |
| snaps back, or floats after the slide | `back`, seconds until the tail is in line: 1.2 turns it back at 18°/s, .8 at 25, .5 at 36 |
| turns round when the brake is held in a bend | `sure` up, `stab` down |
| goes straight on with brake and key | `cling` and `steady` up |
| does not come round with the handbrake | `pull.touch` and `pull.bite` up |
| runs wide after the handbrake | `pull.wait` up, `pull.after` longer; `pull.cling` and `pull.steady` when the tail stays out |
| feels like on rails after the handbrake | `lever` of the car, or of the ground, down |
| flies off the road everywhere | `tarmac.mu` of the car. The computer does not notice by itself: `ai.side`, `stop`, `brake`, `grip`, `most` go along |
| weaves while no key is pressed | `calmHelp` up |
| jumps at short taps | `press`, `pressFast` up |

Watch `road`: with full help it must stay below 1, or the car goes on turning by itself after the key.

## What the player sees

* **Cockpit:** the head has weight. Braking throws it 3 cm forward and lets it nod, a bend leans it 1 to 3 cm to the outside, both well damped, on top of the roll and dive of the body. In a slide it looks up to 13° to where the car really goes, to the right only: to the left it looks already, and the helmet of the driver would hide the road.
* **From behind:** the camera looks along the way of the car, not along its nose: in a slide one sees the side of the car. It comes closer under braking and falls back when the car pulls away.
* **A hit** throws every camera that rides on the car or behind it: once forward and down, one or two damped swings, quiet after .4 s. It counts from 1.2 m/s of lost speed on and grows ever more slowly: up to 6 cm and 4° in the car, half a metre behind it; the cameras beside the road stay still. The car in the picture follows its dent: it goes on into the tree by the depth of the dent, stays while it touches and comes back in a third of a second. Both come from the damage (`Damage.jerks`, `Damage.lean()`); the physics knows nothing of them.
* **Shake and the movements of the head** follow the setting "camera shake"; the direction and the distance of the camera behind the car do not.

## Keyboard and gamepad

* Both sides pressed: the last key counts, so a flick does not wait for the first finger. A tap shorter than a picture counts for one.
* Cmd and Alt lie beside the space bar (handbrake). The keys for driving stay with the game while one of them is down: Cmd with an arrow would leave the page. Cmd + W cannot be kept from the browser. macOS does not tell when a key is let go under Cmd, so letting go of Cmd lets go of everything.
* The window loses the focus: nothing is held any more; a key that still repeats is held again when it comes back.
* Stick: 6 % dead zone and a soft start, triggers 3 %. Whoever does more wins, keys or pad.
