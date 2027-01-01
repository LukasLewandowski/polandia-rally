/** The stages, as data. docs/content.md explains every field and how to add one. STAGE is the one that this page drives (choice.ts).
 *
 *  Metres, seconds, degrees where a person writes them. s = metres along the centre line, d = metres to the right of it, z up. */
import type { Shot } from '../game/cameras.ts';
import type { CameraMode } from '../types.ts';
import type { GroundKind } from '../world/grounds.ts';
import { choose } from './choice.ts';
import { tr } from './lang.ts';

type Rgb = readonly [number, number, number];
/** Straight lines through [s, value]; before the first and behind the last point the value stays. */
export type Curve = readonly (readonly [s: number, value: number])[];
/** An upright mirror across the road: a point of it and the unit vector (x, y) that points away from the stage. */
export interface Plane { x: number; y: number; tx: number; ty: number }
/** A hole in the clouds. */
export interface Sun {
  /** it is this one from here on, m */
  from: number;
  /** degrees: heading (0 = north, + = east) and height. sun/sun.pack must hold a baked sun within 6 degrees */
  azimuth: number; elevation: number;
  /** irradiance at normal incidence; the brightest channel comes first in the haze */
  color: Rgb;
  /** true: the sky, the mist and the light of sky/evening.pack belong to it, as strong as this sun shines */
  evening: boolean;
}
/** The fog of the closed sky. */
export interface Air {
  /** its colour under open sky */ color: Rgb;
  /** density per metre: everywhere, and more near the ground, `fall` = 1 / metres of height in which that gets e times less */ thin: number; low: number; fall: number;
  /** height z of the lowest land: the fog lies there */ z: number;
  /** banks of mist in the evening: height z of their top, metres in which they get e times thinner, density */ mist: { top: number; fall: number; density: number };
}
/** The look of the light under a sun with `evening: true` (src/render/wgsl/ambient.wgsl). Colours are linear. */
export interface Evening {
  /** share of the sun that the wet road does not mirror; stops by which plants and land get darker; share of the closed sky's light that is missing when a sun without `evening` is out */
  glitter: number; tone: number; closed: number;
  sky: { gain: number; /** straight above, at the horizon, at the horizon below the sun */ zenith: Rgb; horizon: Rgb; horizonSun: Rgb; /** the clouds in the same three places */ cloud: Rgb; cloudLow: Rgb; cloudSun: Rgb; /** light around the sun, from narrow to wide: colour, strength */ glow: readonly [readonly [Rgb, number], readonly [Rgb, number], readonly [Rgb, number]] };
  /** the sun as the camera sees it: colour, strength of everything; radius in degrees where its edge begins and ends, strength of the disc; two rings: strength, degrees in which they get e times weaker */
  sun: { color: Rgb; gain: number; edge: readonly [number, number]; disc: number; wide: readonly [number, number]; near: readonly [number, number] };
  /** colour of the fog, and of its glow towards the sun */
  fog: Rgb; fogSun: Rgb;
}

export interface Stage {
  /** ?stage=ID, small letters, digits, "-". Best times are kept under it: never change it */
  id: string;
  texts: {
    /** on the yellow signs and as the title of the menu, up to 15 letters */ name: string;
    /** "Odcinek specjalny" */ title: string;
    /** "Mokry asfalt" */ surface: string;
  };
  /** what the road is made of: 'tarmac' (wet, with cracks and repairs, as it was measured), 'dry' (the same without water), 'gravel', 'mud' or 'snow'. Look, grip, sound and what falls from the sky follow from it (docs/grounds.md); ?ground= tries another one */
  ground: GroundKind;
  /** length of the centre line; the same as `length` in track.pack */
  length: number;
  /** the mirrors behind which the world goes on (src/world/ends.ts): at s = 0 and at s = length. The road is level and straight at both */
  planes: readonly [start: Plane, finish: Plane];
  /** where the middle of the car stands at the start; where the clock stops. Behind the finish 104 m are left to brake */
  start: number; finish: number;
  /** split times at these fractions of `length`: always three */
  splits: readonly [number, number, number];
  /** metres behind the finish where the computer has stopped the car */
  runOut: number;
  /** seconds that a good driver needs: pace of the lights on the map while somebody looks for an opponent */
  usualTime: number;
  /** two places for the short wild drive that gives this stage and car their number (src/game/record.ts): s, how far the car is turned (rad), speed (m/s). For 3 s each there must be road or wood ahead. Changing them opens a new table of times */
  proof: readonly (readonly [s: number, off: number, v: number])[];
  /** what is drawn once behind the loading screen, so that nothing arrives during the drive: wood, open land, every sun, from the seat and from outside */
  warmUp: readonly (readonly [s: number, camera: CameraMode])[];

  weather: {
    /** 0 = closed clouds … 1 = the sun is out; 0 dry … 1 downpour; 1 = the fog of `air`; 1 = brightness of the baked sky */
    sun: Curve; rain: Curve; fog: Curve; sky: Curve;
    /** haze in front of the sun */
    haze: Curve;
    /** mean wind, m/s to the east and to the north */
    wind: readonly [number, number];
  };
  /** in the order of the road, the first one from -Infinity */
  suns: readonly Sun[];
  air: Air;
  evening: Evening;

