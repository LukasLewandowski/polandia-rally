/** The stages, as data. docs/content.md explains every field and how to add one. STAGE is the one that this page drives (choice.ts).
 *
 *  Metres, seconds, degrees where a person writes them. s = metres along the centre line, d = metres to the right of it, z up. */
import type { Shot } from '../game/cameras.ts';
import type { CameraMode } from '../types.ts';
import { choose } from './choice.ts';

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
    /** on the yellow sign: name (up to 8 letters) and kilometre; together the title of the menu */ name: string; km: string;
    /** "SS7" in the boxes of the paper forms */ number: string;
    /** "Special stage 7" */ title: string;
    /** "Wet tarmac" */ surface: string;
  };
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
  id: 'trollvei',
  texts: { name: 'Trollvei', km: '84', number: 'SS7', title: 'Special stage 7', surface: 'Wet tarmac' },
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
  ...MADE, id: 'nordskog', texts: { name: 'Nordskog', km: '85', number: 'SS8', title: 'Special stage 8', surface: 'Wet tarmac' }, planes: [START, { x: 78.800430, y: 1544.246698, tx: -.2280436918, ty: .9736508998 }], usualTime: 66,
  proof: [[640, 0, 26], [330, .5, 26]], warmUp: [[20, 'cockpit'], [380, 'cockpit'], [700, 'chase'], [900, 'trackside'], [1050, 'cockpit'], [1300, 'trackside'], [60, 'trackside']],
  weather: { sun: [[840, 0], [900, .8], [960, 1], [1130, 1], [1220, 0]], rain: [[0, .35], [260, .55], [700, .4], [860, .15], [1200, .1], [1400, .35], [1604, .4]], fog: [[0, 1.2], [500, 1], [1604, 1.1]], sky: [[0, 1]], haze: [[0, .8]], wind: [2.2, 1.1] },
  suns: [{ from: -Infinity, azimuth: -38, elevation: 10, color: [3.4, 3.4 * .76, 3.4 * .50], evening: false }],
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
  menu: { s: 905, d: .25, steer: .3 }, assets: made('nordskog'), still: 'ui/still.avif',
};

/** The first one is the default. */
export const STAGES: readonly Stage[] = [TROLLVEI, NORDSKOG];
export const STAGE: Stage = choose('stage', STAGES);
