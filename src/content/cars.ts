/** The cars, as data. docs/content.md explains every field and how to add one. MODEL is the one that this page drives (choice.ts).
 *
 *  Car space: x to the right, y to the front, z up, metres; the origin lies between the wheels on the ground. Wheels: front left, front right, rear left, rear right. */
import { choose } from './choice.ts';
import type { PartName } from '../damage/types.ts';
import { tr } from './lang.ts';

export type Axles = /** all four wheels */ 'awd' | /** only the rear ones */ 'rwd' | /** only the front ones */ 'fwd';
export type Rgb = readonly [number, number, number];

export interface GripSet {
  /** friction at the design load */
  mu: number;
  /** slip at the peak: along (ratio) and across (tangent of the slip angle) */
  peakX: number; peakY: number;
  /** shape: the higher, the more grip is lost beyond the peak (1.0 none, 1.5 a third) */
  shape: number;
  /** rolling resistance as a share of the load */
  roll: number;
}

/** The car on loose ground: whatever is written here takes the place of the same number on tarmac. `tarmac` is the hard part of such a road (packed earth, polished snow), `dirt` the loose one (stones, loose snow), `soft` what lies beside it (docs/grounds.md). */
export interface Loose {
  tarmac: GripSet; dirt: GripSet; soft: GripSet; brush?: number; rearGrip: number; dig: number; foot: number; room: number; lever: number; feel?: number; sideMost: number; laneMost: number; laneFull: number;
  ai: { side: number; push: number; stop: number; top: number; brake: number; grip: number; most: number; spin: number; lock: number };
}

/** The engine as the ears know it (src/audio/engine.ts). It is made of its cylinders, one firing after the other. */
export interface EngineSound {
  /** which cylinder fires as the 1st, 2nd, … (0 = the first one): as many as the engine has, evenly over two turns. Each has its own exhaust runner; there are five of them in audio.pack */
  order: readonly number[];
  /** how well each cylinder fills, around 1: small differences make the growl */
  trim: readonly number[];
  /** shaking of the block: turns per working cycle (two turns of the crank), strength, phase */
  shake: readonly (readonly [number, number, number])[];
  /** the limiter: seconds without spark, seconds from cut to cut, seconds that it goes on after it was heard of last, revs from which it can work */
  limiter: { cut: number; beat: number; hold: number; from: number };
  /** straight-cut gears: teeth of the wheel of each gear and of reverse, ratio of the final drive */
  teeth: readonly number[]; reverse: number; final: number;
  /** whistle of the turbo at full speed, Hz; 0 = there is none: no flutter and no wastegate either, and the engine is there at once */
  whistle: number;
  /** the turbo as it is heard: revs between which the gas begins to turn it, revs at which it turns fully, seconds until it has caught up */
  spool: { from: number; to: number; full: number; lag: number };
  /** radius of a tyre, m */
  tyreR: number;
}
/** Colours as #rrggbb, for what is cream, red and navy in the pictures of the model; `roof` = the number on the roof, `rims` = the wheels, which stay golden without it. */
export interface Paint { body: string; stripes: string; rear: string; roof: string; rims?: string }
export interface Livery {
  /** start number, one or two digits */ number: number;
  /** null = as the pictures of the model are painted, their number included. Else they are repainted while the page loads (src/render/paint.ts); that fits the pictures of the VARG */ paint: Paint | null;
  /** flakes of paint after a blow, linear colours: body, rear, stripes */ flakes: readonly [Rgb, Rgb, Rgb];
}

