// The road under packed snow: in place of road_ground() and road_simple() of road.wgsl.
fn road_ground(i0: RoadIn) -> Ground {
  var i = i0; if (REF > 0) { let j = noise4(i.pix.xy, F.frame).xy + fract(f32(F.frame) * vec2f(.7548777, .5698403)); let q = fract(j) - .5; i.p += dpdx(i0.p) * q.x + dpdy(i0.p) * q.y; i.a += dpdx(i0.a) * q.x + dpdy(i0.a) * q.y; }
  let near = 1 - REF; var q: SnowAt; q.p = i.p; q.org = vec2f(0, i.s0); q.dx = dpdx(i0.p) * near; q.dy = dpdy(i0.p) * near; q.x = baked_d(i.p.x) - i.a.w; q.over = i.a.y; q.land = smoothstep(-.10, .25, i.a.y); q.height = i.a.z; if (i.hand > 0) { q.tyre = tyre_tracks(vec2f(i.p.x, i.s0 + i.p.y)); }
  q.geo = normalize(i.normal); q.T = normalize(vec3f(i.c.yz, 0) - q.geo * dot(vec3f(i.c.yz, 0), q.geo)); q.B = cross(q.geo, q.T) * i.hand; q.rel = i.rel; return snow_ground(q);
}
fn road_simple(i: RoadIn) -> vec3f {
  let lat = abs(abs(baked_d(i.p.x) - i.a.w) - .78); let c = mix(vec3f(.72, .755, .81), vec3f(.52, .56, .61), smoothstep(.36, .10, lat) * smoothstep(.0, -.25, i.a.y)); return c * ground_light(vec2f(i.p.y + i.s0, baked_d(i.p.x)), 1);
}
