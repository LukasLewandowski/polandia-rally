/** The low sun of a new stage: how much of its disc the trees and the land leave free, as src/render/sun.ts reads it (sun.pack, a picture of the volume, a picture of the ground; docs/sun.md). Trollvei has this from Blender.
 *  Here every tree is its silhouette (source/pictures.pack), a sheet that stands upright in its foot and faces the sun. It is drawn along the direction of the light over all layers of height, softer with every metre because the sun is a disc, and what the trees let through is multiplied. */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import path from 'node:path';
import { asin, atan2, cos, exp, log, sin, tan } from '../../src/physics/num.ts';
import { writePack, writePng } from './pack.ts';
import { clamp, open, smooth } from './source.ts';
import type { Road } from './road.ts';

const LAYERS = 28, STEP = .12, LOOK = 1.2, COLUMNS = 4, GAP = 32;
/** half the angle under which the sun is seen (1.6 degrees), as metres per metre; how much a leafy cell of a silhouette holds back at most; metres of the map of the ground above the ground */
const DISC = .014, DENSE = .95, LIFT = .025;
/** metres of the fine box beside the centre line and beyond its ends (half a road and 12 m, of which the game needs 9 to fade), metres of the wide box around the stage, largest side of a volume, largest side and number of texels of the map */
const ASIDE = 16, REACH = 170, SIDE = 2048, MAP = 4096, TEXELS = 16e6;
const CW = 40, CH = 80;

/** Cells of a box: corner, size and number of the cells; row 0 is the one farthest from the sun. */
interface Grid { u0: number; a0: number; du: number; da: number; nu: number; na: number }
/** What is worked out for a box: ray = (height of the ground) - a tan(elevation), the same for all places on one ray; layers above the ground and their thickness; v = visibility [layers, na, nu]. fine: how closely the steps of the soft edges lie. */
interface Field extends Grid { ray: Float32Array; up: number[]; thick: number[]; v: Float32Array; fine: number }
const grid = (box: number[], nu: number, na: number): Grid => ({ u0: box[0], a0: box[1], du: (box[2] - box[0]) / nu, da: (box[3] - box[1]) / na, nu, na });

// ---------------------------------------------------------------- silhouettes
/** Share of a disc of radius 1 on one side of a line, t = -1 ... 1. */
const PART = new Float64Array(2050); for (let i = 0; i <= 2048; i++) { const t = i / 1024 - 1; PART[i] = .5 + (t * Math.sqrt(1 - t * t) + asin(t)) / Math.PI; } PART[2049] = 1;
const part = (t: number) => { if (t <= -1) return 0; if (t >= 1) return 1; const f = (t + 1) * 1024, i = f | 0; return PART[i] + (PART[i + 1] - PART[i]) * (f - i); };
/** A silhouette seen through a round hole: opacity at m rows (from below) of n nodes, spaced du, dz metres; the first node lies at u0 beside the middle, the first row at the lower edge. The outermost nodes are 0, below the lower edge the last row goes on. */
interface Soft { n: number; m: number; u0: number; du: number; dz: number; v: Float32Array }
/** Weights of `count` cells of the size `cell` for nodes from `from` on, blurred with the radius r. open: the first cell goes on below. */
function weights(count: number, cell: number, from: number, step: number, nodes: number, r: number, open: boolean) {
  const first = new Int32Array(nodes), w: Float64Array[] = []; for (let i = 0; i < nodes; i++) {
    const x = from + i * step, a = clamp(Math.floor((x - r) / cell), 0, count - 1), b = clamp(Math.floor((x + r) / cell), 0, count - 1), q = new Float64Array(b - a + 1); first[i] = a;
    for (let j = a; j <= b; j++) q[j - a] = part(((j + 1) * cell - x) / r) - (open && j === 0 ? 0 : part((j * cell - x) / r)); w.push(q);
  } return { first, w };
}
/** cover: opacity [rows from below, columns to the right as seen when one looks at the sun] */
function soften(cover: Float32Array, wide: number, high: number, ru: number, rz: number): Soft {
  const cu = wide / CW, cz = high / CH, du = Math.max(cu, ru / 2), dz = Math.max(cz, rz / 2), eu = Math.ceil((wide / 2 + ru) / du + .5), n = 2 * eu, from = wide / 2 - (eu - .5) * du, m = Math.ceil((high + rz) / dz) + 1;
  const U = weights(CW, cu, from, du, n, ru, false), Z = weights(CH, cz, 0, dz, m, rz, true), rows = new Float64Array(CH * n), v = new Float32Array(n * m);
  for (let y = 0; y < CH; y++) for (let i = 0; i < n; i++) { const q = U.w[i], o = y * CW + U.first[i]; let s = 0; for (let j = 0; j < q.length; j++) s += q[j] * cover[o + j]; rows[y * n + i] = s; }
  for (let k = 0; k < m; k++) { const q = Z.w[k]; for (let j = 0; j < q.length; j++) { const f = q[j], o = (Z.first[k] + j) * n; if (f > 0) for (let i = 0; i < n; i++) v[k * n + i] += f * rows[o + i]; } }
  return { n, m, u0: from - wide / 2, du, dz, v };
}

