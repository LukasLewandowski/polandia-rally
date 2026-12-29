/** The body of a car, bent out of that of the VARG. All that is known about the bodywork (its meshes, what is measured on it in the code) is about the VARG; `bend` tells where a point of it lies on the car of this page. docs/content.md, "Another body", explains it.
 *
 *  The way is told by the physics: axles, track, nose, tail and width there are where the body ends up. Three things stay as they are: the room of the driver with its panes, the roof, and the shape of whatever may only be moved: arches, lamps, bumpers. The metal between them is stretched or pushed together. */
import { MODEL, VARG_R4 } from './cars.ts';

type P3 = [number, number, number];
const A = VARG_R4.physics, B = MODEL.physics, S = MODEL.body.shape;
/** Is this body another one than that in the files? */
export const BENT = !!S;
/** How far things have moved to the front (axles, nose, tail) and to the side (wheels, arches), metres; radius and width of the wheels against those of the VARG. */
export const MOVED = { front: B.yFront - A.yFront, rear: B.yRear - A.yRear, nose: B.nose - A.nose, tail: B.tail - A.tail, track: B.trackHalf - A.trackHalf, wide: B.halfW - A.halfW, up: B.tyreR - A.tyreR, round: B.tyreR / A.tyreR, broad: B.tyreW / A.tyreW };
const M = MOVED, ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** An even stretch between two places that only begins and ends softly: stripes and edges that run across it stay straight. */
const run = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))), e = .15, k = 1 / (1 - e); return t < e ? k * t * t / (2 * e) : t > 1 - e ? 1 - k * (1 - t) * (1 - t) / (2 * e) : k * (t - e / 2); };