  /** cameras beside the road, for the replay: from the start to the finish without a gap (Shot in src/game/cameras.ts). stop: the car comes to rest in front of it */
  cameras: { shots: readonly Shot[]; stop: Shot };
  /** where the car stands behind the menu, and how far its front wheels are turned (-1 … 1) */
  menu: { s: number; d: number; steer: number };

  /** folders in public/assets. Two stages may share one */
  assets: { stage: string; sun: string; sky: string };
  /** picture behind the loading bar, in public/assets */
  still: string;
  /** how open the wood is and where the road was repaired, for the ears: 'pack' = baked into audio/audio.pack (only Trollvei), 'track' = read from track.pack */
  sound: 'pack' | 'track';
  /** true: run.pack with the drive of the film is there (?film=, ?shot=) */
  film: boolean;
}

/** The fog of the film. */
export const FILM_AIR: Air = { color: [.62, .665, .70], thin: .0006, low: .0009, fall: .2, z: 0, mist: { top: 5, fall: 2.6, density: .00325 } };
/** Evening after the rain: the last shot of the film. */
export const FILM_EVENING: Evening = {
  glitter: .86, tone: .585, closed: .25,
  sky: { gain: .315, zenith: [.33, .43, .58], horizon: [.44, .49, .56], horizonSun: [.82, .55, .31], cloud: [.25, .30, .39], cloudLow: [.34, .38, .44], cloudSun: [.46, .43, .42], glow: [[[1, .7551, .4767], 7.8], [[1, .6, .26], 3.9], [[1, .5701, .2272], .9]] },
  sun: { color: [1, .58, .24], gain: .75, edge: [.224, .3192], disc: 24.7, wide: [4.5, 2.6], near: [7.2, .728] },
  fog: [.2728, .2376, .2068], fogSun: [.45, .279, .135],
};

/** The stage of the film: 1.5 km of wet forest road. */
const TROLLVEI: Stage = {
  id: 'trollvei', ground: 'tarmac',
  texts: { name: 'Trollvei 84', title: tr('Special stage', 'Odcinek specjalny'), surface: tr('Wet tarmac', 'Mokry asfalt') },
  length: 1604,
  planes: [{ x: 0, y: 0, tx: 0, ty: -1 }, { x: -777.021627, y: 907.321729, tx: -.9495666026, ty: -.3135654114 }],
  start: 10, finish: 1500, splits: [.25, .5, .75], runOut: 74, usualTime: 74,
  proof: [[720, 0, 24], [300, .5, 26]],
  warmUp: [[20, 'cockpit'], [520, 'cockpit'], [560, 'chase'], [900, 'trackside'], [1200, 'cockpit'], [1200, 'trackside'], [60, 'trackside']],
  // closed clouds and rain; a first hole in the clouds behind the dark wood (hero shot), a second one, lower and warmer, over the open land at the end, where the rain has stopped
  weather: {
    sun: [[395, 0], [471, .75], [540, 1], [600, 1], [670, 0], [1085, 0], [1175, 1], [1604, 1]],
    rain: [[0, .80], [60, .92], [230, .86], [300, .62], [420, .70], [470, .60], [560, .34], [690, .45], [760, .85], [1040, .80], [1130, .42], [1200, .14], [1255, 0], [1604, 0]],
    fog: [[0, 1], [300, 1.1], [360, 1.35], [420, 1.25], [500, 1], [1604, 1]],
    sky: [[0, 1], [1604, 1]],
    haze: [[520, .8], [1172, .45]],
    wind: [1.4, .5],
  },
  suns: [
    { from: -Infinity, azimuth: -41, elevation: 9, color: [3.4, 3.4 * .72, 3.4 * .44], evening: false },
    { from: 850, azimuth: -76.5, elevation: 6.9, color: [3.6, 3.6 * .67, 3.6 * .37], evening: true },
  ],
  air: FILM_AIR, evening: FILM_EVENING,
  // most places are those of the film (ext_a.py, ext_b.py)
  cameras: {
    shots: [
      { name: 'start', kind: 'stand', from: -99, to: 46, s: 3.4, d: 3.0, h: .62, fov: 24, fov2: 54, near: 9 },
      { name: 'chase', kind: 'ride', from: 46, to: 122, lead: -7.6, x: -.5, z: .95, fov: 46 },
      { name: 'bend', kind: 'stand', from: 122, to: 214, s: 190, d: -3.4, h: 1.2, fov: 22, fov2: 44, near: 12 },
      { name: 'cabin', kind: 'cockpit', from: 214, to: 300, fov: 66 },
      { name: 'front', kind: 'ride', from: 300, to: 395, lead: 12.6, lead2: 9, x: 1.4, y: -1.6, z: .46, fov: 30, aim: [0, 1.6, .74] },
      { name: 'rear', kind: 'ride', from: 395, to: 452, lead: -8.2, lead2: -7.3, x: .6, y: 2, z: .66, fov: 42, aim: [.1, -1.5, .8] },
      { name: 'left three', kind: 'stand', from: 452, to: 535, s: 497, d: 3.5, h: 1.15, fov: 26, fov2: 50, near: 10 },
      { name: 'side', kind: 'track', from: 535, to: 632, lead: 1.8, lead2: -1.2, d: 4.9, h: .68, fov: 50, aim: [.5, .4, .62] },
      { name: 'wheel', kind: 'clamp', from: 632, to: 690, x: 1.66, y: .02, z: .56, fov: 62, aim: [.86, 1.34, .33] },
      { name: 'right four', kind: 'stand', from: 690, to: 782, s: 741, d: -3.6, h: 1.6, fov: 24, fov2: 46, near: 12 },
      { name: 'hairpin', kind: 'stand', from: 782, to: 868, s: 843, d: 9, h: 1.55, fov: 29, fov2: 40, near: 9 },
      { name: 'drone', kind: 'drone', from: 868, to: 1035, lead: -12.5, lead2: -48, h: 6.5, h2: 24, fov: 58 },
      { name: 'cabin', kind: 'cockpit', from: 1035, to: 1128, fov: 66 },
      { name: 'final', kind: 'stand', from: 1128, to: 1222, s: 1196, d: -3.2, h: .6, fov: 33, fov2: 40, near: 8 },
      { name: 'jump', kind: 'stand', from: 1222, to: 1296, s: 1272, d: 3.3, h: .55, fov: 23, fov2: 40, near: 13 },
      { name: 'side', kind: 'track', from: 1296, to: 1382, lead: 2.6, lead2: -2.6, d: -4.6, h: .8, fov: 46, aim: [-.3, .2, .62] },
      { name: 'left five', kind: 'stand', from: 1382, to: 1470, s: 1443, d: 4.1, h: 1.3, fov: 22, fov2: 46, near: 12 },
      { name: 'finish', kind: 'stand', from: 1470, to: 1538, s: 1549, d: -3.3, h: 1.5, fov: 20, fov2: 42, near: 14 },
    ],
    // s = 16 m behind the place where the car comes to rest (stopFor in src/game/cameras.ts)
    stop: { name: 'stop', kind: 'stand', from: 1538, to: 9999, s: 1592, d: 2.7, h: .85, fov: 20, fov2: 34, near: 12 },
  },
  // the dark wood: the lamps shine on the wet road and into the mist
  menu: { s: 388, d: .25, steer: -.45 },
  assets: { stage: 'stage', sun: 'sun', sky: 'sky' }, still: 'ui/still.avif', sound: 'pack', film: true,
};

