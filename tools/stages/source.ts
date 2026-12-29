/** Trollvei as numbers over (s, d): relief of the ground without the slope of its road, masks, the rows of its road mesh. Everything a new stage is made of. */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import fs from 'node:fs'; import path from 'node:path';
import { parsePack, type Pack } from '../../src/core/pack.ts';
import { LENGTH } from './types.ts';

export const ROOT = path.join(import.meta.dirname, '../..'), ASSETS = path.join(ROOT, 'public/assets/');
export const open = (f: string): Pack => parsePack(new Uint8Array(fs.readFileSync(f)), f);
export const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const octDecode = (x: number, y: number): [number, number, number] => { const z = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-z, 0); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; const l = Math.sqrt(x * x + y * y + z * z); return [x / l, y / l, z / l]; };
export const octEncode = (x: number, y: number, z: number): [number, number] => { const l = Math.abs(x) + Math.abs(y) + Math.abs(z); x /= l; y /= l; return z < 0 ? [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)] : [x, y]; };
export const s16 = (x: number) => Math.round(clamp(x, -1, 1) * 32767), s8 = (x: number) => Math.round(clamp(x, -1, 1) * 127), u8 = (x: number) => Math.round(clamp(x, 0, 1) * 255);

/** Share of the bank that the ground takes part in, d metres beside the road: all of it on the road, nothing from 16 m on. */
export const bankAt = (d: number) => d * (1 - smooth(4.2, 16, Math.abs(d)));

/** One band of the land on a regular grid: both sides, rows along s, columns |d|. m: turf, moss, bare, mud, wet, shoulder. */
export interface Band { d0: number; dd: number; nd: number; ds: number; ns: number; h: Float32Array; m: Uint8Array }
export const ROWS = 13361, COLS = 101, LOCAL = 13;
/** place of row r of the road mesh: 12 cm apart, a little more in the last chunk */
export const rowAt = (r: number) => r <= 13280 ? r * .12 : 1593.6 + (r - 13280) * .13;

export class Source {
  track: Pack; T: any; meta: any; bands!: { verge: Band; mid: Band; far: Band };
  /** road mesh: per row and column d, relief, slope along and across of the relief, water, over, patch, line, dirt, cracks, needles, moss, fat */
  road!: Float32Array;
  static async read(): Promise<Source> { const o = new Source(); o.track = open(ASSETS + 'stage/track.pack'); o.meta = o.track.meta; o.T = await o.track.all(...Object.keys(o.track.entries)); await o.land(); await o.mesh(); return o; }

  /** centre line, at any place */
  z(t: number) { return this.line(this.T.z, t); } bank(t: number) { return this.line(this.T.bank, t); } heading(t: number) { return this.line(this.T.head, t); }
  line(a: Float32Array, t: number) { const f = clamp(t * 4, 0, 6415.999), i = f | 0, u = f - i; return a[i] * (1 - u) + a[i + 1] * u; }
  grade(t: number) { return (this.z(Math.min(t + .5, LENGTH)) - this.z(Math.max(t - .5, 0))) / (Math.min(t + .5, LENGTH) - Math.max(t - .5, 0)); }

