/** Another livery than the one in the pictures (Livery in src/content/cars.ts): other colours and another start number, for the second car of an online race, so that the two can be told apart, and for a car that wears its own. It is made on the graphics card out of that picture while the page loads, nothing more has to be downloaded.
 *
 *  What is paint is told by the material: clear coat, and not as smooth as glass. So lamps, tyres, plastic and mud stay as they are, and dirt and shade of the first livery stay in the second one. The numbers are painted over and written anew in the typeface of the game. */
import { shader } from '../core/gpu';
import type { Paint } from '../content/cars';
import type { Textures } from '../core/textures';


const STRIP = 1024, SHEET = 704, INK = '#16140f';
/** Fields of the picture in which the number stands. All of them are mirrored: turn 0 reads downwards, 1 upwards, 2 is upside down, 3 upright. x, y, w, h: what is cleaned and written anew; at: middle of each figure; high: height of the figures, all in texels. clean: 1 = white figures on paint, 2 = black ones on the plate of a door, 3 = a whole number plate, 4 = white letters on the navy band of a door, 5 = the crew on a pane (all three PLATE). */
interface Field { x: number; y: number; w: number; h: number; at: [number, number][]; high: number; turn: 0 | 1 | 2 | 3; heavy: boolean; clean: 1 | 2 }
const FIELDS: Field[] = [
  { x: 162, y: 1712, w: 272, h: 440, at: [[299, 2032], [299, 1836]], high: 245, turn: 1, heavy: true, clean: 1 },            // roof
  { x: 1078, y: 2420, w: 192, h: 302, at: [[1174, 2497], [1174, 2640]], high: 172, turn: 0, heavy: true, clean: 2 },          // left door
  { x: 2866, y: 2478, w: 192, h: 302, at: [[2963, 2702], [2963, 2559]], high: 172, turn: 1, heavy: true, clean: 2 },          // right door
];
/** The number plates, at the back and at the front: Polish ones, white with a blue strip. In the picture the back one is Norwegian and at the front only letters stand on the bumper. x, y, w, h as above; from: place in the picture to a place on the upright plate, u to the right and v down, in texels; box: the plate in u and v; high: height of the letters; line: its frame. says: no plate but the name of the rally and its YEAR above the number on each door, where the picture has the first name of the game. crew: names and flags on the panes at the back. These are sheets of their own that show only where the orm picture covers them, so crew() writes that one, too. draw: a sticker with a picture of its own. */
interface Plate { x: number; y: number; w: number; h: number; from: (x: number, y: number) => [number, number]; box: [number, number, number, number]; high: number; line: number; says?: string; crew?: true; draw?: (q: CanvasRenderingContext2D, text: string) => void }
const PLATE: Plate[] = [
  { x: 3922, y: 216, w: 96, h: 474, from: (x, y) => [706 - y, 4030 - x + (706 - y) * .0112], box: [18, 16, 469, 89], high: 62, line: 0 },             // it hangs a little askew and has a frame already
  // the picture of the bumper is bent: fitted to the mesh, so that the plate is straight on the car (error below 1 mm)
  { x: 1916, y: 3086, w: 128, h: 35, from: (x, y) => { const a = (x - 1980) / 60, b = (y - 3104.5) / 15; return [x - 1900 - 1.24 * a * b, 3140 - y - 2.29 * a * a]; }, box: [19, 21, 122, 29], high: 17, line: 1.4 },
  { x: 1016, y: 2404, w: 32, h: 312, from: (x, y) => [y - 2390, x - 994], box: [14, 22, 312, 32], high: 23, line: 0, says: 'POLANDIA RALLY' }, { x: 3089, y: 2480, w: 32, h: 312, from: (x, y) => [2806 - y, 3140 - x], box: [14, 19, 312, 32], high: 23, line: 0, says: 'POLANDIA RALLY' },
  { x: 1060, y: 3688, w: 682, h: 174, from: (x, y) => [x - 1060, 3862 - y], box: [0, 0, 682, 174], high: 46, line: 0, crew: true }, { x: 3368, y: 3588, w: 682, h: 174, from: (x, y) => [4050 - x, y - 3588], box: [0, 0, 682, 174], high: 46, line: 0, crew: true },
  { x: 2822, y: 1522, w: 94, h: 94, from: (x, y) => [y - 1522, x - 2822], box: [0, 0, 94, 94], high: 0, line: 0, draw: passed }, { x: 608, y: 1874, w: 94, h: 94, from: (x, y) => [y - 1874, x - 608], box: [0, 0, 94, 94], high: 0, line: 0, draw: passed },
];
const YEAR = '1990';
/** The round stickers of the scrutineers on the panes, inside their golden rim. Middle: 46.3 down the picture, 46.5 across it. */
function passed(q: CanvasRenderingContext2D) {
  q.beginPath(); q.ellipse(46.3, 46.5, 42.2, 44.2, 0, 0, 7); q.clip(); q.fillStyle = '#eae9e3'; q.fillRect(0, 0, 94, 94); q.fillStyle = '#1d522b'; q.fillRect(0, 33, 94, 27);
  q.fillStyle = '#eae9e3'; q.font = '700 20px Rally, sans-serif'; q.fillText('KONTROLA', 46.3, 53.6, 74); q.fillStyle = INK; q.font = '700 14px Rally, sans-serif'; q.fillText('POLANDIA', 46.3, 27.5, 52); q.font = '700 20px Rally, sans-serif'; q.fillText(YEAR, 46.3, 79, 46);
}
/** The paper label on the dashboard, inside its frame. */
const LABEL: Plate = { x: 196, y: 3744, w: 42, h: 34, from: (x, y) => [238 - x, y - 3744], box: [0, 0, 42, 34], high: 0, line: 0, draw: (q, text) => {
  q.fillStyle = '#c5c4bd'; q.fillRect(0, 0, 42, 34); q.fillStyle = '#4a4a45'; q.font = '700 7.2px Rally, sans-serif'; q.fillText('POLANDIA RALLY', 21, 8, 39); q.font = '700 5.6px Rally, sans-serif'; q.fillText('KONTROLA', 21, 14.4, 28); q.fillText('AUTO', 9.5, 30.5, 13); q.fillStyle = '#2c2c29'; q.font = '700 17px Rally, sans-serif'; q.fillText(text, 28.5, 30.5, 22);
} };
/** Driver and co-driver, blood group */
const CREW = [['JANUSZ NOSACZ', 'A+'], ['TATA MARCINA', '0+']];
const ALL: { x: number; y: number; w: number; h: number; clean: 1 | 2 | 3 | 4 | 5 }[] = [...FIELDS, ...PLATE.map(p => ({ ...p, clean: p.crew ? 5 as const : p.says ? 4 as const : 3 as const }))];
/** Where the name of the car stands: on both sills, on the mudflaps and on the tailgate. A car with another name gets a clean piece from beside it (from: so many texels away, in the same strip) and its own name on that. */
const NAMES: (Pick<Field, 'x' | 'y' | 'w' | 'h' | 'high' | 'turn'> & { from: [number, number] })[] = [
  { x: 1306, y: 2498, w: 42, h: 134, high: 27, turn: 0, from: [0, -132] }, { x: 2789, y: 2553, w: 42, h: 138, high: 27, turn: 1, from: [0, 138] },
  { x: 1504, y: 3140, w: 38, h: 112, high: 25, turn: 0, from: [-62, 0] }, { x: 2224, y: 3174, w: 110, h: 38, high: 25, turn: 2, from: [112, 0] }, { x: 2374, y: 3212, w: 108, h: 38, high: 25, turn: 3, from: [-148, 0] }, { x: 16, y: 3132, w: 110, h: 38, high: 25, turn: 3, from: [0, -42] },
  { x: 2736, y: 3612, w: 92, h: 40, high: 26, turn: 2, from: [0, -52] },                                                      // on the tailgate the name was of raised letters, bent.ts takes them away
];
/** The mudflaps, red rubber without clear coat, front and back of each, no more than that (a tyre lies close by): x0, y0, x1, y1. */
const FLAPS = [[2204, 3143, 2353, 3274], [1011, 1703, 1151, 1826], [3375, 1839, 3515, 1962], [2355, 3149, 2504, 3279], [3873, 2855, 4013, 2983], [4, 3058, 141, 3207], [2035, 3149, 2175, 3277], [1431, 3126, 1579, 3262]];
/** Stickers and lettering that keep their colours: x0, y0, x1, y1. */
const KEEP = [[84, 990, 340, 1078], [1398, 1008, 1660, 1106], [76, 150, 160, 306], [1050, 2740, 1240, 2900], [2930, 2790, 3085, 2950], [1240, 3020, 1370, 3070], [2590, 3020, 2715, 3070], [2920, 3140, 3870, 3260], [1100, 3680, 1770, 3880], [3340, 3580, 4096, 3780], [1780, 2480, 2310, 2562], [2080, 2760, 2630, 2850], [590, 1850, 730, 1990]];
/** The two plates on the doors and that at the back, whole. */
const PLATES = [[994, 2390, 1304, 2745], [2832, 2446, 3140, 2806], [3918, 200, 4030, 706]];
const box = (r: number[]) => `vec4f(${r.map(v => v.toFixed(1)).join(', ')})`;