/** What the generated stages have in common (tools/stages, `npm run stages`): the scenery of Trollvei in other places. Their mirrors are what the generator prints; test/stages.test.ts compares them. */
const MADE = { length: 1604, start: 10, finish: 1500, splits: [.25, .5, .75], runOut: 74, air: FILM_AIR, evening: FILM_EVENING, sound: 'track', film: false } as const;
const START: Plane = { x: 0, y: 0, tx: 0, ty: -1 }, made = (id: string) => ({ stage: `stages/${id}`, sun: `stages/${id}/sun`, sky: 'sky' });

/** A fast forest road over five crests. */
const NORDSKOG: Stage = {
  ...MADE, id: 'nordskog', ground: 'gravel', texts: { name: 'Stańczyki', title: tr('Special stage', 'Odcinek specjalny'), surface: tr('Gravel', 'Szuter') }, planes: [START, { x: 78.800430, y: 1544.246698, tx: -.2280436918, ty: .9736508998 }], usualTime: 72,
  proof: [[640, 0, 26], [330, .5, 26]], warmUp: [[20, 'cockpit'], [380, 'cockpit'], [700, 'chase'], [900, 'trackside'], [1050, 'cockpit'], [1300, 'trackside'], [60, 'trackside']],
  weather: { sun: [[930, 0], [1030, .8], [1080, 1], [1210, 1], [1280, 0]], rain: [[0, .35], [260, .55], [700, .4], [920, .15], [1200, .08], [1400, .35], [1604, .4]], fog: [[0, 1.2], [500, 1], [1604, 1.1]], sky: [[0, 1]], haze: [[0, .8]], wind: [2.2, 1.1] },
  suns: [{ from: -Infinity, azimuth: -14, elevation: 9, color: [3.4, 3.4 * .74, 3.4 * .46], evening: false }],
  cameras: {
    shots: [
      { name: 'start', kind: 'stand', from: -99, to: 46, s: 3.4, d: 3.0, h: .62, fov: 24, fov2: 54, near: 9 },
      { name: 'chase', kind: 'ride', from: 46, to: 150, lead: -7.6, x: -.5, z: .95, fov: 46 },
      { name: 'first crest', kind: 'stand', from: 150, to: 258, s: 236, d: 3.3, h: .55, fov: 23, fov2: 40, near: 13 },
      { name: 'cabin', kind: 'cockpit', from: 258, to: 370, fov: 66 },
      { name: 'front', kind: 'ride', from: 370, to: 440, lead: 12.6, lead2: 9, x: 1.4, y: -1.6, z: .46, fov: 30, aim: [0, 1.6, .74] },
      { name: 'second crest', kind: 'stand', from: 440, to: 520, s: 490, d: -3.3, h: .7, fov: 24, fov2: 46, near: 12 },
      { name: 'side', kind: 'track', from: 520, to: 630, lead: 1.8, lead2: -1.2, d: 4.9, h: .68, fov: 50, aim: [.5, .4, .62] },
      { name: 'jump', kind: 'stand', from: 630, to: 742, s: 724, d: 3.3, h: .5, fov: 23, fov2: 40, near: 13 },
      { name: 'wheel', kind: 'clamp', from: 742, to: 815, x: 1.66, y: .02, z: .56, fov: 62, aim: [.86, 1.34, .33] },
      { name: 'sun', kind: 'stand', from: 815, to: 930, s: 902, d: -3.4, h: 1.2, fov: 22, fov2: 44, near: 12 },
      { name: 'drone', kind: 'drone', from: 930, to: 1090, lead: -12.5, lead2: -48, h: 6.5, h2: 24, fov: 58 },
      { name: 'cabin', kind: 'cockpit', from: 1090, to: 1180, fov: 66 },
      { name: 'last crest', kind: 'stand', from: 1180, to: 1275, s: 1254, d: -3.3, h: .55, fov: 23, fov2: 40, near: 13 },
      { name: 'rear', kind: 'ride', from: 1275, to: 1400, lead: -8.2, lead2: -7.3, x: .6, y: 2, z: .66, fov: 42, aim: [.1, -1.5, .8] },
      { name: 'left six', kind: 'stand', from: 1400, to: 1480, s: 1452, d: 3.6, h: 1.3, fov: 22, fov2: 46, near: 12 },
      { name: 'finish', kind: 'stand', from: 1480, to: 1538, s: 1549, d: -3.3, h: 1.5, fov: 20, fov2: 42, near: 14 },
    ],
    stop: { name: 'stop', kind: 'stand', from: 1538, to: 9999, s: 1592, d: 2.7, h: .85, fov: 20, fov2: 34, near: 12 },
  },
  menu: { s: 905, d: .25, steer: .3 }, assets: made('nordskog'), still: 'ui/still_nordskog.jpg',
};