/** The trees as the sun sees them. */
class Wood {
  readonly n: number; /** per tree: u, a, foot, scale, number of the silhouette */ readonly at: Float64Array; readonly shape: { cover: Float32Array; wide: number; high: number; low: number }[] = []; readonly slope: number;
  constructor(trees: Float32Array, meta: any, cover: Uint8Array, right: number[], ahead: number[], slope: number) {
    this.n = trees.length / 6; this.slope = slope; const at = this.at = new Float64Array(this.n * 5), look = atan2(ahead[1], ahead[0]), shapes = meta.names.map((k: string) => meta.shapes[k]);
    for (const [i, s] of shapes.entries()) for (let k = 0; k < 8; k++) {
      // seen from the sun left and right are exchanged; the lowest row is half empty (it reaches below the ground), it gets what the next one has
      const c = new Float32Array(CW * CH); for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) c[y * CW + x] = cover[((i * 8 + k) * CH + CH - 1 - Math.max(y, 1)) * CW + CW - 1 - x] / 255 * DENSE; this.shape.push({ cover: c, wide: Math.max(s.size[0], s.size[1]), high: s.size[2], low: s.lo[2] });
    }
    for (let t = 0; t < this.n; t++) { const o = t * 6, x = trees[o], y = trees[o + 1], i = trees[o + 5]; if (!shapes[i]) throw new Error(`tree ${t}: no silhouette ${i}`); const q = (look - trees[o + 3] - shapes[i].azimuth0) / (2 * Math.PI), view = Math.round((q - Math.floor(q)) * 8) & 7; at.set([x * right[0] + y * right[1], x * ahead[0] + y * ahead[1], trees[o + 2], trees[o + 4], i * 8 + view], t * 5); }
  }
  /** Multiplies the shadows of all trees into a field. */
  cast(f: Field) {
    const { u0, a0, du, da, nu, na, ray, v, up, thick } = f, { at, slope } = this, size = nu * na, R0 = .02, grow = log(f.fine), LV = Math.ceil(log(12 / R0) / grow) + 1, radius = Array.from({ length: LV }, (_, i) => R0 * exp(i * grow)), kept: (Soft | undefined)[] = new Array(this.shape.length * LV * LV);
    const level = (r2: number) => { const i = Math.round(log(r2 / (R0 * R0)) * .5 / grow); return i < 0 ? 0 : i >= LV ? LV - 1 : i; }, pu = du * du / 3, pz = up.map((_, k) => ((da * slope) ** 2 + thick[k] ** 2) / 3); let low = Infinity; for (let j = 0; j < na; j++) for (let i = 0; i < nu; i++) { const h = ray[j * nu + i] + (a0 + (j + .5) * da) * slope; if (h < low) low = h; }
    for (let t = 0; t < this.n; t++) {
      const tu = at[t * 5], ta = at[t * 5 + 1], foot = at[t * 5 + 2], scale = at[t * 5 + 3], id = at[t * 5 + 4], S = this.shape[id], half = S.wide / 2 * scale, most = (foot + (S.low + S.high) * scale - low) / slope + da; if (tu + half + 5 < u0 || tu - half - 5 > u0 + nu * du) continue;
      const to = foot + S.low * scale - ta * slope, si = 1 / scale; // height on the silhouette = ray + height above the ground - to
      for (let j = Math.min(na - 1, Math.floor((ta - a0) / da)); j >= 0; j--) {
        const L = ta - (a0 + (j + .5) * da); if (L > most) break; const share = Math.min(1, L / da + .5), far = Math.max(L, 0) * DISC, r2 = far * far, ru = Math.sqrt(r2 + pu), reach = half + ru * 1.1 + du, i0 = Math.max(0, Math.ceil((tu - reach - u0) / du - .5)), i1 = Math.min(nu - 1, Math.floor((tu + reach - u0) / du - .5)); if (i0 > i1) continue;
        const row = j * nu, lu = level((r2 + pu) * si * si); let least = Infinity; for (let i = row + i0; i <= row + i1; i++) if (ray[i] < least) least = ray[i]; least -= to;
        for (let k = 0; k < up.length; k++) {
          const rz2 = r2 + pz[k]; if ((least + up[k]) > S.high * scale + Math.sqrt(rz2) * 1.2) { if (k && thick[k] > 1) continue; break; }
          const key = (id * LV + lu) * LV + level(rz2 * si * si), M = kept[key] ??= soften(S.cover, S.wide, S.high, radius[lu], radius[key % LV]), { n, m, v: s } = M, fu = si / M.du, fz = si / M.dz, bu = ((u0 + .5 * du - tu) * si - M.u0) / M.du, su = du * fu, bz = up[k] - to, o = k * size + row, end = m - 1;
          for (let i = i0; i <= i1; i++) {
            const x = bu + i * su; if (x < 0 || x >= n - 1) continue; let z = (ray[row + i] + bz) * fz; if (z >= end) continue; if (z < 0) z = 0;
            const xi = x | 0, xf = x - xi, zi = z | 0, zf = z - zi, p = zi * n + xi, a = s[p] + (s[p + 1] - s[p]) * xf, b = s[p + n] + (s[p + n + 1] - s[p + n]) * xf; v[o + i] *= 1 - share * (a + (b - a) * zf);
          }
        }
      }
    }
  }
}

