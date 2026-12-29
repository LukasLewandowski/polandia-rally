/** Gravel and snow as the eye sees them: moves road, land and plants of the stage once, while they are loaded (like wide.ts for the online races, and before it). Afterwards the graphics card draws as many triangles as on tarmac, so the relief costs no time.
 *  The heights come from Track.relief() (src/world/grounds.ts), where the wheels get theirs too. Runs in Node: test/grounds.test.ts compares picture and wheels. */
import { earthen, GRAVEL, type GroundKind, noise2, SNOW, WORN } from '../world/grounds.ts';
import type { Track } from '../world/track.ts';

const word = (x: number) => Math.max(-32767, Math.min(32767, Math.round(x)));
const oct = (x: number, y: number, z: number, one: number, out: Int16Array | Int8Array) => { const l = one / (Math.abs(x) + Math.abs(y) + Math.abs(z)); out[0] = Math.round(x * l); out[1] = Math.round(y * l); };       // the ground never looks down

/** Rows of road.pack: 36 bytes, see wgsl/road.wgsl. Heights, level of the water over the ground and normals change. What the tarmac used for its repairs and cracks tells the new shaders: a.z = height of what lies on the road (x 4 m), b.y = how wet the stage is here (0 … 1). */
export function shapeRoad(vb: Uint8Array, scale: number, rows: number, cols: number, T: Track, wet: (s: number) => number) {
  const v = new DataView(vb.buffer, vb.byteOffset, vb.byteLength), k = 32767 / scale, w = cols + 2, h = new Float32Array((rows + 2) * w), D = new Float32Array((rows + 2) * w), S = new Float32Array(rows + 2), n = new Int16Array(2);
  for (let base = 0; base < vb.byteLength; base += rows * cols * 36) {
    // the grid of this piece with a margin of one row and one column, so that there is no seam to the next piece
    // the columns follow the edges of the road, so every row has its own places
    for (let r = 0; r < rows + 2; r++) { const q = r * w, from = base + Math.min(Math.max(r - 1, 0), rows - 1) * cols * 36 + 12; for (let c = 0; c < cols; c++) D[q + c + 1] = v.getFloat32(from + c * 36, true); D[q] = D[q + 1] - .1; D[q + w - 1] = D[q + w - 2] + .1; }
    for (let r = 0; r < rows; r++) S[r + 1] = v.getFloat32(base + r * cols * 36 + 16, true); S[0] = 2 * S[1] - S[2]; S[rows + 1] = 2 * S[rows] - S[rows - 1];
    for (let r = 0; r < rows + 2; r++) for (let c = 0; c < w; c++) h[r * w + c] = T.relief(S[r], D[r * w + c]).seen;
    for (let r = 0; r < rows; r++) {
      const damp = Math.round(wet(S[r + 1]) * 255);
      for (let c = 0; c < cols; c++) {
        const o = base + (r * cols + c) * 36, i = (r + 1) * w + c + 1, up = h[i], a = v.getInt16(o + 34, true) / 32767 * Math.PI, sn = Math.sin(a), cs = Math.cos(a), gd = (h[i + 1] - h[i - 1]) / (D[i + 1] - D[i - 1]), gs = (h[i + w] - h[i - w]) / (S[r + 2] - S[r]);
        v.setInt16(o + 4, word(v.getInt16(o + 4, true) + up * k), true); v.setInt16(o + 20, word(v.getInt16(o + 20, true) - up / .08 * 32767), true); v.setInt16(o + 24, word(up / 4 * 32767), true); vb[o + 29] = damp;
        const x = v.getInt16(o + 8, true) / 32767, y = v.getInt16(o + 10, true) / 32767, z = 1 - Math.abs(x) - Math.abs(y); oct(x / z - cs * gd - sn * gs, y / z + sn * gd - cs * gs, 1, 32767, n); v.setInt16(o + 8, n[0], true); v.setInt16(o + 10, n[1], true);
      }
    }
  }
}

