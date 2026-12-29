// The generated stages (tools/stages): can they be driven, is the road free, do the wheels feel what the picture shows, do both ends fit their mirror image?
//   npm run stages && node test/stages.test.ts [stage]        without a name: all of them, and Trollvei as the measure, one process each
// @ts-nocheck – runs in Node, and the project does without the types of Node
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
import { STAGE, STAGES } from '../src/content/stages.ts'; import { nameOf, placeOf } from '../src/content/files.ts'; import { parsePack } from '../src/core/pack.ts'; import { Track } from '../src/world/track.ts'; import { endAt, foldS, reflect } from '../src/world/ends.ts';
import { Car } from '../src/physics/car.ts'; import { Ai, paceOn, Plan } from '../src/physics/ai.ts'; import { DT } from '../src/physics/params.ts';

const only = process.argv[2];
if (process.env.RALLY_STAGE !== only || !only) {
  const runs = await Promise.all(STAGES.filter(q => !only || q.id === only).map(q => new Promise(done => { let text = ''; const p = spawn(process.execPath, [import.meta.filename, q.id], { env: { ...process.env, RALLY_STAGE: q.id } }); for (const o of [p.stdout, p.stderr]) o.on('data', b => { text += b; }); p.on('exit', code => done({ text, code })); })));
  for (const r of runs) console.log(r.text); process.exit(runs.some(r => r.code) ? 1 : 0);
}

let bad = 0; const ok = (name: string, good: boolean, info = '') => { console.log(good ? '  ok  ' : ' FAIL ', name.padEnd(52), info); if (!good) bad++; };
const root = path.join(import.meta.dirname, '../public/assets/'), read = (name: string) => parsePack(new Uint8Array(fs.readFileSync(root + placeOf(name))), name), film = STAGE.film, track = await Track.from(read('stage/track.pack'), film ? read('stage/run.pack') : undefined), T = await read('stage/track.pack').all('x', 'y', 'z', 'head', 'k'), last = T.x.length - 1;
console.log(`${STAGE.texts.name}, ${track.ground}: ${track.length} m, ${track.solids.length} hard things`);
/** the stage as it was measured, without the gravel or snow on it */ const bare = (s: number, d: number) => track.height(s, d) - track.relief(s, d).firm;
const o = { s: 0, d: 0 }, at = { x: 0, y: 0, z: 0 };

// ---- entry and files belong together
{ const q = STAGE.planes[1], h = T.head[last], e = Math.hypot(q.x - T.x[last], q.y - T.y[last]) + Math.abs(q.tx - Math.sin(h)) + Math.abs(q.ty - Math.cos(h)); ok('the mirror of the entry stands at the end of the road', e < 2e-3 && track.length === STAGE.length, `${(e * 1000).toFixed(2)} mm`); }
if (!film) { const made = ['track', 'light', 'land', 'road', 'props', 'scatter', 'litter'].map(f => `stage/${f}.pack`).concat('stage/ground_light.avif', 'stage/tex.json', 'stage/props_base.avif', 'sun/sun.pack', 'sun/sun_ground.png', 'sun/sun_volume.png', 'sky/sky.pack').filter(f => STAGE.assets.sun !== 'sun' || !f.startsWith('sun/')), lost = made.filter(f => !fs.existsSync(root + placeOf(f)) || nameOf(placeOf(f)) !== f); ok('every file is there and is found again by its name', !lost.length, lost.join(', '));
  const sun = read('sun/sun.pack').meta.suns, far = Math.max(...STAGE.suns.map(q => Math.min(...sun.map(p => Math.hypot(q.azimuth - p.azimuth, q.elevation - p.elevation))))), shines = STAGE.weather.sun.some(q => q[1] > 0); ok('the sun of the entry is the one with the shadows', !shines || far < .01, shines ? `${far.toFixed(2)} degrees` : 'no sun'); }

// ---- the computer drives
{ const c = new Car(track), ai = new Ai(c, new Plan(track, paceOn(track.ground))); c.place(STAGE.start, 0); let out = -9, where = 0, t = 0, hits = 0, fast = 0, finish = 0; c.events.length = 0;
  for (let i = 0; i < 240 / DT && c.s < STAGE.finish + 40; i++) { c.step(ai.step(DT)); t += DT; for (const e of c.events.splice(0)) if (e.type === 'hit') hits++; const q = track.sample(c.s), over = Math.abs(c.d) + c.p.halfW - (c.d < 0 ? q.edgeL : q.edgeR); if (over > out) { out = over; where = c.s; } fast = Math.max(fast, c.speed); if (!finish && c.s >= STAGE.finish) finish = t; }
  ok('the computer reaches the finish', finish > 0, `${finish.toFixed(1)} s, up to ${(fast * 3.6).toFixed(0)} km/h`); ok('it stays on the road', out < .35 && !hits, `side of the car ${out < 0 ? `${(-out).toFixed(2)} m inside` : `${out.toFixed(2)} m over`} the edge at ${where.toFixed(0)} m, ${hits} hits`); }

