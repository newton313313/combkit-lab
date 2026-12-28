// ============================================================================
// renderer, camera and input
// ============================================================================
const $ = (id) => document.getElementById(id);
const canvas = $('c'), info = $('i'), body = document.body;
// a phone held upright gets the page turned on its side (see template.html)
const rot = matchMedia('(orientation:portrait) and (pointer:coarse)');
// loading bar: each stage glides it to `to` (the share done) over ~`ms` on the compositor, so it moves while this
// thread is busy
let loaded = 0, dead; // dead: the graphics device was lost
const say = (m, to, ms) => {
  if (!dead) $('s').textContent = m;
  const a = $('b').animate({ transform: [`scaleX(${loaded})`, `scaleX(${to})`] }, { duration: ms, fill: 'forwards', easing: 'cubic-bezier(.3,.5,.5,1)' });
  loaded = to;
  // go on once the animation runs: one not started before the thread gets busy stays stuck (timer: hidden tabs)
  return new Promise((r) => { a.ready.then(() => setTimeout(r)); setTimeout(r, document.hidden ? 0 : 1e3); });
};
const fail = (m) => { throw new Error(m, { cause: 1 }); }; // cause marks a message that is shown as it is
if (!navigator.gpu) fail('This scene needs WebGPU. Try a current Chrome or Edge.');
const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
if (!adapter) fail('No WebGPU adapter found.');
$('w').hidden = !!navigator.userAgentData; // only Chromium-based browsers have it
const hasTS = adapter.features.has('timestamp-query');
const device = await adapter.requestDevice({ requiredFeatures: hasTS ? ['timestamp-query'] : [] });
device.addEventListener('uncapturederror', (e) => console.error('GPU: ' + e.error.message));
// out of memory or a GPU timeout: reload a level lower, or on Low say what happened
device.lost.then((l) => {
  if (l.reason === 'destroyed') return; // the page is closing
  if (LV < 2) { keep('museum', LV + 1); location.reload(); }
  dead = body.className = 'l e'; $('s').textContent = 'The graphics device was lost. Reload the page to try again.';
});
const ctx = canvas.getContext('webgpu'), FMT = navigator.gpu.getPreferredCanvasFormat();
const Q = device.queue, HDR = 'rgba16float', DEPTH = 'depth32float';
const TU = GPUTextureUsage, BU = GPUBufferUsage, SS = GPUShaderStage;

const mod = (code) => device.createShaderModule({ code });
const buf = (data, usage) => { const b = device.createBuffer({ size: (data.byteLength + 3) & ~3, usage: usage | BU.COPY_DST }); Q.writeBuffer(b, 0, data.buffer || data, data.byteOffset || 0, data.byteLength); return b; };
const tex = (w, h, format, usage, o = {}) => device.createTexture({ size: [w, h, o.d || 1], format, usage, mipLevelCount: o.mips || 1, sampleCount: o.samples || 1, dimension: o.d ? '3d' : '2d' });

// ---------------------------------------------------------------- static resources
const sRep = device.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: LV > 1 ? 1 : 8 });
const sClamp = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
const tDetail = tex(1024, 1024, 'rgba8unorm', TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING, { mips: 11 });

const UB = new Float32Array(64);
const ubo = device.createBuffer({ size: 256, usage: BU.UNIFORM | BU.COPY_DST });

const VF = SS.VERTEX | SS.FRAGMENT;
// the scene's shaders share the frame's uniforms, a repeating sampler and the detail texture
const bgl0 = device.createBindGroupLayout({ entries: [
  { binding: 0, visibility: VF, buffer: {} }, { binding: 1, visibility: VF, sampler: {} }, { binding: 6, visibility: VF, texture: {} }] });
const bg0 = device.createBindGroup({ layout: bgl0, entries: [{ binding: 0, resource: { buffer: ubo } }, { binding: 1, resource: sRep }, { binding: 6, resource: tDetail.createView() }] });
const pl0 = device.createPipelineLayout({ bindGroupLayouts: [bgl0] });

const bglBlit = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: SS.FRAGMENT, texture: {} }, { binding: 1, visibility: SS.FRAGMENT, sampler: {} }] });
const plBlit = device.createPipelineLayout({ bindGroupLayouts: [bglBlit] });
const mBlit = mod(W_BLIT);
const blitPipe = (entry, format, add) => device.createRenderPipeline({ layout: plBlit, vertex: { module: mBlit, entryPoint: 'vs' },
  fragment: { module: mBlit, entryPoint: entry, targets: [{ format, blend: add ? { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } } : undefined }] } });
const pMip8 = blitPipe('fsMip', 'rgba8unorm'), pDown0 = blitPipe('fsDown0', HDR), pDown = blitPipe('fsDown', HDR), pUp = blitPipe('fsUp', HDR, true);
const blitBG = (view) => device.createBindGroup({ layout: bglBlit, entries: [{ binding: 0, resource: view }, { binding: 1, resource: sClamp }] });
const colorAtt = (view, clear) => ({ view, loadOp: clear ? 'clear' : 'load', storeOp: 'store', clearValue: [0, 0, 0, 0] });

// vertex layouts
const A = (shaderLocation, offset, format) => ({ shaderLocation, offset, format });
const vbSolid = { arrayStride: 16, attributes: [A(0, 0, 'float32x3'), A(1, 12, 'snorm8x4')] };
const ibSolid = { arrayStride: 48, stepMode: 'instance', attributes: [A(2, 0, 'float32x4'), A(3, 16, 'float32x4'), A(4, 32, 'float32x4')] };
const vbWalkL = { arrayStride: 20, attributes: [A(0, 0, 'float32x3'), A(1, 12, 'snorm8x4'), A(2, 16, 'unorm16x2')] };
const ibWalkL = { arrayStride: 48, stepMode: 'instance', attributes: [A(3, 0, 'float32x4'), A(4, 16, 'float32x4'), A(5, 32, 'float32x4')] };

const scenePipe = (m, vsE, fsE, buffers, o = {}) => device.createRenderPipeline({ layout: o.layout || pl0,
  vertex: { module: m, entryPoint: vsE, buffers, constants: o.constants },
  fragment: { module: m, entryPoint: fsE, targets: [{ format: HDR, blend: o.blend }] },
  primitive: { topology: o.strip ? 'triangle-strip' : 'triangle-list', cullMode: o.cull || 'none' },
  depthStencil: { format: DEPTH, depthWriteEnabled: !o.blend, depthCompare: 'greater' }, multisample: { count: AA } });

await say('Compiling shaders…', 0.05, 300);
const pShow = scenePipe(mod(W_POLY), 'vsShow', 'fsShow', [vbSolid, ibSolid]);
const OVER = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };
const mRoom = mod(W_ROOM), pHall = scenePipe(mRoom, 'vsHall', 'fsHall', []), pTank = scenePipe(mRoom, 'vsTank', 'fsTank', [vbSolid]);
const pGlass = scenePipe(mRoom, 'vsGlass', 'fsGlass', [], { strip: true, blend: OVER }), pCaseG = scenePipe(mRoom, 'vsCase', 'fsCase', [], { blend: OVER });
const pDoor = scenePipe(mRoom, 'vsDoor', 'fsDoor', [], { blend: OVER });
const bglPlq = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: SS.FRAGMENT, texture: {} }] });
const pWalk = scenePipe(mod(W_WALK), 'vs', 'fs', [vbWalkL, ibWalkL]), pPlaque = scenePipe(mod(W_PLAQUE), 'vs', 'fs', [], { layout: device.createPipelineLayout({ bindGroupLayouts: [bgl0, bglPlq] }) });

const mPost = mod(W_POST);
const pPost = device.createRenderPipeline({ layout: 'auto', vertex: { module: mPost, entryPoint: 'vs' }, fragment: { module: mPost, entryPoint: 'fs', targets: [{ format: FMT }] } });

