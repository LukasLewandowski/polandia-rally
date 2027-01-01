/** The times of one stage with one car: the table of the world and the list of this computer, one sheet with two tabs. The overview of all of them is overview.ts. One line is chosen, the rest of what is known about its run stands at the foot. */
import type { CarModel } from '../content/cars';
import type { Stage } from '../content/stages';
import { TOP, placeOf, type Board } from '../net/rules';
import type { Scores } from '../net/scores';
import { h } from './dom';
import type { Driver } from './driver';
import { clock, delta, distance, speed, type Units } from './format';
import { fullCar } from './names';
import { paper } from './paper';
import { day, entries, type Entry } from './results';
import { hint, type Nav } from './widgets';
import { LOCALE, tr } from '../content/lang';

/** A line of the sheet, in seconds and metres per second. */
interface Line { place: number; name: string; time: number; splits: number[]; pen: number; top: number; gear: string; help?: number; date: number; mine: boolean; ok: boolean }
const ROWS = 10, COLUMNS = ['', tr('Driver', 'Kierowca'), tr('Time', 'Czas'), tr('Behind', 'Strata'), tr('Gearbox', 'Skrzynia'), tr('Steering help', 'Asysta skrętu'), tr('Date', 'Data')];
/** 12310 → "12,310", in Polish "12 310" */
export const count = (n: number) => n.toLocaleString(LOCALE);

/** Where a run stands in the world. first, next: seconds behind the best run and behind the one in front; top: the next one is the last of the printed table, not the neighbour. */
export interface Standing { place: number; of: number; first: number; next: { place: number; behind: number; top: boolean } | null }
export function standing(b: Board, time: number, tag: string): Standing {
  const place = placeOf(b, time, tag), others = b.top.filter(l => l.tag !== tag), far = place > TOP + 1, l = far ? b.top[TOP - 1] : others.filter(o => o.time <= time).at(-1) ?? others[0]; return { place, of: Math.max(b.n, place), first: place > 1 ? (time - b.top[0].time) / 1000 : 0, next: l ? { place: far ? TOP : place > 1 ? place - 1 : 2, behind: (time - l.time) / 1000, top: far } : null };
}

export class TimesPage {
  readonly name = 'besttimes'; readonly el: HTMLElement; private world = true; private tabs: HTMLButtonElement[]; private list = h('div', 'lines'); private rail = h('i', 'rail'); private own = h('div', 'own'); private foot = h('div', 'foot'); private about = h('span'); private note = h('p', 'none'); private lines: Line[] = []; private rows: HTMLElement[] = []; private at = 0; private board: Board | null; private asked = false;

  /** mark = the run that somebody has just driven */
  constructor(private o: { stage: Stage; car: CarModel; /** number of its table */ board: number; /** where this computer keeps its list, missing = the one of this page */ key?: string; units: Units; mark: Entry | null; driver: Driver; /** null = there is no table of the world (src/content/features.ts), only the list of this computer */ scores: Scores | null; back: Node; close(): void }) {
    paper(document.documentElement); const tab = (t: string, world: boolean) => { const b = h('button', 'tab', t); b.type = 'button'; b.tabIndex = -1; b.addEventListener('click', () => this.show(world)); return b; };
    const net = o.scores; this.tabs = [tab(tr('World', 'Świat'), true), tab(tr('This computer', 'Ten komputer'), false)]; this.tabs[0].hidden = !net; const table = h('div', 'table', h('div', 'line th', ...COLUMNS.map(c => h('span', '', c))), this.list, this.own, this.note, this.rail); this.list.addEventListener('scroll', () => this.scrolled());
    this.el = h('section', 'page besttimes', h('div', 'tabs', ...this.tabs), h('div', 'paper sheet', h('header', '', h('div', '', h('h2', '', tr('Best times', 'Najlepsze czasy')), h('p', '', this.about)), h('span', 'box', tr('SS', 'OS'))), table, this.foot), h('footer', 'hints', hint('↑ ↓', tr('choose', 'wybór'), tr('Stick', 'Gałka')), net ? hint('← →', tr('World, this computer', 'świat, ten komputer'), tr('Stick', 'Gałka')) : '', o.back)); this.el.tabIndex = -1;
    this.board = net && o.board === net.board ? net.table : null; this.show(!!net); void net?.look(o.board).then(b => { this.asked = true; if (b) { this.board = b; net.lost(b, o.driver.id, o.driver.name); } if (this.world && this.el.isConnected) this.show(true); });
  }
  open() { this.el.focus({ preventScroll: true }); this.choose(this.at, true); }
  nav(n: Nav): boolean {
    if (n === 'left' || n === 'right') { if (this.o.scores && this.world !== (n === 'left')) this.show(n === 'left'); } else if (n === 'up') this.choose(this.at - 1, true); else if (n === 'down') this.choose(this.at + 1, true); else this.o.close(); return true;
  }

