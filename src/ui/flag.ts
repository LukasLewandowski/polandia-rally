/** The Polish flag beside the name of the stage, as people hold it along the road. A cloth out of narrow strips that go up and down one after the other; the style sheet moves them, nothing runs per picture. */
import { tr } from '../content/lang';
import { h } from './dom';

const STRIPS = 18;

export function polishFlag(): HTMLElement {
  const cloth = h('span', 'cloth'); for (let k = 0; k < STRIPS; k++) { const e = h('i'); e.style.setProperty('--k', String(k / (STRIPS - 1))); cloth.append(e); }
  const f = h('span', 'flag', cloth); f.role = 'img'; f.ariaLabel = tr('Flag of Poland', 'Flaga Polski'); return f;
}