// ---------------------------------------------------------------- the sun (it shines in through the skylight)
const SUN = (() => { const v = [0.27, 1, -0.24], l = hypot(...v); return v.map((c) => c / l); })();
for (let i = 0; i < 3; i++) UB[48 + i] = SUN[i];

// ---------------------------------------------------------------- viewpoints and camera path
// marks a load in progress (quality.js); leaving the page before it ends is not a crash
keep('museumLoad', 1);
addEventListener('pagehide', () => keep('museumLoad', ''));
// preset viewpoints (position, look-at), keys 1-6: in the drained tank, from just inside its door, round the pieces on
// its floor and from over its rim
const POSES = [
  [-75, -54.2, 107, 0, -30, 0],
  [-35, -52, 12, -83, -33, 39],
  [-60, -22, -100, 0, -36, 0],
  [50, -53, -12, 83, -36, -39],
  [-190, 16, 150, -40, -48, 40],
  [-106, -60.6, 152, -80, -48, 115],
];
// key 7: out in the hall, looking at the tank
const HALLV = [-205, 14, 228, 0, -30, 0];
// 60 s camera path (position + look-at, Catmull-Rom) through the tank, among its pieces: dev.js flies along it
const FLY = new Float32Array([
  10, -42.2, 7, -9, -31, -10,
  7.5, -41.8, 5.5, -10, -31, -12,
  9, -40.5, 18, 17, -37, 42,
  22, -39.2, 40, 48, -36, 45,
  38, -39.2, 46, 57, -27, 18,
  50, -40.4, 35, 58, -24, 8,
  55, -39, 20, 60, -18, -10,
  58, -34, -12, 40, -26, -60,
  50, -30, -44, 10, -26, -80,
  30, -30, -70, 4, -28, -90,
  12, -38.5, -62, 6, -27, -90,
  -4, -36.5, -70, 0, -14, -100,
  -16, -37, -84, 0, -22, -108,
  -29, -38, -90, -44, -34, -60,
  -41, -38, -70, -56, -34, -40,
  -53, -38, -50, -60, -34, -20,
  -58, -38, -28, -60, -32, 0,
  -57, -38, -10, -60, -30, 16,
  -60, -38, 10, -50, -36, 40,
  -52, -37, 36, -20, -35, 44,
  -22, -38, 43, 4, -38, 52,
  -6, -39.2, 44.5, 4, -37, 70,
  3, -40.6, 53, 3, -35, 84,
  3, -41.5, 62, 1, -30, 100,
  4, -39, 76, 3, -22, 100,
]);
const FLYN = FLY.length / 6, FLYT = 60, LUTN = 1024, flyLUT = new Float32Array(LUTN + 1);
// per-frame float state lives in one preallocated array, so the frame loop allocates no heap numbers
const F = new Float64Array(32), P6 = new Float64Array(6);
const CX = 0, CY = 1, CZ = 2, YAW = 3, PIT = 4, FX = 5, FY = 6, FZ = 7, RX = 8, RZ = 9, UX = 10, UY = 11, UZ = 12, VX = 13, VY = 14, VZ = 15, FLT = 17, LAST = 18, GPU = 19, HUDT = 20, SPL = 21, MX = 22, MY = 23, MZ = 24, HT = 26, DOOR = 27;
// aim the camera from P6 = position + look-at point
function aim() {
  const dx = P6[3] - P6[0], dy = P6[4] - P6[1], dz = P6[5] - P6[2];
  F[CX] = P6[0]; F[CY] = P6[1]; F[CZ] = P6[2];
  F[YAW] = atan2(dx, -dz); F[PIT] = atan2(dy, sqrt(dx * dx + dz * dz));
}
const lookAt = (x, y, z, tx, ty, tz) => { P6[0] = x; P6[1] = y; P6[2] = z; P6[3] = tx; P6[4] = ty; P6[5] = tz; aim(); };
// camera spline (Catmull-Rom over position + look-at) at parameter F[SPL]
function flyRaw() {
  const s = F[SPL]; let i = floor(s) | 0; if (i > FLYN - 2) i = FLYN - 2;
  const u = s - i, i0 = (i > 0 ? i - 1 : 0) * 6, i1 = i * 6, i2 = (i + 1) * 6, i3 = (i + 2 < FLYN ? i + 2 : FLYN - 1) * 6;
  for (let o = 0; o < 6; o++) {
    const a = FLY[i0 + o], b = FLY[i1 + o], c = FLY[i2 + o], d = FLY[i3 + o];
    P6[o] = 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
  }
  aim();
}
{ // arc-length table: flyLUT[k] = spline parameter at fraction k/LUTN of the total path length
  const M = 4096, len = new Float32Array(M + 1); let px = 0, py = 0, pz = 0;
  for (let k = 0; k <= M; k++) { F[SPL] = k / M * (FLYN - 1); flyRaw(); if (k) len[k] = len[k - 1] + hypot(F[CX] - px, F[CY] - py, F[CZ] - pz); px = F[CX]; py = F[CY]; pz = F[CZ]; }
  for (let k = 0, j = 0; k <= LUTN; k++) { const d = k / LUTN * len[M]; while (j < M - 1 && len[j + 1] < d) j++; flyLUT[k] = (j + (d - len[j]) / max(len[j + 1] - len[j], 1e-6)) / M * (FLYN - 1); }
}
// camera on the scripted path at time F[FLT]
function flyAt() {
  let s = F[FLT] / FLYT; s = s < 0 ? 0 : s > 1 ? 1 : s; s = s * s * (3 - 2 * s) * 0.25 + s * 0.75;
  s *= LUTN; let k = floor(s) | 0; if (k > LUTN - 1) k = LUTN - 1;
  F[SPL] = flyLUT[k] + (flyLUT[k + 1] - flyLUT[k]) * (s - k); flyRaw();
}

