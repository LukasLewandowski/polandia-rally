// Writes the name of the rally on the yellow arrow boards: public/assets/stage/props_base.avif, where the original says TROLLVEI 84. Needed again only when that file comes anew out of the original game.
//   git show 2fd8ee0:public/assets/stage/props_base.avif > shots/props.avif && node tools/boards.mjs shots/props.avif        needs avifdec and avifenc (libavif)
import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process'; import { openBrowser } from './browser.mjs';
const from = process.argv[2], to = 'public/assets/stage/props_base.avif', says = 'POLANDIA RALLY'; if (!from) throw new Error('which file is the original?');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'boards-')), png = path.join(dir, 'a.png'), done = path.join(dir, 'b.png'); execFileSync('avifdec', [from, png], { stdio: 'ignore' });
const B = await openBrowser({ w: 800, h: 600, timeout: 60000 });
try {
  const p = await B.browser.newPage(); await p.setContent(`<style>${fs.readFileSync('src/ui/typeface.css', 'utf8')}</style>`);
  const url = await p.evaluate(async (src, says) => {
    const i = new Image(); i.src = src; await i.decode(); await document.fonts.load('700 40px Rally', says); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0);
    if (c.width !== 2048) throw new Error('the picture has another size');
    for (const [x, y] of [[621, 1055], [1258, 1450]]) {                                           // middle of the old letters
      const w = 340, h = 56, x0 = x - w / 2, y0 = y - h / 2, up = g.getImageData(x0, y0 - 8, w, 8).data, low = g.getImageData(x0, y0 + h, w, 8).data, o = g.createImageData(w, h);
      for (let u = 0; u < w; u++) for (let k = 0; k < 4; k++) { let a = 0, b = 0; for (let r = 0; r < 8; r++) { a += up[(r * w + u) * 4 + k] / 8; b += low[(r * w + u) * 4 + k] / 8; } for (let v = 0; v < h; v++) o.data[(v * w + u) * 4 + k] = a + (b - a) * v / h + .5; }
      g.putImageData(o, x0, y0); g.font = '700 74px Rally'; g.textAlign = 'center'; g.fillStyle = '#25282b'; g.fillText(says, x, y + 24, 560);
    } return c.toDataURL('image/png');
  }, 'data:image/png;base64,' + fs.readFileSync(png).toString('base64'), says); fs.writeFileSync(done, Buffer.from(url.split(',')[1], 'base64'));
} finally { await B.close(); }
execFileSync('avifenc', ['-q', '82', '-s', '3', '-y', '444', '-r', 'full', '--cicp', '1/13/6', '--ignore-exif', '--ignore-xmp', '--ignore-icc', done, to], { stdio: 'ignore' }); fs.rmSync(dir, { recursive: true }); console.log(to, fs.statSync(to).size, 'bytes'); process.exit();
