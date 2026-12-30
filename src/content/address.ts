/** Addresses that lead to another page of the game, with the same stage and car or with others. */
import { meant, type Kind } from './choice.ts';
import { CARS, MODEL, type CarModel } from './cars.ts';
import { STAGE, STAGES, type Stage } from './stages.ts';
import { ASKED } from '../world/grounds.ts';

/** what this page drives, and what it could */
const ALL: [Kind, { id: string }, readonly { id: string }[]][] = [['stage', STAGE, STAGES], ['car', MODEL, CARS]];

/** This page without its parameters, but with these: "race=ABC234&side=1". Stage and car stand in it only when they would not be the same without a word, so the address of what was driven last stays short when it is the first one of its list. A friend has another memory, so a race always says what is not the first one.
 *  stage, car = others than the ones of this page. What ?ground= has put on this stage stays with it and does not go along to another one. */
export function addressOf(search = '', stage: Stage = STAGE, car: CarModel = MODEL): string {
  const u = new URL(location.origin + location.pathname); u.search = search; for (const [kind, now, all] of [['stage', stage, STAGES], ['car', car, CARS]] as typeof ALL) if (now !== all[0] || meant(u, kind, all) !== now) u.searchParams.set(kind, now.id); if (ASKED && stage === STAGE) u.searchParams.set('ground', ASKED); return u.href;
}
/** Does a page with this address drive the same stage and the same car as this one? */
export const sameChoice = (u: URL) => (u.searchParams.get('ground') ?? '') === (ASKED ?? '') && ALL.every(([kind, now, all]) => meant(u, kind, all) === now);
