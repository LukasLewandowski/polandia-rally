/** The camera that is remembered from stage to stage.  node test/seat.test.ts */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import assert from 'node:assert/strict';
import { Game } from '../src/game/game.ts';
import { loadSeat, saveSeat, SEATS } from '../src/game/seat.ts';
import { loadTrack } from './physics.lib.ts';

const m = new Map<string, string>(), store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } };
assert.equal(loadSeat(store), 'driver', 'nothing chosen yet');
for (const s of SEATS) { saveSeat(s, store); assert.equal(loadSeat(store), s); }
m.set('rally-one.camera', 'roof'); assert.equal(loadSeat(store), 'driver', 'something unknown');
const shut = { getItem() { throw Error('shut'); }, setItem() { throw Error('shut'); } }; saveSeat('chase', shut); assert.equal(loadSeat(shut), 'driver', 'private window'); assert.equal(loadSeat(null), 'driver');
console.log('  ok   kept, and the eyes of the driver when there is nothing to read');

const g = new Game(await loadTrack(), null), press = () => { g.input.poll = () => { g.input.actions.clear(); g.input.actions.add('camera'); }; g.update(1 / 60); g.input.poll = () => g.input.actions.clear(); }, told: string[] = []; g.onseat = s => { told.push(s); };
g.input.poll = () => g.input.actions.clear(); press(); assert.deepEqual(told, [], 'the key does nothing in the menu');
for (const s of SEATS) { g.seat = s; assert.equal(g.seat, s); g.start(); g.update(1 / 60); assert.equal(g.seat, s, 'a start keeps the camera'); }
g.seat = 'cockpit'; for (let k = 0; k < 5; k++) press(); assert.deepEqual(told, ['driver', 'bonnet', 'chase', 'far', 'cockpit'], 'every change is told, in the order of the key');
console.log('  ok   a start keeps it, the key tells every change');
