/** The centre line of every stage in one small file, public/assets/ui/roads.json: the menu draws the roads of all stages, and track.pack of a single one has 5 MB.
 *
 *    node tools/roads.ts        npm run stages does it too, whenever it has made a stage
 *
 *  { "nordskog": [x0, y0, x1, y1, …] } = points at equal distances from the first to the last metre of the road, in tenths of a metre. test/pick.test.ts says when the file is old. */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import fs from 'node:fs'; import path from 'node:path';
import { STAGES, type Stage } from '../src/content/stages.ts'; import { parsePack } from '../src/core/pack.ts';

const ASSETS = path.join(import.meta.dirname, '../public/assets'), POINTS = 201;
export const FILE = path.join(ASSETS, 'ui/roads.json');
export async function lineOf(stage: Stage): Promise<number[]> {
  const f = `${stage.assets.stage}/track.pack`, { x, y } = await parsePack(new Uint8Array(fs.readFileSync(path.join(ASSETS, f))), f).all('x', 'y'), out: number[] = [];
  for (let i = 0; i < POINTS; i++) { const t = i / (POINTS - 1) * (x.length - 1), k = Math.min(x.length - 2, Math.floor(t)); for (const a of [x, y]) out.push(Math.round((a[k] + (a[k + 1] - a[k]) * (t - k)) * 10) + 0); } return out;
}
if (process.argv[1] === import.meta.filename) {
  const lines: string[] = []; for (const q of STAGES) try { lines.push(`${JSON.stringify(q.id)}: ${JSON.stringify(await lineOf(q))}`); } catch (e) { console.warn(`${q.id} has no road yet: ${e.message}`); }
  const text = `{\n${lines.join(',\n')}\n}\n`; if (!fs.existsSync(FILE) || fs.readFileSync(FILE, 'utf8') !== text) { fs.writeFileSync(FILE, text); console.log(`${path.relative(process.cwd(), FILE)}: ${lines.length} roads, ${(text.length / 1024).toFixed(0)} kB`); }
}
