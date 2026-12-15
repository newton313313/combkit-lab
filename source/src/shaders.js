// ============================================================================
// WGSL sources
// ============================================================================

const W_NOISE = /*wgsl*/`
fn ss(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
fn h31(p: vec3f) -> f32 { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn h33(p: vec3f) -> vec3f { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
fn vn(p: vec3f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3f(1., 0., 0.)), u.x), mix(h31(i + vec3f(0., 1., 0.)), h31(i + vec3f(1., 1., 0.)), u.x), u.y),
             mix(mix(h31(i + vec3f(0., 0., 1.)), h31(i + vec3f(1., 0., 1.)), u.x), mix(h31(i + vec3f(0., 1., 1.)), h31(i + vec3f(1., 1., 1.)), u.x), u.y), u.z);
}
fn fbm(p: vec3f, n: i32) -> f32 {
  var a = .5; var s = 0.; var q = p;
  for (var i = 0; i < n; i++) { s += a * vn(q); q = q * 2.03 + vec3f(17.1, 31.7, 5.3); a *= .5; }
  return s / (1. - 2. * a);
}
fn wor(p: vec3f) -> f32 {
  let i = floor(p); let f = fract(p); var d = 9.;
  for (var x = -1; x <= 1; x++) { for (var y = -1; y <= 1; y++) { for (var z = -1; z <= 1; z++) {
    let o = vec3f(f32(x), f32(y), f32(z)); let r = o + h33(i + o) - f; d = min(d, dot(r, r));
  } } }
  return sqrt(d);
}
`;

// ---------------------------------------------------------------- fullscreen helpers
const W_FS = /*wgsl*/`
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i32(i & 1u) * 4 - 1), f32(i32(i >> 1u) * 4 - 1), 0., 1.); }
`;

// rock detail texture (tileable): rg = slope, b = height, a = mottling
const W_DETAIL = W_NOISE + W_FS + /*wgsl*/`
fn hp(p: vec2f, per: f32) -> f32 { return h31(vec3f(p - per * floor(p / per), per)); }
fn tn(p: vec2f, per: f32) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f);
  return mix(mix(hp(i, per), hp(i + vec2f(1., 0.), per), u.x), mix(hp(i + vec2f(0., 1.), per), hp(i + vec2f(1., 1.), per), u.x), u.y);
}
fn tf(uv: vec2f, per: f32, n: i32) -> f32 { var a = .5; var s = 0.; var pr = per; for (var i = 0; i < n; i++) { s += a * tn(uv * pr + f32(i) * 7.3, pr); pr *= 2.; a *= .5; } return s / (1. - 2. * a); }
fn tw(p: vec2f, per: f32) -> vec3f {
  let i = floor(p); let f = fract(p); var d = vec2f(9.); var id = 0.;
  for (var x = -1; x <= 1; x++) { for (var y = -1; y <= 1; y++) {
    let o = vec2f(f32(x), f32(y)); let c = i + o; let cw = c - per * floor(c / per);
    let hh = h33(vec3f(cw, per)); let r = o + hh.xy - f; let l = dot(r, r);
    if (l < d.x) { d.y = d.x; d.x = l; id = hh.z; } else if (l < d.y) { d.y = l; }
  } }
  return vec3f(sqrt(d), id);
}
fn H(uv: vec2f) -> f32 {
  let wq = uv + .11 * (vec2f(tf(uv, 3., 4), tf(uv + .5, 3., 4)) - .5);
  let f = tf(wq, 3., 8);
  let r1 = 1. - abs(tf(wq + 1.7, 5., 6) * 2. - 1.);
  let cr = min(abs(tf(wq + 4.1, 4., 5) * 2. - 1.) * 7., 1.);
  let cr2 = min(abs(tf(wq.yx + 2.3, 9., 4) * 2. - 1.) * 9., 1.);
  let pt = tw(wq * 29., 29.);
  let pit = (1. - ss(.0, .34, pt.x)) * step(.62, pt.z);
  return f * .50 + r1 * r1 * .24 + cr * cr2 * .26 - pit * .07;
}
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let uv = fc.xy / 1024.; let e = 1. / 1024.;
  let h = H(uv);
  let gx = H(uv + vec2f(e, 0.)) - H(uv - vec2f(e, 0.)); let gy = H(uv + vec2f(0., e)) - H(uv - vec2f(0., e));
  let s = clamp(vec2f(gx, gy) * 1024. * .5 * .075, vec2f(-1.), vec2f(1.));
  return vec4f(-s * .5 + .5, h, tf(uv + 3.7, 3., 5));
}
`;

// blit / mip / bloom chain
const W_BLIT = W_FS + /*wgsl*/`
@group(0) @binding(0) var t: texture_2d<f32>;
@group(0) @binding(1) var s: sampler;
fn uvOf(fc: vec4f, k: f32) -> vec2f { return fc.xy * k / vec2f(textureDimensions(t)); }
@fragment fn fsMip(@builtin(position) fc: vec4f) -> @location(0) vec4f { return textureSampleLevel(t, s, uvOf(fc, 2.), 0.); }
fn kar(c: vec3f) -> vec4f { let w = 1. / (1. + max(c.r, max(c.g, c.b))); return vec4f(c * w, w); }
@fragment fn fsDown0(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let uv = uvOf(fc, 2.); let e = 1. / vec2f(textureDimensions(t));
  let a = kar(min(textureSampleLevel(t, s, uv + e * vec2f(-1., -1.), 0.).rgb, vec3f(24.)));
  let b = kar(min(textureSampleLevel(t, s, uv + e * vec2f(1., -1.), 0.).rgb, vec3f(24.)));
  let c = kar(min(textureSampleLevel(t, s, uv + e * vec2f(-1., 1.), 0.).rgb, vec3f(24.)));
  let d = kar(min(textureSampleLevel(t, s, uv + e * vec2f(1., 1.), 0.).rgb, vec3f(24.)));
  let m = a + b + c + d;
  return vec4f(m.rgb / m.a, 1.);
}
@fragment fn fsDown(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let uv = uvOf(fc, 2.); let e = 1. / vec2f(textureDimensions(t));
  return (textureSampleLevel(t, s, uv + e * vec2f(-1., -1.), 0.) + textureSampleLevel(t, s, uv + e * vec2f(1., -1.), 0.)
        + textureSampleLevel(t, s, uv + e * vec2f(-1., 1.), 0.) + textureSampleLevel(t, s, uv + e * vec2f(1., 1.), 0.)) * .25;
}
@fragment fn fsUp(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let uv = uvOf(fc, .5); let e = .75 / vec2f(textureDimensions(t));
  return (textureSampleLevel(t, s, uv + e * vec2f(-1., -1.), 0.) + textureSampleLevel(t, s, uv + e * vec2f(1., -1.), 0.)
        + textureSampleLevel(t, s, uv + e * vec2f(-1., 1.), 0.) + textureSampleLevel(t, s, uv + e * vec2f(1., 1.), 0.)) * .25;
}
`;

