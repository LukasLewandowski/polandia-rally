/** Proof of the three grounds: tarmac, gravel and snow drive differently, in this order, and tarmac is what it always was. Every line is a measurement with its limits.
 *
 *    node test/grounds.test.ts               everything, about 15 s
 *    node test/grounds.test.ts stop slides   only the parts whose names begin like that
 *
 *  Parts: same dry mud shape look stage stop bends slides people wide */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import fs from 'node:fs';
import { plane, f, deg } from './physics.lib.ts';
import { drive, line, STYLES } from './physics.drivers.ts';
import { MOVES, wide } from './feel.slides.ts';
import { parsePack } from '../src/core/pack.ts';
import { Track, WideTrack, surfacePoint } from '../src/world/track.ts';
import { GROUNDS as ALL, groundOf, surfaceOf } from '../src/world/grounds.ts';
import { narrow } from '../src/world/wide.ts';
import { Car, newControls } from '../src/physics/car.ts';
import { Driver, newInput } from '../src/physics/driver.ts';
import { Ai, paceOn, Plan } from '../src/physics/ai.ts';
import { CAR, carOn, DT, G, HZ } from '../src/physics/params.ts';
import { STAGE } from '../src/content/stages.ts';
import { FINISH, START } from '../src/game/stage.ts';
import { fingerprint } from '../src/game/record.ts';
import { fxCode, groundCode, plantCode, propsCode, sheetOf } from '../src/render/ground_code.ts';
import { shapeLand, shapeRoad } from '../src/render/shape.ts';

/** the three that differ much, in the order of their grip; 'dry' is tarmac without its water and has a part of its own */ const GROUNDS = ['tarmac', 'gravel', 'snow'] as const;
const only = process.argv.slice(2), pack = (n: string) => parsePack(new Uint8Array(fs.readFileSync(new URL(`../public/assets/stage/${n}.pack`, import.meta.url)))), make = await Track.prepare(pack('track'), pack('run')), T = Object.fromEntries(ALL.map(g => [g, make(Track, g)]));
const KEYS = { analogSteer: false, analogPedals: false, help: .5, gearbox: 'auto' as const }; let bad = 0, count = 0;
const ok = (name: string, good: boolean, info: any = '') => { count++; if (!good) bad++; console.log(`${good ? '  ok  ' : ' FAIL '} ${name.padEnd(62)} ${info}`); };
const range = (name: string, x: number, a: number, b: number, unit = '', n = 2) => ok(name, x >= a && x <= b, `${f(x, n, 8)} ${unit.padEnd(5)} (${a} … ${b})`);
/** Three numbers in the order tarmac, gravel, snow; each step at least by the share `least`. */
const order = (name: string, v: number[], up: boolean, unit: string, n = 2, least = .05) => ok(name, up ? v[1] > v[0] * (1 + least) && v[2] > v[1] * (1 + least) : v[1] < v[0] * (1 - least) && v[2] < v[1] * (1 - least), v.map(x => x.toFixed(n)).join(up ? ' < ' : ' > ') + ' ' + unit);
const part = async (name: string, what: string, fn: () => void) => { if (only.length && !only.some(o => name.startsWith(o))) return; console.log(`\n${name}: ${what}`); await fn(); };
/** An endless plane of a ground: between the worn tracks and the loose stuff beside them. */
const flat = (g: string, make = plane) => { const P = make(); if (g !== 'tarmac') P.ground = (s, d, o) => { o.dirt = .35; }; return P; };
const slideOf = (c: Car) => deg(Math.atan2(-c.sideSpeed, Math.max(c.speed, .5)));

// ------------------------------------------------------------------------------------------------------------------------
await part('same', 'tarmac is what it was before there were other grounds', () => {
  ok('fingerprint of Trollvei', fingerprint(T.tarmac) === 211, fingerprint(T.tarmac)); const p = GROUNDS.map(g => fingerprint(T[g])); ok('every ground has a fingerprint of its own', new Set(p).size === 3, p.join(', '));
  ok('without a word the stage is tarmac', make(Track).ground === STAGE.ground && carOn(undefined) === CAR && groundOf('ice') === null); let most = 0; for (let s = 3; s < 1600; s += 7.3) for (let d = -5; d < 5; d += .37) { const l = T.tarmac.relief(s, d); most = Math.max(most, Math.abs(l.seen), Math.abs(l.firm)); } ok('nothing lies on it', most === 0);
});

