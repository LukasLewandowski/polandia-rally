/** The pages that do not need the running game: loading screen, controls, credits, time card, and the page for browsers that cannot show the stage. */
import { MODEL } from '../content/cars';
import { STAGE } from '../content/stages';
import type { HudState } from '../types';
import { AUTHOR } from './author';
import { Txt, h, markup } from './dom';
import { clock, delta, distance, speed, type Units } from './format';
import type { StageMap } from './map';
import { paper } from './paper';
import { asText } from './results';
import { BigMap, keptRoad } from './roadmap';
import { driveHints } from './hud';
import { ABOUT, ABOUT_TWO, FULL, NUMBER } from './names';
import { signFor } from './sign';
import { count, type Standing } from './times';
import { keys, pads } from './widgets';
import { languageButton } from './language';
import { tr } from '../content/lang';

const p = (cls: string, ...t: (string | Node)[]) => h('p', cls, ...t);

/** A link in a text; it opens beside the game. */
const link = (text: string, to: string) => { const a = h('a', '', text); a.href = to; a.target = '_blank'; a.rel = 'noopener'; return a; };

/** The road sign with the name of the stage. */
export const titleSign = () => signFor(STAGE.texts.name);

/** Frame of the film as background; stays away when the file is missing. */
function still(): HTMLElement { const e = h('div', 'still'), img = new Image(); img.alt = ''; img.onload = () => { e.append(img); requestAnimationFrame(() => e.classList.add('on')); }; img.src = 'assets/' + STAGE.still; return e; }

// ------------------------------------------------------------------ loading
export interface LoadPage { el: HTMLElement; set(progress: number, step: string, detail?: string): void; setMap(m: StageMap): void; tick(): void; /** Enter was pressed: true = it was meant for this page */ ok(): boolean }
/** The other player of an online race, while both pages load (Arrival in race.ts). */
export interface LoadMate { /** what stands beside the own figure */ readonly el: HTMLElement; /** start numbers: the own one, his */ readonly numbers: readonly [string, string]; /** his disc is on the drawing */ readonly met: boolean; /** the drawing, told before the first tick; he moves on it by himself */ draws(big: BigMap): void; /** below the keys: how to get away from here */ readonly quit?: HTMLElement; tick(dt: number): void; ok(): boolean }

/** mate = the page of a race: whoever else comes into the picture, and how far he is, is his business */
export function loadPage(mate: LoadMate | null = null): LoadPage {
  const step = new Txt(), detail = new Txt(), pct = new Txt(), name = h('b', 'step'), more = h('span', 'detail'), num = h('b', 'pct'), no = new Txt(), plate = h('b', 'number'), big = new BigMap(!!mate); name.append(step.node); more.append(detail.node); num.append(pct.node, h('small', '', '%')); plate.append(no.node);
  const el = h('section', mate ? 'load two' : 'load', still(), h('header', '', titleSign(), p('sub', mate ? ABOUT_TWO : ABOUT)), big.el, h('div', 'state', mate ? plate : null, num, h('div', '', name, more)), mate?.el ?? null, h('footer', 'hints', ...driveHints()), mate?.quit ?? null); let last = performance.now();
  const road = mate && keptRoad(); if (road) big.setMap(road, true); mate?.draws(big);
  return {
    el, ok: () => mate?.ok() ?? false,
    set(f, s, more) { big.own.target = Math.max(big.own.target, Math.min(1, f)); if (s) step.set(s); if (more !== undefined) detail.set(more); },
    setMap(m) { big.setMap(m); },
    tick() {
      const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now;
      if (mate && big.his) { mate.tick(dt); big.met = mate.met; el.classList.toggle('both', mate.met); const [a, b] = mate.numbers; big.own.no.set(a); no.set(a); big.his.no.set(b); }
      big.tick(dt); pct.set(String(Math.floor(big.own.shown * 100 + 1e-6)));
    },
  };
}

