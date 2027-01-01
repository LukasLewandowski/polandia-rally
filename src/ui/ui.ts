/**
 * The interface of the game: loading screen, menu, instruments, time card. DOM and CSS on top of the canvas, no framework.
 *
 *   const ui = new UI(document.body, loadSettings(), { start, restart, resume, menu, replay, settings, fullscreen });
 *   ui.setTrack(x, y, z, length); ui.loading(.1, 'Road'); … ui.ready();
 *   every frame: game.input.enabled = !ui.modal; ui.update(game.hud, game.playRate);
 *
 * The pages follow hud.phase. While one is open (ui.modal) the interface reads keyboard and gamepad itself and keeps the keys away from the game.
 */
import { CARS, MODEL, type CarModel } from '../content/cars';
import { STAGE, STAGES, type Stage } from '../content/stages';
import { arrive, begin, dropCup, loadCup, miss, newCup, nextOf, type Cup } from '../game/cup';
import { MISSED_TEXT, cupNote, cupSheet } from './cupsheet';
import { GROUND, surfaceOf } from '../world/grounds';
import { ABOUT, NAME, NUMBER, NUMBER_TWO } from './names';
import './typeface.css';
import './ui.css';
import type { HudState, Phase, Settings } from '../types';
import { isHandheld } from './device';
import { Flag, Txt, h } from './dom';
import { ONLINE, WORLD } from '../content/features';
import { loadDriver, saveDriver, type Driver } from './driver';
import { EntryForm } from './entry';
import { clock, distance } from './format';
import { Hud } from './hud';
import { StageMap } from './map';
import { card, controlsPage, creditsPage, fatalPage, loadPage, privacyPage, slowGpuNote, type LoadPage } from './pages';
import { polishFlag } from './flag';
import { makerLink, originLink, supportLink } from './support';
import { languageButton } from './language';
import { PickPage } from './pickpage';
import { bell, tune } from './bell';
import type { Contact } from '../net/contact';
import { Mark, PLACES, agreed, changed, loadContact, means, saveContact } from './contact';
import { Arrival, Copy, FullList, Question, RaceCard, StartList, apart, begun, fitted, inLine, inside, keepName, mateOf, nameOf, orders, upper, type RaceDesk } from './race';
import { keepRoad } from './roadmap';
import { Rest, SearchPage, crowd, discs, seeks, waited } from './seek';
import { addEntry, keyOf, type Entry } from './results';
import { OverviewPage } from './overview';
import { bestOf } from './pick';
import { cut } from '../net/rules';
import { Online } from '../net/online';
import type { VoiceDesk } from '../net/voice';
import { Scores, boardFor, server, type Table } from '../net/scores';
import type { Seeker } from '../net/seek';
import { isWheel } from '../game/wheel';
import { wheelPage } from './wheel';
import { saveSettings } from './settings';
import { TimesPage, standing } from './times';
import { VoiceEntry, voiceKeys } from './voice';
import { VOICE_ROWS } from './voice_rows';
import { List, SettingsRows, Switch, enter, fullButton, hint, longer, type Item, type Nav } from './widgets';
import { LOCALE, tr } from '../content/lang';

export interface UIEvents { start(): void; restart(): void; resume(): void; menu(): void; replay(): void; settings(s: Settings): void; fullscreen(): void; /** another stage or car: another page, which starts by itself; cup = as the next stage of the championship */ choose(stage: Stage, car: CarModel, cup?: boolean): void; /** a room for an online race, with contact between the cars or without */ friend?(contact: Contact): void }
/** The replay as a video file. on = it is being recorded; note = what became of the last one */
export interface VideoDesk { readonly on: boolean; readonly note: string; film(): void }
/** test: nobody plays. The entry form stays away, no time is kept. Missing = the browser decides: one without a window or steered by a program belongs to a test. */
export interface UIOptions { test?: boolean; /** somebody has chosen stage and car on the page before and wants to drive now: the first start asks for the name at once instead of showing the menu */ go?: boolean; /** with go: this start is the next stage of the championship */ cup?: boolean; /** table of the world, only for tests of the interface; null = there is none */ table?: Table | null; /** only for tests: with or without the race and the people */ online?: boolean; /** this page is an online race: a room instead of the menu */ race?: RaceDesk | null; /** the search for an opponent whom nobody knows, missing = only friends can meet */ seek?: Seeker | null; /** the voice chat with the other one, missing = there is none */ voice?: VoiceDesk | null }
/** pad = the button of a gamepad, not a key */
interface Page { update?(): void; /** with every picture */ live?(s: HudState): void; name: string; el: HTMLElement; nav(n: Nav, pad?: boolean): boolean; open(): void }

const KEYS: Record<string, Nav> = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Escape: 'back', Backspace: 'back' };
/** On the entry form all other keys write. */
const FORM: Record<string, Nav> = { ArrowUp: 'up', ArrowDown: 'down', Enter: 'ok', NumpadEnter: 'ok', Escape: 'back' };
/** Milliseconds between the finish line and the time card: the instruments stand still, the game shows the car from inside for as long. */
const STAND = 1600;
const PAD: Record<number, Nav> = { 12: 'up', 13: 'down', 14: 'left', 15: 'right', 0: 'ok', 1: 'back', 2: 'del', 9: 'ok' };

/** What the menu knows about the drive while the stage is not loaded yet. */
const BEFORE: HudState = { phase: 'menu', countdown: 0, time: 0, penalties: 0, speed: 0, gear: 0, rpm: 0, progress: 0, toGo: 0, splits: [], best: null, note: null, wrongWay: false, offRoad: false, result: null, fps: 0 };

/** What stands at the right end of an entry without words or a switch there. */
const key = (it: Item) => (it.note === undefined ? enter() : null);
const robot = () => navigator.webdriver || /Headless/.test(navigator.userAgent);
export class UI {
  readonly el = h('div', 'ui');
  /** How many have the game open and how many of them look for a race, in the menu and in the pause; 0 = nobody knows. */
  private count = { online: 0, looking: 0 }; private online: Online | null = null;
  private hud = new Hud(); private load: LoadPage; private pages: Page[] = []; private s: Settings; private phase: Phase | '' = ''; private isReady = false; private dead = false; private map: StageMap | null = null; private raf = 0;
  private gpu: string | null = null; private entry: Entry | null = null;                              // name of a slow graphics card; the last run, as it stands in the list of best times
  private mine = new Set<string>(); private held = new Set<Nav>(); private repeatAt = 0; private guard = 0; private moved = 0; private cursor = true; private due = 0; private driver: Driver = loadDriver(); private test: boolean; /** what needs a server of its own is shown; there is a table of the world (src/content/features.ts) */ private net: boolean; private scored: boolean; private scores: Scores; private world: Promise<unknown> | null = null;
  private race: RaceDesk | null; private seek: Seeker | null; /** the other one on the loading screen of a race */ private mate: Arrival | null; /** the server has rooms for a race */ private rooms = false; private go: boolean; private isHeld = false; private last: HudState | null = null;
  /** contact between the cars, as it was chosen last on this computer */ private touch: Contact = loadContact(); /** talking to the other one */ private voice: VoiceDesk | null;
  /** Number of the physics and the stage, fingerprint() of src/game/record.ts: which table of the world belongs to this game. Asked for when the table is needed for the first time. */
  board: (() => number) | null = null;
  /** null = this browser cannot record a video */ video: VideoDesk | null = null;

  /** the menu is open and nothing of the stage has been loaded (front) */ private waits = false;
  /** the championship, while one of its stages is driven here; null = a drive that does not count for it */ private cup: Cup | null = null;