/** A winter road over a high moor: open land, long views, a low sun in the middle. */
const VINTERHEI: Stage = {
  ...MADE, id: 'vinterhei', ground: 'snow', texts: { name: 'Jakuszyce', title: tr('Special stage', 'Odcinek specjalny'), surface: tr('Packed snow', 'Ubity śnieg') }, planes: [START, { x: 230.908148, y: 1489.008737, tx: .6827051299, ty: .7306939890 }], usualTime: 80,
  proof: [[900, 0, 26], [470, .5, 24]], warmUp: [[20, 'cockpit'], [330, 'cockpit'], [560, 'chase'], [800, 'trackside'], [950, 'cockpit'], [1300, 'trackside'], [60, 'trackside']],
  weather: { sun: [[560, 0], [680, .7], [760, 1], [1000, 1], [1110, 0]], rain: [[0, .45], [320, .6], [560, .25], [680, .04], [1060, .02], [1180, .4], [1604, .75]], fog: [[0, 1.3], [600, .8], [1100, .9], [1604, 1.4]], sky: [[0, 1]], haze: [[0, .5]], wind: [5.5, 2.4] },
  suns: [{ from: -Infinity, azimuth: 24, elevation: 8, color: [3.3, 3.3 * .80, 3.3 * .58], evening: false }], air: { ...FILM_AIR, color: [.66, .70, .75], z: 20 },
  cameras: {
    shots: [
      { name: 'start', kind: 'stand', from: -99, to: 46, s: 3.4, d: 3.0, h: .62, fov: 24, fov2: 54, near: 9 },
      { name: 'chase', kind: 'ride', from: 46, to: 140, lead: -7.6, x: -.5, z: .95, fov: 46 },
      { name: 'right six', kind: 'stand', from: 140, to: 270, s: 236, d: -3.6, h: 1.2, fov: 20, fov2: 46, near: 14 },
      { name: 'cabin', kind: 'cockpit', from: 270, to: 370, fov: 66 },
      { name: 'drone', kind: 'drone', from: 370, to: 500, lead: -12.5, lead2: -48, h: 6.5, h2: 24, fov: 58 },
      { name: 'front', kind: 'ride', from: 500, to: 610, lead: 12.6, lead2: 9, x: 1.4, y: -1.6, z: .46, fov: 30, aim: [0, 1.6, .74] },
      { name: 'moor', kind: 'stand', from: 610, to: 745, s: 706, d: -3.8, h: 1.6, fov: 20, fov2: 46, near: 14 },
      { name: 'side', kind: 'track', from: 745, to: 840, lead: 1.8, lead2: -1.2, d: 4.9, h: .68, fov: 50, aim: [.5, .4, .62] },
      { name: 'jump', kind: 'stand', from: 840, to: 950, s: 930, d: 2.9, h: .8, fov: 23, fov2: 40, near: 13 },
      { name: 'cabin', kind: 'cockpit', from: 950, to: 1060, fov: 66 },
      { name: 'right five', kind: 'stand', from: 1060, to: 1180, s: 1148, d: -3.6, h: 1.3, fov: 22, fov2: 46, near: 12 },
      { name: 'wheel', kind: 'clamp', from: 1180, to: 1250, x: 1.66, y: .02, z: .56, fov: 62, aim: [.86, 1.34, .33] },
      { name: 'sky', kind: 'drone', from: 1250, to: 1390, lead: -10, lead2: -36, h: 5, h2: 18, fov: 56 },
      { name: 'last bend', kind: 'stand', from: 1390, to: 1480, s: 1452, d: -3.8, h: 1.3, fov: 22, fov2: 46, near: 12 },
      { name: 'finish', kind: 'stand', from: 1480, to: 1538, s: 1549, d: -3.3, h: 1.5, fov: 20, fov2: 42, near: 14 },
    ],
    stop: { name: 'stop', kind: 'stand', from: 1538, to: 9999, s: 1592, d: 2.7, h: .85, fov: 20, fov2: 34, near: 12 },
  },
  menu: { s: 772, d: .25, steer: .3 }, assets: made('vinterhei'), still: 'ui/still_vinterhei.jpg',
};

