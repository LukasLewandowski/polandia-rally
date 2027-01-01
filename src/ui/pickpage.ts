/** The page "Stage and car": a card for every entry of STAGES and CARS, printed like the forms of the rally, and under the name of the chosen ones the yellow road sign. What the keys do stands in pick.ts. */
import type { CarModel } from '../content/cars';
import type { Stage } from '../content/stages';
import { surfaceOf } from '../world/grounds';
import { Txt, h, markup } from './dom';
import { clock, distance, type Units } from './format';
import { StageMap } from './map';
import { inked } from './pages';
import { paper } from './paper';
import { Pick, bestOf, factsOf, groundFor, type Row } from './pick';
import { sign } from './sign';
import { hint, longer, type Nav } from './widgets';
import { tr } from '../content/lang';

/** 1/100 rem: widest and narrowest card, room between two, edge of the page on both sides (narrow = an upright window). */
const WIDE = 402, SLIM = 290, GAP = 30, EDGE = 110, EDGE_NARROW = 40;
/** A line of cards is at most as wide as on a screen of 16 : 9. */
const MOST = 1920 - 2 * EDGE;
/** n cards in lines that are equally full, never wider than the page: what does not fit goes on below, so the page rolls down and not to the side. */
const gridFor = (n: number, page: number) => { const room = Math.min(MOST, page - 2 * (page < 1000 ? EDGE_NARROW : EDGE)), most = Math.max(1, Math.floor((room + GAP) / (SLIM + GAP))), lines = Math.ceil(n / most), cols = Math.ceil(n / lines); return { cols, lines, w: Math.floor(Math.min(WIDE, (room - GAP * (cols - 1)) / cols)) }; };

/** The roads of all stages, tools/roads.ts; asked for once. Without them the cards have no line. */
let roads: Promise<Record<string, number[]>> | null = null;
const roadOf = (id: string) => (roads ??= fetch('assets/ui/roads.json').then(r => r.json()).catch(() => ({}))).then(all => (Array.isArray(all[id]) ? all[id] : null));
/** The road from above, turned as on the loading screen. In metres; the lines have their width from the style sheet. */
function drawing(p: number[], s: Stage): SVGSVGElement {
  const n = p.length >> 1, m = new StageMap(Float64Array.from({ length: n }, (_, i) => p[i * 2] / 10), Float64Array.from({ length: n }, (_, i) => p[i * 2 + 1] / 10), new Float64Array(n), s.length, s), d = m.path(1, m.start, m.finish), a = m.at(m.start, { x: 0, y: 0, a: 0 }), dot = `M${a.x.toFixed(1)} ${a.y.toFixed(1)}h.01`, z = m.at(m.finish, { x: 0, y: 0, a: 0 }), k = m.w * .036, u = -Math.sin(z.a) * k, v = Math.cos(z.a) * k;
  return markup(`<svg class="road" viewBox="0 0 ${m.w.toFixed(1)} ${m.h.toFixed(1)}"><path class="case" d="${d}"/><path class="way" d="${d}"/><path class="end" d="M${(z.x - u).toFixed(1)} ${(z.y - v).toFixed(1)}L${(z.x + u).toFixed(1)} ${(z.y + v).toFixed(1)}"/><path class="ring" d="${dot}"/><path class="dot" d="${dot}"/></svg>`);
}
/** The car from above with its shafts: the wheels that the engine turns are full. */
const axles = (front: boolean, rear: boolean) => { const at = (x: number, on: boolean) => [3, 21].map(y => `<rect class="${on ? 'on' : ''}" x="${x - 5}" y="${y - 2.5}" width="10" height="5"/>`).join('') + `<path class="${on ? 'on' : ''}" d="M${x} 6V18"/>`; return markup(`<svg class="axles" viewBox="0 0 48 24">${at(9, rear)}${at(39, front)}<path class="${front && rear ? 'on' : ''}" d="M9 12H39"/></svg>`); };
/** Flakes of paint are linear light. */
const colour = (c: readonly number[]) => `color(srgb-linear ${c.join(' ')})`;

interface Card { el: HTMLButtonElement; sign: HTMLElement; /** room beside the sign, 1/100 rem */ less: number; best?: { box: HTMLElement; car: CarModel | null } }

export interface PickEvents { units: Units; /** the stage of this page is there already, else it is loaded first, too */ loaded: boolean; /** Enter; same = it is what this page drives */ go(stage: Stage, car: CarModel, same: boolean): void; close(): void }

export class PickPage {
  readonly name = 'choice'; readonly el: HTMLElement; private cards: Record<Row, Card[]>; private rows: Record<Row, HTMLElement>; private words = new Txt(); private list: HTMLElement; private across = 0; private high = 0;
  constructor(private on: PickEvents, back: HTMLElement, readonly pick = new Pick()) {
    paper(document.documentElement); const go = h('button', 'go', sign(330, 84), h('span', '', tr('Start stage', 'Start'))), text = h('p'); go.type = 'button'; go.tabIndex = -1; go.classList.add('sel'); go.addEventListener('mousedown', e => e.preventDefault()); go.addEventListener('click', () => this.drive()); text.append(this.words.node);
    this.cards = { stage: pick.stages.map((s, i) => this.stage(s, i)), car: pick.cars.map((c, i) => this.car(c, i)) };
    const row = (kind: Row, title: string) => { const e = h('div', 'cards', ...this.cards[kind].map(c => c.el)); e.setAttribute('role', 'radiogroup'); e.setAttribute('aria-label', title); return h('div', 'pickrow ' + kind, h('h2', '', title), e); };
    this.rows = { stage: row('stage', tr('Stage', 'Odcinek')), car: row('car', tr('Car', 'Auto')) };
    this.el = h('section', 'page pick', h('header', '', h('div', '', h('h1', '', tr('Stage and car', 'Odcinek i auto')), text), go), this.list = longer(h('div', 'picks', this.rows.stage, this.rows.car)), h('footer', 'hints', hint('↑ ↓', tr('stage or car', 'odcinek albo auto'), tr('Stick', 'Gałka')), hint('← →', tr('choose', 'wybór'), tr('Stick', 'Gałka')), hint('Enter', tr('drive', 'jazda'), 'A'), back)); this.show();
  }