  constructor(readonly root: HTMLElement, settings: Settings, private on: UIEvents, o: UIOptions = {}) {
    this.test = o.test ?? robot(); this.go = !!o.go; if (o.go && o.cup) this.cup = this.fits(loadCup()); this.race = o.race ?? null; this.net = o.online ?? (ONLINE || !!o.table || !!o.race); this.scored = o.table !== null && (WORLD || this.net); this.seek = this.race?.seek ?? o.seek ?? null; this.voice = this.hud.voice = o.voice ?? null; this.race?.called(this.driver.name); this.mate = this.race && new Arrival(this.race); this.load = loadPage(this.mate); this.scores = new Scores(o.table ?? server); this.s = { ...settings }; if (isHandheld()) this.el.dataset.input = 'touch'; this.el.append(this.hud.el, this.load.el); root.append(this.el); this.apply(); this.show('loading'); if (!this.test && this.net) this.online = new Online((n, race, looking) => { this.people(n ?? 0, looking); if (race) this.friends(); });
    this.resize(); addEventListener('resize', this.resize); addEventListener('keydown', this.keydown, true); addEventListener('keyup', this.keyup, true); addEventListener('pointermove', this.pointer, true); addEventListener('gamepadconnected', this.plugged); document.addEventListener('fullscreenchange', this.whole); if (this.race) { if (!this.test) tune(); addEventListener('pointerdown', tune, true); addEventListener('keydown', tune, true); }
    const tick = () => { this.raf = this.isReady ? 0 : requestAnimationFrame(tick); this.load.tick(); if (this.waits && !this.dead) { for (const q of this.pages) q.live?.(this.last!); this.pad(); } else if (this.race && !this.dead) { this.station(); for (const q of this.pages) q.live?.(this.last!); this.pad(); } }; tick();
  }

  /** A page is open: the game must not react to keys, buttons and the mouse. */
  get modal() { return !this.isReady || this.pages.length > 0 || this.dead; }

  /** A stage of the championship is driven only once: no restart. */
  get once() { return !!this.cup; }

  /** Centre line of the stage in world metres (any number of samples), for all maps. */
  setTrack(x: ArrayLike<number>, y: ArrayLike<number>, z: ArrayLike<number>, length: number) { this.map = new StageMap(x, y, z, length); this.load.setMap(this.map); this.hud.setMap(this.map); this.road = () => keepRoad(x, y, z, length); }
  /** for the loading screen of the race that comes next */ private road = () => {};
  /** So many have the game open, so many of them look for a race. */
  people(online: number, looking: number) { this.count.online = online; this.count.looking = looking; }
  /** Somebody was found, or something has happened that the player waits for: a short sound, also in a tab that nobody looks at. To be called by whoever hears of it first (App); the interface rings by itself for what it sees. */
  bell() { bell(this.s.volume); }
  /** Settings that were changed somewhere else. */
  setSettings(s: Settings) { this.s = { ...s }; this.apply(); }
  /** The browser seems to draw with the built-in graphics chip: menu and pause say how to change that. May be called at any time, name = adapter.info.description. */
  slowGpu(name: string) { if (this.gpu !== null) return; this.gpu = name; const p = this.pages[0]; if (p && (p.name === 'menu' || p.name === 'pause')) p.el.append(slowGpuNote(name)); }
  /** progress 0…1, step = what is being loaded or built, for example "Forest"; detail = a second line, for example "48 of 190 MB" */
  loading(progress: number, step: string, detail?: string) { if (this.isReady) return; this.load.set(progress, step, detail); this.race?.loads(progress); }
  /** The menu before anything of the stage is there: it lies on the picture of the loading screen and works like the one of the game. Whoever starts from it asks for the start as always (on.start); the app then calls depart() and begins to load. */
  front() {
    this.waits = true; this.el.classList.add('front'); this.last = { ...BEFORE, best: this.test ? null : bestOf(STAGE, MODEL) }; this.open(this.menuPage(this.last)); if (this.go && !this.entered) this.open(this.entryPage(true)); this.go = false;
  }
  /** Somebody starts: the pages go, the loading screen appears below them. */
  depart() { this.waits = false; for (const q of this.pages) q.el.remove(); this.pages = []; this.el.classList.remove('front'); this.show('loading'); }
  /** Everything is there: the loading screen goes away with the next update(). */
  ready() { this.loading(1, ''); this.isReady = true; }

  /** The name is known: a start needs no entry form any more. */
  get entered() { return this.test || !!this.driver.entered; }

  /** Every frame. rate = speed of the replay (game.playRate), only to name it. */
  update(s: HudState, rate = 1) {
    if (this.dead || !this.isReady) return;
    this.last = s; if (s.phase !== this.phase || !!s.held !== this.isHeld) this.enter(s.phase, s); if (this.race) this.station(); else this.hunt(); for (const q of this.pages) q.live?.(s); if (this.due && performance.now() > this.due) this.finish(s); if (this.pages.length) this.pad(); if (!this.pages.length || this.isHeld) { this.hud.race = this.race?.view ?? null; if (this.race) this.hud.mate = apart(nameOf(this.race.view), this.driver.name, this.race); this.hud.film = !!this.video?.on; this.hud.update(s, rate); }
    const cursor = this.pages.length > 0 || performance.now() - this.moved < 1500; if (cursor !== this.cursor) { this.cursor = cursor; document.documentElement.style.cursor = cursor ? '' : 'none'; }
  }

  /** Something that cannot be repaired. */
  fatal(title: string, text: string) { this.stop(fatalPage(title, [text])); }
  /** The browser has no WebGPU or no usable graphics card. */
  unsupported(reason = '') { this.stop(fatalPage('', [], reason)); }
  deviceLost(reason = '') { this.stop(fatalPage(tr('The graphics\u00a0card has stopped', 'Karta graficzna przestała\u00a0działać'), [tr('The driver was restarted, or the browser took the card away.', 'Sterownik uruchomił się ponownie albo przeglądarka odebrała grze kartę.'), tr('Your best times are safe. If it happens again, lower Graphics in the settings.', 'Najlepsze czasy są bezpieczne. Jeśli to się powtórzy, zmniejsz grafikę w ustawieniach.')], reason)); }
  private stop(el: HTMLElement) { this.dead = this.isReady = true; this.online?.dispose(); this.pages = []; this.el.replaceChildren(el); this.show('fatal'); document.documentElement.style.cursor = ''; el.querySelector('button')?.focus(); }

  dispose() { cancelAnimationFrame(this.raf); this.online?.dispose(); this.isReady = true; removeEventListener('resize', this.resize); removeEventListener('keydown', this.keydown, true); removeEventListener('keyup', this.keyup, true); removeEventListener('pointermove', this.pointer, true); removeEventListener('gamepadconnected', this.plugged); removeEventListener('pointerdown', tune, true); removeEventListener('keydown', tune, true); document.removeEventListener('fullscreenchange', this.whole); this.el.remove(); document.documentElement.style.fontSize = document.documentElement.style.cursor = ''; }

