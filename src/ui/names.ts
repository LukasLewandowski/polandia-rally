/** What the menu and the papers say about the stage. */
import { STAGE } from '../content/stages';

const T = STAGE.texts, small = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** "Trollvei 84" */
export const NAME = `${T.name} ${T.km}`;
/** "Trollvei 84, special stage 7" */
export const FULL = `${NAME}, ${small(T.title)}`;
/** "Special stage 7, wet tarmac"; the same for two cars */
export const ABOUT = `${T.title}, ${small(T.surface)}`, ABOUT_TWO = `${ABOUT}, widened for two cars`;
