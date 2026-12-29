/** The rows of the settings page, and the place where the settings are kept between visits. */
import { MODEL } from '../content/cars';
import { DEFAULT_SETTINGS, type Settings } from '../types';
import { clamp } from './format';
import { VOICE_ROWS } from './voice_rows';

const KEY = 'trollvei84.settings';
/** Graphics and sharpness follow from the measurement at the start until somebody chooses them. Before that they are not kept: a visit while the computer was busy would set them for good. The first version kept them with every other change (no `v` in the entry); of those only what the measurement cannot have chosen counts. */
let own = false;
export const chosen = () => own;

/** Settings of the last visit, or the defaults. Unknown or damaged values are ignored. */
export function loadSettings(): Settings {
  const s: any = { ...DEFAULT_SETTINGS };
  try { const o = JSON.parse(localStorage.getItem(KEY) ?? '{}'); own = o.v === 2 ? 'quality' in o : o.quality === 'ultra' || (o.maxPixels ?? 2560) !== 2560; for (const r of ROWS) if (r.key in o && r.valid(o[r.key]) && (own || (r.key !== 'quality' && r.key !== 'maxPixels'))) s[r.key] = o[r.key]; } catch { /* private window */ }
  return s;
}
/** before = what they were: tells whether somebody has just chosen the graphics or the sharpness */
export function saveSettings(s: Settings, before = s) { own ||= s.quality !== before.quality || s.maxPixels !== before.maxPixels; const { quality, maxPixels, ...rest } = s; try { localStorage.setItem(KEY, JSON.stringify({ v: 2, ...(own ? s : rest) })); } catch { /* private window */ } }

interface Base { key: keyof Settings; label: string; help: string; group?: string }
export interface Choice extends Base { kind: 'choice'; options: [value: any, label: string][]; valid(v: any): boolean }
export interface Scale extends Base { kind: 'scale'; min: number; max: number; step: number; text(v: number): string; valid(v: any): boolean }
export type Row = Choice | Scale;

const choice = (key: keyof Settings, label: string, options: [any, string][], help: string, group?: string): Choice => ({ kind: 'choice', key, label, options, help, group, valid: v => options.some(o => o[0] === v) });
const scale = (key: keyof Settings, label: string, min: number, max: number, step: number, text: (v: number) => string, help: string, group?: string): Scale => ({ kind: 'scale', key, label, min, max, step, text, help, group, valid: v => typeof v === 'number' && v >= min && v <= max });
const percent = (v: number) => v < .005 ? 'Wył.' : Math.round(v * 100) + '%';

export const ROWS: Row[] = [
  choice('quality', 'Grafika', [['low', 'Niska'], ['medium', 'Średnia'], ['high', 'Wysoka'], ['ultra', 'Ultra']], 'Las, odbicia i światło. Wysoka wygląda jak film.', 'Obraz'),
  choice('maxPixels', 'Ostrość', [[1280, '1280 px'], [1600, '1600 px'], [1920, '1920 px'], [2560, '2560 px'], [3840, '3840 px']], 'Dłuższy bok obrazu. Na słabej karcie graficznej zmniejsz to najpierw.'),
  scale('motionBlur', 'Rozmycie ruchu', 0, 1, .1, percent, '100% to otwarta migawka kamery filmowej.'),
  scale('grain', 'Ziarno', 0, 1, .1, percent, 'Ziarno taśmy filmowej.'),
  scale('fov', 'Pole widzenia', 50, 90, 2, v => v + '°', 'Kamera w filmie ma 66°.'),
  scale('cameraShake', 'Drgania kamery', 0, 1, .1, percent, 'Kamera jest przykręcona do klatki bezpieczeństwa.'),
  choice('gearbox', 'Skrzynia biegów', [['auto', 'Automat'], ['manual', 'Ręczna']], `${['Jeden bieg', 'Dwa biegi', 'Trzy biegi', 'Cztery biegi', 'Pięć biegów', 'Sześć biegów'][MODEL.physics.top.length - 1]}. Ręczna: biegi zmienia kierowca.`, 'Jazda'),
  scale('steeringHelp', 'Asysta skrętu', 0, 1, .1, percent, 'Pomaga opanować poślizg. Wyłącz, jeśli masz kierownicę albo odwagę.'),
  choice('units', 'Jednostki', [['km/h', 'km/h'], ['mph', 'mph']], 'Prędkość i odległość.'),
  choice('ghost', 'Duch', [[true, 'Wł.'], [false, 'Wył.']], 'Twój najlepszy przejazd jedzie razem z tobą jako auto ze światła.'),
  choice('hud', 'Wskaźniki', [[true, 'Wł.'], [false, 'Wył.']], 'Bez nich widać tylko auto, drogę i czas na mecie.'),
  scale('volume', 'Głośność', 0, 1, .1, percent, 'Wszystko, co słychać.', 'Dźwięk'),
  scale('engineVolume', 'Silnik', 0, 1, .1, percent, 'Silnik, turbo, skrzynia biegów.'),
  scale('effectsVolume', 'Droga i deszcz', 0, 1, .1, percent, 'Opony, kamienie, woda, wycieraczka.'), ...VOICE_ROWS,
];

/** One step to the left or right; choices stop at the ends. */
export function change(s: Settings, r: Row, dir: number): Settings {
  const v: any = s[r.key]; let n: any;
  if (r.kind === 'choice') { const i = r.options.findIndex(o => o[0] === v); n = r.options[clamp(i + dir, 0, r.options.length - 1)][0]; }
  else n = clamp(Math.round((Math.round(v / r.step) + dir) * r.step * 1000) / 1000, r.min, r.max);
  return { ...s, [r.key]: n };
}
