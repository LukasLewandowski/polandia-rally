// Writes our names into two pictures of the original game. Needed again only when they come anew out of it; both read the file of the first release, so nothing is encoded twice.
//   node tools/names.ts boards        the yellow arrow boards, public/assets/stage/props_base.avif: POLANDIA RALLY instead of TROLLVEI 84
//   node tools/names.ts helmet        the back of the driver's helmet, public/assets/car/driver_base.avif: J. NOSACZ instead of E. SOLBAKK
// Needs avifdec and avifenc (libavif) and Chrome. What stands on the car itself is written while the page loads: src/render/paint.ts.
import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process'; import { openBrowser } from './browser.mjs'; import { parsePack } from '../src/core/pack.ts';
const ORIGINAL = '2fd8ee0', what = process.argv[2], file = ({ boards: 'public/assets/stage/props_base.avif', helmet: 'public/assets/car/driver_base.avif' } as Record<string, string>)[what]; if (!file) throw new Error('boards or helmet?');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'names-')), avif = path.join(dir, 'a.avif'), png = path.join(dir, 'a.png'), done = path.join(dir, 'b.png');

/** The name on the helmet stands twice, left and right of the middle, and the right one is cut into three pieces of the picture. So every texel is asked where on the helmet it lies. Metres in the space of the car: x, y where the name begins and ends (z = height). */
const SIDES = [{ from: [-.4323, -.5322], to: [-.4009, -.5486] }, { from: [-.3295, -.5487], to: [-.2989, -.5332] }], LOW = 1.139, HIGH = 1.1668, SUB = 3;
async function texels(): Promise<number[][]> {
  const p = parsePack<any>(new Uint8Array(fs.readFileSync('public/assets/car/driver.pack'))), vb = await p.get<Uint8Array>('vb'), ib = await p.get<Uint32Array>('ib'), H = new Uint16Array(vb.buffer, vb.byteOffset, vb.byteLength >> 1), n = p.meta.nodes.find((q: any) => q.name === 'head'), best = new Map<number, { far: number; row: number[] }>();
  for (const d of n.draws) if (d.lod === 0 && d.kind === 'opaque') for (let i = d.first; i < d.first + d.count; i += 3) {
    const t = [ib[i], ib[i + 1], ib[i + 2]], P = t.map(v => [0, 1, 2].map(k => n.lo[k] + n.size[k] * H[v * 10 + k] / 65535)), U = t.map(v => [H[v * 10 + 8] / 65535 * 4096, H[v * 10 + 9] / 65535 * 4096]); if (P.every(q => q[1] > -.5) || P.every(q => q[2] < LOW - .01) || P.every(q => q[2] > HIGH + .01)) continue;
    const [a, b, c] = U, D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(D) < 1e-6) continue; const high = [0, 1, 2].map(k => Math.abs(D) / Math.hypot(U[(k + 1) % 3][0] - U[(k + 2) % 3][0], U[(k + 1) % 3][1] - U[(k + 2) % 3][1]));
    const at = (x: number, y: number) => { const w0 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / D, w1 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / D; return [w0, w1, 1 - w0 - w1]; };
    for (let y = Math.floor(Math.min(a[1], b[1], c[1])) - 2; y <= Math.max(a[1], b[1], c[1]) + 2; y++) for (let x = Math.floor(Math.min(a[0], b[0], c[0])) - 2; x <= Math.max(a[0], b[0], c[0]) + 2; x++) {
      const far = Math.max(0, ...at(x + .5, y + .5).map((w, k) => -w * high[k])); if (far > 2.5 || far >= (best.get(y * 4096 + x)?.far ?? 9)) continue;          // the rim round a piece, too
      const row = [x, y]; let side = -1; for (let s = 0; s < SUB * SUB; s++) {
        const w = at(x + (s % SUB + .5) / SUB, y + (Math.floor(s / SUB) + .5) / SUB), q = [0, 1, 2].map(k => P.reduce((o, v, j) => o + w[j] * v[k], 0)); if (side < 0) side = q[0] < -.365 ? 0 : 1;
        const { from, to } = SIDES[side], l = [to[0] - from[0], to[1] - from[1]], u = ((q[0] - from[0]) * l[0] + (q[1] - from[1]) * l[1]) / (l[0] ** 2 + l[1] ** 2); row.push(u, q[2]);
      } if (row[2] > -.09 && row[2] < 1.09 && row[3] > LOW && row[3] < HIGH) best.set(y * 4096 + x, { far, row });
    }
  } return [...best.values()].map(q => q.row);
}

