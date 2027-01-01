# The grounds: tarmac wet and dry, gravel, mud, snow

One word per stage, `ground` in `src/content/stages.ts`, says what the road is made of. Look, grip, sound and what falls from the sky follow from it. `?ground=gravel` (or `RALLY_GROUND=gravel` in Node) puts it on any stage, with best times of its own. The ground is fixed for a page, like stage and car.

| `ground` | Stage | Road | From the sky |
|---|---|---|---|
| `tarmac` | Trollvei, Sto Zakrętów | wet, with cracks and repairs, as it was measured | rain |
| `dry` | Salmopol, `trollvei-dry` | the same road without its water: pale, dull, a little more grip | nothing |
| `gravel` | Stańczyki; dry, with dust: Jura | packed earth, two worn tracks, loose stones on the ridge and in the berms, water only in the hollows | rain; dust where it is dry |
| `mud` | Biebrza | gravel that has gone soft: deep wide tracks with water in them, hardly a stone | rain; brown water and lumps from the wheels |
| `snow` | Jakuszyce, `trollvei-winter` | packed snow, tracks polished until ice shines through, banks of the plough, snow on land, stones, branches | snow |

![Gravel in the wet: mud and stones](pictures/gravel_mud.jpg)
![Gravel in the dry: dust](pictures/gravel_dust.jpg)
![Snow, behind the car](pictures/snow_behind.jpg)
![Snow, from far away](pictures/snow_far.jpg)

## How it works

