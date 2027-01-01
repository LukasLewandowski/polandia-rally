// The road made of gravel: in place of road_ground() and road_simple() of road.wgsl. Fine earth that the cars have pressed hard, stones that look out of it, stones that lie loose on it: a few in the two worn tracks, many between them, along them and in the berms. The shape is in the mesh (src/render/shape.ts).
// i.a = level of the water over the ground, distance beyond the edge, height of the relief, driven line (metres); i.b = dirt, how wet the stage is here, needles, moss.

/** Fines when they are dry: pale, because every grain throws the light back. */
const FINES = vec3f(.300, .232, .160); const FINES_DARK = vec3f(.172, .124, .080);

fn road_ground(i0: RoadIn) -> Ground {
  // vectors of plain numbers are const here and not let: Firefox refuses the shader otherwise, because this function reads an override (REF)
  var i = i0; if (REF > 0) { let j = noise4(i.pix.xy, F.frame).xy + fract(f32(F.frame) * vec2f(.7548777, .5698403)); let q = fract(j) - .5; i.p += dpdx(i0.p) * q.x + dpdy(i0.p) * q.y; i.a += dpdx(i0.a) * q.x + dpdy(i0.a) * q.y; i.b += dpdx(i0.b) * q.x + dpdy(i0.b) * q.y; }
  let p = i.p; let d = p.x; let s0 = i.s0; let near = 1 - REF; let dx = dpdx(i0.p) * near; let dy = dpdy(i0.p) * near; let foot = max(vec2f(length(vec2f(dx.x, dy.x)), length(vec2f(dx.y, dy.y))), vec2f(1e-6)); let lg = log2(foot); let size = max(foot.x, foot.y); let dist = length(i.rel); let mip = max(log2(sqrt(max(abs(dx.x * dy.y - dx.y * dy.x), 1e-12)) * 1024), 0);
  let geo = normalize(i.normal); let T = normalize(vec3f(i.c.yz, 0) - geo * dot(vec3f(i.c.yz, 0), geo)); let B = cross(geo, T) * i.hand; let over = i.a.y; let wet = i.b.y; let x = baked_d(d) - i.a.w; let e2 = foot.x * foot.x * .0833; var tyre = vec4f(0); if (i.hand > 0) { tyre = tyre_tracks(vec2f(d, s0 + p.y)); }

  let n1 = textureSampleLevel(noiseTex, softRepeat, p / 7.3 + vec2f(.13, fract(s0 / 7.3 + .41)), N_ROAD, log2(size / 7.3 * .7 * f32(textureDimensions(noiseTex).x)) - REF * 9); let n2 = textureSampleGrad(noiseTex, softRepeat, p / 1.13 + vec2f(.57, fract(s0 / 1.13 + .29)), N_ROAD, dx / 1.13, dy / 1.13);
  let v1 = VU * (1 - keep(lg, vec4f(1.03, 1.07, .96, .86), vec4f(-.45, -.35, -3.95, -1.77), vec4f(-.16, -.28, -3.95, .44))) * near; let v2 = VU * (1 - keep(lg, vec4f(1.03, 1.09, .92, .84), vec4f(-3.16, -3.06, -6.67, -4.49), vec4f(-2.84, -2.99, -6.67, -2.21))) * near;
  // what the wheels have drawn along the road
  const g = vec2f(.62, .045); let sk = textureSampleGrad(noiseTex, softRepeat, p * g + vec2f(.31, fract(s0 * g.y + .17)), N_ROAD, dx * g, dy * g); let streak = sk.x * .5 + sk.y * .5;

  // --- how loose it is: the same places as for the wheels, lay() in src/world/grounds.ts
  let lat = abs(abs(x + (sk.w - .5) * .20) - .78); let worn = cov(lat, .42, .10, e2 + .003) * cov(over, .05, -.35, e2); let ridge = cov(abs(x + (n1.w - .5) * .18), .50, .08, e2 + .004); let berm = cov(over + (n2.y - .5) * .16, -.42, .02, .025 * v2.y + e2); let out = cov(over + (n2.x - .5) * .26 + (n1.y - .5) * .30, .42, .80, .07 * v2.x + e2);
  let print = sat(tyre.z * 1.2); let many = sat(max(max(.30 + .55 * (n1.x - .5) + .5 * (n2.x - .5), .80 * ridge + .25 * (n2.z - .5)), berm * (.86 + .4 * (n1.z - .5))) * (1 - .90 * worn) + .035 + tyre.w * .22) * (1 - .55 * print * (1 - berm)) * (1 - .55 * out);

  // --- packed earth: a scan of stony mud twice, turned, under a skin of fines
  let ka = 1 / 1.45; let kb = 1 / 1.05; const R = vec2f(-.32328957, .94630009); let ua = p * ka + vec2f(.11, fract(s0 * ka)); let ub = vec2f(R.x * d - R.y * p.y, R.y * d + R.x * p.y) * kb + fract(vec2f(-R.y, R.x) * (s0 * kb) + vec2f(.37, .61)); let bx = vec2f(R.x * dx.x - R.y * dx.y, R.y * dx.x + R.x * dx.y) * kb; let by = vec2f(R.x * dy.x - R.y * dy.y, R.y * dy.x + R.x * dy.y) * kb;
  let mk = cov(n1.y + (n2.x - .5) * .4, .44, .56, v1.y + .16 * v2.x); var mud = vec3f(0); var ms = vec2f(0); var mh = 0.0;
  if (mk < .995) { mud = textureSampleGrad(tileColor, sharpRepeat, ua, T_MUD, dx * ka, dy * ka).rgb * (1 - mk); let q = textureSampleGrad(tileShape, sharpRepeat, ua, T_MUD, dx * ka, dy * ka); ms = slope_of(q.xy) * (1 - mk); mh = q.b * (1 - mk); }
  if (mk > .005) { mud += textureSampleGrad(tileColor, sharpRepeat, ub, T_MUD, bx, by).rgb * mk; let q = textureSampleGrad(tileShape, sharpRepeat, ub, T_MUD, bx, by); let z = slope_of(q.xy); ms += vec2f(R.x * z.x + R.y * z.y, -R.y * z.x + R.x * z.y) * mk; mh += q.b * mk; }
  // small stones that are pressed into the fines: the stones of the tarmac, drowned deeper
  let as_ = textureSampleGrad(aggShape, sharpRepeat, p * .52 + vec2f(.07, fract(s0 * .52)), dx * .52, dy * .52); let ac = textureSampleGrad(aggColor, sharpRepeat, p * .52 + vec2f(.07, fract(s0 * .52)), dx * .52, dy * .52).rgb; let ka4 = keep(lg - .25, vec4f(1.52, 1.52, 1.22, 1.37), vec4f(-8.97, -7.68, -7.22, -7.28), vec4f(-7.68, -8.97, -7.22, -7.29)); let vh = .30 * (1 - ka4.w) * near;
  let hs = as_.w * 4 - 3; let level = -.55 + .75 * (n2.y - .5) + .9 * (n1.x - .5) - .35 * worn + .3 * (streak - .5); let grain = cov(hs - level, -.05, .22, vh + .56 * v2.y + .81 * v1.x);
  let pale = sat(.52 + .85 * (n1.w - .5) + .55 * (streak - .5) + .42 * worn - .22 * ridge - .15 * berm + .3 * (n2.z - .5)); let fines = mix(FINES_DARK, FINES, pale); var col = mix(fines, saturate_color(ac * vec3f(2.05, 1.70, 1.32), .8), grain * .62); let deep = cov(mh, .42, .62, .02 * (1 - ka4.w)); col = mix(col, saturate_color(mud, .62) * vec3f(1.75, 1.62, 1.45), (.30 + .30 * deep) * (1 - .45 * worn));
  var sl = slope_of(as_.xy) * (.80 * grain * (1 - .45 * worn)) + ms * mix(.95, .42, worn); var vs = .14 * (1 - ka4.x) * near * mix(1, .6, worn);

  // --- loose stones of two sizes: the coarse ones roll out of the tracks first
  let g1 = loose(T_GRAVEL, p + vec2f(.21, fract(s0 + .37)), dx, dy, many * .85, .54, .13, vec3f(.215, .190, .158), mip); let big = many * (.34 + .50 * berm + .34 * ridge) * cov(n1.z + (n2.w - .5) * .5, .25, .65, v1.z + .25 * v2.w); let ks = .44; let g2 = loose(T_GRAVEL, vec2f(p.y, -d) * ks + vec2f(fract(s0 * ks + .13), .63), dx.yx * vec2f(ks, -ks), dy.yx * vec2f(ks, -ks), big, .54, .13, vec3f(.225, .200, .168), max(mip - 1.2, 0));
  const warm = vec3f(1.55, 1.36, 1.10); col = mix(col * (1 - .30 * g1.cover * (1 - g1.cover)), g1.color * warm, g1.cover); col = mix(col * (1 - .5 * g2.cover * (1 - g2.cover)), g2.color * warm * 1.04, g2.cover); sl = mix(mix(sl, g1.slope, g1.cover), vec2f(-g2.slope.y, g2.slope.x), g2.cover); vs = mix(mix(vs, .20 * g1.lost, g1.cover), .20 * g2.lost, g2.cover); let stony = max(g1.cover, g2.cover);

  // --- beyond the berm: earth, moss and old needles, as the land beside it begins
  if (out > .002) { let mo = cov(i.b.w + (n2.y - .5) * .7 + (n2.z - .5) * .35, .52, .66, .49 * v2.y) * .92; var sc = pow(saturate_color(mix(saturate_color(mud, .70) * 1.35, vec3f(.128, .092, .056), .30), 1.12) * .74, vec3f(1.05)); sc = mix(sc, mix(vec3f(.016, .026, .0055), vec3f(.060, .078, .0170), n2.z), mo); col = mix(col, mix(sc, g1.color, g1.cover * .7), out); sl = mix(sl, mix(ms * .8, g1.slope, g1.cover), out); }

  // --- wet: fines get dark and glossy, stones less; water stands where the ground is hollow
  let damp = sat(wet * 1.25 - .10) * mix(1, sat(.45 + 1.1 * (n1.z - .2) + .5 * (n2.x - .5)), .55 * (1 - wet)); let soak = max(damp, print * .45 * (1 - .4 * damp)); col = pow(saturate_color(col, 1 + .16 * soak), vec3f(1 + .06 * soak)) * mix(vec3f(1), mix(vec3f(.47, .40, .325), vec3f(.60, .55, .48), stony), soak);
  let level_w = i.a.x * 1000 - 5 + (n2.x - .5) * 7 + (n2.z - .5) * 3 - 5 - 22 * (1 - wet) - 9 * stony; let dep = level_w - (mh - .5) * 6 - hs * .8 * grain; let vd = 49 * v2.x + 9 * v2.z + in_pixel(i.a.x * 1000) + 3 * (1 - ka4.w); let sheet = cov(dep, -.4, 1.2, vd) * cov(over, .15, -.05, e2) * smoothstep(.05, .3, wet) * (1 - .5 * sat(tyre.x)); let full = cov(dep, 2.5, 6, vd) * sheet; col = mix(col, mix(col * .7, vec3f(.070, .052, .035), .35 + .5 * smoothstep(1.0, 16.0, dep)), sheet);

  var o: Ground; var u = surface_default(); let lod = mix(1, .55, smoothstep(9.0, 38.0, dist)); const up = vec3f(0, 0, 1); u.geo = geo; u.normal = normalize(mix(seen(tilt(geo, sl * lod, T, B), geo, i.rel / -dist, .7), up, sheet)); u.albedo = col; u.rough = mix(mix(.88, .74, stony), mix(.70, .50, stony), soak); u.f0 = .034 * mix(.55, 1, soak);
  u.coat = soak * mix(.05 + .17 * worn * worn, .05, stony) * (1 - out) * (.55 + .9 * (n2.y - .2)); u.coat = sat(u.coat); u.coatNormal = tilt(geo, sl * .55 * lod, T, B); u.coatRough = wider(mix(.40, .24, worn), .4 * vs); u.ao = 1 - .5 * min(vs, .5) - .10 * stony * (1 - smoothstep(.01, .05, size)); o.lost = vs; o.coatLost = vs * .3;
  var wn = vec2f(0); var wz = 0.0; if (full > .001) { let t = F.time * .22; let q = p * .5 + vec2f(0, fract(s0 * .5)); let a = textureSampleGrad(noiseTex, softRepeat, q + vec2f(.35, .9) * t * .5, N_WATER, dx * .5, dy * .5); wn = (a.xy - .5) * .05; let fade = 1 - smoothstep(5.0, 12.0, dist); if (fade > 0 && F.rain > 0) { let k = rain_rings(vec2f(d, p.y + (s0 - 64 * floor(s0 / 64))), dx, dy, F.time, F.rain); wn += k.xy * fade; wz = k.z * fade * fade; } }
  o.sheet = sheet; o.sheetNormal = tilt(up, wn, T, B); o.sheetRough = sqrt(sqrt(sq(sq(mix(.06, .025, full))) + wz * full)); o.sheetF0 = mix(.035, .02, full); o.glitter = mix(.5, 1, sheet) * sun_glitter(); o.s = u; return o;
}

fn road_simple(i: RoadIn) -> vec3f {
  let lat = abs(abs(baked_d(i.p.x) - i.a.w) - .78); let c = mix(vec3f(.205, .172, .134), vec3f(.235, .196, .152), smoothstep(.42, .10, lat)) * mix(1, .46, i.b.y); let sd = vec2f(i.p.y + i.s0, baked_d(i.p.x)); return mix(c, vec3f(.070, .054, .035), smoothstep(.36, .66, i.a.y)) * ground_light(sd, 1);
}