export interface CarModel {
  /** ?car=ID, small letters, digits, "-". Best times are kept under it: never change it */
  id: string;
  texts: { /** "WILK": a short word, it is also written on the car */ name: string; /** what it is like to drive, one sentence of at most 70 letters, on its card in the menu */ about: string };
  /** its picture on that card, path in public/assets; docs/content.md says how to take it. Without the file the card shows the colours and the number of the livery */ still: string;
  physics: CarParams;
  hands: HandParams;
  sound: EngineSound;
  /** the ten shift lights: revs above which the first one is on, revs from light to light; where the bar of the display begins */
  lights: { from: number; step: number; bar: number };
  livery: Livery;
  /** the second car of an online race */
  rival: Livery & { paint: Paint };
  /** number plate: the place where the car is registered and the first figures. The start number follows with two digits */ plate: string;
  /** folder in public/assets with the model: the sets exterior, cabin, wheel, driver, under, floor, hurt and pano. What is measured on that model and still stands in the code: see "Another body" in docs/content.md */
  body: { folder: string; /** another body made of the VARG's: src/content/shape.ts bends it. The physics says where axles, nose, tail and sides go, this says the rest */ shape?: BodyShape; /** parts of the VARG that this car does not have, by their names in src/damage/types.ts */ without?: readonly PartName[] };
}
/** All in metres, 0 = as on the VARG. */
export interface BodyShape {
  /** how much higher the front end of the bonnet lies, lamps included */ nose: number;
  /** how much higher the sheet behind the rear window lies */ deck: number;
  /** height of the scoop on the roof against that of the VARG. Below it is a hole in the roof, so it can be flat but not left off */ scoop: number;
  /** lower edge of the front bumper: how much farther it reaches to the front and to each side */ lip: readonly [number, number];
  /** a wing on two struts instead of the spoiler, src/render/wing.ts: place of its front edge, half width, depth, height of the plates at its ends */ wing?: { y: number; z: number; half: number; deep: number; plate: number };
}

