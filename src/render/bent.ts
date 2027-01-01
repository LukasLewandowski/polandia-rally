/** Makes the meshes of another body out of those of the VARG while they load (src/content/shape.ts): bends what belongs to the bodywork, moves wheels, links and mud flaps to their axles, leaves parts off. The sets around the driver (cabin, driver, wheel) are not touched. */
import { MODEL } from '../content/cars';
import { MOVED, bend, bendVertices, roomOf, type Room } from '../content/shape';
import { INFO_VARG, SITS_ON } from '../damage/parts';
import { ID, PARTS } from '../damage/types';

interface Mesh { name: string; lo: number[]; size: number[]; pivot?: number[]; draws: { first: number; count: number; name?: string; part?: string }[] }
const M = MOVED, OFF = MODEL.body.without ?? [];
/** Is this part left off, or does it sit on one that is? */
export const missing = (part: number) => OFF.includes(PARTS[SITS_ON[part] ?? part]);
/** What every car has to lose, because none is called like the one in the pictures: the letters "VARG", "R4" and the badge between them on the tailgate, raised metal. */
const LETTERS = [[-.40, -1.766, .730, -.262, -1.750, .766], [.28, -1.766, .694, .38, -1.752, .766]];
/** Boxes, in the space of the VARG, of everything that is left off. */
const BOXES = [...LETTERS, ...OFF.map(n => { const b = INFO_VARG[n], e = .006; return [b.lo[0] - e, b.lo[1] - (n === 'pod' ? .02 : e), b.lo[2] - e, b.hi[0] + e, b.hi[1] + e, b.hi[2] + e]; })];

/** Triangles that hang together and lie in one of the boxes as a whole collapse. Returns 1 for each vertex that is no longer needed. */
function strip(vb: Uint8Array, ib: Uint32Array, room: Room, draws: Mesh['draws']): Uint8Array {
  const H = new Uint16Array(vb.buffer, vb.byteOffset, vb.byteLength >> 1), gone = new Uint8Array(vb.byteLength / 20), at = (v: number, k: number) => room.lo[k] + room.size[k] * H[v * 10 + k] / 65535;
  for (const b of BOXES) {
    const inside = (v: number) => { for (let k = 0; k < 3; k++) { const x = at(v, k); if (x < b[k] || x > b[k + 3]) return false; } return true; }, place = (v: number) => `${H[v * 10] >> 2} ${H[v * 10 + 1] >> 2} ${H[v * 10 + 2] >> 2}`;
    for (const d of draws) {
      // each level by itself: places that share a triangle belong together, one triangle that leaves the box keeps all of it
      const up = new Map<string, string>(), find = (a: string): string => { let r = a; for (let q; (q = up.get(r)!) !== r;) r = q; while (a !== r) { const q = up.get(a)!; up.set(a, r); a = q; } return r; }, held = new Set<string>(), list: number[] = [], out: string[] = [];
      for (let i = d.first; i < d.first + d.count; i += 3) {
        const t = [ib[i], ib[i + 1], ib[i + 2]], n = t.map(inside); if (!n.some(Boolean)) continue; const p = t.map(place); if (!n.every(Boolean)) { t.forEach((_, k) => { if (n[k]) out.push(p[k]); }); continue; }
        for (const q of p) if (!up.has(q)) up.set(q, q); up.set(find(p[1]), find(p[0])); up.set(find(p[2]), find(p[0])); list.push(i);
      }
      for (const q of out) if (up.has(q)) held.add(find(q)); for (const i of list) if (!held.has(find(place(ib[i])))) { gone[ib[i]] = gone[ib[i + 1]] = gone[ib[i + 2]] = 1; ib[i + 1] = ib[i + 2] = ib[i]; }
    }
  } return gone;
}

