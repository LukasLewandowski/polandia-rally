/** The championship without a page: order, one car, nothing twice, what is kept.   node test/cup.test.ts */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import { CARS } from '../src/content/cars.ts';
import { STAGES } from '../src/content/stages.ts';
import { MISSED, arrive, begin, bestCup, dropCup, loadCup, miss, newCup, nextOf, totalOf } from '../src/game/cup.ts';

let bad = 0; const ok = (name, good, info = '') => { if (!good) bad++; console.log(good ? '  ok  ' : ' FAIL ', name.padEnd(66), info); };
const memory = () => { const m = new Map(); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: k => void m.delete(k) }; };

const at = memory(), car = CARS[1]; ok('there is none at first', loadCup(at) === null && bestCup(car, at) === null);
let c = newCup(car, at); ok('it begins with the first stage', nextOf(c) === STAGES[0] && loadCup(at)?.car === car);
arrive(c, 50, 0, at); miss(c, at); ok('nothing counts before the start clock', c.runs.length === 0);
begin(c, at); ok('a stage that was begun is still known after loading the page again', loadCup(at).begun && nextOf(loadCup(at)) === STAGES[0]);
arrive(c, 61.5, 5, at); c = loadCup(at); ok('then the second one, in the same car', nextOf(c) === STAGES[1] && c.car === car && !c.begun);
arrive(c, 10, 0, at); ok('a second arrival on the same stage changes nothing', c.runs.length === 1 && c.runs[0].time === 61.5);
begin(c, at); miss(c, at); ok('not arrived: the fixed time, and the stage is over', c.runs[1].missed && c.runs[1].time === MISSED && nextOf(c) === STAGES[2]);
while (nextOf(c)) { begin(c, at); arrive(c, 1000, 0, at); } ok('nobody who arrives gets more than somebody who does not', c.runs.at(-1).time === MISSED);
ok('after the last stage it is over', c.runs.length === STAGES.length && nextOf(loadCup(at)) === null); begin(c, at); ok('and cannot be begun again', !c.begun);
const first = totalOf(c); ok('the total is kept as the best one of this car', bestCup(car, at) === first && bestCup(CARS[0], at) === null, `${first} s`);
c = newCup(car, at); while (nextOf(c)) { begin(c, at); arrive(c, 60, 0, at); } ok('a faster one takes its place', bestCup(car, at) === 60 * STAGES.length);
c = newCup(car, at); while (nextOf(c)) { begin(c, at); arrive(c, 70, 0, at); } ok('a slower one does not', bestCup(car, at) === 60 * STAGES.length);
{ const few = STAGES.slice(0, 2), old = { car, stages: few, runs: [], begun: false }; while (nextOf(old)) { begin(old, at); arrive(old, 50, 0, at); } ok('fewer stages: a best total of their own, the one over all stays', bestCup(car, at, few) === 100 && bestCup(car, at) === 60 * STAGES.length); }
dropCup(at); ok('given up: it is gone, the best one stays', loadCup(at) === null && bestCup(car, at) !== null);
for (const [what, x] of [['no JSON', '{'], ['another car', '{"car":"x","stages":["trollvei"],"runs":[]}'], ['another stage', `{"car":"${car.id}","stages":["x"],"runs":[]}`], ['a broken run', `{"car":"${car.id}","stages":["trollvei"],"runs":[{}]}`], ['too many runs', `{"car":"${car.id}","stages":[],"runs":[]}`]]) { at.setItem('rally-one.cup', x); ok(`nonsense in the memory is no championship: ${what}`, loadCup(at) === null); }
const shut = { getItem() { throw new Error('shut'); }, setItem() { throw new Error('shut'); }, removeItem() { throw new Error('shut'); } }; c = newCup(car, shut); begin(c, shut); arrive(c, 60, 0, shut); ok('a private window: it goes on as long as the page is open', c.runs.length === 1 && loadCup(shut) === null);
console.log(bad ? `${bad} FAILED` : 'all right'); process.exit(bad ? 1 : 0);
