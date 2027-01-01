/** The page "Best times" of the menu: every stage with every car on one sheet, a line for each stage and a column for each car. In a field stands the best run of everybody, at the foot the first three of the chosen field. Enter opens the whole table of it (times.ts). */
import { CARS, MODEL, type CarModel } from '../content/cars';
import { STAGE, STAGES, type Stage } from '../content/stages';
import type { Best } from '../net/rules';
import { boardFor, type Scores } from '../net/scores';
import { Flag, Txt, h } from './dom';
import type { Driver } from './driver';
import { clock } from './format';
import { paper } from './paper';
import { bestOf } from './pick';
import { count } from './times';
import { hint, longer, type Nav } from './widgets';
import { tr } from '../content/lang';

interface Field { el: HTMLElement; board: number; time: Txt; name: Txt; /** the cursor is here; the run is the own one; the quickest car of this stage */ sel: Flag; mine: Flag; first: Flag }

export class OverviewPage {
  readonly name = 'overview'; readonly el: HTMLElement; private fields: Field[][]; private list: HTMLElement; private foot = h('div', 'foot'); private about = new Txt(); private best = new Map<number, Best>();
  private row = Math.max(0, STAGES.indexOf(STAGE)); private col = Math.max(0, CARS.indexOf(MODEL));

  constructor(private o: { driver: Driver; scores: Scores; back: Node; open(stage: Stage, car: CarModel): void; close(): void }) {
    paper(document.documentElement); this.fields = STAGES.map((s, i) => CARS.map((c, k) => this.field(s, c, i, k)));
    const about = h('p'); about.append(this.about.node); this.about.set(tr('Calling the timekeepers', 'Dzwonimy do sędziów czasu'));
    this.list = longer(h('div', 'all', ...STAGES.map((s, i) => h('div', 'line', h('span', 'stage', h('b', '', s.texts.name), h('small', '', s.texts.surface)), ...this.fields[i].map(f => f.el)))));
    this.el = h('section', 'page besttimes overview', h('div', 'paper sheet', h('header', '', h('div', '', h('h2', '', tr('Best times', 'Najlepsze czasy')), about), h('span', 'box', tr('SS', 'OS'))), h('div', 'line th', h('span', '', tr('Stage', 'Odcinek')), ...CARS.map(c => h('span', '', c.texts.name))), this.list, this.foot), h('footer', 'hints', hint('↑ ↓ ← →', tr('choose', 'wybór'), tr('Stick', 'Gałka')), hint('Enter', tr('whole table', 'cała tabela'), 'A'), o.back)); this.el.tabIndex = -1; this.el.style.setProperty('--cars', String(CARS.length));
    this.choose(this.row, this.col); void o.scores.all().then(all => this.fill(all));
  }
  open() { this.el.focus({ preventScroll: true }); this.choose(this.row, this.col); }
  nav(n: Nav): boolean {
    if (n === 'up' || n === 'down') this.choose(this.row + (n === 'up' ? -1 : 1), this.col); else if (n === 'left' || n === 'right') this.choose(this.row, this.col + (n === 'left' ? -1 : 1)); else if (n === 'ok') this.o.open(STAGES[this.row], CARS[this.col]); else this.o.close(); return true;
  }

  private field(s: Stage, c: CarModel, i: number, k: number): Field {
    const time = new Txt(), name = new Txt(), a = h('b', 'inked'), b = h('bdi'), el = h('button', 'field', a, b); a.append(time.node); b.append(name.node); a.style.setProperty('--n', String((i * 5 + k) % 17)); time.set('–'); el.type = 'button'; el.tabIndex = -1; el.setAttribute('aria-label', `${s.texts.name}, ${c.texts.name}`);
    el.addEventListener('mousedown', e => e.preventDefault()); el.addEventListener('pointermove', () => { if (this.row !== i || this.col !== k) this.choose(i, k, false); }); el.addEventListener('click', () => { this.choose(i, k, false); this.o.open(s, c); });
    return { el, board: boardFor(s.id, c.id), time, name, sel: new Flag(el, 'sel'), mine: new Flag(el, 'mark'), first: new Flag(el, 'first') };
  }
  private fill(all: Best[] | null) {
    if (!all) { this.about.set(tr('The world table cannot be reached at the moment.', 'Tabela świata jest teraz niedostępna.')); return; }
    this.best = new Map(all.map(b => [b.board, b])); const tag = this.o.scores.tag(this.o.driver.id, this.o.driver.name); let runs = 0;
    for (const line of this.fields) {
      const tops = line.map(f => this.best.get(f.board)?.top[0]), quickest = Math.min(...tops.map(l => l?.time ?? Infinity)); line.forEach((f, k) => { const l = tops[k]; runs += this.best.get(f.board)?.n ?? 0; f.time.set(l ? clock(l.time / 1000, 2, true) : '–'); f.name.set(l?.name ?? ''); f.mine.set(l?.tag === tag); f.first.set(!!l && l.time === quickest); });
    }
    this.about.set(runs ? tr('The best run of everybody with every car. Framed: the quickest car of the stage.', 'Najlepszy przejazd każdym autem. W ramce: najszybsze auto na odcinku.') : tr('Nobody stands here yet. Be the first.', 'Nikogo tu jeszcze nie ma. Pierwsze miejsce czeka.')); this.choose(this.row, this.col, false);
  }
  private choose(row: number, col: number, scroll = true) {
    this.row = Math.max(0, Math.min(STAGES.length - 1, row)); this.col = Math.max(0, Math.min(CARS.length - 1, col)); this.fields.forEach((line, i) => line.forEach((f, k) => f.sel.set(i === this.row && k === this.col)));
    const f = this.fields[this.row][this.col], b = this.best.get(f.board), here = bestOf(STAGES[this.row], CARS[this.col]), cell = (a: string, v: string) => h('div', '', h('small', '', a), h('b', '', v)); if (scroll) f.el.parentElement!.scrollIntoView({ block: 'nearest' });
    this.foot.replaceChildren(...[0, 1, 2].map(i => { const l = b?.top[i]; return cell(`${i + 1}. ${l?.name ?? ''}`, l ? clock(l.time / 1000, 2, true) : '–'); }), cell(tr('Drivers', 'Kierowcy'), count(b?.n ?? 0)), cell(tr('This computer', 'Ten komputer'), here === null ? '–' : clock(here, 2, true)));
  }
}