/** Where a point of the VARG lies on this car: car space, metres. */
export function bend(x: number, y: number, z: number, out: P3 = [0, 0, 0]): P3 {
  out[0] = x; out[1] = y; out[2] = z; if (!S) return out; const w = Math.abs(x);
  if (y > .5) {
    // wing and arch go with the axle from the edge of the door on, the bonnet only in front of the windscreen; then the nose
    const low = run(.50, .80, y), high = run(.80, 1.12, y), up = ss(.70, .86, z), above = ss(.48, .56, z), end = ss(1.65 - .07 * above, 1.86 - .06 * above, y);
    out[1] += M.front * (low + (high - low) * up) + (M.nose - M.front) * end + S.lip[0] * (1 - ss(.27, .36, z)) * ss(1.70, 1.95, y);
    out[0] += Math.sign(x) * ss(.60, .84, w) * (M.wide * ss(.56, .82, y) * (1 - .45 * ss(1.66, 2, y)) * (1 - ss(.70, .88, z)) + S.lip[1] * (1 - ss(.27, .36, z)) * ss(1.70, 1.95, y));
    out[2] += S.nose * ss(1.0, 1.85, y) * ss(.40, .70, z);
  }
  if (z > 1.468 && w < .19 && y > -.31 && y < .05) out[2] = 1.468 + (z - 1.468) * S.scoop;
  else if (y < -.5) {
    // the side below the windows goes with the axle, everything behind the rear window with the tail
    const mid = M.tail < -.1 ? ss(.44, .74, z) : ss(.54, .62, z), top = ss(.84, .91, z), end = ss(1.64 - .06 * mid + .075 * top, 1.78 - .10 * mid + (M.tail > 0 ? .15 : .03) * top, -y) * (1 - ss(1.10, 1.25, z)), side = M.rear * run(.50, .82, -y) * (1 - ss(.80, .91, z));
    out[1] += side + (M.tail - side) * end;
    out[0] += Math.sign(x) * ss(.60, .84, w) * M.wide * ss(.54, .82, -y) * (1 - .35 * ss(1.65, 1.85, -y)) * (1 - ss(.72, .90, z));
    out[2] += S.deck * end * ss(.60, .90, z);
  }
  return out;
}
/** The grid of heights over the car (leaks.ts, steam.wgsl) lies so much farther to the front. */
export const TOP_ON = Math.max(0, M.nose - .15);
/** The same shifts for the shaders, which know the VARG by numbers of their own: all of them 0 for that car. */
export const SHIFTS = (() => { const n = (x: number) => { const t = x.toFixed(5); return t.includes('.') ? t : t + '.0'; }, lamp = bend(0, 1.92, .61); return `
const MORE_FRONT = ${n(M.front)}; const MORE_REAR = ${n(M.rear)}; const MORE_NOSE = ${n(lamp[1] - 1.92)}; const MORE_TAIL = ${n(M.tail)}; const MORE_LIP = ${n(S?.lip[0] ?? 0)}; const MORE_TRACK = ${n(M.track)}; const MORE_WIDE = ${n(M.wide)};   // axles, nose, tail to the front; wheels and arches to the side
const MORE_UP = ${n(M.up)}; const LAMP_UP = ${n(lamp[2] - .61)}; const TYRE_BROAD = ${n(M.broad)}; const DECK_AT = ${S && M.tail < -.1 ? '-.74' : '-99.0'};   // radius of the tyres, height of the front lamps, width of the tyres; where the slope of the rear window ends and a boot begins
const TOP_ON = ${n(TOP_ON)};\n`; })();
/** The same for a list of numbers x, y, z, x, y, z … or for a point with more numbers behind it. */
export const bent = <T extends number[]>(p: T): T => { if (!S) return p; const q = [...p] as T, o: P3 = [0, 0, 0]; for (let i = 0; i + 2 < p.length; i += 3) { bend(p[i], p[i + 1], p[i + 2], o); q[i] = o[0]; q[i + 1] = o[1]; q[i + 2] = o[2]; } return q; };
/** The box of the big wing, if this car has one. */
export const WING: { lo: P3; hi: P3 } | null = S?.wing ? { lo: [-S.wing.half - .015, S.wing.y - S.wing.deep * 1.3, S.wing.z - .60], hi: [S.wing.half + .015, S.wing.y + .1, S.wing.z + S.wing.plate * .62] } : null;
/** Edges of the bodywork: middle, then half their length across and along the car. */
export const bentEdges = (list: number[][]): number[][] => !S ? list : list.map(([x, y, z, a, b]) => { const p = bend(x - a, y - b, z), q = bend(x + a, y + b, z); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, (q[0] - p[0]) / 2, (q[1] - p[1]) / 2]; });
/** Height and place along the car of a point in its middle: outlines are lists of [y, z]. */
export const bentLine = (line: readonly (readonly number[])[]): number[][] => line.map(([y, z]) => bend(0, y, z).slice(1));
/** The box around what was in a box. */
export function bentBox(lo: readonly number[], hi: readonly number[], way: typeof bend = bend): { lo: P3; hi: P3 } {
  if (!S) return { lo: [...lo] as P3, hi: [...hi] as P3 }; const a: P3 = [9, 9, 9], b: P3 = [-9, -9, -9], o: P3 = [0, 0, 0], n = 4;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) for (let k = 0; k <= n; k++) { way(lo[0] + (hi[0] - lo[0]) * i / n, lo[1] + (hi[1] - lo[1]) * j / n, lo[2] + (hi[2] - lo[2]) * k / n, o); for (let c = 0; c < 3; c++) { a[c] = Math.min(a[c], o[c]); b[c] = Math.max(b[c], o[c]); } } return { lo: a, hi: b };
}

