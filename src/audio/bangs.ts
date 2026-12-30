/** Backfires: recordings of bangs in open exhausts (clips.ts, bang.pack), three strengths, each as it is behind the car and as it is in the cabin.
 *
 *  A bang is one blow of a few milliseconds, far above the engine. Whatever presses its tip flat turns the shot into a grunt: so it goes past the compressors of the engine and past the recorder in the cabin, and the engine steps back for a moment, which makes it sound louder than it can be.
 *  When and how hard: only the physics says so (powertrain.ts). Until the recordings are there, engine.ts makes the bangs by itself. */
import { clamp, db, FRAME, Rand, SR, sst, tanh } from './dsp.ts';
import { type Clips, Player } from './clips.ts';

const DT = FRAME / SR, F = () => new Float32Array(FRAME);
const NAMES = ['soft', 'mid', 'hard'];
/** From this strength on a bang is a middle one, a hard one; how loud the three were recorded, dB against the hard one. */
const FROM = [.32, .58], BASE = [-10.5, -5, 0];
/** Loudness of a bang of this strength, dB against the hardest one. A gear change at full throttle has .55 to .75 and has to be a shot already; what crackles at the start line and behind the first bang stays small. */
const loud = (s: number) => -28 * Math.pow(1 - s, 2.2);
/** How loud all of them are, outside one metre behind the pipe, in the cabin behind the recorder; and the ceiling, which only two at once ever come near. */
const OUT = { loud: 6, full: 12 }, IN = { loud: 3, full: 6 };
/** How far the engine steps back for the hardest one, how long it stays there and how fast it comes back, s. */
const DUCK = { deep: .80, hold: .055, back: .100 };

const fill = (y: Float32Array, { loud, full }: typeof OUT) => { for (let i = 0; i < FRAME; i++) y[i] = full * tanh(loud / full * y[i]); };

/** How long a blow lasts for the limiter at the end, s. */
const TIP = .030;

/** Every recording that is played here (tests). */
export const BANGS = NAMES.flatMap(n => ['bang_' + n, 'bang_in_' + n]);

export class Bangs {
  /** one metre behind the pipe; in the cabin, behind the recorder */ readonly out = F(); readonly inside = F();
  /** the engine is multiplied with this, at the start and at the end of the frame */ duck0 = 1; duck1 = 1;
  /** a blow is on its way: it gets all the room there is below the ceiling */ get tip() { return this.sharp > 0; } private sharp = 0; /** the recordings are there */ ready = false; count = 0;
  private r = new Rand(77); private play = new Player([this.out, this.inside], this.r); private back = 0; private hold = 0; private left = 0;

  give(c: Clips) { this.play.give(c); this.ready = BANGS.every(n => this.play.has(n)); }
  clear() { this.play.clear(); this.back = this.hold = this.left = this.sharp = 0; this.duck0 = this.duck1 = 1; }

  /** strength 0 … 1, `late` samples into the frame */
  fire(strength: number, late = 0) {
    const s = clamp(strength, 0, 1), k = s < FROM[0] ? 0 : s < FROM[1] ? 1 : 2, r = this.r, g = db(loud(s) - BASE[k]) * r.lognormal(0, .10), step = r.lognormal(.10 * (.5 - s), .06); this.count++; this.left = .5; this.sharp = late / SR + TIP;
    this.play.play('bang_' + NAMES[k], g, late, step, 0); this.play.play('bang_in_' + NAMES[k], g, late, step, 1);
    this.back = Math.max(this.back, DUCK.deep * sst(-.1, .8, s)); this.hold = late / SR + DUCK.hold;
  }

  /** One frame. Returns whether there is anything to hear. */
  frame(): boolean {
    this.duck0 = this.duck1; if (this.left <= 0) return false; this.left -= DT; this.sharp -= DT; this.out.fill(0); this.inside.fill(0); this.play.run(); fill(this.out, OUT); fill(this.inside, IN); if (this.play.active) this.left = Math.max(this.left, .3);
    if (this.hold > 0) this.hold -= DT; else this.back *= Math.exp(-DT / DUCK.back); if (this.left <= 0) this.back = 0; this.duck1 = 1 - this.back; return true;
  }
}