// ---------------------------------------------------------------- shared scene code
const S_G = /*wgsl*/`
struct G { vp: mat4x4f, sm: mat4x4f, cam: vec4f, right: vec4f, up: vec4f, fwd: vec4f, sun: vec4f, res: vec4f, mis: vec4f, ext: vec4f };
const SUNC = vec3f(1.7, 1.6, 1.45);
const TAU = 6.2831853;
fn sat(x: f32) -> f32 { return clamp(x, 0., 1.); }
fn ss(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
fn ign(p: vec2f) -> f32 { return fract(52.9829189 * fract(dot(p, vec2f(.06711056, .00583715)))); }
fn hs(x: f32) -> f32 { return fract(sin(x * 127.1) * 43758.5453); }
fn fin(c: vec3f) -> vec4f { return vec4f(min(max(c, vec3f(0.)), vec3f(40.)), 1.); }
// the tank's floor (the water, now drained, stood from it up to y = 0)
const TB = f32(${OY});
`;

const S_B = S_G + /*wgsl*/`
@group(0) @binding(0) var<uniform> g: G;
@group(0) @binding(1) var sR: sampler;
@group(0) @binding(6) var tD: texture_2d<f32>;
// the hall's air: a faint haze with distance
const HAZE = vec3f(.026, .03, .036);
fn fog(c: vec3f, wp: vec3f) -> vec3f { return mix(c, HAZE, 1. - exp(-length(wp - g.cam.xyz) * 6e-4)); }
fn qrot(q: vec4f, v: vec3f) -> vec3f { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
`;