/** A narrow valley at dusk: 110 m downhill, four hairpins, rain, and fog that gets thicker towards the bottom. No sun: the shadows of Trollvei stay unused. */
const SKYGGEDAL: Stage = {
  ...MADE, id: 'skyggedal', ground: 'tarmac', texts: { name: 'Sto Zakrętów', title: tr('Special stage', 'Odcinek specjalny'), surface: tr('Wet tarmac', 'Mokry asfalt') }, planes: [START, { x: -155.159791, y: 1108.237911, tx: -.0970899215, ty: .9952756137 }], usualTime: 100,
  proof: [[610, 0, 18], [230, .4, 18]], warmUp: [[20, 'cockpit'], [285, 'chase'], [400, 'trackside'], [640, 'cockpit'], [850, 'trackside'], [1200, 'cockpit'], [60, 'trackside']],
  weather: { sun: [[0, 0]], rain: [[0, .7], [260, .85], [700, 1], [1100, .8], [1604, .6]], fog: [[0, 1.5], [600, 2.1], [1604, 2.6]], sky: [[0, .78], [500, .68], [1100, .58], [1604, .54]], haze: [[0, .8]], wind: [.6, 1.2] },
  suns: TROLLVEI.suns.slice(0, 1), air: { ...FILM_AIR, color: [.50, .60, .72], thin: .0011, low: .0032, fall: .03, z: 4 },
  cameras: {
    shots: [
      { name: 'start', kind: 'stand', from: -99, to: 46, s: 3.4, d: 3.0, h: .62, fov: 24, fov2: 54, near: 9 },
      { name: 'chase', kind: 'ride', from: 46, to: 170, lead: -7.6, x: -.5, z: .95, fov: 46 },
      { name: 'cabin', kind: 'cockpit', from: 170, to: 246, fov: 66 },
      { name: 'first hairpin', kind: 'stand', from: 246, to: 318, s: 303, d: -3.7, h: 1.35, fov: 34, fov2: 50, near: 9 },
      { name: 'front', kind: 'ride', from: 318, to: 366, lead: 12.6, lead2: 9, x: 1.4, y: -1.6, z: .46, fov: 30, aim: [0, 1.6, .74] },
      { name: 'second hairpin', kind: 'stand', from: 366, to: 436, s: 421, d: 3.7, h: 1.35, fov: 34, fov2: 50, near: 9 },
      { name: 'side', kind: 'track', from: 436, to: 530, lead: 1.8, lead2: -1.2, d: 4.6, h: .68, fov: 50, aim: [.5, .4, .62] },
      { name: 'left four', kind: 'stand', from: 530, to: 626, s: 596, d: 3.6, h: 1.2, fov: 26, fov2: 48, near: 11 },
      { name: 'cabin', kind: 'cockpit', from: 626, to: 720, fov: 66 },
      { name: 'rear', kind: 'ride', from: 720, to: 812, lead: -8.2, lead2: -7.3, x: .6, y: 2, z: .66, fov: 42, aim: [.1, -1.5, .8] },
      { name: 'third hairpin', kind: 'stand', from: 812, to: 886, s: 856, d: 7, h: 1.6, fov: 34, fov2: 46, near: 9 },
      { name: 'wheel', kind: 'clamp', from: 886, to: 938, x: 1.66, y: .02, z: .56, fov: 62, aim: [.86, 1.34, .33] },
      { name: 'last hairpin', kind: 'stand', from: 938, to: 1010, s: 980, d: -7, h: 1.6, fov: 34, fov2: 46, near: 9 },
      { name: 'chase', kind: 'ride', from: 1010, to: 1120, lead: -7.2, x: .5, z: .9, fov: 46 },
      { name: 'cabin', kind: 'cockpit', from: 1120, to: 1240, fov: 66 },
      { name: 'right four', kind: 'stand', from: 1240, to: 1340, s: 1312, d: -3.6, h: 1.3, fov: 24, fov2: 46, near: 12 },
      { name: 'valley', kind: 'drone', from: 1340, to: 1480, lead: -10, lead2: -34, h: 5, h2: 14, fov: 56 },
      { name: 'finish', kind: 'stand', from: 1480, to: 1538, s: 1549, d: 3.2, h: 1.3, fov: 20, fov2: 42, near: 14 },
    ],
    stop: { name: 'stop', kind: 'stand', from: 1538, to: 9999, s: 1592, d: 2.7, h: .85, fov: 20, fov2: 34, near: 12 },
  },
  menu: { s: 640, d: .25, steer: -.45 }, assets: { stage: 'stages/skyggedal', sun: 'sun', sky: 'sky' }, still: 'ui/still_skyggedal.jpg',
};

