/** Files of the ground: track.pack (what the wheels feel), road.pack, land.pack (what the picture shows). Both are lifted by the same rule (Road.lift), so they stay as near to each other as in Trollvei. */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import { MeshoptSimplifier as S } from 'meshoptimizer/simplifier'; import { MeshoptEncoder as E } from 'meshoptimizer/encoder';
import { cos, sin } from '../../src/physics/num.ts';
import { writePack } from './pack.ts'; import { LENGTH } from './types.ts';
import { ASSETS, COLS, LOCAL, ROWS, bankAt, clamp, octEncode, open, rowAt, s16, s8, smooth, u8, type Source } from './source.ts';
import { JOINT, Road, wrap } from './road.ts';
await S.ready; await E.ready;

/** The line that a good driver takes: to the inside of the bend, a little to the outside before and after it; and his speed. */
export function drivingLine(road: Road): { d: Float32Array; v: Float32Array } {
  const n = road.k.length, soft = (r: number) => { let a = road.k; for (let t = 0; t < 2; t++) { const b = new Float64Array(n); let s = 0; for (let i = -r; i <= r; i++) s += a[clamp(i, 0, n - 1)]; for (let i = 0; i < n; i++) { b[i] = s / (2 * r + 1); s += a[Math.min(i + r + 1, n - 1)] - a[Math.max(i - r, 0)]; } a = b; } return a; }, near = soft(28), wide = soft(130), d = new Float32Array(n), v = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = near[i] * 78 - wide[i] * 34; d[i] = 1.05 * x / Math.sqrt(1 + x * x) * Math.min(1, i / 160); v[i] = Math.min(33.6, Math.sqrt(6.1 / Math.max(Math.abs(near[i]) * .93, 1e-5))); }
  v[0] = 0; for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * Math.min(5, 175 / Math.max(v[i - 1], 1)) * .25)); for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 6.4 * .25)); return { d, v };
}

export interface Solids { list: number[] }
export function writeTrack(file: string, road: Road, old: Source, line: { d: Float32Array; v: Float32Array }, solids: Float32Array, openAt: (s: number, open: number) => number): number {
  const m = old.meta, T = old.T, def = road.def, f32 = (a: ArrayLike<number>) => Float32Array.from(a), wet = def.water ?? 1;
  const n = road.k.length, edgeL = new Float32Array(n), edgeR = new Float32Array(n), op = new Float32Array(n); for (let i = 0; i < n; i++) for (const f of road.from(i / 4)) if (f.w) { const l = old.line(T.edgeL, f.t), r = old.line(T.edgeR, f.t); edgeL[i] += f.w * (f.side > 0 ? l : r); edgeR[i] += f.w * (f.side > 0 ? r : l); op[i] += f.w * old.line(T.open, f.t); } for (let i = 0; i < n; i++) op[i] = openAt(i / 4, op[i]);
  const heights = (g: any, a: Int16Array, land: boolean) => { const { ns, nd } = g, out = new Int16Array(ns * nd); for (let i = 0; i < ns; i++) { const s = i * g.ds, from = road.from(s).map(f => ({ ...f, i: Math.round(f.t / g.ds), b: old.bank(f.t) })); for (let j = 0; j < nd; j++) { const d = g.d0 + j * g.dd; let r = 0; for (const f of from) if (f.w) r += f.w * (a[f.i * nd + (f.side > 0 ? j : nd - 1 - j)] * g.unit + f.b * bankAt(d * f.side)); out[i * nd + j] = Math.round(clamp(road.lift(s, d, r) / g.unit, -32767, 32767)); } } return out; };
  const g = m.surf, surf = new Uint8Array(g.ns * g.nd * 4); for (let i = 0; i < g.ns; i++) { const from = road.from(i * g.ds); for (let j = 0; j < g.nd; j++) for (let c = 0; c < 4; c++) { let v = 0; for (const f of from) if (f.w) v += f.w * T.surf[(Math.round(f.t / g.ds) * g.nd + (f.side > 0 ? j : g.nd - 1 - j)) * 4 + c]; surf[(i * g.nd + j) * 4 + c] = clamp(Math.round(c ? v : v * wet), 0, 255); } }
  const M = road.map, map = new Int16Array(M.w * M.h * 2), p = { s: 0, d: 0 }; for (let j = 0; j < M.h; j++) for (let i = 0; i < M.w; i++) { road.find(M.x0 + 2 * i, M.y0 + 2 * j, p); map[(j * M.w + i) * 2] = Math.round(clamp(p.s, 0, LENGTH) * 20); map[(j * M.w + i) * 2 + 1] = Math.round(clamp(p.d * 200, -32767, 32767)); }
  const rows = (t: any, make: (r: number[], s: number, side: number, way: number) => number[]) => { const out: number[][] = []; for (const b of road.blocks) for (const r of t.rows) { const s = b.s0 + b.way * (r[0] - b.t0); if (s > b.s0 + 2 && s < b.s1 - 2) out.push(make(r, Math.round(s * 1000) / 1000, b.side, b.way)); } return { columns: t.columns, rows: out.sort((a, b) => a[0] - b[0]) }; };
  let at = 0; const segments = { columns: m.segments.columns, rows: def.bends.map(([l, r]) => { const q = [at, l, r]; at += l; return q; }) };
  const meta = { ...m, sdmap: { ...m.sdmap, x0: M.x0, y0: M.y0, w: M.w, h: M.h }, stage: def.id, finish: road.finish, jump: def.jump ?? 0, segments, pools: rows(m.pools, (r, s, q) => [s, q * r[1], ...r.slice(2)]), wash: rows(m.wash, (r, s, q) => [s, r[1], q * r[2], r[3]]), patches: rows(m.patches, (r, s, q, w) => { const e = Math.round((s + w * (r[1] - r[0])) * 1000) / 1000; return [Math.min(s, e), Math.max(s, e), q > 0 ? r[2] : -r[3], q > 0 ? r[3] : -r[2], r[4] * q * w]; }), zones: { columns: m.zones.columns, rows: [] } };
  const a1 = (data: Float32Array) => ({ data, shape: [data.length] });
  return writePack(file, meta, { x: a1(f32(road.x)), y: a1(f32(road.y)), z: a1(f32(road.z)), head: a1(f32(road.head)), k: a1(f32(road.k)), bank: a1(f32(road.bank)), edgeL: a1(edgeL), edgeR: a1(edgeR), open: a1(op), line_d: a1(line.d), line_v: a1(line.v),
    h_road: { data: heights(m.road, T.h_road, false), shape: [m.road.ns, m.road.nd] }, h_land: { data: heights(m.land, T.h_land, true), shape: [m.land.ns, m.land.nd] }, surf: { data: surf, shape: [g.ns, g.nd, 4] }, solids: { data: solids, shape: [solids.length / 5, 5] }, sdmap: { data: map, shape: [M.h, M.w, 2] } });
}

