// Pictures of a stage, from the car and from above, all out of one page:  node tools/stages/look.mjs shots/nordskog stage=nordskog [at=60,200,…] [cams=cockpit,above] [w=1280] [h=720] [base=http://localhost:5199]
// above = 26 m over the road and 40 m behind the car. The clock of the page stands in our hands, as in tools/same.mjs: every picture has had the same number of frames.
import fs from 'fs'; import path from 'path'; import { openBrowser, openPage, options } from '../page.mjs';
const o = options(), out = o._[0] || 'shots/stage', w = +(o.w || 1280), h = +(o.h || 720), places = (o.at || '60,210,330,450,575,705,850,1000,1150,1290').split(',').map(Number), cams = (o.cams || 'cockpit,above').split(','); fs.mkdirSync(out, { recursive: true });
const B = await openBrowser({ w, h, timeout: 600000 }), t0 = Date.now(); let bad = 0;
try {
  const { page: p, log } = await openPage(B.browser, `/?s=${places[0]}&ui=0&w=${w}&h=${h}&stage=${o.stage || 'trollvei'}${o.more ? '&' + o.more : ''}`, { w, h, base: o.base, limit: 300, quiet: true }); if (log.length) { console.log(log.join('\n')); bad++; }
  await p.evaluate(async () => { const A = window.__app, S = A.scene; A.tick = () => {}; cancelAnimationFrame(A.raf); await S.done(); let now = 1e6; performance.now = () => now; A.p.step = 60; window.__next = async () => { now += 1000 / 60; A.drawGame(now); await S.done(); }; window.__fresh = weather => { now += 1e5; S.R.frame = 0; S.R.reset = true; S.parts.get('fx')?.reset(); S.parts.get('props')?.reset(); S.parts.get('rain')?.restart(weather.rain, 0); }; });
  for (const s of places) for (const cam of cams) {
    await p.evaluate(async (s, cam) => { const A = window.__app, G = A.game, above = cam === 'above'; G.camera = above ? 'chase' : cam; A.p.out = above ? 180 : null; A.p.dist = 40; A.p.up = 26; G.demo(s); window.__fresh(G.weather); for (let k = 0; k < 30; k++) await window.__next(); }, s, cam);
    await p.screenshot({ path: path.join(out, `${String(s).padStart(4, '0')}_${cam}.jpg`), type: 'jpeg', quality: 92 });
  }
  console.log(`${places.length * cams.length} pictures in ${((Date.now() - t0) / 1000).toFixed(0)} s, missing parts: ${await p.evaluate(() => window.__app.scene.missing.join(' ') || 'none')}`);
} catch (e) { console.log('ERROR', e.stack); bad++; } finally { await B.close(); } process.exit(bad ? 1 : 0);