// ------------------------------------------------------------------ controls
export type Keys = [group: string, rows: [what: string, keys: string, pad: string][]];
const CONTROLS: Keys[] = [
  [tr('Driving', 'Jazda'), [[tr('Throttle', 'Gaz'), '↑ / W', 'RT'], [tr('Brake, reverse', 'Hamulec, wsteczny'), '↓ / S', 'LT'], [tr('Steer', 'Skręt'), '← → / A D', tr('Left_stick', 'Lewa_gałka')], [tr('Handbrake', 'Hamulec ręczny'), tr('Space', 'Spacja'), 'A'], [tr('Gear up, gear down', 'Bieg w górę, w dół'), 'E Q / Shift Z', 'RB LB'], [tr('Back to the road', 'Powrót na drogę'), 'R', 'Y']]],
  [tr('View', 'Widok'), [[tr('Camera', 'Kamera'), 'C', 'X'], [tr('Look back', 'Spojrzenie w tył'), 'V', 'B'], [tr('Look around, zoom', 'Rozglądanie się, zoom'), tr('Mouse drag, Wheel', 'Mysz przeciągnij, Kółko'), tr('Right_stick', 'Prawa_gałka')], [tr('Instruments on, off', 'Wskaźniki'), 'H', ''], [tr('Full screen', 'Pełny ekran'), 'F', '']]],
  [tr('Stage', 'Odcinek'), [[tr('Pause', 'Pauza'), 'Esc / P', 'Menu'], [tr('Restart', 'Od nowa'), 'Enter', 'View']]]];
/** race = nothing stands still there and nobody starts again: other words, and the keys that only two need (more) */
export function controlsPage(race = false, more: Keys[1] = []): HTMLElement {
  const body = h('div', more.length ? 'body dense' : 'body', h('header', '', h('h2', '', tr('Controls', 'Sterowanie')), h('span', 'th', tr('Keyboard', 'Klawiatura')), h('span', 'th', tr('Gamepad', 'Pad'))));
  for (const [g, rows] of race ? [...CONTROLS.slice(0, 2), [tr('Race online', 'Wyścig online'), [[tr('Menu, no pause', 'Menu, bez pauzy'), 'Esc / P', 'Menu'], ...more]] satisfies Keys] : CONTROLS) { const f = h('div', 'group', h('h3', '', g)); for (const [a, k, b] of rows) f.append(h('span', 'name', a), keys(k), b ? pads(b) : h('span')); body.append(f); } return body;
}

// ------------------------------------------------------------------ credits
const CREDITS: [string, string | (() => Node)][] = [[tr('The original', 'Oryginał'), () => h('span', '', tr(`This game uses the work of ${AUTHOR.fullName}: it is a modified version of RallyBench. `, `Ta gra używa tego, co zrobił ${AUTHOR.fullName}: to zmieniona wersja jego RallyBench. `), link(tr('Play the original', 'Zagraj w oryginał'), AUTHOR.game), tr(' or see ', ' albo zobacz '), link(tr('its repository', 'jego repozytorium'), AUTHOR.repo), '.')], [tr('Film and game', 'Film i gra'), tr('Made with Claude: first a short film in Blender, then the same stage for the browser.', 'Powstały razem z Claude: najpierw krótki film w Blenderze, potem ten sam odcinek w przeglądarce.')], [tr('Surfaces and sky', 'Powierzchnie i niebo'), tr('Scans from Poly Haven, public domain (CC0). Thank you.', 'Skany z Poly Haven, domena publiczna (CC0). Dziękujemy.')],
  [tr('Everything else', 'Cała reszta'), tr('Car, driver, road, forest, rain and sound were drawn, modelled or computed for this game.', 'Auto, kierowca, droga, las, deszcz i dźwięk są narysowane, wymodelowane albo policzone dla tej gry.')], [tr('Letters', 'Litery'), tr('Tektur by Adam Jagosz and Lato by Łukasz Dziedzic, two typefaces from Poland (SIL Open Font License).', 'Tektur Adama Jagosza i Lato Łukasza Dziedzica, dwa kroje z Polski (SIL Open Font License).')], [tr('Not real', 'Zmyślone'), tr(`${MODEL.texts.name}, KESTREL, NORDLYS, HALDEN, ISBRE and FJELLRADIO are invented. So is the road of the stage: only the name ${STAGE.texts.name} is real.`, `${MODEL.texts.name}, KESTREL, NORDLYS, HALDEN, ISBRE i FJELLRADIO nie istnieją. Trasa odcinka też: prawdziwa jest tylko nazwa ${STAGE.texts.name}.`)]];