/** VARG R4. Mass, springs, dampers, bars, tyre and gear speeds come from the simulation of the film (drive.py, hardpoints.py); what the film did not need (tyre curves, engine, differentials) is chosen to fit them. */
const VARG = {
  // ---- masses. The body swings on the springs, a corner = wheel, hub, brake and half of the links
  bodyMass: 1090, cornerMass: 32,
  /** moments of inertia of the whole car about its centre of mass, kg m²: pitch (about X), roll (about Y), yaw (about Z) */
  Ipitch: 1700, Iroll: 500, Iyaw: 1950,
  /** centre of mass in car space: a little in front of the middle, height above the ground */
  cgY: .05, cgZ: .48,
  wheelbase: 2.46, trackHalf: .78, yFront: 1.23, yRear: -1.23,
  tyreR: .325, tyreW: .205,

  // ---- suspension, per wheel: front, rear
  spring: [34e3, 33e3], damperBump: [1500, 1450], damperRebound: [2900, 2800],
  /** deep in the travel the dampers get harder, by this share, and rubber stops and tyres give back only a part of the push: a car that lands from a jump stays down */
  bumpDeep: 6.5, reboundDeep: 1, stopReturn: .15, tyreReturn: .2,
  /** anti-roll bars, N per metre of difference between left and right */
  bar: [500, 0],
  /** free travel up and down before the rubber stops work, and their stiffness */
  bumpStop: .09, droopStop: .095, bumpRate: 420e3, bumpDamp: 6000, droopRate: 90e3,
  /** tyre as a vertical spring; close to the rim it gets hard */
  tyreRate: 205e3, tyreDamp: 550, rimGap: .085, rimRate: 700e3,
  /** nothing below a wheel pushes harder than this, N */
  loadMax: 34e3,

  // ---- tyres
  /** friction falls with the load: mu · (1 − loadFade · (load / loadRef − 1)) */
  loadRef: 3000, loadFade: .075,
  /** metres that a tyre has to roll until its force follows */
  relaxX: .12, relaxY: .32,
  wheelInertia: 1.15,
  /** grass, moss and mud against a wheel beside the road, N per m/s */
  brush: 48,
  tarmac: { mu: 1.2, peakX: .105, peakY: .170, shape: 1.37, roll: .014 } as GripSet,
  dirt: { mu: .74, peakX: .20, peakY: .26, shape: 1.18, roll: .040 } as GripSet,
  soft: { mu: .60, peakX: .28, peakY: .32, shape: 1.10, roll: .120 } as GripSet,

  /** grip of the rear tyres against the front ones */
  rearGrip: .94,
  /** a wheel that slides through loose ground pushes a wedge of it ahead: braking force that this adds, as a share of the load, for a wheel that stands still. 0 on tarmac */
  dig: 0,

  // ---- what the driver knows about the ground (driver.ts)
  /** how much more slip than on tarmac the left foot allows, and how much further the tail may come round before the hands steer against it */
  foot: 1, room: 1,
  /** how much of what hands and feet do about a handbrake and a key (HANDS.pull) fits the ground, 0 … 1. 0 on gravel and snow: there the tail comes round more slowly, and with a help it would hardly come out (gravel at .5: 20° instead of 27°) */
  lever: 1,
  /** how far the right foot of somebody with keys gives way when the wheels spin, beyond what the help does, 0 … 1. 0 = a key is full throttle. For power that the ground cannot take: with all wheels spinning a car does not steer */
  feel: 0,
  /** side acceleration, in g, that the road can give: for the hands while the tail comes back, the most that following the road may ask for, and what counts as all of it */
  sideMost: .9, laneMost: .5, laneFull: .8,

  // ---- engine: five cylinders, 2.1 litres, turbo
  idle: 1050, limiter: 8180, engineInertia: .17,
  /** revs at which the driver holds the engine on the clutch before the start */
  startRpm: 4700,
  /** full load at full boost, N m, every 1000 rpm from 0; the last value counts for all revs above */
  torque: [0, 110, 175, 270, 372, 408, 400, 368, 318, 210],
  /** share of the torque without boost; 1 = an engine without a turbo */
  noBoost: .50,
  /** the turbo wakes up between these revs, and turns fully at the third */
  turbo: [3000, 5400, 7600],
  /** seconds until the turbo has caught up with the gas: a large one takes longer */
  spool: .20,
  frictionA: 14, frictionB: .0062,

  // ---- drive
  /** which axles the engine turns. centre and frontShare only count with 'awd' */
  axles: 'awd' as Axles,
  /** speed at `topRpm` in the gears from the first one up, as many as there are (up to 6); reverse. m/s */
  top: [11.5, 16.5, 21.6, 27.0, 33.0, 40.0], topReverse: 10.5, topRpm: 8200,
  /** a change of gear, seconds after the lever has moved. up: until the spark comes back, until the dogs let go, until the next gear is in. down: until the next gear is in, until the clutch holds again */
  up: { cut: .078, neutral: .014, gear: .034 }, down: { gear: .085, end: .165 },
  /** the automatic gearbox, rpm. up: next gear above `up`, if that one turns faster than `land`. down: when the lower gear would turn slower than `brake` on the brakes, `power` with the foot down (in a slide `slide` less), `roll` without, and the present one turns slower than `most` */
  auto: { up: 7650, land: 4300, brake: 6900, power: 5300, slide: 700, roll: 4700, most: 6200 },
  /** foot off the throttle: the engine holds the car back by this share more than its friction (race engine, high compression), and the centre differential hands that to the rear axle: share that the front axle gets, and how much of the lock is left.
   * The nose goes down, the rear tyres brake with less load on them, and the car turns in. Not while the brakes work: they have their own balance. */
  coast: { drag: .7, front: .12, lock: .25 },
  /** handbrake: the driver opens the clutch and keeps the engine at the speed that fits the front wheels, at least at `rpm`, at `gas` with the foot down, so there is power when the clutch bites again. Seconds to open and to bite */
  pull: { rpm: 3800, gas: 6600, open: .02, bite: .15 },
  /** losses between crankshaft and wheels */
  efficiency: .88,
  clutchTorque: 760,
  /** share of the torque that goes to the front axle */
  frontShare: .28,
  /** differentials: locking torque without load, share of the axle torque added to it, and what a difference of speed adds (N m per rad/s) */
  centre: { preload: 30, ramp: .10, viscous: 9 }, front: { preload: 15, ramp: .15, viscous: 4 }, rear: { preload: 30, ramp: .30, viscous: 8 },

  // ---- brakes, N m per wheel at full pedal
  brakeFront: 2200, brakeRear: 1750, handbrakeRear: 2800,

  // ---- air: 0.5 · density · area · coefficient
  drag: .56, liftFront: .10, liftRear: .24, airY: .1, airZ: .62,

  // ---- steering
  /** largest angle of the front wheels, rad, and how the steering wheel follows: 9 : 1 around the middle, quicker towards the lock (the hands never leave the rim) */
  steerMax: .60, steerRatio: 9, steerWheelMax: 108,
  /** inner wheel turns further (share of the ideal) */
  ackermann: .35,

  /** body for collisions: half width, nose, tail (car space) */
  halfW: .89, nose: 2.0, tail: -1.83,

  /** the driver made of code (ai.ts). Side, forward and braking acceleration that he dares to use, m/s², and his highest speed, m/s; what he believes about the car: forward acceleration at full throttle below 20 m/s, and above it power / mass, W/kg (for his plan and for his foot), mass in kg, braking at full pedal, m/s²; grip that he counts on (g), the most side acceleration that he asks for (m/s²), wheelspin and locking that he allows */
  ai: { side: 7.2, push: 5.0, stop: 7.5, top: 33.6, first: 8, plan: 175, power: 165, mass: 1200, brake: 14, grip: 1.22, most: 13, spin: .14, lock: .16 },

  /** gravel, mud and snow. Loose ground has its best grip at far more slip, and past it hardly any is lost (shape near 1): the car lets go early and gently, and a slide can be held */
  on: {
    gravel: {
      tarmac: { mu: .89, peakX: .17, peakY: .235, shape: 1.20, roll: .022 }, dirt: { mu: .82, peakX: .27, peakY: .32, shape: 1.07, roll: .046 }, soft: { mu: .64, peakX: .30, peakY: .34, shape: 1.06, roll: .125 },
      rearGrip: .99, dig: .10, foot: 1.3, room: 1.25, lever: 0, sideMost: .82, laneMost: .48, laneFull: .74, ai: { side: 5.8, push: 4.6, stop: 5.6, top: 31.5, brake: 10.5, grip: .86, most: 9.6, spin: .26, lock: .34 },
    },
    mud: {
      tarmac: { mu: .70, peakX: .21, peakY: .27, shape: 1.13, roll: .034 }, dirt: { mu: .64, peakX: .30, peakY: .34, shape: 1.05, roll: .070 }, soft: { mu: .56, peakX: .32, peakY: .36, shape: 1.05, roll: .13 },
      rearGrip: .99, dig: .12, foot: 1.35, room: 1.3, lever: 0, sideMost: .66, laneMost: .44, laneFull: .67, ai: { side: 4.7, push: 3.9, stop: 4.4, top: 29.5, brake: 8.4, grip: .69, most: 7.6, spin: .24, lock: .31 },
    },
    snow: {
      tarmac: { mu: .55, peakX: .14, peakY: .215, shape: 1.16, roll: .017 }, dirt: { mu: .60, peakX: .28, peakY: .33, shape: 1.05, roll: .042 }, soft: { mu: .58, peakX: .32, peakY: .36, shape: 1.04, roll: .085 }, brush: 38,
      rearGrip: 1, dig: .03, foot: 1.4, room: 1.3, lever: 0, sideMost: .54, laneMost: .40, laneFull: .60, ai: { side: 4.0, push: 3.4, stop: 3.6, top: 28.5, brake: 7.0, grip: .56, most: 6.2, spin: .20, lock: .26 },
    },
  } as Record<'gravel' | 'mud' | 'snow', Loose>,
};
/** The numbers of a car. For another one: { ...VARG, bodyMass: 980, … } */
export type CarParams = typeof VARG;