  // ------------------------------------------------------------------ pages
  private show(name: string) { this.el.dataset.page = name; }
  private enter(p: Phase, s: HudState) {
    const held = !!s.held, stays = held && this.isHeld && p === 'drive'; this.phase = p; this.isHeld = held; this.due = 0; this.el.dataset.phase = p; if (stays) return; this.at = performance.now(); const l = this.load.el; if (l.isConnected && !l.classList.contains('gone')) { l.classList.add('gone'); setTimeout(() => l.remove(), 900); }
    for (const q of this.pages) q.el.remove(); this.pages = []; this.cover = this.asks = null; this.counts(p, s);
    if (held) { this.open(this.heldPage(s)); return; } if (p === 'menu') this.open(this.race ? this.roomPage(this.race) : this.menuPage(s)); else if (p === 'pause') this.open(this.pausePage(s)); else if (p === 'finish' && this.known(s)) this.finish(s); else { this.show('drive'); (document.activeElement as HTMLElement | null)?.blur?.(); this.hud.touch(); if (p === 'finish') { this.due = performance.now() + STAND; this.send(s); } }
    if (p === 'menu' && this.go && !this.race && !this.entered) this.open(this.entryPage(true)); this.go = false;
  }
  /** The championship follows the drive: the start clock begins a stage, the finish ends it, and so does the way back to the menu. */
  private counts(p: Phase, s: HudState) { const c = this.cup; if (!c) return; if (p === 'countdown') begin(c); else if (p === 'finish' && s.result) arrive(c, s.result.time, s.result.penalties); else if (p === 'menu' && !this.go) { miss(c); this.cup = null; } }
  /** Is its next stage, with its car, the one of this page? One that has been begun already is over. */
  private fits(c: Cup | null): Cup | null { return c && !c.begun && nextOf(c) === STAGE && c.car === MODEL ? c : null; }
  /** The kept one; a stage that was begun and left, by loading the page again too, counts as not finished. */
  private kept(): Cup | null { const c = loadCup(); if (c) miss(c); return c; }
  private drive(c: Cup) { const next = nextOf(c); if (!next) return; if (!this.fits(c)) { this.on.choose(next, c.car, true); return; } this.cup = c; if (this.entered) this.on.start(); else this.open(this.entryPage(true)); }
  private open(p: Page) { this.pages.at(-1)?.el.classList.add('under'); this.pages.push(p); this.el.append(p.el); this.show(p.name); this.held = this.buttons(); p.open(); }
  private close() { if (this.pages.length < 2) return; this.pages.pop()!.el.remove(); this.uncover(); }
  /** What lies below the page that has gone comes up again; nothing = the drive goes on. */
  private uncover() { const top = this.pages.at(-1); this.held = this.buttons(); if (!top) { this.show(this.isReady ? 'drive' : 'loading'); return; } top.el.classList.remove('under'); this.show(top.name); top.open(); }
  /** Takes a page away, wherever it lies. */
  private drop(p: Page | null | undefined) { const i = p ? this.pages.indexOf(p) : -1; if (i < 0) return; const last = i === this.pages.length - 1; this.pages.splice(i, 1)[0].el.remove(); if (last) this.uncover(); }
  private apply() { this.hud.units = this.s.units; this.hud.el.classList.toggle('off', !this.s.hud); this.el.classList.toggle('bare', !this.s.hud); }
  private change(s: Settings) { saveSettings(s, this.s); this.s = s; this.apply(); this.on.settings({ ...s }); }

  /** The server can bring two players together: the menu gets another entry. */
  friends() { if (this.rooms || !this.on.friend) return; this.rooms = true; const p = this.pages; if (this.phase !== 'menu' || !p.length || !this.last || this.race) return; const at = p[0].el.querySelector('.item.sel span')?.textContent, now = this.menuPage(this.last, at); p[0].el.replaceWith(now.el); if (p.length > 1) now.el.classList.add('under'); p[0] = now; if (p.length < 2) now.open(); }
  /** 76 online, 1 looking for a race */
  private crowd() { const e = h('p', 'online'), t = new Txt(); e.append(t.node); return { el: e, live: () => { const c = this.count, v = this.seek?.view; t.set(v && seeks(v) && v.online ? crowd(v) : !c.online ? '' : `${c.online.toLocaleString(LOCALE)} online${c.looking ? tr(`, ${c.looking.toLocaleString(LOCALE)} looking for a race`, `, szuka rywala: ${c.looking.toLocaleString(LOCALE)}`) : ''}`); } }; }
  /** The entry for an online race: how many are looking, or how long the own search takes already. */
  private get racers() { const v = this.seek?.view, n = this.count.looking; return v && seeks(v) ? tr('looking, ', 'szukanie, ') + waited(v.time) : n ? tr(`${n.toLocaleString(LOCALE)} looking`, `szuka: ${n.toLocaleString(LOCALE)}`) : ''; }
  private toRace: Item = { label: tr('Race online', 'Wyścig online'), run: () => { const v = this.seek?.view; if (v && seeks(v)) this.look(); else if (this.test || this.driver.entered) this.open(this.onlinePage()); else this.open(this.entryPage(true, () => this.open(this.onlinePage()), tr('Race online', 'Wyścig online'))); } };
  private start() { this.cup = null; if (this.entered) this.on.start(); else this.open(this.entryPage(true)); }
  /** The entry for another stage or car, in the menu and after the finish; same = what Enter does there when nothing was changed. */
  private other(same: () => void, note?: string): Item { return { label: tr('Stage and car', 'Odcinek i auto'), note, run: () => this.open(new PickPage({ units: this.s.units, loaded: !this.waits, go: (stage, car, is) => (is ? same() : this.on.choose(stage, car)), close: () => this.close() }, this.backHint())) }; }
  /** The stage after this one in the list, with the same car; after the last one the first. */
  private following(): Item { const s = STAGES[(STAGES.indexOf(STAGE) + 1) % STAGES.length]; return { label: tr('Next stage', 'Następny odcinek'), note: s.texts.name, run: () => this.on.choose(s, MODEL) }; }

  // ---- the championship (src/game/cup.ts)
  private cupItem(): Item { const c = loadCup(), n = c ? c.runs.length + (c.begun ? 1 : 0) : 0; return { label: tr('Championship', 'Mistrzostwa'), note: c && n < c.stages.length ? tr(`Stage ${n + 1} of ${c.stages.length}`, `Odcinek ${n + 1} z ${c.stages.length}`) : ' ', run: () => this.open(this.cupPage()) }; }
  private cupPage(): Page {
    const c = this.kept(), next = c && nextOf(c), rules = tr(`All stages in order, in one car. Each one only once, without a restart; a stage that you leave counts ${MISSED_TEXT}.`, `Wszystkie odcinki po kolei, jednym autem. Każdy tylko raz, bez restartu; porzucony odcinek to ${MISSED_TEXT}.`), again = () => { this.close(); this.open(this.cupPage()); };
    const cars = (): Item[] => CARS.map(m => ({ label: m.texts.name, note: cupNote(m) || ' ', run: () => this.drive(newCup(m)) })), items: Item[] = !c ? cars() : next ? [{ label: tr('Drive on', 'Jedź dalej'), note: next.texts.name, run: () => this.drive(c) }, { label: tr('Give up', 'Zrezygnuj'), run: () => this.open(this.surePage(tr('Give up the championship?', 'Zrezygnować z mistrzostw?'), tr('The times of this championship are lost.', 'Czasy z tych mistrzostw przepadną.'), tr('Give up', 'Zrezygnuj'), () => { dropCup(); this.close(); again(); })) }] : [{ label: tr('New championship', 'Nowe mistrzostwa'), run: () => { dropCup(); again(); } }];
    const list = new List(items, 640), page = this.side('cup', h('header', '', h('h1', '', tr('Championship', 'Mistrzostwa')), h('p', '', !c ? rules + tr(' Choose your car:', ' Wybierz auto:') : next ? tr(`Stage ${c.runs.length + 1} of ${c.stages.length}, ${c.car.texts.name}`, `Odcinek ${c.runs.length + 1} z ${c.stages.length}, ${c.car.texts.name}`) : tr('All stages are driven', 'Wszystkie odcinki przejechane'))), list, () => this.close(), [cupSheet(c, this.driver.entered ? this.driver.name : '')]); page.el.querySelector('.hints')!.append(this.backHint()); if (!c) list.select(Math.max(0, CARS.indexOf(MODEL)), false); return page;
  }
  /** Something that cannot be taken back. The cursor stands on the way back. */
  private surePage(title: string, text: string, yes: string, run: () => void): Page { return this.side('asked', h('header', '', h('h1', '', title), h('p', '', text)), new List([{ label: tr('Go back', 'Wróć'), run: () => this.close() }, { label: yes, run }]), () => this.close()); }