export function creditsPage(): HTMLElement { const l = h('dl'); for (const [who, what] of CREDITS) l.append(h('dt', '', who), h('dd', '', typeof what === 'string' ? what : what())); return h('div', 'body', h('header', '', h('h2', '', tr('Credits', 'Twórcy'))), l); }

// ------------------------------------------------------------------ what is stored, and how it goes away again
const ISSUES = 'https://github.com/LukasLewandowski/rally-one/issues';
/** world: only true with a table of the world */
const PRIVACY: { who: string; what: string | (() => Node); world?: boolean; race?: boolean }[] = [
  { world: true, who: tr('World table', 'Tabela świata'), what: tr('Your best run goes there: name, day, times and data of the drive, with the keys and pedals you used. Everybody can see it. A random number of this browser goes along, hidden from others, so that you can remove the run.', 'Trafia tam Twój najlepszy przejazd: podpis, dzień, czasy i dane jazdy, razem z zapisem klawiszy i pedałów. Widzą go wszyscy. Ukryty losowy numer tej przeglądarki pozwala Ci go usunąć.') },
  { world: true, who: tr('Remove it', 'Jak to usunąć'), what: () => h('span', '', tr('Menu, Driver, "Remove my times from the world table". Do it before you clear the data of the browser. Too late? ', 'Menu, Kierowca, „Usuń moje czasy z tabeli świata”. Zrób to przed czyszczeniem danych przeglądarki. Za późno? '), link(tr('Write to us', 'Napisz do nas'), ISSUES), '.') },
  { race: true, who: tr('Race with a friend', 'Wyścig ze znajomym'), what: tr('The two computers connect straight to each other and so learn each other\'s IP address. Our server only brings you together and passes on what cannot go straight. Nothing of it is stored, nor is your voice.', 'Wasze komputery łączą się bezpośrednio i poznają nawzajem swoje adresy IP. Nasz serwer tylko was łączy i przekazuje dane, gdy nie da się wprost. Niczego nie zapisuje, rozmowy też nie.') },
  { who: tr('This browser', 'Ta przeglądarka'), what: tr('Name, settings, times and files of the game stay here until you clear the data of this page.', 'Podpis, ustawienia, czasy i pliki gry zostają tutaj, dopóki nie wyczyścisz danych tej strony.') },
  { who: tr('Not here', 'Czego tu nie ma'), what: tr('Accounts, e-mail, advertising, tracking. The game sets no cookies.', 'Kont, e-maili, reklam i śledzenia. Gra nie zapisuje ciasteczek.') },
  { world: true, who: tr('IP address', 'Adres IP'), what: tr('Cloudflare delivers the game and sees it, as every server does. We only keep a scrambled mark of it against spam, worthless after an hour.', 'Grę dostarcza Cloudflare i widzi go jak każdy serwer. My trzymamy tylko jego skrót przeciw spamowi, bezużyteczny po godzinie.') }];
export function privacyPage(world: boolean, race = false): HTMLElement { const l = h('dl'); for (const q of PRIVACY) if ((world || !q.world) && (race || !q.race)) l.append(h('dt', '', q.who), h('dd', '', typeof q.what === 'string' ? q.what : q.what())); return h('div', 'body', h('header', '', h('h2', '', tr('Your data', 'Twoje dane'))), l); }

// ------------------------------------------------------------------ paper: the time card
const head = (left: string, line: string | Node, right: Node) => h('header', '', h('div', '', h('h2', '', left), p('', line)), right);
/** Something that was stamped or written on the form; n = number of the row, so that the ink is worn differently everywhere. */
export const inked = <E extends HTMLElement>(e: E, n: number): E => { e.classList.add('inked'); e.style.setProperty('--n', String(n)); return e; };
/** A stamped time: the form has a box for every figure, colon and point are printed. */
export function figures(t: string, n: number): Node[] {
  return [...t].map(c => { if (!/[0-9A-Z]/.test(c)) return h('span', 'pt', c); return h('span', 'fig', inked(h('b', '', c), n)); });
}

