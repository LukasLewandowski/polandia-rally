import type { StageDef } from './types.ts';
import { smooth } from './source.ts';
/** share of the trees: a loose wood beside the road that opens into fields twice */
const wood = (k: number) => (s: number, d: number) => k * (1 - .85 * Math.max(smooth(420, 520, s) - smooth(720, 800, s), smooth(1020, 1100, s) - smooth(1380, 1460, s))) * (Math.abs(d) > 70 ? 1.3 : 1);
/** A fast road over dry hills in the sun: pines, heather, boulders, and five crests that stand on the straights, where the car is quick. */
export const jura: StageDef = {
  id: 'jura', name: 'Jura', seed: 67,
  bends: [[80, 0], [110, -170], [50, 0], [90, 95], [60, 0], [120, -140], [40, 0], [70, 60], [90, 0], [130, 220], [60, -70], [70, 0], [100, -180], [80, 0], [90, 80], [60, -65], [84, 0], [100, 150], [120, 0]], ease: 16,
  hills: [[0, 8], [70, 8], [200, 14], [360, 20], [500, 13], [665, 22], [800, 14], [935, 20], [1020, 15], [1110, 21], [1230, 13], [1345, 19], [1460, 12], [1604, 12]], soft: 55,
  crests: [[360, .7, 22], [665, 1.0, 25], [935, .7, 22], [1110, .85, 24], [1345, .8, 23]], jump: 665, bank: [3, .055],
  blocks: [{ length: 96, from: 1250 }, { length: 120, from: 520, back: true }, { length: 90, from: 1100, flip: true }, { length: 108, from: 340, flip: true }, { length: 132, from: 1200, back: false }, { length: 84, from: 1420, back: true }, { length: 120, from: 1290, flip: true }, { length: 102, from: 960 }, { length: 108, from: 460, flip: true }, { length: 132, from: 1330, back: true, flip: true }, { length: 90, from: 1140 }, { length: 120, from: 1240, flip: true }, { length: 102, from: 1390, back: true }, { length: 96, from: 700 }, { length: 104, from: 1280, back: true }],
  relief: 1.2, land: (s, d) => { const a = Math.abs(d); return smooth(40, 150, a) * (8 + 5 * Math.sin(s / 67 + (d > 0 ? 0 : 2.4))); },
  plants: { spruce_edge: wood(.25), spruce_deep: wood(.2), pine: wood(3), birch: wood(.7), small_birch: .6, young_spruce: .4, rowan: .8, heather: 2.4, boulder: 2.6, stone: 2.2, fern: .2, bracken: .8, moss: .4 }, cover: { heather: [10, 1.5], grass_tall: [14, 1.7], boulder: [.3, 1.4] }, size: { pine: .95, boulder: 1.3 },
  open: .75, water: 0, boards: 130,
  sun: { azimuth: 55, elevation: 18, from: 0, to: 1604 },
};