  /** at = the entry with the cursor */
  private menuPage(s: HudState, at?: string | null): Page {
    const people = this.crowd(), list: List = new List([
      { label: tr('Start stage', 'Start'), note: this.way, run: () => this.start() }, this.other(() => this.start(), `${STAGE.texts.name}, ${MODEL.texts.name}`), ...(this.rooms ? [this.toRace] : []), this.cupItem(),
      { label: tr('Best times', 'Najlepsze czasy'), note: s.best ? clock(s.best, 2, true) : '', run: () => this.open(this.bestPage()) }, { label: tr('Driver', 'Kierowca'), note: ' ', run: () => this.open(this.entryPage(!this.test && !this.driver.entered)) },
      { label: tr('Settings', 'Ustawienia'), run: () => this.open(this.settingsPage()) }, { label: tr('Controls', 'Sterowanie'), run: () => this.open(this.controls()) }], 640), credits = h('button', 'tocredits', tr('Credits', 'Twórcy')), data = h('button', 'toprivacy', tr('Your data', 'Twoje dane')), maker = makerLink(), origin = originLink(), coffee = supportLink(), other = languageButton(), k = list.items.findIndex(q => q.label === at); if (k > 0) list.select(k, false); credits.type = 'button'; credits.addEventListener('mousedown', e => e.preventDefault()); credits.addEventListener('click', () => this.open(this.plain('credits plate', creditsPage()))); data.type = 'button'; data.addEventListener('mousedown', e => e.preventDefault()); data.addEventListener('click', () => this.open(this.plain('privacy credits plate', privacyPage(this.scored))));
    const page = this.side('menu', h('header', '', h('div', 'where', h('h1', '', NAME), polishFlag()), h('p', '', ABOUT), h('p', 'touch', tr('Driving needs a keyboard or a gamepad.', 'Do jazdy potrzebna jest klawiatura albo pad.')), people.el), list, () => {}, [this.gpu ? slowGpuNote(this.gpu) : null], [credits, data, other, maker, origin, coffee, ...this.full()]), open = page.open; page.el.querySelector('.hints')!.append(credits, data, other); page.el.append(h('div', 'corner', maker, origin, coffee));
    page.open = () => { list.note(list.items.findIndex(q => q.label === tr('Driver', 'Kierowca')), this.driver.entered ? this.driver.name : ''); open(); }; page.live = () => { people.live(); if (this.rooms) list.note(list.items.indexOf(this.toRace), this.racers); }; page.live(s); return page;
  }
  // ---- somebody to race against: who shall it be, the search, the question when somebody was found in the middle of something else
  private onlinePage(): Page {
    const people = this.crowd(), rows = (): Item[] => { const n = this.count.looking; return [{ label: tr('Random opponent', 'Losowy rywal'), note: n ? tr(`Against whoever else is looking, ${n.toLocaleString(LOCALE)} right now`, `Z kimś, kto też szuka, teraz: ${n.toLocaleString(LOCALE)}`) : tr('Against whoever else is looking', 'Z kimś, kto też szuka'), run: () => this.look() }, { label: tr('A friend', 'Znajomy'), note: tr('You get a link, your friend opens it', 'Dostajesz link, znajomy go otwiera'), run: () => { this.road(); this.on.friend!(this.touch); } }, { id: 'touch', label: tr('Contact', 'Kontakt'), note: means(this.touch), run: () => pick(Switch.turned(PLACES, this.touch, 1, true)), turn: d => pick(Switch.turned(PLACES, this.touch, d)), size: [1130, 116, 20] }, ...(talk ? [{ ...talk.item(true), size: [1130, 116, 0] as const }] : [])]; };
    const pick = (t: Contact) => { saveContact(this.touch = t); way.set(t); }, way = new Switch(PLACES, pick), talk = this.voice && new VoiceEntry(this.voice); way.set(this.touch); const list = new List(rows(), 1130, 176, it => (it.id === 'touch' ? way.el : it.id ? talk!.el : discs(NUMBER, it.label === tr('A friend', 'Znajomy') ? NUMBER_TWO : '?'))), page = this.side('online', h('header', '', h('h1', '', tr('Race online', 'Wyścig online')), people.el, h('p', 'touch', tr('Driving needs a keyboard or a gamepad.', 'Do jazdy potrzebna jest klawiatura albo pad.'))), list, () => this.close(), [], this.full()); list.el.classList.add('roads'); page.el.querySelector('.hints')!.append(this.backHint()); page.live = () => { people.live(); talk?.live(); list.set(rows()); }; page.live(this.last!); return page;
  }
  /** The page of the search; it begins when there is none yet. */
  private look() {
    const S = this.seek!; tune(); if (!seeks(S.view)) S.start(this.driver.name, this.touch); if (this.pages.some(q => q.name === 'search')) return; const p = this.phase, page: Page = new SearchPage({ seek: S, me: this.driver.name, contact: this.touch, map: this.map, drive: () => (p === 'pause' ? this.on.resume() : p === 'finish' ? this.on.restart() : this.on.start()), stop: () => { S.stop(); this.drop(page); } }); this.open(page);
  }
  /** state of the search in the last picture; the page with the question */
  private was = 'off'; private asks: Page | null = null;
  /** The search of the game for one, in every picture: it goes on whatever the player does. */
  private at = 0; private hunt() {
    const S = this.seek, v = S?.view; if (!S || !v) return; const is = v.state, was = this.was, top = this.pages.at(-1); this.was = is; this.hud.quest.set(is === 'looking' || is === 'line' ? tr(`Looking for an opponent, ${waited(v.time)}`, `Szukanie rywala, ${waited(v.time)}`) : '');
    if (is !== was) { if (is === 'found') this.bell(); if (is === 'go') { this.road(); keepName(v.room, v.name); } if (is === 'off') this.drop(this.pages.find(q => q.name === 'search')); if (is === 'off' && v.news === 'silent') this.ask(); }
    if (is === 'found' && !v.me && !this.due && !this.asks) { if (top?.name === 'search') { if (!document.hidden) S.yes(); } else this.ask(); }
  }
  /** Somebody was found while the player did something else. The page stays when nothing came of it and says why. */
  private ask() {
    const S = this.seek!, v = S.view, who = v.name, bar = new Rest(), mark = new Mark(), marked = new Flag(mark.el, 'on'), title = new Txt(), text = new Txt(), a = h('h1'), b = h('p'); a.append(fitted(h('bdi', '', who), who, 1.04, 9), h('br'), title.node); b.append(text.node); if (this.asks) this.drop(this.asks);
    const stopped = this.phase === 'pause' && performance.now() - this.at < 500, end = () => { this.asks = null; this.drop(page); }, on = () => { end(); if (stopped && this.phase === 'pause') this.on.resume(); }, is = () => (v.state === 'found' ? 'asks' : v.state === 'off' ? 'silent' : 'lost'), items = (): Item[] => ({ asks: [{ label: tr('Race now', 'Jedziemy'), run: () => { end(); this.look(); S.yes(); } }, { label: tr('Not now', 'Nie teraz'), run: () => { S.stop(); on(); } }], lost: [{ label: tr('Go on', 'Dalej'), run: on }, { label: tr('Stop looking', 'Przestań szukać'), run: () => { S.stop(); on(); } }], silent: [{ label: tr('Look again', 'Szukaj znowu'), run: () => { end(); this.look(); } }, { label: tr('Not now', 'Nie teraz'), run: end }] })[is()];
    const list = new List(items()), page: Page = this.side('asked', h('header', '', h('b', 'number his', v.side ? NUMBER : NUMBER_TWO), a, b, mark.el, bar.el), list, () => items()[1].run()); page.live = () => {
      const k = is(); if (k !== 'asks' && v.state === 'go') return; if (list.set(items())) this.guard = performance.now() + 500; page.el.dataset.is = k; title.set(k === 'asks' ? tr('wants to race you', 'chce się ścigać') : k === 'lost' ? tr('has gone again', 'już nie czeka') : tr('wanted to race you', 'bez odpowiedzi')); text.set(k === 'asks' ? (this.phase === 'pause' ? tr('The stage stands still until you have decided.', 'Odcinek poczeka na twoją decyzję.') : tr('You have been looking for an opponent.', 'Szukasz przecież rywala.')) : k === 'lost' ? tr('The search goes on.', 'Szukanie trwa dalej.') : tr('Nobody has answered here, so the search has ended.', 'Nikt tu nie odpowiedział, więc szukanie się skończyło.')); bar.set(k === 'asks' ? v.left : 0); const both = agreed(this.touch, v); marked.set(k === 'asks' && !!both && both !== 'auto'); mark.set(both === 'on'); };
    this.asks = page; page.live(this.last!); this.guard = performance.now() + 800; this.open(page);                                  // the hand is still on the handbrake
  }

