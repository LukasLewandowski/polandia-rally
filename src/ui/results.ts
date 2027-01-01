/** Best times of this browser and the result as text. */
import type { RunResult } from '../types';
import { addressOf } from '../content/address';
import { runKey, runKeyOf } from '../content/keys';
import type { CarModel } from '../content/cars';
import type { Stage } from '../content/stages';
import { AUTHOR } from './author';
import { NAME } from './names';
import { clock, delta, distance, speed, type Units } from './format';
import { LOCALE, tr } from '../content/lang';

/** name, help: missing in lists of the first version */
export interface Entry { time: number; splits: number[]; penalties: number; topSpeed: number; gearbox: 'auto' | 'manual'; date: number; name?: string; help?: number }
const KEY = runKey('times'), MAX = 10;
/** Where the list of any stage and car lies, each on its own ground. */
export const keyOf = (stage: Stage, car: CarModel) => runKeyOf('times', stage, car);

/** key = the list of another stage or car (keyOf) */
export function entries(key = KEY): Entry[] {
  try { const a = JSON.parse(localStorage.getItem(key) ?? '[]'); return Array.isArray(a) ? a.filter(e => Number.isFinite(e?.time) && Array.isArray(e.splits)).sort((x, y) => x.time - y.time).slice(0, MAX) : []; } catch { return []; }
}

export function addEntry(e: Entry) { try { localStorage.setItem(KEY, JSON.stringify([...entries(), e].sort((x, y) => x.time - y.time).slice(0, MAX))); } catch { /* private window */ } }

export const day = (t: number) => new Date(t).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });

/** The time card as plain text, for the clipboard. */
export function asText(r: RunResult, way: number, units: Units, name = ''): string {
  const best = r.previousBest !== null ? ` (${r.best ? tr('new best, ', 'nowy rekord, ') : ''}${delta(r.time - r.previousBest)})` : '';
  return [`${NAME.toUpperCase()}, ${distance(way, 'km/h')}`, name && `${tr('Driver', 'Kierowca')} ${name}`, `${tr('Time', 'Czas')} ${clock(r.time, 2, true)}${best}`, r.splits.length ? `${tr('Splits', 'Międzyczasy')} ${r.splits.map(t => clock(t, 2, true)).join('  ')}` : '', r.penalties ? `${tr('Penalties', 'Kara')} +${r.penalties.toFixed(0)} s` : '', `${tr('Top speed', 'Prędkość maks.')} ${speed(r.topSpeed, units)} ${units}`, `${tr('Original game by', 'Autor oryginału:')} ${AUTHOR.fullName}`, location.protocol === 'https:' ? addressOf() : ''].filter(Boolean).join('\n');
}