// ---------------------------------------------------------------- the hall round the tank (analytic: boxes, cylinders, a disc)
// The tank stands drained on its plinth in an empty hall with a polished floor, lit by a round skylight over the tank (the
// sun comes in through it) and a row of museum lamps along the walls. A doorway in its glass leads in.
const S_R = /*wgsl*/`
const RO = f32(${RO}); const RIM = f32(${RIM}); const PLR = f32(${PLR}); const FLR = f32(${FLR}); const CEIL = f32(${CEIL}); const HALL = vec2f(${HX}, ${HZ});
// the skylight: radius OCR, centred straight up the sun's rays from the middle of the water, so they all come through it
const OCR = 152.;
fn ocC() -> vec2f { return g.sun.xz / g.sun.y * CEIL; }
// the classical elements: fire, earth, air, aether, water
const ECOL = array<vec3f, 5>(vec3f(1., .36, .07), vec3f(.3, 1., .34), vec3f(.55, .86, 1.), vec3f(.8, .32, 1.), vec3f(.14, .45, 1.));
// the display cases (x, z, what: 0-4 a solid, 5 + i walk i), their sizes, and the colour of their lamps
const NCASE = ${CASES.length}u; const CASES = array<vec3f, ${CASES.length}>(${CASEW});
// a rainbow round h, and each walk's own hue on it
fn pal(h: f32) -> vec3f { return .5 + .5 * cos(TAU * (h + vec3f(0., .33, .67))); }
const XHUE = array<f32, ${XHUE.length + X017.length}>(${[...XHUE, ...X017.map((x) => x.hue)].map((h) => h.toFixed(3)).join(',')});
fn caseCol(k: u32) -> vec3f { let z = u32(CASES[k].z); if (z < 5u) { return ECOL[z]; } return pal(XHUE[z - 5u]) * .6; }
const CPW = f32(${CPW}); const CPH = f32(${CPH}); const CGW = f32(${CGW}); const CGH = f32(${CGH}); const LAMP = vec3f(1., .9, .76);
// the doorway in the tank's glass, DW wide and DH high from the tank's floor, facing DOORA (DOORN); inDoor: p is in
// the gap left in the glass for it
const DW = f32(${DOORW}); const DH = f32(${DOORH}); const DOORN = vec2f(${cos(DOORA).toFixed(6)}, ${sin(DOORA).toFixed(6)});
fn inDoor(p: vec3f) -> bool { return dot(p.xz, DOORN) > 0. && abs(dot(p.xz, vec2f(-DOORN.y, DOORN.x))) < DW * .5 + .3 && p.y < TB + DH + .4; }
// walk017's pieces on the tank's floor: x, z, scale, the way their plaque faces (TXE: which walk each is)
const NTX = ${TANKX.length}u;
const TXC = array<vec4f, ${TANKX.length}>(${TANKX.map((t) => `vec4f(${t.slice(1).map((v) => v.toFixed(4)).join(',')})`).join(',')});
const TXE = array<u32, ${TANKX.length}>(${TANKX.map((t) => t[0] + 'u').join(',')});
// the corners of a quad's two triangles
const HQ = array<vec2f, 6>(vec2f(-1., -1.), vec2f(1., -1.), vec2f(1., 1.), vec2f(-1., -1.), vec2f(1., 1.), vec2f(-1., 1.));
// the case nearest p: of the nearest in each ring (by angle) and the nearest in the row of solids at p's end of the hall
fn caseAt(p: vec2f) -> u32 {
  let a = fract(atan2(p.y, p.x) / TAU + 1.);
  let i = u32(round(a * ${N1}. - .5) + ${N1}.) % ${N1}u; let j = ${N1}u + u32(round(a * ${N2}.)) % ${N2}u;
  let s = ${N1 + N2}u + select(0u, 5u, p.y > 0.) + u32(clamp(round(p.x / ${ROWDX}.) + 2., 0., 4.));
  var b = i; var d = distance(p, CASES[i].xy);
  let e = distance(p, CASES[j].xy); if (e < d) { b = j; d = e; }
  if (distance(p, CASES[s].xy) < d) { b = s; }
  return b;
}
// light at p (normal n) in or on case k: its lamp in the lid, and the glow of what it shows
fn caseLight(p: vec3f, n: vec3f, k: u32) -> vec3f {
  let C = CASES[k]; let v = vec3f(C.x, FLR + CPH + CGH - .3, C.y) - p; let d2 = dot(v, v);
  let s = vec3f(C.x, FLR + CPH + CGH * .5, C.y) - p; let e2 = dot(s, s);
  return LAMP * 30. * sat(dot(n, v) * inverseSqrt(d2)) / (d2 + 1.) + caseCol(k) * 3. * sat(dot(n, s) * inverseSqrt(e2) * .6 + .4) / (e2 + 1.);
}
// the floor darkening round the pedestal's foot (the cases are far enough apart that only the nearest counts)
fn caseAO(p: vec2f) -> f32 {
  let q = max(abs(p - CASES[caseAt(p)].xy) - CPW, vec2f(0.));
  return 1. - .5 * exp(-length(q) * .8);
}
fn skyCol(rd: vec3f) -> vec3f {
  let sd = max(dot(rd, g.sun.xyz), 0.);
  return vec3f(.30, .78, 1.) * (.5 + .8 * sat(rd.y)) + vec3f(1., .95, .85) * (pow(sd, 60.) * 1.3 + pow(sd, 500.) * 12.);
}
// where a ray from inside the hall leaves it: x distance, yzw the normal of the wall, floor or ceiling there
fn hallHit(ro: vec3f, rd: vec3f) -> vec4f {
  let r = rd + select(vec3f(-1e-7), vec3f(1e-7), rd >= vec3f(0.));
  let t = (select(vec3f(-HALL.x, FLR, -HALL.y), vec3f(HALL.x, CEIL, HALL.y), rd >= vec3f(0.)) - ro) / r;
  if (t.x < t.y && t.x < t.z) { return vec4f(t.x, -sign(r.x), 0., 0.); }
  if (t.y < t.z) { return vec4f(t.y, 0., -sign(r.y), 0.); }
  return vec4f(t.z, 0., 0., -sign(r.z));
}
// a ray's first hit on the tank from outside it: x distance (1e9: none), y 1 on the glass and its frame, 0 the plinth
fn tankHit(ro: vec3f, rd: vec3f) -> vec2f {
  let A = dot(rd.xz, rd.xz); let B = dot(ro.xz, rd.xz); let C = dot(ro.xz, ro.xz); var h = vec2f(1e9, 0.);
  for (var k = 0; k < 2; k++) {
    let R = select(PLR, RO, k == 0); let D = B * B - A * (C - R * R);
    if (D > 0. && A > 1e-8) {
      let t = (-B - sqrt(D)) / A; let y = ro.y + rd.y * t;
      if (t > 0. && t < h.x && y > select(FLR, TB, k == 0) && y < select(TB, RIM + .4, k == 0)) { h = vec2f(t, f32(k == 0)); }
    }
  }
  return h;
}
// where a ray first meets the tank's floor, inside the glass (1e9: it does not)
fn tankFloorHit(ro: vec3f, rd: vec3f) -> f32 {
  let t = (TB - ro.y) / min(rd.y, -1e-6); let q = ro.xz + rd.xz * t;
  return select(1e9, t, rd.y < 0. && t > 0. && dot(q, q) < RO * RO);
}
// the tank's floor, drained: pale stone slabs in rings round the middle, the last 30 m towards the glass stained where
// the water dried, and darker round the foot of each piece on it; w: the size of a pixel there
fn tankFloorCol(p: vec3f, w: f32) -> vec3f {
  let r = length(p.xz); let ri = floor(r / 8.); let ns = max(round(TAU * (ri + .5)), 1.);
  let a = fract(atan2(p.z, p.x) / TAU + 1.) * ns;
  let jr = (.5 - abs(fract(r / 8.) - .5)) * 8.; let ja = (.5 - abs(fract(a) - .5)) * TAU * r / ns;
  let jo = 1. - ss(.03, .04 + w * 1.5, min(jr, ja));
  let mt = textureSampleLevel(tD, sR, p.xz * .021, clamp(log2(w * 21.5), 0., 10.)).a;
  var alb = vec3f(.31, .3, .28) * (.85 + .3 * hs(ri * 7.1 + floor(a) * 13.7)) * (.75 + .5 * mt) * (1. - .45 * jo);
  alb *= 1. - .28 * ss(RO - 30., RO - 2., r) * (.5 + .5 * ss(.35, .65, mt));
  var ao = 1.;
  for (var k = 0u; k < NTX; k++) { let c = TXC[k]; ao *= 1. - .55 * exp(-max(distance(p.xz, c.xy) - 2. * c.z, 0.) / (.4 * c.z)); }
  return alb * hallLight(p, vec3f(0., 1., 0.)) * ao;
}
// the tank seen from the hall (in reflections): its dark frame and plinth, or through its glass the floor inside or the
// hall beyond
fn tankLook(p: vec3f, rd: vec3f, glass: f32) -> vec3f {
  if (glass < .5 || p.y < TB + 2.5 || p.y > RIM - 1.6) { return vec3f(.01); }
  let f = tankFloorHit(p, rd); let hh = hallHit(p, rd);
  if (f < hh.x) { return tankFloorCol(p + rd * f, 2.) * .92; }
  return hallCol(p + rd * hh.x, hh.yzw, rd, 2.) * .92;
}
// light falling on the hall, the tank and what is in it at p (normal n), but for the lamps
fn hallLight(p: vec3f, n: vec3f) -> vec3f {
  let oc = ocC();
  // daylight from the skylight, a disc overhead (near its foot, the tank's plinth is in the way of most of it, its glass
  // of a little)
  let v = vec3f(oc.x, CEIL, oc.y) - p; let d2 = dot(v, v); let d = sqrt(d2);
  let tk = tankHit(p, v / d); let hk = p.y + v.y / d * tk.x;
  let E = vec3f(1., 1.12, 1.3) * OCR * OCR * max(v.y / d, 0.) * sat(dot(n, v) / d * .75 + .25) / (d2 + OCR * OCR)
    * select(1., select(.85, .3, tk.y < .5 || hk < TB + 2.6 || hk > RIM - 1.6), tk.x < d) + vec3f(.1, .105, .11);
  // sunlight from the skylight: through the tank's glass, not its frame or plinth
  let th = tankHit(p, g.sun.xyz); let hy = p.y + g.sun.y * th.x;
  let sun = (1. - ss(OCR - 4., OCR + 4., distance(p.xz + g.sun.xz * ((CEIL - p.y) / g.sun.y), oc)))
    * select(1., select(.85, 0., th.y < .5 || hy < TB + 2.6 || hy > RIM - 1.6), th.x < 1e9);
  return E + SUNC * .42 * sun * sat(dot(n, g.sun.xyz));
}
// museum lamps along the walls (u along the wall, h over the floor), each lighting an empty patch of wall where a
// picture once hung: x light, y 1 inside its unfaded outline
fn lamps(u: f32, h: f32, w: f32) -> vec2f {
  let k = floor(u / 26. + .5); let c = u - k * 26.; let e = vec2f(c / 8.5, (h - 10.) / 8.);
  let hk = hs(k * .173 + .5);
  let f = max(abs(c) - 2.4 - 2.4 * hk, abs(h - 10.5) - 1.7 - 1.7 * fract(hk * 7.3));
  return vec2f((1. - ss(.75, 1.05, length(e))) * (.5 + .5 * ss(-1., 1., e.y)) + .3 * exp(-dot(e, e) * 2.5), select(0., 1. - ss(-w, w, f), hk > .3));
}
// the hall's surface at p (normal n) seen along rd; w: the size of a pixel there, for soft-edged lines
fn hallCol(p: vec3f, n: vec3f, rd: vec3f, w: f32) -> vec3f {
  let mt = textureSampleLevel(tD, sR, select(p.xz, select(p.zy, p.xy, abs(n.z) > .5), abs(n.y) < .5) * .021, clamp(log2(w * 21.5), 0., 10.)).a;
  if (n.y < -.5) {
    // the ceiling: the skylight (sky through a web of glazing bars) in a grid of coffers
    let q = p.xz - ocC(); let r = length(q);
    if (r < OCR) {
      let br = select(9., (.5 - abs(fract(atan2(q.y, q.x) * 7.639) - .5)) * r * .1309, r > 14.);
      let b = 1. - ss(.3, .35 + w * 1.5, min(min(br, (.5 - abs(fract(r / 12.) - .5)) * 12.), OCR - r - 1.));
      return mix(skyCol(rd), vec3f(.012), b * (1. - .75 * ss(.3, 3., w)));
    }
    let cg = (.5 - abs(fract(p.xz / 24.) - .5)) * 24.;
    return vec3f(.16, .16, .17) * (.8 + .4 * mt) * (1. - .45 * (1. - ss(.5, .6 + w, min(cg.x, cg.y)))) * (hallLight(p, n) + .015);
  }
  if (n.y > .5) {
    // the floor: polished stone slabs, darker towards the plinth and the walls
    let tq = p.xz / 8.; let tf = (.5 - abs(fract(tq) - .5)) * 8.; let ti = floor(tq);
    let jo = 1. - ss(.03, .04 + w * 1.5, min(tf.x, tf.y));
    let alb = vec3f(.3, .29, .27) * (.85 + .3 * hs(ti.x * 7.1 + ti.y * 13.7)) * (.75 + .5 * mt) * (1. - .5 * jo);
    let ao = (1. - .6 * exp(-max(length(p.xz) - PLR, 0.) / 3.)) * (1. - .4 * exp(-min(HALL.x - abs(p.x), HALL.y - abs(p.z)) / 5.));
    return alb * hallLight(p, n) * ao;
  }
  // the walls: plaster, a tall doorway into the dark in the middle of each, a dark skirting, the lamps
  let u = select(p.x, p.z, abs(n.x) > .5); let h = p.y - FLR; let o = select(HALL.x - abs(p.x), HALL.y - abs(p.z), abs(n.x) > .5);
  if (abs(u) < 15. && h < 42.) { return vec3f(.002, .0022, .0025) * (1. + .7 * ss(42., 0., h)); }
  let lm = lamps(u, h, w);
  let alb = select(vec3f(.6, .58, .54) * (.9 + .2 * mt) * (1. + .08 * lm.y), vec3f(.05), h < .5);
  let ao = (1. - .45 * exp(-h / 4.)) * (1. - .3 * exp(-(CEIL - p.y) / 8.)) * (1. - .35 * exp(-o / 6.)) * (1. - .5 * exp(-(abs(abs(u) - 15.) + max(h - 42., 0.)) / 1.5));
  return alb * (hallLight(p, n) * ao + vec3f(1., .86, .68) * lm.x * .7);
}
// what is seen along a ray through the hall's air (from the glass, the floors, what is on show)
fn roomTrace(ro: vec3f, rd: vec3f) -> vec3f {
  let th = tankHit(ro, rd); let hh = hallHit(ro, rd); let f = tankFloorHit(ro, rd);
  if (f < min(th.x, hh.x)) { return tankFloorCol(ro + rd * f, 2.); }
  if (th.x < hh.x) { return tankLook(ro + rd * th.x, rd, th.y); }
  return hallCol(ro + rd * hh.x, hh.yzw, rd, 2.);
}
`;