await part('dry', 'tarmac without its water', () => {
  let step = 0, wet = 0, other = 0; const a = surfacePoint(), b = surfacePoint(); for (let s = 3; s < 1600; s += 7.3) for (let d = -5; d < 5; d += .37) { step = Math.max(step, Math.abs(T.dry.height(s, d) - T.tarmac.height(s, d))); T.dry.surface(s, d, a); T.tarmac.surface(s, d, b); wet = Math.max(wet, a.water); other = Math.max(other, Math.abs(a.dirt - b.dirt), Math.abs(a.soft - b.soft), Math.abs(a.patch - b.patch)); }
  ok('the same road', step === 0 && other === 0); ok('no water on it', wet === 0); ok('a fingerprint of its own', fingerprint(T.dry) !== fingerprint(T.tarmac), fingerprint(T.dry));
  const run = g => { const c = new Car(T[g]), ai = new Ai(c, new Plan(T[g], paceOn(g))); c.place(START, 0); while (c.s < FINISH && c.t < 150) c.step(ai.step()); return { t: c.t, hits: c.events.filter(e => e.type === 'hit').length }; }, x = run('dry'), y = run('tarmac'); ok('the computer is faster than in the wet and hits nothing', x.t < y.t && !x.hits, `${x.t.toFixed(1)} s, wet ${y.t.toFixed(1)} s`);
  const stop = g => { const c = new Car(plane(), carOn(g)), d = new Driver(c), i = newInput(); c.place(0, 0, 0, 100 / 3.6); i.brake = 1; for (let n = 0; c.speed > .2 && n < HZ * 25; n++) c.step(d.step(i, KEYS)); return c.pos[1]; }; range('100 to 0 km/h against the wet', stop('dry') / stop('tarmac'), .85, .97);
});

await part('mud', 'gravel that has gone soft', () => {
  const o = surfacePoint(); let deep = 0, water = 0, n = 0, rut = 0, g = 0; for (let s = 20; s < 1580; s += 2.3) { const P = T.mud.sample(s); for (const side of [-1, 1]) for (let q = .7; q <= .86; q += .04) { rut -= T.mud.relief(s, P.lineD + side * q).seen; g -= T.gravel.relief(s, P.lineD + side * q).seen; n++; } for (let d = -2; d < 2; d += .13) { const w = T.mud.surface(s, d, o).water; if (w > 0) water++; deep = Math.max(deep, w); } }
  range('depth of the tracks', rut / n * 100, 4, 10, 'cm', 1); ok('deeper than in gravel', rut > g * 1.4); ok('water stands in it, never so deep that the car swims', water > 0 && deep <= .015, `${(deep * 1000).toFixed(0)} mm`);
  const run = g => { const c = new Car(T[g]), ai = new Ai(c, new Plan(T[g], paceOn(g))); c.place(START, 0); while (c.s < FINISH && c.t < 150) c.step(ai.step()); return { t: c.t, hits: c.events.filter(e => e.type === 'hit').length }; }, t = ['gravel', 'mud', 'snow'].map(run); ok('the computer: slower than on gravel, faster than on snow, no hit', t[0].t < t[1].t && t[1].t < t[2].t && t.every(r => !r.hits), t.map(r => r.t.toFixed(1)).join(' < ') + ' s');
  const stop = g => { const c = new Car(flat(g), carOn(g)), d = new Driver(c), i = newInput(); c.place(0, 0, 0, 100 / 3.6); i.brake = 1; for (let n = 0; c.speed > .2 && n < HZ * 25; n++) c.step(d.step(i, KEYS)); return c.pos[1]; }; order('100 to 0 km/h: gravel, mud, snow', ['gravel', 'mud', 'snow'].map(stop), true, 'm', 1);
  ok('five grounds, five fingerprints', new Set(ALL.map(g => fingerprint(T[g]))).size === ALL.length);
});

