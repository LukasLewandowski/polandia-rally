/** scatter.pack: plants, trees, stones and leaves of Trollvei in new places on the new ground, thinned or doubled so that a wood is as dense beside a bend as beside a straight; their mirror images behind both ends; and what of them is hard enough to stop a car. */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import { cos, sin } from '../../src/physics/num.ts'; import { Track } from '../../src/world/track.ts'; import { STAGES } from '../../src/content/stages.ts';
import { writePack } from './pack.ts'; import { LENGTH } from './types.ts'; import { ASSETS, clamp, open, smooth, type Source } from './source.ts'; import { JOINT, type Road } from './road.ts';

/** does (x, y) lie behind an end of Trollvei? */
const endAt = (x: number, y: number) => STAGES[0].planes.some(q => (x - q.x) * q.tx + (y - q.y) * q.ty > 0);
const REACH = 300, TAU = 2 * Math.PI;
/** 0 … 1 from up to four whole numbers, always the same */
export function chance(a: number, b: number, c = 0, d = 0): number { let x = Math.imul(a ^ 0x9E3779B1, 0x85EBCA6B) ^ Math.imul(b + 0x7F4A7C15, 0xC2B2AE35) ^ Math.imul(c + 0x165667B1, 0x27D4EB2F) ^ Math.imul(d + 0x2545F491, 0x9E3779B1); x = Math.imul(x ^ (x >>> 15), 0x85EBCA6B); x = Math.imul(x ^ (x >>> 13), 0xC2B2AE35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; }
const BIG = ['spruce_edge', 'spruce_deep', 'pine', 'birch'], HIGH = [...BIG, 'young_spruce', 'small_birch', 'rowan', 'shrub', 'sapling'], WOODY = [...HIGH, 'boulder'];
/** Hard things and the plants that they belong to, and how far the middle of the one may lie from the foot of the other. */
const OWNER: Record<string, [classes: string[], far: number]> = { tree: [BIG, 1.5], stump: [['stump', ...BIG], .8], boulder: [['boulder', 'stone'], .9], bush: [['young_spruce', 'small_birch', 'rowan', 'shrub', 'sapling'], .8], log: [['log', 'root_plate'], 5] };
/** A solid thing of the new stage. */
export interface Hard { x: number; y: number; r: number; top: number; type: number; s: number }

export interface Planted { solids: Hard[]; trees: Float32Array; count: number; bytes: number }
export async function writePlants(file: string, road: Road, old: Source, shapes: string[], note: (s: string) => void): Promise<Planted> {
  const p = open(ASSETS + 'stage/scatter.pack'), m = p.meta, inst = await p.bytes('inst'), F = new Float32Array(inst.buffer), W = new Uint32Array(inst.buffer), n = F.length / 4, track = await Track.from(old.track), def = road.def, names: string[] = m.variants;
  // ---- the originals: exact place on the old stage, height over its ground
  const S = new Float64Array(n), D = new Float64Array(n), UP = new Float32Array(n), cls = new Uint8Array(n), f = { s: 0, d: 0 }; m.classes.forEach((c, k) => { for (let i = c.first; i < c.first + c.count; i++) { cls[i] = k; const x = F[i * 4], y = F[i * 4 + 1]; if (endAt(x, y)) { S[i] = -1; continue; } track.project(x, y, NaN, f); S[i] = f.s; D[i] = f.d; UP[i] = F[i * 4 + 2] - old.top(f.s, f.d); } });
  // ---- hard things: each belongs to a plant and goes where that goes
  const kids = new Map<number, number[]>(), T = old.T.solids, types: string[] = old.meta.solidTypes, cell = new Map<number, number[]>(), key = (x: number, y: number) => Math.floor(x / 2) * 4096 + Math.floor(y / 2), wanted = new Set(Object.values(OWNER).flatMap(q => q[0])); let lost = 0;
  for (let i = 0; i < n; i++) if (S[i] >= 0 && wanted.has(m.classes[cls[i]].name)) { const k = key(F[i * 4], F[i * 4 + 1]); (cell.get(k) ?? cell.set(k, []).get(k)!).push(i); }
  for (let i = 0; i < 10104; i++) { const o = i * 5, own = OWNER[types[T[o + 4]]]; if (!own) continue; const [classes, far] = own; let best = -1, near = far; const r = Math.ceil(far / 2); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const q of cell.get(key(T[o] + a * 2, T[o + 1] + b * 2)) ?? []) { if (!classes.includes(m.classes[cls[q]].name)) continue; const e = Math.sqrt((F[q * 4] - T[o]) ** 2 + (F[q * 4 + 1] - T[o + 1]) ** 2); if (e < near) { near = e; best = q; } } if (best < 0) { lost++; continue; } (kids.get(best) ?? kids.set(best, []).get(best)!).push(i); }
  if (lost) note(`${lost} hard things have no plant and stay out`);

  // ---- new places
  const out: number[][][] = m.classes.map(() => []), solids: Hard[] = [], q = { x: 0, y: 0 }, F2 = road.finish, trees: number[] = [], shape = names.map(k => shapes.indexOf(k));
  /** clear = metres that it keeps from a mirror */
  const beyond = (x: number, y: number) => Math.max(-y, (x - F2.x) * F2.tx + (y - F2.y) * F2.ty);
  const GAP = (c: string) => BIG.includes(c) ? .7 : WOODY.includes(c) || c === 'stump' || c === 'log' ? .35 : .03;
  m.classes.forEach((c, ci) => {
    const name: string = c.name, much = def.plants[name] ?? 1, size = def.size?.[name] ?? 1, high = HIGH.includes(name), gap = GAP(name), litter = name.startsWith('litter'), wide = BIG.includes(name) ? 3.2 : high ? 1.6 : .5, list = out[ci];
    road.blocks.forEach((b, bi) => {
      const e = b.t0 + b.way * (b.s1 - b.s0), lo = Math.min(b.t0, e) - JOINT, hi = Math.max(b.t0, e) + JOINT;
      for (let i = c.first; i < c.first + c.count; i++) {
        const t = S[i]; if (t < 0 || t < lo || t > hi) continue; let s = b.s0 + b.way * (t - b.t0), d = D[i] * b.side; if (s < 0 || s > LENGTH) continue;
        let w = 1; if (b.s0 > 0 && s < b.s0 + JOINT) w = smooth(-JOINT, JOINT, s - b.s0); if (b.s1 < LENGTH && s > b.s1 - JOINT) w = Math.min(w, 1 - smooth(-JOINT, JOINT, s - b.s1));
        const share = typeof much === 'number' ? much : much(s, d), k1 = 1 - d * road.line(road.k, s), k0 = Math.max(1 - D[i] * old.line(old.T.k, t), .15); let want = w * share * (Math.abs(d) < 3 ? 1 : clamp(k1 / k0, 0, 4)), copy = 0;
        for (; want > 0; want--, copy++) {
          if (want < 1 && chance(i, bi, def.seed, copy) >= want) break; let S1 = s, D1 = d, turn = 0;
          if (copy) { S1 += (chance(i, bi, 21, copy) - .5) * 2 * wide * 1.6; D1 += (d < 0 ? -1 : 1) * chance(i, bi, 22, copy) * wide * 1.3; if (kids.has(i) && name === 'log') continue; turn = high ? chance(i, bi, 23, copy) * TAU : 0; if (S1 < 0 || S1 > LENGTH) continue; }
          if (Math.abs(D1) > road.reach(S1, D1) - (BIG.includes(name) ? 1 : .2) || Math.abs(D1) > 130) continue; road.place(S1, D1, q); if (beyond(q.x, q.y) > -gap) continue;
          const z = road.top(S1, D1) + (copy ? Math.min(UP[i], .05) : UP[i]), h1 = road.headingAt(S1), h0 = old.heading(t), rel = (W[i * 4 + 3] & 255) / 256 * TAU - (Math.PI / 2 - h0), a = (b.side > 0 ? (b.way > 0 ? rel : Math.PI - rel) : b.way > 0 ? -rel : rel + Math.PI) + Math.PI / 2 - h1 + turn, word = W[i * 4 + 3], sc = clamp(Math.round((word >>> 8 & 255) * size * (copy ? .85 + .3 * chance(i, bi, 24, copy) : 1)), 1, 255), tx = word >>> 16 & 15, ty = word >>> 20 & 15, code = pack(a, sc, b.side * b.way < 0 ? Math.min(15, 16 - tx) : tx, ty, word >>> 24);
          list.push([q.x, q.y, z, code, S1, D1, S1]); if (shape[word >>> 24] >= 0) trees.push(q.x, q.y, z, a, sc / 100, shape[word >>> 24]);
          for (const j of kids.get(i) ?? []) { const o = j * 5, dx = T[o] - F[i * 4], dy = T[o + 1] - F[i * 4 + 1], s0 = sin(h0), c0 = cos(h0), s1 = sin(h1), c1 = cos(h1), al = (dx * s0 + dy * c0) * b.way, ri = (dx * c0 - dy * s0) * b.side; solids.push({ x: q.x + al * s1 + ri * c1, y: q.y + al * c1 - ri * s1, r: T[o + 2] * size, top: z + (T[o + 3] - F[i * 4 + 2]) * size, type: T[o + 4], s: S1 }); }
        }
      }
    });
    // ---- open land: under the trees of Trollvei low plants end 30 m beside the road; where the view is free they have to go on
    const more = def.cover?.[name], pick: number[] = []; if (more) { for (let i = c.first; i < c.first + c.count; i++) if (S[i] >= 0 && Math.abs(D[i]) > 8) pick.push(i); const step = 10 / Math.sqrt(more[0]); for (let i = 0; i < LENGTH / step; i++) for (let j = -Math.ceil(130 / step); j <= 130 / step; j++) {
      const s = (i + chance(i, j, def.seed, ci + 60)) * step, d = (j + chance(i, j, def.seed, ci + 90)) * step, a = Math.abs(d); if (a > 130 || s > LENGTH || chance(i, j, def.seed, ci + 120) >= smooth(20, 34, a) * (1 - .45 * smooth(60, 130, a)) * (1.25 - .75 * Math.sin(s / 13 + Math.sin(d / 9) * 1.4) * Math.sin(d / 11)) || a > road.reach(s, d) - .5) continue; road.place(s, d, q); if (beyond(q.x, q.y) > -gap) continue;
      const word = W[pick[Math.floor(chance(i, j, def.seed, ci + 150) * pick.length)] * 4 + 3], z = road.top(s, d) - .04; list.push([q.x, q.y, z, pack(chance(i, j, 8, ci) * TAU, Math.round((word >>> 8 & 255) * more[1] * (.8 + .5 * chance(i, j, 9, ci))), word >>> 16 & 15, word >>> 20 & 15, word >>> 24), s, d, s]); if (name === 'boulder') solids.push({ x: q.x, y: q.y, r: .35 * more[1], top: z + .5 * more[1], type: old.meta.solidTypes.indexOf('boulder'), s });
    } }
    // ---- images behind the ends
    const far = [1, 2].map(end => high || name === 'boulder' ? REACH : litter ? 40 : name === 'moss' || name === 'stone' || name === 'leaf' || name === 'stick' ? 60 : 110); for (let i = 0, e = list.length; i < e; i++) { const g = list[i]; for (const end of [1, 2]) { const c = end === 1 ? g[4] : LENGTH - g[4]; if (c > far[end - 1]) continue; const im = image(g, end); if (im) list.push(im); } }
    const thick = THICK[name]; if (thick) for (const end of [1, 2]) for (let c = 226; c < 298; c += thick.step) for (let d = -thick.wide; d <= thick.wide; d += thick.step) { const k = Math.round(c * 8), j = Math.round(d * 8) + 4096, C = c + (chance(k, j, end, ci) - .5) * .84 * thick.step, E = d + (chance(k, j, end, ci + 40) - .5) * .84 * thick.step, s = end === 1 ? C : LENGTH - C; if (Math.abs(E) < 5.5 || Math.abs(E) > road.reach(s, E) || chance(k, j, end, 8) >= (typeof much === 'number' ? much : much(s, E))) continue; road.place(s, E, q); const im = image([q.x, q.y, road.top(s, E) - .05, pack(chance(k, j, end, 5) * TAU, Math.round(80 + 45 * chance(k, j, end, 6)), 8, 8, names.indexOf(thick.of[Math.floor(chance(k, j, end, 7) * thick.of.length)])), s, E, s], end); if (im) list.push(im); }
  });
  /** The image of a thing: a reflection of its place and turn. */
  function image(g: number[], end: number): number[] | null { let [x, y, z, code, s, d] = g; const tx = end === 1 ? 0 : F2.tx, ty = end === 1 ? -1 : F2.ty, e = 2 * (end === 1 ? -y : (x - F2.x) * tx + (y - F2.y) * ty); if (e > 0) return null; x -= e * tx; y -= e * ty; const axis = 2 * (Math.PI / 2 - road.headingAt(end === 1 ? 0 : LENGTH)), a = axis + Math.PI - (code & 255) / 256 * TAU; return [x, y, z, pack(a, code >>> 8 & 255, Math.min(15, 16 - (code >>> 16 & 15)), code >>> 20 & 15, code >>> 24), s, d, end === 1 ? -s : 2 * LENGTH - s]; }

  // ---- into the file: class by class, along the road
  const total = out.reduce((a, l) => a + l.length, 0), buf = new ArrayBuffer(total * 16), P = new Float32Array(buf), U = new Uint32Array(buf), sd = new Int16Array(total * 2); let at = 0; const cells = Math.ceil((LENGTH + 2 * REACH) / 10);
  const classes = m.classes.map((c, k) => { const l = out[k]; l.sort((a, b) => a[6] - b[6] || a[0] - b[0]); const first = at, cell = new Array(cells + 1).fill(first + l.length); let e = 0; l.forEach((g, i) => { while (e <= cells && g[6] >= -REACH + e * 10) cell[e++] = first + i; P[at * 4] = g[0]; P[at * 4 + 1] = g[1]; P[at * 4 + 2] = Math.round(g[2] * 1000) / 1000; U[at * 4 + 3] = g[3]; sd[at * 2] = Math.round(g[4] * 20); sd[at * 2 + 1] = Math.round(clamp(g[5], -163, 163) * 200); at++; }); cell[0] = first; return { ...c, first, count: l.length, cell }; });
  note(`${total} plants and stones (Trollvei ${n}), ${solids.length} hard things, ${trees.length / 6} trees and high bushes`);
  const bytes = writePack(file, { ...m, classes }, { inst: { data: new Uint8Array(buf), shape: [total, 16], hint: 'vertex' }, sd: { data: sd, shape: [total, 2], hint: 'vertex' } }); return { solids, trees: Float32Array.from(trees), count: total, bytes };
}
/** A dense wood that closes the view behind the images: step and half width in metres. */
const THICK: Record<string, { step: number; wide: number; of: string[] }> = { spruce_edge: { step: 3.4, wide: 62, of: ['spruce_edge_a', 'spruce_edge_b', 'spruce_edge_b', 'spruce_edge_c'] }, young_spruce: { step: 2.8, wide: 45, of: ['young_spruce_c'] } };
const pack = (turn: number, scale: number, tx: number, ty: number, variant: number) => ((Math.round(turn / TAU * 256) & 255) | clamp(scale, 1, 255) << 8 | tx << 16 | ty << 20 | variant << 24) >>> 0;
/** Hard things behind both ends: images of the plants and stones near them. */
export function beyondEnds(road: Road, solids: Hard[], reach = 130): Hard[] {
  const F = road.finish, out: Hard[] = []; for (const q of solids) { if (q.s < reach && q.y > 0) out.push({ ...q, y: -q.y, s: -q.s }); const e = 2 * ((q.x - F.x) * F.tx + (q.y - F.y) * F.ty); if (q.s > LENGTH - reach && e < 0) out.push({ ...q, x: q.x - e * F.tx, y: q.y - e * F.ty, s: 2 * LENGTH - q.s }); } return out;
}