  private fromWorld(b: Board): Line[] { const tag = this.o.scores!.tag(this.o.driver.id, this.o.driver.name); return b.top.map((l, i) => ({ place: i + 1, name: l.name, time: l.time / 1000, splits: l.splits.map(t => t / 1000), pen: l.pen, top: l.top, gear: l.gear, help: l.help, date: l.day * 864e5, mine: l.tag === tag, ok: l.ok })); }
  private fromHere(): Line[] { const m = this.o.mark; return entries(this.o.key).map((e, i) => ({ place: i + 1, name: e.name ?? '', time: e.time, splits: e.splits, pen: e.penalties, top: e.topSpeed, gear: e.gearbox, help: e.help === undefined ? undefined : Math.round(e.help * 100), date: e.date, mine: !!m && e.date === m.date, ok: false })); }

  private show(world: boolean) {
    this.world = world; this.tabs.forEach((t, i) => t.classList.toggle('on', world === !i)); const b = this.board, d = this.o.driver, s = this.o.stage; this.lines = world ? b ? this.fromWorld(b) : [] : this.fromHere(); const best = this.lines[0]?.time ?? 0;
    const line = (l: Line | null, place: string, cls = '') => h('div', 'line ' + cls + (l?.mine ? ' mark' : ''), h('span', '', place), h('span', 'driver', l ? h('bdi', '', l.name) : null), ...(l ? [h('span', '', h('b', 'inked', clock(l.time, 2, true))), h('span', '', l.time > best ? delta(l.time - best) : ''), h('span', '', l.gear === 'manual' ? tr('Manual', 'Ręczna') : tr('Automatic', 'Automat')), h('span', '', l.help === undefined ? '' : l.help ? l.help + '%' : tr('Off', 'Wył.')), h('span', '', day(l.date))] : COLUMNS.slice(2).map(() => h('span'))));
    this.rows = this.lines.map((l, i) => { const e = line(l, String(l.place)); (e.querySelector('.inked') as HTMLElement).style.setProperty('--n', String(i % 17)); e.addEventListener('pointermove', () => { if (this.at !== i) this.choose(i); }); return e; }); const blank = Array.from({ length: Math.max(0, ROWS + +!world - this.rows.length) }, (_, i) => line(null, this.rows.length + i < ROWS ? String(this.rows.length + i + 1) : '')); this.list.replaceChildren(...this.rows, ...blank); this.list.scrollTop = 0;
    // the own place stands below the table, also when it is far down or nowhere
    if (world) {
      const known = this.lines.find(l => l.mine), time = known ? 0 : this.o.scores!.best(d.name, this.o.board), own = known ?? (b && time ? { ...this.here(time / 1000), place: placeOf(b, time) } : null); const e = own ? line(own, count(own.place), 'mark') : line(null, '–'); if (!own) e.children[1].append(h('bdi', '', d.entered ? d.name : tr('You', 'Ty')), h('small', '', b?.n ? tr('not in the table yet', 'jeszcze poza tabelą') : '')); this.own.replaceChildren(e);
    } else this.own.replaceChildren();
    this.about.textContent = `${fullCar(s, this.o.car)}, ${distance(s.finish - s.start, this.o.units)}${world && b?.n ? `, ${count(b.n)} ${b.n === 1 ? tr('driver', 'kierowca') : tr('drivers', 'kierowców')}` : ''}`;
    const say = this.lines.length ? [] : !world ? [tr('No times yet.', 'Nie ma jeszcze żadnego czasu.'), tr('Your first finish will stand here.', 'Dojedź do mety, a pojawi się tutaj.')] : b ? [tr('Nobody stands here yet.', 'Nikogo tu jeszcze nie ma.'), tr('Be the first.', 'Pierwsze miejsce czeka.')] : this.asked ? [tr('The world table cannot be reached at the moment.', 'Tabela świata jest teraz niedostępna.'), tr('Your best run is kept and sent later.', 'Najlepszy przejazd wyślemy później.')] : [tr('Calling the timekeepers', 'Dzwonimy do sędziów czasu')]; this.note.replaceChildren(...say.map(s => h('span', '', s)));
    const i = this.lines.findIndex(l => l.mine); this.choose(Math.max(0, i), true); if (i > 0) { this.list.scrollTop = this.rows[Math.max(0, i - 4)].offsetTop - this.list.offsetTop; this.scrolled(); }
  }
  /** What this computer knows about the own best run. */
  private here(time: number): Line { const d = this.o.driver, e = entries(this.o.key).find(e => e.name === d.name && Math.abs(e.time - time) < .002); return { place: 0, name: d.name, time, splits: e?.splits ?? [], pen: e?.penalties ?? 0, top: e?.topSpeed ?? 0, gear: e?.gearbox ?? 'auto', help: e?.help === undefined ? undefined : Math.round(e.help * 100), date: e?.date ?? Date.now(), mine: true, ok: false }; }