await part('shape', 'what lies on the measured road', () => {
  const mean = (g, pick, x0, x1, by) => { let a = 0, n = 0; for (let s = 20; s < 1580; s += 2.3) { const P = T[g].sample(s); for (let q = x0; q <= x1; q += .05) for (const side of [-1, 1]) { const d = by === 'line' ? P.lineD + side * q : side * ((side < 0 ? P.edgeL : P.edgeR) + q); a += pick(T[g], s, d); n++; } } return a / n; }, seen = (t, s, d) => t.relief(s, d).seen * 100, o = surfacePoint(), look = k => (t, s, d) => t.surface(s, d, o)[k];
  range('gravel: depth of the worn tracks under the ridge', mean('gravel', seen, 0, .1, 'line') - mean('gravel', seen, .7, .86, 'line'), 4, 11, 'cm', 1); range('  height of the berms', mean('gravel', seen, .05, .2, 'edge'), 5, 14, 'cm', 1);
  range('  loose stones in the tracks', mean('gravel', look('dirt'), .7, .86, 'line'), 0, .2); range('  between them', mean('gravel', look('dirt'), 0, .1, 'line'), .7, 1); let wet = 0, dry = 0, holes = 0; for (let s = 20; s < 1580; s += .7) { const P = T.gravel.sample(s); for (let d = -2; d < 2; d += .13) { const w = T.gravel.surface(s, d, o).water, b = T.tarmac.surface(s, d, o).water; if (w > 0) { wet++; if (b <= 0) dry++; } if (b > 0) holes++; } } ok('  water stands only where the road is hollow', wet > 20 && dry === 0, `${wet} places, on tarmac ${holes}`);
  range('snow: height of the banks over the road', mean('snow', seen, .35, .5, 'edge') - mean('snow', seen, .7, .86, 'line'), 25, 60, 'cm', 1); range('  snow on the land', mean('snow', seen, 5, 9, 'edge'), 8, 25, 'cm', 1); range('  loose snow in the tracks', mean('snow', look('dirt'), .7, .86, 'line'), 0, .15); let rain = 0; for (let s = 5; s < 1600; s += 1.1) for (let d = -4; d < 4; d += .5) rain = Math.max(rain, T.snow.surface(s, d, o).water); ok('  no water anywhere', rain === 0);
  // steps in the ground would throw the car about
  for (const g of ['gravel', 'snow']) { let step = 0; for (let s = 20; s < 1580; s += 5.7) { let z = NaN; for (let d = -9; d < 9; d += .02) { const h = T[g].relief(s, d).firm; if (z === z) step = Math.max(step, Math.abs(h - z) / .02); z = h; } } range(`${g}: steepest place across the road`, step, .1, 1.1, 'm/m'); }
});

