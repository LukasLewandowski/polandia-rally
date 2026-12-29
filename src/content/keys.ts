/** Names under which the browser keeps what belongs to one stage, or to one stage and one car. The first ones have the names from before there was a choice, so nobody loses a best time. */
import { CARS, MODEL } from './cars.ts';
import { STAGE, STAGES } from './stages.ts';

const stage = STAGE === STAGES[0] ? '' : '.' + STAGE.id, car = MODEL === CARS[0] ? '' : '@' + MODEL.id;
/** For the drawing of the road. */
export const stageKey = (name: string) => `trollvei84.${name}${stage}`;
/** For times, ghosts and records. */
export const runKey = (name: string) => `trollvei84.${name}${stage}${car}`;