// ---- nothing stands on the road
{ let on = 0, near = 9, s = 0; for (const q of track.solids) { track.project(q.x, q.y, NaN, o); const c = track.sample(o.s), free = Math.abs(o.d) - q.r - (o.d < 0 ? c.edgeL : c.edgeR); if (free < near) { near = free; s = o.s; } if (free < .25) on++; } ok('nothing hard stands on the road', !on, `nearest ${near.toFixed(2)} m from the edge, at ${s.toFixed(0)} m`);
  const p = read('stage/scatter.pack'), b = await p.bytes('inst'), F = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4), tall = /spruce|pine|birch|rowan|shrub|sapling|boulder|stump|log|root|fern|bracken|heather/; let grown = 0, count = 0, odd = 0, sum = 0; const lift: number[] = [];
  for (const c of p.meta.classes) for (let i = c.first; i < c.first + c.count; i++) { track.project(F[i * 4], F[i * 4 + 1], NaN, o); if (o.s < 0 || o.s > STAGE.length) continue; const q = track.sample(o.s); if (tall.test(c.name) && Math.abs(o.d) < (o.d < 0 ? q.edgeL : q.edgeR) + .05) grown++; if (/^(spruce|pine|birch|young|small)/.test(c.name) && Math.abs(o.d) < 22) lift.push(F[i * 4 + 2] - bare(o.s, o.d)); count++; }
  lift.sort((a, b) => a - b); const e = [.002, .998].map(q => lift[Math.floor(q * lift.length)]); ok('no plant grows on it', !grown, `${grown} of ${count}`); ok('the trees stand on the ground', e[0] > -1.2 && e[1] < .6, `${e.map(x => x.toFixed(2)).join(' … ')} m`); }

// ---- the wheels feel the ground that the picture shows
{ const p = read('stage/road.pack'), vb = await p.bytes('vb'), v = new DataView(vb.buffer, vb.byteOffset), c = await p.get('chunks'), k = p.meta.scale / 32767, stride = p.entries.vb.shape[1], e: number[] = []; for (let i = 0; i < vb.length / stride; i += 7) { const b = i * stride, n = Math.floor(i / 8181), d = v.getFloat32(b + 12, true), s = v.getFloat32(b + 16, true); if (Math.abs(d) < 2.4) e.push(Math.abs(c[n * 8 + 2] + v.getInt16(b + 4, true) * k - bare(s, d))); }
  e.sort((a, b) => a - b); ok('road: picture and wheels', e[Math.floor(e.length * .999)] < .032, `mean ${(e.reduce((a, b) => a + b) / e.length * 1000).toFixed(1)} mm, 99.9 % below ${(e[Math.floor(e.length * .999)] * 1000).toFixed(1)} mm`);
  const l = read('stage/land.pack'), lb = await l.bytes('vb'), w = new DataView(lb.buffer, lb.byteOffset), q = await l.get('chunks'), ib = await l.get('ib'), g: number[] = []; for (let n = 0; n < q.length / 20; n++) if (q[n * 20 + 18] === 0) { const Q = q.subarray(n * 20, n * 20 + 20); for (let i = Q[10]; i < Q[10] + Q[11]; i += 5) { const b = ib[i] * 20; const s = Q[16] + (Q[17] - Q[16]) * w.getUint16(b + 16, true) / 65535, d = w.getInt16(b + 18, true) / 32767 * 160; if (Math.abs(d) > 3.4 && Math.abs(d) < 12) g.push(Math.abs(Q[2] + w.getInt16(b + 4, true) * Q[3] / 32767 - bare(s, d))); } }
  g.sort((a, b) => a - b); ok('verge: picture and wheels', g[Math.floor(g.length * .99)] < .08, `mean ${(g.reduce((a, b) => a + b) / g.length * 1000).toFixed(1)} mm, 99 % below ${(g[Math.floor(g.length * .99)] * 1000).toFixed(1)} mm`); }

// ---- both ends fit their mirror image
{ let bend = 0, rise = 0, step = 0; for (let i = 0; i < 80; i++) bend = Math.max(bend, Math.abs(T.k[i]), Math.abs(T.k[last - i])); rise = Math.max(Math.abs(T.z[8] - T.z[0]), Math.abs(T.z[last] - T.z[last - 8])) / 2; ok('straight and level at both ends', bend < 5e-4 && rise < .01, `radius over ${(1 / Math.max(bend, 1e-9)).toFixed(0)} m, slope ${(rise * 100).toFixed(2)} %`);
  for (const s of [0, STAGE.length]) for (let d = -60; d <= 60; d += .5) { const a = track.height(s === 0 ? .05 : s - .05, d), b = track.height(s === 0 ? -.05 : s + .05, d); step = Math.max(step, Math.abs(a - b)); } ok('no step where the mirror begins', step < .01, `${(step * 1000).toFixed(1)} mm`);
  let wrong = 0, lone = 0, images = 0; const all = new Map<string, number>(), key = (x: number, y: number) => `${Math.round(x * 5)} ${Math.round(y * 5)}`; for (const q of track.solids) all.set(key(q.x, q.y), 1); for (const q of track.solids) { const end = endAt(q.x, q.y); if (!end) continue; images++; const p = reflect(end, { x: q.x, y: q.y }); if (endAt(p.x, p.y)) wrong++; let hit = false; for (const a of [-.2, 0, .2]) for (const b of [-.2, 0, .2]) hit ||= all.has(key(p.x + a, p.y + b)); if (!hit) lone++; } ok('hard things behind the ends have their originals', !wrong && lone < 12, `${images}, ${lone} alone`); }
console.log(bad ? `${bad} FAILED` : 'all right'); process.exit(bad ? 1 : 0);