await part('look', 'what the graphics card gets', async () => {
  const text = (n: string) => fs.readFileSync(new URL(`../src/render/wgsl/${n}.wgsl`, import.meta.url), 'utf8'), all = { common: text('road_common'), road: text('road'), land: text('land'), snow: text('snow'), roadSnow: text('road_snow'), landSnow: text('land_snow'), roadGravel: text('road_gravel') }, plants = text('scatter_shade'), props = text('props');
  ok('tarmac: every shader text is the one it was, letter for letter', groundCode('tarmac', all).join('\n') === [all.common, all.road, all.land].join('\n') && plantCode('tarmac', plants) === plants && propsCode('tarmac', props) === props);
  { const s = { ground: 'gravel' as const, texts: { surface: 'Forest road' } }; ok('menu: the words of the stage on its own ground, else those of the ground', surfaceOf('gravel', s) === 'Forest road' && surfaceOf('snow', s) === 'Packed snow' && surfaceOf('tarmac', s) === 'Wet tarmac'); }
  const fx = Object.fromEntries(['birth', 'move', 'draw', 'rain'].map(n => [n, fs.readFileSync(`src/fx/${n}.wgsl`, 'utf8')]));
  ok('particles: tarmac keeps its texts, gravel and snow change all but the rain on gravel', fxCode('tarmac', fx) === fx && ['birth', 'move', 'draw', 'rain'].every(n => fxCode('snow', fx)[n] !== fx[n] && (fxCode('gravel', fx)[n] === fx[n]) === (n === 'rain')));
  for (const g of ['gravel', 'snow']) { const t = groundCode(g, all).join('\n'), once = ['road_ground', 'road_simple', 'land_ground', 'land_color', 'road_fs', 'road_far', 'land_fs', 'land_far'].map(n => t.split(`fn ${n}(`).length - 1); ok(`${g}: every part of the shader is there once`, once.every(n => n === 1), once.join(' ')); plantCode(g, plants); propsCode(g, props); }
  { const t = groundCode('dry', all).join('\n'), once = ['road_ground', 'road_simple', 'land_ground', 'land_color'].map(n => t.split(`fn ${n}(`).length - 1); ok('dry: only the road changes, every part is there once', once.every(n => n === 1) && t !== groundCode('tarmac', all).join('\n') && t.includes(all.land) && t.includes(all.common)); }
  { const t = groundCode('mud', all).join('\n'), once = ['road_ground', 'road_simple', 'land_ground', 'land_color', 'road_fs', 'road_far'].map(n => t.split(`fn ${n}(`).length - 1); ok('mud: every part of the shader is there once', once.every(n => n === 1) && t !== groundCode('gravel', all).join('\n')); const sheet = fs.readFileSync('src/fx/sheet.wgsl', 'utf8'); ok('mud: brown water, and only there', sheetOf('mud', sheet) !== sheet && sheetOf('gravel', sheet) === sheet); fxCode('mud', fx); }
  // Firefox: "Function 'road_ground' is invalid". Chrome takes it, so nobody noticed that the road was missing there
  for (const g of ['gravel', 'mud']) { const t = groundCode(g, all).join('\n'), a = t.indexOf('fn road_ground('), bad = t.slice(a, t.indexOf('\n}\n', a)).match(/\blet \w+ = vec[234]f?\([-\d., ]+\);/g) ?? []; ok(`${g}: vectors of plain numbers are const, for Firefox`, !bad.length, bad.join(' ')); }
  // road.pack as it goes to the graphics card
  for (const g of ['gravel', 'snow']) {
    const p = pack('road'), vb = await p.bytes('vb'), c = await p.get('chunks'), m = p.meta, k = m.scale / 32767, N = m.rows * m.cols, was = new DataView(vb.slice().buffer), v = new DataView(vb.buffer, vb.byteOffset), t0 = performance.now(); shapeRoad(vb, m.scale, m.rows, m.cols, T[g], () => 0); const road = performance.now() - t0; let seam = 0, far = 0;
    for (let n = 0; n + 1 < c.length / 8; n++) for (let q = 0; q < m.cols; q++) { const a = ((n + 1) * N - m.cols + q) * 36 + 4, b = (n + 1) * N * 36 + q * 36 + 4; seam = Math.max(seam, Math.abs(c[n * 8 + 2] + v.getInt16(a, true) * k - c[n * 8 + 10] - v.getInt16(b, true) * k)); }
    for (let i = 0; i < vb.length; i += 36 * 97) { const s = v.getFloat32(i + 16, true), d = v.getFloat32(i + 12, true), up = (v.getInt16(i + 4, true) - was.getInt16(i + 4, true)) * k, r = T[g].relief(s, d); far = Math.max(far, Math.abs(up - r.seen)); }
    ok(`${g}: no gap between the pieces of the road`, seam < .002, `${(seam * 1000).toFixed(1)} mm`); ok(`${g}: the picture shows the relief of the wheels`, far < .001, `${(far * 1000).toFixed(1)} mm apart, ${road.toFixed(0)} ms while loading`);
    const l = pack('land'), lv = await l.bytes('vb'), li = await l.bytes('ib'), lc = await l.get('chunks'), old = new DataView(lv.slice().buffer), w = new DataView(lv.buffer, lv.byteOffset); shapeLand(lv, new Uint32Array(li.buffer, li.byteOffset, li.byteLength / 4), lc, T[g]); let full = 0, up = 0, n = 0; for (let i = 4; i < lv.length; i += 20 * 31) { const z = w.getInt16(i, true); if (Math.abs(z) === 32767) full++; if (z > old.getInt16(i, true)) up++; n++; }
    ok(`${g}: the land ${g === 'snow' ? 'is covered everywhere' : 'stays as it is but for the berms'}`, !full && (g === 'snow' ? up / n > .99 : up / n < .3), `${(100 * up / n).toFixed(1)} % of it higher`);
  }
});

await part('stage', 'the computer driver on Trollvei', () => {
  const time = GROUNDS.map(g => { const c = new Car(T[g]), plan = new Plan(T[g], paceOn(g)), ai = new Ai(c, plan); let miss = 0, tail = 0; c.place(START, 0); while (c.s < FINISH && c.t < 150) { c.step(ai.step()); miss = Math.max(miss, Math.abs(c.d - plan.offset(c.s))); if (c.speed > 6) tail = Math.max(tail, Math.abs(slideOf(c))); } const hits = c.events.filter(e => e.type === 'hit').length; ok(`${g}: arrives, hits nothing, stays on his line`, c.s >= FINISH && !hits && miss < 1, `${c.t.toFixed(1)} s, ${miss.toFixed(2)} m from the line, slide ${tail.toFixed(0)}°`); return c.t; }); order('time for the stage', time, true, 's', 1);
});

