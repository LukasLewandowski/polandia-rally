/** What the shaders have to know about the stage, as WGSL text in front of ends.wgsl and ambient.wgsl. The constants have no type, so they count exactly like numbers that stand in the shader. */
import type { Stage } from '../content/stages.ts';

const vec = (v: readonly number[]) => `vec${v.length}f(${v.join(', ')})`;

export function stageCode({ length, planes: [start, finish], air: a, evening: e }: Stage): string {
  const s = e.sky, u = e.sun, all: Record<string, string | number> = {
    STAGE_LENGTH: length, STAGE_LAST: length - .01, START_AT: vec([start.x, start.y]), START_DIR: vec([start.tx, start.ty]), FINISH_AT: vec([finish.x, finish.y]), FINISH_DIR: vec([finish.tx, finish.ty]),
    AIR_COLOR: vec(a.color), AIR_THIN: a.thin, AIR_LOW: a.low, AIR_FALL: a.fall, AIR_Z: a.z, MIST_TOP: a.mist.top, MIST_FALL: a.mist.fall, MIST_DENSITY: a.mist.density,
    EVENING_GLITTER: e.glitter, EVENING_TONE: e.tone, CLOSED_LOSS: e.closed,
    EVENING_GAIN: s.gain, EVENING_ZENITH: vec(s.zenith), EVENING_HORIZON: vec(s.horizon), EVENING_HORIZON_SUN: vec(s.horizonSun), EVENING_CLOUD: vec(s.cloud), EVENING_CLOUD_LOW: vec(s.cloudLow), EVENING_CLOUD_SUN: vec(s.cloudSun),
    EVENING_FOG: vec(e.fog), EVENING_FOG_SUN: vec(e.fogSun), DISC_COLOR: vec(u.color), DISC_GAIN: u.gain, DISC_IN: u.edge[0], DISC_OUT: u.edge[1], DISC: u.disc, DISC_WIDE: u.wide[0], DISC_WIDE_FALL: u.wide[1], DISC_NEAR: u.near[0], DISC_NEAR_FALL: u.near[1],
  };
  s.glow.forEach(([color, gain], i) => { all[`GLOW_COLOR_${i}`] = vec(color); all[`GLOW_${i}`] = gain; });
  return `// the stage (src/render/stage_code.ts)\n${Object.entries(all).map(([k, v]) => `const ${k}${k === 'STAGE_LENGTH' ? ': f32' : ''} = ${v};`).join('\n')}\n`;
}

/** ends.wgsl takes the short way when the stage begins at the origin and leads north, as Trollvei does. For any other start the mirror is worked out like that of the finish. */
export function endsCode(code: string, { planes: [p] }: Stage): string {
  if (p.x === 0 && p.y === 0 && p.tx === 0 && p.ty === -1) return code;
  for (const [a, b] of [
    ['let q = vec2f(p.x, abs(p.y));', 'let q = p.xy - START_DIR * (2 * max(dot(p.xy - START_AT, START_DIR), 0));'],
    ['return vec3f(rel.x, -rel.y - 2 * V.cam.y, rel.z);', 'return vec3f(rel.xy - START_DIR * (2 * (dot(rel.xy, START_DIR) + dot(V.cam.xy - START_AT, START_DIR))), rel.z);'],
    ['return vec3f(n.x, -n.y, n.z);', 'return vec3f(n.xy - START_DIR * (2 * dot(n.xy, START_DIR)), n.z);'],
  ]) { if (!code.includes(a)) throw new Error('ends.wgsl has changed: ' + a); code = code.replace(a, b); } return code;
}