/** Hands and feet of the driver, see driver.ts. "help" below is the steering help of the settings, 0 … 1. */
const VARG_HANDS = {
  // ---- a key becomes a turn of the hands: seconds from nothing to full (slow and fast car), back to nothing, from one side to the other (per half)
  press: .19, pressFast: .15, release: .10, over: .10,
  /** full key: slip of the front tyres, as a share of their best slip */
  slip: 1.25,
  /** tail out: from this slip angle of the rear axle on (rad; less help allows more, a key into the slide too) the hands steer against it, rad per rad */
  catchFrom: .12, catchFree: .11, dare: .23, catch: .55, catchHelp: .3,
  /** a key against the slide, or none any more, brings the tail back within about so many seconds. Shares of the side force of the front tyres: against the push of the rear ones, per rad/s of wrong turning speed, and the most that helps the tail back while no key is pressed */
  back: .8, hold: .9, meet: 1.8, push: .75,
  /** without a key the hands calm the turning of the car, rad per rad/s, and what the help adds */
  calm: .12, calmHelp: 1.1,
  /** the car follows the road by itself a little while no key is pressed: share of the side force that the road needs; the hands turn the car back to the road at most as fast as with so many g */
  road: .95, lane: 2,
  /** fastest movement of the front wheels, rad/s, and how directly they follow, s */
  rate: 4.6, lag: .024,
  /** how much of the wheelspin the help takes away, and how much less while a steering key is pressed; how much more a rear wheel may lock then. A stab of the brake lets the tail come round; a foot that stays on the brake for longer than `stab` seconds does not: `sure` = how much of `dare` it takes away */
  spinHelp: .8, spinTurn: .85, lockTurn: .5, stab: .3, sure: 1,
  /** brake and key together: share of the side force that braking takes from the rear tyres and that they get back, so that the tail stays behind the car, and how hard the hands hold the car at the turning speed that the road can carry, rad per rad/s. All times what the steering help gives (.65 at .5), at most 1 */
  cling: 1.2, steady: .8,
  /** handbrake and key. While it is up the left foot brakes the front wheels too (`touch`) and the tail comes out. For `after` seconds from then on, as long as the key stays down: `cling` and `steady` as above, and the right foot waits with so much of the throttle until the car has come round */
  pull: { touch: 1, bite: 1.5, after: 2, cling: .8, steady: .25, wait: 1 },
  // ---- pedals: seconds from nothing to full and back
  gas: .12, gasOff: .06, brake: .12, brakeOff: .06,
};
export type HandParams = typeof VARG_HANDS;

