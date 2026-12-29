/** The sound of gravel and snow: tarmac stays as it was to the last bit, each ground has a voice of its own, and none is too loud.   node test/grounds.audio.test.ts (about 8 s)
 *
 *   wav=/folder     writes what it measures: slow, fast, slide, outside and with the engine, for each ground, to listen to
 *   base=/folder/of/another/copy/src/audio     the hash of the same drive made by another version of the synthesiser, nothing else */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as controls from '../src/audio/controls.ts';
import { Biquad, BLOCK, design, SR } from '../src/audio/dsp.ts';
import { Pair, share } from '../src/audio/pair.ts';
import { Synth } from '../src/audio/synth.ts';
import { FilmRun } from './audio_film.ts';
import { loadSound, writeWav } from './audio_render.ts';

let bad = 0, all = 0; const ok = (name: string, good: boolean, note: unknown = '') => { all++; if (!good) bad++; console.log(`  ${good ? 'ok  ' : 'BAD '} ${name.padEnd(76)} ${note}`); };
const here = { ...controls, Pair, share, Synth }, data = await loadSound('public/assets/audio/audio.pack'), film = JSON.parse(fs.readFileSync('test/audio_run.json', 'utf8')), base = process.argv.find(a => a.startsWith('base='))?.slice(5);
/** camera to world: at (right, forward, up) of the car, looking where it drives */
const eye = (c, x, y, z) => { const s = Math.sin(c.yaw), q = Math.cos(c.yaw); return [q, -s, 0, 0, 0, 0, 1, 0, -s, -q, 0, 0, c.x + x * q + y * s, c.y - x * s + y * q, c.z + z, 1]; };
/** What the recordings are decoded to depends on the version of ffmpeg, so the hash that is written down here does without them. */
const bare = { ...data, clips: undefined, bangs: undefined };

/** Fourteen seconds of tarmac with everything in it: both cars, seat and outside, cuts, puddles, dirt, moss, slides, locked and spinning wheels, blows, bangs, slow motion. */
function tarmac(kit, data, touch = c => {}) {
  const synth = new kit.Synth(data), pair = new kit.Pair(data), A = new kit.Controls(), B = new kit.Controls(), ea = new kit.Ears(), eb = new kit.Ears(), r1 = new FilmRun(film), r2 = new FilmRun(film), n = Math.ceil(14 * SR / BLOCK), l = new Float32Array(BLOCK), r = new Float32Array(BLOCK), h = createHash('sha256'), solids = [{ type: 'tree' }, { type: 'boulder' }, { type: 'bush' }]; B.other = true; let k = 0, t = 8, clock = 0;
  for (const c of [A, B]) { c.solids = solids; c.volumes = [.8, 1, 1]; c.open = data.arrays.open.data; c.openStep = data.meta.openStep; c.patch = data.arrays.patch.data; touch(c); }
  const extra = [[2, 'hit', .5, -1, -1, 0], [2, 'crunch', .5, -1, -1, 0], [4.5, 'scrape', .8, 1, -1, 1], [5, 'land', .7, 0, -1], [6, 'bang', .6, 0, 2], [6.3, 'splash', .9, -1, 0], [7.1, 'backfire', .7, 0, -1], [7.13, 'backfire', .4, 0, -1], [9, 'crunch', .8, 0, -1, undefined]], change = (a, u, w) => { for (const [i, q] of a.wheels.entries()) { if (u > 3 && u < 5.5) q.slipLat = 7 + i; if (u > 6 && u < 7) q.slipLong = i < 2 ? -14 : 9; if (u > 8 && u < 10) { q.soft = i & 1 ? .8 : .1; q.dirt = .7; } if (u > 10 && u < 11) q.water = .02; } w.rain = u > 11 ? .2 : .8; };
  for (let i = 0; i < n; i++) {
    const now = i * BLOCK / SR; if (now >= k / 60) {
      const slow = now > 12 ? .4 : 1; t += slow / 60; const u = k / 60, a = r1.at(t), mode = u % 5 < 2.5 ? 'cockpit' : u % 5 < 4 ? 'chase' : 'trackside', m = mode === 'cockpit' ? eye(a, -.36, -.3, 1.1) : mode === 'chase' ? eye(a, 0, -5.6, 2) : [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, a.x + 6, a.y + 5, a.z + 1.5, 1], ev = [...r1.events]; for (const [at, type, strength, side, wheel, solid] of extra) if (at > u - 1 / 60 && at <= u) ev.push({ type, t: a.t, strength, side, wheel, solid });
      change(a, u, r1.weather); A.update(a, ev, r1.weather, ea.look(mode, m, a, 1 / 60, r1.wiperPhase), 1 / 60); clock += A.rate / 60; synth.post(A.row, A.events, clock);
      const b = r2.at(t); b.x += 5 * Math.sin(b.yaw); b.y += 5 * Math.cos(b.yaw); change(b, u + 1, r2.weather); B.update(b, r2.events, { ...r2.weather, rain: 0 }, eb.look('free', m, b, 1 / 60, 0), 1 / 60); pair.post(B.row, B.events, clock, mode === 'cockpit' ? 1 : 0, kit.share(eb.view.distance, false)); A.events.length = B.events.length = 0; k++;
    }
    synth.render(l, r); pair.add(l, r); h.update(new Uint8Array(l.buffer)); h.update(new Uint8Array(r.buffer));
  }
  return h.digest('hex').slice(0, 24);
}
if (base) { const q = f => import(path.resolve(base, f)), old = { ...await q('controls.ts'), ...await q('pair.ts'), ...await q('synth.ts') }; console.log(`without recordings ${tarmac(old, bare)}   with recordings ${tarmac(old, data)}`); process.exit(); }
const T0 = performance.now(), hash = tarmac(here, bare); ok('tarmac: the same drive sounds the same to the last bit', hash === '61b891654345f9e1ef9f18c1', hash);

