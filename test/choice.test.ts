/** Which stage and car a page is about: address, memory, what a newcomer gets; tests keep the first entries of the lists.  node test/choice.test.ts */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import assert from 'node:assert/strict';
import { FIRST, meant } from '../src/content/choice.ts';
import { CARS } from '../src/content/cars.ts';
import { STAGES } from '../src/content/stages.ts';

const m = new Map(); globalThis.localStorage = { getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
const of = q => { const u = new URL('https://game.example/' + q); return [meant(u, 'stage', STAGES).id, meant(u, 'car', CARS).id].join(' '); };
assert.ok(STAGES.some(s => s.id === FIRST.stage) && CARS.some(c => c.id === FIRST.car), 'FIRST exists');
assert.equal(of(''), 'salmopol jerv', 'a newcomer'); assert.equal(of('?go=1'), 'salmopol jerv'); assert.equal(of('?stage=jura'), 'jura jerv'); assert.equal(of('?stage=nowhere&car=none'), 'salmopol jerv', 'unknown');
for (const q of ['?s=300', '?film=150', '?auto=1', '?test=1', '?race=ABC234', 'test/ui.html']) assert.equal(of(q), 'trollvei varg-r4', q);
m.set('trollvei84.last', '{"stage":"biebrza"}'); assert.equal(of(''), 'biebrza jerv', 'what was driven last counts'); m.set('trollvei84.last', '{"stage":"trollvei","car":"varg-r4"}'); assert.equal(of(''), 'trollvei varg-r4');
console.log('  ok   address, memory, newcomer, tests');