await say('Building set pieces…', 0.6, 600);
// mesh ids: 0-4 the Platonic solids, 5 the tank's frame, floor, door and steps, 6 the display cases in the hall
const meshes = [...[0, 1, 2, 3, 4].map((k) => meshPlato(k).build()), meshTank().build(), meshCases().build()];
let nV = 0, nI = 0;
for (const m of meshes) { m.v0 = nV; m.i0 = nI; nV += m.nv; nI += m.ib.length; }
const allV = new Uint8Array(nV * 16), allI = new Uint32Array(nI);
for (const m of meshes) { allV.set(new Uint8Array(m.vb), m.v0 * 16); allI.set(m.ib, m.i0); }
const vbMesh = buf(allV, BU.VERTEX), ibMesh = buf(allI, BU.INDEX);
const TANK = meshes[5], CASEM = meshes[6];
// the solids on show in the cases, by kind: bobbing and turning slowly
const showR = [], showD = [];
rseed(16);
for (let k = 0; k < 5; k++) {
  showR.push([showD.length / 12, 0]);
  for (const c of CASES) if (c[2] === k) { const q = qRand(); showD.push(c[0], FLR + CPH + CGH * 0.5, c[1], [2.5, 1.8, 2.15, 2, 2][k], q[0], q[1], q[2], q[3], k, rnd(), 0.22, rr(0.1, 0.2) * (rnd() < 0.5 ? -1 : 1)); showR[k][1]++; }
}
const ibShow = buf(new Float32Array(showD), BU.VERTEX);
// the walks on show (walks.js, then walk017's from x017*.js), one in each case of the two rings, each turning on its own
// (the flat ones swaying, their fronts XFRONT or the piece's front towards the tank): 17 follows a water line up and
// down, 10 lights up in order, walk017's light as their md says. Then the pieces in the tank (TANKX), large, standing on
// its floor and turning slowly. And all their plaques, drawn into a texture with its mips
const WK = meshWalks(), walkD = [], TXB = [];
rseed(17);
for (let i = 0; i < WK.R.length; i++) {
  const c = CASES[i], x = X017[i - 20], f = x ? x.front : XFRONT[i], ph = f === undefined ? rnd() * TAU : atan2(-c[0], -c[1]) - f;
  walkD.push(c[0], FLR + CPH + CGH * 0.5, c[1], rr(0.07, 0.12) * (rnd() < 0.5 ? -1 : 1), ph, 0.05, x ? x.md || 0 : i === 17 ? 1 : i === 10 ? 2 : 0, f === undefined ? 0 : 1, 1, 0, 0, 0);
}
{ // a piece's lowest point stands on the tank's floor; TXB: the middle of the ball it fits in and its radius, for culling,
  // then the upright cylinder it fits in (radius, bottom, top), for picking it out, and how wide it is round its top and
  // its foot (the upper and lower quarters), for framing it
  const P = new Float32Array(WK.m.vb), I = WK.m.ib;
  for (const [e, x, z, k] of TANKX) {
    const [i0, n] = WK.R[e], x0 = X017[e - 20]; let lo = 1e9, hi = -1e9, rm = 0, rt = 0, rb = 0;
    for (let q = i0; q < i0 + n; q++) { const v = I[q] * 5, y = P[v + 1]; lo = min(lo, y); hi = max(hi, y); rm = max(rm, hypot(P[v], P[v + 2])); }
    for (let q = i0; q < i0 + n; q++) {
      const v = I[q] * 5, u = (P[v + 1] - lo) / (hi - lo), r = hypot(P[v], P[v + 2]);
      if (u > 0.75) rt = max(rt, r); else if (u < 0.25) rb = max(rb, r);
    }
    const y = OY - lo * k;
    walkD.push(x, y, z, rr(0.035, 0.05) * (rnd() < 0.5 ? -1 : 1), rnd() * TAU, 0, x0.md || 0, 0, k, 1, 0, 0);
    TXB.push([x, y + (lo + hi) / 2 * k, z, hypot(rm, (hi - lo) / 2) * k, rm * k, OY, y + hi * k, (rt - rb) / max(rt, rb, 1e-6)]);
  }
}
// Everything on show, to be picked out with a click and flown to. EXB: 7 floats each: 0 for a case (a box), 1 for a piece
// in the tank (an upright cylinder), its middle x z, half-width or radius, bottom, top, then 0. EXV: where to look at it
// from, [x y z, look-at x y z]: a case from 11 m in front of its plaque, its piece and plaque both in view; a piece in
// the tank from its plaque's side (a little round, past the stele), level with its middle and looking a little to its
// wider end (whose near side comes further out in the view), as far off as it takes to see all of it, but not out at the glass. EXT:
// what is said about it, [title, the function, what is shown] (as XTEXT); for a solid its Schläfli symbol and counts
const SOLX = [
  ['正四面體', '{3, 3} · V 4 · E 6 · F 4', '4 個正三角形圍成，每個頂點有 3 個面相會，是面數最少的多面體。把各面的中心連起來，得到的還是正四面體：它是自己的對偶。'],
  ['正六面體', '{4, 3} · V 8 · E 12 · F 6', '就是立方體：6 個正方形，每個頂點有 3 個面相會。五種正多面體裡，只有它能單獨填滿空間。對偶是正八面體。'],
  ['正八面體', '{3, 4} · V 6 · E 12 · F 8', '8 個正三角形，每個頂點有 4 個面相會，像兩座底對底相接的金字塔。對偶是正六面體：頂點數與面數正好互換。'],
  ['正十二面體', '{5, 3} · V 20 · E 30 · F 12', '12 個正五邊形，每個頂點有 3 個面相會。它的頂點裡藏著 5 個立方體，每個都用到其中 8 個頂點。對偶是正二十面體。'],
  ['正二十面體', '{3, 5} · V 12 · E 30 · F 20', '20 個正三角形，每個頂點有 5 個面相會，是面數最多的正多面體。12 個頂點落在三個互相垂直的黃金矩形的角上。對偶是正十二面體。'],
];
const NEX = CASES.length + TANKX.length, EXB = new Float32Array(NEX * 7), EXV = [], EXT = [];
CASES.forEach(([x, z, w], i) => {
  const ax = i < N1 + N2 && abs(x) > abs(z) - 0.5, nx = ax ? -Math.sign(x) : 0, nz = ax ? 0 : -Math.sign(z);
  EXB.set([0, x, z, CPW + 0.12, FLR, FLR + CPH + CGH + 0.35], i * 7);
  EXV.push([x + nx * 11, -53, z + nz * 11, x + nx * 0.3, -55.4, z + nz * 0.3]);
  EXT.push(w < 5 ? SOLX[w] : XTEXT[w - 5]);
});
TANKX.forEach(([e, x, z, , a], t) => {
  const [, yc, , , rc, y0, y1, wt] = TXB[t], f = a + 0.2, c = cos(f), s = sin(f), b = x * c + z * s, q = x * x + z * z - (RO - 4) ** 2;
  const D = min(hypot(rc, (y1 - y0) / 2) / 0.52, -b + sqrt(b * b - q));
  EXB.set([1, x, z, rc, y0, y1], (CASES.length + t) * 7);
  EXV.push([x + c * D, yc, z + s * D, x, yc + 0.1 * wt * (y1 - y0), z]);
  EXT.push(XTEXT[e]);
});
// The catalogue: the JSON in the page's script#catalog (source/catalog.json; it can be changed in either): each piece's
// category, further ones it belongs to (also), and whether the seed changes it (random). Nothing of it is shown. EXC: the
// item of each thing on show, whose places in EXV are its `at`. window.museum has it for the console and for later use:
// in(category) the pieces of a category (or that also belong to it), groups() all of them by category, json() the
// catalogue as it now is, to put back in the file after changing items
const EXC = [], museum = window.museum = {
  seed: SEED, categories: {}, items: [],
  in: (c) => museum.items.filter((x) => x.category === c || x.also?.includes(c)),
  groups: () => museum.items.reduce((o, x) => ((o[x.category] ||= []).push(x), o), {}),
  json: () => JSON.stringify({ categories: museum.categories, items: museum.items.map(({ at, ...x }) => x) }, null, 1),
};
try { const { categories, items } = JSON.parse($('catalog').textContent); Object.assign(museum, { categories, items }); } catch (e) { console.warn('catalogue: ' + e.message); }
{
  const by = new Map(museum.items.map((x) => [x.id, x])), no = (n) => String(n).padStart(2, '0');
  [...CASES.map((c) => c[2]), ...TANKX.map((t) => t[0] + 5)].forEach((w, i) => {
    const id = w < 5 ? 'solid-' + (w + 1) : w < 5 + N1 ? 'combkit-' + no(w - 4) : 'walk017-' + no(w - 4 - N1);
    let x = by.get(id); if (!x) { by.set(id, x = { id, category: '', also: [], title: EXT[i][0] }); museum.items.push(x); }
    (x.at ||= []).push(i); EXC.push(x);
  });
}
const vbWalk = buf(new Uint8Array(WK.m.vb), BU.VERTEX), ibWalkI = buf(WK.m.ib, BU.INDEX), ibWalkD = buf(new Float32Array(walkD), BU.VERTEX);
const tPlq = tex(768 * PLQC, 288 * PLQR, 'r8unorm', TU.TEXTURE_BINDING | TU.COPY_DST | TU.RENDER_ATTACHMENT, { mips: 6 });
for (let l = 0, src = plaqueAtlas(); l < 6; l++) {
  if (l) { const c = document.createElement('canvas'); c.width = src.width >> 1; c.height = src.height >> 1; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); src = c; }
  Q.copyExternalImageToTexture({ source: src }, { texture: tPlq, mipLevel: l }, [src.width, src.height]);
}
const bgPlq = device.createBindGroup({ layout: bglPlq, entries: [{ binding: 0, resource: tPlq.createView() }] });