/** Three seconds of the film's drive at one speed, on flat ground, only the tyres and what they throw. Returns the sound in the cabin or beside the car, without its first second. */
function roll(ground, { v = 24, slide = 0, dirt = ground === 'tarmac' ? .03 : .25, out = false, rain = 0, water = 0, only = true, sec = 3 } = {}) {
  const synth = new Synth({ ...bare, ground, meta: { ...bare.meta, gains: { ...bare.meta.gains } } }), C = new controls.Controls(), ears = new controls.Ears(), run = new FilmRun(film), n = Math.ceil(sec * SR / BLOCK), l = new Float32Array(BLOCK), r = new Float32Array(BLOCK), y = new Float32Array(n * BLOCK); C.ground = ground; C.open = data.arrays.open.data; C.openStep = data.meta.openStep; if (only) for (const g of ['engineOut', 'whistle', 'flutter', 'gear', 'wind', 'trim', 'rub', 'tick', 'motor', 'forest', 'oTailOut', 'oIntake', 'oClatter', 'oWhistle', 'oFlutter', 'oGate', 'oGear']) synth.kit.g[g] = 0;
  let k = 0, peak = 0; const t0 = performance.now(); for (let i = 0; i < n; i++) {
    if (i * BLOCK / SR >= k / 60) { const c = run.at(20 + k / 60); c.x = 0; c.y = v * k / 60; c.yaw = 0; c.speed = c.vy = v; c.vx = 0; if ('vf' in c) c.vf = v; for (const w of c.wheels) { w.contact = true; w.load = 2900; w.dirt = dirt; w.soft = 0; w.water = water; w.slipLat = slide; w.slipLong = 0; }
      C.update(c, [], { rain, sun: 0, sunAzimuth: 0, sunElevation: 0, fog: 1, sky: 1 }, ears.look(out ? 'chase' : 'cockpit', out ? eye(c, 0, -5.6, 2) : eye(c, -.36, -.3, 1.1), c, 1 / 60, 0), 1 / 60); C.row[controls.C.speed] = v; synth.post(C.row, [], k / 60); C.events.length = 0; k++; }
    synth.render(l, r); y.set(l, i * BLOCK); for (const x of l) peak = Math.max(peak, Math.abs(x)); }
  return { y: y.subarray(SR), peak, ms: (performance.now() - t0) / sec };
}
const dB = x => 10 * Math.log10(x + 1e-20), power = y => { let q = 0; for (const x of y) q += x * x; return q / y.length; }, loud = q => dB(power(q.y));
/** middle of the spectrum, Hz: as much energy above as below; from the crossings of a first-order high and low pass */
const middle = y => { let lo = 40, hi = 12000; for (let i = 0; i < 12; i++) { const f = Math.sqrt(lo * hi), k = 1 - Math.exp(-2 * Math.PI * f / SR); let a = 0, b = 0, z = 0; for (const x of y) { z += k * (x - z); a += z * z; b += (x - z) * (x - z); } if (b > a) lo = f; else hi = f; } return Math.sqrt(lo * hi); };
/** how grainy: peaks of 5 ms against the mean */
const grain = y => { const p = []; for (let i = 0; i + 240 < y.length; i += 240) p.push(power(y.subarray(i, i + 240))); p.sort((a, b) => a - b); return dB(p[Math.floor(p.length * .97)]) - dB(p[Math.floor(p.length * .5)]); };
const kinds = ['tarmac', 'gravel', 'snow'], S = {}; for (const g of kinds) S[g] = { slow: roll(g, { v: 6 }), fast: roll(g, { v: 24 }), slide: roll(g, { v: 24, slide: 9 }), out: roll(g, { v: 24, out: true }), all: roll(g, { v: 24, only: false }) };
for (const g of kinds) console.log(`       ${g.padEnd(7)}` + Object.entries(S[g]).map(([k, q]) => `${k} ${loud(q).toFixed(1)} dB ${middle(q.y).toFixed(0)} Hz ${grain(q.y).toFixed(1)}`).join(' | '), 'peak', S[g].all.peak.toFixed(2), 'ms per s', S[g].fast.ms.toFixed(0));
const wav = process.argv.find(a => a.startsWith('wav='))?.slice(4); if (wav) { fs.mkdirSync(wav, { recursive: true }); for (const g of kinds) for (const k in S[g]) writeWav(`${wav}/${g}_${k}.wav`, S[g][k].y, S[g][k].y, 16); }
const at = (k, g) => loud(S[g][k]) - loud(S.tarmac[k]);
ok('gravel is louder in the cabin than wet tarmac', at('fast', 'gravel') > 1 && at('fast', 'gravel') < 9, `${at('fast', 'gravel').toFixed(1)} dB`); ok('snow is quieter', at('fast', 'snow') < -1.5 && at('fast', 'snow') > -10, `${at('fast', 'snow').toFixed(1)} dB`);
const highs = q => { const f = [new Biquad(design.hp2(2500)), new Biquad(design.hp2(2500))], y = q.y.slice(); for (const c of f) c.run(y, y, y.length); return dB(power(y)) - loud(q); }, H = Object.fromEntries(kinds.map(g => [g, highs(S[g].fast)])), Q = Object.fromEntries(kinds.map(g => [g, grain(S[g].fast.y)]));
ok('gravel is the grainiest', Q.gravel > Math.max(Q.tarmac, Q.snow) + .5, kinds.map(g => Q[g].toFixed(1)).join(', ') + ' dB'); ok('snow has the fewest highs (over 2.5 kHz)', H.snow < Math.min(H.tarmac, H.gravel) - 3, kinds.map(g => H[g].toFixed(1)).join(', ') + ' dB');
for (const g of ['gravel', 'snow']) { const d = loud(S[g].slide) - loud(S[g].fast); ok(`${g}: a slide is heard`, d > 2 && d < 12, `+${d.toFixed(1)} dB`); ok(`${g}: heard outside, too`, Math.abs(at('out', g)) < 9, `${at('out', g).toFixed(1)} dB against tarmac`); ok(`${g}: with the engine it stays in its bounds`, S[g].all.peak < 1 && Math.abs(at('all', g)) < 3, `${at('all', g).toFixed(1)} dB, peak ${S[g].all.peak.toFixed(2)}`); }
{ const wet = roll('snow', { v: 3, rain: 1 }), dry = roll('snow', { v: 3, rain: 0 }); ok('snow: what falls from the sky makes no sound', Math.abs(loud(wet) - loud(dry)) < .3, `${(loud(wet) - loud(dry)).toFixed(2)} dB`); }
console.log(`\n${all - bad} of ${all} fine, ${((performance.now() - T0) / 1000).toFixed(0)} s`); process.exit(bad ? 1 : 0);
