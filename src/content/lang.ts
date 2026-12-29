/** The language of the interface: English, or Polish for whoever chooses it. Both texts stand in the code beside each other: tr('Settings', 'Ustawienia').
 *
 *  The language is known before the first text is made, so tr() may be used in constants too, and another language loads the page again (switchLang). ?lang=pl in the address counts like a choice in the menu and is remembered. In Node it is English. */
export type Lang = 'en' | 'pl';
/** how each language calls itself */
export const LANGS: Record<Lang, string> = { en: 'English', pl: 'Polski' };

const KEY = 'rally-one.lang', FIRST: Lang = 'en';
const known = (s: string | null): s is Lang => s === 'en' || s === 'pl';
/** null = the browser keeps nothing, or this is Node */
let memory: Storage | null = null; try { memory = window.localStorage; } catch { /* private window */ }
/** false = it is not remembered */
function keep(l: Lang): boolean { try { memory!.setItem(KEY, l); return true; } catch { return false; } }
function find(): Lang {
  if (typeof window === 'undefined') return FIRST;
  const asked = new URLSearchParams(location.search).get('lang'); if (known(asked)) { keep(asked); return asked; }
  try { const l = memory!.getItem(KEY); return known(l) ? l : FIRST; } catch { return FIRST; }
}

export const LANG: Lang = find();
if (typeof window !== 'undefined') document.documentElement.lang = LANG;

export const tr = <T>(en: T, pl: T): T => (LANG === 'pl' ? pl : en);
/** for dates and large numbers */
export const LOCALE = tr('en-GB', 'pl-PL');
/** the one that is not used now */
export const OTHER: Lang = tr<Lang>('pl', 'en');

/** The texts are made once, when the page starts, so it starts again. */
export function switchLang(l: Lang) { const u = new URL(location.href); if (keep(l)) u.searchParams.delete('lang'); else u.searchParams.set('lang', l); history.replaceState(null, '', u); location.reload(); }
