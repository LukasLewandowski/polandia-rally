/** The choice of stage and car in the menu (src/ui/pick.ts): what the keys do, what the cards say, under which name a best time is looked for, and that every card has its road and its picture.
 *
 *    node test/pick.test.ts */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import fs from 'node:fs'; import path from 'node:path';
import { CARS, MODEL } from '../src/content/cars.ts'; import { runKey, runKeyOf } from '../src/content/keys.ts'; import { STAGE, STAGES } from '../src/content/stages.ts';
import { Pick, bestOf, factsOf } from '../src/ui/pick.ts'; import { FILE, lineOf } from '../tools/roads.ts';

let bad = 0; const ok = (what: string, good: boolean, info: unknown = '') => { console.log(good ? '  ok  ' : ' FAIL ', what, info === '' ? '' : `  ${info}`); if (!good) bad++; };
const keys = (p: Pick, ...n: string[]) => { for (const k of n) p.nav(k); return `${p.row} ${p.stage.id} ${p.car.id}`; }, is = (what: string, got: unknown, want: unknown) => ok(what, got === want, got === want ? '' : `${got}, not ${want}`);

// ---- the keys
{ const S = STAGES, C = CARS, p = new Pick(S, C, S[1], C[2]); is('it begins with what this page drives, on the stages', keys(p), `stage ${S[1].id} ${C[2].id}`); ok('and nothing has to be loaded', p.same);
  is('right: the next stage, the car stays', keys(p, 'right'), `stage ${S[2].id} ${C[2].id}`); ok('now another page is needed', !p.same); is('down: the cars, nothing else changes', keys(p, 'down'), `car ${S[2].id} ${C[2].id}`); is('left: another car', keys(p, 'left'), `car ${S[2].id} ${C[1].id}`);
  is('down again stays there', keys(p, 'down'), `car ${S[2].id} ${C[1].id}`); is('up: back to the stages', keys(p, 'up', 'left'), `stage ${S[1].id} ${C[1].id}`); ok('another car alone needs another page too', !p.same); is('and back to the first choice', keys(p, 'down', 'right'), `car ${S[1].id} ${C[2].id}`); ok('it is the same again', p.same);
  is('stops at the left end', keys(p, 'up', ...Array(9).fill('left')), `stage ${S[0].id} ${C[2].id}`); is('and at the right one', keys(p, ...Array(9).fill('right')), `stage ${S.at(-1).id} ${C[2].id}`); ok('Enter and Esc are not its business', !p.nav('ok') && !p.nav('back')); p.take('car', 0); is('the mouse takes a card and its row', keys(p), `car ${S.at(-1).id} ${C[0].id}`); }
for (const n of [1, 2, 5, 9]) { const S = Array.from({ length: n }, (_, i) => ({ ...STAGES[0], id: 's' + i })), C = Array.from({ length: n }, (_, i) => ({ ...CARS[0], id: 'c' + i })), p = new Pick(S, C, S[0], C[0]); is(`${n} entries: every one can be reached`, keys(p, ...Array(n - 1).fill('right'), 'down', ...Array(n - 1).fill('right')), `car s${n - 1} c${n - 1}`); }

// ---- the figures of the cards come from the physics
{ const say = CARS.map(c => { const f = factsOf(c); return `${c.id} ${f.hp} hp ${f.kg} kg ${f.drive}`; }); console.log('       ' + say.join('; '));
  for (const c of CARS) { const p = c.physics, f = factsOf(c), at = p.torque.map((t, i) => (i * 1000 <= p.limiter ? t * i * 1000 * Math.PI / 30 / 735.499 : 0)), top = Math.max(...at); ok(`${c.id}: power is that of the torque curve`, f.hp >= top - 6 && f.hp < top * 1.05 + 6, `${f.hp} hp, at full thousands ${top.toFixed(0)}`); is(`${c.id}: weight`, f.kg, Math.round(p.bodyMass + 4 * p.cornerMass)); is(`${c.id}: driven axles`, `${f.front} ${f.rear}`, `${p.axles !== 'rwd'} ${p.axles !== 'fwd'}`); }
  const v = CARS[0], twice = factsOf({ ...v, physics: { ...v.physics, torque: v.physics.torque.map(t => t * 2), bodyMass: v.physics.bodyMass + 100, axles: 'rwd' } }), once = factsOf(v); ok('another torque, mass and axle give another card', Math.abs(twice.hp - 2 * once.hp) <= 10 && twice.kg === once.kg + 100 && !twice.front && twice.rear); }

// ---- best times
{ const [S0, S1] = STAGES, [C0, C1] = CARS, store = new Map([['trollvei84.best', '{"time":61.5}'], [`trollvei84.best.${S1.id}@${C1.id}`, '{"time":70.25,"splits":[]}'], [`trollvei84.best.${S1.id}`, 'broken'], [`trollvei84.best@${C1.id}`, '{"time":0}']]), read = (k: string) => store.get(k) ?? null;
  is('the first stage with the first car', bestOf(S0, C0, read), 61.5); is('another stage and car', bestOf(S1, C1, read), 70.25); is('a broken entry is none', bestOf(S1, C0, read), null); is('no time is none', bestOf(S0, C1, read), null); is('never driven', bestOf(STAGES[2], C0, read), null); is('this page looks under the same name', runKey('best'), runKeyOf('best', STAGE, MODEL));
  is('every stage and car has a name of its own', new Set(STAGES.flatMap(s => CARS.map(c => runKeyOf('best', s, c)))).size, STAGES.length * CARS.length); }

// ---- what belongs to the cards
{ const assets = path.join(import.meta.dirname, '../public/assets'), roads = JSON.parse(fs.readFileSync(FILE, 'utf8')); for (const s of STAGES) { ok(`${s.id}: its road is in roads.json, as in track.pack`, JSON.stringify(roads[s.id]) === JSON.stringify(await lineOf(s)), 'else: node tools/roads.ts'); ok(`${s.id}: picture`, fs.existsSync(path.join(assets, s.still)), s.still); }
  for (const c of CARS) { ok(`${c.id}: picture`, fs.existsSync(path.join(assets, c.still)), c.still); ok(`${c.id}: one short sentence`, c.texts.about.length > 10 && c.texts.about.length <= 75, `${c.texts.about.length} letters`); } }
console.log(bad ? `${bad} FAILED` : 'all right'); process.exit(bad ? 1 : 0);