  private async land() {
    const p = open(ASSETS + 'stage/land.pack'), vb = await p.bytes('vb'), v = new DataView(vb.buffer, vb.byteOffset), ib = await p.get('ib'), c = await p.get('chunks');
    const make = (d0: number, d1: number, dd: number, ds: number): Band => { const nd = Math.round((d1 - d0) / dd) + 1, ns = Math.round(LENGTH / ds) + 1; return { d0, dd, nd, ds, ns, h: new Float32Array(2 * ns * nd).fill(NaN), m: new Uint8Array(2 * ns * nd * 6) }; };
    this.bands = { verge: make(2.75, 13.5, .125, .125), mid: make(12.25, 43, .5, .5), far: make(38, 138, 2, 2) }; const list = [this.bands.verge, this.bands.mid, this.bands.far], reach = [3, 8, 40];
    const P = [0, 1, 2].map(() => new Float64Array(9));
    for (let k = 0; k < c.length / 20; k++) {
      const q = c.subarray(k * 20, k * 20 + 20), B = list[q[18]], scale = q[3] / 32767, S0 = q[16], S1 = q[17];
      for (let i = q[10], e = q[10] + q[11]; i < e; i += 3) {
        let lo = 1e9, hi = -1e9, a0 = 1e9, a1 = -1e9, side = 0;
        for (let j = 0; j < 3; j++) { const o = ib[i + j] * 20, w = P[j], s = S0 + (S1 - S0) * v.getUint16(o + 16, true) / 65535, d = v.getInt16(o + 18, true) / 32767 * 160; side += d; w[0] = s; w[1] = Math.abs(d); w[2] = q[2] + v.getInt16(o + 4, true) * scale - this.z(s) + this.bank(s) * bankAt(d); for (let m = 0; m < 6; m++) w[3 + m] = vb[o + 10 + m]; lo = Math.min(lo, s); hi = Math.max(hi, s); a0 = Math.min(a0, w[1]); a1 = Math.max(a1, w[1]); }
        if (hi - lo > reach[q[18]]) continue; const [A, C, D] = P, det = (C[0] - A[0]) * (D[1] - A[1]) - (D[0] - A[0]) * (C[1] - A[1]); if (Math.abs(det) < 1e-9) continue;
        const i0 = Math.max(0, Math.ceil(lo / B.ds - 1e-3)), i1 = Math.min(B.ns - 1, Math.floor(hi / B.ds + 1e-3)), j0 = Math.max(0, Math.ceil((a0 - B.d0) / B.dd - 1e-3)), j1 = Math.min(B.nd - 1, Math.floor((a1 - B.d0) / B.dd + 1e-3)), base = side > 0 ? B.ns * B.nd : 0;
        for (let y = i0; y <= i1; y++) for (let x = j0; x <= j1; x++) { const s = y * B.ds - A[0], d = B.d0 + x * B.dd - A[1], u = (s * (D[1] - A[1]) - (D[0] - A[0]) * d) / det, w = ((C[0] - A[0]) * d - s * (C[1] - A[1])) / det; if (u < -1e-3 || w < -1e-3 || u + w > 1.001) continue; const o = base + y * B.nd + x; B.h[o] = A[2] + (C[2] - A[2]) * u + (D[2] - A[2]) * w; for (let m = 0; m < 6; m++) B.m[o * 6 + m] = clamp(A[3 + m] + (C[3 + m] - A[3 + m]) * u + (D[3 + m] - A[3 + m]) * w, 0, 255); }
      }
    }
    for (const B of list) fill(B);
  }
  private async mesh() {
    const p = open(ASSETS + 'stage/road.pack'), vb = await p.bytes('vb'), v = new DataView(vb.buffer, vb.byteOffset), c = await p.get('chunks'), out = this.road = new Float32Array(ROWS * COLS * LOCAL), k = p.meta.scale / 32767;
    for (let r = 0; r < ROWS; r++) { const n = Math.min(Math.floor(r / 80), 166), s = rowAt(r), z = this.z(s), b = this.bank(s), g = this.grade(s), hd = this.heading(s), kk = this.line(this.T.k, s); for (let x = 0; x < COLS; x++) {
      const o = ((n * 81 + r - n * 80) * COLS + x) * 36, q = (r * COLS + x) * LOCAL, d = v.getFloat32(o + 12, true), N = octDecode(v.getInt16(o + 8, true) / 32767, v.getInt16(o + 10, true) / 32767), sn = Math.sin(hd), cs = Math.cos(hd);
      out[q] = d; out[q + 1] = c[n * 8 + 2] + v.getInt16(o + 4, true) * k - z + b * bankAt(d); out[q + 2] = -(N[0] * sn + N[1] * cs) / N[2] - g / (1 - d * kk); out[q + 3] = -(N[0] * cs - N[1] * sn) / N[2] + b; for (let i = 0; i < 4; i++) out[q + 4 + i] = v.getInt16(o + 20 + 2 * i, true) / 32767; for (let i = 0; i < 5; i++) out[q + 8 + i] = vb[o + 28 + i] / 255;
    } }
  }
  /** Relief of the land (what the picture shows beyond the shoulder), d metres beside the road. */
  relief(t: number, d: number): number {
    const a = Math.abs(d), side = d > 0 ? 1 : 0, { verge, mid, far } = this.bands; if (a < 13) return at(verge, side, t, a);
    if (a < 13.4) { const k = smooth(13, 13.4, a); return at(verge, side, t, a) * (1 - k) + at(mid, side, t, a) * k; } if (a < 40) return at(mid, side, t, a);
    if (a < 42.5) { const k = smooth(40, 42.5, a); return at(mid, side, t, a) * (1 - k) + at(far, side, t, a) * k; } return at(far, side, t, a);
  }
  /** Relief of the ground that carries a wheel: the fine grid of the road up to 3.4 m, then the land. */
  carried(t: number, d: number): number {
    const a = Math.abs(d); if (a >= 3.95) return this.relief(t, d); const g = this.meta.road, f = clamp(t / g.ds, 0, g.ns - 1.000001), i = f | 0, u = f - i, e = clamp((d - g.d0) / g.dd, 0, g.nd - 1.000001), j = e | 0, v = e - j, o = i * g.nd + j, h = this.T.h_road, r = ((h[o] * (1 - v) + h[o + 1] * v) * (1 - u) + (h[o + g.nd] * (1 - v) + h[o + g.nd + 1] * v) * u) * g.unit + this.bank(t) * bankAt(d); if (a <= 3.4) return r; const k = (a - 3.4) / .55; return r * (1 - k) + this.relief(t, d) * k;
  }
  /** World height of it. */
  top(t: number, d: number): number { return this.z(t) - this.bank(t) * bankAt(d) + this.carried(t, d); }
  /** The six masks there. */
  masks(t: number, d: number, out: Float64Array, w: number) { const a = Math.abs(d), B = a < 13.2 ? this.bands.verge : a < 42 ? this.bands.mid : this.bands.far, i = Math.round(clamp(t / B.ds, 0, B.ns - 1)), j = Math.round(clamp((a - B.d0) / B.dd, 0, B.nd - 1)), o = ((d > 0 ? B.ns : 0) + i) * B.nd + j; for (let m = 0; m < 6; m++) out[m] += B.m[o * 6 + m] * w; }
}
function at(B: Band, side: number, t: number, a: number): number {
  const f = clamp(t / B.ds, 0, B.ns - 1.000001), i = f | 0, u = f - i, e = clamp((a - B.d0) / B.dd, 0, B.nd - 1.000001), j = e | 0, v = e - j, o = (side * B.ns + i) * B.nd + j, h = B.h; return (h[o] * (1 - v) + h[o + 1] * v) * (1 - u) + (h[o + B.nd] * (1 - v) + h[o + B.nd + 1] * v) * u;
}
/** Holes get the value of the next cell towards the road, then of the one before. */
function fill(B: Band) {
  const { ns, nd, h, m } = B; let holes = 0; const copy = (o: number, p: number) => { h[o] = h[p]; for (let k = 0; k < 6; k++) m[o * 6 + k] = m[p * 6 + k]; };
  for (let y = 0; y < 2 * ns; y++) { let first = 0; while (first < nd && !(h[y * nd + first] === h[y * nd + first])) first++; if (first === nd) { if (y % ns) for (let x = 0; x < nd; x++) copy(y * nd + x, (y - 1) * nd + x); continue; } for (let x = first - 1; x >= 0; x--) copy(y * nd + x, y * nd + x + 1); for (let x = 1; x < nd; x++) { const o = y * nd + x; if (h[o] !== h[o]) { copy(o, o - 1); holes++; } } }
  return holes;
}
