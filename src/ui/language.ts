/** The button that names the other language, in that language: in the menu and on the pages that stand without the game. */
import { LANGS, OTHER, switchLang } from '../content/lang';
import { h, markup } from './dom';

const GLOBE = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.6"/><path d="M2.4 10h15.2M10 2.4c-5 4.6-5 10.6 0 15.2M10 2.4c5 4.6 5 10.6 0 15.2"/></svg>';

export function languageButton(): HTMLButtonElement { const b = h('button', 'tolang', markup(GLOBE), h('span', '', LANGS[OTHER])); b.type = 'button'; b.lang = OTHER; b.addEventListener('mousedown', e => e.preventDefault()); b.addEventListener('click', () => switchLang(OTHER)); return b; }