await part('stop', '100 – 0 km/h on a level road', () => {
  const stop = (g, help, analog) => { const c = new Car(flat(g), carOn(g)), d = new Driver(c), i = newInput(); c.place(0, 0, 0, 100 / 3.6); i.brake = 1; for (let n = 0; c.speed > .2 && n < HZ * 25; n++) c.step(d.step(i, { ...KEYS, help, analogPedals: analog })); return { way: c.pos[1], side: Math.abs(c.pos[0]) }; };
  const keys = GROUNDS.map(g => stop(g, .5, false)), lock = GROUNDS.map(g => stop(g, 0, true)); order('with the brake key', keys.map(r => r.way), true, 'm', 1, .15); order('pedal to the floor without help: the wheels lock', lock.map(r => r.way), true, 'm', 1); ok('the car stays in its lane', Math.max(...keys.map(r => r.side)) < .6);
  const gain = k => lock[k].way / keys[k].way; ok('gravel digs in: locked wheels lose less than on tarmac', gain(1) < gain(0) && gain(1) < 1.04, `× ${gain(0).toFixed(3)} on tarmac, × ${gain(1).toFixed(3)} on gravel, × ${gain(2).toFixed(3)} on snow`);
});

await part('bends', 'grip in a steady circle of 50 m, slowly faster until the car leaves it', () => {
  const R = 50, grip = GROUNDS.map(g => { const c = new Car(flat(g), carOn(g)), con = newControls(); let v = 8, steer = 0, e0 = 0, best = 0; c.place(0, 0, 0, v); while (c.t < 50) { v += .5 * DT; const r = Math.hypot(c.pos[0] - R, c.pos[1]) - R, rate = (r - e0) * HZ; e0 = r; steer += (Math.max(-.47, Math.min(.47, 2.46 / R + r * .03 + rate * .04 + (c.rot[2] + c.speed / R) * .15)) - steer) * .05; con.steer = steer; con.throttle = Math.max(0, Math.min(1, (v - c.speed) * .5 + .12)); if (c.drive.rpm > 7000) c.drive.shift(1); c.step(con); if (Math.abs(slideOf(c)) > 16 || r > 3) break; if (r < 1) best = Math.max(best, Math.hypot(c.vel[0], c.vel[1]) ** 2 / (R + r) / G); } return best; });
  order('side acceleration', grip, false, 'g', 2, .15); range('snow has less than half the grip of tarmac', grip[2] / grip[0], .32, .48);
});

