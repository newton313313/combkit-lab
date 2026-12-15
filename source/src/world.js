// ============================================================================
// procedural meshes for the museum (load-time only): the solids, the tank and the display cases
// ============================================================================

// ---------------------------------------------------------------- procedural meshes
// Platonic solid k (0 tetrahedron, 1 cube, 2 octahedron, 3 dodecahedron, 4 icosahedron) with circumradius 1. Each
// solid's faces point at the vertices of its dual, so a face is the set of vertices furthest along one of them. Faces are
// flat fans around their centre with their own vertices; aux is 1 on the rim and 1 - d / 0.5 at distance d from it, the
// same scale on all five, so the shader draws edge lines of one width everywhere.
function meshPlato(k) {
  const t = (1 + sqrt(5)) / 2, cube = [], m = new Mesh();
  for (let i = 0; i < 8; i++) cube.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
  // icosahedron and dodecahedron from the cyclic permutations of (0, ±p, ±q); their duals have p and q swapped
  const cyc = (p, q, s = []) => { for (const a of [-1, 1]) for (const b of [-1, 1]) s.push([0, a * p, b * q], [b * q, 0, a * p], [a * p, b * q, 0]); return s; };
  const oct = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], tet = cube.filter((v) => v[0] * v[1] * v[2] > 0);
  const nrm = (v) => { const l = hypot(...v); return v.map((c) => c / l); };
  const [V, N] = [[tet, tet.map((v) => v.map((c) => -c))], [cube, oct], [oct, cube], [cyc(1 / t, t, [...cube]), cyc(t, 1)], [cyc(1, t), cyc(t, 1 / t, [...cube])]][k].map((s) => s.map(nrm));
  for (const n of N) {
    const d = V.map((v) => v[0] * n[0] + v[1] * n[1] + v[2] * n[2]), top = max(...d), f = V.filter((v, i) => d[i] > top - 1e-4);
    const c = [0, 1, 2].map((j) => f.reduce((s, v) => s + v[j], 0) / f.length);
    const e1 = nrm(f[0].map((x, j) => x - c[j])), e2 = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]];
    const ang = (v) => atan2((v[0] - c[0]) * e2[0] + (v[1] - c[1]) * e2[1] + (v[2] - c[2]) * e2[2], (v[0] - c[0]) * e1[0] + (v[1] - c[1]) * e1[1] + (v[2] - c[2]) * e1[2]);
    f.sort((a, b) => ang(a) - ang(b)); // counter-clockwise seen from outside
    const ri = hypot(...[0, 1, 2].map((j) => (f[0][j] + f[1][j]) / 2 - c[j])), ci = m.v(c[0], c[1], c[2], 1 - ri / 0.5);
    const rim = f.map((v) => m.v(v[0], v[1], v[2], 1));
    for (let i = 0; i < rim.length; i++) m.tri(ci, rim[i], rim[(i + 1) % rim.length]);
  }
  return m;
}
// a box on the floor plan turned to face angle a: its middle (x, z), half-depth hr along (cos a, sin a), half-width hu
// across it, from y0 to y1; faces wound outwards, none under it when it stands on y = `under`
function obox(m, x, z, a, hr, hu, y0, y1, aux, under = FLR) {
  const d = [cos(a), sin(a)], t = [-sin(a), cos(a)];
  const P = (i, j, k) => [x + d[0] * i * hr + t[0] * j * hu, k ? y1 : y0, z + d[1] * i * hr + t[1] * j * hu];
  // each face: its outward axis (0 along d, 1 along t, 2 up) and sign
  for (const [A, s] of [[0, -1], [0, 1], [1, -1], [1, 1], [2, -1], [2, 1]]) {
    if (A === 2 && s < 0 && y0 <= under) continue;
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([e, f]) => (A === 0 ? P(s, e, f > 0) : A === 1 ? P(e, s, f > 0) : P(e, f, s > 0)));
    const u = q[1].map((v, j) => v - q[0][j]), w = q[2].map((v, j) => v - q[0][j]);
    const nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0];
    const o = A === 2 ? [0, s, 0] : A === 0 ? [d[0] * s, 0, d[1] * s] : [t[0] * s, 0, t[1] * s];
    if (nx * o[0] + ny * o[1] + nz * o[2] < 0) q.reverse();
    const i = q.map((p) => m.v(p[0], p[1], p[2], aux)); m.quad(i[0], i[1], i[2], i[3]);
  }
}
// The tank's frame: its floor (aux 0.4) and the plinth, a steel band round the foot of the glass, the rim and ribs up the
// outside. The rings are lathed from (r, y) profiles, each segment its own band so the edges stay sharp; the band at
// the foot leaves the doorway open. The doorway's steel frame, the steps down from it, and the stone steles that carry
// the plaques of the pieces in the tank. aux: 0 stone, 1 steel, -0.5 / -1 the steles' stone / steel (as the cases')
function meshTank() {
  const m = new Mesh(), N = 256, dg = Math.asin((DOORW / 2 + 0.3) / RO);
  // round the whole circle, or (gap) from the door's one side to its other the long way
  const lathe = (aux, gap, ...prof) => {
    const a0 = gap ? DOORA + dg : 0, a1 = gap ? DOORA - dg + TAU : TAU;
    for (let k = 0; k < prof.length - 1; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], b = m.p.length / 3;
      for (let s = 0; s <= N; s++) { const a = a0 + (a1 - a0) * s / N; m.v(cos(a) * r0, y0, sin(a) * r0, aux); m.v(cos(a) * r1, y1, sin(a) * r1, aux); }
      for (let s = 0; s < N; s++) m.quad(b + s * 2, b + s * 2 + 1, b + s * 2 + 3, b + s * 2 + 2);
    }
  };
  lathe(0.4, false, [0, OY], [RO - 0.2, OY]); // the tank's floor
  lathe(0, false, [RO - 0.2, OY], [PLR - 0.6, OY], [PLR, OY - 0.6], [PLR, FLR + 0.5], [PLR - 0.4, FLR + 0.5], [PLR - 0.4, FLR]); // plinth
  lathe(1, true, [RO, OY], [RO, OY + 2.6], [RO + 0.4, OY + 2.4], [RO + 0.4, OY]);
  lathe(1, false, [RT - 0.5, RIM - 1.6], [RT - 0.5, RIM + 0.4], [RO + 0.6, RIM + 0.4], [RO + 0.6, RIM - 1.6], [RT - 0.5, RIM - 1.6]);
  for (let k = 0; k < 36; k++) {
    const a = k / 36 * TAU, c = cos(a), s = sin(a), r = RO + 0.25;
    if (abs(((a - DOORA + 3 * PI) % TAU) - PI) < dg + 0.01) continue; // none across the doorway
    m.sweep([[c * r, OY + 2.4, s * r], [c * r, RIM - 1.6, s * r]], 0.45, 0.5, () => [c, 0, s]);
  }
  // the doorway: posts either side, the lintel over it, a sill, and the steps down the plinth (of the cases' pale stone)
  const dx = cos(DOORA), dz = sin(DOORA), tx = -dz, tz = dx, at = (r, u) => [dx * r + tx * u, dz * r + tz * u];
  for (const u of [-1, 1]) obox(m, ...at(RO + 0.1, u * (DOORW / 2 + 0.3)), DOORA, 0.55, 0.3, OY, OY + DOORH + 0.9, 1, OY);
  obox(m, ...at(RO + 0.1, 0), DOORA, 0.55, DOORW / 2 + 0.6, OY + DOORH, OY + DOORH + 0.9, 1);
  obox(m, ...at(RO + 0.1, 0), DOORA, 0.75, DOORW / 2, OY, OY + 0.06, 1, OY);
  // (step k: from inside the plinth out to PLR + k + 1, its top half a metre below the one above)
  for (let k = 0; k < STEPN; k++) obox(m, ...at(PLR + (k + 0.7) / 2, 0), DOORA, (k + 1.3) / 2, STEPW / 2, FLR, OY - (k + 1) / 2, -0.5);
  // the steles: pale stone with a steel band at the foot and a steel cap
  for (const t of TANKX) {
    const a = t[4], d = TXD(t), x = t[1] + cos(a) * d, z = t[2] + sin(a) * d;
    obox(m, x, z, a, 0.45, 2.1, OY, OY + 4.5, -0.5, OY);
    obox(m, x, z, a, 0.53, 2.18, OY, OY + 0.18, -1, OY);
    obox(m, x, z, a, 0.55, 2.2, OY + 4.5, OY + 4.75, -1);
  }
  return m;
}
// the display cases, in place: a pale stone pedestal with a steel band at its top and foot, steel posts at the glass's corners (the glass is
// drawn apart) and a steel lid. aux -0.5 their stone, -1 their steel (the lid's underside is the case's lamp)
function meshCases() {
  const m = new Mesh();
  const box = (x, z, h, y0, y1, aux) => {
    const lo = [x - h, y0, z - h], hi = [x + h, y1, z + h];
    for (let A = 0; A < 3; A++) for (const s of [0, 1]) {
      if (A === 1 && !s && y0 <= FLR) continue; // nothing under what stands on the floor
      const B = (A + 1) % 3, C = (A + 2) % 3, q = [];
      for (const [e, f] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = []; p[A] = s ? hi[A] : lo[A]; p[B] = e ? hi[B] : lo[B]; p[C] = f ? hi[C] : lo[C]; q.push(p); }
      // wound to face out: (b - a) x (c - a) along the face's outward axis
      const u = q[1].map((v, j) => v - q[0][j]), w = q[2].map((v, j) => v - q[0][j]);
      if ((u[B] * w[C] - u[C] * w[B]) * (s ? 1 : -1) < 0) q.reverse();
      const i = q.map((p) => m.v(p[0], p[1], p[2], aux)); m.quad(i[0], i[1], i[2], i[3]);
    }
  };
  for (const [x, z] of CASES) {
    const top = FLR + CPH, lid = top + CGH;
    box(x, z, CPW, FLR, top, -0.5);
    box(x, z, CPW + 0.12, top - 0.35, top - 0.05, -1);
    box(x, z, CPW + 0.12, FLR, FLR + 0.2, -1);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(x + sx * CGW, z + sz * CGW, 0.07, top, lid, -1);
    box(x, z, CGW + 0.12, lid, lid + 0.35, -1);
  }
  return m;
}
