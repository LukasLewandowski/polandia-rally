// Is the picture still the same? Takes the same moments in the same order and compares them as numbers. For changes that must not be seen.
//   node tools/same.mjs take shots/before [only=solo|race] [w=960] [h=540] [more=stage=trollvei]      needs the dev server (PORT, BASE); solo and race are a page each, about a minute
//   node tools/same.mjs compare shots/before shots/after [noise=shots/before2]              exit code 1 when a picture or a drive differs
// Spray and plants come out of the graphics card in no fixed order, so two runs of the same code differ in a few pixels. noise = a second set of the old code: only what differs more than twice as much as that counts. more=no=plants,fx,bits,rain,probes leaves the restless parts out: then the rest has to be the same to the last bit.
// Every moment leaves NAME.bin (linear light before lens and film, rgba16float), NAME.png (what stands in the window) and its place in a list. The game's own loop is stopped, its clock goes on by 1/60 s per picture, and all that
// remembers earlier pictures starts anew: a slow computer takes the same ones as a fast one. Both pages are /?film=150, that of the race with race=test (wide road, two cars): nothing drives there by itself. The drives come from a Game that is put into them.
import fs from 'fs'; import path from 'path'; import { inflateSync } from 'zlib'; import { openBrowser, openPage, options } from './page.mjs';
const o = options(), [what, a, b] = o._, w = +(o.w || 960), h = +(o.h || 540);

/** shot of the film, its frame, pictures until it is kept */
const FILM = [['hero', 150, 40], ['hero', 1, 24], ['hero', 330, 24], ['hero', 480, 24], ['hero', 560, 24], ['front', 20, 24], ['drone', 30, 24], ['hairpin', 40, 24], ['jump', 20, 24], ['final', 60, 24]];
/** place on the stage, camera, pictures */
const DRIVE = [[10, 'cockpit', 40], [180, 'chase', 60], [470, 'cockpit', 60], [560, 'trackside', 60], [700, 'chase', 60], [850, 'bonnet', 60], [1130, 'cockpit', 60], [1200, 'trackside', 60], [1255, 'chase', 60], [1480, 'cockpit', 90]], RACE = [[10, 'cockpit', 40], [560, 'chase', 60], [1200, 'cockpit', 60]];