await part('slides', 'thrown into a slide on purpose with keys, help .5, at 80 km/h', () => {
  const run = (g, move) => {
    const P = flat(g, wide), c = new Car(P, carOn(g)), d = new Driver(c), i = newInput(), M = MOVES[move]; c.place(0, 0, 0, 80 / 3.6); P.car = c; d.reset(); i.throttle = .25; for (let k = 0; k < HZ * .7; k++) c.step(d.step(i, KEYS)); let most = 0, t5 = -1, t15 = -1, back = -1, over = 0, turn = 0, held = 0;
    for (let k = 0; k < HZ * 6; k++) { const t = k / HZ; i.steer = i.throttle = i.brake = i.handbrake = 0; if (t < M.end) M.keys(t, i); else i.throttle = .6; c.step(d.step(i, KEYS)); const b = slideOf(c); if (t < M.end + .8 && Math.abs(b) > Math.abs(most)) most = b; if (t5 < 0 && Math.abs(b) > 5) t5 = t; if (t15 < 0 && Math.abs(b) > 15) t15 = t; if (Math.abs(b) > 10) held += DT; turn += -c.rot[2] * DT; if (t > M.end) { over = Math.max(over, -b * Math.sign(most)); if (Math.abs(b) > 3) back = -1; else if (back < 0) back = t - M.end; } } return { most: Math.abs(most), grow: 10 / (t15 - t5), back, over, held, spin: Math.abs(most) > 80 || Math.abs(deg(turn)) > 270 };
  };
  const all = Object.keys(MOVES).map(m => ({ m, r: GROUNDS.map(g => run(g, m)) })); for (const { m, r } of all) console.log(`       ${m.padEnd(24)} ${r.map((q, k) => `${GROUNDS[k]} ${q.most.toFixed(0)}°, held ${q.held.toFixed(1)} s, back in ${q.back.toFixed(1)} s`).join('  │  ')}`);
  ok('no throw ends in a spin, on no ground', all.every(q => q.r.every(r => !r.spin))); ok('the tail does not swing over to the other side', all.every(q => q.r.every(r => r.over < 6)), `at most ${Math.max(...all.flatMap(q => q.r.map(r => r.over))).toFixed(1)}°`); ok('a slide can be held: every throw but one gives more than 14°', GROUNDS.every((_, k) => all.filter(q => q.r[k].most > 14).length >= 4));
  const throwIt = GROUNDS.map(g => run(g, 'handbrake .4 s and key')); order('the slide grows more and more slowly (5° to 15°)', throwIt.map(r => r.grow), false, '°/s', 0); order('and takes longer to come back', throwIt.map(r => r.back), true, 's');
  // how the tyres let go: the slip at which they hold best, and what is left far beyond it
  const best = GROUNDS.map(g => { const p = carOn(g), w = g === 'tarmac' ? 0 : .35; return { slip: deg(Math.atan(p.tarmac.peakY * (1 - w) + p.dirt.peakY * w)), shape: p.tarmac.shape * (1 - w) + p.dirt.shape * w }; }), left = b => Math.sin(b.shape * Math.atan(3 * Math.tan(Math.PI / 2 / b.shape))); ok('loose ground holds best at far more slip', best[1].slip > best[0].slip * 1.25 && best[2].slip > best[0].slip * 1.25, best.map(b => b.slip.toFixed(1) + '°').join(', ')); order('grip lost at three times that slip: gentler and gentler', best.map(b => 100 * (1 - left(b))), false, '%', 1);
  const quiet = GROUNDS.map(g => { const P = flat(g, wide), c = new Car(P, carOn(g)), d = new Driver(c), i = newInput(); c.place(0, 0, 0, 25); P.car = c; let most = 0; i.throttle = 1; for (let k = 0; k < HZ * 8; k++) { c.step(d.step(i, KEYS)); most = Math.max(most, Math.abs(slideOf(c))); } return most; }); ok('full throttle straight on: the car does not turn by itself', Math.max(...quiet) < 3, quiet.map(x => x.toFixed(1) + '°').join(', '));
});

await part('people', 'scripted people at the keyboard on gravel and snow', () => {
  for (const g of ['gravel', 'snow']) {
    const plan = new Plan(T[g], paceOn(g)), seven = (name: string) => { const st = STYLES.find(q => q.name === name)!; return [0, 1, 2, 3, 4, 5, 6].map(q => drive(new Car(T[g]), plan, { ...st, delay: st.delay * (1 + .1 * Math.sin(q * 7)), pace: st.pace * (1 + .02 * Math.sin(q * 3)), sight: st.sight * (1 + .06 * Math.cos(q * 5)) }, KEYS)).sort((a, b) => a.time - b.time); };
    const calm = seven('careful'), good = seven('good'), sum = (r, k) => r.reduce((x, q) => x + q[k], 0); console.log('       ' + line(good[3]).slice(0, 150)); ok(`${g}: careful, all seven arrive without a spin or a reset`, calm.every(r => r.done && !r.spins && !r.resets), `${calm[3].time.toFixed(1)} s in the middle`); ok(`${g}: good, all seven arrive, hardly any spin`, good.every(r => r.done) && sum(good, 'spins') <= 3 && sum(good, 'resets') <= 1, `${good[3].time.toFixed(1)} s, ${sum(good, 'spins')} spins, ${sum(good, 'resets')} resets in seven drives`);
  }
});

await part('wide', 'the road of the online races', () => {
  for (const g of ['gravel', 'snow']) { const W = make(WideTrack, g), a = surfacePoint(), b = surfacePoint(); let most = 0, other = 0; for (let s = 30; s < 1580; s += 11.7) for (let d = -6; d < 6; d += .31) { most = Math.max(most, Math.abs(W.height(s, d) - T[g].height(s, narrow(d)))); W.surface(s, d, a); T[g].surface(s, narrow(d), b); other = Math.max(other, Math.abs(a.dirt - b.dirt), Math.abs(a.soft - b.soft), Math.abs(a.water - b.water)); } ok(`${g}: the same ground, stretched`, most < 1e-6 && other < 1e-6); }
  const c = GROUNDS.map(g => fingerprint(make(WideTrack, g))); ok('three fingerprints of its own', new Set([...c, ...GROUNDS.map(g => fingerprint(T[g]))]).size === 6, c.join(', '));
});

console.log(`\n${count - bad} of ${count} fine`); process.exit(bad ? 1 : 0);
