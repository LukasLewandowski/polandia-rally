import { h, markup } from './dom';

/** Direction sign: a plate with a point on the right and the black line that real ones have. w × h in 1/100 rem. */
export function sign(w: number, hgt: number, tip = hgt * .42): SVGSVGElement {
  const p = (d: number) => { const t = d * Math.hypot(tip, hgt / 2) / (hgt / 2), q = d * (Math.hypot(tip, hgt / 2) - tip) / (hgt / 2); return `M${d} ${d}H${(w - tip - q).toFixed(1)}L${(w - t).toFixed(1)} ${hgt / 2}L${(w - tip - q).toFixed(1)} ${hgt - d}H${d}Z`; };
  return markup(`<svg class="sign" viewBox="0 0 ${w} ${hgt}" style="width:${w / 100}rem;height:${hgt / 100}rem"><path class="plate" d="${p(3)}"/><path class="rim" d="${p(7.5)}"/></svg>`);
}

/** A sign that is as long as its words: they are measured, and once more when the typeface has arrived. */
export function signFor(text: string): HTMLElement {
  const e = h('div', 'titlesign', h('span', 'place', text)), pen = document.createElement('canvas').getContext('2d')!; let plate: Element | null = null;
  const draw = () => { pen.font = '700 74px Trollvei'; const w = Math.max(330, Math.ceil(pen.measureText(text).width) + 98); plate?.remove(); e.prepend(plate = sign(w, 108, 42)); e.style.width = w / 100 + 'rem'; };
  draw(); void document.fonts.load('700 74px Trollvei', text).then(draw, () => { /* the first drawing stays */ }); return e;
}
