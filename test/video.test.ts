/** Size and name of the video of a replay, and that nobody winds while it is recorded.  node test/video.test.ts */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import assert from 'node:assert/strict';
import { videoName, videoSize } from '../src/app/video.ts';
import { Game } from '../src/game/game.ts';
import { loadTrack } from './physics.lib.ts';

assert.deepEqual(videoSize(1920, 1080), { w: 1920, h: 1080 }); assert.deepEqual(videoSize(3840, 2160), { w: 1920, h: 1080 }); assert.deepEqual(videoSize(1281, 719), { w: 1282, h: 720 });
for (const [w, h] of [[3024, 1964], [1170, 2532], [333, 77], [16, 16]]) { const q = videoSize(w, h); assert.ok(q.w % 2 === 0 && q.h % 2 === 0 && Math.max(q.w, q.h) <= 1920, 'H.264 needs even numbers'); assert.ok(Math.abs(q.w / q.h - w / h) < .03 * w / h, 'nothing is stretched'); }
assert.equal(videoName('Sto Zakrętów', '3:12.45'), 'polandia-rally-sto-zakretow-3-12-45'); assert.equal(videoName('Łódź', '0:59.00'), 'polandia-rally-lodz-0-59-00');
console.log('  ok   size and name');

const g = new Game(await loadTrack(), null); g.counts = false; g.input.poll = () => {}; g.demo(300); for (let k = 0; k < 600; k++) g.update(1 / 60);
const runs = (steer, film) => { g.phase = 'finish'; g.replay(); g.filming = film; assert.equal(g.phase, 'replay'); const t0 = g.playT; g.input.drive.steer = steer; for (let k = 0; k < 60; k++) g.update(1 / 60); g.input.drive.steer = 0; g.filming = false; return g.playT - t0; };
const plain = runs(0, false); assert.ok(runs(1, false) > plain * 2, 'the key winds'); assert.ok(Math.abs(runs(1, true) - plain) < 1e-6, 'but not while it is recorded');
console.log('  ok   a recorded replay runs at its own speed');