const CODE = /* wgsl */`
struct Look { body: vec4f, stripes: vec4f, rear: vec4f, roof: vec4f, rims: vec4f, start: vec4u }                    // rims.w: 1 = they are painted too; start: first row of this strip, y: 1 = a car with a name of its own, z: 1 = only the number plates are new
@group(0) @binding(0) var was: texture_2d<f32>; @group(0) @binding(1) var orm: texture_2d<f32>; @group(0) @binding(2) var marks: texture_2d<f32>; @group(0) @binding(3) var now: texture_storage_2d<rgba8unorm, write>; @group(0) @binding(4) var<uniform> L: Look;
const KEEP = array<vec4f, ${KEEP.length + PLATES.length}>(${[...KEEP, ...PLATES].map(box).join(', ')});
/** x, y, w, h of a field; its place on the sheet with the figures, how it is cleaned */
const FIELD = array<vec4f, ${ALL.length}>(${ALL.map(f => box([f.x, f.y, f.w, f.h])).join(', ')}); const SHEET = array<vec3f, ${ALL.length}>(@@);
const NAME = array<vec4f, ${NAMES.length}>(${NAMES.map(f => box([f.x, f.y, f.w, f.h])).join(', ')}); const LABEL = array<vec4f, ${NAMES.length}>(##); const FLAPS = array<vec4f, ${FLAPS.length}>(${FLAPS.map(box).join(', ')});
const BAND = vec3f(0.129, 0.161, 0.302); const CREAM = select(vec3f(.7682, .7230, .6172), vec3f(.66, .64, .585), BARE); const RED = vec3f(.3467, .0065, .0091); const NAVY = select(vec3f(.0060, .0144, .0742), vec3f(.0125, .030, .088), BARE);
fn lin(c: vec3f) -> vec3f { return select(pow((c + .055) / 1.055, vec3f(2.4)), c / 12.92, c <= vec3f(.04045)); }
fn enc(c: vec3f) -> vec3f { return select(1.055 * pow(c, vec3f(1 / 2.4)) - .055, c * 12.92, c <= vec3f(.0031308)); }
fn bright(c: vec3f) -> f32 { return dot(c, vec3f(.2126, .7152, .0722)); }
@compute @workgroup_size(8, 8) fn repaint(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(was); if (any(id.xy >= size)) { return; } let at = vec2u(id.x, id.y + L.start.x); let p = vec2f(at) + .5; var aside = vec2i(0); var ink = 0.0; let only = L.start.z == 1u; let own = L.start.y == 1u && !BARE;
  if (own) { var name = NAME; var label = LABEL; for (var k = 0; k < ${NAMES.length}; k++) { let q = p - name[k].xy; if (all(q > vec2f(0)) && all(q < name[k].zw)) { aside = vec2i(label[k].zw); ink = textureLoad(marks, vec2u(label[k].xy + q), 0).a; } } }
  let s = lin(textureLoad(was, vec2i(id.xy) + aside, 0).rgb); let o = textureLoad(orm, vec2i(at) + aside, 0).rgb; var c = s;
  var keep = KEEP; var field = FIELD; var sheet = SHEET; var kept = false; for (var k = 0; k < ${KEEP.length + PLATES.length}; k++) { let r = keep[k]; if (all(p > r.xy) && all(p < r.zw)) { kept = true; } }
  if (!only && (BARE || !kept)) {
    let paint = select(smoothstep(.2, .55, o.r), smoothstep(.4, .6, o.r), BARE) * step(.1, o.g); let red = sat((s.r - max(s.g, s.b)) * 3.6) * step(s.g, .2); let blue = sat((s.b - s.r) * 14);
    if (L.rims.w > .5 && !BARE) { let gold = sat((s.r - s.b) / max(s.r, .001) * 2.2 - .7) * step(s.b, s.g) * step(s.g, s.r) * smoothstep(.12, .32, o.b) * step(o.b, .72) * step(o.r, .5); c = mix(c, L.rims.rgb * clamp(bright(s) / .30, .15, 1.25), gold); }
    let bare = c; c = mix(bare, mix(mix(s / CREAM * L.body.rgb, L.stripes.rgb * clamp(bright(s) / bright(RED), .25, 1.2), red), L.rear.rgb * clamp(bright(s) / bright(NAVY), .25, 1.2), blue), paint);
  }
  if (own) { var flap = FLAPS; for (var k = 0; k < ${FLAPS.length}; k++) { if (all(p > flap[k].xy) && all(p < flap[k].zw)) { c = mix(c, L.stripes.rgb * clamp(bright(s) / bright(RED), .25, 1.2), sat((s.r - max(s.g, s.b)) / max(s.r, .001) * 1.5) * step(o.r, .3)); } } c = mix(c, vec3f(.52, .51, .47), ink * .85); }
  for (var k = 0; k < ${ALL.length} && !BARE; k++) {
    let r = field[k]; if (only && sheet[k].z < 2.5) { continue; } let q = p - r.xy; if (any(q < vec2f(0)) || any(q > r.zw)) { continue; } let mark = textureLoad(marks, vec2u(sheet[k].xy + q), 0); let edge = sat(min(min(q.x, q.y), min(r.z - q.x, r.w - q.y)) / 6);
    if (sheet[k].z < 1.5) { c = mix(c, L.rear.rgb, sat((bright(s) - 1.3 * bright(NAVY)) * 40)); c = mix(c, L.roof.rgb, mark.a); }
    else if (sheet[k].z > 4.5) { c = mix(vec3f(.006), lin(mark.rgb), step(.01, mark.a)); }
    else if (sheet[k].z > 3.5) { c = mix(mix(s, lin(BAND), sat((bright(s) - .035) * 25)), lin(mark.rgb), mark.a); }
    else if (sheet[k].z > 2.5) { let fresh = lin(mark.rgb); c = mix(c, mix(fresh, max(fresh, vec3f(bright(s))), smoothstep(.5, .75, fresh.b)), mark.a); }
    else { let paper = vec3f(.80, .79, .75); c = mix(s, max(s, paper * (.90 + .1 * bright(s))), edge); c = mix(c, lin(vec3f(.086, .078, .06)), mark.a * .96); }
  }
  textureStore(now, at, vec4f(enc(c), 1));
}
fn sat(x: f32) -> f32 { return clamp(x, 0, 1); }`;

