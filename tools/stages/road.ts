/** The new road: centre line, block map, the nearest place of the road for any place of the world, and the ground that belongs to it. */
import { atan2, cos, sin } from '../../src/physics/num.ts';
import { LENGTH, type StageDef } from './types.ts';
import { bankAt, clamp, smooth, type Source } from './source.ts';

const DS = .25, N = LENGTH / DS + 1;
/** Mean over 2 r + 1 values, three times: a soft bell. Beyond the ends the first and the last value go on. */
function soften(a: Float64Array, r: number): Float64Array { r = Math.max(0, Math.round(r)); for (let turn = 0; turn < 3; turn++) { const b = new Float64Array(a.length), n = a.length; let sum = 0; for (let i = -r; i <= r; i++) sum += a[clamp(i, 0, n - 1)]; for (let i = 0; i < n; i++) { b[i] = sum / (2 * r + 1); sum += a[Math.min(i + r + 1, n - 1)] - a[Math.max(i - r, 0)]; } a = b; } return a; }
/** Metres on both sides of a joint over which two blocks pass into each other. */
export const JOINT = 6;
/** One or two places of Trollvei that make up a place of the new stage. side: -1 = left and right exchanged, way: -1 = seen backwards. */
export interface From { t: number; side: number; way: number; w: number }
export interface Foot { s: number; d: number }

export class Road {
  readonly x = new Float64Array(N); readonly y = new Float64Array(N); readonly z: Float64Array; readonly head = new Float64Array(N); readonly k: Float64Array; readonly bank: Float64Array;
  /** behind the finish: a place of the mirror, the direction away from the stage */
  readonly finish: { x: number; y: number; tx: number; ty: number };
  readonly blocks: { s0: number; s1: number; t0: number; side: number; way: number }[] = [];
  readonly def: StageDef; readonly old: Source;
  constructor(def: StageDef, old: Source) {
    this.def = def; this.old = old;
    const total = def.bends.reduce((a, [l]) => a + l, 0); if (Math.abs(total - LENGTH) > 1e-6) throw new Error(`${def.id}: the bends are ${total} m long, not ${LENGTH}`);
    const raw = new Float64Array(N); { let s = 0, i = 0; for (let q = 0; q < N; q++) { while (i < def.bends.length - 1 && q * DS >= s + def.bends[i][0]) s += def.bends[i++][0]; raw[q] = def.bends[i][1] ? 1 / def.bends[i][1] : 0; } }
    this.k = soften(raw, (def.ease ?? 14) / DS / 3); let x = 0, y = 0, h = 0; for (let i = 0; i < N; i++) { this.x[i] = x; this.y[i] = y; this.head[i] = h; const k1 = this.k[Math.min(i + 1, N - 1)], h1 = h + (this.k[i] + k1) / 2 * DS, m = (h + h1) / 2; x += sin(m) * DS; y += cos(m) * DS; h = h1; }
    const z = new Float64Array(N); { let i = 0; const H = def.hills; for (let q = 0; q < N; q++) { const s = q * DS; while (i < H.length - 2 && s > H[i + 1][0]) i++; z[q] = H[i][1] + (H[i + 1][1] - H[i][1]) * clamp((s - H[i][0]) / (H[i + 1][0] - H[i][0]), 0, 1); } }
    this.z = soften(z, (def.soft ?? 40) / DS / 3); for (const [s, up, half] of def.crests ?? []) for (let i = Math.ceil((s - half) / DS); i <= (s + half) / DS; i++) this.z[i] += up / 2 * (1 + cos(Math.PI * (i * DS - s) / half));
    const [gain, most] = def.bank ?? [3.2, .055]; this.bank = soften(this.k.map(k => clamp(k * gain, -most, most)), 12); const e = N - 1; this.finish = { x: this.x[e], y: this.y[e], tx: sin(this.head[e]), ty: cos(this.head[e]) };
    let s = 0; for (const b of def.blocks) { const way = b.back ? -1 : 1, q = way > 0 ? Math.round((b.from - s) / 6) * 6 + s : Math.round((b.from + s) / 6) * 6 - s; this.blocks.push({ s0: s, s1: s + b.length, t0: q, side: b.flip ? -1 : 1, way }); s += b.length; }
    if (Math.abs(s - LENGTH) > 1e-6) throw new Error(`${def.id}: the blocks are ${s} m long, not ${LENGTH}`);
    // straight and level at both ends, or the world would not fit its mirror image
    for (const [a, b] of [[0, 30], [LENGTH - 30, LENGTH]]) for (let q = a / DS; q <= b / DS; q++) if (Math.abs(this.k[q]) > 2e-4) throw new Error(`${def.id}: the road bends at ${q * DS} m, too near to its end`);
    const g0 = Math.abs(this.z[8] - this.z[0]) / 2, g1 = Math.abs(this.z[N - 1] - this.z[N - 9]) / 2; if (g0 > .004 || g1 > .004) throw new Error(`${def.id}: the ends are not level (${g0.toFixed(4)}, ${g1.toFixed(4)})`);
  }
  line(a: Float64Array, s: number) { const f = clamp(s / DS, 0, N - 1.000001), i = f | 0, u = f - i; return a[i] * (1 - u) + a[i + 1] * u; }
  grade(s: number) { const a = Math.max(0, s - .5), b = Math.min(LENGTH, s + .5); return (this.line(this.z, b) - this.line(this.z, a)) / (b - a); }
  /** x and y of (s, d) */
  place(s: number, d: number, out: { x: number; y: number }) { const f = clamp(s / DS, 0, N - 1.000001), i = f | 0, u = f - i, h = this.head[i] * (1 - u) + this.head[i + 1] * u; out.x = this.x[i] * (1 - u) + this.x[i + 1] * u + cos(h) * d; out.y = this.y[i] * (1 - u) + this.y[i + 1] * u - sin(h) * d; return out; }