/** A mountain pass on a dry evening: 110 m uphill, six hairpins, a low sun between the trees and at the top nothing in front of it. */
const SALMOPOL: Stage = {
  ...MADE, id: 'salmopol', ground: 'dry', texts: { name: 'Salmopol', title: tr('Special stage', 'Odcinek specjalny'), surface: tr('Dry tarmac', 'Suchy asfalt') }, planes: [START, { x: 209.986303, y: 796.796454, tx: .9433157157, ty: .3318967618 }], usualTime: 100,
  proof: [[570, 0, 18], [330, .4, 18]], warmUp: [[20, 'cockpit'], [245, 'chase'], [400, 'trackside'], [600, 'cockpit'], [700, 'trackside'], [1200, 'cockpit'], [60, 'trackside']],
  weather: { sun: [[0, .75], [300, 1]], rain: [[0, 0]], fog: [[0, .9], [700, .6], [1604, .4]], sky: [[0, 1]], haze: [[0, .6]], wind: [1.6, .8] },
  suns: [{ from: -Infinity, azimuth: -30, elevation: 15, color: [4.2, 4.2 * .80, 4.2 * .56], evening: false }], air: { ...FILM_AIR, z: 6 },
  cameras: {
    shots: [
      { name: 'start', kind: 'stand', from: -99, to: 46, s: 3.4, d: 3.0, h: .62, fov: 24, fov2: 54, near: 9 },
      { name: 'chase', kind: 'ride', from: 46, to: 160, lead: -7.6, x: -.5, z: .95, fov: 46 },
      { name: 'cabin', kind: 'cockpit', from: 160, to: 214, fov: 66 },
      { name: 'first hairpin', kind: 'stand', from: 214, to: 284, s: 270, d: 3.7, h: 1.35, fov: 34, fov2: 50, near: 9 },
      { name: 'front', kind: 'ride', from: 284, to: 338, lead: 12.6, lead2: 9, x: 1.4, y: -1.6, z: .46, fov: 30, aim: [0, 1.6, .74] },
      { name: 'second hairpin', kind: 'stand', from: 338, to: 410, s: 396, d: -3.7, h: 1.35, fov: 34, fov2: 50, near: 9 },
      { name: 'side', kind: 'track', from: 410, to: 510, lead: 1.8, lead2: -1.2, d: 4.6, h: .68, fov: 50, aim: [.5, .4, .62] },
      { name: 'right three', kind: 'stand', from: 510, to: 620, s: 592, d: -3.6, h: 1.2, fov: 26, fov2: 48, near: 11 },
      { name: 'third hairpin', kind: 'stand', from: 620, to: 690, s: 676, d: -3.7, h: 1.35, fov: 34, fov2: 50, near: 9 },
      { name: 'rear', kind: 'ride', from: 690, to: 742, lead: -8.2, lead2: -7.3, x: .6, y: 2, z: .66, fov: 42, aim: [.1, -1.5, .8] },
      { name: 'fourth hairpin', kind: 'stand', from: 742, to: 812, s: 797, d: 3.7, h: 1.35, fov: 34, fov2: 50, near: 9 },
      { name: 'cabin', kind: 'cockpit', from: 812, to: 930, fov: 66 },
      { name: 'wheel', kind: 'clamp', from: 930, to: 1010, x: 1.66, y: .02, z: .56, fov: 62, aim: [.86, 1.34, .33] },
      { name: 'right two', kind: 'stand', from: 1010, to: 1108, s: 1080, d: -3.6, h: 1.3, fov: 24, fov2: 46, near: 12 },
      { name: 'fifth hairpin', kind: 'stand', from: 1108, to: 1176, s: 1162, d: 3.7, h: 1.35, fov: 34, fov2: 50, near: 9 },
      { name: 'chase', kind: 'ride', from: 1176, to: 1232, lead: -7.2, x: .5, z: .9, fov: 46 },
      { name: 'last hairpin', kind: 'stand', from: 1232, to: 1302, s: 1288, d: -3.7, h: 1.35, fov: 34, fov2: 50, near: 9 },
      { name: 'cabin', kind: 'cockpit', from: 1302, to: 1390, fov: 66 },
      { name: 'pass', kind: 'drone', from: 1390, to: 1480, lead: -10, lead2: -34, h: 5, h2: 14, fov: 56 },
      { name: 'finish', kind: 'stand', from: 1480, to: 1538, s: 1549, d: 3.2, h: 1.3, fov: 20, fov2: 42, near: 14 },
    ],
    stop: { name: 'stop', kind: 'stand', from: 1538, to: 9999, s: 1592, d: 2.7, h: .85, fov: 20, fov2: 34, near: 12 },
  },
  menu: { s: 905, d: .25, steer: .3 }, assets: made('salmopol'), still: 'ui/still_salmopol.jpg',
};