/** Runs in the page: stops the loop, puts the clock in our hands and says how to begin anew. */
const hold = async () => {
  const A = window.__app, S = A.scene, R = S.R, part = n => S.parts.get(n); A.tick = () => {}; cancelAnimationFrame(A.raf); await S.done(); let now = 1e6; performance.now = () => now;
  const { Game } = await import(new URL('src/game/game.ts', location.href.split('?')[0]).href); A.race = null; A.game = new Game(A.track, null, A.settings); A.game.counts = false; A.p.step = 60;
  window.__fresh = weather => { A.time = 0; A.pictures = 0; now += 1e5; R.frame = 0; R.reset = true; if (part('probes')) part('probes').count = 0; part('fx')?.reset(); part('props')?.reset(); part('outside')?.reset(); part('rain')?.restart(weather.rain, 0); };
  window.__next = async draw => { now += 1000 / 60; draw(now); await S.done(); };
};
async function take(out) {
  fs.mkdirSync(out, { recursive: true }); const only = (o.only || 'solo,race').split(','), more = o.more ? '&' + o.more : '', B = await openBrowser({ w, h, timeout: 600000 }), t0 = Date.now(); let bad = 0;
  const keep = async (p, name) => { const d = await p.evaluate(() => window.__dump('frame')); fs.writeFileSync(path.join(out, name + '.bin'), Buffer.from(d.data, 'base64')); await p.screenshot({ path: path.join(out, name + '.png') }); console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s  ${name}`); };
  const page = async url => { const { page: p, log } = await openPage(B.browser, `${url}&w=${w}&h=${h}${more}`, { w, h, quiet: true, base: o.base, limit: 300 }); if (log.length) { console.log(log.join('\n')); bad++; } const gone = await p.evaluate(() => window.__app.scene.missing); if (gone.length) { console.log('parts are missing:', gone.join(' ')); bad++; } await p.evaluate(hold); return p; };
  const drive = async (p, kind, list) => { const at = {}; for (const [s, cam, n] of list) { at[`${kind}_${s}_${cam}`] = await p.evaluate(async (s, cam, n, two) => { const A = window.__app, G = A.game; G.camera = cam; G.demo(s); window.__fresh(G.weather); for (let k = 0; k < n; k++) { if (two) A.pretend(G.car, 1); await window.__next(t => A.drawGame(t)); } const c = G.car; return { s: c.s, d: c.d, x: c.x, y: c.y, z: c.z, speed: c.speed, rpm: c.rpm, gear: c.gear, time: G.hud.time }; }, s, cam, n, kind === 'race'); await keep(p, `${kind}_${s}_${cam}`); } fs.writeFileSync(path.join(out, kind + '.json'), JSON.stringify(at, null, 1)); };
  try {
    if (only.includes('solo')) {
      const p = await page('/?film=150'); for (const [shot, f, n] of FILM) { await p.evaluate(async (shot, f, n) => { const A = window.__app; if (A.film.name !== shot) A.film = new A.film.constructor(A.track, shot); A.p.film = f; A.p.frames = 1e9; A.film.set(f); window.__fresh(A.film.weather); for (let k = 0; k < n; k++) await window.__next(t => A.drawFilm(t)); }, shot, f, n); await keep(p, `film_${shot}_${f}`); }
      await p.evaluate(() => { window.__app.film = null; }); await drive(p, 'drive', DRIVE); await p.close();
    }
    if (only.includes('race')) { const p = await page('/?race=test&film=150'); await drive(p, 'race', RACE); await p.close(); }
  } finally { await B.close(); } return bad;
}

const half = v => { const e = v >> 10 & 31, m = v & 1023, k = e === 31 ? 65504 : e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24; return v & 32768 ? -k : k; };
/** the pixels of a PNG as Chrome writes it: 8 bits, RGB or RGBA, not interlaced */
function png(file) {
  const f = fs.readFileSync(file), W = f.readUInt32BE(16), H = f.readUInt32BE(20), n = f[25] === 6 ? 4 : 3, parts = []; for (let i = 8; i < f.length;) { const l = f.readUInt32BE(i); if (f.toString('latin1', i + 4, i + 8) === 'IDAT') parts.push(f.subarray(i + 8, i + 8 + l)); i += l + 12; }
  const d = inflateSync(Buffer.concat(parts)), row = W * n, q = new Uint8Array(row * H); for (let y = 0; y < H; y++) { const t = d[y * (row + 1)]; for (let x = 0; x < row; x++) { const i = y * row + x, A = x >= n ? q[i - n] : 0, U = y ? q[i - row] : 0, C = y && x >= n ? q[i - row - n] : 0, g = A + U - C, pa = Math.abs(g - A), pb = Math.abs(g - U), pc = Math.abs(g - C); q[i] = d[y * (row + 1) + 1 + x] + [0, A, U, A + U >> 1, pa <= pb && pa <= pc ? A : pb <= pc ? U : C][t]; } } return q;
}
const words = f => { const b = fs.readFileSync(f); return new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
/** share of the pixels that differ, mean and largest relative difference of the light; the same for the window in steps of 255 */
function measure(A, B, n) {
  const p = words(path.join(A, n + '.bin')), q = words(path.join(B, n + '.bin')); if (p.length !== q.length) return null; const N = p.length / 4; let differ = 0, sum = 0, top = 0, seen = 0, steps = 0, max = 0;
  for (let i = 0; i < p.length; i += 4) { let r = 0; for (let k = 0; k < 3; k++) if (p[i + k] !== q[i + k]) { const x = half(p[i + k]), y = half(q[i + k]); r = Math.max(r, Math.abs(x - y) / Math.max(Math.abs(x), Math.abs(y), .001)); } if (r) differ++; sum += r; top = Math.max(top, r); }
  const x = png(path.join(A, n + '.png')), y = png(path.join(B, n + '.png')), step = x.length / N; for (let i = 0; i < x.length; i += step) { let r = 0; for (let k = 0; k < step; k++) r = Math.max(r, Math.abs(x[i + k] - y[i + k])); if (r) seen++; steps += r; max = Math.max(max, r); }
  return { differ: 100 * differ / N, mean: 100 * sum / N, top: 100 * top, seen: 100 * seen / N, step: steps / N, max };
}
function compare(A, B) {
  const list = d => fs.readdirSync(d).filter(f => f.endsWith('.bin')).map(f => f.slice(0, -4)), names = [...new Set([...list(A), ...list(B)])].sort(); let bad = 0, exact = 0; if (!names.length) { console.log('nothing to compare'); return 1; } console.log(`${'picture'.padEnd(23)}light: pixels, mean, largest difference    window: pixels, mean, largest step of 255${o.noise ? '    noise: light mean, window mean' : ''}`);
  for (const n of names) {
    const m = [A, B].every(d => fs.existsSync(path.join(d, n + '.bin'))) ? measure(A, B, n) : null; if (!m) { console.log(n.padEnd(23), 'is missing or has another size'); bad++; continue; } const z = o.noise ? measure(A, o.noise, n) : null; if (!m.differ && !m.seen) exact++;
    const wrong = z ? m.mean > 2 * z.mean + .001 || m.step > 2 * z.step + .001 : m.differ > 0 || m.seen > 0; if (wrong) bad++;
    console.log(`${n.padEnd(23)}${m.differ.toFixed(3).padStart(7)} %  ${m.mean.toFixed(4)} %  ${m.top.toFixed(1).padStart(5)} %          ${m.seen.toFixed(3).padStart(7)} %  ${m.step.toFixed(4)}  ${String(m.max).padStart(3)}${z ? `                    ${z.mean.toFixed(4)} %  ${z.step.toFixed(4)}` : ''}${wrong ? '   DIFFERS' : ''}`);
  }
  const D = d => Object.assign({}, ...['drive', 'race'].map(k => { try { return JSON.parse(fs.readFileSync(path.join(d, k + '.json'), 'utf8')); } catch { return {}; } })), x = D(A), y = D(B); let cars = 0; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (JSON.stringify(x[k]) === JSON.stringify(y[k])) cars++; else { bad++; console.log(`${k}: the car is somewhere else\n  ${JSON.stringify(x[k])}\n  ${JSON.stringify(y[k])}`); }
  console.log(`${names.length} pictures, ${exact} the same to the last bit; ${cars} drives the same to the last bit; ${bad ? bad + ' DIFFER' : 'all good'}`); return bad;
}

const bad = what === 'take' && a ? await take(a) : what === 'compare' && b ? compare(a, b) : (console.log('node tools/same.mjs take DIR | compare DIR DIR'), 1);
process.exit(bad ? 1 : 0);
