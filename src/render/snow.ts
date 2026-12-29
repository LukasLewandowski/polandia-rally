/** Winter for what was made in autumn: snow on branches and grass, and the light that white land throws back. All of it changes data while it is loaded; what a picture has to decide for itself (road, land, stones, trees far away) stands in wgsl/snow.wgsl. */
import { noise2 } from '../world/grounds.ts';

interface Shape { kind: string; height: number; lo: number[]; size: number[]; lods: { parts: { mat: string; first: number; count: number }[] }[] }
const linear = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }), srgb = (c: number) => Math.round(255 * Math.min(1, c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055));
const sst = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Colour of snow on a branch, linear. */
const WHITE = [.80, .83, .88];
/** What stands there in winter: colour of the plant without its summer green (linear), how much of its own colour is left, rime on all of it, snow on what looks up. */
const WINTER: [RegExp, { dry: number[]; own: number; rime: number; snow: number }][] = [
  [/spruce/, { dry: [.030, .042, .034], own: .35, rime: .10, snow: 1 }], [/pine/, { dry: [.055, .060, .045], own: .35, rime: .10, snow: 1 }],
  // leaves that hang on in winter are few and brown, here they are twigs in hoarfrost
  [/birch|rowan|shrub|sapling/, { dry: [.110, .088, .072], own: .10, rime: .42, snow: .55 }],
  [/grass/, { dry: [.340, .250, .140], own: .15, rime: .30, snow: .35 }], [/heather|berry/, { dry: [.085, .055, .042], own: .15, rime: .30, snow: .70 }],
];
/** How different plants of one kind are in winter (vary() in wgsl/scatter.wgsl): hardly in colour. */
export const WINTER_VARY = { tint0: [1.03, 1, .97], tint1: [.97, 1, 1.03], bright: [.88, 1.10] };
/** Rime on the pictures of trees without summer leaves; 0 = it keeps its needles. */
export const WINTER_TREE = (kind: string): number => /birch|rowan|shrub|sapling/.test(kind) ? .5 : 0;

/** Snow on the leaves and needles of every shape: vertices of 20 bytes (wgsl/scatter.wgsl): place in the box, normal, sky visibility, translucency, colour. */
export function snowOnLeaves(vb: Uint8Array, ib: Uint32Array, shapes: Record<string, Shape>) {
  const v = new DataView(vb.buffer, vb.byteOffset, vb.byteLength), done = new Uint8Array(vb.byteLength / 20);
  for (const m of Object.values(shapes)) {
    const W = WINTER.find(w => w[0].test(m.kind))?.[1]; if (!W) continue;
    for (const l of m.lods) for (const p of l.parts) if (p.mat === 'leaf') for (let i = p.first; i < p.first + p.count; i++) {
      const n = ib[i]; if (done[n]) continue; done[n] = 1; const o = n * 20, a = v.getInt8(o + 8) / 127, b = v.getInt8(o + 9) / 127, z = 1 - Math.abs(a) - Math.abs(b), up = z <= 0 ? 0 : z / Math.hypot(a, b, z), x = m.lo[0] + m.size[0] * v.getUint16(o, true) / 65535, y = m.lo[1] + m.size[1] * v.getUint16(o + 2, true) / 65535, h = m.lo[2] + m.size[2] * v.getUint16(o + 4, true) / 65535;
      // it lies in clumps, thick where the sky is seen, thin inside of the tree
      const size = m.height > 5 ? .34 : m.height * .16, clump = noise2(x / size + h / size * .7, y / size + h / size * .4, 41), k = Math.min(1, W.rime * (.5 + clump) + W.snow * sst(-.05, .40, up + (clump - .5) * .7) * sst(.05, .45, vb[o + 10] / 255 + .1));
      for (let c = 0; c < 3; c++) { const own = W.dry[c] + (linear[vb[o + 12 + c]] - W.dry[c]) * W.own; vb[o + 12 + c] = srgb(own + (WHITE[c] - own) * k); } vb[o + 11] = Math.round(vb[o + 11] * (1 - .8 * k)); vb[o + 15] = Math.round(vb[o + 15] + (217 - vb[o + 15]) * k);
    }
  }
}

/** Takes most of the summer leaves off birches and bushes, the twigs stay: triangles of a leaf that goes shrink to a point. A leaf = triangles in a row that share vertices, translucent ones. */
export function bareTrees(vb: Uint8Array, ib: Uint32Array, shapes: Record<string, Shape>) {
  const done = new Set<number>();
  for (const m of Object.values(shapes)) if (WINTER_TREE(m.kind)) m.lods.forEach((l, level) => { for (const p of l.parts) {
    if (p.mat !== 'leaf' || done.has(p.first)) continue; done.add(p.first); const keep = level < 2 ? .22 : .5; let low = 0, high = -1, stays = true, k = 0;
    for (let i = p.first; i < p.first + p.count; i += 3) {
      const a = ib[i], b = ib[i + 1], c = ib[i + 2], lo = Math.min(a, b, c), hi = Math.max(a, b, c); if (lo > high || hi < low) { low = lo; high = hi; stays = noise2(++k * 1.7, m.lo[0] * 31, 43) < keep * .9 + .05; } else { low = Math.min(low, lo); high = Math.max(high, hi); }
      if (!stays && Math.min(vb[a * 20 + 11], vb[b * 20 + 11], vb[c * 20 + 11]) > 45) ib[i + 1] = ib[i + 2] = a;
    }
  } });
}

/** White land throws light back: adds it to the six sides of the light volume, rgb9e5 [z, y, x] with the sides along z, the last layer = light on the ground (wgsl/ambient.wgsl). back = share of the light on the ground that comes back more than in autumn. */
export function snowLight(amb: Uint32Array, [z, y, x]: readonly number[], back = .62): Uint32Array {
  const n = z / 6, page = x * y, out = new Uint32Array(amb), scale = new Float64Array(32).map((_, e) => 2 ** (e - 24)), tint = [.97, 1, 1.05], share = [.36, .36, .36, .36, .10, .86];        // sides, from above (from the snow on the trees), from below
  for (let i = 0; i < page; i++) {
    const g = amb[(z - 1) * page + i], s = scale[g >>> 27], light = [(g & 511) * s, (g >>> 9 & 511) * s, (g >>> 18 & 511) * s];
    for (let k = 0; k < 6; k++) for (let h = 0; h < n; h++) {
      if (k === 5 && h === n - 1) continue; const at = (k * n + h) * page + i, w = amb[at], q = scale[w >>> 27], fade = back * share[k] / (1 + h * .06), r = (w & 511) * q + light[0] * tint[0] * fade, gg = (w >>> 9 & 511) * q + light[1] * tint[1] * fade, b = (w >>> 18 & 511) * q + light[2] * tint[2] * fade;
      let e = Math.max(0, Math.ceil(Math.log2(Math.max(r, gg, b, 2 ** -16) / 511)) + 24), m = 2 ** (24 - e); if (Math.round(Math.max(r, gg, b) * m) > 511) { e++; m /= 2; } out[at] = (e << 27 | Math.round(b * m) << 18 | Math.round(gg * m) << 9 | Math.round(r * m)) >>> 0;
    }
  }
  return out;
}
