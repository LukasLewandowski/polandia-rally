/** The camera that the player drives with, kept in the browser: every stage is a page of its own, and the choice should not have to be made again. No page and no game in here: test/seat.test.ts. */
export const SEATS = ['cockpit', 'driver', 'bonnet', 'chase', 'far'] as const;
/** In the order of the key. 'cockpit' = the camera of the film behind the driver's shoulder, 'driver' = his own eyes, 'far' = the chase camera from farther away */
export type Seat = typeof SEATS[number];
/** the camera of somebody who has not chosen one yet */
export const START: Seat = 'driver';

const KEY = 'rally-one.camera';
type Store = Pick<Storage, 'getItem' | 'setItem'>;
const browser = (): Store | null => { try { return typeof localStorage === 'object' ? localStorage : null; } catch { return null; } };
export function loadSeat(at = browser()): Seat { try { const t = at?.getItem(KEY); return SEATS.find(s => s === t) ?? START; } catch { return START; } }
export function saveSeat(s: Seat, at = browser()) { try { at?.setItem(KEY, s); } catch { /* private window */ } }