// ---------------------------------------------------------------- Platonic solids: dark glassy stone with glowing edges
// instance: a = position + size, b = resting orientation, c = kind (0 tetrahedron .. 4 icosahedron), seed, bob height,
// spin (rad/s). Vertex n.w is 1 on a face's edges and falls with distance from them (1 - d / 0.5, see meshPlato).
// They bob and turn in their cases by the hall's clock
const W_POLY = S_B + S_R + /*wgsl*/`
struct VI { @location(0) p: vec3f, @location(1) n: vec4f, @location(2) a: vec4f, @location(3) b: vec4f, @location(4) c: vec4f };
struct VO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) op: vec3f, @location(3) e: f32,
  @location(4) @interpolate(flat) col: vec3f, @location(5) @interpolate(flat) sd: f32 };
fn qax(a: vec3f, r: f32) -> vec4f { return vec4f(a * sin(r * .5), cos(r * .5)); }
@vertex fn vsShow(i: VI) -> VO {
  var o: VO; let t = g.ext.x;
  let s = i.c.y; let ph = s * 61.; let w = .42 + .3 * hs(s + .5);
  // it rises and sinks slowly with a faster swell on top, rocking as it turns at the top and bottom of each swing,
  // and drifts a little sideways; all of it slowly tumbling about its own axis
  let bob = i.c.z * (sin(t * w + ph) + .3 * sin(t * w * 2.17 + ph * 1.7));
  let qs = qax(normalize(vec3f(hs(s + .1), hs(s + .2), hs(s + .3)) - .5 + vec3f(0., .02, 0.)), t * i.c.w + ph);
  let qr = qax(vec3f(cos(ph), 0., sin(ph)), .16 * cos(t * w + ph));
  let drift = vec3f(sin(t * .11 + ph), 0., cos(t * .087 + ph * 1.3)) * i.c.z * .7;
  let w0 = i.a.xyz + vec3f(0., bob, 0.) + drift + qrot(qr, qrot(i.b, qrot(qs, i.p * i.a.w)));
  o.cp = g.vp * vec4f(w0, 1.); o.wp = w0; o.n = qrot(qr, qrot(i.b, qrot(qs, i.n.xyz)));
  o.op = i.p; o.e = i.n.w; o.col = ECOL[i32(i.c.x + .5)]; o.sd = s;
  return o;
}
// glowing edges, an engraved line inset on each face, and a faint glow between them; a light pulse sweeps across.
// And a dim light inside, seen best straight through a face
fn glow(i: VO, t: f32, ndv: f32) -> vec3f {
  let d = (1. - i.e) * .5; let aa = fwidth(d) * 1.5;
  let edge = 1. - ss(.018, .02 + aa, d);
  let ins = 1. - ss(.004, .006 + aa, abs(d - .085));
  let pulse = .5 + .5 * sin(t * 1.3 - dot(i.op, vec3f(.8, .5, .3)) * 3.5 + i.sd * 40.);
  let br = .8 + .2 * sin(t * .37 + i.sd * 17.);
  return i.col * br * ((edge * 2.6 + ins * (.4 + pulse * 1.2) + exp(-d * 24.) * .3) * (.75 + .25 * pulse) + .025 + .1 * ndv * ndv * ndv);
}
// on show in a case in the hall: the same stone, lit by the hall and the case's lamp, mirroring the hall
@fragment fn fsShow(i: VO, @builtin(front_facing) ff: bool) -> @location(0) vec4f {
  let n = normalize(i.n) * select(-1., 1., ff);
  let V = normalize(g.cam.xyz - i.wp); let ndv = sat(dot(n, V));
  let tx = textureSample(tD, sR, i.op.xy * .6 + i.op.z * .35 + i.sd * 7.);
  let gl = glow(i, g.ext.x, ndv);
  let k = caseAt(i.wp.xz); let C = CASES[k]; let Lv = normalize(vec3f(C.x, FLR + CPH + CGH - .3, C.y) - i.wp);
  let alb = mix(vec3f(.016, .02, .028), vec3f(.05, .06, .08), ss(.45, .75, tx.a));
  var c = alb * (hallLight(i.wp, n) + caseLight(i.wp, n, k));
  let R = reflect(-V, n);
  let fr = .05 + .95 * pow(1. - ndv, 5.);
  let ir = .5 + .5 * cos(TAU * (vec3f(0., .33, .67) + ndv * 1.4 + i.sd * 3. + tx.b * .6));
  c += roomTrace(i.wp, R) * fr * (.5 + ir) + LAMP * pow(sat(dot(n, normalize(V + Lv))), 120.) * 6.;
  return fin(fog(c + gl, i.wp));
}
`;

