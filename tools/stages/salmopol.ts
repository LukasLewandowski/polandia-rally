import type { StageDef } from './types.ts';
import { smooth } from './source.ts';
/** A mountain pass on a dry evening: 110 m up through six hairpins, out of the spruces towards the sun. The sister of skyggedal, the other way. */
export const salmopol: StageDef = {
  id: 'salmopol', name: 'Salmopol', seed: 41,
  bends: [[70, 0], [60, 60], [40, -45], [50, 0], [46, -17], [80, 0], [46, 17], [60, 0], [70, -50], [60, 45], [50, 0], [48, 17], [70, 0], [48, -17], [40, 0], [70, 70], [60, -40], [50, 0], [60, 38], [40, 0], [46, -17], [80, 0], [46, 17], [50, 0], [60, -55], [60, 50], [144, 0]], ease: 10,
  hills: [[0, 6], [60, 6], [230, 18], [430, 34], [640, 50], [850, 68], [1060, 86], [1260, 102], [1440, 114], [1500, 116], [1604, 116]], soft: 50,
  bank: [3.2, .06],
  blocks: [{ length: 108, from: 300, flip: true }, { length: 114, from: 1090 }, { length: 120, from: 450, back: true }, { length: 102, from: 950, flip: true }, { length: 126, from: 1300, back: true }, { length: 108, from: 340 }, { length: 120, from: 1070, back: true, flip: true }, { length: 114, from: 520, flip: true }, { length: 120, from: 1280 }, { length: 102, from: 650, back: true }, { length: 126, from: 1180, flip: true }, { length: 114, from: 500 }, { length: 120, from: 1400, back: true, flip: true }, { length: 110, from: 1270 }],
  relief: 1.4, land: (s, d) => { const a = Math.abs(d); return smooth(11, 110, a) * (15 + 5 * Math.sin(s / 53 + (d > 0 ? 0 : 2))); },
  plants: { spruce_edge: (s: number) => 1.1 - .85 * smooth(350, 850, s), spruce_deep: (s: number) => 1 - .85 * smooth(350, 850, s), pine: .6, birch: .5, small_birch: .7, rowan: .8, bracken: 1.1, fern: .8, heather: 1.6, boulder: 2.2, stone: 1.8, stump: 1 }, cover: { heather: [8, 1.5], grass_tall: [6, 1.6], bracken: [2.5, 1.4] }, size: { boulder: 1.25 },
  open: s => .25 + .5 * smooth(350, 850, s), water: 0, boards: 62,
  sun: { azimuth: -30, elevation: 15, from: 0, to: 1604 },
};