  // ---- an online race: the room, the menu during the race, the result
  /** The page that lies over the room: the search for the next opponent, a room without a place, a place that was given up. */
  private cover: { page: Page; is: string } | null = null;
  private station() {
    const R = this.race!, v = R.seek.view, idle = !this.isReady || this.phase === 'menu' || this.phase === 'finish', is = !idle ? '' : R.away ? 'away' : seeks(v) ? (this.isReady ? 'search' : '') : v.news === 'silent' && !R.code ? 'silent' : R.link === 'full' ? 'full' : ''; if (v.state === 'found' && this.was !== 'found') this.bell(); this.was = v.state;
    if (is === (this.cover?.is ?? '')) return; if (this.cover) { const p = this.cover.page; this.cover = null; this.drop(p); } if (!is) return; const page = is === 'search' ? this.nextPage(R) : this.closedPage(R, is as 'away'); this.cover = { page, is }; this.open(page);
  }
  /** The search on the page of a race: there is nothing to drive meanwhile. */
  private nextPage(R: RaceDesk): Page { const m = this.mate, o = { seek: R.seek, me: this.driver.name, contact: null, map: this.map, drive: null, stop: () => R.leave() }, page = m?.big && m.lights && this.phase === 'menu' ? new SearchPage(o, m.big, m.lights, true) : new SearchPage(o); if (m) m.big = m.lights = null; return page; }
  /** No place for this page: why, and what else can be done. */
  private closedPage(R: RaceDesk, is: 'away' | 'full' | 'silent'): Page {
    const sheet = is === 'full' ? new FullList(R) : null, a = new Txt(), b = new Txt(), p = (t: Txt) => { const e = h('p'); e.append(t.node); return e; }, other: Item[] = [{ label: tr('Random opponent', 'Losowy rywal'), run: () => R.next() }, { label: tr('Open your own room', 'Otwórz własny pokój'), run: () => R.fresh(this.touch) }, { label: tr('Drive alone', 'Jedź bez rywala'), run: () => R.leave() }];
    const list = new List(is === 'away' ? [{ label: tr('Come back in', 'Wróć do pokoju'), run: () => R.back() }, ...other] : is === 'silent' ? [{ ...other[0], label: tr('Look again', 'Szukaj znowu') }, ...other.slice(1)] : [other[1], other[0], other[2]]), page = this.side('closed', h('header', '', h('div', 'tape'), h('h1', '', is === 'full' ? tr('This room is full', 'Pokój jest pełny') : is === 'away' ? tr('You were away', 'Nie było cię') : tr('Nobody was here', 'Nikogo tu nie było')), p(a), p(b)), list, () => {}, [sheet?.el ?? null], this.full());
    page.live = () => { sheet?.update(this.driver.name); a.set(is === 'full' ? inside(R.full) : is === 'away' ? tr('Nobody has looked at this page, and somebody else wanted to drive.', 'Nikt nie zaglądał na tę stronę, a ktoś inny chciał jechać.') : tr(`${R.seek.view.name || 'Somebody'} wanted to race you, but nobody has answered on this page.`, `${R.seek.view.name || 'Rywal'}: propozycja wyścigu została bez odpowiedzi.`)); b.set(is === 'full' ? inLine(R.full) : is === 'away' ? tr('Your place in the room has gone to them.', 'Twoje miejsce w pokoju jest już zajęte.') : tr('The search has ended.', 'Szukanie się skończyło.')); }; page.live(this.last!); return page;
  }
  private roomPage(R: RaceDesk): Page {
    const v = R.view, sheet = new StartList(R, this.voice), title = new Txt(), text = new Txt(), a = h('h1'), b = h('p', 'now'), long = new Flag(a, 'long'), bad = new Flag(b, 'bad'), bar = new Rest(), copy = new Copy(R), pick = (t: Contact) => { if (t === v.choice) return; saveContact(this.touch = t); sheet.field.chosen(t); R.touch(t); }, way = new Switch(PLACES, pick), talk = this.voice && new VoiceEntry(this.voice), wait = (p: () => Page) => () => { if (v.starts) R.ready(false); this.open(p()); }; a.append(title.node); b.append(text.node);
    const items = (): Item[] => { const nobody = v.there === 'nobody', start: Item = v.other ? { id: 'reload', label: tr('Load the page again', 'Odśwież stronę'), run: () => location.reload() } : { id: 'ready', label: v.starts ? tr('Start now', 'Startuj od razu') : v.me ? tr('Not ready yet', 'Jeszcze chwila') : tr('Ready', 'Gotowe'), run: () => { if (v.me) R.ready(false); else if (this.test || this.driver.entered) R.ready(true); else this.open(this.entryPage(true)); } }; return [...(nobody ? [] : [start]), ...(v.starts ? [{ label: tr('Wait', 'Czekaj'), run: () => R.ready(false) }] : []), ...(R.random ? [{ label: tr('Next opponent', 'Następny rywal'), run: () => R.next() }] : nobody ? [{ id: 'copy', label: copy.label, run: copy.run }] : []),
      { id: 'touch', label: tr('Contact', 'Kontakt'), run: () => pick(Switch.turned(PLACES, v.choice, 1, true)), turn: d => pick(Switch.turned(PLACES, v.choice, d)) }, ...(talk ? [talk.item()] : []), ...(R.random ? [] : [{ label: tr('Driver', 'Kierowca'), note: this.driver.entered ? this.driver.name : '', run: () => this.open(this.entryPage(!this.test && !this.driver.entered)) }]), { label: tr('Settings', 'Ustawienia'), run: wait(() => this.settingsPage()) }, { label: tr('Controls', 'Sterowanie'), run: wait(() => this.controls()) }, { label: tr('Leave', 'Wyjdź'), run: () => R.leave() }]; };
    const list = new List(items(), 700, R.random ? 62 : 68, it => (it.id === 'touch' ? way.el : it.id === 'voice' ? talk!.el : key(it))), page = this.side('menu', h('header', '', a, b, bar.el, h('p', 'touch', tr('Driving needs a keyboard or a gamepad.', 'Do jazdy potrzebna jest klawiatura albo pad.'))), list, () => {}, [sheet.el, this.gpu ? slowGpuNote(this.gpu) : null], this.full()); page.el.classList.add('room'); const going = new Flag(page.el, 'going'); let was = v.there, me = v.me, undone = '';
    page.live = () => { if (v.there !== was) { if (was === 'nobody') this.bell(); was = v.there; undone = ''; } way.set(v.choice); talk?.live(); const why = sheet.update(this.driver.name); if (why === 'he' || sheet.talks) this.bell(); if (why && me && !v.me) undone = changed(why, v, upper(apart(mateOf(R), this.driver.name, R))); if (v.me) undone = ''; me = v.me; const o = orders(R, this.driver.name, undone); title.set(o.title); long.set(o.title.length > 12); text.set(o.text); bad.set(o.bad); const go = begun(R); going.set(go); if (go) this.guard = performance.now() + 150; else { bar.set(v.starts); if (list.set(items())) this.guard = performance.now() + 500; } }; page.live(this.last!); return page;
  }
  /** The race does not wait: only the hands are off the wheel. */
  private heldPage(s: HudState): Page {
    const R = this.race!, text = new Txt(), line = h('p'), talk = this.voice && new VoiceEntry(this.voice); line.append(text.node); const list = new List([{ label: tr('Continue', 'Jedź dalej'), run: () => this.on.resume() }, ...(talk ? [talk.item()] : []), { label: tr('Settings', 'Ustawienia'), run: () => this.open(this.settingsPage()) }, { label: tr('Controls', 'Sterowanie'), run: () => this.open(this.controls()) }, { label: tr('Leave race', 'Wyjdź z wyścigu'), run: () => R.lobby() }], talk ? 700 : 480, 72, it => (it.id === 'voice' ? talk!.el : null));
    const page = this.side('pause', h('header', '', h('h1', '', tr('Still racing', 'Wyścig trwa')), line), list, () => this.on.resume()); page.el.classList.add('held'); page.live = q => { talk?.live(); const v = R.view, g = v.gap, name = apart(nameOf(v), this.driver.name, R); text.set(v.left ? tr(`${name} has left the race`, `${name}: koniec jazdy`) : g === null ? tr('The race does not wait', 'Wyścig nie czeka') : tr(`${clock(Math.abs(g))} s ${g > 0 ? 'behind' : 'ahead of'} ${name}, ${distance(q.toGo, this.s.units)} to go`, `${name}: ${clock(Math.abs(g))} s ${g > 0 ? 'straty' : 'przewagi'}, do mety ${distance(q.toGo, this.s.units)}`)); }; page.live(s); return page;
  }
  /** The result, and in front of it the question to both: once more? */
  private resultPage(R: RaceDesk, s: HudState): Page {
    const v = R.view, c = new RaceCard(R, s, this.driver.name, this.map, this.s.units), ask = new Question(R, this.voice), title = new Txt(), text = new Txt(), a = h('h1'), b = h('p'), copy = new Copy(R), talk = this.voice && new VoiceEntry(this.voice); a.append(title.node); b.append(text.node);
    const items = (): Item[] => {
      const is = ask.is, gone = is === 'left' || is === 'no', yes: Item = { id: 'yes', label: v.me ? tr('Wait, not yet', 'Jeszcze chwila') : is === 'new' || is === 'comes' ? tr('Yes, race', 'Ścigamy się') : tr('Yes, race again', 'Rewanż'), run: () => { tune(); R.ready(!v.me); } }, next: Item = { label: tr('Next opponent', 'Następny rywal'), run: () => R.next() }, link: Item = { id: 'copy', label: copy.label, run: copy.run };
      return [...(gone ? [] : [yes]), ...(R.random ? [next] : gone ? [link] : v.me ? [] : [{ label: tr('No thanks', 'Nie, dzięki'), run: () => R.decline() }]), ...(talk ? [talk.item()] : []), { label: tr('Watch replay', 'Powtórka'), run: () => this.on.replay() }, ...(R.random ? [] : [{ label: tr('Back to the room', 'Wróć do pokoju'), run: () => R.lobby() }]), { label: tr('Leave', 'Wyjdź'), run: () => R.leave() }];
    };
    ask.update(this.driver.name); const list = new List(items(), 700, 56, it => (it.id === 'voice' ? talk!.el : key(it))), page = this.side('finish', h('header', '', a, b), list, () => (R.random ? undefined : R.lobby()), [c.el]); page.el.insertBefore(ask.el, list.el); page.el.classList.add('rematch'); const going = new Flag(page.el, 'going'); let was = ask.is, me = v.me, said = ''; page.live = () => {
      const go = begun(R); going.set(go); if (go) { ask.update(this.driver.name); me = v.me; this.guard = performance.now() + 150; return; }
      talk?.live(); c.update(); const [x, y] = c.words(), is = ask.update(this.driver.name); if (x !== said) { said = x; a.style.fontSize = ''; fitted(a, x, .86, this.el.classList.contains('narrow') ? 6.2 : 8.2, .4); } title.set(x); text.set(y); if (is !== was) { if (is === 'wants' || is === 'new') this.bell(); was = is; } if (ask.changed === 'he' || ask.talks) this.bell(); if (list.set(items()) && v.me === me) this.guard = performance.now() + 500; me = v.me; }; page.live(s); return page;
  }

