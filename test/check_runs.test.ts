/** The way of a time as at Cloudflare without the paid plan: the server takes what looks right on every stage in every car, tools/check_runs.mjs finds the forged ones afterwards.  node test/check_runs.test.ts */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const root = path.join(import.meta.dirname, '..'), run = promisify(execFile), PAIRS = [['trollvei', 'varg-r4'], ['jura', 'rev'], ['biebrza', 'jerv']];
if (process.env.RALLY_ONE) {                                                                            // one drive, as the game would send it; stage and car come from the environment
  const [{ loadStage }, { STYLES, planFor }, { playGame }, { cut }, { boardOf }] = await Promise.all(['./physics.lib.ts', './physics.drivers.ts', './physics.replay.ts', '../src/net/rules.ts', '../src/net/scores.ts'].map(f => import(f)));
  const track = await loadStage(), r = playGame(track, planFor(track), STYLES[0], .5, 1).g.hud.result; console.log('RUN' + JSON.stringify({ board: boardOf(r.record), id: '1'.repeat(32), name: 'Honest', record: r.record, time: cut(r.time), splits: r.splits.map(cut), pen: Math.round(r.penalties), top: r.topSpeed, gear: 'auto', help: 50 })); process.exit(0);
}

const { openDatabase } = await import('../tools/scores_server.ts'), { onRequest } = await import('../functions/api/scores.ts'), { BOARDS } = await import('../src/net/boards.ts'), DB = await openDatabase(':memory:', fs.readFileSync(path.join(root, 'schema.sql'), 'utf8'));
const server = http.createServer(async (q, a) => { const parts = []; for await (const p of q) parts.push(p); const r = await onRequest({ request: new Request('http://localhost' + q.url, { method: q.method, headers: { 'CF-Connecting-IP': 'test' }, body: q.method === 'GET' ? undefined : Buffer.concat(parts) }), env: { DB, SALT: 'test' } }); a.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') }); a.end(await r.text()); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok)); const site = `http://127.0.0.1:${server.address().port}/`, post = async o => { const r = await fetch(site + 'api/scores', { method: 'POST', body: JSON.stringify(o) }); return { status: r.status, ...await r.json() }; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-runs-')), sql = path.join(tmp, 'check.sql'), check = async (...more) => run(process.execPath, [path.join(root, 'tools/check_runs.mjs'), site, 'out=' + sql, ...more]).then(r => ({ code: 0, out: r.stdout }), e => ({ code: e.code, out: e.stdout + e.stderr }));

try {
  const runs = await Promise.all(PAIRS.map(async ([RALLY_STAGE, RALLY_CAR]) => { const { stdout } = await run(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, RALLY_ONE: '1', RALLY_STAGE, RALLY_CAR }, maxBuffer: 1e7 }); return JSON.parse(stdout.split('\n').find(l => l.startsWith('RUN')).slice(3)); }));
  for (const [i, o] of runs.entries()) { const r = await post(o); assert.equal(r.status, 200, `${PAIRS[i]}: ${r.error}`); assert.equal(r.n, 1); } console.log('  ok   honest runs of three stages in three cars are taken');
  // a tenth of a second less than the record needs: that much the server cannot see without driving
  const liar = runs[1], forged = { ...liar, id: '2'.repeat(32), name: 'Liar', time: liar.time - 100 }, taken = await post(forged); assert.equal(taken.status, 200, 'this forgery has to get in, else there is nothing to find: ' + taken.error); assert.equal(taken.n, 2);
  let c = await check(); assert.equal(c.code, 1, c.out); assert.match(c.out, /WRONG .*Liar/); assert.doesNotMatch(c.out, /WRONG .*Honest/); assert.ok(c.out.includes(`${BOARDS.length} tables, 4 drivers, wrong runs in 1, changes in`), c.out); console.log('  ok   the forged one is found, on a stage that is not the first one');
  for (const s of fs.readFileSync(sql, 'utf8').split(/;\n/).filter(s => s.trim())) await DB.prepare(s).run();
  c = await check(); assert.equal(c.code, 0, c.out); assert.ok(c.out.includes(`${BOARDS.length} tables, 3 drivers, wrong runs in 0`), c.out); const left = await (await fetch(site + 'api/scores?board=' + liar.board)).json(); assert.deepEqual(left.top.map(l => [l.name, l.ok]), [['Honest', true]]); console.log('  ok   after the SQL it is gone, and the honest ones are marked as checked');
  c = await check('remove=1'); assert.equal(c.code, 2, 'remove= alone says nothing about the table');
} finally { server.close(); fs.rmSync(tmp, { recursive: true }); }