/** Rows of land.pack: 20 bytes, see wgsl/land.wgsl. chunks: origin x, y, z, scale, box, first and number of indices of three levels, s0, s1. */
export function shapeLand(vb: Uint8Array, ib: Uint32Array, chunks: Float32Array, T: Track) {
  const v = new DataView(vb.buffer, vb.byteOffset, vb.byteLength), n = chunks.length / 20, first = new Uint32Array(n + 1), at = T.sample(0), q = new Int8Array(2), snow = T.ground === 'snow', reach = snow ? 1e9 : 6; first[n] = vb.byteLength / 20;
  for (let c = 0; c < n; c++) { const o = c * 20, a = chunks[o + 10], b = a + chunks[o + 11]; let low = Infinity; for (let i = a; i < b; i++) if (ib[i] < low) low = ib[i]; first[c] = low; }
  for (let c = 0; c < n; c++) {
    const o = c * 20, k = 32767 / chunks[o + 3], s0 = chunks[o + 16], long = chunks[o + 17] - s0; let most = 0;
    for (let p = first[c] * 20, e = first[c + 1] * 20; p < e; p += 20) {
      const s = s0 + long * v.getUint16(p + 16, true) / 65535, d = v.getInt16(p + 18, true) / 32767 * 160, a = Math.abs(d); if (a > reach) continue; const E = a < 8 ? .06 : .3, up = T.relief(s, d).seen, gd = (T.relief(s, d + E).seen - up) / E, gs = (T.relief(s + E, d).seen - up) / E; if (up > most) most = up;
      v.setInt16(p + 4, word(v.getInt16(p + 4, true) + up * k), true); T.sample(s, at); const sn = Math.sin(at.heading), cs = Math.cos(at.heading), x = v.getInt8(p + 8) / 127, y = v.getInt8(p + 9) / 127, z = Math.max(1 - Math.abs(x) - Math.abs(y), .05);
      // a cover of snow rounds what lies below it
      const soft = snow ? .75 : 1; oct(x / z * soft - cs * gd - sn * gs, y / z * soft + sn * gd - cs * gs, 1, 127, q); v.setInt8(p + 8, q[0]); v.setInt8(p + 9, q[1]);
    }
    chunks[o + 9] += most;
  }
}

/** What becomes of a plant or a stone of the stage: 1 = it stays, 0 … 1 = it is smaller, 0 = away. hash = a number 0 … 1 of its own; tall = its height; up = what lies there, metres. */
function left(ground: GroundKind, kind: string, tall: number, up: number, hash: number, x: number, over: number): number {
  if (earthen(ground)) {
    // the leaves and needles of a quiet tarmac road do not stay where cars throw stones about
    if (over < 0 && /leaf|leaves|crumb|sprout|moss|spray/.test(kind)) return Math.abs(Math.abs(x) - WORN) > .45 && hash < .12 ? 1 : 0; if (/sprout|moss/.test(kind) && over < GRAVEL.bermAt + GRAVEL.bermWide * .7) return 0; return 1;
  }
  if (/leaf|leaves|crumb|sprout|spray|mud|twig|stick|moss|fern|bracken/.test(kind)) return 0; if (tall < up + .05) return 0; const near = over < SNOW.bankEnd;                                    // the plough has pressed down what stood beside the road
  if (/grass_short|lingonberry/.test(kind)) return !near && hash < .10 ? 1 : 0; if (/blueberry/.test(kind)) return !near && hash < .25 ? 1 : 0; if (/grass_tall/.test(kind)) return hash < (near ? .05 : .30) ? .9 : 0; if (/heather/.test(kind)) return hash < (near ? .10 : .42) ? 1 : 0; return 1;
}
/** Instances: x, y, z, scale and kind, and their s * 20, d * 200. Only for a stage without tarmac. stones = kinds of stones that may lie on the road. */
export function shapePlants(place: Float32Array, sd: Int16Array, kinds: { kind: string; height: number }[], T: Track, stones: number[] = []) {
  const w = new Uint32Array(place.buffer, place.byteOffset, place.length), lies = kinds.map(k => /leaf|leaves|crumb|mud|twig|spray|sprout|stone|moss/.test(k.kind));
  for (let i = 0; i < sd.length / 2; i++) {
    const o = i * 4, q = w[o + 3], kind = kinds[q >>> 24]; if (!kind) continue; const s = sd[i * 2] / 20, d = sd[i * 2 + 1] / 200, r = T.relief(s, d), up = r.seen, size = q >>> 8 & 255, k = left(T.ground, kind.kind, kind.height * size * .01, up, noise2(i * 1.37, 0, 31), T.offLine, T.over);
    // where a leaf lay a stone lies now: few in the tracks, many on the ridge, most in the berms
    if (k === 0 && earthen(T.ground) && stones.length && T.over < GRAVEL.bermAt + GRAVEL.bermWide * .6 && /leaf/.test(kind.kind)) {
      const x = Math.abs(T.offLine), many = T.over > -.35 ? .95 : Math.abs(x - WORN) < .32 ? .07 : x < .42 ? .85 : .55, a = noise2(i * .77, 3, 32), b = noise2(i * .91, 7, 33);
      if (a < (T.ground === 'mud' ? many * .15 : many)) { w[o + 3] = q & 0xff | Math.min(255, Math.round(75 + 150 * b * b + (T.over > -.35 ? 45 * a : 0))) << 8 | (q & 0xff0000) | stones[Math.floor(b * 997) % stones.length] << 24 >>> 0; place[o + 2] += up; continue; }
    }
    if (k !== 1) w[o + 3] = q & ~0xff00 | Math.round(size * k) << 8; if (earthen(T.ground) && lies[q >>> 24]) place[o + 2] += up;
  }
}
