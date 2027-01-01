/** The paper of the championship: every stage with its time, and the total. Its rules stand in src/game/cup.ts. */
import type { CarModel } from '../content/cars';
import { STAGES } from '../content/stages';
import { surfaceOf } from '../world/grounds';
import { MISSED, bestCup, nextOf, totalOf, type Cup } from '../game/cup';
import { h } from './dom';
import { clock } from './format';
import { figures, inked } from './pages';
import { paper } from './paper';
import { tr } from '../content/lang';

/** cup = null: nothing has been driven yet, the form is empty */
export function cupSheet(cup: Cup | null, driver = ''): HTMLElement {
  paper(document.documentElement); const rows = h('div', 'rows', h('span', 'th', tr('Stage', 'Odcinek')), h('span', 'th', tr('Time', 'Czas')), h('span', 'th', tr('Penalties', 'Kara'))), done = !!cup && !nextOf(cup), stages = cup?.stages ?? STAGES;
  const row = (cls: string, a: string, b: string, time: Node[], more: string) => { const n = rows.childElementCount / 3; rows.append(h('span', 'name ' + cls, a, h('small', '', b)), h('span', 'time ' + cls, ...time), h('span', 'diff red ' + cls, more ? inked(h('b', '', more), n) : null)); };
  stages.forEach((s, i) => { const r = cup?.runs[i], n = i + 1; row(!r && cup && i === cup.runs.length ? 'next' : '', `${n}. ${s.texts.name}`, r?.missed ? tr('not finished', 'nieukończony') : surfaceOf(s.ground, s), r ? figures(clock(r.time, 2, true), n) : [], r?.penalties ? `+${r.penalties.toFixed(0)} s` : ''); });
  row('total', tr('Total', 'Razem'), '', cup?.runs.length ? figures(clock(totalOf(cup), 2, true), stages.length + 1) : [], '');
  const best = cup ? bestCup(cup.car, undefined, cup.stages) : null, record = done && best !== null && totalOf(cup!) <= best;
  return h('div', 'paper card cupsheet', h('header', '', h('div', '', h('h2', '', tr('Championship', 'Mistrzostwa')), h('p', '', driver ? h('span', 'who', tr('Driver', 'Kierowca'), inked(h('bdi', '', driver), 3)) : '')), cup ? h('span', 'box', String(cup.car.livery.number)) : null), rows,
    h('div', 'foot', h('div', '', h('small', '', tr('Car', 'Auto')), h('b', '', cup?.car.texts.name ?? '–')), h('div', '', h('small', '', tr('Best total', 'Najlepszy wynik')), h('b', '', best === null ? '–' : clock(best, 2, true)))), h('footer', '', 'Polandia Rally'), record ? h('div', 'stamp', tr('Best total', 'Rekord')) : null);
}
/** What a car has reached, for the list in which it is chosen. */
export const cupNote = (car: CarModel): string => { const t = bestCup(car); return t === null ? '' : clock(t, 2, true); };
/** 5:00 */
export const MISSED_TEXT = clock(MISSED, 0, true);