// ---------------------------------------------------------------- the walks on show (walks.js)
// instance: a = the case's middle + spin (rad/s), b = phase, bob, mode, sway, c = scale, 1 for a piece on the tank's floor
// (made large, lit by the skylight and its own glow rather than a case's lamp). Vertex: n.w is aux (> 0 glowing, -1 dark
// mirror stone, -0.5 porcelain, -0.25 stone with glowing contours of u), uh = u along the walk and hue
const W_WALK = S_B + S_R + /*wgsl*/`
struct VI { @location(0) p: vec3f, @location(1) n: vec4f, @location(2) uh: vec2f, @location(3) a: vec4f, @location(4) b: vec4f, @location(5) c: vec4f };
struct VO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) uh: vec2f, @location(3) m: f32,
  @location(4) ly: f32, @location(5) @interpolate(flat) md: f32, @location(6) @interpolate(flat) tk: vec4f };
// each piece turns slowly on its own, by the hall's clock; the flat ones only sway, their faces towards the tank
@vertex fn vs(i: VI) -> VO {
  var o: VO; let t = g.ext.x; let an = select(t * i.a.w, .55 * sin(t * i.a.w * 2.), i.b.w > .5) + i.b.x; let c = cos(an); let s = sin(an);
  let p = i.p * i.c.x;
  let w = i.a.xyz + vec3f(c * p.x + s * p.z, p.y + i.b.y * sin(t * .4 + i.b.x * 3.), c * p.z - s * p.x);
  o.cp = g.vp * vec4f(w, 1.); o.wp = w; o.n = vec3f(c * i.n.x + s * i.n.z, i.n.y, c * i.n.z - s * i.n.x);
  o.uh = i.uh; o.m = i.n.w; o.ly = i.p.y; o.md = i.b.z; o.tk = vec4f(i.a.xyz, select(0., i.c.x, i.c.y > .5));
  return o;
}
@fragment fn fs(i: VO, @builtin(front_facing) ff: bool) -> @location(0) vec4f {
  let t = g.ext.x; let col = pal(i.uh.y);
  let lx = i.uh.x * 18.; let aw = fwidth(lx);
  let n = normalize(i.n) * select(-1., 1., ff);
  let V = normalize(g.cam.xyz - i.wp); let ndv = sat(dot(n, V));
  // the light: pulses running along the walks (mode 0), a water line sweeping up and down (1), or lighting up in order of u (2)
  var on = .55 + 2.4 * pow(1. - fract(i.uh.x * 2. - t * .09), 14.);
  if (i.md > .5 && i.md < 1.5) { on = select(.2, 1.4, i.ly < 2.8 * sin(t * .13)); }
  if (i.md > 1.5) { let lv = fract(t * .03) * 1.25 - .1; on = select(.35, 1.1 + 2.5 * exp((i.uh.x - lv) * 30.), i.uh.x <= lv); }
  if (i.m > .02) { return fin(fog(col * i.m * on * (1. + .5 * pow(1. - ndv, 2.)), i.wp)); }
  // in a case: its lamp, and the glow of the piece's colour round its middle; on the tank's floor: the sun, and the
  // same glow as far out as the piece is large
  var E = hallLight(i.wp, n); var Lv = g.sun.xyz; var lc = SUNC * .4;
  if (i.tk.w > 0.) {
    let s = i.tk.xyz - i.wp; let e2 = dot(s, s); let k2 = i.tk.w * i.tk.w;
    E += col * 1.8 * sat(dot(n, s) * inverseSqrt(e2) * .6 + .4) * k2 / (e2 + k2);
  } else {
    let k = caseAt(i.wp.xz); let C = CASES[k]; Lv = normalize(vec3f(C.x, FLR + CPH + CGH - .3, C.y) - i.wp); E += caseLight(i.wp, n, k); lc = LAMP;
  }
  let pale = i.m < -.4 && i.m > -.75;
  let alb = select(vec3f(.016, .02, .028), vec3f(.55, .53, .5), pale);
  var c = alb * E;
  let fr = select(.05 + .95 * pow(1. - ndv, 5.), .02 + .2 * pow(1. - ndv, 5.), pale);
  c += roomTrace(i.wp, reflect(-V, n)) * fr + lc * pow(sat(dot(n, normalize(V + Lv))), select(120., 24., pale)) * select(6., .5, pale);
  // contour lines of u, glowing
  if (i.m > -.4) { let d = abs(fract(lx + .5) - .5); c += col * (1. - ss(0., aw * 1.5 + .01, d)) * on * .8; }
  return fin(fog(c, i.wp));
}
`;