/** In the game it is called WILK, the wolf, and is red with number 5; in RallyBench it is the VARG R4, cream with number 84. */
export const VARG_R4: CarModel = {
  id: 'varg-r4',
  texts: { name: 'WILK', about: tr('Pulls out of every corner, and with the foot down the tail helps to turn.', 'Wyciąga z każdego zakrętu, a na gazie tył pomaga skręcać.') }, still: 'ui/car_varg-r4.jpg',
  physics: VARG, hands: VARG_HANDS,
  // firing order 1-2-4-5-3
  sound: { order: [0, 1, 3, 4, 2], trim: [1.00, .94, 1.06, .96, 1.04], shake: [[2, .9, .4], [4, .8, 1.9], [1, .35, 0], [3, .25, 2]], limiter: { cut: .028, beat: .046, hold: .11, from: 7800 }, teeth: [37, 34, 31, 29, 27, 25], reverse: 40, final: 4.89, whistle: 9300, spool: { from: 4200, to: 6200, full: 7600, lag: .22 }, tyreR: .325 },
  lights: { from: 5200, step: 260, bar: 2000 },
  livery: { number: 5, paint: { body: '#b3161c', stripes: '#ece6d6', rear: '#1a1f33', roof: '#ece6d6' }, flakes: [[.451, .008, .0116], [.0103, .0137, .0331], [.838, .791, .672]] },
  rival: { number: 17, paint: { body: '#0f4a31', stripes: '#e8e2cf', rear: '#d9a51e', roof: '#0f4a31' }, flakes: [[.0036, .050, .0225], [.45, .245, .010], [.52, .49, .405]] },
  plate: 'CG 400',
  body: { folder: 'car' },
};

// ------------------------------------------------------------------------------------------------ REV, the fox: LIS
/** Another car on gravel, mud and snow, out of the VARG's numbers: `grip` times its grip, its own balance (`rear`, as rearGrip) and what its computer driver dares there. Mud follows from gravel, but for what stands in `mud`. */
type Dares = Partial<Loose['ai']>;
const loose = (gravel: { grip: number; rear: number; ai: Dares } & Partial<Omit<Loose, 'ai'>>, snow: typeof gravel, mud: Dares = {}): Record<'gravel' | 'mud' | 'snow', Loose> => {
  const on = (base: Loose, { grip, rear, ai, ...more }: typeof gravel): Loose => ({ ...base, tarmac: { ...base.tarmac, mu: base.tarmac.mu * grip }, dirt: { ...base.dirt, mu: base.dirt.mu * grip }, soft: { ...base.soft, mu: base.soft.mu * grip }, rearGrip: rear, ...more, ai: { ...base.ai, ...ai } });
  const ai: Dares = {}, { gravel: g, mud: m } = VARG.on; for (const k of Object.keys(gravel.ai) as (keyof Dares)[]) ai[k] = gravel.ai[k]! * m.ai[k] / g.ai[k];
  return { gravel: on(g, gravel), mud: on(m, { ...gravel, ai: { ...ai, ...mud } }), snow: on(VARG.on.snow, snow) };
};