/** A forest road through a marsh after days of rain: mud, water in the tracks, drizzle and low fog. No sun. */
const BIEBRZA: Stage = {
  ...MADE, id: 'biebrza', ground: 'mud', texts: { name: 'Biebrza', title: tr('Special stage', 'Odcinek specjalny'), surface: tr('Mud', 'Błoto') }, planes: [START, { x: 509.360259, y: 1341.995113, tx: -.0243298595, ty: .9997039852 }], usualTime: 95,
  proof: [[770, 0, 18], [230, .4, 18]], warmUp: [[20, 'cockpit'], [330, 'chase'], [520, 'trackside'], [780, 'cockpit'], [1000, 'trackside'], [1250, 'cockpit'], [60, 'trackside']],
  weather: { sun: [[0, 0]], rain: [[0, .30], [400, .18], [800, .34], [1200, .14], [1604, .28]], fog: [[0, 1.5], [500, 1.1], [900, 1.8], [1604, 1.3]], sky: [[0, .95], [800, .85], [1604, 1]], haze: [[0, .8]], wind: [.8, .5] },
  suns: TROLLVEI.suns.slice(0, 1), air: { ...FILM_AIR, low: .0022, fall: .12, z: 3 },
  cameras: {
    shots: [
      { name: 'start', kind: 'stand', from: -99, to: 46, s: 3.4, d: 3.0, h: .62, fov: 24, fov2: 54, near: 9 },
      { name: 'chase', kind: 'ride', from: 46, to: 140, lead: -7.6, x: -.5, z: .95, fov: 46 },
      { name: 'left three', kind: 'stand', from: 140, to: 260, s: 230, d: 3.8, h: 1.2, fov: 24, fov2: 48, near: 11 },
      { name: 'cabin', kind: 'cockpit', from: 260, to: 350, fov: 66 },
      { name: 'right one', kind: 'stand', from: 350, to: 430, s: 404, d: -3.8, h: 1.2, fov: 30, fov2: 50, near: 9 },
      { name: 'wheel', kind: 'clamp', from: 430, to: 510, x: 1.66, y: .02, z: .56, fov: 62, aim: [.86, 1.34, .33] },
      { name: 'front', kind: 'ride', from: 510, to: 610, lead: 12.6, lead2: 9, x: 1.4, y: -1.6, z: .46, fov: 30, aim: [0, 1.6, .74] },
      { name: 'left', kind: 'stand', from: 610, to: 740, s: 712, d: 3.8, h: 1.1, fov: 24, fov2: 48, near: 11 },
      { name: 'cabin', kind: 'cockpit', from: 740, to: 850, fov: 66 },
      { name: 'tight right', kind: 'stand', from: 850, to: 920, s: 900, d: -3.8, h: 1.3, fov: 30, fov2: 50, near: 9 },
      { name: 'rear', kind: 'ride', from: 920, to: 1000, lead: -8.2, lead2: -7.3, x: .6, y: 2, z: .66, fov: 42, aim: [.1, -1.5, .8] },
      { name: 'marsh', kind: 'drone', from: 1000, to: 1140, lead: -12.5, lead2: -40, h: 6.5, h2: 20, fov: 58 },
      { name: 'side', kind: 'track', from: 1140, to: 1240, lead: 1.8, lead2: -1.2, d: 4.9, h: .68, fov: 50, aim: [.5, .4, .62] },
      { name: 'long left', kind: 'stand', from: 1240, to: 1330, s: 1302, d: 3.8, h: 1.2, fov: 24, fov2: 48, near: 11 },
      { name: 'cabin', kind: 'cockpit', from: 1330, to: 1400, fov: 66 },
      { name: 'last bend', kind: 'stand', from: 1400, to: 1480, s: 1454, d: 3.8, h: 1.3, fov: 24, fov2: 46, near: 11 },
      { name: 'finish', kind: 'stand', from: 1480, to: 1538, s: 1549, d: -3.3, h: 1.5, fov: 20, fov2: 42, near: 14 },
    ],
    stop: { name: 'stop', kind: 'stand', from: 1538, to: 9999, s: 1592, d: 2.7, h: .85, fov: 20, fov2: 34, near: 12 },
  },
  menu: { s: 580, d: .25, steer: -.3 }, assets: { stage: 'stages/biebrza', sun: 'sun', sky: 'sky' }, still: 'ui/still_biebrza.jpg',
};