// the plaques on the walks' pedestals, on the face towards the tank (one for each of the first NWC cases), then those on
// the steles of the pieces in the tank: text from walks.js's plaqueAtlas (PLQC x PLQR plaques)
const W_PLAQUE = S_B + S_R + /*wgsl*/`
@group(1) @binding(0) var tP: texture_2d<f32>;
struct VO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) uv: vec2f, @location(2) @interpolate(flat) n: vec3f,
  @location(3) @interpolate(flat) k: u32 };
const NWC = ${N1 + N2}u;
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) e: u32) -> VO {
  var o: VO; var n: vec3f; var mid: vec3f; var cell = e;
  if (e < NWC) {
    let C = CASES[e]; let ax = abs(C.x) > abs(C.y) - .5; n = select(vec3f(0., 0., -sign(C.y)), vec3f(-sign(C.x), 0., 0.), ax);
    mid = vec3f(C.x, FLR + 3.4, C.y) + n * (CPW + .015);
  } else {
    let T = TXC[e - NWC]; n = vec3f(cos(T.w), 0., sin(T.w)); cell = TXE[e - NWC];
    mid = vec3f(T.x, TB + 3.2, T.y) + n * (2.45 * T.z + 3.2 + .465);
  }
  let tg = vec3f(n.z, 0., -n.x);
  let q = HQ[v];
  let w = mid + tg * q.x * 1.6 + vec3f(0., q.y * .6, 0.);
  o.cp = g.vp * vec4f(w, 1.); o.wp = w; o.n = n; o.k = e;
  o.uv = (vec2f(f32(cell % ${PLQC}u), f32(cell / ${PLQC}u)) + vec2f(q.x, -q.y) * .5 + .5) / vec2f(${PLQC}., ${PLQR}.);
  return o;
}
// dark bronze, the letters in pale gold, lit by the hall and the case's lamp, with a little light of their own
@fragment fn fs(i: VO) -> @location(0) vec4f {
  let a = textureSample(tP, sR, i.uv).r;
  let V = normalize(g.cam.xyz - i.wp); var L = hallLight(i.wp, i.n);
  if (i.k < NWC) { L += caseLight(i.wp, i.n, i.k); }
  let ink = vec3f(.95, .84, .6);
  var c = mix(vec3f(.03, .026, .022), ink * .8, a) * L + ink * a * .05;
  c += roomTrace(i.wp, reflect(-V, i.n)) * (.04 + .3 * pow(1. - sat(dot(V, i.n)), 5.)) * (1. - a);
  return fin(fog(c, i.wp));
}
`;

