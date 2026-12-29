/** Names under which the browser keeps what belongs to one stage, or to one stage and one car. The first ones have the names from before there was a choice, so nobody loses a best time. */
import { CARS, MODEL, type CarModel } from './cars.ts';
import { STAGE, STAGES, type Stage } from './stages.ts';
import { GROUND, type GroundKind } from '../world/grounds.ts';

const ofStage = (stage: Stage) => (stage === STAGES[0] ? '' : '.' + stage.id);
/** For the drawing of the road. */
export const stageKey = (name: string) => `trollvei84.${name}${ofStage(STAGE)}`;
/** For times, ghosts and records of any stage and car. A stage on another ground than its own (?ground=) has its own ones too. */
export const runKeyOf = (name: string, stage: Stage, car: CarModel, ground: GroundKind = stage.ground) => `trollvei84.${name}${ofStage(stage)}${car === CARS[0] ? '' : '@' + car.id}${ground === stage.ground ? '' : '~' + ground}`;
/** The same for what this page drives. */
export const runKey = (name: string) => runKeyOf(name, STAGE, MODEL, GROUND);
