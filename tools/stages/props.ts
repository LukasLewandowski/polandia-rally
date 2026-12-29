/** props.pack: things beside the road. Marker posts and snow poles stand in their usual rhythm along the new road; fences, culverts and timber come with their block; arrow boards, warning signs and tape go to the bends that need them; the boards of the race stand where they always stand.
 *  A thing is moved as a whole, from the ground at its old foot to the ground at the new one. Wires and tape hang between two posts: every point of them is moved with both posts, and the nearer one counts more (the shader does the same when a post falls). */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import { cos, sin } from '../../src/physics/num.ts'; import { Track } from '../../src/world/track.ts';
import { writePack } from './pack.ts'; import { LENGTH } from './types.ts';
import { ASSETS, clamp, octDecode, octEncode, open, s16, s8, type Source } from './source.ts'; import type { Road } from './road.ts'; import { chance, type Hard } from './plants.ts';

const KINDS = ['opaque', 'thin', 'tape', 'wire'], BEHIND = 230;
/** corners of a thing: x y z, normal, tangent (unit vectors), sign and radius of byte 14 and 15, uv, height over the ground, level, q */
interface Mesh { kind: string; lod: number; v: Float64Array; n: number; ib: number[] }
const V = 16;
interface Part { type: number; name: string; /** picture on it: sign_moose, board_left … */ face: string; t: number; d: number; x: number; y: number; z: number; h: number; up: number; r: number; high: number; half: number; top: number[]; side: number[]; meshes: Mesh[]; wires: Mesh[] }
/** A place for something: where its foot is, how it is turned; side, way = -1: left and right, ahead and back exchanged. */
interface Spot { s: number; d: number; x: number; y: number; z: number; h: number; side: number; way: number }
interface Item { part: Part; at: Spot; /** its wires lead to the next item */ next: boolean }

