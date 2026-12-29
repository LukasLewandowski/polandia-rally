/** Writes what src/core/pack.ts and the picture reader of the browser read: data files (the squeezed kind of pipeline/lib/squeeze.mjs) and PNG pictures. The same input gives the same bytes. */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import fs from 'node:fs'; import zlib from 'node:zlib';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
await MeshoptEncoder.ready;

export type Hint = 'vertex' | 'index' | undefined;
export interface ArrayIn { data: ArrayBufferView; shape: number[]; dtype?: string; hint?: Hint }
const NAME = new Map<unknown, string>([[Uint8Array, 'u8'], [Int8Array, 'i8'], [Uint16Array, 'u16'], [Int16Array, 'i16'], [Uint32Array, 'u32'], [Int32Array, 'i32'], [Float32Array, 'f32']]);
/** gzip whose header does not name the system it was made on */
const gz = (a: Uint8Array) => { const b = zlib.gzipSync(a, { level: 6 }); b[9] = 255; return b; };

export function packBytes(meta: unknown, arrays: Record<string, ArrayIn>): Buffer {
  const table: Record<string, unknown> = {}, blobs: Buffer[] = []; let off = 0;
  for (const [k, q] of Object.entries(arrays)) {
    const a = new Uint8Array(q.data.buffer, q.data.byteOffset, q.data.byteLength), size = q.data.BYTES_PER_ELEMENT, e: any = { dtype: q.dtype ?? NAME.get(q.data.constructor), shape: q.shape, rawBytes: a.length }; if (q.shape.reduce((x, y) => x * y, 1) * size !== a.length) throw new Error(`${k}: ${q.shape} does not fit ${a.length} bytes`);
    let best: Buffer, codec: string;
    if (q.hint === 'vertex') { e.hint = 'vertex'; e.count = q.shape[0]; e.stride = q.shape.slice(1).reduce((x, y) => x * y, 1) * size; best = gz(MeshoptEncoder.encodeVertexBuffer(a, e.count, e.stride)); codec = 'mvgz'; }
    else if (q.hint === 'index') { e.hint = 'index'; e.count = a.length / size; e.stride = size; best = gz(MeshoptEncoder.encodeIndexBuffer(a, e.count, size)); codec = 'migz'; }
    else { best = gz(a); codec = 'gz'; }
    if (best.length > a.length * .98) { best = Buffer.from(a); codec = 'raw'; }
    Object.assign(e, { codec, offset: off, bytes: best.length }); table[k] = e; const pad = Buffer.alloc((8 - best.length % 8) % 8); blobs.push(best, pad); off += best.length + pad.length;
  }
  let j = Buffer.from(JSON.stringify({ meta, arrays: table })); j = Buffer.concat([j, Buffer.alloc((8 - (8 + j.length) % 8) % 8, 32)]); const head = Buffer.alloc(8); head.write('VPK1', 'latin1'); head.writeUInt32LE(j.length, 4); return Buffer.concat([head, j, ...blobs]);
}
export function writePack(file: string, meta: unknown, arrays: Record<string, ArrayIn>): number { const b = packBytes(meta, arrays); fs.writeFileSync(file, b); return b.length; }

/** 8 bit picture with 1 or 3 channels. Every row is stored as its difference to the row above (or to the left), whichever is smaller. */
export function writePng(file: string, a: Uint8Array, w: number, h: number, channels: 1 | 3): number {
  const n = w * channels, raw = Buffer.alloc((n + 1) * h);
  for (let y = 0; y < h; y++) {
    const o = y * (n + 1), p = y * n; let up = 0, left = 0; for (let i = 0; i < n; i += 3) { const v = a[p + i]; up += Math.abs(y ? ((v - a[p + i - n]) << 24) >> 24 : v); left += Math.abs(i >= channels ? ((v - a[p + i - channels]) << 24) >> 24 : v); }
    const f = raw[o] = up <= left ? 2 : 1; for (let i = 0; i < n; i++) raw[o + 1 + i] = a[p + i] - (f === 2 ? (y ? a[p + i - n] : 0) : i >= channels ? a[p + i - channels] : 0);
  }
  const chunk = (type: string, d: Buffer) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(type, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = channels === 3 ? 2 : 0;
  const out = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 5 })), chunk('IEND', Buffer.alloc(0))]); fs.writeFileSync(file, out); return out.length;
}
/** Reads 8 bit PNG pictures without interlacing (those of avifdec): only for source/pictures.ts. */
export function readPng(file: string): { w: number; h: number; n: number; data: Uint8Array } {
  const b = fs.readFileSync(file), w = b.readUInt32BE(16), h = b.readUInt32BE(20), n = ({ 0: 1, 2: 3, 4: 2, 6: 4 } as any)[b[25]], parts: Buffer[] = []; if (b[24] !== 8 || b[28]) throw new Error('8 bit without interlacing only');
  for (let o = 8; o < b.length;) { const l = b.readUInt32BE(o); if (b.toString('latin1', o + 4, o + 8) === 'IDAT') parts.push(b.subarray(o + 8, o + 8 + l)); o += 12 + l; }
  const raw = zlib.inflateSync(Buffer.concat(parts)), row = w * n, out = new Uint8Array(row * h);
  for (let y = 0; y < h; y++) { const f = raw[y * (row + 1)], p = y * row; for (let i = 0; i < row; i++) { const v = raw[y * (row + 1) + 1 + i], a = i >= n ? out[p + i - n] : 0, u = y ? out[p + i - row] : 0, c = y && i >= n ? out[p + i - row - n] : 0; let q = 0; if (f === 1) q = a; else if (f === 2) q = u; else if (f === 3) q = (a + u) >> 1; else if (f === 4) { const e = a + u - c, x = Math.abs(e - a), z = Math.abs(e - u), g = Math.abs(e - c); q = x <= z && x <= g ? a : z <= g ? u : c; } out[p + i] = v + q; } }
  return { w, h, n, data: out };
}
