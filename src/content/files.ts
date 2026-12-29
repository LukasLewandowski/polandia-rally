/** The game asks for "stage/road.pack", "sun/sun.pack", "sky/sky.pack", "car/wheel.pack". Here stands where that lies for the chosen stage and car, so nobody else has to know. */
import { CARS, MODEL } from './cars.ts';
import { STAGE, STAGES } from './stages.ts';

const OURS: [name: string, folder: string][] = [...Object.entries(STAGE.assets), ['car', MODEL.body.folder]];
const FOLDERS = OURS.map(q => q[1]), OTHERS = [...STAGES.flatMap(q => Object.values(q.assets)), ...CARS.map(q => q.body.folder)].filter(f => !FOLDERS.includes(f));
const below = (path: string, folder: string) => path.startsWith(folder + '/');

/** Path in public/assets of a file that the game asks for. */
export function placeOf(name: string): string { for (const [n, folder] of OURS) if (below(name, n)) return folder + name.slice(n.length); return name; }
/** Name under which the game asks for a file of public/assets; null = it belongs to another stage or car, this page does not need it. */
export function nameOf(place: string): string | null { for (const [n, folder] of OURS) if (below(place, folder)) return n + place.slice(folder.length); return OTHERS.some(f => below(place, f)) ? null : place; }
