/** Makes one stage:  node tools/stages/make.ts nordskog <folder>  (run.ts calls it, one process per stage). */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import fs from 'node:fs'; import path from 'node:path';
import type { StageDef } from './types.ts';
import { Source, clamp, open } from './source.ts'; import { Road } from './road.ts'; import { drivingLine, writeLand, writeRoad, writeTrack } from './ground.ts'; import { beyondEnds, writePlants } from './plants.ts'; import { writeProps } from './props.ts'; import { openOf, writeGround, writeLight } from './light.ts'; import { writeSun } from './sun.ts';

const [id, dir] = process.argv.slice(2), def: StageDef = (await import(`./${id}.ts`))[id], t0 = Date.now(), note = (s: string) => console.log(`${id} ${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s  ${s}`), to = (f: string) => path.join(dir, f); fs.mkdirSync(to('sun'), { recursive: true });
const old = await Source.read(), road = new Road(def, old); road.ground(); const line = drivingLine(road), names = open(path.join(import.meta.dirname, 'source/pictures.pack')).meta.names; note('road and ground');
const plants = await writePlants(to('scatter.pack'), road, old, names, note), images = beyondEnds(road, plants.solids), props = await writeProps(to('props.pack'), road, old, plants.solids.length, note);
const hard = [...plants.solids, ...props.solids, ...images], rows = new Float32Array(hard.length * 5); hard.forEach((q, i) => rows.set([q.x, q.y, q.r, q.top, q.type], i * 5));
writeTrack(to('track.pack'), road, old, line, rows, (s, o) => o + (1 - o) * openOf(road, clamp(s, 0, 1604))); await writeRoad(to('road.pack'), road, old, line); note('track and road'); await writeLand(to('land.pack'), road, old, note);
await writeLight(to('light.pack'), road, old); await writeGround(to('ground_light.png'), road); note('light'); await writeSun(to('sun'), road, plants.trees, note); const F = road.finish; note(`done; finish ${F.x.toFixed(6)}, ${F.y.toFixed(6)}, ${F.tx.toFixed(10)}, ${F.ty.toFixed(10)}`);
