/** What the menu and the papers say about stage and car. */
import { MODEL, type CarModel } from '../content/cars';
import { STAGE, type Stage } from '../content/stages';
import { tr } from '../content/lang';

const T = STAGE.texts, small = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** "Trollvei 84" */
export const NAME = T.name;
/** "Trollvei 84, special stage" */
export const FULL = `${NAME}, ${small(T.title)}`;
/** "Trollvei 84, VARG R4, special stage": every car has a table of times of its own */
export const fullCar = (stage: Stage, car: CarModel) => `${stage.texts.name}, ${car.texts.name}, ${small(stage.texts.title)}`;
/** "Special stage, wet tarmac"; the same for two cars */
export const ABOUT = `${T.title}, ${small(T.surface)}`, ABOUT_TWO = `${ABOUT}, ${tr('widened for two cars', 'poszerzony na dwa auta')}`;
/** start numbers of the own car and of the second one of a race */
export const NUMBER = String(MODEL.livery.number), NUMBER_TWO = String(MODEL.rival.number);
