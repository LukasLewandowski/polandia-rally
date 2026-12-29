import type { StageDef } from './types.ts';
/** A fast forest road: long bends that flow into each other, crests on which the car gets light, and behind three of them the road is not where one would like it to be. */
export const nordskog: StageDef = {
  id: 'nordskog', name: 'Nordskog', seed: 11,
  bends: [[80, 0], [120, 210], [70, 0], [130, -160], [50, 0], [150, 260], [110, 0], [90, -112], [60, 0], [100, 130], [80, 0], [160, -280], [70, 0], [94, 140], [120, -190], [120, 0]], ease: 18,
  hills: [[0, 7], [70, 7], [205, 13], [330, 6], [460, 15], [590, 9], [700, 17], [840, 6], [980, 12], [1120, 3], [1232, 13], [1400, 8], [1604, 8]], soft: 60,
  crests: [[215, .7, 24], [446, .85, 24], [697, 1.15, 26], [985, .8, 22], [1226, 1.05, 26]], jump: 697,
  blocks: [{ length: 96, from: 1560, back: true, flip: true }, { length: 120, from: 300 }, { length: 90, from: 942, flip: true }, { length: 108, from: 800, back: true }, { length: 132, from: 452, back: true, flip: true }, { length: 84, from: 1104, flip: true }, { length: 120, from: 930 }, { length: 102, from: 690, flip: true }, { length: 108, from: 612, back: true }, { length: 132, from: 288, flip: true }, { length: 90, from: 1410 }, { length: 120, from: 1050, back: true, flip: true }, { length: 102, from: 960, flip: true }, { length: 96, from: 366, flip: true }, { length: 104, from: 1500, flip: true }],
  relief: 1.6, water: .8, boards: 165, open: .1,
  plants: { spruce_edge: 1.35, spruce_deep: 1.1, pine: 2.6, birch: .45, small_birch: .5, heather: 1.6, bracken: 1.4, fern: .8 }, size: { pine: 1.1 },
  sun: { azimuth: -38, elevation: 10, from: 830, to: 1230 },
};