  private card(kind: Row, i: number, name: string, tail: Node | null, less: number, shot: (Node | null)[], ...rows: Node[]): Card {
    const plate = h('span', 'plate-at'), el = h('button', 'choice', h('span', 'shot', ...shot), h('span', 'paper', h('span', 'title', plate, h('b', 'place', name), tail), ...rows)); el.type = 'button'; el.setAttribute('role', 'radio');
    el.addEventListener('click', () => { this.pick.take(kind, i); this.show(); this.open(); }); el.addEventListener('focus', () => { if (this.pick.row !== kind) { this.pick.row = kind; this.show(); } }); return { el, sign: plate, less };
  }
  /** A picture that is missing leaves what lies below it. */
  private photo(file: string) { const img = new Image(); img.alt = ''; img.decoding = 'async'; img.draggable = false; img.onload = () => img.classList.add('on'); img.src = 'assets/' + file; return img; }
  private stage(s: Stage, i: number): Card {
    const best = h('span', 'time'), c = this.card('stage', i, s.texts.name, null, 0, [this.photo(s.still)], h('span', 'facts', h('span', '', surfaceOf(groundFor(s), s)), best)), shot = c.el.querySelector('.shot')!;
    void roadOf(s.id).then(p => { if (p) shot.append(drawing(p, s)); }); return { ...c, best: { box: best, car: null } };
  }
  private car(m: CarModel, i: number): Card {
    const f = factsOf(m), [body, rear, stripes] = m.livery.flakes.map(colour), no = String(m.livery.number), door = h('span', 'livery', h('b', '', no)); door.style.setProperty('--body', body); door.style.setProperty('--rear', rear); door.style.setProperty('--stripes', stripes);
    return this.card('car', i, m.texts.name, h('b', 'box', no), 82, [door, this.photo(m.still)], h('span', 'facts', axles(f.front, f.rear), h('span', '', f.drive), h('span', '', tr(`${f.hp} hp`, `${f.hp} KM`)), h('span', '', `${f.kg} kg`)), h('span', 'about', m.texts.about));
  }

  private show() {
    const p = this.pick; for (const kind of ['stage', 'car'] as const) { this.rows[kind].classList.toggle('on', p.row === kind); this.cards[kind].forEach((c, i) => { const is = p.index(kind) === i; c.el.classList.toggle('sel', is); c.el.setAttribute('aria-checked', String(is)); c.el.tabIndex = is ? 0 : -1; }); }
    for (const [i, { best }] of this.cards.stage.entries()) { if (!best || best.car === p.car) continue; best.car = p.car; const t = bestOf(p.stages[i], p.car); best.box.title = t === null ? '' : tr('Best time', 'Najlepszy czas'); best.box.replaceChildren(t === null ? h('span', '', tr('No time yet', 'Bez czasu')) : inked(h('b', '', clock(t, 2, true)), i)); }
    const s = p.stage, far = distance(s.finish - s.start, this.on.units), what = tr(`${s.texts.name} with the ${p.car.texts.name}, ${far}`, `${s.texts.name}, ${p.car.texts.name}, ${far}`); this.words.set(what + (p.same && this.on.loaded ? tr(': ready to start', ': gotowe do startu') : tr(': loads first, then it starts by itself', ': wczyta się i od razu ruszy')));
  }
  /** Another size of the window: lines and width of the cards, and signs as wide as they. Where the page rolls anyway, the pictures may be higher (.rolls). */
  private fit() {
    if ((innerWidth === this.across && innerHeight === this.high) || !this.el.isConnected) return; this.across = innerWidth; this.high = innerHeight; const page = innerWidth / parseFloat(document.documentElement.style.fontSize) * 100; for (const kind of ['stage', 'car'] as const) { const all = this.cards[kind], row = this.rows[kind], { cols, lines, w } = gridFor(all.length, page); row.style.setProperty('--w', w / 100 + 'rem'); row.style.setProperty('--cols', String(cols)); row.style.setProperty('--lines', String(lines)); row.classList.toggle('snug', w < 385); row.classList.toggle('slim', w < 365); row.classList.toggle('thin', w < 350); for (const c of all) c.sign.replaceChildren(sign(w - 28 - c.less, 58)); }
    const L = this.list; L.classList.remove('rolls'); L.classList.toggle('rolls', L.scrollHeight > L.clientHeight + 1); this.roll(this.pick.row, 'instant');
  }
  /** The chosen card of a row is seen whole; of the first line also what stands above it. */
  private roll(kind: Row, behavior: ScrollBehavior = 'smooth') { this.cards[kind][this.pick.index(kind)].el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior }); }
  private drive() { this.on.go(this.pick.stage, this.pick.car, this.pick.same); }

  open() { this.fit(); const { row } = this.pick; this.cards[row][this.pick.index(row)].el.focus({ preventScroll: true }); this.roll(row); }
  live() { this.fit(); }
  nav(n: Nav): boolean { if (n === 'back') this.on.close(); else if (n === 'ok') this.drive(); else if (this.pick.nav(n)) { this.show(); this.open(); } return true; }
}