  /** From the menu: all stages with all cars, and from there the table of each one. Without a table of the world only what this computer knows. */
  private bestPage(): Page {
    if (!this.scored) return this.timesPage(); this.table(); const o = { driver: this.driver, scores: this.scores, close: () => this.close() };
    return new OverviewPage({ ...o, back: this.backHint(), open: (stage, car) => this.open(new TimesPage({ ...o, stage, car, board: boardFor(stage.id, car.id), key: keyOf(stage, car), units: this.s.units, mark: null, back: this.backHint() })) });
  }
  private timesPage(mark: Entry | null = null): Page { this.table(); return new TimesPage({ stage: STAGE, car: MODEL, board: this.scores.board, units: this.s.units, mark, driver: this.driver, scores: this.scored ? this.scores : null, back: this.backHint(), close: () => this.close() }); }
  /** Before the stage is loaded its number comes out of the list (src/net/boards.ts). */
  private table() { if (this.scores.board < 0) this.scores.board = this.board ? this.board() : GROUND === STAGE.ground ? boardFor(STAGE.id, MODEL.id) : -1; }
  private get way() { return distance(STAGE.finish - STAGE.start, this.s.units); }
  /** first = in front of the first start, else somebody only changes the name */
  private entryPage(first: boolean, then?: () => void, text?: string): Page {
    if (first) this.guard = performance.now() + 500;                                                    // a second, impatient Enter must not open the page of the author
    return new EntryForm(this.driver, first, [[tr('Car', 'Auto'), MODEL.texts.name], [tr('Stage', 'Odcinek'), this.way], [tr('Road', 'Droga'), surfaceOf(GROUND, STAGE)]], { text: text ?? (this.race ? tr('Ready', 'Gotowe') : undefined), save: name => { this.driver = { ...this.driver, name, entered: true }; if (!this.test) saveDriver(this.driver); this.race?.called(name); }, go: () => { if (then) { this.close(); then(); return; } if (first && !this.race) { this.on.start(); return; } this.close(); if (first) this.race!.ready(true); }, back: () => this.close() }, this.el.dataset.input !== 'touch', this.net, this.scored, this.scored && this.scores.any ? () => this.scores.remove(this.driver.id) : undefined);
  }
  private pausePage(s: HudState): Page {
    const people = this.crowd(), items = (): Item[] => { const v = this.seek?.view, on = !!v && seeks(v); return [{ label: tr('Continue', 'Jedź dalej'), run: () => this.on.resume() }, ...(this.cup ? [] : [{ label: tr('Restart stage', 'Zacznij od nowa'), run: () => this.on.restart() }]), ...(on ? [{ label: tr('Stop looking', 'Przestań szukać'), note: waited(v.time), run: () => this.seek!.stop() }] : []), { label: tr('Settings', 'Ustawienia'), run: () => this.open(this.settingsPage()) }, { label: tr('Controls', 'Sterowanie'), run: () => this.open(this.controls()) }, { label: tr('Leave stage', 'Wyjdź do menu'), run: () => { if (this.cup) this.open(this.surePage(tr('Leave this stage?', 'Zostawić ten odcinek?'), tr(`It counts as not finished: ${MISSED_TEXT}. You cannot drive it again in this championship.`, `Będzie nieukończony: ${MISSED_TEXT}. W tych mistrzostwach nie da się go powtórzyć.`), tr('Leave stage', 'Wyjdź do menu'), () => this.on.menu())); else this.on.menu(); } }]; }, list = new List(items());
    const page = this.side('pause', h('header', '', h('h1', '', tr('Paused', 'Pauza')), h('p', '', tr(`${clock(s.time, 1, true)}, ${distance(s.toGo, this.s.units)} to go`, `${clock(s.time, 1, true)}, do mety ${distance(s.toGo, this.s.units)}`)), people.el), list, () => this.on.resume(), [this.gpu ? slowGpuNote(this.gpu) : null]); page.live = () => { people.live(); list.set(items()); }; page.live(s); return page;
  }
  /** The run goes to the table of the world while the instruments still stand, so that the place is there with the time card. Runs of the computer and of tests stay here. */
  private send(s: HudState) { const r = s.result; this.world = null; if (!this.scored || !r || r.driver === 'computer' || this.test || this.race) return; this.table(); this.world = this.scores.send(r, this.driver.id, this.driver.name, this.s.gearbox, this.s.steeringHelp); }
  /** The time card of this run was open before: somebody comes back from the replay. */
  private known(s: HudState) { const r = s.result, e = this.entry; return !!r && !!e && r.time === e.time && r.topSpeed === e.topSpeed; }
  private finish(s: HudState) {
    const r = s.result, again = this.known(s); this.due = 0; if (r && !again) { this.entry = { time: r.time, splits: [...r.splits], penalties: r.penalties, topSpeed: r.topSpeed, gearbox: this.s.gearbox, date: Date.now(), name: this.driver.name, help: this.s.steeringHelp }; if (r.driver !== 'computer' && !this.race) addEntry(this.entry); }   // runs of the computer and of tests do not count
    if (this.race && r) { const page = this.resultPage(this.race, s); page.el.classList.toggle('fresh', !again); if (!again) this.guard = performance.now() + 800; this.open(page); return; }
    const c = card(s, this.map, this.s.units, r?.driver === 'computer' ? tr('Computer', 'Komputer') : this.driver.name, !!this.world); void this.world?.then(() => { const b = this.scores.table, t = r ? cut(r.time) : 0, best = this.scores.best(this.driver.name), tag = this.scores.tag(this.driver.id, this.driver.name); if (!b) return c.world(null); const known = best !== null && best < t, w = standing(b, known ? best : t, tag); c.world(w, known); });
    let copied = tr('Copy result', 'Kopiuj wynik'); const say = (t: string) => { copied = t; setTimeout(() => { copied = tr('Copy result', 'Kopiuj wynik'); }, 1600); };
    const C = this.cup, next = C && nextOf(C), first: Item[] = !C ? [{ label: tr('Drive again', 'Jeszcze raz'), run: () => this.on.restart() }, this.following(), this.other(() => this.on.restart())] : [...(next ? [{ label: tr('Next stage', 'Następny odcinek'), note: next.texts.name, run: () => this.drive(C) }] : []), { label: tr('Championship', 'Mistrzostwa'), note: tr(`${C.runs.length} of ${C.stages.length}`, `${C.runs.length} z ${C.stages.length}`), run: () => this.open(this.cupPage()) }];
    const items = (): Item[] => [...first, ...(this.rooms && this.racers ? [{ ...this.toRace, note: this.racers }] : []), { label: tr('Watch replay', 'Powtórka'), run: () => this.on.replay() }, ...(this.video ? [{ label: tr('Save video', 'Zapisz wideo'), note: this.video.note, run: () => this.video!.film() }] : []), { id: 'copy', label: copied, run: () => { (navigator.clipboard?.writeText(c.text) ?? Promise.reject()).then(() => say(tr('Copied', 'Skopiowano')), () => say(tr('Not allowed here', 'Nie udało się'))); } }, { label: tr('Best times', 'Najlepsze czasy'), run: () => this.open(this.timesPage(this.entry)) }, { label: tr('Main menu', 'Menu główne'), run: () => this.on.menu() }], list = new List(items(), 640);
    const page = this.side('finish', null, list, () => this.on.menu(), [c.el]); page.live = () => { list.set(items()); }; page.el.classList.toggle('fresh', !again); if (!again) this.guard = performance.now() + 800; this.open(page);   // a hand still on the handbrake must not start the stage again
  }
  /** A list on the left. `links` = more places to choose after the last entry, in the order of the arrow keys; what is not yet on the screen is put on the page. */
  private side(name: string, title: Node | null, list: List, back: () => void, extra: (Node | null)[] = [], links: HTMLElement[] = []): Page {
    let on: HTMLElement | null = null; const last = () => list.items.length - 1, to = (i: number) => links[i].focus({ preventScroll: true }); list.el.addEventListener('focusin', () => { on = null; }); for (const l of links) { l.onfocus = () => { on = l; list.el.classList.add('away'); }; l.onblur = () => list.el.classList.remove('away'); }
    const nav = (n: Nav) => {
      const at = links.indexOf(document.activeElement as HTMLElement), k = at + (n === 'up' ? -1 : 1); if (n === 'back') back(); else if (at < 0 && (n === 'left' || n === 'right') && list.items[list.index].turn) return list.nav(n); else if (at >= 0) { if (n === 'ok') links[at].click(); else if (n === 'left') list.select(list.index); else if (n !== 'right') { if (links[k]) to(k); else list.select(k < 0 ? last() : 0); } }
      else if (links.length && n === 'down' && list.index === last()) to(0); else if (links.length && ((n === 'up' && !list.index) || n === 'right')) to(links.length - 1); else return list.nav(n); return true;
    };
    return { name, el: h('section', 'page side ' + name, title, list.el, h('footer', 'hints', hint('↑ ↓', tr('choose', 'wybór'), tr('Stick', 'Gałka')), hint('Enter', tr('open', 'otwórz'), 'A')), ...extra, ...links), open: () => { if (on) on.focus({ preventScroll: true }); else list.select(list.index); }, nav };
  }
  /** The button in the upper right corner; a phone that knows no full screen gets none. */
  private full() { return document.fullscreenEnabled ? [fullButton(() => this.on.fullscreen())] : []; }
  private settingsPage(): Page {
    const help = h('p', 'help'), rows = new SettingsRows(this.s, s => this.change(s), r => { help.textContent = r.help; }, this.voice && this.net ? [] : VOICE_ROWS);
    return { name: 'settings', el: h('section', 'page plate settings', h('header', '', h('h2', '', tr('Settings', 'Ustawienia')), help), longer(h('div', 'body', rows.el)), h('footer', 'hints', hint('↑ ↓', tr('choose', 'wybór'), tr('Stick', 'Gałka')), hint('← →', tr('change', 'zmiana'), tr('Stick', 'Gałka')), this.backHint())), open: () => rows.select(rows.index), nav: n => n === 'back' ? (this.close(), true) : rows.nav(n) };
  }
  private controls(): Page { return this.plain('controls plate', controlsPage(!!this.race, this.voice ? voiceKeys(this.voice.view) : [])); }
  private plain(cls: string, body: HTMLElement): Page {
    const footer = h('footer', 'hints', this.backHint());
    if (cls === 'controls plate') {
      const wheel = h('button', 'wheel-link', hint('W', tr('Set up steering wheel', 'Ustaw kierownicę')));
      wheel.onclick = () => this.open(wheelPage(() => this.close(), this.net));
      footer.append(wheel);
    }
    const el = h('section', 'page ' + cls, longer(body), footer); el.tabIndex = -1; return { name: cls.split(' ')[0], el, open: () => el.focus({ preventScroll: true }), nav: n => { if (n === 'back' || n === 'ok') this.close(); else if (n === 'up' || n === 'down') body.scrollBy(0, (n === 'up' ? -.25 : .25) * body.clientHeight); return true; } };
  }
  private backHint() { const e = h('button', 'back', hint('Esc', tr('back', 'wstecz'), 'B')); e.type = 'button'; e.tabIndex = -1; e.addEventListener('click', () => this.close()); return e; }

