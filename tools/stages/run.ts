/** npm run stages [id …]  makes public/assets/stages/<id>/ out of tools/stages/<id>.ts and the data of Trollvei. With "needed" only what is missing or older than its definition, the generator or that data. The same input gives the same bytes. */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import { spawn } from 'node:child_process'; import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path';

const HERE = import.meta.dirname, ROOT = path.join(HERE, '../..'), OUT = path.join(ROOT, 'public/assets/stages'), ALL = ['nordskog', 'vinterhei', 'skyggedal', 'salmopol', 'biebrza', 'jura'];
const args = process.argv.slice(2), needed = args.includes('needed'), named = args.filter(a => a !== 'needed'), wrong = named.filter(a => !ALL.includes(a)); if (wrong.length) { console.error(`no stage ${wrong.join(', ')}, only ${ALL.join(', ')}`); process.exit(2); }
const files = (dir: string, good: RegExp) => fs.readdirSync(path.join(ROOT, dir)).filter(f => good.test(f)).sort().map(f => path.join(dir, f));
const common = [...files('tools/stages', /\.ts$/).filter(f => !ALL.includes(path.basename(f, '.ts')) && !f.endsWith('run.ts')), 'tools/stages/source/pictures.pack', ...['track', 'road', 'land', 'scatter', 'props', 'light'].map(f => `public/assets/stage/${f}.pack`), 'src/physics/num.ts'];
const base = crypto.createHash('sha1'); for (const f of common) base.update(f).update(fs.readFileSync(path.join(ROOT, f)));
const stamp = (id: string) => base.copy().update(fs.readFileSync(path.join(HERE, id + '.ts'))).digest('hex'), made = (id: string) => { try { return fs.readFileSync(path.join(OUT, id, '.made'), 'utf8'); } catch { return ''; } };

// the generator reads Trollvei, whatever stage this shell has chosen for the game
const env = { ...process.env }; delete env.RALLY_STAGE; delete env.RALLY_CAR;
let news = false; const make = (id: string) => new Promise<void>((ok, bad) => {
  const now = stamp(id), dir = path.join(OUT, id), fresh = `${dir}.${process.pid}`; if (needed && made(id) === now) return ok(); fs.rmSync(fresh, { recursive: true, force: true });
  spawn(process.execPath, [path.join(HERE, 'make.ts'), id, fresh], { stdio: 'inherit', env }).on('exit', code => { if (code) { fs.rmSync(fresh, { recursive: true, force: true }); return bad(new Error(`${id}: not made`)); } fs.writeFileSync(path.join(fresh, '.made'), now); fs.rmSync(dir, { recursive: true, force: true }); fs.renameSync(fresh, dir); news = true; ok(); });
});
const done = await Promise.allSettled((named.length ? named : ALL).map(make)); for (const q of done) if (q.status === 'rejected') { console.error(String(q.reason)); process.exitCode = 1; }
// the menu draws the roads of all stages from one small file
if (news || !fs.existsSync(path.join(ROOT, 'public/assets/ui/roads.json'))) spawn(process.execPath, [path.join(HERE, '../roads.ts')], { stdio: 'inherit', env });
