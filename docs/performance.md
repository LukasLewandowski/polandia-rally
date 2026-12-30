# Performance: findings and open work

State of 30 December 2026, branch `perf/smoother-frames`, pull request #28 (draft).

> **Do not merge as it is.** Played by hand on a Mac that cannot keep up, this version drops pictures and feels worse than the original speed control. The benchmarks below did not show it.

## Why the resolution goes down so eagerly

A card with time to spare lowers its clock (measured on an M4 Pro). The same picture then takes longer although none is late: 640 × 360 takes 7 to 8 ms flat out, 13 to 14 ms at 60 pictures a second. The original `Pace` looks only at that time, takes it for overload and makes the picture coarser; the card has even more time and lowers its clock further. The old start measurement paused after every picture, so its costs came out too high for the same reason.

## What the branch does

| Part | Where | Result |
|---|---|---|
| Cards that save power go down only when pictures are late, and try finer steps afterwards | `src/app/pace.ts` (`lazy`) | **the suspect**, see below |
| Two pictures under way during the start measurement | `App.calibrate()` | costs closer to those of a drive |
| Simpler plants in pictures below 1920 px | `coarse` in `src/app/scene.ts` | about 7 % of the time of a picture (Salmopol 1.3 of 17.8 ms, Trollvei 1.1 of 15.9 ms) |
| No blurred levels of the finished world picture | `src/render/renderer.ts` | nobody read them; gain not measured alone |

## What probably goes wrong (not proven)

The original keeps 12 % of the time free and goes down **before** a picture is late. The new rule waits for late pictures, so on a machine at its limit every correction has already cost some, and every try for a finer step can cost more. The benchmarks ran on an M4 Pro on mains, 25 s a drive. The final version was never measured on battery in Low Power Mode, nor on a hot or busy machine.

## Next steps

1. Split the branch: plants and unused levels do not touch the speed control and can go in alone, after a drive by hand.
2. Take the original speed control back and change only its start measurement. Compare by hand.
3. If the `lazy` rule comes back: go down before pictures are late (time of the card close to that of a refresh, not only late pictures), and try finer steps only where a miss does no harm (menu, straight road).
4. Measure where it hurts: battery, Low Power Mode, a second program on the card, several minutes. Count late pictures, not only the mean.

## Ideas that were measured

At 1920 × 1080, preset high, whole picture 26 to 27 ms (Low Power Mode, other programs on the card, so only the comparisons count):

| Idea | Saves |
|---|---|
| Trees only to 200 m / 140 m | 0 to .8 ms / .7 to 1.2 ms: not worth the thinner wood |
| Simpler damage | up to 1.7 ms, only with a badly damaged car; a whole one costs nothing, the metal is bent only after a new blow |
| Online race taken out | nothing per picture, from reading the code: it all hangs on `WIDE` and `ONLINE` |
| No mirrored picture | 1.6 to 1.9 ms, but the ditch water loses its reflection, on dry stages too: on Salmopol there is water within 40 m nearly everywhere |
| Simpler plants in the mirror (`lodMirror` 8) | up to 1 ms at 1080p, nothing in small pictures |

Largest parts: main view 9 to 12 ms, cabin layer about 7.5, ground about 6.7, plants 4 to 7. They overlap on Apple, so they do not add up.

## How to measure

* `tools/bench.mjs` with `hz=120 w=1512 h=860 dpr=2`: old and new in turns, nothing else on the card. Other test runs changed the same code from 14 to 18 ms.
* Small differences only in pairs: one page, eight pictures with the setting, eight without, thirty times, median of the differences.
* A Chrome without a window has no refresh rate. Without `hz=` the speed control aims at hundreds of pictures a second and picks a tiny size.