/** world(): fills in the place in the table of the world as soon as it is known, null = the table cannot be reached. known = the driver's best run is another one. */
export function card(s: HudState, map: StageMap | null, units: Units, driver = '', ranked = false): { el: HTMLElement; text: string; world(w: Standing | null, known?: boolean): void } {
  const r = s.result ?? { time: s.time, splits: [], penalties: 0, best: false, previousBest: null, topSpeed: 0 }, way = map ? map.finish - map.start : STAGE.finish - STAGE.start, whole = r.splits.length === (map?.splits.length ?? STAGE.splits.length), best = r.best ? r.time : r.previousBest, rows = h('div', 'rows', h('span', 'th', tr('Control', 'Punkt')), h('span', 'th', tr('Time', 'Czas')), h('span', 'th', tr('To best', 'Różnica'))); let n = 0;
  const row = (cls: string, a: string, b: string, time: Node[], diff: Node | string) => { rows.append(h('span', 'name ' + cls, a, h('small', '', b)), h('span', 'time ' + cls, ...time), h('span', 'diff ' + cls, typeof diff !== 'string' ? diff : diff ? inked(h('b', '', diff), n) : null)); n++; };
  r.splits.forEach((t, i) => { const d = s.splits[i]?.delta; row('', tr('Split ', 'Międzyczas ') + (i + 1), map ? distance(map.splits[i] - map.start, units) : '', figures(clock(t, 2, true), n), d == null ? '' : delta(d)); }); if (r.penalties) row('red', tr('Penalties', 'Kara'), '', [inked(h('b', '', `+${r.penalties.toFixed(0)} s`), n)], h('small', '', tr('in the time', 'wliczona w czas')));
  row('total', tr('Finish', 'Meta'), distance(way, units), figures(clock(r.time, 2, true), n), r.previousBest !== null ? delta(r.time - r.previousBest) : '');
  const foot = (a: string, b: string) => h('div', '', h('small', '', a), h('b', '', b)), stamp = r.best ? h('div', 'stamp', r.previousBest === null ? tr('First time', 'Debiut') : tr('New best', 'Rekord')) : null; stamp?.style.setProperty('--n', String(n + 1)); const place = ranked ? [foot(tr('Place in the world', 'Miejsce na świecie'), ''), foot(tr('To the first', 'Do pierwszego'), ''), foot(tr('To the next', 'Do następnego'), '')] : [];
  paper(document.documentElement); const el = h('div', 'paper card', head(tr('Time card', 'Karta drogowa'), driver ? h('span', 'who', tr('Driver', 'Kierowca'), inked(h('bdi', '', driver), 3)) : STAGE.texts.title, h('span', 'box', NUMBER)), rows, h('div', 'foot', foot(tr('Top speed', 'Prędkość maks.'), `${speed(r.topSpeed, units)} ${units}`), foot(tr('Average', 'Średnia'), whole ? `${speed(way / Math.max(1, r.time - r.penalties), units)} ${units}` : '–'), foot(tr('Best time', 'Najlepszy czas'), best === null ? '–' : clock(best, 2, true)), ...place), h('footer', '', FULL), stamp);
  const fill = (i: number, a: string, b: string) => { place[i].firstElementChild!.textContent = a; place[i].lastElementChild!.replaceChildren(...b ? [inked(h('span', '', b), i + 5)] : []); };
  return { el, text: asText(r, way, units, driver), world(w, known = false) {
    if (!ranked) return; if (!w) { place[0].replaceChildren(h('small', 'later', tr('The world table cannot be reached now, your best run is sent later.', 'Tabela świata jest teraz niedostępna, najlepszy przejazd wyślemy później.'))); place[1].remove(); place[2].remove(); return; }
    fill(0, known ? tr('Your best in the world', 'Twój rekord na świecie') : tr('Place in the world', 'Miejsce na świecie'), tr(`${count(w.place)} of ${count(w.of)}`, `${count(w.place)} z ${count(w.of)}`)); fill(1, tr('To the first', 'Do pierwszego'), w.first ? delta(w.first) : '–'); fill(2, !w.next ? tr('To the next', 'Do następnego') : tr(`To ${w.next.top ? 'the top' : 'place'} ${count(w.next.place)}`, `Do ${count(w.next.place)}.`), w.next ? delta(w.next.behind) : '–'); if (stamp && !known && w.place === 1 && w.of > 1) stamp.textContent = tr('World best', 'Rekord świata');
  } };
}