/** Front-wheel drive, 1.6 litres without a turbo, about 140 hp, 820 kg. Slow on the straight, quick in the narrow: the engine lies on the driven wheels, the tail is light and stiff. With the foot down the front tyres have too much to do and it pushes wide; off the throttle it tucks in. */
const REV: CarParams = {
  ...VARG,
  // short and narrow
  wheelbase: 2.28, trackHalf: .74, yFront: 1.16, yRear: -1.12, tyreR: .305, tyreW: .175, halfW: .845, nose: 1.89, tail: -1.75,
  bodyMass: 716, cornerMass: 26, Ipitch: 1060, Iroll: 325, Iyaw: 1180, cgY: .20, cgZ: .46,
  spring: [25e3, 21e3], damperBump: [1150, 900], damperRebound: [2200, 1800], bar: [0, 9000], bumpRate: 300e3, bumpDamp: 4400, droopRate: 65e3,
  tyreRate: 180e3, tyreDamp: 480, rimRate: 600e3, loadMax: 28e3, loadRef: 2200, loadFade: .07, wheelInertia: .85, rearGrip: .87, tarmac: { ...VARG.tarmac, mu: 1.24 },
  // four cylinders that want revs
  idle: 1100, limiter: 7950, engineInertia: .10, startRpm: 4600, torque: [0, 68, 96, 116, 130, 143, 148, 141, 122, 90], noBoost: 1, frictionA: 9, frictionB: .0042,
  axles: 'fwd', top: [11.6, 17.0, 22.8, 29.0, 36.0], topReverse: 10, topRpm: 7800,
  up: { cut: .085, neutral: .016, gear: .040 }, down: { gear: .090, end: .170 }, auto: { up: 7450, land: 4300, brake: 6600, power: 5000, slide: 500, roll: 4500, most: 6000 },
  coast: { drag: 0, front: 1, lock: 1 }, clutchTorque: 320, front: { preload: 25, ramp: .22, viscous: 5 }, rear: { preload: 0, ramp: 0, viscous: 0 },
  brakeFront: 1650, brakeRear: 820, handbrakeRear: 2000, drag: .48, liftFront: .10, liftRear: .20,
  ai: { side: 7.6, push: 3.5, stop: 8.0, top: 32, first: 4.6, plan: 100, power: 100, mass: 820, brake: 13.5, grip: 1.22, most: 13, spin: .14, lock: .16 },
  on: loose({ grip: 1.02, rear: .93, ai: { side: 6.0, push: 3.2, stop: 5.8, top: 30.5 } }, { grip: 1.04, rear: .95, ai: { side: 4.15, push: 2.4, stop: 3.8, top: 27 } }),
};
const REV_1600: CarModel = {
  id: 'rev',
  texts: { name: 'LIS', about: tr('Slow on the straight, quick in the narrow. Off the throttle it tucks in.', 'Wolny na prostej, szybki w ciasnym. Odpuść gaz, a zacieśni zakręt.') }, still: 'ui/car_rev.jpg',
  physics: REV, hands: VARG_HANDS,
  // 1-3-4-2, a firing every half turn: the plain hard note of a four. It shakes twice per turn, as every four in line does
  sound: { order: [0, 2, 3, 1], trim: [1.00, .97, 1.03, .99], shake: [[4, 1.15, .4], [8, .45, 1.3], [2, .30, 0]], limiter: { cut: .030, beat: .054, hold: .11, from: 7650 }, teeth: [38, 35, 32, 29, 27], reverse: 41, final: 4.4, whistle: 0, spool: { from: 0, to: 1, full: 1, lag: 1 }, tyreR: .305 },
  lights: { from: 5000, step: 260, bar: 2000 },
  livery: { number: 27, paint: { body: '#f2b90f', stripes: '#17181a', rear: '#17181a', roof: '#f2b90f', rims: '#e9e7e0' }, flakes: [[.888, .485, .0048], [.0086, .0092, .0103], [.0086, .0092, .0103]] },
  rival: { number: 72, paint: { body: '#8fb9d6', stripes: '#17181a', rear: '#17181a', roof: '#8fb9d6' }, flakes: [[.274, .485, .672], [.0086, .0092, .0103], [.0086, .0092, .0103]] },
  plate: 'CSW 160',
  body: { folder: 'car', shape: { nose: .02, deck: 0, scoop: .35, lip: [0, 0] }, without: ['spoiler', 'pod'] },
};

