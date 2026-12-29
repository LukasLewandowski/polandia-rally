/** The big wing of a car without a spoiler on its roof (BodyShape.wing in src/content/cars.ts): two blades, plates at their ends, two struts that stand on the edge of the tailgate. It is worked out here, no file knows it. Its paint and its light are those of places on the bodywork: each face takes them from one place that looks the same way, because the light maps know the way of the sheet they were made for. */
import { MODEL } from '../content/cars';
import { WING, type Room } from '../content/shape';

interface Mesh { name: string; parent: string | null; lo: number[]; size: number[]; pivot?: number[]; draws: any[] }
type P2 = [number, number]; type P3 = [number, number, number];
/** Where such places are looked for, boxes in the space of the VARG: the housings of the mirrors, painted like the stripes and free on all sides. */
const SHELLS = [[-.97, .50, .925, -.80, .60, 1.035], [.80, .50, .925, .97, .60, 1.035]];
/** For each way a face can look: the place in the picture of the outside, 0 … 1. Asked before the body is bent. */
export function places(vb: Uint8Array, room: Room): (n: P3) => P2 {
  const H = new Uint16Array(vb.buffer, vb.byteOffset, vb.byteLength >> 1), N = new Int16Array(vb.buffer, vb.byteOffset, vb.byteLength >> 1), list: number[][] = [];
  for (const b of SHELLS) for (let o = 0; o < H.length; o += 10) { const p = [0, 1, 2].map(k => room.lo[k] + room.size[k] * H[o + k] / 65535); if (p.some((x, k) => x < b[k] || x > b[k + 3])) continue; let x = N[o + 4] / 32767, y = N[o + 5] / 32767; const z = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-z, 0); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; const l = 1 / Math.hypot(x, y, z); list.push([x * l, y * l, z * l, H[o + 8] / 65535, H[o + 9] / 65535, p[0] - (b[0] + b[3]) / 2, p[1] - .55, p[2] - .98]); }
  // of all that look this way the one farthest out: nothing stands in front of it
  return n => { let best = -9, at: P2 = [0, 0]; for (const q of list) { const w = Math.min(.985, q[0] * n[0] + q[1] * n[1] + q[2] * n[2]) * 4 + (q[5] * n[0] + q[6] * n[1] + q[7] * n[2]); if (w > best) { best = w; at = [q[3], q[4]]; } } return at; };
}
const oct = (n: P3): P2 => { const l = 1 / (Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2])), x = n[0] * l, y = n[1] * l; return n[2] >= 0 ? [x, y] : [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)]; };

/** Outline of a blade: depth 1, the front edge at 0, belly down, seen from the side (back, up). Counter-clockwise from the rear edge over the top. */
const BLADE: P2[] = [[1, .10], [.8, .035], [.6, .005], [.4, .005], [.2, .02], [.07, .025], [.015, .01], [0, -.015], [.02, -.045], [.08, -.075], [.2, -.10], [.4, -.105], [.6, -.07], [.8, .005], [1, .088]];

