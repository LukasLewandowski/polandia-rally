/** The championship: all stages one after the other in one car, and each of them only once. Kept in the browser, so it goes on after the page of the next stage has loaded, or on another day. No page and no game in here: test/cup.test.ts.
 *
 *  A stage counts from the start clock on (begin). Whoever does not arrive, because he leaves it or loads the page again, gets MISSED for it and goes on with the next one: that way nothing can be driven twice, and a browser that crashes does not end the championship. */
import { CARS, type CarModel } from '../content/cars.ts';
import { STAGES, type Stage } from '../content/stages.ts';

/** Seconds for a stage without an arrival; nobody who arrives gets more. */
export const MISSED = 300;
export interface CupRun { time: number; penalties: number; missed: boolean }
export interface Cup { car: CarModel; /** the order in which they are driven */ stages: readonly Stage[]; /** one for each stage that is over */ runs: CupRun[]; /** the next stage has been started and is not over yet */ begun: boolean }

const KEY = 'rally-one.cup', BEST = 'rally-one.cup.best';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const browser = (): Store | null => { try { return typeof localStorage === 'object' ? localStorage : null; } catch { return null; } };
const read = (key: string, at: Store | null): any => { try { return JSON.parse(at?.getItem(key) ?? 'null'); } catch { return null; } };
const write = (key: string, x: unknown, at: Store | null) => { try { at?.setItem(key, JSON.stringify(x)); } catch { /* private window */ } };

const goodRun = (r: any): r is CupRun => Number.isFinite(r?.time) && r.time > 0 && Number.isFinite(r.penalties) && typeof r.missed === 'boolean';
/** The one that is kept; null = there is none, or a stage or the car of it is not in the game any more. */
export function loadCup(at = browser()): Cup | null {
  const o = read(KEY, at), car = CARS.find(c => c.id === o?.car); if (!car || !Array.isArray(o.stages) || !o.stages.length || !Array.isArray(o.runs) || o.runs.length > o.stages.length || !o.runs.every(goodRun)) return null;
  const stages = o.stages.map((id: unknown) => STAGES.find(s => s.id === id)); return stages.every(Boolean) ? { car, stages, runs: o.runs, begun: o.begun === true && o.runs.length < stages.length } : null;
}
const keep = (c: Cup, at: Store | null) => write(KEY, { car: c.car.id, stages: c.stages.map(s => s.id), runs: c.runs, begun: c.begun }, at);
export function newCup(car: CarModel, at = browser()): Cup { const c: Cup = { car, stages: STAGES, runs: [], begun: false }; keep(c, at); return c; }
export function dropCup(at = browser()) { try { at?.removeItem(KEY); } catch { /* private window */ } }

/** The stage that comes next, or that is being driven; null = all are over. */
export const nextOf = (c: Cup): Stage | null => c.stages[c.runs.length] ?? null;
export const totalOf = (c: Cup): number => c.runs.reduce((t, r) => t + r.time, 0);

/** The start clock runs. */
export function begin(c: Cup, at = browser()) { if (c.begun || !nextOf(c)) return; c.begun = true; keep(c, at); }
function over(c: Cup, r: CupRun, at: Store | null) { if (!c.begun) return; c.begun = false; c.runs.push(r); keep(c, at); if (nextOf(c)) return; const best = bestCup(c.car, at, c.stages), t = totalOf(c); if (best === null || t < best) write(BEST, { ...read(BEST, at), [course(c.car, c.stages)]: t }, at); }
/** The finish; time with the penalties in it. */
export const arrive = (c: Cup, time: number, penalties: number, at = browser()) => over(c, { time: Math.min(time, MISSED), penalties, missed: false }, at);
/** Started and not arrived. */
export const miss = (c: Cup, at = browser()) => over(c, { time: MISSED, penalties: 0, missed: true }, at);

/** Totals can only be compared over the same stages: with a stage more in the game a new list of best ones begins. */
const course = (car: CarModel, stages: readonly Stage[]) => `${car.id} ${stages.map(s => s.id).join()}`;
/** Seconds of the best whole championship with a car over these stages. */
export function bestCup(car: CarModel, at = browser(), stages: readonly Stage[] = STAGES): number | null { const t = read(BEST, at)?.[course(car, stages)]; return Number.isFinite(t) && t > 0 ? t : null; }