// ---------------------------------------------------------------- one-time bake: the detail texture
{
  const m = mod(W_DETAIL), p = device.createRenderPipeline({ layout: 'auto', vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] } });
  const e = device.createCommandEncoder();
  let r = e.beginRenderPass({ colorAttachments: [colorAtt(tDetail.createView({ baseMipLevel: 0, mipLevelCount: 1 }), true)] });
  r.setPipeline(p); r.draw(3); r.end();
  for (let i = 1; i < 11; i++) {
    r = e.beginRenderPass({ colorAttachments: [colorAtt(tDetail.createView({ baseMipLevel: i, mipLevelCount: 1 }), true)] });
    r.setPipeline(pMip8); r.setBindGroup(0, blitBG(tDetail.createView({ baseMipLevel: i - 1, mipLevelCount: 1 }))); r.draw(3); r.end();
  }
  Q.submit([e.finish()]);
}

// ---------------------------------------------------------------- render targets (rebuilt on resize)
// The scene is drawn at `pix` pixels and scaled up to the window. frame() tunes it and the draw distance scale `det`
// for 60 fps; both start where the last visit left them.
const PIXMAX = 2560 * 1440, PIXMIN = mob ? 25e4 : 5e5, DETMIN = 1; // det stays 1: there is nothing to draw less of
let W = 0, H = 0, DW = 0, DH = 0, pix = +SV[1] || (LV > 1 ? 41e4 : mob ? 1280 * 720 : PIXMAX), det = 1, dynN = 0, dynT = 0, dynG = 0, dynGN = 0, dynBad = 0, dynOk = 0, dynWait = 3;
let passScene, passPost, bgPost, bloomPass = [], bloomBG = [], targets = [];
const NB = 6;
function resize() {
  DW = max(2, round(canvas.clientWidth * devicePixelRatio)); DH = max(2, round(canvas.clientHeight * devicePixelRatio));
  const s = min(1, sqrt(pix / (DW * DH)));
  const w = max(2, round(DW * s) & ~1), h = max(2, round(DH * s) & ~1);
  if (w === W && h === H) return;
  dynN = dynG = dynGN = 0; dynT = -300; // let the new size settle before measuring again
  W = w; H = h; canvas.width = W; canvas.height = H;
  ctx.configure({ device, format: FMT, alphaMode: 'opaque' });
  for (const t of targets) t.destroy();
  const tMS = tex(AA > 1 ? W : 1, H, HDR, TU.RENDER_ATTACHMENT, { samples: AA }), tDp = tex(W, H, DEPTH, TU.RENDER_ATTACHMENT, { samples: AA });
  const tRes = tex(W, H, HDR, TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING);
  targets = [tMS, tDp, tRes];
  const bl = [];
  for (let i = 0; i < NB; i++) { const t = tex(max(1, W >> (i + 1)), max(1, H >> (i + 1)), HDR, TU.RENDER_ATTACHMENT | TU.TEXTURE_BINDING); bl.push(t); targets.push(t); }
  const vDp = tDp.createView(), vRes = tRes.createView(), vBl = bl.map((t) => t.createView());
  // without anti-aliasing (Low) the scene goes straight into the resolve target, and tMS is one unused column
  passScene = { colorAttachments: [{ view: AA > 1 ? tMS.createView() : vRes, resolveTarget: AA > 1 ? vRes : undefined, loadOp: 'clear', storeOp: AA > 1 ? 'discard' : 'store', clearValue: [0, 0, 0, 1] }],
    depthStencilAttachment: { view: vDp, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } };
  passPost = { colorAttachments: [{ view: null, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] };
  bgPost = device.createBindGroup({ layout: pPost.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ubo } }, { binding: 1, resource: sClamp }, { binding: 2, resource: vRes },
    { binding: 3, resource: vBl[0] }] });
  bloomPass = []; bloomBG = [];
  // down: res -> b0 -> ... -> b5 ; up: b5 -> b4 (additive) ... -> b0
  for (let i = 0; i < NB; i++) { bloomPass.push({ colorAttachments: [colorAtt(vBl[i], true)] }); bloomBG.push(blitBG(i ? vBl[i - 1] : vRes)); }
  for (let i = NB - 1; i > 0; i--) { bloomPass.push({ colorAttachments: [colorAtt(vBl[i - 1], false)] }); bloomBG.push(blitBG(vBl[i])); }
  UB[52] = W; UB[53] = H; UB[54] = 1 / W; UB[55] = 1 / H;
}
resize();
addEventListener('resize', resize);

// ---------------------------------------------------------------- timing (GPU timestamp queries)
let qs, qResolve, qRead = [], tsBegin, tsEnd;
if (hasTS) {
  qs = device.createQuerySet({ type: 'timestamp', count: 2 });
  qResolve = device.createBuffer({ size: 16, usage: BU.QUERY_RESOLVE | BU.COPY_SRC });
  for (let i = 0; i < 6; i++) {
    const b = device.createBuffer({ size: 16, usage: BU.MAP_READ | BU.COPY_DST });
    const o = { b, busy: false, done: null };
    o.done = () => {
      const a = new BigInt64Array(b.getMappedRange());
      const ms = Number(a[1] - a[0]) / 1e6; F[GPU] = ms; b.unmap(); o.busy = false;
      if (dynT > 0 && ms > 0 && ms < 1e3) { dynG += ms; dynGN++; }
    };
    qRead.push(o);
  }
  tsBegin = { querySet: qs, beginningOfPassWriteIndex: 0 }; tsEnd = { querySet: qs, endOfPassWriteIndex: 1 };
}