// ---------------------------------------------------------------- the hall, the tank's frame and its glass
const W_ROOM = S_B + S_R + /*wgsl*/`
struct HO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) @interpolate(flat) n: vec3f };
// the hall's six faces, facing in
@vertex fn vsHall(@builtin(vertex_index) vi: u32) -> HO {
  let f = vi / 6u; let A = f / 2u; let c = HQ[vi % 6u]; let s = select(-1., 1., (f & 1u) == 1u);
  var q = vec3f(c.x, c.y, s);
  if (A == 0u) { q = vec3f(s, c.x, c.y); } else if (A == 1u) { q = vec3f(c.x, s, c.y); }
  var o: HO; o.wp = mix(vec3f(-HALL.x, FLR, -HALL.y), vec3f(HALL.x, CEIL, HALL.y), q * .5 + .5);
  o.cp = g.vp * vec4f(o.wp, 1.); o.n = -s * vec3f(f32(A == 0u), f32(A == 1u), f32(A == 2u));
  return o;
}
@fragment fn fsHall(i: HO) -> @location(0) vec4f {
  let V = normalize(i.wp - g.cam.xyz); let w = length(fwidth(i.wp));
  var c = hallCol(i.wp, i.n, V, w);
  // the floor is polished: the hall and the tank mirrored in it, a little wavy
  if (i.n.y > .5) {
    c *= caseAO(i.wp.xz);
    let tx = textureSampleLevel(tD, sR, i.wp.xz * .09, clamp(log2(w * 92.), 0., 10.)).rg - .5;
    c += roomTrace(i.wp, reflect(V, normalize(vec3f(tx.x * .05, 1., tx.y * .05)))) * (.02 + .2 * pow(1. - sat(-V.y), 5.));
  }
  return fin(fog(c, i.wp));
}
// the tank's frame: dark steel that mostly shows what it reflects, the plinth's dark stone, and the tank's floor
struct TO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) n: vec3f, @location(2) @interpolate(flat) m: f32 };
@vertex fn vsTank(@location(0) p: vec3f, @location(1) n: vec4f) -> TO {
  var o: TO; o.wp = p; o.cp = g.vp * vec4f(p, 1.); o.n = n.xyz; o.m = n.w; return o;
}
// The display cases are drawn with it: their pale stone and steel also lit by the case's lamp, and the lid's underside
// is the lamp (the steles in the tank are of the same stone and steel)
@fragment fn fsTank(i: TO, @builtin(front_facing) ff: bool) -> @location(0) vec4f {
  let n = normalize(i.n) * select(-1., 1., ff); let cs = i.m < -.25; let st = abs(i.m) > .75;
  let V = normalize(i.wp - g.cam.xyz); let ndv = sat(-dot(V, n)); let R = reflect(V, n); let w = length(fwidth(i.wp));
  // the tank's floor, honed: the room faintly mirrored in it
  if (i.m > .2 && i.m < .6) {
    let tx = textureSampleLevel(tD, sR, i.wp.xz * .09, clamp(log2(w * 92.), 0., 10.)).rg - .5;
    let c = tankFloorCol(i.wp, w) + roomTrace(i.wp, reflect(V, normalize(vec3f(tx.x * .08, 1., tx.y * .08)))) * (.015 + .12 * pow(1. - sat(-V.y), 5.));
    return fin(fog(c, i.wp));
  }
  let fr = select(.02 + .25 * pow(1. - ndv, 5.), .3 + .7 * pow(1. - ndv, 5.), st);
  var E = hallLight(i.wp, n);
  if (cs) {
    let k = caseAt(i.wp.xz); E += caseLight(i.wp + n * .05, n, k);
    if (n.y < -.5 && i.wp.y > FLR + CPH + CGH - .05) { return fin(fog(LAMP * 9., i.wp)); }
  }
  let alb = select(select(vec3f(.03, .029, .028), vec3f(.4, .385, .36), cs), vec3f(.035, .037, .04), st);
  var c = alb * E + roomTrace(i.wp + n * .1, R) * fr * select(vec3f(1.), vec3f(.55, .58, .62), st);
  return fin(fog(c, i.wp));
}
// the cases' glass: the four sides of a box on each pedestal, blended over what is behind them, mirroring the hall
struct CO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) @interpolate(flat) n: vec3f };
@vertex fn vsCase(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> CO {
  let f = vi / 6u; let c = HQ[vi % 6u]; let s = select(-1., 1., (f & 1u) == 1u);
  var q = vec3f(c.x, c.y, s); var o: CO; o.n = vec3f(0., 0., s);
  if (f < 2u) { q = vec3f(s, c.y, c.x); o.n = vec3f(s, 0., 0.); }
  let C = CASES[ii]; o.wp = vec3f(C.x, FLR + CPH + CGH * .5, C.y) + q * vec3f(CGW, CGH * .5, CGW);
  o.cp = g.vp * vec4f(o.wp, 1.);
  return o;
}
@fragment fn fsCase(i: CO) -> @location(0) vec4f {
  let V = normalize(i.wp - g.cam.xyz); let n = select(i.n, -i.n, dot(V, i.n) > 0.);
  let F = .04 + .96 * pow(1. - sat(-dot(V, n)), 5.);
  return vec4f(min(fog(roomTrace(i.wp, reflect(V, n)) * F, i.wp), vec3f(40.)), F + .03);
}
// the glass: a drum of 256 panels from the steel band at its foot to the rim
struct GO { @builtin(position) cp: vec4f, @location(0) wp: vec3f };
@vertex fn vsGlass(@builtin(vertex_index) vi: u32) -> GO {
  let a = f32(vi >> 1u) * TAU / 256.;
  var o: GO; o.wp = vec3f(cos(a) * RO, select(TB + 2.4, RIM - 1.6, (vi & 1u) == 1u), sin(a) * RO); o.cp = g.vp * vec4f(o.wp, 1.);
  return o;
}
// blended over what is behind it, from either side: the room mirrored in it. Where the water stood, a rim of lime at
// its old surface (y = 0) and a dull film below it; nothing in the doorway
@fragment fn fsGlass(i: GO) -> @location(0) vec4f {
  if (inDoor(i.wp)) { discard; }
  let V = normalize(i.wp - g.cam.xyz); let nr = normalize(vec3f(i.wp.x, 0., i.wp.z)); let n = select(nr, -nr, dot(V, nr) > 0.);
  let F = .04 + .96 * pow(1. - sat(-dot(V, n)), 5.);
  let s = atan2(i.wp.z, i.wp.x) * RO; let e = .3 * sin(s * .21) + .2 * sin(s * .83 + 1.3) + .1 * sin(s * 2.9 + 4.);
  let lime = ss(-1.1 + e * .4, -.25, i.wp.y) * (1. - ss(-.08, .04, i.wp.y + e * .03));
  let film = (1. - ss(-.6, .2, i.wp.y)) * (.05 + .03 * sin(s * 1.7 + i.wp.y * .9));
  let k = lime * .45 + film;
  let c = roomTrace(i.wp + n * .05, reflect(V, n)) * F + vec3f(.62, .6, .55) * hallLight(i.wp, n) * k * .5;
  return vec4f(min(fog(c, i.wp), vec3f(40.)), F + k * (1. - F));
}
// the door: two glass leaves in steel frames, just inside the glass, that slide apart (g.ext.y: how far open, 0 to 1)
// along the wall; a frosted band across each and a steel handle by the edge where they meet
struct DO { @builtin(position) cp: vec4f, @location(0) wp: vec3f, @location(1) uv: vec2f };
@vertex fn vsDoor(@builtin(vertex_index) vi: u32) -> DO {
  let side = select(-1., 1., vi >= 6u); let q = HQ[vi % 6u] * .5 + .5; let op = ss(0., 1., g.ext.y);
  let d = vec3f(DOORN.x, 0., DOORN.y); let tg = vec3f(-DOORN.y, 0., DOORN.x);
  var o: DO; o.uv = vec2f(q.x * DW * .5, q.y * (DH - .06));
  o.wp = d * (RO - .45) + tg * side * (o.uv.x + op * (DW * .5 + .2)) + vec3f(0., TB + .06 + o.uv.y, 0.);
  o.cp = g.vp * vec4f(o.wp, 1.);
  return o;
}
@fragment fn fsDoor(i: DO) -> @location(0) vec4f {
  let V = normalize(i.wp - g.cam.xyz); let nd = vec3f(DOORN.x, 0., DOORN.y); let n = select(nd, -nd, dot(V, nd) > 0.);
  let R = reflect(V, n); let ndv = sat(-dot(V, n)); let u = i.uv.x; let h = i.uv.y;
  if (min(min(u, DW * .5 - u), min(h, DH - .06 - h)) < .22 || (u > .45 && u < .6 && h > 3. && h < 8.)) {
    let c = vec3f(.035, .037, .04) * hallLight(i.wp, n) + roomTrace(i.wp + n * .05, R) * (.3 + .7 * pow(1. - ndv, 5.)) * vec3f(.55, .58, .62);
    return fin(fog(c, i.wp));
  }
  let F = .04 + .96 * pow(1. - ndv, 5.); let fb = 1. - ss(.17, .2, abs(h - 2.4));
  let c = roomTrace(i.wp + n * .05, R) * F + vec3f(.55, .57, .6) * hallLight(i.wp, n) * fb * .4;
  return vec4f(min(fog(c, i.wp), vec3f(40.)), mix(F + .03, .6, fb));
}
`;