const linear = (hex: string) => [1, 3, 5].map(k => { const v = parseInt(hex.slice(k, k + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
/** All fields under and beside each other on one sheet. */
function places() { const o: [number, number][] = []; let x = 0, y = 0, row = 0; for (const f of [...ALL, ...NAMES]) { if (x + f.w > SHEET) { x = 0; y += row; row = 0; } o.push([x, y]); x += f.w; row = Math.max(row, f.h); } return { at: o, high: y + row }; }

/** One of them as it has to lie in the picture. text: what stands on a number plate. */
function laid(f: Plate, text: string): ImageData {
    const [u, v, w, h] = f.box, Z = f.crew ? 2 : 6, N = f.crew ? 2 : 4, blue = h * .37, r = h * .125, mid = blue / 2, b = document.createElement('canvas'); b.width = w * Z; b.height = h * Z; const q = b.getContext('2d', { willReadFrequently: true })!; q.scale(Z, Z); q.textAlign = 'center';
    if (f.draw) f.draw(q, text); else if (f.crew) CREW.forEach(([who, blood], i) => {
      const y = 45 + i * 83; q.fillStyle = '#ecebe6'; q.font = `700 ${f.high / .795}px Rally, sans-serif`; q.save(); q.translate(252, y + f.high / 2); q.scale(Math.min(1, 476 / q.measureText(who).width), 1); q.fillText(who, 0, 0); q.restore();
      q.fillRect(517, y - 26, 72, 26); q.fillStyle = '#d4213d'; q.fillRect(517, y, 72, 26); q.fillStyle = '#ecebe6'; q.font = '500 34px Rally, sans-serif'; q.fillText(blood, 635, y + 12);
    }); else if (f.says) { const size = f.high / .795; q.fillStyle = '#ecebe6'; q.font = `700 ${size}px Rally, sans-serif`; q.save(); q.translate(131, h / 2 + f.high / 2); q.scale(Math.min(1, 238 / q.measureText(f.says).width), 1); q.fillText(f.says, 0, 0); q.restore(); q.fillStyle = q.strokeStyle = '#ecebe6'; q.lineWidth = .8; q.font = '500 22px Rally, sans-serif'; q.fillText(YEAR, 286, h / 2 + 8); q.strokeText(YEAR, 286, h / 2 + 8); } else {
    q.beginPath(); q.roundRect(0, 0, w, h, h * .06); q.clip(); q.fillStyle = '#e7e7e3'; q.fillRect(0, 0, w, h); q.fillStyle = '#123a8c'; q.fillRect(0, 0, blue, h); q.fillStyle = '#f4c81e'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; q.beginPath(); q.arc(mid + Math.sin(a) * r, h * .29 - Math.cos(a) * r, h * .021, 0, 7); q.fill(); }
    q.fillStyle = '#f2f2ee'; q.font = `700 ${h * .30}px Rally, sans-serif`; q.fillText('PL', mid, h * .84, blue * .8);
    const size = f.high / .72; q.fillStyle = q.strokeStyle = INK; q.font = `500 ${size}px Rally, sans-serif`; q.letterSpacing = `${size * .035}px`; q.save(); q.translate(blue + (w - blue) / 2, h / 2 + f.high / 2); q.scale(Math.min(1.05, (w - blue - h * .4) / q.measureText(text).width), 1); q.lineWidth = size * .045; q.fillText(text, 0, 0); q.strokeText(text, 0, 0); q.restore();
    if (f.line) { q.lineWidth = f.line * 2; q.beginPath(); q.roundRect(0, 0, w, h, h * .06); q.stroke(); } }
    // every texel looks up what lies under it, the mean of N x N places
    const A = q.getImageData(0, 0, b.width, b.height).data, o = q.createImageData(f.w, f.h);
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const sum = [0, 0, 0, 0]; for (let n = 0; n < N * N; n++) { const [U, V] = f.from(f.x + x + (n % N + .5) / N, f.y + y + (Math.floor(n / N) + .5) / N), X = Math.floor((U - u) * Z), Y = Math.floor((V - v) * Z); if (X < 0 || Y < 0 || X >= b.width || Y >= b.height) continue; const i = (Y * b.width + X) * 4, a = A[i + 3]; for (let c = 0; c < 3; c++) sum[c] += A[i + c] * a; sum[3] += a; }
      const i = (y * f.w + x) * 4; for (let c = 0; c < 3; c++) o.data[i + c] = sum[3] ? sum[c] / sum[3] : 0; o.data[i + 3] = sum[3] / (N * N);
    }
    return o;
}
const letters = (text: string) => Promise.all(['700', '500'].map(w => document.fonts.load(`${w} 200px Rally`, text))).catch(() => {});
/** The names of the crew in the orm picture of the outside: how much of the pane they cover. For TextureOptions.change. */
export async function crew(d: GPUDevice) {
  await letters(CREW.join('')); return written(d, PLATE.filter(f => f.crew).map(f => { const o = laid(f, '').data; for (let i = 0; i < o.length; i += 4) { o[i] = o[i + 3]; o[i + 1] = 115; o[i + 2] = 0; o[i + 3] = 255; } return { f, o }; }));
}
/** The label on the dashboard in the picture of the cabin, with the start number of the car. For TextureOptions.change. */
export async function label(d: GPUDevice, number: number) { await letters('POLANDIA RALLY KONTROLA AUTO 0123456789'); return written(d, [{ f: LABEL, o: laid(LABEL, String(number)).data }]); }
function written(d: GPUDevice, parts: { f: Plate; o: Uint8ClampedArray }[]) {
  return (enc: GPUCommandEncoder, picture: GPUTexture) => { if (picture.width !== 4096) return; for (const { f, o } of parts) {
    const row = Math.ceil(f.w / 64) * 256, b = d.createBuffer({ size: row * f.h, usage: GPUBufferUsage.COPY_SRC, mappedAtCreation: true }), t = new Uint8Array(b.getMappedRange());
    for (let y = 0; y < f.h; y++) t.set(o.subarray(y * f.w * 4, (y + 1) * f.w * 4), y * row);
    b.unmap(); enc.copyBufferToTexture({ buffer: b, bytesPerRow: row }, { texture: picture, origin: [f.x, f.y] }, [f.w, f.h]); d.queue.onSubmittedWorkDone().then(() => b.destroy());
  } };
}

/** The figures of all fields, turned and mirrored as the picture wants them. */
async function sheet(n: number, name: string | null, plate: string): Promise<HTMLCanvasElement> {
  const c = document.createElement('canvas'), P = places(); c.width = SHEET; c.height = P.high; const g = c.getContext('2d')!, two = String(n).padStart(2, '0'); await letters(two + 'PL' + YEAR + PLATE.map(p => p.says ?? '').join('') + plate + CREW.join('') + 'KONTROLA' + (name ?? ''));
  FIELDS.forEach((f, k) => {
    const [ox, oy] = P.at[k], size = f.high / (f.heavy ? .795 : .72), stroke = f.heavy ? size * .075 : 0; g.save(); g.beginPath(); g.rect(ox, oy, f.w, f.h); g.clip(); g.fillStyle = g.strokeStyle = INK; g.lineJoin = 'miter'; g.lineWidth = stroke; g.font = `${f.heavy ? 700 : 500} ${size}px Rally, sans-serif`; g.textBaseline = 'alphabetic';
    const text = f.heavy ? String(n) : two, mid = [0, 1].map(k => (f.at[0][k] + f.at[1][k]) / 2);                 // one figure stands in the middle; a number plate keeps its nought
    [...text].forEach((t, j) => {
      const m = g.measureText(t), u = -(m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, v = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, [X, Y] = text.length === 1 ? mid : f.at[j], x = ox + X - f.x, y = oy + Y - f.y;
      if (f.turn === 0) g.setTransform(0, 1, 1, 0, x, y); else if (f.turn === 1) g.setTransform(0, -1, -1, 0, x, y); else g.setTransform(1, 0, 0, -1, x, y); g.fillText(t, u, v); if (stroke) g.strokeText(t, u, v);
    }); g.restore();
  });
  PLATE.forEach((f, k) => { const [ox, oy] = P.at[FIELDS.length + k]; g.putImageData(laid(f, plate + two), ox, oy); });
  if (name) NAMES.forEach((f, k) => {
    const [ox, oy] = P.at[ALL.length + k], x = ox + f.w / 2, y = oy + f.h / 2, long = Math.max(f.w, f.h) - 12; g.save(); g.fillStyle = INK; g.font = `700 ${f.high / .795}px Rally, sans-serif`; g.textBaseline = 'alphabetic'; const m = g.measureText(name), wide = m.actualBoundingBoxRight - m.actualBoundingBoxLeft, q = Math.min(1, long / wide);
    if (f.turn === 0) g.setTransform(0, q, q, 0, x, y); else if (f.turn === 1) g.setTransform(0, -q, -q, 0, x, y); else if (f.turn === 2) g.setTransform(q, 0, 0, -q, x, y); else g.setTransform(-q, 0, 0, q, x, y); g.fillText(name, -wide / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); g.restore();
  }); return c;
}

/** The picture of the first livery to that of another one. orm: clear coat, roughness, metal of the same car. bare: it is that of the metal behind the bodywork, which has no numbers and no stickers. */
export async function repaint(d: GPUDevice, textures: Textures, picture: ImageBitmap, orm: GPUTexture, { number, paint: look, plate, name = null }: { number: number; /** null = only the number plates are new */ paint: Paint | null; /** what stands on the number plate before the start number */ plate: string; /** what the car is called, if that is not what stands in the picture */ name?: string | null }, bare = false): Promise<GPUTexture> {
  const SIZE = bare ? 2048 : 4096; if (picture.width !== SIZE || picture.height !== SIZE || orm.width !== SIZE) throw new Error('the livery has another size'); const P = places(), c = await sheet(number, name, plate), U = GPUTextureUsage;
  const marks = d.createTexture({ size: [c.width, c.height], format: 'rgba8unorm', usage: U.TEXTURE_BINDING | U.COPY_DST | U.RENDER_ATTACHMENT, label: 'start number' }); d.queue.copyExternalImageToTexture({ source: c }, { texture: marks, premultipliedAlpha: false }, [c.width, c.height]);
  const pipe = await d.createComputePipelineAsync({ label: 'livery', layout: 'auto', compute: { module: shader(d, `const BARE = ${bare};\n` + CODE.replace('@@', ALL.map((f, k) => `vec3f(${P.at[k][0]}.0, ${P.at[k][1]}.0, ${f.clean}.0)`).join(', ')).replace('##', NAMES.map((f, k) => `vec4f(${P.at[ALL.length + k][0]}.0, ${P.at[ALL.length + k][1]}.0, ${f.from[0]}.0, ${f.from[1]}.0)`).join(', ')), 'livery'), entryPoint: 'repaint' } }), strip = d.createTexture({ size: [SIZE, STRIP], format: 'rgba8unorm', usage: U.TEXTURE_BINDING | U.COPY_DST, label: 'livery, strip' }), trash: (GPUBuffer | GPUTexture)[] = [marks, strip];
  const t = textures.source(picture, { kind: 'color', label: `${bare ? 'under' : 'exterior'}, livery ${number}`, change: (enc, tmp) => {
    for (let y = 0; y < SIZE; y += STRIP) {
      const u = d.createBuffer({ size: 96, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }); trash.push(u); d.queue.writeBuffer(u, 0, new Float32Array(look ? [look.body, look.stripes, look.rear, look.roof].flatMap(h => [...linear(h), 0]).concat(look.rims ? [...linear(look.rims), 1] : [0, 0, 0, 0]) : new Array<number>(20).fill(0))); d.queue.writeBuffer(u, 80, new Uint32Array([y, name && look ? 1 : 0, look ? 0 : 1, 0])); enc.copyTextureToTexture({ texture: tmp, origin: [0, y] }, { texture: strip }, [SIZE, STRIP]);
      const p = enc.beginComputePass({ label: 'livery' }); p.setPipeline(pipe); p.setBindGroup(0, d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [strip.createView(), orm.createView(), marks.createView(), tmp.createView({ baseMipLevel: 0, mipLevelCount: 1 }), { buffer: u }].map((resource, binding) => ({ binding, resource })) })); p.dispatchWorkgroups(SIZE / 8, STRIP / 8); p.end();
    }
  } }); d.queue.onSubmittedWorkDone().then(() => trash.forEach(x => x.destroy())); return t;
}