  /** A mark in the margin shows which part of the table is seen; the own line below the table is only needed while the one in the table is out of sight. */
  private scrolled() { const L = this.list, all = L.scrollHeight, seen = L.clientHeight; this.rail.style.display = all > seen + 2 ? '' : 'none'; this.rail.style.top = L.offsetTop + L.scrollTop / all * seen + 'px'; this.rail.style.height = seen / all * seen + 'px';
    const me = this.rows[this.lines.findIndex(l => l.mine)], top = me ? me.offsetTop - L.offsetTop - L.scrollTop : -99; this.own.classList.toggle('seen', this.world && !!me && top > -me.offsetHeight / 2 && top < seen - me.offsetHeight / 2); }
  private choose(i: number, scroll = false) {
    this.at = Math.max(0, Math.min(this.rows.length - 1, i)); this.rows.forEach((r, k) => r.classList.toggle('sel', k === this.at)); const r = this.rows[this.at], l = this.lines[this.at], cell = (a: string, b: string) => h('div', '', h('small', '', a), h('b', '', b));
    if (scroll && r) { const L = this.list, top = r.offsetTop - L.offsetTop; if (top < L.scrollTop) L.scrollTop = top; else if (top + r.offsetHeight > L.scrollTop + L.clientHeight) L.scrollTop = top + r.offsetHeight - L.clientHeight; } this.scrolled();
    this.foot.replaceChildren(...[0, 1, 2].map(k => cell(tr('Split ', 'Międzyczas ') + (k + 1), l?.splits[k] ? clock(l.splits[k], 2, true) : '–')), cell(tr('Penalties', 'Kara'), l?.pen ? `+${l.pen} s` : '–'), cell(tr('Top speed', 'Prędkość maks.'), l?.top ? `${speed(l.top, this.o.units)} ${this.o.units}` : '–'), h('span', 'ok', l?.ok ? tr('Checked', 'Sprawdzono') : ''));
  }
}
