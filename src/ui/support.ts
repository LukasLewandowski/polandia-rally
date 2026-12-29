/** The link "Buy me a coffee" in the menu. The same account stands in .github/FUNDING.yml and in the README. A plain link: no script and no request goes there before somebody clicks. */
import { h, markup } from './dom';
import { tr } from '../content/lang';

export const SUPPORT_URL = 'https://buymeacoffee.com/lukaszl';

const MUG = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.2 9.4h11v5.8a3.4 3.4 0 0 1-3.4 3.4H6.6a3.4 3.4 0 0 1-3.4-3.4zM14.2 11h1.5a2.3 2.3 0 0 1 0 4.6h-1.5M6.4 7c-1.1-1.3 1.1-2.2 0-3.6M10.8 7c-1.1-1.3 1.1-2.2 0-3.6"/></svg>';

/** It opens beside the game, so the game goes on. */
export function supportLink(): HTMLAnchorElement { const a = h('a', 'tocoffee', markup(MUG), h('span', '', tr('Buy me a coffee', 'Postaw mi kawę'))); a.href = SUPPORT_URL; a.target = '_blank'; a.rel = 'noopener'; a.addEventListener('mousedown', e => e.preventDefault()); return a; }
