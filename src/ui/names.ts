/** What the menu and the papers say about stage and car. */
import { MODEL } from '../content/cars';
import { STAGE } from '../content/stages';

const T = STAGE.texts, small = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** "Walim" */
export const NAME = T.name;
/** "Walim, odcinek specjalny" */
export const FULL = `${NAME}, ${small(T.title)}`;
/** "Odcinek specjalny, mokry asfalt"; the same for two cars */
export const ABOUT = `${T.title}, ${small(T.surface)}`, ABOUT_TWO = `${ABOUT}, poszerzony na dwa auta`;
/** start numbers of the own car and of the second one of a race */
export const NUMBER = String(MODEL.livery.number), NUMBER_TWO = String(MODEL.rival.number);
