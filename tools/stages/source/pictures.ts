/** Two pictures of Trollvei as numbers, because Node cannot read AVIF: the sky light on the ground and the silhouettes of the trees. Only needed again when those pictures change; the result, pictures.pack, is in git.
 *
 *    avifdec public/assets/stage/ground_light.avif /tmp/light.png; avifdec public/assets/veg/imp_base.avif /tmp/trees.png
 *    node tools/stages/source/pictures.ts /tmp/light.png /tmp/trees.png */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import fs from 'node:fs'; import path from 'node:path';
import { parsePack } from '../../../src/core/pack.ts'; import { readPng, writePack } from '../pack.ts';
const here = import.meta.dirname, assets = path.join(here, '../../../public/assets/'), [light, trees] = process.argv.slice(2).map(readPng);
// light: green in full, red and blue as differences to it at half the size; the fifth strip (evening) stays out
const W = light.w, H = 960, green = new Uint8Array(W * H), tint = new Int8Array(W * H / 2); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = light.data[(y * W + x) * light.n + 1]; green[y * W + x] = v - (x ? light.data[(y * W + x - 1) * light.n + 1] : 0); }
for (let y = 0; y < H / 2; y++) for (let x = 0; x < W / 2; x++) for (const c of [0, 1]) { let s = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const o = ((2 * y + b) * W + 2 * x + a) * light.n; s += light.data[o + 2 * c] - light.data[o + 1]; } tint[(y * W / 2 + x) * 2 + c] = Math.round(s / 4); }
// silhouettes: 8 views of every tree and high bush, 40 x 80 cells each, how much of the cell is covered
const meta = parsePack(new Uint8Array(fs.readFileSync(assets + 'veg/veg.pack'))).meta, names = Object.keys(meta.variants).filter(k => meta.variants[k].impostor !== null && meta.variants[k].height > 2), CW = 40, CH = 80, PAGE = trees.w, cover = new Uint8Array(names.length * 8 * CW * CH), shapes = {};
names.forEach((k, i) => { const m = meta.impostors[meta.variants[k].impostor], w = m.w / 4, h = m.h / 2; shapes[k] = { lo: m.lo, size: m.size, azimuth0: m.azimuth0 }; for (let v = 0; v < 8; v++) for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
  const x0 = Math.floor(x * w / CW), x1 = Math.max(x0 + 1, Math.floor((x + 1) * w / CW)), y0 = Math.floor(y * h / CH), y1 = Math.floor((y + 1) * h / CH); let s = 0; for (let b = y0; b < y1; b++) for (let a = x0; a < x1; a++) s += trees.data[((m.page * PAGE + m.y + (v >> 2) * h + b) * trees.w + m.x + (v & 3) * w + a) * trees.n + 3] > 127 ? 1 : 0; cover[((i * 8 + v) * CH + y) * CW + x] = Math.round(255 * s / (x1 - x0) / (y1 - y0)); } });
console.log(names.length, 'shapes,', writePack(path.join(here, 'pictures.pack'), { shapes, names, note: 'green u8: ground_light.avif without its last strip, every value minus the one to its left; tint i8: red - green, blue - green at half the size; cover u8 [shapes, 8 views, 80 rows from the top, 40]: silhouettes of imp_base.avif' }, { green: { data: green, shape: [H, W] }, tint: { data: tint, shape: [H / 2, W / 2, 2] }, cover: { data: cover, shape: [names.length, 8, CH, CW] } }) / 1e6, 'MB');