const oct = (x: number, y: number, z: number): [number, number] => { const l = 1 / (Math.abs(x) + Math.abs(y) + Math.abs(z) || 1); x *= l; y *= l; return z >= 0 ? [x, y] : [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)]; };
const unoct = (x: number, y: number, o: P3) => { const z = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-z, 0); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; const l = 1 / Math.hypot(x, y, z); o[0] = x * l; o[1] = y * l; o[2] = z * l; };
/** A box in which the numbers of the vertices are shares: corner, size. */
export interface Room { lo: number[]; size: number[] }
/** The room that a bent set needs: that of its box, with a little to spare for points between the places that were tried. */
export function roomOf(r: Room, way: typeof bend = bend): Room { const b = bentBox(r.lo, r.lo.map((x, k) => x + r.size[k]), way); return { lo: b.lo.map(x => x - .004), size: b.hi.map((x, k) => x - b.lo[k] + .008) }; }
/** Bends vertices as they stand in the files (20 bytes each: place, normal, tangent, place in the picture) where they lie. `who`: only these; `way`: another way than that of the body, for wheels and links. */
export function bendVertices(vb: Uint8Array, from: Room, to: Room, who?: ArrayLike<number> | null, way: typeof bend = bend) {
  const H = new Uint16Array(vb.buffer, vb.byteOffset, vb.byteLength >> 1), N = new Int16Array(vb.buffer, vb.byteOffset, vb.byteLength >> 1), T = new Int8Array(vb.buffer, vb.byteOffset, vb.byteLength), o: P3 = [0, 0, 0], a: P3 = [0, 0, 0], b: P3 = [0, 0, 0], c: P3 = [0, 0, 0], n: P3 = [0, 0, 0], e = 1e-3, count = who ? who.length : vb.byteLength / 20;
  for (let i = 0; i < count; i++) {
    const v = who ? who[i] : i, h = v * 10, x = from.lo[0] + from.size[0] * H[h] / 65535, y = from.lo[1] + from.size[1] * H[h + 1] / 65535, z = from.lo[2] + from.size[2] * H[h + 2] / 65535; way(x, y, z, o);
    for (let k = 0; k < 3; k++) H[h + k] = Math.round(Math.min(1, Math.max(0, (o[k] - to.lo[k]) / to.size[k])) * 65535);
    way(x + e, y, z, a); way(x, y + e, z, b); way(x, y, z + e, c); for (let k = 0; k < 3; k++) { a[k] = (a[k] - o[k]) / e; b[k] = (b[k] - o[k]) / e; c[k] = (c[k] - o[k]) / e; }
    if (Math.abs(a[0] - 1) + Math.abs(b[1] - 1) + Math.abs(c[2] - 1) + Math.abs(a[1]) + Math.abs(a[2]) + Math.abs(b[0]) + Math.abs(b[2]) + Math.abs(c[0]) + Math.abs(c[1]) < 1e-6) continue;
    // a normal turns with the inverse of the stretching, a tangent with the stretching itself
    unoct(N[h + 4] / 32767, N[h + 5] / 32767, n); const nx = n[0] * (b[1] * c[2] - b[2] * c[1]) + n[1] * (c[1] * a[2] - c[2] * a[1]) + n[2] * (a[1] * b[2] - a[2] * b[1]), ny = n[0] * (b[2] * c[0] - b[0] * c[2]) + n[1] * (c[2] * a[0] - c[0] * a[2]) + n[2] * (a[2] * b[0] - a[0] * b[2]), nz = n[0] * (b[0] * c[1] - b[1] * c[0]) + n[1] * (c[0] * a[1] - c[1] * a[0]) + n[2] * (a[0] * b[1] - a[1] * b[0]), q = oct(nx, ny, nz); N[h + 4] = Math.round(q[0] * 32767); N[h + 5] = Math.round(q[1] * 32767);
    const t = v * 20 + 12; unoct(T[t] / 127, T[t + 1] / 127, n); const r = oct(n[0] * a[0] + n[1] * b[0] + n[2] * c[0], n[0] * a[1] + n[1] * b[1] + n[2] * c[1], n[0] * a[2] + n[1] * b[2] + n[2] * c[2]); T[t] = Math.round(r[0] * 127); T[t + 1] = Math.round(r[1] * 127);
  }
}
