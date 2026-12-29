/** The game asks for "stage/road.pack", "sun/sun.pack", "sky/sky.pack", "car/wheel.pack". Here stands where that lies for the chosen stage and car, so nobody else has to know. */
import { CARS, MODEL } from './cars.ts';
import { STAGE, STAGES } from './stages.ts';

const OURS: [name: string, folder: string][] = [...Object.entries(STAGE.assets), ['car', MODEL.body.folder]];
/** a folder may lie in another one: stages/nordskog/sun */
const LONGEST = [...OURS].sort((a, b) => b[1].length - a[1].length);
const FOLDERS = OURS.map(q => q[1]), OTHERS = [...STAGES.flatMap(q => Object.values(q.assets)), ...CARS.map(q => q.body.folder)].filter(f => !FOLDERS.includes(f));
const below = (path: string, folder: string) => path.startsWith(folder + '/');
/** A generated stage (tools/stages) has only what differs from Trollvei. The pictures that all stages share lie in `stage`; its light on the ground is a PNG, because Node writes no AVIF. */
const MADE = STAGE.assets.stage.startsWith('stages/'), COMMON = /^stage\/(tex\/|tex\.json$|litter\.pack$|props_\w+\.avif$)/, LIGHT = ['stage/ground_light.avif', `${STAGE.assets.stage}/ground_light.png`];

/** Path in public/assets of a file that the game asks for. */
export function placeOf(name: string): string { if (MADE && COMMON.test(name)) return name; if (MADE && name === LIGHT[0]) return LIGHT[1]; for (const [n, folder] of OURS) if (below(name, n)) return folder + name.slice(n.length); return name; }
/** Name under which the game asks for a file of public/assets; null = it belongs to another stage or car, this page does not need it. */
export function nameOf(place: string): string | null { if (MADE && COMMON.test(place)) return place; if (MADE && place === LIGHT[1]) return LIGHT[0]; for (const [n, folder] of LONGEST) if (below(place, folder)) return n + place.slice(folder.length); return OTHERS.some(f => below(place, f)) ? null : place; }
