/** What the ears have to know about the road, read from the stage itself. For Trollvei the same is baked into audio/audio.pack. */
import type { Track } from '../world/track.ts';

/** open: how open the wood is, one value every `step` metres. patch: repair patches of the road, one bit per 25 × 12.5 cm: 40 across from d = -2.5, five bytes a row */
export interface GroundSound { open: Float32Array; step: number; patch: Uint8Array }

export function groundSound(track: Track, step = 10): GroundSound {
  const open = new Float32Array(Math.floor(track.length / step) + 2), rows = Math.floor(track.length * 4), patch = new Uint8Array(rows * 5), c = track.sample(0), g = track.surface(0, 0);
  for (let i = 0; i < open.length; i++) open[i] = track.sample(Math.min(i * step, track.length), c).open;
  for (let i = 0; i < rows; i++) for (let j = 0; j < 40; j++) if (track.surface((i + .5) / 4, (j + .5) / 8 - 2.5, g).patch > .5) patch[i * 5 + (j >> 3)] |= 1 << (j & 7);
  return { open, step, patch };
}