/** Normal of a surface that rises by a along the road and by r to its right. */
export function slopeNormal(a: number, r: number, sn: number, cs: number): [number, number, number] { const x = -(a * sn + r * cs), y = -(a * cs - r * sn), l = 1 / Math.sqrt(x * x + y * y + 1); return [x * l, y * l, l]; }

export async function writeRoad(file: string, road: Road, old: Source, line: { d: Float32Array }): Promise<number> {
  const p = open(ASSETS + 'stage/road.pack'), chunks = 167, vb = new Uint8Array(chunks * 81 * COLS * 36), v = new DataView(vb.buffer), box = new Float32Array(chunks * 8), k = 32767 / p.meta.scale, wet = road.def.water ?? 1, V = new Float64Array(LOCAL), P = new Float64Array(81 * COLS * 3), q = { x: 0, y: 0 };
  for (let c = 0; c < chunks; c++) {
    const s0 = c * 9.6, s1 = c === 166 ? LENGTH : s0 + 9.6, mid = (s0 + s1) / 2; road.place(mid, 0, q); const O = [q.x, q.y, road.line(road.z, mid)]; let R = 0;
    for (let r = 0; r < 81; r++) {
      const row = c * 80 + r, s = rowAt(row), h = road.headingAt(s), sn = sin(h), cs = cos(h), z = road.line(road.z, s), g = road.grade(s), kk = road.line(road.k, s), bank = road.line(road.bank, s), ld = line.d[Math.round(s * 4)] , from = road.from(s);
      for (let x = 0; x < COLS; x++) {
        V.fill(0); for (const f of from) if (f.w) { const e = f.t <= 1593.6 ? f.t / .12 : 13280 + (f.t - 1593.6) / .13, i = Math.min(Math.floor(e + 1e-4), ROWS - 1), u = Math.max(0, e - i) < 2e-4 ? 0 : e - i, X = f.side > 0 ? x : COLS - 1 - x; for (const [w, j] of [[f.w * (1 - u), i], [f.w * u, Math.min(i + 1, ROWS - 1)]]) { if (!w) continue; const o = (j * COLS + X) * LOCAL, a = old.road; V[0] += w * a[o] * f.side; V[1] += w * a[o + 1]; V[2] += w * a[o + 2] * f.way; V[3] += w * a[o + 3] * f.side; for (let b = 4; b < LOCAL; b++) V[b] += w * a[o + b]; } }
        const d = V[0], o = (((c * 81) + r) * COLS + x) * 36; road.place(s, d, q); const Z = z + road.lift(s, d, V[1]), dx = q.x - O[0], dy = q.y - O[1], dz = Z - O[2], N = octEncode(...slopeNormal(V[2] + g / (1 - d * kk), V[3] - bank, sn, cs)); R = Math.max(R, dx * dx + dy * dy + dz * dz);
        v.setInt16(o, Math.round(dx * k), true); v.setInt16(o + 2, Math.round(dy * k), true); v.setInt16(o + 4, Math.round(dz * k), true); v.setInt16(o + 8, s16(N[0]), true); v.setInt16(o + 10, s16(N[1]), true); v.setFloat32(o + 12, d, true); v.setFloat32(o + 16, s, true); v.setInt16(o + 20, s16(V[4] > 0 ? V[4] * wet : V[4]), true); v.setInt16(o + 22, s16(V[5]), true); v.setInt16(o + 24, s16(V[6]), true); v.setInt16(o + 26, s16(ld / 4), true); for (let b = 0; b < 5; b++) vb[o + 28 + b] = u8(V[8 + b]); v.setInt16(o + 34, s16(wrap(h) / Math.PI), true);
      }
    }
    box.set([...O, s0, s1, Math.sqrt(R), 0, 0], c * 8);
  }
  const ib = await p.get('ib'); return writePack(file, p.meta, { vb: { data: vb, shape: [chunks * 81 * COLS, 36], hint: 'vertex' }, ib: { data: ib, shape: [ib.length], hint: 'index' }, chunks: { data: box, shape: [chunks, 8] } });
}

