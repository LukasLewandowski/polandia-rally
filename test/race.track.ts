/** The stage of the online race for tests in Node. */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import { parsePack } from '../src/core/pack.ts';
import { WideTrack } from '../src/world/track.ts';
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(import.meta.dirname, '../public/assets/stage/'), pack = (n: string) => parsePack(new Uint8Array(fs.readFileSync(dir + n)));
/** RALLY_ROAD=own RALLY_STAGE=salmopol node test/race.test.ts wide drive hits   goes over the road of that stage; without it the road is always Trollvei, as in physics.lib.ts */
const own = process.env.RALLY_ROAD === 'own' && process.env.RALLY_STAGE && process.env.RALLY_STAGE !== 'trollvei' ? `../stages/${process.env.RALLY_STAGE}/` : '';
export const wideTrack = () => WideTrack.from(pack(own + 'track.pack'), pack(fs.existsSync(dir + own + 'run.pack') ? own + 'run.pack' : 'run.pack'));
