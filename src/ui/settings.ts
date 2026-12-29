/** The rows of the settings page, and the place where the settings are kept between visits. */
import { MODEL } from '../content/cars';
import { DEFAULT_SETTINGS, type Settings } from '../types';
import { clamp } from './format';
import { VOICE_ROWS } from './voice_rows';
import { tr } from '../content/lang';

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
const percent = (v: number) => v < .005 ? tr('Off', 'Wył.') : Math.round(v * 100) + '%';

export const ROWS: Row[] = [
  choice('quality', tr('Graphics', 'Grafika'), [['low', tr('Low', 'Niska')], ['medium', tr('Medium', 'Średnia')], ['high', tr('High', 'Wysoka')], ['ultra', 'Ultra']], tr('Forest, reflections and light. High is the look of the film.', 'Las, odbicia i światło. Wysoka wygląda jak film.'), tr('Picture', 'Obraz')),
  choice('maxPixels', tr('Sharpness', 'Ostrość'), [[1280, '1280 px'], [1600, '1600 px'], [1920, '1920 px'], [2560, '2560 px'], [3840, '3840 px']], tr('Longest side of the rendered picture. The first thing to lower on a weak graphics card.', 'Dłuższy bok obrazu. Na słabej karcie graficznej zmniejsz to najpierw.')),
  scale('motionBlur', tr('Motion blur', 'Rozmycie ruchu'), 0, 1, .1, percent, tr('100% is the open shutter of the film camera.', '100% to otwarta migawka kamery filmowej.')),
  scale('grain', tr('Film grain', 'Ziarno'), 0, 1, .1, percent, tr('Grain of the film stock.', 'Ziarno taśmy filmowej.')),
  scale('fov', tr('Field of view', 'Pole widzenia'), 50, 90, 2, v => v + '°', tr('The camera of the film has 66°.', 'Kamera w filmie ma 66°.')),
  scale('cameraShake', tr('Camera shake', 'Drgania kamery'), 0, 1, .1, percent, tr('The camera is bolted to the roll cage.', 'Kamera jest przykręcona do klatki bezpieczeństwa.')),
  choice('gearbox', tr('Gearbox', 'Skrzynia biegów'), [['auto', tr('Automatic', 'Automat')], ['manual', tr('Manual', 'Ręczna')]], tr(`${['One gear', 'Two gears', 'Three gears', 'Four gears', 'Five gears', 'Six gears'][MODEL.physics.top.length - 1]}. Manual: you change them yourself.`, `${['Jeden bieg', 'Dwa biegi', 'Trzy biegi', 'Cztery biegi', 'Pięć biegów', 'Sześć biegów'][MODEL.physics.top.length - 1]}. Ręczna: biegi zmienia kierowca.`), tr('Driving', 'Jazda')),
  scale('steeringHelp', tr('Steering help', 'Asysta skrętu'), 0, 1, .1, percent, tr('Helps to catch a slide. Off is for wheels and brave people.', 'Pomaga opanować poślizg. Wyłącz, jeśli masz kierownicę albo odwagę.')),
  choice('units', tr('Units', 'Jednostki'), [['km/h', 'km/h'], ['mph', 'mph']], tr('Speed and distance.', 'Prędkość i odległość.')),
  choice('ghost', tr('Ghost', 'Duch'), [[true, tr('On', 'Wł.')], [false, tr('Off', 'Wył.')]], tr('Your best run drives along as a car of light.', 'Twój najlepszy przejazd jedzie razem z tobą jako auto ze światła.')),
  choice('hud', tr('Instruments', 'Wskaźniki'), [[true, tr('On', 'Wł.')], [false, tr('Off', 'Wył.')]], tr('Off: only the car, the road and the time at the finish.', 'Bez nich widać tylko auto, drogę i czas na mecie.')),
  scale('volume', tr('Volume', 'Głośność'), 0, 1, .1, percent, tr('Everything you hear.', 'Wszystko, co słychać.'), tr('Sound', 'Dźwięk')),
  scale('engineVolume', tr('Engine', 'Silnik'), 0, 1, .1, percent, tr('Engine, turbo, gearbox.', 'Silnik, turbo, skrzynia biegów.')),
  scale('effectsVolume', tr('Road and rain', 'Droga i deszcz'), 0, 1, .1, percent, tr('Tyres, stones, water, wiper.', 'Opony, kamienie, woda, wycieraczka.')), ...VOICE_ROWS,
];

/** One step to the left or right; choices stop at the ends. */
export function change(s: Settings, r: Row, dir: number): Settings {
  const v: any = s[r.key]; let n: any;
  if (r.kind === 'choice') { const i = r.options.findIndex(o => o[0] === v); n = r.options[clamp(i + dir, 0, r.options.length - 1)][0]; }
  else n = clamp(Math.round((Math.round(v / r.step) + dir) * r.step * 1000) / 1000, r.min, r.max);
  return { ...s, [r.key]: n };
}
