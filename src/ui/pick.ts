/** The choice of stage and car: what the page "Stage and car" (pickpage.ts) knows and does, without anything that can be seen. Runs in Node too: test/pick.test.ts. */
import { CARS, MODEL, type CarModel } from '../content/cars.ts';
import { runKeyOf } from '../content/keys.ts';
import { STAGE, STAGES, type Stage } from '../content/stages.ts';
import { GROUND, type GroundKind } from '../world/grounds.ts';
import type { Nav } from './widgets';
import { tr } from '../content/lang.ts';

export type Row = 'stage' | 'car';

/** Two rows, one entry of each is chosen. Nothing outside changes before somebody drives: whoever goes back has changed nothing. */
export class Pick {
  /** the row that left and right move in */ row: Row = 'stage'; readonly stages: readonly Stage[]; readonly cars: readonly CarModel[]; private at: Record<Row, number>; private readonly was: Record<Row, number>;
  constructor(stages: readonly Stage[] = STAGES, cars: readonly CarModel[] = CARS, stage: Stage = STAGE, car: CarModel = MODEL) { this.stages = stages; this.cars = cars; this.was = { stage: Math.max(0, stages.indexOf(stage)), car: Math.max(0, cars.indexOf(car)) }; this.at = { ...this.was }; }
  get stage() { return this.stages[this.at.stage]; }
  get car() { return this.cars[this.at.car]; }
  index(row: Row) { return this.at[row]; }
  /** Still what this page drives: it can start at once, else another page has to be loaded. */
  get same() { return this.at.stage === this.was.stage && this.at.car === this.was.car; }
  take(row: Row, i: number) { this.row = row; this.at[row] = Math.min(Math.max(i, 0), (row === 'stage' ? this.stages : this.cars).length - 1); }
  /** Up and down change the row, left and right the entry; both stop at the ends, as the cards lie beside each other and not in a ring. false = this key means something else. */
  nav(n: Nav): boolean {
    if (n === 'up') this.row = 'stage'; else if (n === 'down') this.row = 'car'; else if (n === 'left' || n === 'right') this.take(this.row, this.at[this.row] + (n === 'left' ? -1 : 1)); else return false; return true;
  }
}

/** The ground of a stage as it would be driven from here: ?ground= in the address counts for the stage of this page only (addressOf). */
export const groundFor = (stage: Stage): GroundKind => (stage === STAGE ? GROUND : stage.ground);
/** Seconds of the best run with this car, as the game keeps it (src/game/tape.ts); null = nobody has arrived yet. */
export function bestOf(stage: Stage, car: CarModel, read: (key: string) => string | null = k => localStorage.getItem(k)): number | null { try { const t = JSON.parse(read(runKeyOf('best', stage, car, groundFor(stage))) ?? 'null')?.time; return Number.isFinite(t) && t > 0 ? t : null; } catch { return null; } }

/** What the card says about a car, worked out from its physics: hp = the best of the torque curve at full boost, to the next ten; kg = body and four corners; front, rear = the axles that the engine turns. */
export function factsOf({ physics: p }: CarModel): { hp: number; kg: number; front: boolean; rear: boolean; drive: string } {
  let watts = 0; for (let rpm = 1000; rpm <= p.limiter; rpm += 50) { const q = Math.min(rpm / 1000, p.torque.length - 1.001), i = Math.floor(q); watts = Math.max(watts, (p.torque[i] + (p.torque[i + 1] - p.torque[i]) * (q - i)) * rpm * Math.PI / 30); }
  return { hp: Math.round(watts / 7354.99) * 10, kg: Math.round(p.bodyMass + 4 * p.cornerMass), front: p.axles !== 'rwd', rear: p.axles !== 'fwd', drive: { awd: tr('Four wheels', '4×4'), rwd: tr('Rear wheels', 'Na tył'), fwd: tr('Front wheels', 'Na przód') }[p.axles] };
}