// ---------------------------------------------------------------- frame
let hud = false;
let kf = 0, kb = 0, kl = 0, kr = 0, ku = 0, kd = 0, ks = 0, mdx = 0, mdy = 0, lkx = 0, lky = 0, l2x = 0, l2y = 0, hN = 0, hMax = 0, hMin = 1e9, hPer = 1e9, hLate = 0, hTot = 0, tId = -1, tN = 0, tx0 = 0, ty0 = 0, tx = 0, ty = 0, tT0 = 0, tTap = false, tU = 0, tV = 0;
const TANH = 0.6, NEAR = 0.1, EXPO = 0.62;
const submitList = [null];
// is a ball (middle x y z, radius q) at least partly in view (the camera basis F[FX..UZ] set)
const seen = (x, y, z, q, ta) => {
  const dx = x - F[CX], dy = y - F[CY], dz = z - F[CZ], d = dx * F[FX] + dy * F[FY] + dz * F[FZ];
  return d > -q && abs(dx * F[RX] + dz * F[RZ]) <= d * ta + q * sqrt(1 + ta * ta) && abs(dx * F[UX] + dy * F[UY] + dz * F[UZ]) <= d * TANH + q * sqrt(1 + TANH * TANH);
};
function render() {
  // camera basis (right vector is horizontal)
  const cx = F[CX], cy = F[CY], cz = F[CZ], pitch = F[PIT], yaw = F[YAW];
  const cp = cos(pitch), fy = sin(pitch), rx = cos(yaw), rz = sin(yaw), fx = cp * rz, fz = -cp * rx;
  const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
  F[FX] = fx; F[FY] = fy; F[FZ] = fz; F[RX] = rx; F[RZ] = rz; F[UX] = ux; F[UY] = uy; F[UZ] = uz;
  const asp = W / H, sx = 1 / (TANH * asp), sy = 1 / TANH, m = UB;
  m[0] = rx * sx; m[4] = 0; m[8] = rz * sx; m[12] = -(rx * cx + rz * cz) * sx;
  m[1] = ux * sy; m[5] = uy * sy; m[9] = uz * sy; m[13] = -(ux * cx + uy * cy + uz * cz) * sy;
  m[2] = 0; m[6] = 0; m[10] = 0; m[14] = NEAR;
  m[3] = fx; m[7] = fy; m[11] = fz; m[15] = -(fx * cx + fy * cy + fz * cz);
  m[32] = cx; m[33] = cy; m[34] = cz;
  m[36] = rx; m[37] = 0; m[38] = rz; m[39] = TANH * asp;
  m[40] = ux; m[41] = uy; m[42] = uz; m[43] = TANH;
  m[44] = fx; m[45] = fy; m[46] = fz; m[47] = NEAR;
  m[56] = EXPO; m[60] = F[HT]; m[61] = F[DOOR];
  Q.writeBuffer(ubo, 0, UB);

  const e = device.createCommandEncoder();
  let slot = null;
  if (hasTS) { for (let i = 0; i < qRead.length; i++) if (!qRead[i].busy) { slot = qRead[i]; break; } }
  passScene.timestampWrites = slot ? tsBegin : undefined;
  passPost.timestampWrites = slot ? tsEnd : undefined;
  // scene
  let r = e.beginRenderPass(passScene);
  r.setBindGroup(0, bg0);
  // the solids on show in the hall
  r.setPipeline(pShow); r.setVertexBuffer(0, vbMesh); r.setVertexBuffer(1, ibShow); r.setIndexBuffer(ibMesh, 'uint32');
  for (let i = 0; i < 5; i++) { const g = showR[i], m = meshes[i]; if (g[1]) r.drawIndexed(m.ib.length, g[1], m.i0, m.v0, g[0]); }
  // the hall, the tank's frame, floor and steps, and the display cases
  r.setPipeline(pHall); r.draw(36);
  r.setPipeline(pTank); r.drawIndexed(TANK.ib.length, 1, TANK.i0, TANK.v0, 0);
  r.drawIndexed(CASEM.ib.length, 1, CASEM.i0, CASEM.v0, 0);
  // the walks on show, those out of view skipped (a ball of radius 4.5 round a case's middle, or round a piece in the
  // tank), and their plaques
  r.setPipeline(pWalk); r.setVertexBuffer(0, vbWalk); r.setVertexBuffer(1, ibWalkD); r.setIndexBuffer(ibWalkI, 'uint32');
  const ta = TANH * asp, nw = WK.R.length;
  for (let i = 0; i < nw; i++) { const c = CASES[i]; if (seen(c[0], FLR + CPH + CGH * 0.5, c[1], 4.5, ta)) r.drawIndexed(WK.R[i][1], 1, WK.R[i][0], 0, i); }
  for (let t = 0; t < TANKX.length; t++) { const b = TXB[t], R = WK.R[TANKX[t][0]]; if (seen(b[0], b[1], b[2], b[3], ta)) r.drawIndexed(R[1], 1, R[0], 0, nw + t); }
  r.setPipeline(pPlaque); r.setBindGroup(1, bgPlq); r.draw(6, nw + TANKX.length);
  // blended layers, the farthest first: from in the tank the cases' glass, the tank's glass, the door's leaves (just
  // inside it); from the hall the other way round
  const inT = cx * cx + cz * cz < RO * RO;
  if (inT) { r.setPipeline(pCaseG); r.draw(24, CASES.length); r.setPipeline(pGlass); r.draw(514); r.setPipeline(pDoor); r.draw(12); }
  else { r.setPipeline(pDoor); r.draw(12); r.setPipeline(pGlass); r.draw(514); r.setPipeline(pCaseG); r.draw(24, CASES.length); }
  r.end();
  // bloom
  for (let i = 0; i < bloomPass.length; i++) {
    r = e.beginRenderPass(bloomPass[i]); r.setPipeline(i === 0 ? pDown0 : i < NB ? pDown : pUp); r.setBindGroup(0, bloomBG[i]); r.draw(3); r.end();
  }
  // composite
  passPost.colorAttachments[0].view = ctx.getCurrentTexture().createView();
  r = e.beginRenderPass(passPost); r.setPipeline(pPost); r.setBindGroup(0, bgPost); r.draw(3); r.end();
  if (slot) { e.resolveQuerySet(qs, 0, 2, qResolve, 0); e.copyBufferToBuffer(qResolve, 0, slot.b, 0, 16); }
  submitList[0] = e.finish();
  Q.submit(submitList);
  if (slot) { slot.busy = true; slot.b.mapAsync(GPUMapMode.READ).then(slot.done); }
}

const CR = 0.5; // the camera's radius against the plinth and the glass
// the door's middle, and the way across it
const DCX = cos(DOORA) * RO, DCZ = sin(DOORA) * RO, DTX = -sin(DOORA), DTZ = cos(DOORA);