async function read(old: Source): Promise<{ meta: any; parts: Part[]; loose: Part[] }> {
  const p = open(ASSETS + 'stage/props.pack'), m = p.meta, vb = await p.bytes('vb'), v = new DataView(vb.buffer, vb.byteOffset), wh = await p.get('wh'), ib = await p.get('ib'), pc = await p.get('pieces'), track = await Track.from(old.track), S = old.T.solids, types: string[] = old.meta.solidTypes, f = { s: 0, d: 0 };
  const corner = (i: number, node: any, out: Float64Array, at: number) => { const o = i * 20, N = octDecode(v.getInt16(o + 8, true) / 32767, v.getInt16(o + 10, true) / 32767), T = octDecode(v.getInt8(o + 12) / 127, v.getInt8(o + 13) / 127); for (let k = 0; k < 3; k++) out[at + k] = node.lo[k] + v.getUint16(o + 2 * k, true) / 65535 * node.size[k]; out.set(N, at + 3); out.set(T, at + 6); out[at + 9] = v.getInt8(o + 14); out[at + 10] = v.getInt8(o + 15); out[at + 11] = v.getUint16(o + 16, true); out[at + 12] = v.getUint16(o + 18, true); out[at + 13] = wh[i * 4 + 2]; out[at + 14] = wh[i * 4 + 3]; out[at + 15] = v.getUint16(o + 6, true) & 63; };
  const mesh = (node: any, kind: string, lod: number, list: number[]): Mesh => { const of = new Map<number, number>(), order: number[] = [], idx = list.map(i => { let k = of.get(i); if (k === undefined) { of.set(i, k = order.length); order.push(i); } return k; }), out = new Float64Array(order.length * V); order.forEach((i, k) => corner(i, node, out, k * V)); return { kind, lod, v: out, n: order.length, ib: idx }; };
  const parts: Part[] = []; for (let i = 0; i < pc.length / 12; i++) { const q = pc.subarray(i * 12, i * 12 + 12), k = Math.round(q[3]) * 5; track.project(q[0], q[1], NaN, f); parts.push({ type: q[4], name: m.pieceTypes[q[4]], face: '', t: f.s, d: f.d, x: q[0], y: q[1], z: q[2], h: old.heading(clamp(f.s, 0, LENGTH)), up: f.s >= 0 && f.s <= LENGTH ? q[2] - old.top(f.s, f.d) : 0, r: S[k + 2], high: S[k + 3] - q[2], half: q[5], top: [...q.subarray(6, 9)], side: [...q.subarray(9, 12)], meshes: [], wires: [] }); }
  // what stands firm falls apart into culverts and piles of timber by its places along the road
  const firm: { node: any; kind: string; lod: number; tri: number[]; s: number; d: number }[] = [];
  for (const node of m.nodes) for (const q of node.draws) { const own = +node.name.slice(1) >= 0 && +node.name.slice(1) < 1600;
    const by = new Map<number, number[]>(); for (let i = q.first; i < q.first + q.count; i += 3) { const id = v.getUint16(ib[i] * 20 + 6, true) >> 6; if (!id) { if (own) firm.push({ node, kind: q.kind, lod: q.lod, tri: [ib[i], ib[i + 1], ib[i + 2]], s: wh[ib[i] * 4] / 20, d: wh[ib[i] * 4 + 1] / 200 }); continue; } let l = by.get(id); if (!l) by.set(id, l = []); l.push(ib[i], ib[i + 1], ib[i + 2]); }
    for (const [id, list] of by) { const M = mesh(node, q.kind, q.lod, list), P = parts[id - 1]; if (q.kind === 'tape' || q.kind === 'wire') { P.wires.push(M); continue; } P.meshes.push(M); if (!P.face && (P.name === 'sign' || P.name === 'board')) for (let k = 0; k < M.n; k++) { const u = M.v[k * V + 11] / 65535 * m.atlas, w = M.v[k * V + 12] / 65535 * m.atlas; for (const [name, r] of Object.entries(m.islands) as any) if (/^(sign_(bend|pass|moose)$|board_(left|right)$|race_)/.test(name) && u > r[0] - 1 && u < r[0] + r[2] + 1 && w > r[1] - 1 && w < r[1] + r[3] + 1) P.face = name; } }
  }
  const loose: Part[] = [], groups: { s: number; list: typeof firm }[] = [];
  for (const q of firm.sort((a, b) => a.s - b.s)) { const g = groups.at(-1); if (g && q.s - g.s < 6) { g.list.push(q); g.s = q.s; } else groups.push({ s: q.s, list: [q] }); }
  for (const g of groups) { let s = 0, d = 0; for (const q of g.list) { s += q.s; d += q.d; } s /= g.list.length; d /= g.list.length; const i = Math.round(clamp(s, 0, LENGTH) * 4), h = old.heading(s), P: Part = { type: -1, name: 'firm', face: '', t: s, d, x: old.T.x[i] + cos(h) * d, y: old.T.y[i] - sin(h) * d, z: old.top(s, d), h, up: 0, r: 0, high: 0, half: 0, top: [0, 0, 1], side: [1, 0, 0], meshes: [], wires: [] };
    const by = new Map<string, typeof firm>(); for (const q of g.list) { const k = q.node.name + q.kind + q.lod; (by.get(k) ?? by.set(k, []).get(k)!).push(q); } for (const l of by.values()) P.meshes.push(mesh(l[0].node, l[0].kind, l[0].lod, l.flatMap(q => q.tri))); loose.push(P); }
  return { meta: m, parts, loose };
}

/** Moves a corner with its foot: o = the corner, P = old foot, q = new place. */
function move(o: Float64Array, i: number, P: Part, q: Spot, old: Source, road: Road, out: number[]) {
  const s0 = sin(P.h), c0 = cos(P.h), s1 = sin(q.h), c1 = cos(q.h), dir = (x: number, y: number): [number, number] => { const a = (x * s0 + y * c0) * q.way, r = (x * c0 - y * s0) * q.side; return [a * s1 + r * c1, a * c1 - r * s1]; };
  const [x, y] = dir(o[i] - P.x, o[i + 1] - P.y), n = dir(o[i + 3], o[i + 4]), t = dir(o[i + 6], o[i + 7]); out[0] = q.x + x; out[1] = q.y + y; out[2] = q.z + o[i + 2] - P.z; out[3] = n[0]; out[4] = n[1]; out[5] = o[i + 5]; out[6] = t[0]; out[7] = t[1]; out[8] = o[i + 8];
  // long things follow the slope of the road
  if (P.type < 0) { const a = (o[i] - P.x) * s0 + (o[i + 1] - P.y) * c0; out[2] += a * (q.way * road.grade(clamp(q.s, 0, LENGTH)) * (q.s < 0 || q.s > LENGTH ? -1 : 1) - old.grade(P.t)); }
}

