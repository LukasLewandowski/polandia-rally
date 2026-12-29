/** Tyres on gravel, in mud and on snow. What they roll over is a loop of thousands of grains, made of the short sounds of audio.pack: stones for gravel, soft drops into moss for snow that packs. Slow wheels let single grains through, fast ones a dense rush. Road (road.ts) turns the voices of the wet road down by FACTOR and hands over here; on tarmac nothing of this is built.
 *  All loops have the same loudness (rms 1), so the numbers in GRAINS can be compared with each other. */
import type { GroundKind } from '../world/grounds.ts';
import { BLOCK, design, Biquad, Slow, Tape, Voice, type Coef } from './dsp.ts';
import type { Kit } from './kit.ts';

/** How much of each voice of the tarmac is left. film: hiss of the wet film; roar; cave: air in the tyre; hum: tread blocks; scrub: dull tearing of a slide; water: puddles. grit: stones against the arches per wheel at 27 m/s, on clean ground and what loose ground adds; belly: bigger ones against the floor. */
export const FACTOR: Record<GroundKind, { film: number; roar: number; cave: number; hum: number; scrub: number; water: number; grit: [number, number]; belly: number }> = {
  tarmac: { film: 1, roar: 1, cave: 1, hum: 1, scrub: 1, water: 1, grit: [3.2, 210], belly: 0 },
  dry: { film: 0, roar: 1.15, cave: 1.1, hum: 1.35, scrub: 1.7, water: 0, grit: [2.2, 160], belly: 0 },
  gravel: { film: .30, roar: .80, cave: .45, hum: 0, scrub: .55, water: .8, grit: [26, 130], belly: 2.4 },
  mud: { film: .45, roar: .50, cave: .30, hum: 0, scrub: .25, water: 1, grit: [7, 30], belly: .6 },
  snow: { film: 0, roar: .30, cave: .20, hum: 0, scrub: .10, water: 0, grit: [.5, 2], belly: 0 },
};
/** Loudness: single grains, dense grains, what a slide adds (times the dense ones), soft rush of a slide, creak of slow wheels on snow; the last number is for a listener outside. */
export const GRAINS = {
  gravel: { slow: .0075, fast: .0165, slide: 1.3, rush: .0070, creak: 0, out: .46 },
  mud: { slow: .0085, fast: .0110, slide: 1.2, rush: .0110, creak: 0, out: .55 },
  snow: { slow: .0060, fast: .0078, slide: 1.0, rush: .0130, creak: .0050, out: .62 },
};

export class Loose {
  private tapes: Tape[] = []; private slow: Voice[]; private fast: Voice[]; private rush: Voice[]; private creak: Voice[]; private oSlow: Voice[]; private oFast: Voice[]; private oRush: Voice[]; private g: typeof GRAINS.gravel;
  /** 0 … 3 the grains of the wheels, 4, 5 the creak */ private n = new Slow([14, 14, 14, 14, 5, 5], 47); private sum = [0, 0, 0, 0, 0, 0];

  /** wheel, axle = the first bus of the wheels in the cabin and of the two axles outside */
  constructor(kit: Kit, bus: Float32Array[], wheel: number, axle: number) {
    const creaks = kit.ground === 'snow', /** soft lumps instead of stones */ snow = creaks || kit.ground === 'mud', grain = snow ? 'moss' : 'stone'; this.g = GRAINS[kit.ground as keyof typeof GRAINS];
    const make = (y: Float32Array, ...f: Coef[]) => { for (const c of f) new Biquad(c).run(y, y, y.length); let q = 0; for (const x of y) q += x * x; const k = 1 / Math.sqrt(q / y.length); for (let i = 0; i < y.length; i++) y[i] *= k; return y; };
    // in the cabin through sheet metal and carpet, outside as it is
    const few = (r: number) => kit.patter(grain, r, snow ? .7 : 1.0), slow = make(few(snow ? 420 : 260), ...(snow ? [design.lp2(1300), design.hp1(110)] : [design.lp1(2600), design.hp1(160)])), fast = make(few(snow ? 5200 : 3600), ...(snow ? [design.lp2(900), design.hp1(90)] : [design.lp1(1700), design.lp1(5200), design.hp1(140)])), oFast = make(few(snow ? 5200 : 3600), ...(snow ? [design.lp1(1800)] : [design.lp1(5200)]));
    const rush = make(kit.white().d.slice(), ...(snow ? [design.lp1(700), design.lp1(2400), design.hp1(180)] : [design.lp1(1400), design.hp1(260)])), creak = make(few(170), design.peq(620, 5, 20), design.bp1(330, 1150));
    const v = (d: Float32Array, start: number, b: number) => { const t = new Tape(d, Math.round(start * d.length)); this.tapes.push(t); return new Voice(t, bus[b]); }, wheels = [0, 1, 2, 3], axles = [0, 1];
    this.slow = wheels.map(i => v(slow, i * .23, wheel + i)); this.fast = wheels.map(i => v(fast, i * .27, wheel + i)); this.rush = wheels.map(i => v(rush, i * .19, wheel + i)); this.creak = creaks ? axles.map(a => v(creak, a * .4, wheel + 2 * a)) : [];
    this.oSlow = axles.map(a => v(slow, .1 + a * .5, axle + a)); this.oFast = axles.map(a => v(oFast, .1 + a * .5, axle + a)); this.oRush = axles.map(a => v(rush, .1 + a * .5, axle + a));
  }

  /** One wheel. v = m/s, c = contact, ld = load (1 = standing car), dirt = how loose it is, slide 0 … 1.5 */
  wheel(at: number, i: number, v: number, c: number, ld: number, dirt: number, slide: number, inn: boolean) {
    const g = this.g, s = this.sum, V = v / 28, lump = Math.exp(.22 * this.n.v[i]), much = c * (.45 + .55 * Math.min(ld, 2)) * (.62 + .75 * dirt) * lump, a = much * g.slow * Math.min(1, v / 5) * (1.25 - Math.min(V, 1)), b = much * g.fast * Math.pow(V, 1.25) * (1 + g.slide * slide), r = c * g.rush * slide * Math.min(1.3, .25 + V) * (.6 + .6 * dirt);
    if (inn) { this.slow[i].to(at, a); this.fast[i].to(at, b); this.rush[i].to(at, r); } const o = i < 2 ? 0 : 3; s[o] += a; s[o + 1] += b; s[o + 2] += r;
  }
  /** After the four wheels. */
  end(at: number, v: number, inn: boolean, out: boolean) {
    const s = this.sum, g = this.g; for (let a = 0; a < 2; a++) { if (out) { this.oSlow[a].to(at, g.out * s[3 * a]); this.oFast[a].to(at, g.out * s[3 * a + 1]); this.oRush[a].to(at, g.out * s[3 * a + 2]); } if (inn && this.creak.length) this.creak[a].to(at, g.creak * Math.min(1, v / 2) * Math.max(0, 1 - v / 16) * Math.max(0, 1 + .6 * this.n.v[4 + a])); }
    s.fill(0); this.n.next(); for (const t of this.tapes) t.skip(BLOCK);
  }
}
