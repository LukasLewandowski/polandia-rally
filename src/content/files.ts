/** The game asks for "stage/road.pack", "sun/sun.pack", "sky/sky.pack". Here stands where that lies for the chosen stage, so nobody else has to know. */
import { STAGE, STAGES } from './stages.ts';

const OURS = Object.entries(STAGE.assets) as [name: string, folder: string][];
const FOLDERS = OURS.map(q => q[1]), OTHERS = STAGES.flatMap(q => Object.values(q.assets)).filter(f => !FOLDERS.includes(f));
const below = (path: string, folder: string) => path.startsWith(folder + '/');

/** Path in public/assets of a file that the game asks for. */
export function placeOf(name: string): string { for (const [n, folder] of OURS) if (below(name, n)) return folder + name.slice(n.length); return name; }
/** Name under which the game asks for a file of public/assets; null = it belongs to another stage, this page does not need it. */
export function nameOf(place: string): string | null { for (const [n, folder] of OURS) if (below(place, folder)) return n + place.slice(folder.length); return OTHERS.some(f => below(place, f)) ? null : place; }
