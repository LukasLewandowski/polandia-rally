/** The pace notes: a hairpin is a road that comes back, not every tight bend. The notes and the map of the loading screen say the same.   node test/notes.test.ts */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import fs from 'node:fs'; import path from 'node:path';
import { STAGES } from '../src/content/stages.ts'; import { parsePack } from '../src/core/pack.ts'; import { paceNotes } from '../src/game/stage.ts'; import { StageMap } from '../src/ui/map.ts'; import { Track } from '../src/world/track.ts';

/** docs/stages.md: four of them on Sto Zakrętów, six on Salmopol, 17 m each */
const HAIRPINS = { skyggedal: 4, salmopol: 6 };
let bad = 0; const ok = (name: string, good: boolean, info = '') => { if (!good) bad++; console.log(good ? '  ok  ' : ' FAIL ', name.padEnd(66), info); };
for (const s of STAGES) {
  const f = `${s.assets.stage}/track.pack`, t = await Track.from(parsePack(new Uint8Array(fs.readFileSync(path.join(import.meta.dirname, '../public/assets', f))), f), undefined, s.ground), notes = paceNotes(t), want = HAIRPINS[s.id] ?? 0, H = notes.filter(n => n.hairpin), map = new StageMap(...t.centreLine, s).corners.filter(c => c.hairpin);
  /** how far the road turns in a corner, degrees */ const turn = n => { let a = 0; for (let q = n.s0; q < n.s1; q++) a += Math.abs(t.sample(q).curvature); return a * 180 / Math.PI; };
  ok(`${s.id}: ${want} hairpins`, H.length === want, `grades ${notes.filter(n => n.grade).map(n => (n.hairpin ? 'H' : n.grade)).join(' ')}`);
  ok(`${s.id}: they turn the road back, the others do not`, notes.every(n => !n.grade || (turn(n) > 140) === n.hairpin), `most of the others ${Math.max(...notes.filter(n => !n.hairpin).map(turn)).toFixed(0)}°`);
  ok(`${s.id}: the word stands only there`, notes.every(n => /^(hairpin|nawrót)/.test(n.text) === n.hairpin) && notes.every((n, i) => !/(into hairpin|w nawrót)/.test(n.text) || notes[i + 1]?.hairpin));
  ok(`${s.id}: the map marks the same ones`, map.length === H.length && map.every((c, i) => c.apex > H[i].s0 - 5 && c.apex < H[i].s1 + 5));
}
console.log(bad ? `${bad} FAILED` : 'all right'); process.exit(bad ? 1 : 0);
