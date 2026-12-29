import type { StageDef } from './types.ts';
import { smooth } from './source.ts';
/** A forest road through a marsh after days of rain: hardly any height, bends that never let the car come to rest, birches and dead ground between the spruces. */
export const biebrza: StageDef = {
  id: 'biebrza', name: 'Biebrza', seed: 53,
  bends: [[70, 0], [90, 90], [50, 0], [80, -60], [60, 0], [70, 45], [60, -55], [70, 0], [100, 130], [40, 0], [80, -75], [50, 0], [60, 38], [70, 0], [70, -48], [80, 100], [60, 0], [90, -85], [70, 0], [64, 50], [60, -60], [160, 0]], ease: 14,
  hills: [[0, 6], [70, 6], [200, 9], [340, 5], [500, 8], [660, 4], [820, 7], [980, 4], [1140, 8], [1300, 5], [1440, 6], [1604, 6]], soft: 50,
  crests: [[445, .45, 20], [1010, .5, 20]], bank: [2.4, .05],
  blocks: [{ length: 102, from: 700, flip: true }, { length: 120, from: 1180 }, { length: 108, from: 330, back: false }, { length: 114, from: 620, back: true }, { length: 126, from: 1400, back: true, flip: true }, { length: 102, from: 870 }, { length: 120, from: 1260, flip: true }, { length: 108, from: 500, back: true }, { length: 126, from: 960, flip: true }, { length: 114, from: 1130, back: true }, { length: 120, from: 380, flip: true }, { length: 114, from: 760 }, { length: 120, from: 1420, back: true }, { length: 110, from: 1240 }],
  relief: .8, land: (s, d) => { const a = Math.abs(d); return smooth(60, 150, a) * (7 + 2 * Math.sin(s / 61 + (d > 0 ? 0 : 2))); },
  plants: { spruce_edge: .8, spruce_deep: .75, pine: .5, birch: 1.8, small_birch: 2.2, young_spruce: 1.2, fern: 1.8, bracken: .8, stump: 1.8, log: 1.5, boulder: .3, stone: .4, heather: .3 }, cover: { grass_tall: [16, 1.8], fern: [3, 1.4] },
  open: .3, water: 1.3, boards: 80,
};
