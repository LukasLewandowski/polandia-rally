/** Numbers of the physics: its clock, and those of the car and the hands that this page drives. The numbers themselves stand in src/content/cars.ts. */
import { MODEL, type CarParams, type GripSet, type HandParams } from '../content/cars.ts';
export type { CarParams, GripSet, HandParams };

export const G = 9.81;
/** Physics steps per second. */
export const HZ = 480;
export const DT = 1 / HZ;

/** The car (src/content/cars.ts). */
export const CAR: CarParams = MODEL.physics;
const onLoose = (kind: 'gravel' | 'mud' | 'snow'): CarParams => ({ ...CAR, ...CAR.on[kind], ai: { ...CAR.ai, ...CAR.on[kind].ai } }), GRAVEL_CAR = onLoose('gravel'), MUD_CAR = onLoose('mud'), SNOW_CAR = onLoose('snow');
/** Dry tarmac: the same tyres hold a little more. A car that goes round bends faster also lets its driver turn in further. */
const DRY = 1.08, more = (g: GripSet): GripSet => ({ ...g, mu: g.mu * DRY }), DRY_CAR: CarParams = { ...CAR, tarmac: more(CAR.tarmac), dirt: more(CAR.dirt), sideMost: CAR.sideMost * DRY, laneMost: CAR.laneMost * DRY, laneFull: CAR.laneFull * DRY, ai: { ...CAR.ai, side: CAR.ai.side * DRY, stop: CAR.ai.stop * DRY, grip: CAR.ai.grip * DRY } };
/** The car on a ground (src/world/grounds.ts). Whatever has no ground (the endless plane of the tests) is tarmac. */
export const carOn = (ground: unknown): CarParams => ground === 'gravel' ? GRAVEL_CAR : ground === 'mud' ? MUD_CAR : ground === 'snow' ? SNOW_CAR : ground === 'dry' ? DRY_CAR : CAR;
/** Hands and feet of the driver, see driver.ts. */
export const HANDS: HandParams = MODEL.hands;

/** Steering wheel in degrees for an angle of the front wheels, and back. */
export function wheelDegrees(steer: number, p: CarParams = CAR): number {
  const x = Math.min(1, Math.abs(steer) / p.steerMax), k = p.steerRatio * (p.steerMax * 180 / Math.PI) / p.steerWheelMax;
  return Math.sign(steer) * p.steerWheelMax * (1 - (1 - x) ** k);
}
