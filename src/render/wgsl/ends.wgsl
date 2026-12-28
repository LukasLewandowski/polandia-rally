// Behind the start and behind the finish the world goes on as its own mirror image (src/world/ends.ts, the numbers are the same). The mirrors are upright planes across the road at s = 0 and at s = STAGE_LENGTH. Comes after frame.wgsl and the constants of the stage (stage_code.ts); START_DIR and FINISH_DIR point away from it.
// Here the start lies at the origin and leads north, so its mirror is y = 0; for other starts endsCode() in stage_code.ts puts the general form in.

/** Place of which p (world) is the image, p itself beside the stage. For everything that is looked up by its place in the world: sun, openness, noise. */
fn world_fold(p: vec3f) -> vec3f { let q = vec2f(p.x, abs(p.y)); return vec3f(q - FINISH_DIR * (2 * max(dot(q - FINISH_AT, FINISH_DIR), 0)), p.z); }
/** The same for metres along the stage. */
fn stage_fold(s: f32) -> f32 { return STAGE_LENGTH - abs(STAGE_LENGTH - abs(s)); }
/** Image of a place given relative to the camera. end: 0 = the thing itself, 1 = its image behind the start, 2 = behind the finish. */
fn world_image(rel: vec3f, end: u32) -> vec3f {
  if (end == 1u) { return vec3f(rel.x, -rel.y - 2 * V.cam.y, rel.z); }
  if (end == 2u) { return vec3f(rel.xy - FINISH_DIR * (2 * (dot(rel.xy, FINISH_DIR) + dot(V.cam.xy - FINISH_AT, FINISH_DIR))), rel.z); }
  return rel;
}
/** Image of a direction or normal. A reflection turns the winding of triangles round. */
fn world_image_dir(n: vec3f, end: u32) -> vec3f {
  if (end == 1u) { return vec3f(n.x, -n.y, n.z); }
  if (end == 2u) { return vec3f(n.xy - FINISH_DIR * (2 * dot(n.xy, FINISH_DIR)), n.z); }
  return n;
}