export interface Placed { solids: Hard[]; bytes: number }
/** first = number of hard things in front of these in the list of the track */
export async function writeProps(file: string, road: Road, old: Source, first: number, note: (s: string) => void): Promise<Placed> {
  const { meta, parts, loose } = await read(old), def = road.def, items: Item[] = [], solids: Hard[] = [], F = road.finish, xy = { x: 0, y: 0 }, tight = def.boards ?? 0;
  /** A place beside the road, behind both ends too. */
  const spot = (s: number, d: number, up = 0, side = 1, way = 1): Spot => {
    const c = s < 0 ? -s : s > LENGTH ? 2 * LENGTH - s : s; road.place(c, d, xy); let { x, y } = xy, h = road.headingAt(c); const z = road.top(c, d) + up; if (s < 0) { y = -y; h = -h; } else if (s > LENGTH) { const e = 2 * ((x - F.x) * F.tx + (y - F.y) * F.ty); x -= e * F.tx; y -= e * F.ty; h = 2 * road.headingAt(LENGTH) - h; } return { s, d, x, y, z, h, side, way };
  };
  const free = (s: number, d: number, gap: number) => Math.abs(d) < road.reach(clamp(s, 0, LENGTH), d) - gap, put = (part: Part, at: Spot, next = false) => { items.push({ part, at, next }); };
  const of = (name: string) => parts.filter(p => p.name === name && p.t > 5 && p.t < LENGTH - 5), faces = (f: string) => parts.filter(p => p.face === f);

  // ---- bends: [from, to, curvature]
  const bends: { a: number; b: number; k: number }[] = []; { let at = 0; for (const [l, r] of def.bends) { if (r) bends.push({ a: at, b: at + l, k: 1 / r }); at += l; } } const taken: [number, number][] = [], busy = (s: number, side: number, gap: number) => taken.some(q => q[1] === side && Math.abs(q[0] - s) < gap);
  const stand = (p: Part | undefined, s: number, d: number, side = 1) => { if (!p) throw new Error('a sign is missing in props.pack'); put(p, spot(s, d, p.up, side)); taken.push([s, Math.sign(d)]); };
  // ---- the race: at fixed places
  for (const p of parts) if (p.face.startsWith('race_')) stand(p, p.t, p.d); { const l = parts.filter(p => p.name === 'tape' && p.t > 1470); l.forEach((p, i) => { const n = l[i + 1]; put(p, spot(p.t, p.d, p.up), !!n && Math.sign(n.d) === Math.sign(p.d) && n.t > p.t); }); }
  const race = (s: number) => s < 30 || Math.abs(s - 1402) < 12 || s > 1470;
  // ---- arrows on the outside where a tight bend begins; a warning before the tightest ones, a moose where it is straight
  const sharp = bends.filter(b => Math.abs(b.k) > 1 / tight - 1e-9 && b.a > 60); for (const b of sharp) { const f = b.k > 0 ? 'board_right' : 'board_left', l = faces(f), d = b.k > 0 ? -3.55 : 3.55; for (let s = b.a + 6, n = 0; s < b.b - 4 && n < 3; s += Math.max(16, .55 / Math.abs(b.k)), n++) if (!race(s) && free(s, d, 1)) stand(l[n % l.length], s, d); }
  const before = sharp.slice().sort((a, b) => Math.abs(b.k) - Math.abs(a.k)).slice(0, 4); for (const b of before) { const s = b.a - 62; if (s > 40 && !race(s) && !busy(s, 1, 12)) stand(faces('sign_bend')[0], s, 3.7, b.k > 0 ? -1 : 1); /* its arrows point to the left */ }
  { const rest: number[] = []; for (let s = 90; s < 1380; s += 10) if (Math.abs(road.line(road.k, s)) < .002 && Math.abs(road.line(road.k, s + 40)) < .012 && !busy(s, 1, 30)) rest.push(s); const pick = (f: string, salt: number) => { const l = rest.filter(s => !busy(s, 1, 60) && free(s, 3.75, 1)); if (l.length) stand(faces(f)[0], l[Math.floor(chance(def.seed, salt) * l.length)], 3.73); }; pick('sign_moose', 1); pick('sign_moose', 2); pick('sign_pass', 3); }
  // ---- tape on the outside of the tightest bends
  { const from = parts.filter(p => p.name === 'tape' && p.t < 1470), wide = from.map((p, i) => ({ p, i })).filter(q => from[q.i + 1] && Math.abs(from[q.i + 1].t - q.p.t) < 8); let q = 0;
    for (const b of before) { const side = b.k > 0 ? -1 : 1, n = Math.min(14, Math.floor((b.b - b.a) * (1 + 6 * Math.abs(b.k)) / 5.2) + 2), run: number[] = []; for (let i = 0; i < n; i++) { const s = b.a + (i + .5) / n * (b.b - b.a) + 4; if (race(s) || !free(s, side * 7, 1.5)) break; run.push(s); } if (run.length < 4) continue; run.forEach((s, i) => { const { p } = wide[q++ % wide.length], end = i === run.length - 1; put(p, spot(s, side * (5.9 + .7 * chance(def.seed, i, Math.round(b.a))), p.up, side * Math.sign(p.d)), !end); }); } }
  // ---- what comes with its block
  const fences: number[][] = []; { const list = parts.map((p, i) => i).filter(i => parts[i].name === 'fence'); for (const i of list) { const g = fences.at(-1), p = parts[i]; if (g && parts[g.at(-1)!].wires.length && Math.abs(parts[g.at(-1)!].t - p.t) < 5) g.push(i); else fences.push([i]); } }
  const covered: [number, number, number][] = [];
  for (const b of road.blocks) {
    const at = (t: number) => b.s0 + b.way * (t - b.t0), inside = (s: number, m: number) => s > b.s0 + m && s < b.s1 - m && s > 6 && s < LENGTH - 6 && !(m > 3 && race(s));
    for (const run of fences) { let part: Item[] = []; const flush = () => { if (part.length >= 5) { part.at(-1)!.next = false; items.push(...part); for (const q of part) covered.push([q.at.s, Math.sign(q.at.d), 2]); } part = []; }; for (const i of run) { const p = parts[i], s = at(p.t), d = p.d * b.side; if (inside(s, 1) && free(s, d, 1.2)) part.push({ part: p, at: spot(s, d, p.up, b.side, b.way), next: true }); else flush(); } flush(); }
    for (const p of loose) { const s = at(p.t), d = p.d * b.side; if (!inside(s, 5) || !free(s, d, 4)) continue; const q = spot(s, d, 0, b.side, b.way), copies = [q]; if (s < BEHIND) copies.push({ ...spot(-s, d, 0, b.side, -b.way) }); if (s > LENGTH - BEHIND) copies.push({ ...spot(2 * LENGTH - s, d, 0, b.side, -b.way) }); for (const c of copies) { items.push({ part: p, at: c, next: false }); hard(p, c); } taken.push([s, Math.sign(d)]); }
  }
  /** What of a culvert or a pile of timber stops a car. */
  function hard(p: Part, q: Spot) { const T = old.T.solids, types = old.meta.solidTypes, s0 = sin(p.h), c0 = cos(p.h), s1 = sin(q.h), c1 = cos(q.h); for (let i = 0; i < 10104 * 5; i += 5) { const k = types[T[i + 4]]; if (k !== 'stack' && k !== 'culvert') continue; const x = T[i] - p.x, y = T[i + 1] - p.y; if (x * x + y * y > 64) continue; const a = (x * s0 + y * c0) * q.way, r = (x * c0 - y * s0) * q.side; solids.push({ x: q.x + a * s1 + r * c1, y: q.y + a * c1 - r * s1, r: T[i + 2], top: q.z + T[i + 3] - p.z, type: T[i + 4], s: q.s }); } }
  // ---- posts every 50 m, poles about every 25 m, each side with its own rhythm, gaps as in Trollvei
  const line = (name: string, step: number, wobble: number, gaps: number, salt: number) => { for (const side of [-1, 1]) { const from = of(name).filter(p => Math.sign(p.d) === side); for (let i = 0; ; i++) { const s = (side > 0 ? 9 : 23) * (name === 'pole' ? 1 : 0) + (name === 'pole' ? 0 : 25) + i * step + (chance(def.seed, i, salt, side) - .5) * wobble; if (s > LENGTH - 6) break; const p = from[Math.floor(chance(def.seed, i, salt + 1, side + 1) * from.length)]; if (chance(def.seed, i, salt + 2, side) < gaps || busy(s, side, 1.6) || !free(s, p.d, .8)) continue; put(p, spot(s, p.d, p.up)); if (s < BEHIND) put(p, spot(-s, p.d, p.up)); if (s > LENGTH - BEHIND) put(p, spot(2 * LENGTH - s, p.d, p.up)); } } };
  line('post', 50, 0, .12, 31); line('pole', 25.6, 8, .08, 41);

  // ---- into the file: stretches of 50 m, in each of them the draws by kind and detail
  const pieces: number[] = [], id = new Map<Item, number>(); for (const q of items) if (q.part.type >= 0) { const { part: p, at: a } = q; id.set(q, pieces.length / 12 + 1); const s0 = sin(p.h), c0 = cos(p.h), s1 = sin(a.h), c1 = cos(a.h), dir = (v: number[]) => { const l = (v[0] * s0 + v[1] * c0) * a.way, r = (v[0] * c0 - v[1] * s0) * a.side; return [l * s1 + r * c1, l * c1 - r * s1, v[2]]; }; pieces.push(a.x, a.y, a.z, first + solids.length, p.type, p.half, ...dir(p.top), ...dir(p.side)); solids.push({ x: a.x, y: a.y, r: p.r, top: a.z + p.high, type: p.type, s: a.s }); }
  const rows = new Map<number, Item[]>(); for (const q of items) { const k = Math.floor(q.at.s / 50) * 50; (rows.get(k) ?? rows.set(k, []).get(k)!).push(q); } const count = [...rows.values()].flat().reduce((a, q) => a + q.part.meshes.concat(q.part.wires).reduce((b, m) => b + m.n * 2, 0), 0);
  const vb = new Uint8Array(count * 20), v = new DataView(vb.buffer), wh = new Int16Array(count * 4), ib: number[] = [], nodes: any[] = [], out = new Array(9).fill(0), two = new Array(9).fill(0); let n = 0; const after = new Map(items.map((q, i) => [q, items[i + 1]]));
  for (const key of [...rows.keys()].sort((a, b) => a - b)) {
    const list = rows.get(key)!, start = n, P: number[] = [], draws: any[] = [];
    for (const kind of KINDS) for (const lod of [0, 1]) {
      const begin = ib.length; for (const q of list) for (const M0 of kind === 'tape' || kind === 'wire' ? q.next ? q.part.wires : [] : q.part.meshes) {
        if (M0.kind !== kind || M0.lod !== lod) continue; const wire = kind === 'tape' || kind === 'wire', M = q.part.face.startsWith('board_') ? nameless(M0, meta.islands[q.part.face], meta.atlas) : M0, turn = q.at.side * q.at.way < 0, base = n, no = id.get(q) ?? 0, B = after.get(q);
        for (let i = 0; i < M.n; i++, n++) {
          const o = i * V, w = wire ? M.v[o + 15] / 63 : 0; move(M.v, o, q.part, q.at, old, road, out); if (w && B) { const N = parts[parts.indexOf(q.part) + 1]; move(M.v, o, N, B.at, old, road, two); for (let k = 0; k < 9; k++) out[k] += (two[k] - out[k]) * w; }
          P.push(out[0], out[1], out[2]); const N = octEncode(out[3], out[4], out[5]), T = octEncode(out[6], out[7], out[8]), c = n * 20; v.setUint16(c + 6, no << 6 | M.v[o + 15], true); v.setInt16(c + 8, s16(N[0]), true); v.setInt16(c + 10, s16(N[1]), true); v.setInt8(c + 12, s8(T[0])); v.setInt8(c + 13, s8(T[1])); v.setInt8(c + 14, turn ? -M.v[o + 9] : M.v[o + 9]); v.setInt8(c + 15, M.v[o + 10]); v.setUint16(c + 16, M.v[o + 11], true); v.setUint16(c + 18, M.v[o + 12], true);
          const s = q.at.s < 0 ? -q.at.s : q.at.s > LENGTH ? 2 * LENGTH - q.at.s : q.at.s; wh[n * 4] = Math.round(s * 20); wh[n * 4 + 1] = Math.round(clamp(q.at.d, -160, 160) * 200); wh[n * 4 + 2] = M.v[o + 13]; wh[n * 4 + 3] = M.v[o + 14];
        }
        for (let i = 0; i < M.ib.length; i += 3) ib.push(base + M.ib[i], base + M.ib[i + (turn ? 2 : 1)], base + M.ib[i + (turn ? 1 : 2)]);
      }
      if (ib.length > begin) draws.push({ kind, lod, first: begin, count: ib.length - begin });
    }
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); } const size = hi.map((h, k) => Math.max(h - lo[k], .01)); for (let i = 0; i < P.length; i++) v.setUint16((start + (i / 3 | 0)) * 20 + 2 * (i % 3), Math.round((P[i] - lo[i % 3]) / size[i % 3] * 65535), true);
    const r5 = (x: number) => Math.round(x * 1e5) / 1e5; nodes.push({ name: 's' + (key < 0 ? '-' : '') + String(Math.abs(key)).padStart(key < 0 ? 3 : 4, '0'), parent: null, lo: lo.map(r5), size: size.map(r5), draws });
  }
  if (pieces.length / 12 > 1022) throw new Error('too many things beside the road'); const tri = [0, 1].map(l => nodes.reduce((a, q) => a + q.draws.reduce((b: number, d: any) => b + (d.lod === l ? d.count / 3 : 0), 0), 0)), names = items.reduce((a, q) => { const k = q.part.face || q.part.name; a[k] = (a[k] ?? 0) + 1; return a; }, {} as any); note(`beside the road: ${Object.entries(names).map(([k, c]) => `${c} ${k}`).join(', ')}`);
  return { solids, bytes: writePack(file, { ...meta, nodes, triangles: tri }, { vb: { data: vb.subarray(0, n * 20), shape: [n, 20], hint: 'vertex' }, wh: { data: wh.subarray(0, n * 4), shape: [n, 4], hint: 'vertex' }, ib: { data: Uint32Array.from(ib), shape: [ib.length], hint: 'index' }, pieces: { data: Float32Array.from(pieces), shape: [pieces.length / 12, 12] } }) };
}