// ------------------------------------------------------------------------------------------------ ELG, the moose: ŁOŚ
/** Rear-wheel drive, straight six, 2.8 litres without a turbo, about 230 hp, 1180 kg. Long and calm; the foot decides how far the tail hangs out, and it stays there. */
const ELG: CarParams = {
  ...VARG,
  // the front axle far in front of the driver, a boot behind the rear one
  wheelbase: 2.76, trackHalf: .75, yFront: 1.46, yRear: -1.30, tyreR: .325, tyreW: .195, halfW: .86, nose: 2.30, tail: -2.22,
  bodyMass: 1044, cornerMass: 34, Ipitch: 1850, Iroll: 490, Iyaw: 2450, cgY: .13, cgZ: .49,
  spring: [32e3, 29e3], damperBump: [1450, 1300], damperRebound: [2800, 2500], bar: [4500, 0], wheelInertia: 1.2, rearGrip: .93, tarmac: { ...VARG.tarmac, mu: 1.175, shape: 1.28 }, loadRef: 2900,
  idle: 900, limiter: 7250, engineInertia: .21, startRpm: 3900, torque: [0, 150, 202, 234, 256, 266, 257, 234, 190, 140], noBoost: 1, frictionA: 15, frictionB: .0060,
  axles: 'rwd', top: [12.8, 19.2, 26.2, 34.0, 43.0], topReverse: 11, topRpm: 7100,
  up: { cut: .100, neutral: .020, gear: .050 }, down: { gear: .100, end: .190 }, auto: { up: 6750, land: 3700, brake: 5900, power: 4400, slide: 700, roll: 3900, most: 5500 },
  coast: { drag: .35, front: 0, lock: 1 }, clutchTorque: 560, front: { preload: 0, ramp: 0, viscous: 0 }, rear: { preload: 45, ramp: .38, viscous: 9 },
  brakeFront: 2250, brakeRear: 1500, handbrakeRear: 2700, drag: .54, liftFront: .10, liftRear: .20,
  ai: { side: 6.9, push: 4.0, stop: 7.4, top: 33.5, first: 5, plan: 125, power: 125, mass: 1180, brake: 13.5, grip: 1.22, most: 13, spin: .14, lock: .16 },
  on: loose({ grip: .98, rear: 1.04, feel: .9, ai: { side: 5.5, push: 3.4, stop: 5.4, top: 30.5 } }, { grip: .98, rear: 1.05, feel: .9, ai: { side: 3.8, push: 2.3, stop: 3.6, top: 27 } }),
};
const ELG_28: CarModel = {
  id: 'elg',
  texts: { name: 'ŁOŚ', about: tr('Long and calm. The foot decides how far the tail hangs out.', 'Długi i spokojny. To noga decyduje, jak daleko wyjdzie tył.') }, still: 'ui/car_elg.jpg',
  physics: ELG, hands: { ...VARG_HANDS },
  // 1-5-3-6-2-4, a firing every third of a turn, and a block that hardly shakes: a six sings
  sound: { order: [0, 4, 2, 5, 1, 3], trim: [1.00, .985, 1.015, .99, 1.01, 1.00], shake: [[6, .30, .4], [3, .22, 1.1], [12, .12, 0]], limiter: { cut: .034, beat: .064, hold: .12, from: 6950 }, teeth: [36, 32, 29, 27, 25], reverse: 39, final: 3.9, whistle: 0, spool: { from: 0, to: 1, full: 1, lag: 1 }, tyreR: .325 },
  lights: { from: 4600, step: 230, bar: 1500 },
  livery: { number: 9, paint: { body: '#eeebe2', stripes: '#e4570c', rear: '#e4570c', roof: '#eeebe2', rims: '#8d9096' }, flakes: [[.855, .831, .761], [.776, .095, .0037], [.776, .095, .0037]] },
  rival: { number: 19, paint: { body: '#3b4f3a', stripes: '#e8dcb8', rear: '#e8dcb8', roof: '#3b4f3a' }, flakes: [[.044, .078, .042], [.807, .716, .479], [.807, .716, .479]] },
  plate: 'PO 280',
  body: { folder: 'car', shape: { nose: .05, deck: .02, scoop: .35, lip: [0, 0] }, without: ['spoiler'] },
};