  // ---------------------------------------------------------------- blocks
  private pair: From[] = [{ t: 0, side: 1, way: 1, w: 1 }, { t: 0, side: 1, way: 1, w: 0 }];
  /** Where the scenery at s comes from: always two entries, the second one often with the weight 0. */
  from(s: number): From[] {
    const B = this.blocks; let i = 0; while (i < B.length - 1 && s >= B[i].s1) i++; let j = -1, w = 1; if (i && s < B[i].s0 + JOINT) { j = i - 1; w = smooth(-JOINT, JOINT, s - B[i].s0); } else if (i < B.length - 1 && s > B[i].s1 - JOINT) { j = i + 1; w = 1 - smooth(-JOINT, JOINT, s - B[i].s1); }
    this.put(this.pair[0], i, s, w); if (j >= 0) this.put(this.pair[1], j, s, 1 - w); else this.pair[1].w = 0; return this.pair;
  }
  private put(o: From, i: number, s: number, w: number) { const b = this.blocks[i]; let t = b.t0 + b.way * (s - b.s0); o.way = b.way; if (t < 0) { t = -t; o.way = -b.way; } if (t > LENGTH) { t = 2 * LENGTH - t; o.way = -b.way; } o.t = t; o.side = b.side; o.w = w; }

  // ---------------------------------------------------------------- nearest place
  readonly map = { x0: 0, y0: 0, step: 2, w: 0, h: 0, at: new Int16Array(0) };
  /** Prepares `find`: for every 2 m of the world the nearest metre of the road. The release check reads all numbers as text too: when it takes a few of this map for an address by chance, another first place (the + 1) gives other bytes. */
  survey(reach = 165) {
    const m = this.map, lo = (a: Float64Array) => a.reduce((p, q) => Math.min(p, q)), hi = (a: Float64Array) => a.reduce((p, q) => Math.max(p, q)); m.x0 = Math.floor((lo(this.x) - reach) / 2) * 2 + 1; m.y0 = Math.floor((lo(this.y) - reach) / 2) * 2; m.w = Math.ceil((hi(this.x) + reach - m.x0) / 2) + 2; m.h = Math.ceil((hi(this.y) + reach - m.y0) / 2) + 1; m.at = new Int16Array(m.w * m.h);
    const X: number[] = [], Y: number[] = []; for (let i = 0; i < N; i += 4) { X.push(this.x[i]); Y.push(this.y[i]); } const n = X.length;
    // neighbours have near neighbours: start from the last answer and skip as many metres as the distance allows
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) { const x = m.x0 + 2 * i, y = m.y0 + 2 * j, g = i ? m.at[j * m.w + i - 1] : 0; let best = g, D = Math.sqrt((X[g] - x) ** 2 + (Y[g] - y) ** 2); for (let k = 0; k < n;) { const e = Math.sqrt((X[k] - x) ** 2 + (Y[k] - y) ** 2); if (e < D) { D = e; best = k; } k += Math.max(1, Math.floor(e - D)); } m.at[j * m.w + i] = best; }
  }
  find(x: number, y: number, out: Foot): Foot { const m = this.map; return this.foot(x, y, m.at[clamp(Math.round((y - m.y0) / 2), 0, m.h - 1) * m.w + clamp(Math.round((x - m.x0) / 2), 0, m.w - 1)], out); }
  /** Walks from s to the foot of the perpendicular, as Track does. */
  foot(x: number, y: number, s: number, out: Foot): Foot {
    let d = 0; for (let it = 0; it < 12; it++) { const f = clamp(s / DS, 0, N - 1 - 1e-6), i = f | 0, u = f - i, e = s - f * DS, dh = this.head[i + 1] - this.head[i], h = this.head[i] + dh * u, sn = sin(h), cs = cos(h), px = x - (this.x[i] + (this.x[i + 1] - this.x[i]) * u), py = y - (this.y[i] + (this.y[i + 1] - this.y[i]) * u), along = px * sn + py * cs - e; d = px * cs - py * sn; const step = clamp(along / Math.max(1 - d * dh / DS, .25), -40, 40); s += step; if (Math.abs(step) < 1e-6) break; } out.s = s; out.d = d; return out;
  }
  /** How far the ground beside s belongs to s: from there on another piece of the road is nearer. Per metre of s and side. */
  readonly own = [new Float32Array(LENGTH + 1), new Float32Array(LENGTH + 1)]; static readonly REACH = 160;
  private measure() {
    const p = { x: 0, y: 0 }, f = { s: 0, d: 0 }; for (const side of [0, 1]) for (let s = 0; s <= LENGTH; s++) { let a = 2, b = Road.REACH; const good = (d: number) => { this.place(s, side ? d : -d, p); this.find(p.x, p.y, f); return Math.abs(f.d) > d - .05; }; let d = 4; while (d < b && good(d)) { a = d; d = Math.min(b, d + 4); } if (d >= b) { this.own[side][s] = good(b) ? b * 1.5 : a; continue; } let hi = d; for (let q = 0; q < 6; q++) { const mid = (a + hi) / 2; if (good(mid)) a = mid; else hi = mid; } this.own[side][s] = a; }
  }
  reach(s: number, d: number) { const a = this.own[d > 0 ? 1 : 0], f = clamp(s, 0, LENGTH - 1e-6), i = f | 0; return a[i] + (a[i + 1] - a[i]) * (f - i); }

  // ---------------------------------------------------------------- ground
  /** height of the ground above z(s) = plus + times * (relief of Trollvei there); grids of 1 m x 1 m */
  private plus!: Float32Array; private times!: Float32Array; private static readonly ND = 2 * Road.REACH + 1;
  /** Relief of Trollvei at (s, d) of the new stage, mixed from the blocks. */
  relief(s: number, d: number): number { let h = 0; for (const f of this.from(s)) if (f.w) h += f.w * this.old.relief(f.t, d * f.side); return h; }
  ground() {
    this.survey(); this.measure(); const def = this.def, land = def.land ?? (() => 0), keep = def.relief ?? 1, R = Road.REACH, ND = Road.ND, C = 4, nc = 2 * R / C + 1, nr = LENGTH / C + 1;
    // the relief without its details, every 4 m
    const low = new Float32Array(nr * nc), sum = new Float32Array(nr * nc); for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) { let h = 0; const d = j * C - R; for (const a of [-1.5, -.5, .5, 1.5]) for (const b of [-1.5, -.5, .5, 1.5]) h += this.relief(clamp(i * C + a, 0, LENGTH), Math.abs(d) < 5 ? (d < 0 ? -5 : 5) : clamp(d + b, -137, 137)); low[i * nc + j] = h / 16; sum[i * nc + j] = h / 16 * keep + land(i * C, d); }
    const read = (a: Float32Array, s: number, d: number) => { const f = clamp(s / C, 0, nr - 1.00001), i = f | 0, u = f - i, e = clamp((d + R) / C, 0, nc - 1.00001), j = e | 0, v = e - j, o = i * nc + j; return (a[o] * (1 - v) + a[o + 1] * v) * (1 - u) + (a[o + nc] * (1 - v) + a[o + nc + 1] * v) * u; };
    // one sheet for the whole world: every piece of the road pulls at it, the near ones most. So the ground between two pieces is the same from both sides. The mirror images behind the ends pull too.
    const P: number[] = []; for (let i = 0; i < nr; i++) { const q = i * C / DS; P.push(this.x[q], this.y[q], cos(this.head[q]), -sin(this.head[q]), this.z[q], i); } const F = this.finish; for (let i = 1; i < 40; i++) { const a = i * C / DS, b = N - 1 - a; P.push(this.x[a], -this.y[a], cos(this.head[a]), sin(this.head[a]), this.z[a], i); const e = 2 * ((this.x[b] - F.x) * F.tx + (this.y[b] - F.y) * F.ty), rx = cos(this.head[b]), ry = -sin(this.head[b]), g = 2 * (rx * F.tx + ry * F.ty); P.push(this.x[b] - e * F.tx, this.y[b] - e * F.ty, rx - g * F.tx, ry - g * F.ty, this.z[b], nr - 1 - i); }
    const step = 3, m = this.map, w = Math.ceil(m.w * 2 / step) + 1, h = Math.ceil(m.h * 2 / step) + 1, sheet = new Float32Array(w * h), n = P.length;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = m.x0 + i * step, y = m.y0 + j * step; let a = 0, b = 0; for (let q = 0; q < n; q += 6) { const dx = x - P[q], dy = y - P[q + 1], D2 = dx * dx + dy * dy + 4; if (D2 > 9e4) continue; const D = Math.sqrt(D2), k = 1 / (D2 * D2 * D2), t = .5 + .5 * (dx * P[q + 2] + dy * P[q + 3]) / D, o = P[q + 5] * nc, e = Math.min(D, R - .01) / C, c = e | 0, v = e - c, M = R / C, r = sum[o + M + c] * (1 - v) + sum[o + M + c + 1] * v, l = sum[o + M - c] * (1 - v) + sum[o + M - c - 1] * v; a += k; b += k * (P[q + 4] + l + (r - l) * t); } sheet[j * w + i] = a ? b / a : 0; }
    this.sheet = (x, y) => { const f = clamp((x - m.x0) / step, 0, w - 1.00001), i = f | 0, u = f - i, e = clamp((y - m.y0) / step, 0, h - 1.00001), j = e | 0, v = e - j, o = j * w + i; return (sheet[o] * (1 - u) + sheet[o + 1] * u) * (1 - v) + (sheet[o + w] * (1 - u) + sheet[o + w + 1] * u) * v; };
    this.plus = new Float32Array((LENGTH + 1) * ND); this.times = new Float32Array((LENGTH + 1) * ND); const p = { x: 0, y: 0 };
    for (let s = 0; s <= LENGTH; s++) { const z = this.z[s / DS], bank = this.bank[s / DS]; for (let j = 0; j < ND; j++) { const d = j - R, a = Math.abs(d), e = a / this.reach(s, d), T = Math.max(smooth(6, 22, a), a > 5 ? smooth(.55, .95, e) : 0), c = 1 - smooth(.7, .98, e); this.place(s, d, p); this.plus[s * ND + j] = (1 - T) * (land(s, d) - bank * bankAt(d)) + (T ? T * (this.sheet(p.x, p.y) - z - c * read(low, s, d)) : 0); this.times[s * ND + j] = 1 - T + T * c; } }
  }
  sheet!: (x: number, y: number) => number;
  /** Height above z(s) for a relief r of Trollvei. */
  lift(s: number, d: number, r: number): number { const ND = Road.ND, f = clamp(s, 0, LENGTH - 1e-5), i = f | 0, u = f - i, e = clamp(d + Road.REACH, 0, ND - 1.00001), j = e | 0, v = e - j, o = i * ND + j, a = this.plus, b = this.times, w0 = (1 - u) * (1 - v), w1 = (1 - u) * v, w2 = u * (1 - v), w3 = u * v; return a[o] * w0 + a[o + 1] * w1 + a[o + ND] * w2 + a[o + ND + 1] * w3 + r * (b[o] * w0 + b[o + 1] * w1 + b[o + ND] * w2 + b[o + ND + 1] * w3); }
  /** World height of the land. */
  height(s: number, d: number): number { return this.line(this.z, s) + this.lift(s, d, this.relief(s, d)); }
  /** World height of what carries a wheel and a plant. */
  top(s: number, d: number): number { let r = 0; for (const f of this.from(s)) if (f.w) r += f.w * this.old.carried(f.t, d * f.side); return this.line(this.z, s) + this.lift(s, d, r); }
  headingAt(s: number) { return this.line(this.head, s); }
}
/** Angle between -PI and PI. */
export const wrap = (a: number) => atan2(sin(a), cos(a));
