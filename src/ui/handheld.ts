/** The page for phones and tablets: says where the game can be played, with the link to the author and a way to take the address over to the PC. It stands alone: nothing of the game is loaded. Links to a race are often opened on the phone first: then the page says so, and the link it hands on still leads into that room. */
import './typeface.css';
import './handheld.css';
import { AUTHOR, LOGO } from './author';
import { addressOf } from '../content/address';
import { ONLINE } from '../content/features';
import { STAGE } from '../content/stages';
import { cleanCode } from '../net/code';
import { h, markup } from './dom';
import { sign, signFor } from './sign';
import { languageButton } from './language';
import { tr } from '../content/lang';

const img = new Image(); img.alt = ''; img.className = 'photo'; img.onload = () => img.classList.add('on'); img.src = 'assets/' + STAGE.still;
const title = signFor('Polandia Rally');
const room = cleanCode(new URLSearchParams(location.search).get('race')), address = addressOf(room && 'race=' + room);
/** The first thing to do is a sign, the second one is only written below it. */
const act = (tag: 'a' | 'button', first: boolean, ...words: (Node | string)[]) => h(tag, first ? 'follow' : 'share', ...(first ? [sign(560, 96), h('span', '', ...words)] : words)), told = h('b', '', 'share' in navigator ? tr('Send the link to your PC', 'Wyślij link na komputer') : tr('Copy the link', 'Kopiuj link'));
const follow = act('a', !room && ONLINE, markup(LOGO), tr('Follow ', 'Obserwuj ') + AUTHOR.name) as HTMLAnchorElement; follow.href = AUTHOR.follow; follow.target = '_blank'; follow.rel = 'noopener';
const share = act('button', !!room || !ONLINE, told) as HTMLButtonElement; share.type = 'button'; let back = 0;
const say = (t: string) => { const old = told.textContent; clearTimeout(back); told.textContent = t; back = window.setTimeout(() => { told.textContent = old; back = 0; }, 2000); };
const copy = () => { const ok = () => say(tr('Copied', 'Skopiowano')), byHand = () => { const f = h('input'); f.value = address; f.readOnly = true; share.after(f); f.focus(); f.select(); let done = false; try { done = document.execCommand('copy'); } catch { /* not allowed */ } if (done) { f.remove(); ok(); } }; if (navigator.clipboard) navigator.clipboard.writeText(address).then(ok, byHand); else byHand(); };
share.addEventListener('click', () => { if (back) return; if ('share' in navigator) navigator.share({ title: document.title, url: address }).catch(e => { if (e?.name !== 'AbortError') copy(); }); else copy(); });
const other = languageButton(); other.classList.add('share'); document.title = tr('Polandia Rally: a rally stage in your browser', 'Polandia Rally: odcinek specjalny w przeglądarce');
document.getElementById('view')?.remove(); document.documentElement.classList.add('handheld');
document.body.append(h('main', '', img, title, h('div', 'words', ...(room ? [h('h1', '', tr('You are invited to a race', 'Masz zaproszenie do wyścigu')), h('p', '', tr('This is only playable on\u00a0PC. Open the same link there and you are in.', 'Pojedziesz tylko na\u00a0komputerze. Otwórz tam ten sam link i\u00a0wchodzisz do gry.')), share, ...(ONLINE ? [follow] : [])] : [h('h1', '', tr('This is only playable on\u00a0PC', 'Pojedziesz tylko na\u00a0komputerze')), ...(ONLINE ? [h('p', '', tr('While you switch to your PC, you can follow me on\u00a0X.', 'Zanim siądziesz do komputera, możesz mnie zaobserwować na\u00a0X.')), follow, share] : [h('p', '', tr('Open the same address there.', 'Otwórz tam ten sam adres.')), share]), other]))));
document.fonts.ready.then(() => { (window as any).__ready = true; });
