/** Shader text of the grounds (src/world/grounds.ts): takes parts out of the text for tarmac and puts others in their place. For tarmac every text comes back as it went in, letter for letter. A text that has changed so that a part is not found is an error, in Node too (test/grounds.test.ts). */
import { paved, type GroundKind } from '../world/grounds.ts';

/** Replaces the first `from` by `to`. */
export function swap(text: string, ...pairs: [from: string, to: string][]): string { for (const [a, b] of pairs) { if (!text.includes(a)) throw new Error('a shader has changed, not found: ' + a.slice(0, 80)); text = text.replace(a, () => b); } return text; }
/** Takes a whole function out: from its head to the closing bracket at the beginning of a line, or to the end of the line when it has only one. */
export function without(text: string, ...names: string[]): string {
  for (const n of names) { const a = text.search(new RegExp(`^fn ${n}\\(`, 'm')); if (a < 0) throw new Error(`a shader has changed, no function ${n}`); const line = text.indexOf('\n', a), one = text.slice(a, line).trimEnd().endsWith('}'), end = one ? line + 1 : text.indexOf('\n}\n', a) + 3; text = text.slice(0, a) + text.slice(end); } return text;
}

/** The light on the ground was baked together with the grass, the moss and their small shadows. Snow has buried them: at least what arrives just over them reaches it. */
const OPEN: [string, string][] = [['let cube = ambient_fetch(sd, .05); let base = ground_light(sd, lod) * beside_sky(rel);', 'let cube = ambient_fetch(sd, 1.1); let base = max(ground_light(sd, lod), cube.zp * .93) * beside_sky(rel);']];
export interface GroundTexts { common: string; road: string; land: string; snow: string; roadSnow: string; landSnow: string; roadGravel: string }
/** Dry tarmac: the level of the water lies far below the stones, so nothing is dark, nothing mirrors, and the tyres throw up no foam. */
const DRY: [string, string][] = [
  ['let dep = w - top;', 'w = -40; let dep = w - top;'], ['let damp = cov(max(w, wc)', 'let damp = cov(w'],
  ['u.rough = wider(st * mix(1, .82, damp)', 'u.rough = wider(min(st + .30, .92)'], ['mix(.20, 1, damp)', '.04'], ['mix(.30, .065, damp)', '.55'],
  ['let foam = tyre.y *', 'let foam = 0 * tyre.y *'],
  ['let wet = sat(.6 + i.a.x * 60);', 'let wet = 0.0;'], ['let w = on * (film_share(k, r, .02) + .04);', 'let w = on * .25 * film_share(k, r, .02);'],
];
/** Mud: gravel whose fines have drunk all they can. Dark and glossy, hardly a stone looks out, the scan of stony mud shows nearly everywhere. */
const MUD: [string, string][] = [
  ['const FINES = vec3f(.300, .232, .160); const FINES_DARK = vec3f(.172, .124, .080);', 'const FINES = vec3f(.215, .152, .098); const FINES_DARK = vec3f(.120, .080, .050);'],
  ['grain * .62)', 'grain * .22)'], ['(.30 + .30 * deep) * (1 - .45 * worn)', '(.58 + .30 * deep) * (1 - .25 * worn)'], ['ms * mix(.95, .42, worn)', 'ms * mix(1.25, .75, worn)'],
  ['many * .85,', 'many * .14,'], ['let big = many *', 'let big = .22 * many *'],
  ['u.coat = soak * mix(.05 + .17 * worn * worn, .05, stony)', 'u.coat = soak * mix(.24 + .34 * worn, .08, stony)'], ['mix(.40, .24, worn)', 'mix(.30, .15, worn)'],
  ['mix(vec3f(.205, .172, .134), vec3f(.235, .196, .152)', 'mix(vec3f(.150, .108, .072), vec3f(.170, .124, .084)'],
];
/** Helpers, road and land. */
export function groundCode(kind: GroundKind, t: GroundTexts): string[] {
  if (kind === 'tarmac') return [t.common, t.road, t.land]; if (kind === 'dry') return [t.common, swap(t.road, ...DRY), t.land]; const road = without(t.road, 'road_ground', 'road_simple'); if (kind === 'gravel') return [t.common, road, t.roadGravel, t.land]; if (kind === 'mud') return [t.common, road, swap(t.roadGravel, ...MUD), t.land];
  // the light on the land was baked with the grass and its small shadows; under snow only the large ones are left
  return [swap(t.common, ...OPEN), swap(road, ['sd, i.pix.xy, 0)', 'sd, i.pix.xy, 1.6)']), t.snow, t.roadSnow, swap(without(t.land, 'land_ground', 'land_color'), ['i.k.zw, i.pix.xy, 0)', 'i.k.zw, i.pix.xy, 1.6)']), t.landSnow];
}