// ---------------------------------------------------------------- land
/** Row j of the grid g out of values h on the grid c, straight lines in between, the border goes on. */
function readRow(c: Grid, h: Float32Array, g: Grid, j: number, out: Float32Array | Float64Array) {
  const y = clamp((g.a0 + (j + .5) * g.da - c.a0) / c.da - .5, 0, c.na - 1), b = Math.min(y | 0, c.na - 2), v = y - b; for (let i = 0; i < g.nu; i++) { const x = clamp((g.u0 + (i + .5) * g.du - c.u0) / c.du - .5, 0, c.nu - 1), a = Math.min(x | 0, c.nu - 2), u = x - a, o = b * c.nu + a; out[i] = (h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + c.nu] * (1 - u) + h[o + c.nu + 1] * u) * v; }
}
/** For every cell the highest ray that touches the land towards the sun, and how far away that is. */
function horizon(g: Grid, h: Float32Array, slope: number) {
  const ray = new Float32Array(h.length), far = new Float32Array(h.length); for (let i = 0; i < g.nu; i++) { let top = -1e6, at = 1e6; for (let j = g.na - 1; j >= 0; j--) { const a = g.a0 + (j + .5) * g.da, o = j * g.nu + i; ray[o] = top; far[o] = Math.min(at - a, 2000); const r = h[o] - a * slope; if (r > top) { top = r; at = a; } } } return { ray, far };
}

/** Pictures (layers, na, nu) beside and below each other in one texture, with a copied border of `gap` texels; the narrowest texture that is allowed and has the least waste. null = they do not fit. */
function shelves(items: Grid[], gap: number, side: number) {
  const least = Math.max(...items.map(g => g.nu + 2 * gap)); let best: { w: number; h: number; at: number[][] } | null = null;
  for (let w = least; w <= side; w += 2) { let x = 0, y = 0, row = 0; const at = items.map(g => { const a = g.nu + 2 * gap, b = g.na + 2 * gap; if (x + a > w) { x = 0; y += row; row = 0; } const r = [x + gap, y + gap, g.nu, g.na]; x += a; row = Math.max(row, b); return r; }), h = y + row; if (h <= side && (!best || w * h < best.w * best.h)) best = { w, h, at }; }
  return best;
}
/** One layer v of size w x h goes to r = [x, y, w, h] of the picture, `put` gets the place there and the place in v. */
function paste(r: number[], gap: number, put: (x: number, y: number, o: number) => void) { const [X, Y, w, h] = r; for (let y = -gap; y < h + gap; y++) for (let x = -gap; x < w + gap; x++) put(X + x, Y + y, clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)); }
const root = (x: number) => Math.round(Math.sqrt(clamp(x, 0, 1)) * 255);

/** Mean over 2 r + 1 cells along one axis, twice, as in pipeline/sun/atlas.py. */
function blur(v: Float32Array, n: number, stride: number, lines: number[], r: number) { const b = new Float64Array(n); for (let turn = 0; turn < 2; turn++) for (const o of lines) { let sum = 0; for (let i = -r; i <= r; i++) sum += v[o + clamp(i, 0, n - 1) * stride]; for (let i = 0; i < n; i++) { b[i] = sum / (2 * r + 1); sum += v[o + Math.min(i + r + 1, n - 1) * stride] - v[o + Math.max(i - r, 0) * stride]; } for (let i = 0; i < n; i++) v[o + i * stride] = b[i]; } }