// ---------------------------------------------------------------- picking a piece out, and flying to it
// where a ray (from o along d) first goes into a box or an upright cylinder from outside it (Infinity: it doesn't)
let sl0 = 0, sl1 = 0;
const slab = (o, d, lo, hi) => {
  if (abs(d) < 1e-9) { if (o < lo || o > hi) sl1 = -1; return; }
  let a = (lo - o) / d, b = (hi - o) / d; if (a > b) { const c = a; a = b; b = c; }
  if (a > sl0) sl0 = a; if (b < sl1) sl1 = b;
};
const box = (ox, oy, oz, dx, dy, dz, x, z, h, y0, y1) => {
  sl0 = -1e9; sl1 = 1e9; slab(ox, dx, x - h, x + h); slab(oy, dy, y0, y1); slab(oz, dz, z - h, z + h);
  return sl0 > 0 && sl0 <= sl1 ? sl0 : Infinity;
};
const cyl = (ox, oy, oz, dx, dy, dz, x, z, r, y0, y1) => {
  sl0 = -1e9; sl1 = 1e9; slab(oy, dy, y0, y1);
  const px = ox - x, pz = oz - z, a = dx * dx + dz * dz, b = px * dx + pz * dz, c = px * px + pz * pz - r * r;
  if (a < 1e-12) { if (c > 0) return Infinity; } else {
    const D = b * b - a * c; if (D < 0) return Infinity;
    const s = sqrt(D), ta = (-b - s) / a, tb = (-b + s) / a; if (ta > sl0) sl0 = ta; if (tb < sl1) sl1 = tb;
  }
  return sl0 > 0 && sl0 <= sl1 ? sl0 : Infinity;
};
// where a ray first meets the steel band round the foot of the glass, from either side
const band = (ox, oy, oz, dx, dy, dz) => {
  const a = dx * dx + dz * dz, b = ox * dx + oz * dz, D = b * b - a * (ox * ox + oz * oz - RO * RO);
  if (a < 1e-12 || D < 0) return Infinity;
  const s = sqrt(D); let t = (-b - s) / a, y = oy + dy * t;
  if (t > 0 && y > OY && y < OY + 2.6) return t;
  t = (-b + s) / a; y = oy + dy * t;
  return t > 0 && y > OY && y < OY + 2.6 ? t : Infinity;
};
// the nearest thing on show along the ray that the plinth or the band at the glass's foot doesn't hide, or -1; far off
// they are a little easier to hit
function pick(ox, oy, oz, dx, dy, dz) {
  let best = -1, bt = min(cyl(ox, oy, oz, dx, dy, dz, 0, 0, PLR, FLR, OY), band(ox, oy, oz, dx, dy, dz));
  for (let i = 0; i < NEX; i++) {
    const o = i * 7, x = EXB[o + 1], z = EXB[o + 2], g = 0.006 * hypot(x - ox, z - oz);
    const t = (EXB[o] ? cyl : box)(ox, oy, oz, dx, dy, dz, x, z, EXB[o + 3] + g, EXB[o + 4] - g, EXB[o + 5] + g);
    if (t < bt) { bt = t; best = i; }
  }
  return best;
}
// what is at the point (u, v) of the view (0 to 1 across and down), with the camera basis of the last frame drawn
const pickAt = (u, v) => {
  const a = (2 * u - 1) * TANH * W / H, b = (1 - 2 * v) * TANH;
  const dx = F[FX] + F[RX] * a + F[UX] * b, dy = F[FY] + F[UY] * b, dz = F[FZ] + F[RZ] * a + F[UZ] * b, l = hypot(dx, dy, dz);
  return pick(F[CX], F[CY], F[CZ], dx / l, dy / l, dz / l);
};
// The flight: a path from where the camera is to the piece's viewpoint, sampled with the distance along it (FS: x y z and
// that distance, FSN points), flown in F[FDUR] s; the view turns from where it looked to the piece on the way. It goes up
// and over the glass where it would cross it, and over the tank where it would pass through it; otherwise in a low arc
const FT = 28, FDUR = 29, FL0 = new Float64Array(3), FL1 = new Float64Array(3);
let FS = null, FSN = 0, flyI = -1;
function flyTo(i) {
  const v = EXV[i], ox = F[CX], oy = F[CY], oz = F[CZ], dx = v[0] - ox, dz = v[2] - oz, a = dx * dx + dz * dz, H = RIM + 14;
  const P = [[ox, oy, oz]], at = (u) => [ox + dx * u, H, oz + dz * u];
  const cross = (R) => { // where the way (as the crow flies) crosses the circle R round the tank, as fractions of it
    const b = ox * dx + oz * dz, D = b * b - a * (ox * ox + oz * oz - R * R);
    return a < 1e-9 || D < 0 ? null : [(-b - sqrt(D)) / a, (-b + sqrt(D)) / a];
  };
  const sIn = ox * ox + oz * oz < RO * RO, eIn = v[0] * v[0] + v[2] * v[2] < RO * RO, c0 = cross(RO);
  if (sIn !== eIn) P.push(at(sIn ? c0[1] : c0[0]));
  else if (!sIn) {
    const c1 = cross(RO + 6), c = c1 && c1[0] > 0 && c1[1] < 1 ? c1 : c0 && c0[0] > 0 && c0[1] < 1 ? c0 : null;
    if (c) P.push(at(c[0]), at(c[1]));
  }
  if (P.length === 1) P.push([ox + dx / 2, min((oy + v[1]) / 2 + min(hypot(dx, v[1] - oy, dz) * 0.12, 20), CEIL - 8), oz + dz / 2]);
  P.push([v[0], v[1], v[2]]);
  // centripetal Catmull-Rom through P (no loops or overshoot where the points bunch up), 48 samples a stretch
  const n = P.length, Q = [P[0].map((c, j) => 2 * c - P[1][j]), ...P, P[n - 1].map((c, j) => 2 * c - P[n - 2][j])], M = 48;
  FSN = (n - 1) * M + 1; FS = new Float64Array(FSN * 4);
  const kn = (p, q) => max(sqrt(hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])), 1e-4);
  for (let s = 0; s < n - 1; s++) {
    const [p0, p1, p2, p3] = Q.slice(s, s + 4), t1 = kn(p0, p1), t2 = t1 + kn(p1, p2), t3 = t2 + kn(p2, p3);
    for (let k = s ? 1 : 0; k <= M; k++) {
      const t = t1 + (t2 - t1) * k / M, o = (s * M + k) * 4;
      for (let j = 0; j < 3; j++) {
        const A1 = ((t1 - t) * p0[j] + t * p1[j]) / t1, A2 = ((t2 - t) * p1[j] + (t - t1) * p2[j]) / (t2 - t1), A3 = ((t3 - t) * p2[j] + (t - t2) * p3[j]) / (t3 - t2);
        const B1 = ((t2 - t) * A1 + t * A2) / t2, B2 = ((t3 - t) * A2 + (t - t1) * A3) / (t3 - t1);
        FS[o + j] = ((t2 - t) * B1 + (t - t1) * B2) / (t2 - t1);
      }
      if (o) FS[o + 3] = FS[o - 1] + hypot(FS[o] - FS[o - 4], FS[o + 1] - FS[o - 3], FS[o + 2] - FS[o - 2]);
    }
  }
  // the view starts on what it looked at (as far off as the piece) and comes round to the piece
  const L = FS[FSN * 4 - 1], d = hypot(v[3] - ox, v[4] - oy, v[5] - oz), cp = cos(F[PIT]);
  FL0[0] = ox + cp * sin(F[YAW]) * d; FL0[1] = oy + sin(F[PIT]) * d; FL0[2] = oz - cp * cos(F[YAW]) * d;
  FL1[0] = v[3]; FL1[1] = v[4]; FL1[2] = v[5];
  F[FT] = 0; F[FDUR] = min(max(1.2 + L / 100, 1.5), 4.5); flyI = last = i; intro(-1);
  F[VX] = F[VY] = F[VZ] = 0; mdx = mdy = lkx = lky = l2x = l2y = 0;
}
// one step of the flight
function flyStep(dt) {
  let u = (F[FT] += dt) / F[FDUR]; if (u > 1) u = 1;
  const s = u * u * (3 - 2 * u) * FS[FSN * 4 - 1];
  let lo = 0, hi = FSN - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (FS[m * 4 + 3] <= s) lo = m; else hi = m; }
  const o = lo * 4, w = FS[o + 7] > FS[o + 3] ? (s - FS[o + 3]) / (FS[o + 7] - FS[o + 3]) : 0;
  let e = u / 0.8; e = e > 1 ? 1 : e * e * (3 - 2 * e);
  const x = FS[o] + (FS[o + 4] - FS[o]) * w, y = FS[o + 1] + (FS[o + 5] - FS[o + 1]) * w, z = FS[o + 2] + (FS[o + 6] - FS[o + 2]) * w;
  F[MX] = x - F[CX]; F[MY] = y - F[CY]; F[MZ] = z - F[CZ];
  lookAt(x, y, z, FL0[0] + (FL1[0] - FL0[0]) * e, FL0[1] + (FL1[1] - FL0[1]) * e, FL0[2] + (FL1[2] - FL0[2]) * e);
  if (u >= 1) flyEnd();
}
const flyEnd = () => { F[FDUR] = 0; flyI = -1; F[VX] = F[VY] = F[VZ] = 0; mdx = mdy = lkx = lky = l2x = l2y = 0; };
// whether the camera is in front of piece i: near the way from its viewpoint to it
const near = (i) => {
  const v = EXV[i], ax = v[3] - v[0], az = v[5] - v[2], x = F[CX] - v[0], z = F[CZ] - v[2];
  let u = (x * ax + z * az) / (ax * ax + az * az); u = u < 0 ? 0 : u > 1 ? 1 : u;
  return hypot(x - ax * u, z - az * u) < 5 && abs(F[CY] - v[1]) < (EXB[i * 7] ? 25 : 8);
};
// the piece last flown to, while the camera is still in front of it and turned to it, or -1: a click that misses is for it
let last = -1;
const facing = () => {
  if (last < 0 || !near(last)) return -1;
  const v = EXV[last], x = v[3] - F[CX], y = v[4] - F[CY], z = v[5] - F[CZ];
  return x * F[FX] + y * F[FY] + z * F[FZ] > 0.8 * hypot(x, y, z) ? last : -1;
};
const aimAt = (u, v) => { const i = pickAt(u, v); return i < 0 ? facing() : i; };
// the placard with what piece i is about (-1: put away); introI: the one it is up for, readI: the last one read, until the
// camera leaves it. While it is up the mouse is free, to click its button: that puts up the sheet with the full definition
// in its place (the page's script#defs, from source/definitions; tex.js sets the formulas)
const pn = $('n'), [pnT, pnF, pnD, pnB, pnC] = pn.children, sheet = $('r'), [shX, shT, shF, shD] = sheet.children, TAP = mob ? 'Tap' : 'Click';
let introI = -1, readI = -1, freed = false, DEFS;
pnC.textContent = TAP + ' to close';
function intro(i) {
  const was = introI; introI = i; sheet.className = canvas.className = ''; pn.className = i < 0 ? '' : 'on';
  if (i >= 0) {
    [pnT.textContent, pnF.textContent, pnD.textContent] = EXT[i]; readI = i;
    DEFS ||= texDefs($('defs').textContent); pnB.hidden = !DEFS.has(EXC[i].id);
    if (document.pointerLockElement) { freed = true; document.exitPointerLock(); }
  } else if (was >= 0) { if (sheet.contains(document.activeElement)) document.activeElement.blur(); if (!menu && !mob) capture(); }
}
function define() {
  const { title, def, steps, note } = DEFS.get(EXC[introI].id);
  shT.textContent = title; shF.textContent = EXT[introI][1];
  shD.innerHTML = `<h3>定義</h3>${def.map(texLine).join('')}<h3>推導</h3><ol>${steps.map(([f, why]) => `<li><div>${texMath(f, true)}</div>${why && `<p>${texText(why)}</p>`}</li>`).join('')}</ol>`
    + (note.length ? `<h3>這件展品</h3>${note.map((l) => `<p>${texText(l)}</p>`).join('')}` : '');
  pn.className = ''; sheet.className = 'on'; canvas.className = 'r'; sheet.scrollTop = 0; sheet.focus({ preventScroll: true });
}
// a click or tap on piece i (or on nothing, -1): fly to it, or from in front of it read about it; again to put that away.
// On the way to a piece, clicks on it change nothing
const act = (i) => { if (i < 0 || i === introI) intro(-1); else if (F[FDUR] ? i !== flyI : !near(i)) flyTo(i); else if (!F[FDUR]) intro(i); };
// the name of what is under the crosshair (or the cursor) and what a click does there, or where the flight is going; the
// crosshair lights up on a piece. Neither gets in the way of a piece once it has been read about
const lab = $('t'), [labT, labH] = lab.children, xh = $('x');
let labK = -4, mu = -1, mv = 0, hov = -1;
function label() {
  if (introI >= 0 && !near(introI)) intro(-1);
  if (readI >= 0 && !near(readI)) readI = -1;
  hov = menu || F[FDUR] ? -1 : document.pointerLockElement === canvas ? aimAt(0.5, 0.5) : mu >= 0 ? aimAt(mu, mv) : facing();
  const i = F[FDUR] ? flyI : hov, s = i < 0 ? 0 : F[FDUR] ? 1 : i === readI ? 0 : near(i) ? 3 : 2, k = i * 4 + s;
  if (k === labK) return;
  labK = k; if (s) labT.textContent = EXT[i][0];
  if (s > 1) labH.textContent = TAP + (s > 2 ? ' to read about it' : ' to fly there');
  lab.className = !s ? '' : s > 1 ? 'on h' : 'on'; xh.className = s > 1 ? 'on' : '';
  canvas.style.cursor = hov >= 0 ? 'pointer' : '';
}

