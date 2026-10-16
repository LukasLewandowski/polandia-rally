// Shared definitions: each tire contact drives physics, dirt, audio and effects.
export const SURFACES = {
  gravel: {
    name: "SZUTER",
    mu: 0.79,
    slipAngle: 0.19,
    slipRatio: 0.17,
    slide: 0.88,
    rolling: 0.028,
    bump: 0.018,
    color: 0xa29983,
    dirt: 0.012,
    deposit: 0,
    particle: 0xc1b197,
    noise: 900,
  },
  tarmac: {
    name: "ASFALT",
    mu: 1.16,
    slipAngle: 0.1,
    slipRatio: 0.1,
    slide: 0.75,
    rolling: 0.013,
    bump: 0.004,
    color: 0x454a4d,
    dirt: 0.0003,
    deposit: 0,
    particle: 0xabc0cb,
    noise: 220,
  },
  snow: {
    name: "ŚNIEG",
    mu: 0.53,
    slipAngle: 0.24,
    slipRatio: 0.23,
    slide: 0.91,
    rolling: 0.047,
    bump: 0.013,
    color: 0xe3eaf0,
    dirt: 0.028,
    deposit: 2,
    particle: 0xe9f4ff,
    noise: 1700,
  },
  mud: {
    name: "BŁOTO",
    mu: 0.43,
    slipAngle: 0.28,
    slipRatio: 0.27,
    slide: 0.94,
    rolling: 0.085,
    bump: 0.037,
    color: 0x594432,
    dirt: 0.055,
    deposit: 1,
    particle: 0x604a32,
    noise: 430,
  },
  grass: {
    name: "POBOCZE",
    mu: 0.48,
    slipAngle: 0.24,
    slipRatio: 0.23,
    slide: 0.87,
    rolling: 0.09,
    bump: 0.045,
    color: 0x536447,
    dirt: 0.032,
    deposit: 1,
    particle: 0x777456,
    noise: 600,
  },
};

// Grip near its peak is normal cornering, not a locked or sliding tyre.
// Share this signal between tyre marks, smoke and road audio.
export function skidIntensity(wheel) {
  if (!wheel.onGround || wheel.load < 1) return 0;
  const surface = SURFACES[wheel.surface];
  const lateral = Math.abs(wheel.slipAngle) / surface.slipAngle;
  const longitudinal = Math.abs(wheel.slipRatio) / surface.slipRatio;
  const amount = Math.max((lateral - 1.5) / 1.5, (longitudinal - 2) / 4);
  const t = Math.max(0, Math.min(1, amount));
  // A nearly unloaded inside wheel may spin, but it cannot lay down a dark
  // rubber strip or make the same noise as a loaded tyre sliding on the road.
  return t * t * (3 - 2 * t) * Math.min(1, wheel.load / 3000);
}
