/** The cars, as data. docs/content.md explains every field and how to add one. MODEL is the one that this page drives (choice.ts).
 *
 *  Car space: x to the right, y to the front, z up, metres; the origin lies between the wheels on the ground. Wheels: front left, front right, rear left, rear right. */
import { choose } from './choice.ts';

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
  tarmac: GripSet; dirt: GripSet; soft: GripSet; brush?: number; rearGrip: number; dig: number; foot: number; room: number; sideMost: number; laneMost: number; laneFull: number;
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
  /** whistle of the turbo at full speed, Hz; 0 = there is none, and no flutter */
  whistle: number;
  /** radius of a tyre, m */
  tyreR: number;
}
/** Colours as #rrggbb, for what is cream, red and navy in the pictures of the model; `roof` = the number on the roof. */
export interface Paint { body: string; stripes: string; rear: string; roof: string }
export interface Livery {
  /** start number, two digits */ number: number;
  /** null = as the pictures of the model are painted, their number included. Else they are repainted while the page loads (src/render/paint.ts); that fits the pictures of the VARG */ paint: Paint | null;
  /** flakes of paint after a blow, linear colours: body, rear, stripes */ flakes: readonly [Rgb, Rgb, Rgb];
}

export interface CarModel {
  /** ?car=ID, small letters, digits, "-". Best times are kept under it: never change it */
  id: string;
  texts: { /** "VARG R4" */ name: string };
  physics: CarParams;
  hands: HandParams;
  sound: EngineSound;
  /** the ten shift lights: revs above which the first one is on, revs from light to light; where the bar of the display begins */
  lights: { from: number; step: number; bar: number };
  livery: Livery;
  /** the second car of an online race */
  rival: Livery & { paint: Paint };
  /** folder in public/assets with the model: the sets exterior, cabin, wheel, driver, under, floor, hurt and pano. What is measured on that model and still stands in the code: see "Another body" in docs/content.md */
  body: { folder: string };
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
  tarmac: { mu: .95, peakX: .105, peakY: .170, shape: 1.37, roll: .014 } as GripSet,
  dirt: { mu: .74, peakX: .20, peakY: .26, shape: 1.18, roll: .040 } as GripSet,
  soft: { mu: .60, peakX: .28, peakY: .32, shape: 1.10, roll: .120 } as GripSet,

  /** grip of the rear tyres against the front ones */
  rearGrip: .94,
  /** a wheel that slides through loose ground pushes a wedge of it ahead: braking force that this adds, as a share of the load, for a wheel that stands still. 0 on tarmac */
  dig: 0,

  // ---- what the driver knows about the ground (driver.ts)
  /** how much more slip than on tarmac the left foot allows, and how much further the tail may come round before the hands steer against it */
  foot: 1, room: 1,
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
  ai: { side: 6.1, push: 5.0, stop: 6.4, top: 33.6, first: 8, plan: 175, power: 165, mass: 1200, brake: 11.5, grip: .97, most: 10.5, spin: .14, lock: .16 },

  /** gravel and snow. Loose ground has its best grip at far more slip, and past it hardly any is lost (shape near 1): the car lets go early and gently, and a slide can be held */
  on: {
    gravel: {
      tarmac: { mu: .74, peakX: .17, peakY: .235, shape: 1.20, roll: .022 }, dirt: { mu: .68, peakX: .27, peakY: .32, shape: 1.07, roll: .046 }, soft: { mu: .56, peakX: .30, peakY: .34, shape: 1.06, roll: .125 },
      rearGrip: .99, dig: .10, foot: 1.3, room: 1.25, sideMost: .68, laneMost: .40, laneFull: .62, ai: { side: 5.0, push: 4.2, stop: 4.8, top: 31, brake: 8.8, grip: .72, most: 8, spin: .26, lock: .34 },
    },
    snow: {
      tarmac: { mu: .46, peakX: .14, peakY: .215, shape: 1.16, roll: .017 }, dirt: { mu: .50, peakX: .28, peakY: .33, shape: 1.05, roll: .042 }, soft: { mu: .50, peakX: .32, peakY: .36, shape: 1.04, roll: .085 }, brush: 38,
      rearGrip: 1, dig: .03, foot: 1.4, room: 1.3, sideMost: .45, laneMost: .33, laneFull: .50, ai: { side: 3.35, push: 2.9, stop: 3.0, top: 27.5, brake: 5.8, grip: .47, most: 5.2, spin: .20, lock: .26 },
    },
  } as Record<'gravel' | 'snow', Loose>,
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
  // ---- pedals: seconds from nothing to full and back
  gas: .12, gasOff: .06, brake: .12, brakeOff: .06,
};
export type HandParams = typeof VARG_HANDS;

const VARG_R4: CarModel = {
  id: 'varg-r4',
  texts: { name: 'VARG R4' },
  physics: VARG, hands: VARG_HANDS,
  // firing order 1-2-4-5-3
  sound: { order: [0, 1, 3, 4, 2], trim: [1.00, .94, 1.06, .96, 1.04], shake: [[2, .9, .4], [4, .8, 1.9], [1, .35, 0], [3, .25, 2]], limiter: { cut: .028, beat: .046, hold: .11, from: 7800 }, teeth: [37, 34, 31, 29, 27, 25], reverse: 40, final: 4.89, whistle: 9300, tyreR: .325 },
  lights: { from: 5200, step: 260, bar: 2000 },
  livery: { number: 84, paint: null, flakes: [[.50, .495, .475], [.014, .018, .060], [.27, .011, .013]] },
  rival: { number: 17, paint: { body: '#0f4a31', stripes: '#e8e2cf', rear: '#d9a51e', roof: '#0f4a31' }, flakes: [[.0036, .050, .0225], [.45, .245, .010], [.52, .49, .405]] },
  body: { folder: 'car' },
};

/** The first one is the default. */
export const CARS: readonly CarModel[] = [VARG_R4];
export const MODEL: CarModel = choose('car', CARS);