**Gravel and snow do not touch tarmac.** Its shaders are the same letter for letter, its random numbers and its sound too, and its grip numbers stand apart from theirs. Tests hold all of that. A change that is meant for gravel or snow and moves tarmac is a mistake. The other way round as well: when tarmac got more grip later (`tarmac.mu` 1.2 instead of .95, see [handling.md](handling.md)), the grip of the loose grounds stayed. They got more of their own afterwards ([handling.md](handling.md#third-round-grip-on-gravel-and-snow)): snow has a little less than half the grip of tarmac.

**Dry tarmac is tarmac.** Shape, cracks, repairs and sand are the measured ones; `paved()` in `src/world/grounds.ts` is true for both. What differs: `lay()` takes the water away, `DRY` in `ground_code.ts` puts the level of the water below the stones and makes the road dull, `DRY` in `src/physics/params.ts` gives road and sand 8 % more grip (and driver and computer the same trust in it), no wheel throws water, and `FACTOR.dry` leaves out the hiss of the wet film. There is no squeal of the tyres: the recordings are all from a wet road, a slide only tears louder.

**Mud is gravel.** `earthen()` is true for both, and mud takes everything of gravel that is not named here: `MUD` in `src/world/grounds.ts` (deeper, wider tracks), `MUD` in `ground_code.ts` (dark, glossy, few stones), `on.mud` of the VARG (the other cars get theirs from their gravel), `LOOSE.mud` in `emit.ts` (no dust, many lumps), `GRAINS.mud` and `FACTOR.mud` in `loose.ts` (soft lumps instead of stones). It is wet even when no rain falls. **A wheel feels 14 mm of water at most** (`MUD_WATER`), however deep it stands in the picture: with the 75 mm that are really in the tracks every car swam straight on in the first bend. VARG on Trollvei: 65.7 s, 100 to 0 km/h in 56.3 m, between gravel and snow in both.

**Shape.** `lift()` in `src/world/grounds.ts` lays a relief on the stage: worn tracks, ridge, berms, or packed snow and banks. It gives two heights: `seen` for the eye and `firm` for the wheels, which sink into loose things. `src/render/shape.ts` moves the meshes once while loading; `Track.height` adds `firm`. The function uses only + − × ÷ and whole numbers, so every browser gets the same physics.

**Look.** `src/render/ground_code.ts` makes the shaders of gravel and snow out of those of tarmac: `swap()` replaces a piece of text by another one and throws if that text is no longer there. So whoever changes a shader hears at once that a ground needs the same change. The new parts are in `src/render/wgsl/road_gravel.wgsl`, `road_snow.wgsl`, `land_snow.wgsl` and `snow.wgsl`. What does not move is worked out while loading and not in every picture: snow on leaves, bare trees, light that snow throws back (`src/render/snow.ts`), about 150 ms. `wintry()` in `src/render/post/looks.ts` and the exposures in `src/app/frame.ts` give snow its light.

**Driving.** `on.gravel` and `on.snow` of a car (`src/content/cars.ts`) are what changes in its numbers. `carOn()` in `src/physics/params.ts` and `paceOn()` in `ai.ts` put them in place. Loose ground has its best grip at far more slip than tarmac, and past it hardly any is lost: the car lets go early and gently, and a slide can be held.

**Particles.** `LOOSE` in `src/fx/emit.ts` says what the wheels throw. Water flies only where it stands: nowhere on snow, only from the hollows on gravel. Flakes and thrown snow are drawn short and with soft ends (`SOFT` in `ground_code.ts`): with the whole way of a picture, as rain has it, they look like scratches.

**Sound.** `src/audio/loose.ts`, see [audio.md](audio.md#gravel-and-snow).

## Which numbers to turn

| I want | Number |
|---|---|
| deeper tracks, higher ridge, higher berms | `GRAVEL` in `src/world/grounds.ts`, metres |
| more snow, higher banks | `SNOW` in the same place |
| wheels that sink in more or less | `firm`, `bankFirm`: share of the loose things that carries |
| more or less grip | `on.gravel.tarmac.mu`, `on.snow.tarmac.mu`: the road. `dirt` is what lies loose on it, `soft` the land |
| the car lets go later, slides less | smaller `peakY`; larger `shape` = it loses more past the peak |
| more bite under braking with standing wheels | `dig` |
| a tail that comes round more easily | `rearGrip` below 1 |
| longer slides before the hands steer against them | `room`; `foot` for wheelspin |
| a handbrake that turns the car in as on tarmac | `lever`, 0 … 1. It is 0 here: with it the tail hardly comes out |
| a faster or braver computer | `on.….ai`: `side`, `stop`, `top`, `grip`. Check with `test/grounds.test.ts` that it still arrives without a hit |
| more dust or powder; how long it hangs | `LOOSE.….dust`; `PUFF_LIFE` in `src/render/spray.ts` |
| more stones and mud | `LOOSE.….bits`, `drops` |
| when gravel is dusty | `?rain=0`, or `weather.rain` of the stage |
| larger flakes | the first line of `rain:` in `fxCode()`; how much falls is `weather.rain` of the stage |
| louder or quieter ground | `GRAINS` in `src/audio/loose.ts`; `FACTOR` = what is left of the voices of tarmac |

After a change of `lift()` or of a grip number, best times and ghosts of that ground no longer fit.

## Measured

VARG R4 on Trollvei, `node test/grounds.test.ts`:

| | tarmac | gravel | snow |
|---|---|---|---|
| computer, whole stage | 53.8 s | 60.2 s | 69.9 s |
| 100 to 0 km/h with the brake key | 35.1 m | 45.3 m | 67.2 m |
| steady circle | 0.97 g | 0.66 g | 0.46 g |
| how fast a slide grows | 57 °/s | 43 °/s | 32 °/s |
| back in line after a slide | 0.65 s | 0.81 s | 0.99 s |

What a picture costs the graphics card, Trollvei from s = 10 to 300, 1920 × 1080, quality high, Apple M4 Pro, 20 pictures a second, `node tools/bench.mjs hz=20 scale=1 s=10 to=300 seconds=11 cam=cockpit "more=&ground=gravel"`:

| | tarmac | gravel | snow |
|---|---|---|---|
| from the seat (mean of 4, 4 and 3 drives) | 18.5 ms | 19.0 ms, + 2 % | 18.5 ms, + 0 % |
| from behind (mean of 2 drives each) | 18.6 ms | 18.5 ms | 18.6 ms |

How steady that is: drives on the same ground were 0.5 ms (3 %) apart from the seat and 0.8 ms (4 %) on gravel from behind, so differences below 3 % say nothing. Measure in turns and only while no other program uses the graphics card: with a second browser beside it the same drive took up to 78 ms. With `hz=0` pictures overlap on the card and the times jump between 17 and 29 ms.

## Tests

- `node test/grounds.test.ts`: the computer finishes on every ground; braking, bend and slide lie in the order tarmac, gravel, snow; the shader texts of tarmac are untouched. `node test/grounds.test.ts look` runs only the part about shaders.
- `node test/grounds.audio.test.ts`: the sound, see [audio.md](audio.md#tests). `wav=FOLDER` writes files to listen to.
- `node test/stages.test.ts`: every stage on its own ground.
- Pictures: `node tools/look.mjs places out=shots/x s=400,1100 "views=cockpit,chase,out:200:9:2" drive=1 frames=100 "more=&stage=nordskog&rain=0"`.
- Firefox compiles shaders with another program (naga) than Chrome and refuses some that Chrome takes; the road of gravel and mud was missing there because of one `let` that had to be `const`. After a change of a shader open the stage in Firefox too. `naga-cli` gives the same answer without a browser: `naga ground.wgsl out.metal --override REF=0`, with the text that the game hands to `createShaderModule`. Without `--override` it says nothing.
