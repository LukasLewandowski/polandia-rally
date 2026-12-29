/** What the road is made of: wet tarmac, dry tarmac, gravel, mud or snow. One word per stage (`ground` in src/content/stages.ts); ?ground=gravel in the address puts it on any stage. docs/grounds.md describes the whole.
 *
 *  Tarmac is the stage as it was measured: nothing in this file touches it. 'dry' is the same road without its water. Gravel and snow lie ON that stage as a relief, lift(): `seen` is the shape for the eye (src/render/shape.ts moves the meshes once while loading), `firm` what carries
 *  a wheel (Track.height); in loose things it sinks in. lift() is a plain function of the place, made of + − × ÷ and whole numbers only: it gives the same height in every browser, and the physics may use it. */
import { STAGE } from '../content/stages.ts';
import { tr } from '../content/lang.ts';

export type GroundKind = 'tarmac' | 'dry' | 'gravel' | 'mud' | 'snow';
export const GROUNDS: readonly GroundKind[] = ['tarmac', 'dry', 'gravel', 'mud', 'snow'];
/** Tarmac, wet or dry: its shape is the measured one. */
export const paved = (kind: GroundKind) => kind === 'tarmac' || kind === 'dry';
/** Bare earth between two berms: gravel, and the same road when it has gone soft. */
export const earthen = (kind: GroundKind) => kind === 'gravel' || kind === 'mud';
export const groundOf = (x: unknown): GroundKind | null => GROUNDS.includes(x as GroundKind) ? x as GroundKind : null;

/** The ground that the address asks for, or RALLY_GROUND in Node; it wins over the one of the stage. */
export const ASKED = groundOf(typeof location === 'object' ? new URLSearchParams(location.search ?? '').get('ground') : (globalThis as any).process?.env?.RALLY_GROUND);
/** Ground of this page: decided once, like the stage. */
export const GROUND: GroundKind = ASKED ?? STAGE.ground;
/** What the entry form says about the road: the words of the stage, or those of the ground that the address puts on it. */
export const surfaceOf = (ground: GroundKind, stage: { ground: GroundKind; texts: { surface: string } }): string => ground === stage.ground ? stage.texts.surface : { tarmac: tr('Wet tarmac', 'Mokry asfalt'), dry: tr('Dry tarmac', 'Suchy asfalt'), gravel: tr('Gravel', 'Szuter'), mud: tr('Mud', 'Błoto'), snow: tr('Packed snow', 'Ubity śnieg') }[ground];

// ---------------------------------------------------------------- the numbers to turn, metres
/** The two worn tracks lie beside the line that the cars before us drove (lineD of the stage). */
export const WORN = .78;
export const GRAVEL = {
  /** depth of the worn tracks and how much it changes along the road; half width */
  rut: .022, rutMore: .018, rutWide: .30,
  /** loose ridge between them */
  ridge: .030, ridgeMore: .025, ridgeWide: .44,
  /** stones thrown to the outside of the tracks */
  side: .016,
  /** berm along the edge: height, how much it changes, its middle beyond the edge, half width */
  berm: .055, bermMore: .075, bermAt: .12, bermWide: .46,
  /** holes in the tracks, and the unevenness of everything */
  hole: .030, rough: .012,
  /** share of the loose things that carries a wheel */
  firm: .5,
};
/** Mud is gravel that has gone soft: the wheels have cut deeper and wider, and what they pushed out lies between and beside the tracks. */
export const MUD: typeof GRAVEL = { ...GRAVEL, rut: .050, rutMore: .035, rutWide: .38, ridge: .042, ridgeMore: .030, ridgeWide: .42, side: .026, berm: .07, hole: .038, rough: .018, firm: .4 };
/** Water in tracks of mud that a wheel feels at most, metres: they hold it all along the road, and a car that swims in every bend is no fun. */
const MUD_WATER = .014;
export const SNOW = {
  /** packed snow on the road, and how far the tracks are polished into it */
  road: .045, rut: .018, rutWide: .32, ridge: .016,
  /** bank of the plough: height, how much it changes, clods on it; it begins at the edge and is highest `bankAt` beyond it. Behind it the ditch is full of old snow: a share `fill` of the height is left at `bankEnd` and runs out at `fillEnd` */
  bank: .25, bankMore: .15, clod: .05, bankAt: .42, bankEnd: 1.4, fill: .45, fillEnd: 4.5,
  /** snow on the land and how much it changes */
  land: .11, landMore: .09,
  /** share of the land snow and of the bank that carries a wheel: the bank is pressed hard, a car leans on it */
  firm: .32, bankFirm: .65,
};