/** Writes the wing behind the vertices and triangles of the outside, as a node "wing". */
export function addWing(nodes: Mesh[], vb: Uint8Array, ib: Uint8Array, paint: ReturnType<typeof places> | null): [Uint8Array, Uint8Array] {
  const W = MODEL.body.shape?.wing; if (!W || !WING || !paint) return [vb, ib]; const at: P3[] = [], nn: P3[] = [], uv: P2[] = [], tri: number[] = [], first = vb.byteLength / 20;
  /** A flat or bent band between two outlines with the same number of points, `round`: normals run smoothly round it. */
  const solid = (a: P3[], b: P3[], round: boolean, side: P3) => {
    const n = a.length, raw = (i: number): P3 => { const p = a[i], q = a[(i + 1) % n], r = b[i], u = q.map((v, k) => v - p[k]), w = r.map((v, k) => v - p[k]), c: P3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...c) || 1; return c.map(v => v / l) as P3; }, hub = a[0].map((_, k) => a.reduce((t, p) => t + p[k], 0) / n), out = Math.sign(a.reduce((t, p, i) => { const q = a[(i + 1) % n], f = raw(i); return t + Math.hypot(q[1] - p[1], q[2] - p[2]) * ((p[1] + q[1]) / 2 - hub[1]) * f[1] + Math.hypot(q[1] - p[1], q[2] - p[2]) * ((p[2] + q[2]) / 2 - hub[2]) * f[2]; }, 0)) || 1, flat = (i: number): P3 => raw(i).map(v => v * out) as P3, mix = (p: P3, q: P3): P3 => { const c = p.map((v, k) => v + q[k]), l = Math.hypot(...c) || 1; return c.map(v => v / l) as P3; };
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, f = flat(i), soft = (x: P3) => x[0] * f[0] + x[1] * f[1] + x[2] * f[2] > .6 ? mix(x, f) : f, f0 = round ? soft(flat((i + n - 1) % n)) : f, f1 = round ? soft(flat(j)) : f, o = at.length; at.push(a[i], a[j], b[i], b[j]); nn.push(f0, f1, f0, f1); const c = paint(f); uv.push(c, c, c, c); tri.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
    for (const [ring, s] of [[a, 1], [b, -1]] as const) { const o = at.length, c = paint(side.map(v => v * s) as P3), m = ring[0].map((_, k) => ring.reduce((t, p) => t + p[k], 0) / n) as P3; at.push(m, ...ring); for (let i = 0; i <= n; i++) { nn.push(side.map(v => v * s) as P3); uv.push(c); } for (let i = 0; i < n; i++) { const p = o + 1 + i, q = o + 1 + (i + 1) % n; tri.push(...(s > 0 ? [o, q, p] : [o, p, q])); } }
  };
  const blade = (y: number, z: number, deep: number, tilt: number, half: number) => { const c = Math.cos(tilt), s = Math.sin(tilt), at = (x: number): P3[] => BLADE.map(([b, u]) => [x, y - (b * c - u * s) * deep, z + (b * s + u * c) * deep]); solid(at(half), at(-half), true, [1, 0, 0]); };
  blade(W.y, W.z, W.deep, .13, W.half); blade(W.y - W.deep * .93, W.z + W.deep * .30, W.deep * .36, .52, W.half);
  // plates: a rectangle whose lower front corner is cut
  const y0 = W.y + .05, y1 = W.y - W.deep * 1.28, z0 = W.z - W.plate * .38, z1 = W.z + W.plate * .60, plate: P2[] = [[y1, z0 + .02], [y1 + .02, z0], [y0 - .14, z0], [y0, z0 + .10], [y0, z1 - .10], [y0 - .05, z1 - .045], [y1 + .02, z1], [y1, z1 - .02]];
  for (const s of [-1, 1]) { const at = (x: number): P3[] => plate.map(([y, z]) => [x, y, z]); solid(at(s * W.half + .008), at(s * W.half - .008), false, [1, 0, 0]); }
  // struts: from the edge of the tailgate up to the belly of the blade
  const foot = MODEL.physics.tail, strut: P2[] = [[foot + .015, .925], [foot + .10, .925], [W.y - W.deep * .16, W.z - .02], [W.y - W.deep * .62, W.z + .015]].reverse() as P2[]; for (const s of [-1, 1]) { const at = (x: number): P3[] => strut.map(([y, z]) => [x, y, z]); solid(at(s * .33 + .007), at(s * .33 - .007), false, [1, 0, 0]); }
  // outside is where the outline runs counter-clockwise: turn what looks inwards
  for (let i = 0; i < tri.length; i += 3) { const [a, b, c] = [at[tri[i]], at[tri[i + 1]], at[tri[i + 2]]], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), n = nn[tri[i]]; if ((u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2] < 0) { const t = tri[i + 1]; tri[i + 1] = tri[i + 2]; tri[i + 2] = t; } }
  const lo = [0, 1, 2].map(k => Math.min(...at.map(p => p[k]))), size = lo.map((v, k) => Math.max(...at.map(p => p[k])) - v), out = new Uint8Array(vb.byteLength + at.length * 20); out.set(vb); const D = new DataView(out.buffer);
  at.forEach((p, i) => { const o = (first + i) * 20, n = nn[i], t: P3 = Math.abs(n[0]) > .9 ? [0, 1, 0] : [1, 0, 0], q = oct(n), r = oct(t); for (let k = 0; k < 3; k++) D.setUint16(o + k * 2, Math.round((p[k] - lo[k]) / size[k] * 65535), true); D.setInt16(o + 8, Math.round(q[0] * 32767), true); D.setInt16(o + 10, Math.round(q[1] * 32767), true); D.setInt8(o + 12, Math.round(r[0] * 127)); D.setInt8(o + 13, Math.round(r[1] * 127)); D.setInt8(o + 14, 127); D.setUint16(o + 16, Math.round(uv[i][0] * 65535), true); D.setUint16(o + 18, Math.round(uv[i][1] * 65535), true); });
  const order = new Uint8Array(ib.byteLength + tri.length * 4); order.set(ib); new Uint32Array(order.buffer, ib.byteLength).set(tri.map(i => i + first)); nodes.push({ name: 'wing', parent: null, lo, size, pivot: [0, 0, 0], draws: [0, 1].map(lod => ({ kind: 'opaque', first: ib.byteLength / 4, count: tri.length, lod, name: 'wing' })) }); return [out, order];
}