// ------------------------------------------------------------------------------------------------ JERV, the lynx: RYŚ
/** Four driven wheels, a small engine with a huge turbo, about 480 hp, 960 kg, wings. Below 4000 rpm there is hardly an engine; then the turbo has caught up and everything comes at once. The wings press it down, the more the faster it goes. */
const WOLVERINE: CarParams = {
  ...VARG,
  // hardly longer than wide
  wheelbase: 2.30, trackHalf: .84, yFront: 1.17, yRear: -1.13, tyreR: .33, tyreW: .245, halfW: .965, nose: 1.94, tail: -1.75,
  bodyMass: 824, cornerMass: 34, Ipitch: 1250, Iroll: 390, Iyaw: 1400, cgY: .02, cgZ: .45,
  spring: [33e3, 33e3], damperBump: [1450, 1450], damperRebound: [2800, 2800], bar: [0, 9000], loadRef: 2500, rearGrip: .985, wheelInertia: 1.2, tarmac: { ...VARG.tarmac, mu: 1.4 },
  idle: 1250, limiter: 8380, engineInertia: .13, startRpm: 6300, torque: [0, 150, 190, 205, 265, 430, 505, 484, 428, 300], noBoost: .34, turbo: [3900, 5600, 8000], spool: .36, frictionA: 12, frictionB: .0058,
  top: [12.6, 18.4, 24.6, 31.2, 38.4, 46.5], topReverse: 11, topRpm: 8300,
  auto: { up: 7950, land: 5200, brake: 7100, power: 6100, slide: 500, roll: 4900, most: 6900 }, pull: { ...VARG.pull, rpm: 4600, gas: 7200 },
  frontShare: .42, centre: { preload: 40, ramp: .16, viscous: 14 }, clutchTorque: 900, brakeFront: 2050, brakeRear: 1700, drag: .84, liftFront: -.42, liftRear: -.62, airZ: .70,
  ai: { side: 7.6, push: 5.6, stop: 7.9, top: 36, first: 8.5, plan: 240, power: 260, mass: 960, brake: 14.5, grip: 1.22, most: 13, spin: .14, lock: .16 },
  // 480 hp are more than loose ground can take: with a key at full throttle all four wheels spin and nothing steers any more, so the foot gives way
  on: loose({ grip: 1.06, rear: 1.08, feel: .5, foot: 1.15, ai: { side: 5.6, push: 5.0, stop: 5.6, top: 32 } }, { grip: 1.06, rear: 1.04, feel: .8, room: 1, foot: 1, ai: { side: 4.2, push: 3.6, stop: 3.8, top: 29.5 } }, { side: 4.95, stop: 4.6 }),
};
const JERV: CarModel = {
  id: 'jerv',
  texts: { name: 'RYŚ', about: tr('Hardly an engine below 4000 rpm, then everything at once.', 'Poniżej 4000 obrotów prawie nic, a potem wszystko naraz.') }, still: 'ui/car_jerv.jpg',
  physics: WOLVERINE, hands: VARG_HANDS,
  // four cylinders again, but uneven, rough and choked by the turbo, which whistles lower than that of the VARG because its wheel is larger
  sound: { order: [0, 2, 3, 1], trim: [1.06, .93, 1.05, .96], shake: [[4, 1.35, .4], [2, .70, 1.6], [8, .5, .2], [1, .30, 2]], limiter: { cut: .040, beat: .066, hold: .12, from: 8050 }, teeth: [38, 35, 32, 30, 28, 26], reverse: 41, final: 5.1, whistle: 7400, spool: { from: 4000, to: 6000, full: 8000, lag: .38 }, tyreR: .33 },
  lights: { from: 5600, step: 250, bar: 2500 },
  livery: { number: 1, paint: { body: '#174a9c', stripes: '#e0a92e', rear: '#0d2f6b', roof: '#e0a92e', rims: '#dfa01c' }, flakes: [[.0086, .069, .333], [.004, .028, .147], [.745, .397, .027]] },
  rival: { number: 11, paint: { body: '#a31621', stripes: '#e8e2cf', rear: '#4c0a10', roof: '#e8e2cf' }, flakes: [[.366, .008, .0152], [.072, .003, .0052], [.807, .76, .624]] },
  plate: 'WA 480',
  body: { folder: 'car', shape: { nose: -.03, deck: 0, scoop: 1.3, lip: [.10, .05], wing: { y: -1.66, z: 1.49, half: .80, deep: .34, plate: .27 } }, without: ['spoiler', 'pod'] },
};

/** The first one is the default. */
export const CARS: readonly CarModel[] = [VARG_R4, REV_1600, ELG_28, JERV];
export const MODEL: CarModel = choose('car', CARS);