/** trees: rows of 6: x, y, z of the foot, turn in rad (counter-clockwise from above), scale, index into the names of pictures.pack. Returns the bytes written, 0 when the stage has no low sun. */
export async function writeSun(dir: string, road: Road, trees: Float32Array, note: (s: string) => void): Promise<number> {
  const sun = road.def.sun; if (!sun) return 0; const D = Math.PI / 180, az = sun.azimuth * D, el = sun.elevation * D, slope = tan(el), ahead = [sin(az), cos(az)], right = [cos(az), -sin(az)], dir3 = [sin(az) * cos(el), cos(az) * cos(el), sin(el)];
  const pictures = open(path.join(import.meta.dirname, 'source/pictures.pack')), wood = new Wood(trees, pictures.meta, await pictures.get('cover') as Uint8Array, right, ahead, slope);
  // boxes: whole multiples of 4 m
  const around = (from: number, to: number, reach: number, cu: number, ca: number) => { const b = [Infinity, Infinity, -Infinity, -Infinity], p = { x: 0, y: 0 }; for (let s = from; s <= to; s++) { road.place(s, 0, p); const u = p.x * right[0] + p.y * right[1], a = p.x * ahead[0] + p.y * ahead[1]; b[0] = Math.min(b[0], u - reach); b[1] = Math.min(b[1], a - reach); b[2] = Math.max(b[2], u + reach); b[3] = Math.max(b[3], a + reach); } return [Math.floor(b[0] / cu) * cu, Math.floor(b[1] / ca) * ca, Math.ceil(b[2] / cu) * cu, Math.ceil(b[3] / ca) * ca]; };
  const fineBox = around(sun.from, sun.to, ASIDE, 4, 4), wideBox = around(0, 1604, REACH, 8, 8), W = fineBox[2] - fineBox[0], A = fineBox[3] - fineBox[1], wide = grid(wideBox, (wideBox[2] - wideBox[0]) / 2, (wideBox[3] - wideBox[1]) / 4), mean = grid(wideBox, wide.nu / 4, wide.na / 2);
  let fine!: Grid, V: ReturnType<typeof shelves> = null; for (let q = 1; !V; q *= 1.1) { if (q > 20) throw new Error('the boxes of the sun do not fit into a texture'); fine = grid(fineBox, Math.min(Math.floor(W * 5 / q / 4) * 4, SIDE - 4), Math.min(Math.floor(A / q / 2) * 2, SIDE - 4)); V = shelves([fine, wide, mean], 1, SIDE); }
  let gu = Math.min(W * 20, MAP - 2 * GAP), ga = Math.min(A * 4, MAP - 2 * GAP); { const q = Math.min(1, Math.sqrt(TEXELS / ((gu + 2 * GAP) * (ga + 2 * GAP)))); gu = Math.floor(gu * q / 8) * 8; ga = Math.floor(ga * q / 8) * 8; } const flat = grid(fineBox, gu, ga);
  // land: every half metre for the map of the ground, every metre and every 4 m for the volumes (these the game subtracts)
  const foot = { s: 0, d: 0 }, land = (g: Grid) => { const h = new Float32Array(g.nu * g.na); for (let j = 0; j < g.na; j++) for (let i = 0; i < g.nu; i++) { const u = g.u0 + (i + .5) * g.du, a = g.a0 + (j + .5) * g.da, x = u * right[0] + a * ahead[0], y = u * right[1] + a * ahead[1]; road.find(x, y, foot); const t = smooth(18, 22, Math.abs(foot.d)); h[j * g.nu + i] = (t < 1 ? road.height(foot.s, foot.d) * (1 - t) : 0) + (t > 0 ? road.sheet(x, y) * t : 0); } return h; };
  const near2 = grid(fineBox, W * 2, A * 2), H2 = land(near2), near = grid(fineBox, W, A), H1 = new Float32Array(W * A), far = grid(wideBox, wide.nu / 2, wide.na), H4 = land(far); for (let j = 0; j < A; j++) for (let i = 0; i < W; i++) { const o = j * 4 * W + 2 * i; H1[j * W + i] = (H2[o] + H2[o + 1] + H2[o + 2 * W] + H2[o + 2 * W + 1]) / 4; }
  const hills = horizon(far, H4, slope), heights = Array.from({ length: LAYERS }, (_, k) => exp(STEP * k) - 1), thick = heights.map(h => STEP * (h + 1));
  const make = (g: Grid, c: Grid, h: Float32Array, up: number[], thick: number[], fine: number): Field => {
    const size = g.nu * g.na, ray = new Float32Array(size), v = new Float32Array(size * up.length).fill(1), top = new Float64Array(g.nu), dist = new Float64Array(g.nu); for (let j = 0; j < g.na; j++) {
      const a = (g.a0 + (j + .5) * g.da) * slope, row = ray.subarray(j * g.nu, (j + 1) * g.nu); readRow(c, h, g, j, row); readRow(far, hills.ray, g, j, top); readRow(far, hills.far, g, j, dist);
      for (let i = 0; i < g.nu; i++) { row[i] -= a; const over = row[i] - top[i], soft = .3 + 2 * DISC * dist[i]; if (over < soft / 2) for (let k = 0; k < up.length; k++) v[k * size + j * g.nu + i] = smooth(-.5, .5, (over + up[k]) / soft); }
    }
    const f = { ...g, ray, up, thick, v, fine }; wood.cast(f); return f;
  };
  let bytes = 0; { // the ground
    const f = make(flat, near2, H2, [LIFT], [0], 1.1), w = gu + 2 * GAP, h = ga + 2 * GAP, p = new Uint8Array(w * h); paste([GAP, GAP, gu, ga], GAP, (x, y, o) => { p[y * w + x] = root(f.v[o]); }); bytes += writePng(path.join(dir, 'sun_ground.png'), p, w, h, 1); note(`sun: ground ${w} x ${h}, texel ${(flat.du * 100).toFixed(1)} x ${(flat.da * 100).toFixed(1)} cm`);
  }
  const F = make(fine, near, H1, heights, thick, 1.2).v, G = make(wide, far, H4, heights, thick, 1.3).v, M = new Float32Array(mean.nu * mean.na * LAYERS), size = wide.nu * wide.na; {
    const v = G.slice(), rows: number[] = [], cols: number[] = []; for (let k = 0; k < LAYERS; k++) { for (let j = 0; j < wide.na; j++) rows.push(k * size + j * wide.nu); for (let i = 0; i < wide.nu; i++) cols.push(k * size + i); } blur(v, wide.nu, 1, rows, 3); blur(v, wide.na, wide.nu, cols, 1);
    for (let k = 0; k < LAYERS; k++) for (let j = 0; j < wide.na; j++) for (let i = 0; i < wide.nu; i++) M[(k * mean.na + (j >> 1)) * mean.nu + (i >> 2)] += v[k * size + j * wide.nu + i] / 8;
  }
  const tiles = Math.ceil(LAYERS / 3), pw = V.w * COLUMNS, ph = V.h * Math.ceil(tiles / COLUMNS), p = new Uint8Array(pw * ph * 3); for (let k = 0; k < tiles * 3; k++) { const l = Math.min(k, LAYERS - 1), t = (k / 3) | 0, x0 = t % COLUMNS * V.w, y0 = ((t / COLUMNS) | 0) * V.h; [[fine, F], [wide, G], [mean, M]].forEach(([g, v]: any, n) => { const o0 = l * g.nu * g.na; paste(V!.at[n], 1, (x, y, o) => { p[((y0 + y) * pw + x0 + x) * 3 + k % 3] = root(v[o0 + o]); }); }); }
  bytes += writePng(path.join(dir, 'sun_volume.png'), p, pw, ph, 3);
  const T = shelves([near, far], 1, MAP)!, half = new Float16Array(T.w * T.h); [H1, H4].forEach((h, n) => paste(T.at[n], 1, (x, y, o) => { half[y * T.w + x] = h[o]; }));
  const meta = { layers: LAYERS, step: STEP, look: LOOK, volume: { size: [V.w, V.h, LAYERS], file: 'sun_volume.png', columns: COLUMNS }, ground: { size: [gu + 2 * GAP, ga + 2 * GAP], file: 'sun_ground.png' }, height: [T.w, T.h], suns: [{ name: 'low', azimuth: sun.azimuth, elevation: sun.elevation, dir: dir3, right, ahead, fine: { box: fineBox, vol: V.at[0], height: T.at[0], ground: [GAP, GAP, gu, ga] }, wide: { box: wideBox, vol: V.at[1], height: T.at[1] }, mean: { box: wideBox, vol: V.at[2], height: T.at[1] } }] };
  bytes += writePack(path.join(dir, 'sun.pack'), meta, { height: { data: new Uint16Array(half.buffer), dtype: 'f16', shape: [T.h, T.w] } }); note(`sun: volume ${V.w} x ${V.h} x ${LAYERS}, texel ${fine.du.toFixed(2)} x ${fine.da.toFixed(2)} m, ${wood.n} trees, ${(bytes / 1e6).toFixed(1)} MB`); return bytes;
}