/** A fast gravel road over dry hills in the sun: no rain at all, so the car draws a cloud of dust behind it. */
const JURA: Stage = {
  ...MADE, id: 'jura', ground: 'gravel', texts: { name: 'Jura', title: tr('Special stage', 'Odcinek specjalny'), surface: tr('Dry gravel', 'Suchy szuter') }, planes: [START, { x: 268.666471, y: 1423.090383, tx: .6104541343, ty: .7920516081 }], usualTime: 80,
  proof: [[640, 0, 26], [340, .4, 24]], warmUp: [[20, 'cockpit'], [350, 'chase'], [600, 'trackside'], [670, 'cockpit'], [940, 'trackside'], [1200, 'cockpit'], [60, 'trackside']],
  weather: { sun: [[0, 1]], rain: [[0, 0]], fog: [[0, .45]], sky: [[0, 1]], haze: [[0, .5]], wind: [2.6, 1.2] },
  suns: [{ from: -Infinity, azimuth: 55, elevation: 18, color: [4.4, 4.4 * .84, 4.4 * .62], evening: false }], air: { ...FILM_AIR, z: 6 },
  cameras: {
    shots: [
      { name: 'start', kind: 'stand', from: -99, to: 46, s: 3.4, d: 3.0, h: .62, fov: 24, fov2: 54, near: 9 },
      { name: 'chase', kind: 'ride', from: 46, to: 150, lead: -7.6, x: -.5, z: .95, fov: 46 },
      { name: 'cabin', kind: 'cockpit', from: 150, to: 260, fov: 66 },
      { name: 'right four', kind: 'stand', from: 260, to: 335, s: 312, d: -3.8, h: 1.3, fov: 24, fov2: 48, near: 11 },
      { name: 'first crest', kind: 'stand', from: 335, to: 420, s: 398, d: 3.8, h: .7, fov: 23, fov2: 42, near: 13 },
      { name: 'front', kind: 'ride', from: 420, to: 510, lead: 12.6, lead2: 9, x: 1.4, y: -1.6, z: .46, fov: 30, aim: [0, 1.6, .74] },
      { name: 'side', kind: 'track', from: 510, to: 620, lead: 1.8, lead2: -1.2, d: 4.9, h: .68, fov: 50, aim: [.5, .4, .62] },
      { name: 'jump', kind: 'stand', from: 620, to: 720, s: 704, d: 3.8, h: .6, fov: 23, fov2: 40, near: 13 },
      { name: 'fields', kind: 'drone', from: 720, to: 850, lead: -12.5, lead2: -48, h: 6.5, h2: 24, fov: 58 },
      { name: 'cabin', kind: 'cockpit', from: 850, to: 910, fov: 66 },
      { name: 'third crest', kind: 'stand', from: 910, to: 1000, s: 976, d: -3.8, h: .7, fov: 23, fov2: 42, near: 13 },
      { name: 'wheel', kind: 'clamp', from: 1000, to: 1075, x: 1.66, y: .02, z: .56, fov: 62, aim: [.86, 1.34, .33] },
      { name: 'fourth crest', kind: 'stand', from: 1075, to: 1165, s: 1146, d: 3.8, h: .7, fov: 23, fov2: 42, near: 13 },
      { name: 'rear', kind: 'ride', from: 1165, to: 1270, lead: -8.2, lead2: -7.3, x: .6, y: 2, z: .66, fov: 42, aim: [.1, -1.5, .8] },
      { name: 'cabin', kind: 'cockpit', from: 1270, to: 1320, fov: 66 },
      { name: 'last crest', kind: 'stand', from: 1320, to: 1400, s: 1380, d: -3.8, h: .7, fov: 23, fov2: 42, near: 13 },
      { name: 'last bend', kind: 'stand', from: 1400, to: 1480, s: 1454, d: -3.8, h: 1.3, fov: 24, fov2: 46, near: 11 },
      { name: 'finish', kind: 'stand', from: 1480, to: 1538, s: 1549, d: -3.3, h: 1.5, fov: 20, fov2: 42, near: 14 },
    ],
    stop: { name: 'stop', kind: 'stand', from: 1538, to: 9999, s: 1592, d: 2.7, h: .85, fov: 20, fov2: 34, near: 12 },
  },
  menu: { s: 590, d: .25, steer: .3 }, assets: made('jura'), still: 'ui/still_jura.jpg',
};

/** Trollvei 84 on a day without rain: the same road, files and light, dry tarmac and thinner fog. */
const TROLLVEI_DRY: Stage = {
  ...TROLLVEI, id: 'trollvei-dry', ground: 'dry', film: false, texts: { name: tr('Dry Trollvei', 'Suche Trollvei'), title: TROLLVEI.texts.title, surface: tr('Dry tarmac', 'Suchy asfalt') },
  weather: { ...TROLLVEI.weather, rain: [[0, 0]], fog: [[0, .6], [360, .8], [500, .6], [1604, .6]] },
  still: 'ui/still_trollvei-dry.jpg',
};

/** Trollvei 84 in winter: packed snow on the same road, snowfall where the other one has rain, and the same two holes in the clouds. */
const TROLLVEI_WINTER: Stage = {
  ...TROLLVEI, id: 'trollvei-winter', ground: 'snow', film: false, texts: { name: tr('Snowy Trollvei', 'Zimowe Trollvei'), title: TROLLVEI.texts.title, surface: tr('Packed snow', 'Ubity śnieg') }, usualTime: 90,
  weather: { ...TROLLVEI.weather, rain: [[0, .55], [230, .6], [420, .4], [540, .12], [690, .25], [800, .6], [1040, .5], [1160, .1], [1255, .02], [1604, .02]] },
  air: { ...FILM_AIR, color: [.66, .70, .75] }, still: 'ui/still_trollvei-winter.jpg',
};

/** The first one is the default. */
export const STAGES: readonly Stage[] = [TROLLVEI, NORDSKOG, VINTERHEI, SKYGGEDAL, SALMOPOL, BIEBRZA, JURA, TROLLVEI_DRY, TROLLVEI_WINTER];
export const STAGE: Stage = choose('stage', STAGES);