// ---------------------------------------------------------------- land
/** Bands from near to far: columns |d|, step along s, metres of a chunk, allowed error of the three levels, weight of normals and masks. The farther band begins below the nearer one, `under` metres deeper. */
const steps = (a: number, b: number, first: number, grow: number) => { const o = [a]; let d = first; while (o[o.length - 1] + d < b - d * .4) { o.push(o[o.length - 1] + d); d *= grow; } o.push(b); return o; };
const BANDS = [
  { name: 'verge', cols: steps(2.861, 13.384, .15, 1.032), rows: 6416, bin: 20, err: [.0085, .03, .09], normal: .006, mask: .02, inner: 0, more: .35 },
  { name: 'mid', cols: steps(12.3, 42.8, .55, 1), rows: 2674, bin: 40, err: [.035, .09, .25], normal: .02, mask: .05, inner: 13.3, more: .8 },
  { name: 'far', cols: steps(41.2, 150, 2.6, 1), rows: 618, bin: 80, err: [.12, .35, .9], normal: .05, mask: .1, inner: 42.6, more: 3 },
];
export async function writeLand(file: string, road: Road, old: Source, note: (s: string) => void): Promise<number> {
  const src = open(ASSETS + 'stage/land.pack'), VB: Uint8Array[] = [], IB: Uint32Array[] = [], rowsOut: number[] = [], stats: any = {}; let vAt = 0, iAt = 0, over = 0; const F = road.finish, p = { x: 0, y: 0 }, M = new Float64Array(6);
  BANDS.forEach((B, band) => {
    const nc = B.cols.length, nr = B.rows + 1, ds = LENGTH / B.rows, count = [0, 0, 0]; let verts = 0;
    for (const side of [-1, 1]) {
      const n = nr * nc, pos = new Float32Array(n * 3), at = new Float32Array(n * 9), own = new Uint8Array(n), sd = new Float32Array(n * 2);
      for (let i = 0; i < nr; i++) { const s = Math.min(i * ds, LENGTH), z = road.line(road.z, s), from = road.from(s); for (let j = 0; j < nc; j++) {
        const a = B.cols[j], d = side * a, o = i * nc + j, reach = road.reach(s, d); let r = 0; M.fill(0); for (const f of from) if (f.w) { r += f.w * old.relief(f.t, d * f.side); old.masks(f.t, d * f.side, M, f.w); }
        const sink = (a > reach ? .05 + .08 * Math.min(a - reach, 2) : 0) + (a < B.inner ? (B.inner - a) * .12 : 0); road.place(s, d, p); pos[o * 3] = p.x; pos[o * 3 + 1] = p.y; pos[o * 3 + 2] = z + road.lift(s, d, r) - sink; own[o] = a <= reach + B.more ? 1 : 0; sd[o * 2] = s; sd[o * 2 + 1] = d; for (let m = 0; m < 6; m++) at[o * 9 + 3 + m] = M[m] / 255;
      } }
      for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) { const o = i * nc + j, a = (Math.min(i + 1, nr - 1) * nc + j) * 3, b = (Math.max(i - 1, 0) * nc + j) * 3, c = (i * nc + Math.min(j + 1, nc - 1)) * 3, e = (i * nc + Math.max(j - 1, 0)) * 3, ux = pos[a] - pos[b], uy = pos[a + 1] - pos[b + 1], uz = pos[a + 2] - pos[b + 2], vx = pos[c] - pos[e], vy = pos[c + 1] - pos[e + 1], vz = pos[c + 2] - pos[e + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, w = ux * vy - uy * vx; const l = (w < 0 ? -1 : 1) / (Math.sqrt(x * x + y * y + w * w) || 1); at[o * 9] = x * l; at[o * 9 + 1] = y * l; at[o * 9 + 2] = Math.max(w * l, .05); }
      const bins = Math.ceil(LENGTH / B.bin), per = Math.round(B.bin / ds), w = [B.normal, B.normal, B.normal, ...Array(6).fill(B.mask)];
      for (let q = 0; q < bins; q++) {
        const i0 = q * per, i1 = q === bins - 1 ? B.rows : Math.min((q + 1) * per, B.rows); if (i1 <= i0) continue; const tri: number[] = [];
        for (let i = i0; i < i1; i++) for (let j = 0; j < nc - 1; j++) { const a = i * nc + j, b = a + 1, c = a + nc, d = c + 1; if (!(own[a] | own[b] | own[c] | own[d])) continue; let out = 0; for (const e of [a, b, c, d]) if (pos[e * 3 + 1] < -.01 || (pos[e * 3] - F.x) * F.tx + (pos[e * 3 + 1] - F.y) * F.ty > .01) out++; if (out) { over++; continue; }
          // the diagonal changes from cell to cell; counter-clockwise seen from above: s runs forward, d to the right
          if (side > 0) (i + j) & 1 ? tri.push(a, b, c, b, d, c) : tri.push(a, b, d, a, d, c); else (i + j) & 1 ? tri.push(a, c, b, b, c, d) : tri.push(a, d, b, a, c, d); }
        if (!tri.length) continue; const lo = i0 * nc, m = (i1 - i0 + 1) * nc, P = new Float32Array(m * 3), O = [0, 0, 0]; { const c = (((i0 + i1) >> 1) * nc + (nc >> 1)) * 3; for (let e = 0; e < 3; e++) O[e] = Math.fround(pos[c + e]); } for (let e = 0; e < m * 3; e++) P[e] = pos[lo * 3 + e] - O[e % 3];
        const A = at.subarray(lo * 9, (lo + m) * 9), lock = new Uint8Array(m); for (let j = 0; j < nc; j++) lock[j] = lock[m - 1 - j] = 1; const lods: Uint32Array[] = []; let t = new Uint32Array(tri.map(e => e - lo)); for (const err of B.err) { t = S.simplifyWithAttributes(t, P, 3, A, 9, w, lock, 3, err, ['ErrorAbsolute', 'Sparse'])[0]; lods.push(t); }
        // points in the order of the finest level
        const id = new Int32Array(m).fill(-1), order: number[] = []; for (const l of lods) { E.reorderMesh(l.slice(), true, false); for (const e of l) if (id[e] < 0) { id[e] = order.length; order.push(e); } } const nv = order.length, vb = new Uint8Array(nv * 20), v = new DataView(vb.buffer); let ext = 0, z0 = 1e9, z1 = -1e9, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const e of order) { const [x, y, z] = [P[e * 3], P[e * 3 + 1], P[e * 3 + 2]]; ext = Math.max(ext, Math.abs(x), Math.abs(y), Math.abs(z)); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
        const scale = Math.max(2 ** Math.ceil(Math.log2(ext + .01)), 16), s0 = i0 * ds, s1 = Math.min(i1 * ds, LENGTH); order.forEach((e, k) => { const o = k * 20; for (let c = 0; c < 3; c++) v.setInt16(o + 2 * c, s16(P[e * 3 + c] / scale), true); const N = octEncode(A[e * 9], A[e * 9 + 1], A[e * 9 + 2]); v.setInt8(o + 8, s8(N[0])); v.setInt8(o + 9, s8(N[1])); for (let c = 0; c < 6; c++) vb[o + 10 + c] = u8(A[e * 9 + 3 + c]); v.setUint16(o + 16, Math.round(clamp((sd[(lo + e) * 2] - s0) / (s1 - s0), 0, 1) * 65535), true); v.setInt16(o + 18, s16(sd[(lo + e) * 2 + 1] / 160), true); });
        const row = [...O, scale, O[0] + x0, O[1] + y0, O[2] + z0, O[0] + x1, O[1] + y1, O[2] + z1]; lods.forEach((l, k) => { const g = l.map(e => id[e] + vAt); row.push(iAt, g.length); IB.push(g); iAt += g.length; count[k] += g.length / 3; }); rowsOut.push(...row, s0, s1, band, 0); VB.push(vb); vAt += nv; verts += nv;
      }
    }
    stats[B.name] = { tris: count, verts };
  });
  if (over) note(`${over} cells of the land reached over the mirrors and are gone`);
  const water = await ditches(road, old, src), cat = (l: any[], T: any) => { const o = new T(l.reduce((a, b) => a + b.length, 0)); let i = 0; for (const x of l) { o.set(x, i); i += x.length; } return o; }, vb = cat(VB, Uint8Array), ib = cat(IB, Uint32Array), chunks = Float32Array.from(rowsOut);
  note(Object.entries(stats).map(([k, q]: any) => `${k} ${q.verts} points, ${q.tris.join(' / ')} triangles`).join('; '));
  return writePack(file, { ...src.meta, bandColumn: 18, water: water.meta, stats }, { vb: { data: vb, shape: [vb.length / 20, 20], hint: 'vertex' }, ib: { data: ib, shape: [ib.length], hint: 'index' }, chunks: { data: chunks, shape: [chunks.length / 20, 20] }, water_vb: { data: water.vb, shape: [water.vb.length / 6, 6], hint: 'vertex' }, water_ib: { data: water.ib, shape: [water.ib.length], hint: 'index' } });
}
/** Water in the ditches: block by block; near a joint it sinks into the ground. */
async function ditches(road: Road, old: Source, src: any) {
  const a = await src.get('water_vb'), ib = await src.get('water_ib'), cell = src.meta.water.cell, bins: number[][] = Array.from({ length: Math.ceil(LENGTH / cell) }, () => []), vb: number[] = [], p = { x: 0, y: 0 };
  for (const b of road.blocks) {
    const seen = new Map<number, number>(), place = (i: number) => { let q = seen.get(i); if (q !== undefined) return q; const o = i * 6, t = a[o + 4], d = a[o + 5] * b.side, s = b.s0 + b.way * (t - b.t0), rel = a[o + 2] - old.z(t) + old.bank(t) * bankAt(a[o + 5]); road.place(s, d, p); const joint = Math.min(b.s0 > 0 ? s - b.s0 : 99, b.s1 < LENGTH ? b.s1 - s : 99), sink = 1 - smooth(-JOINT * .5, JOINT * 1.6, joint); q = vb.length / 6; vb.push(p.x, p.y, road.line(road.z, s) + road.lift(s, d, rel) - .7 * sink, a[o + 3] * (1 - sink), s, d); seen.set(i, q); return q; };
    for (let i = 0; i < ib.length; i += 3) { let ok = true, mid = 0; for (let k = 0; k < 3; k++) { const s = b.s0 + b.way * (a[ib[i + k] * 6 + 4] - b.t0); mid += s / 3; if (s < b.s0 || s > b.s1) ok = false; } if (!ok) continue; const t = [0, 1, 2].map(k => place(ib[i + k])); if (b.side * b.way < 0) t.reverse(); bins[clamp(Math.floor(mid / cell), 0, bins.length - 1)].push(...t); }
  }
  const first = [0]; for (const l of bins) first.push(first[first.length - 1] + l.length); const flat = new Uint32Array(first[first.length - 1]); bins.forEach((l, i) => flat.set(l, first[i])); return { vb: Float32Array.from(vb), ib: flat, meta: { cell, first } };
}
