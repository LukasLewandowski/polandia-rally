/** light.pack and ground_light.png: the soft light that was baked for Trollvei, in new places. The six sides of the light volume lie along the axes of the world, so they turn with the road; the map of the open sky lies in the world and is made anew. */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import path from 'node:path';
import { cos, exp, log, sin } from '../../src/physics/num.ts';
import { writePack, writePng } from './pack.ts'; import { LENGTH } from './types.ts';
import { ASSETS, clamp, open, smooth, type Source } from './source.ts'; import type { Road } from './road.ts';

/** How open the sky is above s: 0 = as it was baked, 1 = no trees. */
export const openOf = (road: Road, s: number) => { const o = road.def.open ?? 0; return clamp(typeof o === 'number' ? o : o(clamp(s, 0, LENGTH)), 0, 1); };
/** Light on the ground, 1 = under open sky: it comes nearer to 1, and what lies in the shade of a plant stays a little darker than what lies beside it. */
const lift = (x: number, w: number) => x <= 0 ? 0 : exp(log(x) * (1 - .85 * w));

const unpack = (v: number, o: Float64Array, i: number) => { const e = 2 ** ((v >>> 27) - 24); o[i] = (v & 511) * e; o[i + 1] = (v >>> 9 & 511) * e; o[i + 2] = (v >>> 18 & 511) * e; };
/** rgb9e5: three numbers with a common exponent */
function rgb9e5(r: number, g: number, b: number): number { const m = Math.max(r, g, b, 1e-9); let e = clamp(Math.floor(Math.log2(m)) + 16, 0, 31), k = 2 ** (24 - e); if (Math.round(m * k) > 511) { e++; k /= 2; } return ((e << 27) | Math.round(Math.max(b, 0) * k) << 18 | Math.round(Math.max(g, 0) * k) << 9 | Math.round(Math.max(r, 0) * k)) >>> 0; }
/** ambient_eval of ambient.wgsl: light on a plate that faces n, out of the light from the sides +X -X +Y -Y +Z -Z */
function evaluate(c: Float64Array, x: number, y: number, z: number, out: Float64Array, at: number, w: number) {
  for (let k = 0; k < 3; k++) { let s = 0, e = 0; [x, y, z].forEach((n, a) => { const p = c[a * 6 + k], q = c[a * 6 + 3 + k]; s += n * n * (n > 0 ? p : q); e += (p - q) * (n - n * Math.abs(n)) / 2; }); const v = s * .6 + e; out[at + k] += w * ((v + Math.sqrt(v * v + s * s * .09)) * .5 + s * .36459); }
}