// ---------------------------------------------------------------- final composite
const W_POST = S_G + W_FS + /*wgsl*/`
@group(0) @binding(0) var<uniform> g: G;
@group(0) @binding(1) var sC: sampler;
@group(0) @binding(2) var tS: texture_2d<f32>;
@group(0) @binding(3) var tB: texture_2d<f32>;
fn tmap(x: vec3f) -> vec3f { return sat3((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14)); }
fn sat3(x: vec3f) -> vec3f { return clamp(x, vec3f(0.), vec3f(1.)); }
@fragment fn fs(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let px = vec2i(fc.xy);
  let uv = fc.xy * g.res.zw;
  var c = textureLoad(tS, px, 0).rgb;
  let bl = textureSampleLevel(tB, sC, uv, 0.).rgb;
  c = mix(c, bl, .06) + bl * .03;
  c *= g.mis.x;
  let q = uv - .5;
  c *= 1. - dot(q, q) * .55;
  c = tmap(c);
  let l0 = dot(c, vec3f(.2126, .7152, .0722));
  let l = mix(l0, l0 * l0 * (3. - 2. * l0), .55);
  c *= l / max(l0, 1e-4);
  c = mix(c, vec3f(l), ss(.55, 1., l) * .1);
  c = mix(vec3f(l), c, .93) + vec3f(.008, .002, 0.);
  c = pow(max(c, vec3f(0.)), vec3f(1. / 2.2));
  let n = ign(fc.xy) + ign(fc.xy + 37.) - 1.;
  return vec4f(c + n / 255., 1.);
}
`;
