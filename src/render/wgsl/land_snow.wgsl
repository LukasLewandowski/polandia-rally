// Land under snow: in place of land_ground() and land_color() of land.wgsl.
fn land_ground(i0: LandIn) -> Ground {
  var i = i0; if (REF > 0) { let q = fract(noise4(i.pix.xy, F.frame).xy + fract(f32(F.frame) * vec2f(.7548777, .5698403))) - .5; i.xy += dpdx(i0.xy) * q.x + dpdy(i0.xy) * q.y; }
  let near = 1 - REF; var q: SnowAt; q.p = i.xy; q.org = i.origin; q.dx = dpdx(i0.xy) * near; q.dy = dpdy(i0.xy) * near; q.x = 9; q.over = 9; q.land = 1; q.geo = normalize(i.normal); let east = world_image_dir(vec3f(1, 0, 0), i.end); q.T = normalize(east - q.geo * dot(q.geo, east)); q.B = cross(q.geo, q.T) * hand(i.end); q.rel = i.rel; return snow_ground(q);
}
fn land_color(m: vec4f, wet: f32) -> vec3f { return vec3f(.76, .79, .84); }