// ---------------------------------------------------------------- noise out of whole numbers
const hash = (i: number, j: number) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth noise 0 … 1 over a line and over a plane; the seed picks another one. */
export function noise1(x: number, seed: number): number { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f), a = hash(i, seed); return a + (hash(i + 1, seed) - a) * u; }
export function noise2(x: number, y: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), k = j * 57 + seed * 8191, a = hash(i, k), b = hash(i + 1, k), c = hash(i, k + 57), d = hash(i + 1, k + 57), p = a + (b - a) * u; return p + (c + (d - c) * u - p) * v;
}
const sst = (a: number, b: number, x: number) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };
/** A round hill: 1 in the middle, 0 from t = ±1 on. */
const hill = (t: number) => { const q = 1 - t * t; return q > 0 ? q * q : 0; };

/** x = metres to the right of the driven line, over = metres beyond the edge of the road (< 0 on it). [0] = what the eye sees, [1] = what carries a wheel. */
export type Lift = { seen: number; firm: number };
export const newLift = (): Lift => ({ seen: 0, firm: 0 });

export function lift(kind: GroundKind, s: number, d: number, x: number, over: number, o: Lift): Lift {
  if (paved(kind)) { o.seen = o.firm = 0; return o; }
  const a = x < 0 ? -x : x, right = x < 0 ? 0 : 1, side = d < 0 ? 0 : 1;
  if (earthen(kind)) {
    const g = kind === 'mud' ? MUD : GRAVEL; if (over > g.bermAt + g.bermWide) { o.seen = o.firm = 0; return o; }
    const on = 1 - sst(-.10, .30, over), rut = hill((a - WORN) / g.rutWide), hard = on * (-(g.rut + g.rutMore * noise1(s / 9, 1 + right)) * rut - g.hole * sst(.70, .92, noise2(s / 1.9, x / .8, 3)) * (.35 + .65 * rut) + g.rough * (noise2(s / 1.3, d / .7, 4) - .5));
    const loose = on * ((g.ridge + g.ridgeMore * noise1(s / 5, 5)) * hill(x / g.ridgeWide) + g.side * hill((a - 1.42) / .36)) + (g.berm + g.bermMore * (.75 * noise1(s / 6.5, 6 + side) + .25 * noise1(s / .9, 8 + side))) * hill((over - g.bermAt) / g.bermWide);
    o.seen = hard + loose; o.firm = hard + loose * g.firm; return o;
  }
  const w = SNOW, off = sst(-.20, .35, over), rut = hill((a - WORN) / w.rutWide), road = w.road - (w.rut * (.6 + .8 * noise1(s / 8, 11 + right))) * rut + w.ridge * hill(x / .42) + .012 * (noise2(s / 1.5, d / .8, 13) - .5);
  let bank = 0; if (over > -.22 && over < w.fillEnd) { const t = over < w.bankAt ? sst(-.22, w.bankAt, over) : 1 - (1 - w.fill) * sst(w.bankAt, w.bankEnd, over) - w.fill * sst(w.bankEnd, w.fillEnd, over); bank = t * (w.bank + w.bankMore * (noise1(s / 7, 14 + side) + .35 * (noise1(s / 1.4, 16 + side) - .5)) + (over < 1.5 ? w.clod * (noise2(s / .42, over / .30, 18) - .4) * (1 - sst(.6, 1.5, over)) : 0)); }
  const land = off > 0 ? off * (w.land + w.landMore * noise2(s / 3.1, d / 2.3, 19)) : 0; o.seen = (1 - off) * road + land + bank; o.firm = (1 - off) * road + land * w.firm + bank * w.bankFirm; return o;
}

// ---------------------------------------------------------------- what the wheels meet
export interface Laid { water: number; dirt: number; soft: number; patch: number }
/** Turns what was measured for the tarmac into gravel or snow. Afterwards:
 *    dry     no water, everything else as it was measured
 *    gravel  dirt = loose stones, 0 = packed earth of the tracks … 1 = berm;   water only where the road is hollow;   soft = the ground beside the road
 *    mud     the same: dirt = deep mud, 0 = the bottom of the tracks
 *    snow    dirt = loose snow, 0 = polished track … 1 = foot of the bank;     soft = deep snow of bank and land;     no water */
export function lay(kind: GroundKind, s: number, x: number, over: number, seen: number, o: Laid) {
  if (kind === 'dry') { o.water = 0; return; } const a = x < 0 ? -x : x; o.patch = 0;
  if (earthen(kind)) {
    const worn = hill((a - WORN) / .40), out = sst(-.45, .05, over); o.water = o.water > 0 ? Math.max(0, Math.min(kind === 'mud' ? MUD_WATER : .075, o.water - seen - .004)) : 0;
    o.dirt = Math.min(1, Math.max((.42 + .30 * noise2(s / 2.3, x / .6, 21)) * (1 - .85 * worn), .85 * hill(x / .36), out)); o.soft *= sst(.10, .70, over); return;
  }
  const worn = hill((a - WORN) / .42), out = sst(-.40, .02, over); o.water = 0; o.dirt = Math.min(1, Math.max((.45 + .35 * noise2(s / 2.9, x / .7, 22)) * (1 - .92 * worn), out)); o.soft = .85 * sst(-.02, .55, over);
}
