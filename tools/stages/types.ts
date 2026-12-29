/** What a stage is: some forty lines (nordskog.ts, vinterhei.ts, skyggedal.ts). Everything else is worked out from the data of Trollvei. */

/** A piece of the scenery of Trollvei: `length` metres of the new stage look like Trollvei from `from` on. flip: left and right are exchanged; back: seen in the other direction (`from` is then the end where the new stage enters it). */
export interface Block { length: number; from: number; flip?: boolean; back?: boolean }
export interface Curve { /** s and value, straight lines in between */ [i: number]: readonly [number, number] }

export interface StageDef {
  id: string; name: string; seed: number;
  /** the road: length and radius of every piece, 0 = straight, + = right-hand bend. Together 1604 m. The first 60 m and the last 100 m have to be straight. */
  bends: readonly (readonly [length: number, radius: number])[];
  /** metres over which a bend begins and ends */
  ease?: number;
  /** places and heights of the road, rounded over `soft` metres */
  hills: readonly (readonly [s: number, z: number])[]; soft?: number;
  /** humps on top of it: middle, height, half length */
  crests?: readonly (readonly [s: number, height: number, half: number])[];
  /** cross slope per curvature, and its limit */
  bank?: readonly [gain: number, most: number];
  blocks: readonly Block[];
  /** how much of the relief far beside the road is left; what is added to it at (s, d), 0 for |d| < 6 */
  relief?: number; land?: (s: number, d: number) => number;
  /** share of the plants of a class (1 = as in Trollvei, 2 = twice as many); `s` as second argument for changes along the road */
  plants: Record<string, number | ((s: number, d: number) => number)>;
  /** low plants on open land, 20 to 130 m beside the road: how many on 100 m², and their size */
  cover?: Record<string, readonly [number, number]>;
  /** size of the plants of a class */
  size?: Record<string, number>;
  /** 0 = light of the wood as it was baked … 1 = open sky, where trees have gone */
  open?: number | ((s: number) => number);
  /** share of the light that open ground throws back: .1 = grass, .6 = snow */
  bounce?: number;
  /** more or less water on the road */
  water?: number;
  /** the low sun: where from (degrees, like a heading), and between which places it shines. The same numbers stand in `suns` of src/content/stages.ts. */
  sun?: { azimuth: number; elevation: number; from: number; to: number };
  /** arrow boards at bends that are tighter than this radius, warning signs before them */
  boards?: number;
  /** place of the jump that the co-driver calls, 0 = none */
  jump?: number;
}
export const LENGTH = 1604;