/** The arrow boards of Trollvei bear its name. Everything of the front below the arrow gets the picture of the bare strip above it. */
function nameless(M: Mesh, r: number[], atlas: number): Mesh {
  const k = atlas / 65535, line = r[1] + 348, rows: number[] = [...M.v], ib: number[] = [], add = (a: ArrayLike<number>) => { rows.push(...Array.from(a)); return rows.length / V - 1; }, row = (i: number) => rows.slice(i * V, i * V + V), u = (i: number) => rows[i * V + 11] * k, w = (i: number) => rows[i * V + 12] * k;
  const face = (i: number) => u(i) > r[0] - 1 && u(i) < r[0] + r[2] + 1 && w(i) > r[1] - 1 && w(i) < r[1] + r[3] + 1, bare = (i: number) => { const q = row(i); q[12] = (r[1] + 66 - (q[12] * k - line) * 66 / (r[3] - 348)) / k; return add(q); };
  for (let t = 0; t < M.ib.length; t += 3) {
    const c = [M.ib[t], M.ib[t + 1], M.ib[t + 2]]; if (!c.every(face) || c.every(i => w(i) <= line)) { ib.push(...c); continue; }
    for (const below of [false, true]) { const poly: number[] = []; for (let i = 0; i < 3; i++) { const a = c[i], b = c[(i + 1) % 3], A = w(a) > line, B = w(b) > line; if (A === below) poly.push(a); if (A !== B) { const f = (line - w(a)) / (w(b) - w(a)), p = row(a), q = row(b); poly.push(add(p.map((x, j) => x + (q[j] - x) * f))); } } const list = below ? poly.map(bare) : poly; for (let i = 2; i < list.length; i++) ib.push(list[0], list[i - 1], list[i]); }
  }
  return { ...M, v: Float64Array.from(rows), n: rows.length / V, ib };
}