// ------------------------------------------------------------------ the browser draws with the slow one of two graphics cards
/** Chrome on Windows does not follow the wish for the fast card (crbug.com/369219127); only the settings of Windows help. */
export function slowGpuNote(name: string): HTMLElement {
  const way = h('span', 'path'); for (const w of [tr('Windows Settings', 'Ustawienia Windows'), 'System', tr('Display', 'Ekran'), tr('Graphics', 'Grafika')]) way.append(h('span', '', w)); const card = name.replace(/\s*\((TM|R|C)\)/gi, '').trim();
  return h('aside', 'gpu', p('', tr(`Your browser uses ${card || 'the built-in graphics chip'}. If you have a faster graphics card:`, `Przeglądarka rysuje na: ${card || 'układ wbudowany w procesor'}. Jeśli masz szybszą kartę graficzną:`)), way, p('', tr('Add your browser there, choose High performance, then restart the browser.', 'Dodaj tam przeglądarkę, wybierz „Wysoka wydajność” i uruchom ją ponownie.')));
}

// ------------------------------------------------------------------ cannot run
/** Who has WebGPU, and from which version on. State of December 2026, kept at github.com/gpuweb/gpuweb/wiki/Implementation-Status */
const HAVE = [['Chrome, Edge', tr('113 or newer on Windows and Mac', 'od wersji 113 na Windowsie i Macu')], ['Safari', tr('26 or newer on Mac', 'od wersji 26 na Macu')], ['Firefox', tr('141 or newer on Windows, 147 on Macs with an Apple chip', 'od wersji 141 na Windowsie, od 147 na Macu z układem Apple')], ['Linux', tr('Chrome 144 or newer, not with every graphics card', 'Chrome od wersji 144, nie z każdą kartą graficzną')]];
/** On Linux it depends on the graphics card. */
const LINUX = [['Intel', tr('Chrome 144 or newer, from the 11th Core generation on', 'Chrome od wersji 144, od 11. generacji Core')], ['NVIDIA', tr('Chrome 147 or newer on Wayland, driver 535 or newer', 'Chrome od wersji 147 na Waylandzie, sterownik od wersji 535')], ['Firefox', tr('only the Nightly version', 'tylko wersja Nightly')]];
/** With every other card there Chrome can do it, but does not dare to by itself. No page may open such an address, so it stands there to be copied. */
const SWITCHES = ['chrome://flags/#enable-unsafe-webgpu', 'chrome://flags/#enable-vulkan'];
const onLinux = () => /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);

export function fatalPage(title: string, text: string[], reason = ''): HTMLElement {
  const again = h('button', 'again', tr('Try again', 'Spróbuj ponownie')); again.type = 'button'; again.addEventListener('click', () => location.reload()); const body = h('div', 'words', h('h1', '', title || tr('This browser cannot show the stage', 'Ta przeglądarka nie pokaże odcinka')));
  if (title) for (const t of text) { if (t) body.append(p('', t)); }
  else {
    const linux = onLinux(), t = h('div', 'table'); for (const [b, v] of linux ? LINUX : HAVE) t.append(h('b', '', b), h('span', '', v));
    body.append(p('', tr(`The game is drawn with WebGPU. ${linux ? 'On Linux these have it:' : 'These browsers have it:'}`, `Gra rysuje obraz przez WebGPU. ${linux ? 'Na Linuksie działa ono tu:' : 'Mają je te przeglądarki:'}`)), t);
    if (linux) { const s = h('div', 'switches'); for (const a of SWITCHES) s.append(h('code', '', a)); body.append(p('', tr('With any other card, AMD too, it has to be switched on. Open both addresses in Chrome, choose Enabled, then restart it:', 'Z każdą inną kartą, także AMD, trzeba je włączyć. Otwórz oba adresy w Chrome, wybierz Enabled i uruchom go ponownie:')), s); }
    body.append(p('small', tr('Is yours on the list? Then turn on hardware acceleration in its settings and update the graphics driver.', 'Twoja jest na liście? Włącz w jej ustawieniach akcelerację sprzętową i zaktualizuj sterownik karty graficznej.')));
  }
  if (reason) body.append(p('small', reason)); body.append(again); if (!title) body.append(languageButton()); return h('section', 'fatal', still(), h('div', 'tape'), body, h('div', 'tape'));
}