function frame(now) {
  requestAnimationFrame(frame);
  const dtr = now - F[LAST]; F[LAST] = now;
  let dt = dtr / 1000; if (dt > 0.1) dt = 0.1;
  // Dynamic resolution for 60 fps: every second (0.4 s behind the menu) scale the load by k
  if (dtr < 1e3 && (dynT += dtr) > 0 && (dynN++, dynT > (menu ? 400 : 1000))) {
    const a = dynT / dynN, g = dynGN ? dynG / dynGN : 0; let k = 1;
    // with GPU timing: keep it between 9.8 and 13.6 ms
    if (g) { if (g > 13.6 || g < 9.8) k = 11.7 / g; }
    // without: slow for two periods in a row means fewer pixels, and twice as long before trying to go back up
    else if (a > 17.6) { dynOk = 0; if (++dynBad > 1) { k = 15 / a; dynBad = 0; dynWait = min(dynWait * 2, 60); } }
    // at the display's rate there is no telling if there is room, so try a little more now and then
    else { dynBad = 0; if (a < 12.5) k = 15 / a; else if (++dynOk > dynWait) { k = 1.17; dynOk = 0; } }
    k = k < 0.5 ? 0.5 : k > 1.7 ? 1.7 : k; const top = min(PIXMAX, DW * DH), mid = max(top / 2, PIXMIN), was = pix + det;
    // too slow: pixels down to `mid` first, then draw distance, then the remaining pixels; faster goes back the same way
    if (k < 1 ? pix > mid || det <= DETMIN : pix < mid || det >= 1) {
      const end = k < 1 ? (det > DETMIN ? mid : PIXMIN) : det < 1 ? mid : top;
      pix *= k; if (k < 1 ? pix < end : pix > end) pix = end;
    } else { det *= sqrt(k); det = det < DETMIN ? DETMIN : det > 1 ? 1 : det; }
    if (was !== pix + det) keep('museum', [LV, pix < top ? pix | 0 : '', det]); // nothing kept at full resolution
    dynN = dynT = dynG = dynGN = 0; resize();
  }
  F[HT] += dt;
  // the door opens as the camera comes within 30 m of it and closes behind it
  { const o = hypot(F[CX] - DCX, F[CY] - OY - DOORH / 2, F[CZ] - DCZ) < 30 ? 1 : 0; F[DOOR] += (o - F[DOOR]) * (1 - exp(-dt * 2.2)); }
  // flying to a piece: a key to walk, or holding a finger down, takes over again
  if (F[FDUR] && (kf || kb || kl || kr || ku || kd || (tId >= 0 && now - tT0 > 300))) flyEnd();
  if (F[FDUR]) { flyStep(dt); mdx = mdy = 0; } else {
    // touch: holding the finger away from where it went down keeps turning, like a joystick
    if (tId >= 0) {
      const tr = 4 / (innerWidth < innerHeight ? innerWidth : innerHeight); let jx = (tx - tx0) * tr, jy = (ty - ty0) * tr;
      jx = jx > 1 ? 1 : jx < -1 ? -1 : jx; jy = jy > 1 ? 1 : jy < -1 ? -1 : jy;
      lkx += jx * 1.5 * dt; lky += jy * dt;
    }
    // mouse look through two cascaded low-pass stages
    const kq = 1 - exp(-dt * 30); lkx += mdx * 0.0022; lky += mdy * 0.0022; mdx = 0; mdy = 0;
    const ax = lkx * kq, ay = lky * kq; lkx -= ax; lky -= ay; l2x += ax; l2y += ay;
    const dyw = l2x * kq, dpt = l2y * kq; l2x -= dyw; l2y -= dpt;
    const yaw = F[YAW] + dyw; let pitch = F[PIT] - dpt; pitch = pitch < -1.55 ? -1.55 : pitch > 1.55 ? 1.55 : pitch;
    const sp = ks || tN > 1 ? 26 : 7, k = 1 - exp(-dt * 4.5), mf = tId >= 0 ? 0.7 : kf - kb, mr = kr - kl, mu = ku - kd, cp = cos(pitch), sy = sin(yaw), cw = cos(yaw);
    const vx = F[VX] + ((sy * cp * mf + cw * mr) * sp - F[VX]) * k, vy = F[VY] + ((sin(pitch) * mf + mu) * sp - F[VY]) * k, vz = F[VZ] + ((-cw * cp * mf + sy * mr) * sp - F[VZ]) * k;
    let x = F[CX] + vx * dt, y = F[CY] + vy * dt, z = F[CZ] + vz * dt;
    // the hall's walls, floor and ceiling; the steps up to the door (walked up their slope); the tank's stone plinth:
    // stood on from above, slid along from the side; the tank's floor. The glass stops the camera from either side, but
    // in the doorway while the door is open, and over the rim
    x = clamp(x, 1.5 - HX, HX - 1.5); z = clamp(z, 1.5 - HZ, HZ - 1.5); y = clamp(y, FLR + 1.2, CEIL - 2);
    const sa = x * cos(DOORA) + z * sin(DOORA), su = x * DTX + z * DTZ;
    if (abs(su) < STEPW / 2 && sa > PLR - 1 && sa < PLR + STEPN + 1) y = max(y, max(OY - max(sa - PLR - CR, 0) / 2, FLR) + 1.2);
    let r2 = x * x + z * z; const pl = PLR + CR;
    if (r2 >= RO * RO && r2 < pl * pl && y < OY + 1.2) { if (F[CY] >= OY + 1.1) y = OY + 1.2; else { const s = pl / sqrt(r2); x *= s; z *= s; } }
    else if (r2 < RO * RO && y < OY + 1.2) y = OY + 1.2;
    r2 = x * x + z * z;
    const r0 = hypot(F[CX], F[CZ]), r1 = sqrt(r2);
    if (y < RIM + 0.4 + CR && (abs(r1 - RO) < CR || r0 < RO !== r1 < RO)) {
      const door = F[DOOR] > 0.7 && y < OY + DOORH - CR && abs(x * DTX + z * DTZ) < DOORW / 2 - CR && x * DCX + z * DCZ > 0;
      if (!door) { const s = (r0 < RO ? RO - CR : RO + CR) / r1; x *= s; z *= s; }
    }
    F[YAW] = yaw; F[PIT] = pitch; F[VX] = vx; F[VY] = vy; F[VZ] = vz; F[MX] = x - F[CX]; F[MY] = y - F[CY]; F[MZ] = z - F[CZ];
    F[CX] = x; F[CY] = y; F[CZ] = z;
  }
  render(); label();
  if (hud) {
    hN++; if (dtr > hMax) hMax = dtr; if (dtr < hMin) hMin = dtr; if (dtr > hPer * 1.5) { hLate++; hTot++; }
    F[HUDT] += dtr / 1000;
    if (F[HUDT] > 0.5) { info.textContent = `${(hN / F[HUDT]).toFixed(0)} fps  ·  worst frame ${hMax.toFixed(1)} ms  ·  late frames ${hLate} (total ${hTot})  ·  GPU ${F[GPU].toFixed(2)} ms  ·  ${W}x${H} (${W * 100 / DW | 0}%)  ·  seed ${SEED}`; F[HUDT] = 0; hPer = hMin; hN = 0; hMax = 0; hMin = 1e9; hLate = 0; }
  }
}

