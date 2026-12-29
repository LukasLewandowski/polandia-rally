import type { StageDef } from './types.ts';
import { smooth } from './source.ts';
/** soft hills along the edge of the moor: 0 … 1 */
const ridge = (s: number, d: number) => .5 + .27 * Math.sin(s / 71 + (d > 0 ? 1.3 : 4)) + .23 * Math.sin(s / 29 + (d > 0 ? .4 : 2.2));
/** share of the trees: none beside the road, a few in groups farther out, more below the hills that close the view */
const few = (near: number, far: number) => (s: number, d: number) => { const a = Math.abs(d); return smooth(9, 24, a) * (near * Math.max(0, Math.sin(s / 47 + (d > 0 ? 0 : 2)) - .35) * 2 + far * smooth(60, 110, a)); };
/** A winter road over a high moor: bends that flow into each other, hardly a straight, and nothing that hides the next one. */
export const vinterhei: StageDef = {
  id: 'vinterhei', name: 'Vinterhei', seed: 23,
  bends: [[70, 0], [190, 260], [170, -190], [60, 0], [150, -320], [160, 150], [150, -230], [80, 0], [140, 170], [170, -260], [144, 180], [120, 0]], ease: 34,
  hills: [[0, 24], [80, 24], [330, 31], [520, 25], [760, 35], [980, 27], [1180, 36], [1380, 29], [1604, 29]], soft: 90,
  crests: [[472, .6, 26], [905, .95, 26]], jump: 905, bank: [4, .06],
  blocks: [{ length: 108, from: 1290 }, { length: 126, from: 630, back: true }, { length: 108, from: 1180, flip: true }, { length: 120, from: 546, back: true, flip: true }, { length: 132, from: 1390, back: true }, { length: 102, from: 500 }, { length: 120, from: 1262, flip: true }, { length: 126, from: 660, back: true, flip: true }, { length: 114, from: 1200 }, { length: 108, from: 604, back: true }, { length: 120, from: 1330, back: true, flip: true }, { length: 114, from: 520, flip: true }, { length: 102, from: 1300, flip: true }, { length: 104, from: 1284, back: true }],
  relief: 1.3, land: (s, d) => { const a = Math.abs(d); return smooth(45, 150, a) * (6 + 13 * ridge(s, d)) + smooth(10, 45, a) * 1.6 * Math.sin(s / 38 + (d > 0 ? 0 : 1.7)); },
  plants: { spruce_edge: few(.05, .3), spruce_deep: few(0, .12), pine: few(.25, .5), birch: few(.12, .25), small_birch: few(.5, .7), young_spruce: few(.35, .6), rowan: few(.2, .1), shrub: .35, sapling: .3, boulder: 2.2, stone: 1.8, stump: .1, log: 0, root_plate: 0, heather: 2, fern: .1, bracken: .15 }, cover: { heather: [14, 1.7], bracken: [2.2, 1.5], grass_tall: [5, 1.6], shrub: [.25, .8], boulder: [.35, 1.3] }, size: { pine: .62, birch: .7, spruce_edge: .72, boulder: 1.25 },
  open: .92, bounce: .35, water: .25, boards: 175,
  sun: { azimuth: 24, elevation: 8, from: 560, to: 1120 },
};