/** Pictures of the outside, 4096 x 4096: where the raised letters have left their shade in the light maps and their edge in the bumps, x, y, width, height, and how far below them a clean piece of the tailgate lies. */
const TRACES = [[2728, 3610, 104, 44, 52], [3158, 3588, 88, 68, 70]];
/** Last work on a picture of the outside before it is packed: takes these traces out. */
export function clean(d: GPUDevice) {
  return (enc: GPUCommandEncoder, picture: GPUTexture) => {
    const k = picture.width / 4096; for (const [x, y, w, h, down] of TRACES) { const row = Math.ceil(w * k / 64) * 256, size = [w * k, h * k], b = d.createBuffer({ size: row * h * k, usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }); enc.copyTextureToBuffer({ texture: picture, origin: [x * k, (y - down) * k] }, { buffer: b, bytesPerRow: row }, size); enc.copyBufferToTexture({ buffer: b, bytesPerRow: row }, { texture: picture, origin: [x * k, y * k] }, size); d.queue.onSubmittedWorkDone().then(() => d.queue.onSubmittedWorkDone()).then(() => b.destroy()); }
  };
}

/** How a wheel, a hub, a link or a mud flap comes to its place. */
function wayOf(name: string, pivot: number[]): typeof bend | null {
  const [what, where] = name.split('_'); if (!/^[fr][lr]$/.test(where ?? '')) return null; const s = where[1] === 'l' ? -1 : 1, dy = where[0] === 'f' ? M.front : M.rear, dx = s * M.track, [px, , pz] = pivot, o3 = (o: number[] | undefined, x: number, y: number, z: number) => { const q = (o ?? [0, 0, 0]) as [number, number, number]; q[0] = x; q[1] = y; q[2] = z; return q; };
  if (what === 'wheel') { const cy = pivot[1]; return (x, y, z, o) => o3(o, px + dx + (x - px) * M.broad, cy + dy + (y - cy) * M.round, pz + M.up + (z - pz) * M.round); } if (what === 'hub') return (x, y, z, o) => o3(o, x + dx, y + dy, z + M.up);
  if (what === 'arm') { const k = 1 + M.track / (.78 - Math.abs(px)); return (x, y, z, o) => o3(o, px + (x - px) * k, y + dy, z + M.up * Math.min(1, Math.abs(x - px) / .4)); } return (x, y, z, o) => o3(o, x + s * M.wide, y + dy, z);
}

/** The places of the vertices of a set before they were bent, for what is loaded later in the same numbers. */
export interface Was { from: Room; to: Room; gone: Uint8Array }
/** Bends the set where it lies in memory and writes the new boxes and pivots into its list of nodes. */
export function reshape(name: string, nodes: Mesh[], vb: Uint8Array, ib: Uint32Array): Was | undefined {
  if (!['exterior', 'under', 'floor'].includes(name) || !MODEL.body.shape && name !== 'exterior') return undefined; const body = nodes.find(n => n.name === 'body') ?? nodes[0], from: Room = { lo: body.lo, size: body.size }, gone = name === 'exterior' ? strip(vb, ib, from, body.draws) : new Uint8Array(0), own = new Uint8Array(vb.byteLength / 20);
  if (!MODEL.body.shape) return { from, to: from, gone };                                                                     // the body in the files: only the letters go
  for (const n of nodes) { if (n === body) continue; const way = wayOf(n.name, n.pivot ?? [0, 0, 0]); if (!way) continue; const who: number[] = []; for (const d of n.draws) for (let i = d.first; i < d.first + d.count; i++) if (!own[ib[i]]) { own[ib[i]] = 1; who.push(ib[i]); } const was = { lo: n.lo, size: n.size }, to = roomOf(was, way); bendVertices(vb, was, to, who, way); n.lo = to.lo; n.size = to.size; if (n.pivot) n.pivot = [...way(n.pivot[0], n.pivot[1], n.pivot[2])]; }
  const rest: number[] = []; for (let v = 0; v < own.length; v++) if (!own[v]) rest.push(v); const to = roomOf(from); bendVertices(vb, from, to, rest); body.lo = to.lo; body.size = to.size; body.draws = body.draws.filter(d => !d.part || !missing(ID[d.part as keyof typeof ID] ?? -1)); return { from, to, gone };
}