// ---------------------------------------------------------------- input
const key = (e, v) => {
  switch (e.code) {
    case 'KeyW': kf = v; break; case 'KeyS': kb = v; break; case 'KeyA': kl = v; break; case 'KeyD': kr = v; break;
    case 'KeyE': ku = v; break; case 'KeyQ': kd = v; break; case 'ShiftLeft': case 'ShiftRight': ks = v; break;
    default: if (v && !e.repeat) {
      if (e.code === 'KeyH') { hud = !hud; hTot = 0; hPer = 1e9; info.textContent = ''; }
      else if (e.code === 'KeyM') mute();
      else if (e.code === 'Escape') { if (introI >= 0) intro(-1); else ui(true); }
      else if (e.code >= 'Digit1' && e.code <= 'Digit7') { flyEnd(); lookAt(...(e.code === 'Digit7' ? HALLV : POSES[e.code.charCodeAt(5) - 49])); }
    }
  }
};
// behind the menu only the stats and mute keys work
addEventListener('keydown', (e) => { if (menu && e.code !== 'KeyH' && e.code !== 'KeyM') return; sound(); key(e, 1); });
addEventListener('keyup', (e) => key(e, 0));
const release = () => { kf = kb = kl = kr = ku = kd = ks = 0; tId = -1; tN = 0; };
const capture = () => { sound(); const p = canvas.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => canvas.requestPointerLock()).catch(() => 0); };
// a click on a piece (at the crosshair while the mouse is captured, else under the cursor); a double click counts once
canvas.addEventListener('click', (e) => {
  const free = document.pointerLockElement !== canvas;
  if (!menu && e.detail < 2) act(canvas.className ? -1 : free ? aimAt(e.clientX / innerWidth, e.clientY / innerHeight) : hov);
  if (free && introI < 0) capture();
});
pn.onclick = () => intro(-1); shX.onclick = () => intro(-1);
pnB.onclick = (e) => { e.stopPropagation(); if (introI >= 0) define(); };
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas) { mdx += e.movementX; mdy += e.movementY; } else if (!mob) { mu = e.clientX / innerWidth; mv = e.clientY / innerHeight; }
});
document.addEventListener('mouseleave', () => { mu = -1; });
addEventListener('blur', release);
// a quick tap (one finger, hardly moved) is a click
const touch = (e) => {
  e.preventDefault(); sound(); mu = -1; tN = e.touches.length; if (tN > 1) tTap = false;
  if (!tN && tTap && performance.now() - tT0 < 350) act(canvas.className ? -1 : aimAt(tU, tV));
  let f = null, first = false; for (let i = 0; i < tN; i++) if (e.touches[i].identifier === tId) f = e.touches[i];
  if (!f) { tId = -1; if (tN) { f = e.touches[0]; tId = f.identifier; first = true; } }
  if (f) {
    // the touch axes turn with the page when it lies on its side
    const x = rot.matches ? f.clientY : f.clientX, y = rot.matches ? -f.clientX : f.clientY, s = 1100 / min(innerWidth, innerHeight);
    if (first) {
      tx0 = x; ty0 = y; tT0 = performance.now(); tTap = tN === 1 && e.type === 'touchstart';
      tU = rot.matches ? f.clientY / innerHeight : f.clientX / innerWidth; tV = rot.matches ? 1 - f.clientX / innerWidth : f.clientY / innerHeight;
    } else { mdx += (x - tx) * s; mdy += (y - ty) * s; if (hypot(x - tx0, y - ty0) > 12) tTap = false; } // the view follows the finger at once
    tx = x; ty = y;
  }
};
for (const n of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) canvas.addEventListener(n, touch, { passive: false });

// ---------------------------------------------------------------- menu
// The scene keeps rendering (blurred by CSS) behind the menu. Esc, losing the mouse or the corner button open it.
let menu = true;
const bDive = $('d');
const ui = (m) => {
  if (dead) return;
  menu = m; body.className = m ? 'm' : document.pointerLockElement ? 'g p' : 'g';
  // focus the dive button so Enter works (delayed: it can't take focus while still hidden)
  if (m) { release(); intro(-1); setTimeout(() => menu && bDive.focus(), 100); } else document.activeElement.blur();
};
const go = () => {
  sound(); ui(false); bDive.textContent = 'Resume';
  // phones: go fullscreen and ask for landscape; where that is refused the CSS rotation still applies
  if (mob) document.documentElement.requestFullscreen?.()?.then(() => screen.orientation.lock('landscape')).catch(() => 0);
  if (!mob) capture();
};
bDive.onclick = go; $('o').onclick = () => ui(true);
// detail buttons: the current level is lit, the others reload the page with theirs
$('q').querySelectorAll('button').forEach((b, i) => { if (i === 2 - LV) b.className = 'on'; else b.onclick = () => { keep('museum', 2 - i); location.reload(); }; });
// (the mouse let go for the placard's sake leaves the scene as it is; caught late, with a placard up, it is let go again)
document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement; if (l && introI >= 0) { freed = true; document.exitPointerLock(); return; } if (!l && freed) body.className = menu ? 'm' : 'g'; else ui(!l); freed = false; });

// draw the first frame and wait for the GPU to finish it (pipelines get compiled on first use) before the reveal
lookAt(...HALLV);
await say('Letting the light in…', 1, 400);
render(); await Q.onSubmittedWorkDone();
setTimeout(keep, 15e3, 'museumLoad', ''); // the load counts as survived after 15 s of frames
ui(true);
requestAnimationFrame((t) => { F[LAST] = t; requestAnimationFrame(frame); });