/** Snow on what looks up: c = colour, n = normal, at = place (metres), k = how much of it there is. */
const LIES = `
fn snow_lies(c: vec3f, n: vec3f, at: vec3f, k: f32) -> vec3f { let p = at.xy + at.zz * vec2f(.37, .61); let q = sin(p.x * 7.1 + 1.3 * sin(p.y * 4.3)) * sin(p.y * 6.3 + 1.7 * sin(p.x * 5.1)); return mix(c, vec3f(.80, .83, .88), k * smoothstep(.38, .68, n.z + q * .10)); }
`;
/** Stones, bark and trees that are only a picture (scatter_shade.wgsl); leaves are white in their vertices (snow.ts). T.pad = rime on a tree without summer leaves. */
export function plantCode(kind: GroundKind, shade: string): string {
  if (kind !== 'snow') return shade; return LIES + swap(shade,
    ['n = normalize(n + (T * k.x + B * k.y) * q);', 'n = normalize(n + (T * k.x + B * k.y) * q); { let smooth_ = normalize(i.normal); let was = c; c = snow_lies(c, normalize(n + smooth_), i.rel + V.cam, 1); let w = sat((c.b - was.b) * 1.6); n = normalize(mix(n, smooth_, w * .8)); rough = mix(rough, .85, w); ao = mix(ao, 1, w); }'],
    ['o.tone = vary(id, T) * shot_tone(select(.5, 1, T.height < 1.3));', 'o.tone = vary(id, T);'], ['o.misc = vec4f(half, right, 0);', 'o.misc = vec4f(half, right, T.pad);'],
    ['let q = textureSampleGrad(impLight', 'var q = textureSampleGrad(impLight'],
    ['let c = b.rgb * i.tone;', 'let rime = i.misc.w; q.g *= mix(.5, .12, step(.01, rime)); let grey = dot(b.rgb, vec3f(.3, .6, .1)); var c = mix(mix(b.rgb, vec3f(grey) * vec3f(.62, .80, .74), .62), vec3f(.105, .085, .070) + .5 * vec3f(.80, .83, .88), step(.01, rime)) * i.tone; let fresh = noise4(floor(i.uv * vec2f(37, 61)) + floor(i.rect.xy), 0u).x; c = mix(c, vec3f(.80, .83, .88), mix(.97, .55, step(.01, rime)) * (.22 + .78 * smoothstep(-.30, .22, n.z + (fresh - .5) * .6)));']);
}
/** What the wheels throw (src/fx): birth, light, movement, drawing, and what falls from the sky. Dust and powder live longer than spray, spread wider and have a colour; the drops are flakes. */
// a drop is a stroke of light, a flake is not: with the full way of a picture both flakes and thrown snow look like scratches in the film. So they are drawn short, with soft ends
const SOFT: [string, string][] = [
  ['let l = length(way); let e = select(vec2f(1, 0), way / max(l, 1e-4), l > .01); let hl = l * .5; let hw = s.a.w;', 'let far = length(way); let e = select(vec2f(1, 0), way / max(far, 1e-4), far > .01); let hw = s.a.w; let l = min(far * .4, X.size.y * .0016 + 3 * hw); let hl = l * .5;'],
  ['c = c * c * (3 - 2 * c);', 'c = c * c * (3 - 2 * c); c *= 1 - .8 * sat(abs(i.at.x) / (i.size.x + i.size.y));'],
];
export function fxCode(kind: GroundKind, t: { birth: string; move: string; draw: string; rain: string }) {
  if (paved(kind)) return t; const snow = kind === 'snow', mud = kind === 'mud', tint = snow ? 'vec3f(1)' : mud ? 'vec3f(.62, .53, .43)' : 'mix(vec3f(.92, .74, .53), vec3f(.80, .74, .66), sat(F.rain * 3))', bits = snow ? 'vec3f(.78, .81, .86) * (.75 + .25 * roll())' : mud ? 'mix(vec3f(.052, .035, .022), vec3f(.105, .074, .048), roll())' : 'mix(vec3f(.115, .082, .054), vec3f(.20, .175, .145), roll()) * mix(1, .55, sat(F.rain * 3))', life = snow ? '3.4' : mud ? '2.6' : 'select(4.2, 2.6, F.rain > .3)';
  return {
    birth: swap(t.birth, ['p.kind = J.kind; p.life = 2.6;', `p.kind = J.kind; p.life = ${life};`], ['r = clamp(.0026 * exp(.62 * gauss()), .0011, .013);', snow ? 'r = clamp(.0030 * exp(.55 * gauss()), .0012, .009);' : 'r = clamp(.0032 * exp(.62 * gauss()), .0012, .014);']),
    move: swap(t.move, ['var r = .050 + .19 * sqrt(a);', 'var r = .060 + .34 * sqrt(a);'], ['exp(-a / 1.1)', 'exp(-a / 2.8) * mix(.34, 1, smoothstep(.05, .5, a))'], ['select(vec3f(1), vec3f(.10, .095, .09), m.kind == 16u)', `select(select(vec3f(1), ${tint}, m.kind == 10u), vec3f(.10, .095, .09), m.kind == 16u)`], ['var tint = vec3f(.055, .042, .030);', `var tint = ${bits};`], ['let c = air_light(s.p, rel, s.p.z - d.p.z, .72);', `let c = air_light(s.p, rel, s.p.z - d.p.z, .72) * ${snow ? '1.1' : 'vec3f(.62, .52, .40)'};`]),
    draw: swap(t.draw, ['sun / sum.w), p) * tau, tau);', `sun / sum.w) * ${tint}, p) * tau, tau);`], ...(snow ? SOFT : [])),
    rain: !snow ? t.rain : swap(t.rain, ['let r = .00058 * exp(.38 * gauss()); let fall = 9.65 - 10.3 * exp(-1200 * r);', 'let r = .0021 * exp(.32 * gauss()); let fall = .85 + .6 * roll();'], ['vec2f(gauss(), gauss()) * .25', 'vec2f(gauss(), gauss()) * .45'], ['min(hide * 6, .20)', 'min(hide * 2.4, .92)'], ['smoothstep(.35, 1.0, g.now.z)', 'smoothstep(.6, 1.8, g.now.z)'], ['let l = length(way); let e = select(vec2f(0, 1), way / max(l, 1e-4), l > .01); let px = hs.x / (V.tanX * g.now.z);', 'let far = length(way); let e = select(vec2f(0, 1), way / max(far, 1e-4), far > .01); let px = hs.x / (V.tanX * g.now.z); let l = min(far * .4, X.size.y * .0016 + 3 * r * px);'], ['across * smoothstep(0, .35, along)', 'across * smoothstep(0, .8, along)']),
  };
}
/** The sheet that a wheel tears out of a puddle (sheet.wgsl): brown in mud. */
export const sheetOf = (kind: GroundKind, code: string): string => kind !== 'mud' ? code : swap(code, ['return vec4f(i.c * (a *', 'return vec4f(i.c * vec3f(.56, .45, .33) * (a *']);
/** Posts, signs, fences (props.wgsl). */
export function propsCode(kind: GroundKind, code: string): string { return kind !== 'snow' ? code : LIES + swap(code, ['s.rough = max(r.g, .12); s.metal = r.b; return s;', 's.rough = max(r.g, .12); s.metal = r.b; s.albedo = snow_lies(s.albedo, normalize(s.normal + N), i.rel + V.cam, 1); s.metal *= 1 - smoothstep(.38, .68, N.z); return s;']); }