  // ------------------------------------------------------------------ input
  /** The hints name keys or buttons, depending on what was used last. */
  private device(pad: boolean) { const n = pad ? 'pad' : 'keys'; if (this.el.dataset.input !== n) { this.el.dataset.input = n; this.hud.pad = pad; } }
  private plugged = () => this.device(true);
  private whole = () => { this.el.classList.toggle('whole', !!document.fullscreenElement); };
  private keydown = (e: KeyboardEvent) => {
    this.device(false); this.hud.touch(); const top = this.pages.at(-1); if (top instanceof EntryForm) return this.write(top, e); const n = KEYS[e.code], own = this.mine.has(e.code), stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (top?.name === 'wheel') {
      if (e.code === 'Escape') { stop(); if (!e.repeat) this.close(); }
      else if (e.repeat && (e.key === 'Enter' || e.code === 'Space')) stop();
      return;
    }
    if (top?.name === 'controls' && e.code === 'KeyW' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) {
      stop(); this.open(wheelPage(() => this.close(), this.net)); return;
    }
    if (e.repeat && own && !top) return stop();                                                         // the key that closed a page is still down
    if (e.metaKey || e.altKey || (e.ctrlKey && top)) return;
    if (!e.repeat && (this.isReady || this.waits) && !this.dead) { if (e.code === 'KeyF') { stop(); this.mine.add(e.code); this.on.fullscreen(); return; } if (e.code === 'KeyH' && this.pages.length < 2) { stop(); this.mine.add(e.code); this.change({ ...this.s, hud: !this.s.hud }); return; } }
    if (!top && n && !this.isReady && !e.repeat && this.early(n)) { stop(); this.mine.add(e.code); return; }
    if (!top || !n) return; stop(); const link = document.activeElement; if (n === 'ok' && link instanceof HTMLAnchorElement) { if (!e.repeat) { this.mine.add(e.code); link.click(); } return; }
    if (e.repeat && (!own || n === 'ok' || n === 'back')) return;                                       // held down since the drive, or a key that must not repeat
    this.mine.add(e.code); if (performance.now() > this.guard) top.nav(n);
  };
  /** Keys on the entry form: a few choose, all others write the name. None of them reaches the game. */
  private write(form: EntryForm, e: KeyboardEvent) {
    e.stopImmediatePropagation(); const n = FORM[e.code] ?? (e.code === 'Space' && !form.writing ? 'ok' : undefined), command = e.metaKey || e.ctrlKey || e.altKey; if (e.isComposing || e.keyCode === 229) return;                                                  // the keyboard of another language is choosing a letter
    if (command || !n) { this.mine.add(e.code); if (!e.metaKey && !(e.ctrlKey && !e.altKey) && (e.key.length === 1 || e.code === 'Backspace')) form.write(); return; }
    e.preventDefault(); if (e.repeat && (!this.mine.has(e.code) || n === 'ok' || n === 'back')) return; this.mine.add(e.code); if (performance.now() > this.guard) form.nav(n);
  }
  /** What can be done on the loading screen of a race: copy the link, end the search. */
  private early(n: Nav) { if (n === 'ok') return this.load.ok(); if (n === 'back' && this.race && seeks(this.race.seek.view)) { this.race.leave(); return true; } return false; }
  private keyup = (e: KeyboardEvent) => { if (this.mine.delete(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); } };
  private pointer = () => { this.moved = performance.now(); this.hud.touch(); };

