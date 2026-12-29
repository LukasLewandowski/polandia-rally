// Snow and ice on the road, on the land, on stones and on trees that are only a picture. Stands where road.wgsl has road_ground() and road_simple() and where land.wgsl has land_ground() and land_color(); src/render/ground_code.ts puts it there.
// The shape (banks, worn tracks, cover on the land) is in the mesh already (src/render/shape.ts). Here: how packed, how polished and how dirty the snow is, and everything smaller than a hand. The rules of road_common.wgsl hold: a threshold gets as wide as what the pixel cannot show.

const SNOW_FRESH = vec3f(.83, .86, .91); const SNOW_PACKED = vec3f(.60, .645, .70); const ICE = vec3f(.185, .235, .285);
/** Earth and grit that the tyres have carried into the snow. */
const GRIT = vec3f(.300, .245, .190);

/** p = metres on the ground (to the right and along, or east and north), org = where these metres begin (only its fraction counts); x = metres to the right of the driven line, over = metres beyond the edge of the road; loose: 0 road, 1 bank and land; dent = how deep the tracks are here, m */
struct SnowAt { p: vec2f, org: vec2f, dx: vec2f, dy: vec2f, x: f32, over: f32, land: f32, height: f32, tyre: vec4f, geo: vec3f, T: vec3f, B: vec3f, rel: vec3f }

