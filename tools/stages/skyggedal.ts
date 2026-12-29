import type { StageDef } from './types.ts';
import { smooth } from './source.ts';
/** A narrow valley at dusk: 110 m down in four hairpins and a dozen bends, between steep slopes under dark spruces. */
export const skyggedal: StageDef = {
  id: 'skyggedal', name: 'Skyggedal', seed: 37,
  bends: [[70, 0], [50, 55], [30, 0], [70, -42], [40, 0], [48, 17], [70, 0], [48, -17], [50, 0], [60, 70], [80, -60], [40, 0], [60, 38], [60, -50], [50, 0], [46, 17], [80, 0], [46, -17], [50, 0], [60, 45], [70, -70], [80, 0], [60, 55], [70, -42], [40, 0], [60, 60], [116, 0]], ease: 10,
  hills: [[0, 116], [55, 116], [220, 105], [420, 90], [620, 73], [830, 58], [1000, 42], [1180, 28], [1330, 15], [1500, 6], [1604, 6]], soft: 50,
  bank: [3.2, .06],
  blocks: [{ length: 102, from: 372, back: true }, { length: 120, from: 940, flip: true }, { length: 108, from: 300 }, { length: 114, from: 1080, back: true, flip: true }, { length: 126, from: 450, back: true, flip: true }, { length: 102, from: 960 }, { length: 120, from: 330, flip: true }, { length: 108, from: 1060, back: true }, { length: 126, from: 740, back: true, flip: true }, { length: 114, from: 285 }, { length: 120, from: 1090, back: true, flip: true }, { length: 114, from: 356, flip: true }, { length: 120, from: 460, back: true }, { length: 110, from: 930 }],
  relief: 1.5, land: (s, d) => { const a = Math.abs(d); return Math.max(0, a - 13) ** 1.25 * .2 * (1.1 + .35 * Math.sin(s / 53 + (d > 0 ? 0 : 2))) * smooth(13, 26, a); },
  plants: { spruce_edge: 1.5, spruce_deep: 1.4, pine: .3, birch: .25, small_birch: .3, rowan: .4, bracken: 1.2, fern: 2, boulder: 2.4, stone: 1.8, stump: 1.4, heather: .4 }, size: { spruce_edge: 1.12, boulder: 1.3 },
  water: 1.5, boards: 62,
};
