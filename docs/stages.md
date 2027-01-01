# Six more stages

Stańczyki (`nordskog`), Jakuszyce (`vinterhei`), Sto Zakrętów (`skyggedal`), Salmopol (`salmopol`), Biebrza (`biebrza`) and Jura (`jura`) are Trollvei 84 (`trollvei`), taken apart and put together along other roads. Nothing was modelled or baked for them: nearly everything in `public/assets/stage` is keyed to (s, d), metres along and beside the centre line, so a new centre line and the old data give a new stage.

| | | road | computer |
| --- | --- | --- | --- |
| `?stage=nordskog` | gravel; forest, five crests, a low sun behind the last one | bends of 112 to 280 m | 55 s |
| `?stage=vinterhei` | snow; open moor, hardly a tree beside the road, a sun in the middle | bends of 150 to 320 m that flow into each other | 62 s |
| `?stage=skyggedal` | tarmac; narrow valley at dusk, 110 m down, rain, fog that gets thicker | four hairpins of 17 m, a dozen bends of 30 to 90 m | 86 s |
| `?stage=salmopol` | dry tarmac; a mountain pass, 110 m up, out of the spruces into the sun | six hairpins of 17 m, a dozen bends of 38 to 70 m | 86 s |
| `?stage=biebrza` | mud; a flat forest road through a marsh, drizzle, low fog | bends of 38 to 130 m, hardly a straight | 80 s |
| `?stage=jura` | dry gravel; hills in the sun, pines and fields, five crests on the straights, dust | bends of 60 to 220 m | 58 s |

Trollvei 84 takes the same driver 57 s. Two more stages are Trollvei 84 itself in another weather, `?stage=trollvei-dry` (dry tarmac, no rain) and `?stage=trollvei-winter` (snow). They have no files of their own and nothing on this page is about them, see [content.md](content.md#steps). In the rest of the docs and in the code the stages go by their ids. The grounds: [grounds.md](grounds.md). The pictures: [Stańczyki](pictures/gravel_mud.jpg), [Jakuszyce](pictures/snow_far.jpg), [Sto Zakrętów](pictures/skyggedal_hairpin.jpg).

## Making them

```sh
npm run stages              # all six, about 35 s; names make only these
node test/stages.test.ts    # can they be driven? Trollvei goes through the same measures
```

The result is `public/assets/stages/<id>/`, 43 to 51 MB each. Git ignores it: `npm run dev` and `npm run build` make what is missing or older than its definition, the generator or the data of Trollvei (`.made` holds the fingerprint of all of them). The same input gives the same bytes. Pictures (`tex/`, `props_*.avif`, `litter.pack`) are shared with Trollvei; `src/content/files.ts` knows which.

## A definition

`tools/stages/<id>.ts`, about twenty lines; `types.ts` explains every field. Besides the road (bends, hills, crests, bank) it has

* `blocks`: which metres of Trollvei the scenery comes from. One map for plants, light, surface and props, or a shadow would lie where no tree stands. `flip` exchanges left and right, `back` turns the direction round: four looks of every place. Blocks pass into each other over 12 m. Their beginnings are moved to multiples of 6 m, so that every grid is copied cell by cell and nothing gets blurred.
* `plants`, `size`, `cover`: how much of every class is left, where low plants go on over open land.
* `land`: hills and valley sides, added to the relief of Trollvei. Where no wood closes the view they also hide the end of the land, 150 m beside the road.
* `open`, `bounce`: how much sky there is where the trees are gone, how much light the ground throws back.

A new stage needs such a file, its name in `ALL` of `tools/stages/run.ts` and an entry in `src/content/stages.ts`. The generator prints the finish for `planes`; weather, cameras and the place of the menu stand only in the entry, the sun in both (the test compares them).

## What happens to the data

| | |
| --- | --- |
| `road.ts` | Centre line, bank, the nearest place of the road for every place of the world. **Strips fold on the inside of bends:** every metre of the road owns the ground up to the line where another piece is nearer; what lies beyond goes. Away from the road all pieces share one sheet, so the slope between two legs of a hairpin looks the same from both. |
| `ground.ts` | `track.pack` for the wheels, `road.pack` and `land.pack` for the picture, all lifted by the same rule |
| `plants.ts` | Plants stand on the new ground. The outside of a bend is longer than its inside: there some are doubled, here some go. Trunks and stones that stop a car move with their plant. |
| `light.ts` | The six sides of the light volume lie along the axes of the world. For the new direction of the road the old light is asked what it gives to a plate that looks there. The map of the open sky lies in the world and is made anew. |
| `sun.ts` | Shadows of the low sun: the silhouette of every tree is drawn along the light through all layers of height, softer with every metre |
| `props.ts` | Posts and poles keep their rhythm. Arrow boards, warnings and tape go to the bends that need them. Fences, culverts and timber come with their block; every point of a wire moves with both of its posts. The arrow boards bear the name of the rally (`tools/names.ts`). |

Behind both ends the world is its own mirror image (`src/world/ends.ts`), so the first and the last 30 m have to be straight and level. The generator refuses a road that is not.

`source/pictures.pack` holds what Node cannot read out of the AVIF files: the light on the ground and the silhouettes of the trees. `source/pictures.ts` made it.

## Looking at them

`node tools/stages/look.mjs shots/a stage=skyggedal at=60,275,945 cams=cockpit,chase,trackside,above` takes all pictures out of one page.

`npm run build` reads every number as text and stops at things that look like an address. In the map of the nearest place that can happen by chance; `survey` in `road.ts` says what helps.