fn snow_ground(q: SnowAt) -> Ground {
  let near = 1 - REF; let foot = max(vec2f(length(vec2f(q.dx.x, q.dy.x)), length(vec2f(q.dx.y, q.dy.y))), vec2f(1e-6)); let lg = log2(foot); let size = max(foot.x, foot.y); let dist = length(q.rel); let mip = max(log2(sqrt(max(abs(q.dx.x * q.dy.y - q.dx.y * q.dy.x), 1e-12)) * 1024), 0);
  let n1 = textureSampleLevel(noiseTex, softRepeat, q.p / 7.3 + fract(q.org / 7.3) + vec2f(.13, .41), N_ROAD, log2(size / 7.3 * .7 * f32(textureDimensions(noiseTex).x)) - REF * 9);
  let n2 = textureSampleGrad(noiseTex, softRepeat, q.p / 1.13 + fract(q.org / 1.13) + vec2f(.57, .29), N_ROAD, q.dx / 1.13, q.dy / 1.13); let wave = textureSampleGrad(noiseTex, softRepeat, q.p / 5.1 + fract(q.org / 5.1), N_WAVE, q.dx / 5.1, q.dy / 5.1);
  let v1 = VU * (1 - keep(lg, vec4f(1.03, 1.07, .96, .86), vec4f(-.45, -.35, -3.95, -1.77), vec4f(-.16, -.28, -3.95, .44))) * near; let v2 = VU * (1 - keep(lg, vec4f(1.03, 1.09, .92, .84), vec4f(-3.16, -3.06, -6.67, -4.49), vec4f(-2.84, -2.99, -6.67, -2.21))) * near; let e2 = foot.x * foot.x * .0833;
  let road = 1 - q.land; var loose_ = q.land; var ice = 0.0; var grit = 0.0; var worn = 0.0; var comb = vec2f(0); var streak = .5; var vs = .012;

  if (road > .001) {
    // what goes along the road: grooves of the studs and of the plough, thin across and metres long
    let g = vec2f(1.55, .085); let gu = q.p * g + fract(q.org * g); let s1 = textureSampleGrad(noiseTex, softRepeat, gu, N_ROAD, q.dx * g, q.dy * g); let s2 = textureSampleGrad(noiseTex, softRepeat, gu + vec2f(.018, 0), N_ROAD, q.dx * g, q.dy * g); streak = s1.x * .55 + s1.y * .45; let show = 1 - smoothstep(.006, .05, foot.x);
    let lat = abs(abs(q.x + (s1.w - .5) * .16) - .78); worn = max(cov(lat, .36, .10, e2 + .002), .45 * cov(abs(abs(q.x - .5 * (n1.w - .5)) - .95), .30, .05, e2 + .01)) * cov(q.over, .02, -.25, e2);
    comb = vec2f((s2.x - s1.x) * .55 + (s2.y - s1.y) * .45, 0) * (4.2 * road * show * mix(.35, 1, worn));
    // ice comes through where the tracks are deepest and most polished: long patches with torn ends
    ice = cov(worn * .66 + (n1.y - .5) * .62 + (streak - .5) * .55 + (n2.x - .5) * .20, .35, .56, .38 * v1.y + .04 * v2.x + .01 * (1 - show)) * worn;
    loose_ = max(q.land, max(cov(q.over + (n2.y - .5) * .3, -.42, -.05, .09 * v2.y), .55 * cov(abs(q.x + (n1.x - .5) * .3), .42, .12, e2 + .09 * v1.x) * cov(n1.z + (n2.x - .5) * .4, .25, .6, v1.z))) * (1 - worn * .9);
    grit = (cov(n1.w + (n2.y - .5) * .5 + (streak - .5) * .7, .42, .88, v1.w + .25 * v2.y + .02) * (.30 + .40 * worn) + .13 * smoothstep(-.7, -.1, q.over) * (1 - smoothstep(.1, .9, q.over))) * road;
  }
  // --- a tyre has just been here: pressed flat and smooth, with clods on both sides
  let print = sat(q.tyre.z * 1.3) * (1 - ice); let crumbs = q.tyre.w * (1 - ice) * .8; loose_ *= 1 - .8 * print;

  // --- the surface itself: a scan of trodden earth is trodden snow when it is white. Two sizes, the second one turned
  const R = vec2f(.93232729, .36161543); let k = 1 / 1.9; let u = vec2f(R.x * q.p.x - R.y * q.p.y, R.y * q.p.x + R.x * q.p.y) * k + fract(vec2f(R.x * q.org.x - R.y * q.org.y, R.y * q.org.x + R.x * q.org.y) * k); let ux = vec2f(R.x * q.dx.x - R.y * q.dx.y, R.y * q.dx.x + R.x * q.dx.y) * k; let uy = vec2f(R.x * q.dy.x - R.y * q.dy.y, R.y * q.dy.x + R.x * q.dy.y) * k;
  let a = textureSampleGrad(tileShape, sharpRepeat, u, T_ROCKY, ux, uy); let ga = slope_of(a.xy); var sl = vec2f(R.x * ga.x + R.y * ga.y, -R.y * ga.x + R.x * ga.y) * mix(mix(.50, .16, ice), .42, loose_) * (1 - .6 * print) + comb + (wave.xy * .16 - .08) * mix(1, 2.6, q.land);
  // clods: single ones on the packed road, many at the foot of the bank and on it
  let foot_ = smoothstep(-.45, .05, q.over) * (1 - smoothstep(.9, 1.7, q.over)) * step(-90.0, q.over); let many = (.010 + .10 * loose_ * road + .50 * foot_ * cov(n1.x + (n2.w - .5) * .4, .25, .7, v1.x) + crumbs * .5) * (1 - .93 * worn * (1 - crumbs)) * (1 - .7 * print);
  let c = loose(T_GRAVEL, q.p * .42 + fract(q.org * .42) + vec2f(.21, .37), q.dx * .42, q.dy * .42, many, .54, .8, vec3f(.8), max(mip - 1.25, 0)); sl = mix(sl, c.slope * .85, c.cover);

  // --- colour. Light goes into snow and comes out beside: hollows are bluer, never black
  let hollow = mix((a.z - .5) * .5, (c.height - .35) * .5, c.cover) * (1 - smoothstep(.004, .03, size)); let blotch = (n1.x - .5) * .10 + (n2.x - .5) * .07 + (streak - .5) * .16 * road;
  var col = mix(SNOW_PACKED, SNOW_FRESH, sat(loose_ + c.cover * .8 + .22 * (n1.z - .35))) * (1 + blotch); col = mix(col, GRIT, sat(grit * (1 - .55 * c.cover) * (1 - .5 * loose_))); let deep = ICE * (1 + .5 * (n2.y - .5) + .35 * (streak - .5)); col = mix(col, deep, ice * .80 * (1 - c.cover)); col *= mix(vec3f(1), vec3f(.90, .945, .985), print * .8);
  col *= pow(vec3f(.80, .885, .96), vec3f(clamp(-hollow * 3.2, -.35, 1.2)));
  // steep earth stays bare
  let bare = step(8.0, q.over) * cov(q.geo.z + (n2.x - .5) * .16 + (n1.y - .5) * .10, .74, .62, .02 * v2.x); if (bare > .002) { let m = textureSampleGrad(tileColor, sharpRepeat, u * 1.4, T_MUD, ux * 1.4, uy * 1.4).rgb; col = mix(col, m * .8, bare); }

  var o: Ground; var s = surface_default(); let gone = 1 - keep(lg, vec4f(1.35), vec4f(-7), vec4f(-7)).x; let lost = (mix(.022, .040, loose_) + .05 * c.cover * c.lost) * gone * near * (1 - .7 * ice);
  s.geo = q.geo; s.normal = seen(tilt(q.geo, sl, q.T, q.B), q.geo, q.rel / -dist, .5); s.albedo = col; s.rough = wider(mix(mix(.62, .80, loose_), .34, ice), 0); s.f0 = .03 * mix(1, .4, loose_);
  // the polish: a skin of ice, clear over dark ice, dull over packed snow
  let polish = max(ice * (1 - c.cover), .38 * worn * (1 - c.cover) * sat(1.35 - loose_)); s.coat = polish; s.coatNormal = tilt(q.geo, sl * mix(.55, .30, ice), q.T, q.B); s.coatRough = wider(mix(.36, .15, ice) + .10 * (n2.z - .5), .006 * gone); s.ao = 1 - .5 * min(lost, .3); o.lost = lost; o.coatLost = lost * .3; o.sheet = 0; o.sheetNormal = vec3f(0, 0, 1); o.sheetRough = .1; o.sheetF0 = .02; o.glitter = mix(.35, 1, ice); o.s = s; return o;
}