  private buttons(): Set<Nav> {
    const down = new Set<Nav>(); for (const g of navigator.getGamepads?.() ?? []) { if (!g) continue; for (const i in PAD) if (g.buttons[+i]?.pressed) down.add(PAD[i]); if (isWheel(g)) continue; const x = g.axes[0] ?? 0, y = g.axes[1] ?? 0; if (Math.abs(y) > .6 && Math.abs(y) > Math.abs(x)) down.add(y < 0 ? 'up' : 'down'); else if (Math.abs(x) > .6) down.add(x < 0 ? 'left' : 'right'); } return down;
  }
  /** Gamepad: buttons and left stick, directions repeat. */
  private pad() {
    const page = this.pages.at(-1);
    if (page?.update) { page.update(); return; }
    const now = performance.now(), down = this.buttons(), before = this.held; this.held = down; if (down.size) this.device(true);
    for (const n of down) { const first = !before.has(n); if (first || (now > this.repeatAt && n !== 'ok' && n !== 'back')) { this.repeatAt = now + (first ? 400 : 110); if (now > this.guard) { if (page) page.nav(n, true); else if (!this.isReady && first) this.early(n); } return; } }
  }

  /** 1 rem = 100 px of the 1920 × 1080 layout, in steps of 1/24, so that lines and figures stay sharp in the usual windows. At least half the size, as long as the instruments fit beside each other. */
  private resize = () => { const w = innerWidth, narrow = w < 760 && innerHeight > w * 1.35, k = Math.min(w / 1920, innerHeight / 1080), u = narrow ? Math.min(w / 760, innerHeight / 1600) : Math.min(w / 1800, Math.max(12, Math.round(k * 24)) / 24); document.documentElement.style.fontSize = 100 * u + 'px'; this.el.classList.toggle('narrow', narrow); this.el.classList.toggle('tight', w / u < 1420); this.el.classList.toggle('slim', w / u < 1915); this.el.classList.toggle('high', innerHeight / u > 1230); this.el.classList.toggle('low', !narrow && innerHeight / u < 1072); this.el.classList.toggle('short', !narrow && innerHeight / u < 940); };
}