export async function writeLight(file: string, road: Road, old: Source): Promise<number> {
  const p = open(ASSETS + 'stage/light.pack'), m = structuredClone(p.meta), amb = await p.get('amb') as Uint32Array, [Z, D, S] = p.entries.amb.shape, H = 8, up = m.ground.up, floor = road.def.bounce ?? .1, out = new Uint32Array(amb.length);
  const cube = new Float64Array(18), next = new Float64Array(18), one = new Float64Array(3), sum = new Float64Array(3);
  for (let i = 0; i < S; i++) {
    const s = i * m.amb.ds, w = openOf(road, s), from = road.from(s).filter(f => f.w), h1 = road.headingAt(s), axes = [[sin(h1), cos(h1)], [-sin(h1), -cos(h1)], [cos(h1), -sin(h1)], [-cos(h1), sin(h1)]];
    for (let j = 0; j < D; j++) {
      for (let h = 0; h < H - 1; h++) {
        next.fill(0); for (const f of from) { const o = Math.round(f.t / m.amb.ds) + (f.side > 0 ? j : D - 1 - j) * S, h0 = old.heading(f.t), sn = sin(h0), cs = cos(h0); for (let a = 0; a < 6; a++) unpack(amb[(a * H + h) * D * S + o], cube, a * 3); for (let a = 0; a < 4; a++) { const al = axes[a][0] * f.way, ri = axes[a][1] * f.side; evaluate(cube, al * sn + ri * cs, al * cs - ri * sn, 0, next, a * 3, f.w); } for (let k = 0; k < 6; k++) next[12 + k] += f.w * cube[12 + k]; }
        // +X -X +Y -Y as (along, right) of the road: ahead = (sin h, cos h), right = (cos h, -sin h)
        for (let k = 0; k < 3; k++) { for (let a = 0; a < 4; a++) next[a * 3 + k] += w * (Math.max(up[k] * .52, next[a * 3 + k]) - next[a * 3 + k]); next[12 + k] = up[k] * lift(next[12 + k] / up[k], w); next[15 + k] += w * (up[k] * floor - next[15 + k]); }
        for (let a = 0; a < 6; a++) out[((a * H + h) * D + j) * S + i] = rgb9e5(next[a * 3], next[a * 3 + 1], next[a * 3 + 2]);
      }
      for (let a = 0; a < 5; a++) out[((a * H + H - 1) * D + j) * S + i] = out[((a * H + H - 2) * D + j) * S + i];
      sum.fill(0); for (const f of from) { unpack(amb[((Z - 1) * D + (f.side > 0 ? j : D - 1 - j)) * S + Math.round(f.t / m.amb.ds)], one, 0); for (let k = 0; k < 3; k++) sum[k] += f.w * one[k]; } out[((Z - 1) * D + j) * S + i] = rgb9e5(up[0] * lift(sum[0] / up[0], w), up[1] * lift(sum[1] / up[1], w), up[2] * lift(sum[2] / up[2], w));
    }
  }
  // ---- how open the sky is, in the world
  const from = await p.get('open') as Uint8Array, o = p.meta.open, M = road.map, w = Math.ceil(M.w * 2 / 3), h = Math.ceil(M.h * 2 / 3), sky = new Float32Array(w * h), foot = { s: 0, d: 0 };
  const read = (x: number, y: number) => { const u = clamp((x - o.x0) / o.step - .5, 0, o.w - 1.001), v = clamp((y - o.y0) / o.step - .5, 0, o.h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * o.w + i; return (from[k] * (1 - a) + from[k + 1] * a) * (1 - b) + (from[k + o.w] * (1 - a) + from[k + o.w + 1] * a) * b; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { road.find(M.x0 + (i + .5) * 3, M.y0 + (j + .5) * 3, foot); const s = clamp(foot.s, 0, LENGTH), d = clamp(foot.d, -150, 150); let v = 0; for (const f of road.from(s)) if (f.w) { const q = Math.min(f.t * 4, 6415.999) | 0, h0 = old.heading(f.t), e = d * f.side; v += f.w * read(old.T.x[q] + cos(h0) * e, old.T.y[q] - sin(h0) * e); } sky[j * w + i] = v + (255 - v) * openOf(road, s); }
  let a = sky; for (const step of [1, w]) { const b = new Float32Array(w * h); for (let i = 0; i < w * h; i++) { let v = 0; for (let k = -2; k <= 2; k++) v += a[clamp(i + k * step, 0, w * h - 1)]; b[i] = v / 5; } a = b; }
  m.open = { ...m.open, x0: M.x0, y0: M.y0, w, h }; m.params.splice(16, 4, M.x0, M.y0, 1 / (3 * w), 1 / (3 * h));
  return writePack(file, m, { open: { data: Uint8Array.from(a, v => Math.round(v)), shape: [h, w] }, amb: { data: out, shape: [Z, D, S] } });
}

/** The picture of the light on road and verge: strips of 508 m below each other. */
export async function writeGround(file: string, road: Road): Promise<number> {
  const p = open(path.join(import.meta.dirname, 'source/pictures.pack')), W = 4096, H = 960, half = W / 2, row = 240, green = (await p.get('green') as Uint8Array).slice(), tint = await p.get('tint') as Int8Array, out = new Uint8Array(W * H * 3); for (let y = 0; y < H; y++) for (let x = 1; x < W; x++) green[y * W + x] += green[y * W + x - 1];
  const column = (t: number) => { const k = Math.min(3, Math.floor(clamp(t, 0, LENGTH - .001) / 508)); return [k, clamp(Math.floor((t - k * 508) * 8) + 16, 0, W - 1)]; }, v = new Float64Array(3);
  for (let k = 0; k < 4; k++) for (let x = 0; x < W; x++) {
    const s = clamp(k * 508 + (x - 15.5) / 8, 0, LENGTH - .0625), w = openOf(road, s), from = road.from(s).filter(f => f.w).map(f => [f.w, f.side, ...column(f.t)]), tone = Uint8Array.from({ length: 256 }, (_, i) => Math.round(255 * Math.sqrt(lift((i / 255) ** 2, w))));
    for (let y = 0; y < row; y++) { v.fill(0); for (const [part, side, strip, c] of from) { const r = strip * row + (side > 0 ? y : row - 1 - y), g = green[r * W + c], t = ((r >> 1) * half + (c >> 1)) * 2; v[0] += part * (g + tint[t]); v[1] += part * g; v[2] += part * (g + tint[t + 1]); } const o = ((k * row + y) * W + x) * 3; for (let c = 0; c < 3; c++) out[o + c] = tone[Math.round(clamp(v[c], 0, 255))]; }
  }
  return writePng(file, out, W, H, 3);
}
