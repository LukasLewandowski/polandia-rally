/** Plan of the stage: start, finish, weather along the road, pace notes. The numbers stand in src/content/stages.ts. */
import type { Weather } from '../types.ts';
import { centrePoint, type Track } from '../world/track.ts';
import { STAGE, type Sun } from '../content/stages.ts';
import { curve } from './mat.ts';
import { tr } from '../content/lang.ts';

/** Place of the car (its middle) at the start and where the clock stops. */
export const START = STAGE.start, FINISH = STAGE.finish;
/** Split times are taken at these fractions of the whole stage. */
export const SPLITS = STAGE.splits;

// ---------------------------------------------------------------- weather
const RAD = Math.PI / 180, W = STAGE.weather, SUNS = STAGE.suns;
export const newWeather = (): Weather => ({ rain: W.rain[0][1], sun: W.sun[0][1], sunAzimuth: SUNS[0].azimuth * RAD, sunElevation: SUNS[0].elevation * RAD, fog: W.fog[0][1], sky: W.sky[0][1] });
export function weatherAt(s: number, o: Weather) { let k = 0; while (k + 1 < SUNS.length && s > SUNS[k + 1].from) k++; o.sun = curve(W.sun, s); o.rain = curve(W.rain, s); o.fog = curve(W.fog, s); o.sky = curve(W.sky, s); o.sunAzimuth = SUNS[k].azimuth * RAD; o.sunElevation = SUNS[k].elevation * RAD; }
const RAIN = typeof location === 'object' ? parseFloat(new URLSearchParams(location.search ?? '').get('rain') ?? '') : NaN;
/** How wet the ground is at s, 0 … 1: what falls there, or what ?rain= says. */
export const wetAt = (s: number) => { const r = RAIN >= 0 ? RAIN : curve(W.rain, s); return Math.min(1, Math.max(0, (r - .02) / .33)); };
/** The sun of the stage that stands nearest to the one of this weather: a frame of the film tells only where it stands. */
export function sunOf(w: Weather): Sun {
  const c = Math.cos(w.sunElevation), z = Math.sin(w.sunElevation); let best = SUNS[0], near = -2;
  for (let i = 0; i < SUNS.length; i++) { const e = SUNS[i].elevation * RAD, q = c * Math.cos(e) * Math.cos(w.sunAzimuth - SUNS[i].azimuth * RAD) + z * Math.sin(e); if (q > near) { near = q; best = SUNS[i]; } } return best;
}

// ---------------------------------------------------------------- pace notes
export interface Note {
  /** where the corner begins and ends */
  s0: number; s1: number;
  /** 1 = tightest … 6 = nearly flat; 0 = no corner (jump, water) */
  grade: number; /** the road turns back: it is read as "hairpin" and not as 1 */ hairpin: boolean; side: number; radius: number; text: string;
}
/** Radius below which a corner gets a grade; the same table as the map of the interface (src/ui/map.ts). */
const GRADES = [[52, 1], [70, 2], [92, 3], [135, 4], [205, 5]] as const;
const gradeOf = (r: number) => { for (const [a, g] of GRADES) if (r < a) return g; return 6; };
/** A hairpin is a corner of grade 1 that turns the road by at least 135 degrees. A tight bend of 90 degrees is a 1: the hairpins of the stages turn by 155 to 162 degrees, everything else by 95 at most. */
export const isHairpin = (grade: number, angle: number) => grade === 1 && angle > .75 * Math.PI;

/** Reads the road like a co-driver: every stretch with a clear bend becomes a corner, graded by its tightest radius. */
export function paceNotes(track: Track): Note[] {
  const P = centrePoint(), ds = 1, n = Math.floor(track.length / ds), k = new Float64Array(n), z = new Float64Array(n), out: Note[] = []; for (let i = 0; i < n; i++) { track.sample(i * ds, P); k[i] = P.curvature; z[i] = track.profile(i * ds); }
  for (let i = 0; i < n;) {
    const limit = 1 / 420; if (Math.abs(k[i]) < limit) { i++; continue; } const side = Math.sign(k[i]); let j = i, turn = 0, top = 0; while (j < n && k[j] * side > limit * .7) { turn += Math.abs(k[j]) * ds; top = Math.max(top, Math.abs(k[j])); j++; }
    if (turn > .10) {
      // begin and end where a third of the tightest curvature is reached
      let a = i, b = j - 1; while (a < b && Math.abs(k[a]) < top / 3) a++; while (b > a && Math.abs(k[b]) < top / 3) b--; const R = 1 / top, grade = gradeOf(R), hairpin = isHairpin(grade, turn), mean = (p: number, q: number) => { let m = 0, c = 0; for (let e = p; e < q; e++) { m += Math.abs(k[e]); c++; } return m / Math.max(c, 1); };
      let text = hairpin ? `${tr('hairpin', 'nawrót')} ${side < 0 ? tr('left', 'lewy') : tr('right', 'prawy')}` : `${grade} ${side < 0 ? tr('left', 'lewy') : tr('right', 'prawy')}`; if (b - a > 82) text += tr(' long', ' długi'); if (mean(a + (b - a) * .6 | 0, b) > 1.25 * mean(a, a + (b - a) * .4 | 0)) text += tr(' tightens', ' zacieśnia'); else if (mean(a + (b - a) * .6 | 0, b) < .72 * mean(a, a + (b - a) * .4 | 0)) text += tr(' opens', ' puszcza');
      out.push({ s0: a * ds, s1: b * ds, grade, hairpin, side, radius: R, text });
    } i = j;
  }
  // what else a driver wants to hear
  const jump = track.meta.jump; if (jump) out.push({ s0: jump - 6, s1: jump + 6, grade: 0, hairpin: false, side: 0, radius: 0, text: tr('jump, stay straight', 'hopa, trzymaj prosto') });
  const over = (s0: number, s1: number) => { let m = 0; for (let s = s0 - 12; s < Math.min(s1, s0 + 25); s += 2) m = Math.max(m, 2 * track.profile(s) - track.profile(s - 14) - track.profile(s + 14)); return m; };
  out.sort((a, b) => a.s0 - b.s0); for (let i = 0; i < out.length; i++) { const c = out[i]; if (!c.grade) continue; if (over(c.s0, c.s1) > .75) c.text += tr(' over crest', ' przez szczyt'); const q = out[i + 1]; if (q && q.grade && q.s0 - c.s1 < 32) { const to = q.side < 0 ? tr('left', 'lewy') : tr('right', 'prawy'), n = q.hairpin; c.text += tr(` into ${n ? 'hairpin' : q.grade} ${to}`, ` w ${n ? `nawrót ${to}` : `${to} ${q.grade}`}`); } }
  return out;
}
