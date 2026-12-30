// The number of every table of times (fingerprint in src/game/record.ts), one for each stage with each car.
//   node tools/boards.ts            writes src/net/boards.ts; needed after a change of the physics, a car or a stage
//   node tools/boards.ts check      only compares, exit code 1 when the list is out of date
// Stage and car are chosen once per process, so every pair gets a process of its own.
// @ts-nocheck – runs in Node, and the project does without the types of Node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CARS } from '../src/content/cars.ts';
import { STAGES } from '../src/content/stages.ts';

const FILE = path.join(import.meta.dirname, '../src/net/boards.ts'), HEAD = `/** Which tables of times exist: number of the physics (fingerprint in src/game/record.ts), stage, car. The server refuses every other number, so nobody can fill the database with tables that no game asks for. Written by tools/boards.ts, compared by test/boards.test.ts. */
export const BOARDS: readonly (readonly [board: number, stage: string, car: string])[] = [
`;
const one = (stage, car) => new Promise((ok, no) => execFile(process.execPath, [fileURLToPath(import.meta.url), 'one'], { env: { ...process.env, RALLY_STAGE: stage, RALLY_CAR: car } }, (e, out) => e ? no(e) : ok([Number(out), stage, car])));

/** at = how many processes at once; the tests take few, because others beside them measure time */
export async function boards(at = Math.max(2, Math.min(6, os.availableParallelism() - 1))) {
  const jobs = STAGES.flatMap(s => CARS.map(c => [s.id, c.id])), all = new Array(jobs.length); let next = 0;
  await Promise.all(Array.from({ length: at }, async () => { for (let i; (i = next++) < jobs.length;) all[i] = await one(...jobs[i]); })); return all;
}
export const text = all => HEAD + all.map(([b, s, c]) => `  [${b}, '${s}', '${c}'],\n`).join('') + '];\n';

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'one') { const { loadStage } = await import('../test/physics.lib.ts'), { fingerprint } = await import('../src/game/record.ts'); console.log(fingerprint(await loadStage())); }
  else { const now = text(await boards()), same = fs.existsSync(FILE) && fs.readFileSync(FILE, 'utf8') === now; if (process.argv[2] !== 'check') fs.writeFileSync(FILE, now); console.log(same ? 'the list is up to date' : process.argv[2] === 'check' ? 'the list is out of date: node tools/boards.ts' : 'written'); process.exit(process.argv[2] === 'check' && !same ? 1 : 0); }
}
