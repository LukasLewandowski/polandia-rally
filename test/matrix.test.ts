/** Every car on every stage, on the ground of that stage. The computer driver has to arrive, stay on the road, hit nothing and stay on his wheels; then the cars of a stage must come in an order that makes sense. On gravel and snow also somebody who only presses keys, at 75 % of the pace of the computer at least.
 * node test/matrix.test.ts [car or stage …]     one process per pair, four at a time, about 20 s */
// @ts-nocheck
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { CARS } from '../src/content/cars.ts'; import { STAGES } from '../src/content/stages.ts';

if (process.env.MATRIX) {
  const { STAGE } = await import('../src/content/stages.ts'), { placeOf } = await import('../src/content/files.ts'), { parsePack } = await import('../src/core/pack.ts'), { Track } = await import('../src/world/track.ts'), { Car } = await import('../src/physics/car.ts'), { Ai, paceOn, Plan } = await import('../src/physics/ai.ts'), { DT } = await import('../src/physics/params.ts'), { drive, STYLES } = await import('./physics.drivers.ts');
  const read = name => parsePack(new Uint8Array(fs.readFileSync(path.join(import.meta.dirname, '../public/assets', placeOf(name)))), name), track = await Track.from(read('stage/track.pack'), STAGE.film ? read('stage/run.pack') : undefined), c = new Car(track), p = c.p, plan = new Plan(track, paceOn(track.ground)), ai = new Ai(c, plan), r = { car: process.env.RALLY_CAR, stage: STAGE.id, ground: track.ground, time: 0, top: 0, over: -9, where: 0, hits: 0, hitAt: 0, up: 1, slide: 0, keys: [] };
  c.place(STAGE.start, 0); c.events.length = 0;
  for (let i = 0; i < 180 / DT && c.s < STAGE.finish + 40; i++) {
    c.step(ai.step(DT)); for (const e of c.events.splice(0)) if (e.type === 'hit') { if (!r.hits++) r.hitAt = c.s; }
    const q = track.sample(c.s), over = Math.abs(c.d) + p.halfW - (c.d < 0 ? q.edgeL : q.edgeR); if (over > r.over) { r.over = over; r.where = c.s; }
    r.up = Math.min(r.up, c.R[8]); r.top = Math.max(r.top, c.speed); if (c.speed > 5) r.slide = Math.max(r.slide, Math.abs(Math.atan2(c.sideSpeed, c.speed))); if (!r.time && c.s >= STAGE.finish) r.time = i * DT;
  }
  if (track.ground !== 'tarmac') { const st = STYLES.find(q => q.name === 'careful'); for (const q of [0, 1, 2, 3, 4]) { const k = drive(new Car(track), plan, { ...st, pace: .86, delay: st.delay * (1 + .15 * Math.sin(q * 7)), sight: st.sight * (1 + .08 * Math.cos(q * 5)) }, undefined, undefined, STAGE.start, STAGE.finish); r.keys.push({ done: k.done, time: k.time, resets: k.resets, spins: k.spins, hits: k.hits, where: k.where.slice(0, 4) }); } }
  console.log(JSON.stringify(r)); process.exit(0);
}

const want = process.argv.slice(2), pairs = STAGES.flatMap(s => CARS.map(c => [s, c])).filter(([s, c]) => !want.length || want.includes(s.id) || want.includes(c.id)), R = [], n = (x, k = 1) => x.toFixed(k); let bad = 0, at = 0;
const ok = (good, text) => { if (!good) bad++; console.log(`${good ? '  ok  ' : '  BAD '} ${text}`); };
await Promise.all([0, 1, 2, 3].map(async () => { while (at < pairs.length) { const k = at++, [s, c] = pairs[k]; R[k] = await new Promise(done => { let out = '', err = ''; const p = spawn(process.execPath, [import.meta.filename], { env: { ...process.env, MATRIX: '1', RALLY_STAGE: s.id, RALLY_CAR: c.id } }); p.stdout.on('data', b => { out += b; }); p.stderr.on('data', b => { err += b; }); p.on('exit', () => { try { done(JSON.parse(out)); } catch { done({ car: c.id, stage: s.id, failed: err.slice(0, 400) }); } }); }); } }));
for (const s of STAGES) {
  const L = R.filter(r => r.stage === s.id); if (!L.length) continue; console.log(`${s.texts.name}, ${s.ground}`);
  for (const r of L) {
    if (r.failed !== undefined) { ok(false, `${r.car} ${r.failed}`); continue; }
    const pace = r.keys.length ? r.time / Math.max(...r.keys.map(k => k.time)) : 1, keys = r.keys.every(k => k.done && !k.resets) && pace >= .75;
    ok(r.time > 0 && r.over < .35 && !r.hits && r.up > .5 && keys, `${r.car.padEnd(8)} ${r.time ? n(r.time).padStart(6) : '     –'} s  ${n(r.top * 3.6, 0).padStart(4)} km/h   ${n(-r.over, 2).padStart(5)} m inside the edge (${n(r.where, 0)})  ${r.hits} hits${r.hits ? ` from ${n(r.hitAt, 0)}` : ''}  slide ${n(r.slide * 57.3, 0)}°${r.keys.length ? `   keys ${n(pace * 100, 0)} %, spins ${r.keys.map(k => k.spins)}, put back ${r.keys.map(k => k.resets)} ${r.keys.flatMap(k => k.where).join(', ')}` : ''}`);
  }
  // four driven wheels and power win everywhere; only where it is narrow the light REV may keep up with the VARG
  const t = Object.fromEntries(L.map(r => [r.car, r.time || 999])); if (L.length === CARS.length) { const slow = Math.min(t.rev, t.elg); ok(t.jerv < slow && t['varg-r4'] < slow * 1.01 && (s.ground !== 'tarmac' || t.jerv < t['varg-r4']), 'JERV and VARG before REV and ELG, on tarmac the JERV first'); if (s.ground === 'snow') ok(t.rev < t.elg, 'on snow pulling beats pushing: REV before ELG'); }
}
console.log(bad ? `${bad} FAILED` : 'all right'); process.exit(bad ? 1 : 0);
