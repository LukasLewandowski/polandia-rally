/** Lower right corner of the menu: who made this game, whose game it comes from, and the button "Buy me a coffee". The same account stands in .github/FUNDING.yml and in the README. A plain link: no script and no request goes there before somebody clicks. */
import { AUTHOR, LOGO, MAKER } from './author';
import { h, markup } from './dom';
import { tr } from '../content/lang';

export const SUPPORT_URL = 'https://buymeacoffee.com/lukaszl';

const MUG = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.2 9.4h11v5.8a3.4 3.4 0 0 1-3.4 3.4H6.6a3.4 3.4 0 0 1-3.4-3.4zM14.2 11h1.5a2.3 2.3 0 0 1 0 4.6h-1.5M6.4 7c-1.1-1.3 1.1-2.2 0-3.6M10.8 7c-1.1-1.3 1.1-2.2 0-3.6"/></svg>';

/** They open beside the game, so the game goes on. */
function out(cls: string, url: string, ...parts: (Node | string)[]): HTMLAnchorElement { const a = h('a', cls, ...parts); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.addEventListener('mousedown', e => e.preventDefault()); return a; }
export const makerLink = () => out('tomaker', MAKER.url, h('span', 'by', tr('Made by', 'Autor')), h('span', 'who', markup(LOGO), MAKER.name));
/** To the original game, not to a profile: see author.ts. */
export const originLink = () => out('toorigin', AUTHOR.game, tr(`Based on RallyBench by ${AUTHOR.name}`, `Na podstawie RallyBench od ${AUTHOR.name}`));
export const supportLink = () => out('tocoffee', SUPPORT_URL, markup(MUG), h('span', '', tr('Buy me a coffee', 'Postaw mi kawę')));