fs.writeFileSync(avif, execFileSync('git', ['show', `${ORIGINAL}:${file}`], { maxBuffer: 1 << 26 })); execFileSync('avifdec', [avif, png], { stdio: 'ignore' });
const rows = what === 'helmet' ? await texels() : [], B = await openBrowser({ w: 800, h: 600, timeout: 60000 });
try {
  const p = await B.browser.newPage(); await p.setContent(`<style>${fs.readFileSync('src/ui/typeface.css', 'utf8')}</style>`);
  const url = await p.evaluate(async (src: string, what: string, rows: number[][], LOW: number, HIGH: number) => {
    const i = new Image(); i.src = src; await i.decode(); await document.fonts.load('700 40px Rally', 'POLANDIA RALLY J. NOSACZ A+'); const sheet = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true })!; }, g = sheet(i.width, i.height); g.drawImage(i, 0, 0);
    if (i.width !== (what === 'boards' ? 2048 : 4096)) throw new Error('the picture has another size');
    if (what === 'boards') for (const [x, y] of [[621, 1055], [1258, 1450]]) {                     // middle of the old letters: the colour runs over them from the strip above to the one below
      const w = 340, h = 56, x0 = x - w / 2, y0 = y - h / 2, up = g.getImageData(x0, y0 - 8, w, 8).data, low = g.getImageData(x0, y0 + h, w, 8).data, o = g.createImageData(w, h);
      for (let u = 0; u < w; u++) for (let k = 0; k < 4; k++) { let a = 0, b = 0; for (let r = 0; r < 8; r++) { a += up[(r * w + u) * 4 + k] / 8; b += low[(r * w + u) * 4 + k] / 8; } for (let v = 0; v < h; v++) o.data[(v * w + u) * 4 + k] = a + (b - a) * v / h + .5; }
      g.putImageData(o, x0, y0); g.font = '700 74px Rally'; g.textAlign = 'center'; g.fillStyle = '#25282b'; g.fillText('POLANDIA RALLY', x, y + 24, 560);
    } else {
      const W = 800, h = 480, t = sheet(W, h), y = (z: number) => (HIGH - z) / (HIGH - LOW) * h; t.fillStyle = '#d4cebe'; t.fillRect(0, 0, W, h); t.textAlign = 'center';
      t.fillStyle = '#1c1b18'; t.font = '700 216px Rally'; t.fillText('J. NOSACZ', W / 2, y(1.1574), 680); t.fillStyle = '#93201c'; t.font = '700 145px Rally'; t.fillText('A+', W / 2, y(1.1484));
      const T = t.getImageData(0, 0, W, h).data, all = g.getImageData(0, 0, i.width, i.height), A = all.data;
      for (const [X, Y, ...s] of rows) { const c = [0, 0, 0]; for (let k = 0; k < s.length; k += 2) { const u = Math.min(W - 1, Math.max(0, Math.floor((s[k] * .85 + .075) * W))), v = Math.min(h - 1, Math.max(0, Math.floor(y(s[k + 1])))); for (let j = 0; j < 3; j++) c[j] += T[(v * W + u) * 4 + j] / (s.length / 2); } const o = (Y * i.width + X) * 4, paper = [212, 206, 190], off = (q: ArrayLike<number>, n: number) => Math.max(...paper.map((v, j) => Math.abs(v - q[n + j]))); if (off(c, 0) > 1 || off(A, o) > 9) for (let j = 0; j < 3; j++) A[o + j] = c[j]; }          // bare paper stays as it is
      g.putImageData(all, 0, 0);
    } return g.canvas.toDataURL('image/png');
  }, 'data:image/png;base64,' + fs.readFileSync(png).toString('base64'), what, rows, LOW, HIGH); fs.writeFileSync(done, Buffer.from(url.split(',')[1], 'base64'));
} finally { await B.close(); }
execFileSync('avifenc', ['-j', 'all', '-q', what === 'boards' ? '82' : '90', '-s', '4', '-y', '444', '-r', 'full', '--cicp', '1/13/6', '--ignore-exif', '--ignore-xmp', '--ignore-icc', done, file], { stdio: 'ignore' }); fs.rmSync(dir, { recursive: true }); console.log(file, fs.statSync(file).size, 'bytes', rows.length ? `${rows.length} texels` : ''); process.exit();
