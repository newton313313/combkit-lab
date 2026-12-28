// ============================================================================
// The walks on show: twenty functions from combkit (a Python library of combinatorics and random walks), drawn at random
// from the 36 there with "walk" in their names, each turned into a piece for one of the twenty cases round the tank.
// The functions are ported as they are, under their own names (the seeded ones draw from this file's random stream, not
// numpy's), then drawn: glowing tubes along the walks, with dark mirror stone and pale porcelain round them.
// The fifty in the outer ring, walk017's (x017a.js … x017e.js), are built here too (meshWalks), after these twenty.
// ============================================================================

// ---------------------------------------------------------------- combkit's walks, ported
// counting.binary_trees / binary_to_plane: the full binary trees with n inner nodes (by size of the left subtree), and
// the plane tree each one is (left child = first child, right child = next sibling)
const binaryTrees = (n) => { if (!n) return [null]; const o = []; for (let k = 0; k < n; k++) for (const l of binaryTrees(k)) for (const r of binaryTrees(n - 1 - k)) o.push([l, r]); return o; };
const binaryToPlane = (t) => { const forest = (nd) => { const o = []; while (nd) { o.push(forest(nd[0])); nd = nd[1]; } return o; }; return forest(t); };
// counting.plane_tree_walk: the vertices (numbered in preorder) passed going once round the tree's outline, 2n + 1 of them
const planeTreeWalk = (pt) => { const w = []; let c = 0; const rec = (nd) => { const me = c; w.push(me); for (const ch of nd) { c++; rec(ch); w.push(me); } }; rec(pt); return w; };
// rmt_moments.tree_walks: the C_k closed walks of length 2k round the plane trees with k edges
const treeWalks = (k) => binaryTrees(k).map((t) => planeTreeWalk(binaryToPlane(t)));
// rmt_moments.walk_to_dyck: U for a step to a new vertex, D for a step back
const walkToDyck = (w) => { const seen = new Set([w[0]]); let o = ''; for (const v of w.slice(1)) { o += seen.has(v) ? 'D' : 'U'; seen.add(v); } return o; };
// rmt_moments.walk_pairing: the two passes along each edge (step t goes from w[t] to w[t + 1]), paired
const walkPairing = (w) => {
  const first = new Map(), o = [];
  for (let t = 0; t < w.length - 1; t++) { const e = min(w[t], w[t + 1]) * 65536 + max(w[t], w[t + 1]); if (first.has(e)) { o.push([first.get(e), t]); first.delete(e); } else first.set(e, t); }
  return o.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};
// a plane tree with k edges, uniformly (cycle lemma on k ups and k + 1 downs), and the tree of a Dyck word
const randDyck = (k) => {
  const s = [...Array(k).fill(1), ...Array(k + 1).fill(-1)];
  for (let i = s.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [s[i], s[j]] = [s[j], s[i]]; }
  let h = 0, lo = 0, at = 0;
  for (let i = 0; i < s.length; i++) { h += s[i]; if (h < lo) { lo = h; at = i + 1; } }
  return [...s.slice(at), ...s.slice(0, at)].slice(0, 2 * k);
};
const dyckTree = (d) => { const root = [], st = [root]; for (const s of d) { if (s > 0) { const c = []; st[st.length - 1].push(c); st.push(c); } else st.pop(); } return root; };
// counting: the hook of cell (i, j) of the diagram lam (the cell, then those right of it, then those below it)
const hookCells = (lam, i, j) => { const o = [[i, j]]; for (let b = j + 1; b < lam[i]; b++) o.push([i, b]); for (let a = i + 1; a < lam.length && lam[a] > j; a++) o.push([a, j]); return o; };
const youngCells = (lam) => lam.flatMap((r, i) => Array.from({ length: r }, (_, j) => [i, j]));
// counting.hook_walks: every hook walk from start (each step to another cell of the hook, probability 1 / (h - 1),
// stopping at a corner, h = 1), with its weight
const hookWalks = (lam, start) => {
  const out = [];
  const rec = (path, w) => { const [i, j] = path[path.length - 1], H = hookCells(lam, i, j); if (H.length === 1) { out.push([path, w]); return; } for (const c of H.slice(1)) rec([...path, c], w / (H.length - 1)); };
  rec([start], 1);
  return out;
};
// counting.hook_walk_probs: the chance of stopping at each corner, from a start chosen uniformly
const hookWalkProbs = (lam) => {
  const n = lam.reduce((a, b) => a + b, 0), P = new Map();
  for (const s of youngCells(lam)) for (const [p, w] of hookWalks(lam, s)) { const k = p[p.length - 1].join(); P.set(k, (P.get(k) || 0) + w / n); }
  return P;
};
// counting.walk_rows_cols: the rows and the columns a walk passes through
const walkRowsCols = (path) => [0, 1].map((a) => [...new Set(path.map((c) => c[a]))].sort((x, y) => x - y));
// perm_forms.staircase / hook_walk: Greene–Nijenhuis–Wilf, a standard Young tableau of the shape drawn uniformly
const staircase = (n) => Array.from({ length: n - 1 }, (_, i) => n - 1 - i);
const hookWalk = (shape) => {
  const s = [...shape], T = shape.map((r) => new Array(r).fill(0));
  for (let m = s.reduce((a, b) => a + b, 0); m > 0; m--) {
    let r = rnd() * m | 0, i = 0;
    while (r >= s[i]) { r -= s[i]; i++; }
    let j = r;
    for (;;) {
      const arm = s[i] - 1 - j; let leg = 0;
      while (i + 1 + leg < s.length && s[i + 1 + leg] > j) leg++;
      if (arm + leg === 0) break;
      const k = rnd() * (arm + leg) | 0;
      if (k < arm) j += 1 + k; else i += 1 + (k - arm);
    }
    T[i][j] = m; s[i]--;
  }
  return T;
};
// perm_forms.walk('sjt', n): the permutations in Steinhaus–Johnson–Trotter order (adjacent transpositions), inverted
const permWalk = (n) => {
  const p = Array.from({ length: n }, (_, i) => i + 1), d = p.map(() => -1), out = [];
  for (;;) {
    const inv = []; p.forEach((v, i) => { inv[v - 1] = i + 1; }); out.push(inv);
    let k = -1;
    for (let i = 0; i < n; i++) { const j = i + d[i]; if (j >= 0 && j < n && p[j] < p[i] && (k < 0 || p[i] > p[k])) k = i; }
    if (k < 0) return out;
    const j = k + d[k], v = p[k];
    [p[k], p[j]] = [p[j], p[k]]; [d[k], d[j]] = [d[j], d[k]];
    for (let i = 0; i < n; i++) if (p[i] > v) d[i] = -d[i];
  }
};
// ell_forms.cyclic_walk: on y^2 = x^3 + ax + b over F_p, G, 2G, …, (N - 1)G for a generator G of the cyclic group
const ellPoints = (a, b, p) => { const o = []; for (let x = 0; x < p; x++) { const r = (x * x * x + a * x + b) % p; for (let y = 0; y < p; y++) if (y * y % p === r) o.push([x, y]); } return o; };
const modInv = (x, p) => { let r = 1, b = ((x % p) + p) % p; for (let e = p - 2; e; e >>= 1) { if (e & 1) r = r * b % p; b = b * b % p; } return r; };
const ellAdd = (P, Q, a, p) => {
  if (!P) return Q; if (!Q) return P;
  const [x1, y1] = P, [x2, y2] = Q;
  if (x1 === x2 && (y1 + y2) % p === 0) return null;
  const l = P[0] === Q[0] && P[1] === Q[1] ? (3 * x1 * x1 + a) % p * modInv(2 * y1, p) % p : (((y2 - y1) % p + p) % p) * modInv(x2 - x1, p) % p;
  const x3 = ((l * l - x1 - x2) % p + 2 * p) % p;
  return [x3, ((l * (x1 - x3) - y1) % p + p * p) % p];
};
const cyclicWalk = (a, b, p) => {
  const pts = ellPoints(a, b, p), N = pts.length + 1;
  const G = pts.find((P) => { let Q = P, o = 1; while (Q) { Q = ellAdd(Q, P, a, p); o++; } return o === N; });
  const out = []; let P = G;
  for (let i = 0; i < N - 1; i++) { out.push(P); P = ellAdd(P, G, a, p); }
  return out;
};
// infinite_series.unit_walk / walk_circle: the partial sums of e^{ikx}, k = 1..n, and the circle they all lie on
const unitWalk = (x, n) => { const o = []; let re = 0, im = 0; for (let k = 1; k <= n; k++) { re += cos(k * x); im += sin(k * x); o.push([re, im]); } return o; };
const walkCircle = (x) => { const er = cos(x), ei = sin(x), dr = 1 - er, di = -ei, q = dr * dr + di * di; return [[(er * dr + ei * di) / q, (ei * dr - er * di) / q], 1 / (2 * sin(x / 2))]; };
// art_kit.walk1d / lattice_walk: k walks of n steps of ±1, and a walk of n steps on the square lattice
const walk1d = (n, k) => Array.from({ length: k }, () => { const o = [0]; for (let t = 0; t < n; t++) o.push(o[t] + (rnd() < 0.5 ? -1 : 1)); return o; });
const STEPS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const latticeWalk = (n) => { const o = [[0, 0]]; for (let t = 0; t < n; t++) { const s = STEPS4[rnd() * 4 | 0], q = o[t]; o.push([q[0] + s[0], q[1] + s[1]]); } return o; };
// walk_rec._all_walks('sq', n): every walk of n steps on the square lattice (steps E N W S), as its positions
function* allWalksSq(n) {
  const S = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  for (let c = 0; c < 4 ** n; c++) { const pos = [[0, 0]]; for (let t = n - 1; t >= 0; t--) { const s = S[(c >> (2 * t)) & 3], q = pos[pos.length - 1]; pos.push([q[0] + s[0], q[1] + s[1]]); } yield pos; }
}
// walk1d.walk_count / walk_prob / all_walks / walk_saddle_z
const walkCount = (N, d) => { if (abs(d) > N || (N + d) % 2) return 0; let c = 1; const k = (N + d) / 2; for (let i = 1; i <= k; i++) c = c * (N - k + i) / i; return c; };
const walkProb = (N, d) => walkCount(N, d) / 2 ** N;
const allWalks = (N) => Array.from({ length: 2 ** N }, (_, c) => Array.from({ length: N }, (_, t) => ((c >> (N - 1 - t)) & 1 ? -1 : 1)));
const walkSaddleZ = (N, q) => [(N + 1) / ((N + 2) * (2 - q * q)), 1 / (2 - q * q)];
// braid_forms._walk: go along each component of the closed braid w on n strands; every crossing passed starts a new
// edge. Per component: [crossing k, position before, position after, edge] for each crossing interval passed
const braidWalk = (w, n) => {
  const c = w.length, started = new Set(), comps = []; let label = 0;
  for (let p0 = 1; p0 <= n; p0++) {
    if (started.has(p0)) continue;
    started.add(p0); label++;
    const steps = []; let p = p0, k = 0, passed = false;
    for (;;) {
      if (k === c) { k = 0; if (p === p0) break; started.add(p); }
      const a = abs(w[k]), q = p;
      if (p === a || p === a + 1) { label++; p = p === a ? a + 1 : a; passed = true; }
      steps.push([k, q, p, label]); k++;
    }
    if (!passed) throw new Error('a strand with no crossing');
    comps.push(steps);
  }
  return comps;
};
// at_cohomology.band_geometry / mobius_walk: a band of n unit squares; carry an orientation from triangle to triangle
// (across a shared edge the two must induce opposite directions on it) and back to the first one over the glued edge,
// where the twist reverses it. The signs, relative to the flat picture's counter-clockwise: 2n + 1 of them
const bandGeometry = (n, twist) => {
  const o = [];
  for (let i = 0; i < n; i++) {
    const p0 = [i, 0], p1 = [i + 1, 0], p2 = [i, 1], p3 = [i + 1, 1];
    o.push(twist && i === n - 1 ? [p0, p2, p1] : [p0, p2, p3], twist && i === n - 1 ? [p2, p3, p1] : [p0, p1, p3]);
  }
  return o;
};
const mobiusWalk = (n = 4, twist = true) => {
  const T = bandGeometry(n, twist), ccw = (t) => ((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) > 0 ? 1 : -1);
  const glue = ([x, y]) => (x === n ? [0, twist ? 1 - y : y] : [x, y]), same = (a, b) => a[0] === b[0] && a[1] === b[1];
  // the directed edges of triangle t as its orientation s goes round it
  const edges = (t, s) => { const v = s * ccw(t) > 0 ? t : [t[0], t[2], t[1]]; return [[v[0], v[1]], [v[1], v[2]], [v[2], v[0]]]; };
  const seq = [1];
  for (let k = 0; k < 2 * n; k++) {
    const a = T[k], b = T[(k + 1) % (2 * n)], s = seq[k], g = k === 2 * n - 1 ? glue : (v) => v;
    let next = 0;
    for (const [p, q] of edges(a, s)) for (const [r, u] of edges(b, 1)) {
      const P = g(p), Q = g(q);
      if (same(P, r) && same(Q, u)) next = -1; else if (same(P, u) && same(Q, r)) next = 1;
    }
    seq.push(next);
  }
  return seq;
};
// pers_forms.lcg / random_walk / sublevel: 14 sine waves with random phases (k^-0.6 amplitudes), n points over a period
// ("not a walk", says its docstring); and its sublevel persistence, by the elder rule
const lcg = (seed, k) => { let x = (Math.imul(seed, 2654435761 | 0) + 12345) & 0x7fffffff; const o = []; for (let i = 0; i < k; i++) { x = (Math.imul(1103515245, x) + 12345) & 0x7fffffff; o.push((x + 0.5) / 2 ** 31); } return o; };
const sineWalk = (n = 400, seed = 7) => {
  const u = lcg(seed, 28);
  return Array.from({ length: n }, (_, i) => { const x = TAU * i / (n - 1); let f = 0; for (let k = 1; k < 15; k++) f += k ** -0.6 * sin(k * x + TAU * u[k]) * (0.5 + u[14 + k - 1]); return f; });
};
const sublevel = (f) => {
  const n = f.length, order = f.map((_, i) => i).sort((a, b) => f[a] - f[b] || a - b), par = new Array(n).fill(-1), birth = [], bars = [];
  const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  for (const i of order) {
    par[i] = i; birth[i] = i;
    for (const j of [i - 1, i + 1]) {
      if (j < 0 || j >= n || par[j] < 0) continue;
      const a = find(i), b = find(j); if (a === b) continue;
      const [old, young] = f[birth[a]] <= f[birth[b]] ? [a, b] : [b, a];
      if (f[birth[young]] < f[i]) bars.push([f[birth[young]], f[i], birth[young], i]);
      par[young] = old;
    }
  }
  const root = find(order[0]); bars.push([f[birth[root]], Infinity, birth[root], null]);
  return bars;
};

// ---------------------------------------------------------------- the exhibits' mesh
// Mesh, plus per vertex u (0..1 along the walk: light pulses run along it) and a hue; aux (normal.w) > 0 glows that
// brightly, -1 is dark mirror stone, -0.5 pale porcelain, -0.25 dark stone with glowing contour lines of u
class XMesh extends Mesh {
  constructor() { super(); this.uu = []; this.hh = []; this.U = 0; this.H = 0; }
  v(x, y, z, aux = 1) { this.uu.push(clamp(this.U, 0, 1)); this.hh.push(this.H - floor(this.H)); return super.v(x, y, z, aux); }
  // a tube through pts, radius r (or r(k)); u from o.u0 to o.u1 by length (or o.us[k]); hue o.hf(u) if given
  line(pts, r, aux, o = {}) {
    const n = pts.length, S = o.sides || 5, L = [0], rings = [];
    if (n < 2) return;
    for (let k = 1; k < n; k++) L.push(L[k - 1] + hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1], pts[k][2] - pts[k - 1][2]));
    const u0 = o.u0 ?? 0, u1 = o.u1 ?? 1, tot = L[n - 1] || 1;
    // (where the walk turns straight back, its direction there is the last one; where the frame's up lies along it, a
    // new up is taken across it)
    let ux = 0.31, uy = 0.9, uz = 0.3, qx = 1, qy = 0, qz = 0;
    for (let k = 0; k < n; k++) {
      const p = pts[k], a = pts[max(k - 1, 0)], b = pts[min(k + 1, n - 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = hypot(tx, ty, tz);
      if (tl > 1e-12) { tx /= tl; ty /= tl; tz /= tl; qx = tx; qy = ty; qz = tz; } else { tx = qx; ty = qy; tz = qz; }
      let sx = uy * tz - uz * ty, sy = uz * tx - ux * tz, sz = ux * ty - uy * tx, sl = hypot(sx, sy, sz);
      if (sl < 1e-9) { const o = abs(tx) < 0.9; sx = o ? 0 : -tz; sy = o ? tz : 0; sz = o ? -ty : tx; sl = hypot(sx, sy, sz); }
      sx /= sl; sy /= sl; sz /= sl;
      ux = ty * sz - tz * sy; uy = tz * sx - tx * sz; uz = tx * sy - ty * sx;
      this.U = o.us ? o.us[k] : u0 + (u1 - u0) * L[k] / tot; if (o.hf) this.H = o.hf(this.U);
      const rk = typeof r === 'function' ? r(k) : r, ring = [];
      for (let s = 0; s < S; s++) { const an = s / S * TAU, c = cos(an) * rk, d = sin(an) * rk; ring.push(this.v(p[0] + sx * c + ux * d, p[1] + sy * c + uy * d, p[2] + sz * c + uz * d, aux)); }
      rings.push(ring);
    }
    for (let k = 0; k < n - 1; k++) for (let s = 0; s < S; s++) { const s2 = (s + 1) % S; this.quad(rings[k][s], rings[k][s2], rings[k + 1][s2], rings[k + 1][s]); }
    if (o.cap) for (const k of [0, n - 1]) { const c = this.v(pts[k][0], pts[k][1], pts[k][2], aux); for (let s = 0; s < S; s++) { const s2 = (s + 1) % S; if (k) this.tri(rings[k][s], rings[k][s2], c); else this.tri(rings[k][s2], rings[k][s], c); } }
  }
  bead(c, r, aux) {
    if (!XMesh.ico) XMesh.ico = icosphere(1);
    const b = this.p.length / 3, I = XMesh.ico;
    for (let k = 0; k < I.p.length; k += 3) this.v(c[0] + I.p[k] * r, c[1] + I.p[k + 1] * r, c[2] + I.p[k + 2] * r, aux);
    for (const j of I.i) this.i.push(b + j);
  }
  // an axis-aligned box from lo to hi, its faces with their own vertices (hard edges)
  box(lo, hi, aux) {
    for (let A = 0; A < 3; A++) for (const s of [0, 1]) {
      const B = (A + 1) % 3, C = (A + 2) % 3, q = [];
      for (const [e, f] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = []; p[A] = s ? hi[A] : lo[A]; p[B] = e ? hi[B] : lo[B]; p[C] = f ? hi[C] : lo[C]; q.push(p); }
      if (!s) q.reverse();
      const i = q.map((p) => this.v(p[0], p[1], p[2], aux)); this.quad(i[0], i[1], i[2], i[3]);
    }
  }
  tri3(a, b, c, aux) { this.tri(this.v(a[0], a[1], a[2], aux), this.v(b[0], b[1], b[2], aux), this.v(c[0], c[1], c[2], aux)); }
  quad4(a, b, c, d, aux) { const i = [a, b, c, d].map((p) => this.v(p[0], p[1], p[2], aux)); this.quad(i[0], i[1], i[2], i[3]); }
  // vertices of 20 bytes: position, normal + aux (snorm8), u + hue (unorm16)
  pack() {
    const b = this.build(), n = b.nv, vb = new ArrayBuffer(n * 20), f = new Float32Array(vb), s = new Int8Array(vb), q = new Uint16Array(vb);
    const F = new Float32Array(b.vb), S = new Int8Array(b.vb);
    for (let k = 0; k < n; k++) {
      f[k * 5] = F[k * 4]; f[k * 5 + 1] = F[k * 4 + 1]; f[k * 5 + 2] = F[k * 4 + 2];
      for (let j = 0; j < 4; j++) s[k * 20 + 12 + j] = S[k * 16 + 12 + j];
      q[k * 10 + 8] = round(this.uu[k] * 65535); q[k * 10 + 9] = round(this.hh[k] * 65535);
    }
    return { vb, ib: b.ib, nv: n };
  }
}

// ---------------------------------------------------------------- the twenty pieces
// Each is built round its case's centre, inside a cylinder of radius 2.4 from y = -3 to 3 (the glass is 2.8 from the
// middle, the pedestal's top 3.5 below it, the lamp 3.5 above). Returns the mesh and each piece's [first index, count]
// an arch from a to b, h high, in n steps; a horizontal circle of radius r at height y, closed (n + 1 points)
const xArc = (a, b, h, n = 20) => Array.from({ length: n + 1 }, (_, q) => { const t = q / n; return [mix(a[0], b[0], t), mix(a[1], b[1], t) + h * sin(PI * t), mix(a[2], b[2], t)]; });
const xRing = (r, y, n = 64) => Array.from({ length: n + 1 }, (_, q) => [cos(q / n * TAU) * r, y, sin(q / n * TAU) * r]);
function meshWalks() {
  const m = new XMesh(), R = [], arc = xArc, ring = xRing;
  const ex = (e, f) => { const h = e < 20 ? XHUE[e] : X017[e - 20].hue; rseed(400 + e); const i0 = m.i.length; m.H = h; m.U = 0; f(h); R.push([i0, m.i.length - i0]); };

  // 0 counting.walk_rows_cols: a hook walk across a Young diagram, and its shadows on two walls: the rows it passes on
  // one, the columns on the other
  ex(0, (h) => {
    const lam = [8, 7, 7, 5, 4, 2, 1], s = 0.36, y0 = -1.7;
    const X = (j) => 0.2 + (j - 3.5) * s, Z = (i) => 0.2 + (i - 3) * s, xw = X(0) - 0.5, zw = Z(0) - 0.5, yp = y0 + 0.12;
    let path = [];
    for (let t = 0; t < 80; t++) { const p = [[0, 0]]; for (;;) { const [i, j] = p[p.length - 1], H = hookCells(lam, i, j); if (H.length < 2) break; p.push(H[1 + (rnd() * (H.length - 1) | 0)]); } if (p.length > path.length) path = p; }
    const [A, B] = walkRowsCols(path);
    lam.forEach((len, i) => { for (let j = 0; j < len; j++) m.box([X(j) - 0.16, y0 - 0.06, Z(i) - 0.16], [X(j) + 0.16, y0, Z(i) + 0.16], -0.5); });
    m.box([xw - 0.05, y0 - 0.06, Z(0) - 0.4], [xw, y0 + 3.1, Z(6) + 0.25], -1);
    m.box([X(0) - 0.4, y0 - 0.06, zw - 0.05], [X(7) + 0.25, y0 + 3.1, zw], -1);
    for (let i = 0; i < 7; i++) { const on = A.includes(i); m.H = h + (on ? 0.08 : 0); m.line([[xw + 0.04, y0 + 0.2, Z(i)], [xw + 0.04, y0 + 2.9, Z(i)]], on ? 0.05 : 0.014, on ? 1.3 : 0.12, { sides: 6 }); }
    for (let j = 0; j < 8; j++) { const on = B.includes(j); m.H = h - (on ? 0.08 : 0); m.line([[X(j), y0 + 0.2, zw + 0.04], [X(j), y0 + 2.9, zw + 0.04]], on ? 0.05 : 0.014, on ? 1.3 : 0.12, { sides: 6 }); }
    m.H = h; const pts = [];
    path.forEach(([i, j], k) => { if (!k) { pts.push([X(j), yp, Z(i)]); return; } const [a, b] = path[k - 1]; pts.push(...arc([X(b), yp, Z(a)], [X(j), yp, Z(i)], 0.45 + 0.2 * (abs(i - a) + abs(j - b))).slice(1)); });
    m.line(pts, 0.045, 1.2, { sides: 6 });
    for (const [i, j] of path) { const p = [X(j), yp, Z(i)]; m.bead(p, 0.09, 1.6); m.line([p, [xw, yp, Z(i)]], 0.009, 0.35, { sides: 3 }); m.line([p, [X(j), yp, zw]], 0.009, 0.35, { sides: 3 }); }
  });

  // 1 rmt_moments.tree_walks(4): the 14 closed walks round the plane trees with 4 edges, each a blade whose edge is
  // its height over time
  ex(1, (h) => {
    const W = treeWalks(4);
    W.forEach((w, b) => {
      const a = b / W.length * TAU, d = [0];
      for (const c of walkToDyck(w)) d.push(d[d.length - 1] + (c === 'U' ? 1 : -1));
      const P = d.map((y, t) => { const r = 0.5 + t * 0.22; return [cos(a) * r, -2.0 + y * 0.95, sin(a) * r]; });
      m.H = h + b / W.length * 0.25;
      m.line(P, 0.035, 1.1);
      for (const p of P) m.bead(p, 0.06, 1.4);
      for (let t = 0; t < 8; t++) m.quad4([P[t][0], -2.35, P[t][2]], [P[t + 1][0], -2.35, P[t + 1][2]], P[t + 1], P[t], -1);
    });
    m.line([[0, -2.7, 0], [0, -1.7, 0]], 0.32, -0.5, { sides: 20, cap: true });
  });

  // 2 rmt_moments.walk_pairing: a tree walk of 24 steps round a circle; each edge's two passes joined by an arch. The
  // arches nest and never cross
  ex(2, (h) => {
    const k = 12, w = planeTreeWalk(dyckTree(randDyck(k))), pr = walkPairing(w), n = 2 * k, Rr = 2.05, y0 = -2.2;
    const at = (t, y, r = Rr) => [cos(t / n * TAU) * r, y, sin(t / n * TAU) * r];
    for (const [s, t] of pr) {
      const lv = pr.filter(([a, b]) => a < s && t < b).length, A = at(s + 0.5, y0), B = at(t + 0.5, y0);
      m.H = h + lv * 0.06; m.line(arc(A, B, 0.3 + 1.05 * hypot(B[0] - A[0], B[2] - A[2]), 28), 0.032, 1.1, { u0: s / n, u1: t / n });
      m.bead(A, 0.07, 1.5); m.bead(B, 0.07, 1.5);
    }
    const d = [0]; for (const c of walkToDyck(w)) d.push(d[d.length - 1] + (c === 'U' ? 1 : -1));
    m.H = h + 0.5; m.line(d.map((y, t) => at(t, y0 - 0.55 + y * 0.09, Rr + 0.12)), 0.018, 0.5, { sides: 4 });
    m.line(ring(Rr, y0 - 0.12), 0.07, -0.5, { sides: 8 });
  });

  // 3 counting.hook_walk_probs((6, 5, 3, 3, 1)): blocks as tall as their hooks; at each corner a column of light as
  // tall as the chance that a hook walk ends there, H(λ) / (n H(λ - c))
  ex(3, (h) => {
    const lam = [6, 5, 3, 3, 1], s = 0.62, yb = -2.9, P = hookWalkProbs(lam);
    const X = (j) => (j - 2.5) * s, Z = (i) => (i - 2) * s;
    for (const [i, j] of youngCells(lam)) {
      const x = X(j), z = Z(i), top = yb + 0.22 * hookCells(lam, i, j).length;
      m.box([x - 0.27, yb, z - 0.27], [x + 0.27, top, z + 0.27], -1);
      m.H = h + 0.5; m.line([[x - 0.27, top, z - 0.27], [x + 0.27, top, z - 0.27], [x + 0.27, top, z + 0.27], [x - 0.27, top, z + 0.27], [x - 0.27, top, z - 0.27]], 0.012, 0.45, { sides: 3 });
    }
    m.H = h;
    for (const [key, p] of P) {
      const [i, j] = key.split(',').map(Number), x = X(j), z = Z(i), b = yb + 0.24, top = b + p * 9;
      m.line([[x, b, z], [x, top, z]], 0.13, 1.1, { sides: 10, cap: true });
      m.bead([x, top + 0.1, z], 0.17, 1.8);
    }
  });

  // 4 counting.plane_tree_walk: a plane tree, and the walk once round its outline (2n + 1 vertices, each edge passed
  // once each way)
  ex(4, (h) => {
    let pt, dep;
    const depth = (nd) => 1 + Math.max(0, ...nd.map(depth));
    do { pt = dyckTree(randDyck(13)); dep = depth(pt) - 1; } while (dep < 4 || dep > 5);
    const w = planeTreeWalk(pt), pos = [];
    let leaf = 0, id = 0;
    const lay = (nd, d) => { const me = id++; if (!nd.length) pos[me] = [leaf++, d]; else { const c = nd.map((ch) => lay(ch, d + 1)); pos[me] = [(pos[c[0]][0] + pos[c[c.length - 1]][0]) / 2, d]; } return me; };
    lay(pt, 0);
    const sx = 4.2 / max(leaf - 1, 1), P = pos.map(([x, d]) => [(x - (leaf - 1) / 2) * sx, -2.6 + d * 1.05]);
    for (let t = 0; t + 1 < w.length; t++) if (w[t + 1] > w[t]) m.line([[...P[w[t]], 0], [...P[w[t + 1]], 0]], 0.045, -0.5, { sides: 6 });
    P.forEach(([x, y], v) => m.bead([x, y, 0], v ? 0.08 : 0.14, -0.5));
    // the outline at distance 0.17: round the outside of each turn, mitred on the inside
    const dl = 0.17, n = w.length - 1, dir = [];
    for (let t = 0; t < n; t++) { const a = P[w[t]], b = P[w[t + 1]], l = hypot(b[0] - a[0], b[1] - a[1]); dir.push([(b[0] - a[0]) / l, (b[1] - a[1]) / l]); }
    const pts = [];
    for (let t = 0; t < n; t++) {
      const v = P[w[t]], di = dir[(t + n - 1) % n], dO = dir[t], nl = (d) => [-d[1], d[0]], A = nl(di), B = nl(dO);
      const cr = di[0] * dO[1] - di[1] * dO[0], dt = di[0] * dO[0] + di[1] * dO[1];
      if (cr < -1e-6 || dt < -0.999) {
        const a0 = atan2(A[1], A[0]); let a1 = atan2(B[1], B[0]); while (a1 >= a0) a1 -= TAU;
        const q = max(2, Math.ceil((a0 - a1) / 0.25));
        for (let k = 0; k <= q; k++) { const an = mix(a0, a1, k / q); pts.push([v[0] + dl * cos(an), v[1] + dl * sin(an), 0]); }
      } else {
        const bx = A[0] + B[0], by = A[1] + B[1], bl = hypot(bx, by) || 1, sc = dl / max((bx * A[0] + by * A[1]) / bl, 0.3);
        pts.push([v[0] + bx / bl * sc, v[1] + by / bl * sc, 0]);
      }
    }
    pts.push(pts[0]);
    m.line(pts, 0.035, 1.3, { sides: 6 });
  });

  // 5 ell_forms.cyclic_walk(3, 2, 127): y² = x³ + 3x + 2 over F_127 has 139 points with the one at infinity, a prime, so
  // the group is cyclic: G, 2G, …, 138G visit every point, here on a torus (x round the ring, y round the tube)
  ex(5, (h) => {
    const p = 127, W = cyclicWalk(3, 2, p), R0 = 1.5, r0 = 0.72;
    const T = (x, y, e = 0) => { const a = x / p * TAU, b = y / p * TAU, rr = R0 + (r0 + e) * cos(b); return [rr * cos(a), rr * sin(a), (r0 + e) * sin(b)]; };
    m.H = h + 0.5;
    for (let k = 0; k < 24; k++) m.line(Array.from({ length: 33 }, (_, q) => T(k / 24 * p, q / 32 * p, -0.02)), 0.007, 0.13, { sides: 3 });
    for (let k = 0; k < 12; k++) m.line(Array.from({ length: 97 }, (_, q) => T(q / 96 * p, k / 12 * p, -0.02)), 0.007, 0.13, { sides: 3 });
    const wrap = (d) => (d > p / 2 ? d - p : d < -p / 2 ? d + p : d), pts = [];
    for (let t = 0; t + 1 < W.length; t++) {
      const [x1, y1] = W[t], dx = wrap(W[t + 1][0] - x1), dy = wrap(W[t + 1][1] - y1);
      for (let q = 0; q < 14; q++) pts.push(T(x1 + dx * q / 14, y1 + dy * q / 14, 0.03));
    }
    pts.push(T(...W[W.length - 1], 0.03));
    m.line(pts, 0.016, 1, { sides: 4, hf: (u) => h + 0.3 * u });
    W.forEach((P, t) => { m.U = t / (W.length - 1); m.H = h + 0.3 * m.U; m.bead(T(P[0], P[1], 0.03), 0.04, 1.8); });
  });

  // 6 art_kit.walk1d(150, k = 36): 36 walks of ±1 side by side, coloured by where they end
  ex(6, (h) => {
    const n = 150, W = walk1d(n, 36), M = max(...W.flat().map(abs));
    W.forEach((w, j) => {
      const z = -1.55 + 3.1 * j / 35, pts = w.map((v, t) => [-1.55 + 3.1 * t / n, -0.2 + v / M * 2.5, z]);
      m.H = h + 0.2 * w[n] / M; m.line(pts, 0.016, 0.9, { sides: 4 }); m.bead(pts[n], 0.05, 1.6);
    });
    m.line([[-1.6, -0.2, -1.6], [-1.6, -0.2, 1.6]], 0.04, -0.5, { sides: 8, cap: true });
  });

  // 7 art_kit.lattice_walk(1000): a walk on the square lattice with time going up, and its footprint underneath
  ex(7, (h) => {
    const n = 1000, w = latticeWalk(n), s = 2.1 / max(...w.map(([x, z]) => hypot(x, z)));
    const pts = w.map(([x, z], t) => [x * s, -2.75 + 5.6 * t / n, z * s]);
    m.line(pts, 0.042, 1.2, { sides: 5, hf: (u) => h + 0.25 * u });
    m.H = h; m.line(w.map(([x, z]) => [x * s, -2.95, z * s]), 0.014, 0.45, { sides: 3 });
    m.bead(pts[0], 0.08, 1.8); m.H = h + 0.25; m.U = 1; m.bead(pts[n], 0.08, 1.8);
  });

  // 8 walk_rec._all_walks('sq', 7): all 4^7 = 16384 walks of 7 steps on the square lattice, time going up; each piece
  // as bright as the log of the number of walks along it
  ex(8, (h) => {
    const n = 7, E = new Map();
    for (const pos of allWalksSq(n)) for (let t = 0; t < n; t++) { const k = [t, ...pos[t], ...pos[t + 1]].join(); E.set(k, (E.get(k) || 0) + 1); }
    const lm = Math.log(max(...E.values())), Y = (t) => -2.75 + t * 0.78;
    for (const [k, c] of E) {
      const [t, x1, y1, x2, y2] = k.split(',').map(Number), f = Math.log(c) / lm;
      m.H = h + 0.15 * (1 - f); m.line([[x1 * 0.3, Y(t), y1 * 0.3], [x2 * 0.3, Y(t + 1), y2 * 0.3]], 0.008 + 0.03 * f, 0.1 + 1.1 * f, { u0: t / n, u1: (t + 1) / n, sides: 4 });
    }
    m.H = h; m.bead([0, Y(0), 0], 0.1, 2);
  });

  // 9 infinite_series.unit_walk / walk_circle: the sums of e^{ikx} stay on a circle of radius 1 / (2 sin(x/2)); here
  // x = 0.5, 1 and 2.5, rising as they go, with their circles below and above
  ex(9, (h) => {
    for (const [x, n, dh] of [[0.5, 64, 0], [1, 80, 0.33], [2.5, 96, 0.66]]) {
      const S = unitWalk(x, n), [c, rad] = walkCircle(x), sc = 1.05;
      const pts = [[0, 0], ...S].map(([a, b], k) => [(a - c[0]) * sc, -2.75 + 5.5 * k / n, (b - c[1]) * sc]);
      m.H = h + dh; m.line(pts, 0.022, 1, { sides: 4 });
      pts.forEach((p, k) => { m.U = k / n; m.bead(p, 0.035, 1.4); });
      for (const y of [-2.95, 2.95]) m.line(ring(rad * sc, y), 0.012, 0.35, { sides: 3 });
    }
  });

  // 10 perm_forms.hook_walk(staircase(7)): a standard Young tableau of shape (6, 5, 4, 3, 2, 1) drawn uniformly by
  // Greene–Nijenhuis–Wilf hook walks, as towers as tall as their numbers; they light up in order
  ex(10, (h) => {
    const T = hookWalk(staircase(7)), N = 21, s = 0.56, yb = -2.95;
    T.forEach((row, i) => row.forEach((v, j) => {
      const x = (j - 2.5) * s, z = (i - 2.5) * s, top = yb + 0.25 + 4.9 * v / N;
      m.U = v / N; m.H = h + 0.35 * v / N;
      m.box([x - 0.23, yb, z - 0.23], [x + 0.23, top, z + 0.23], -1);
      m.box([x - 0.25, top, z - 0.25], [x + 0.25, top + 0.06, z + 0.25], 1.3);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.line([[x + a * 0.24, yb, z + b * 0.24], [x + a * 0.24, top, z + b * 0.24]], 0.01, 0.4, { u0: 0, u1: v / N, sides: 3 });
    }));
  });

  // 11 braid_forms._walk([1, -2, 1, -2, 1, -2], 3): the closed braid (the Borromean rings) round a circle; going along
  // each component, every crossing passed starts a new edge: 3 components, 12 edges
  ex(11, (h) => {
    const w = [1, -2, 1, -2, 1, -2], c = w.length, rho = (p) => 1.6 + (p - 2) * 0.5, S = 24;
    braidWalk(w, 3).forEach((steps, ci) => {
      // the curve, crossing interval by crossing interval; each edge runs from the middle of one crossing to the next
      const pts = [], cut = [];
      for (const [k, p, q] of steps) {
        const cross = p !== q, over = cross && (w[k] > 0) === (q > p);
        for (let s = 0; s < S; s++) {
          const f = s / S, ph = (k + f) / c * TAU, r = mix(rho(p), rho(q), sstep(0.15, 0.85, f));
          if (cross && s === S / 2) cut.push(pts.length);
          pts.push([r * cos(ph), r * sin(ph), cross ? (over ? 0.32 : -0.32) * sin(PI * f) : 0]);
        }
      }
      const L = pts.length;
      cut.forEach((a, e) => {
        const b = cut[(e + 1) % cut.length], seg = [];
        for (let i = a; ; i = (i + 1) % L) { seg.push(pts[i]); if (i === b && seg.length > 1) break; }
        m.H = h + ci / 3 + 0.05 * (e % 2); m.line(seg, 0.1, e % 2 ? 0.75 : 1.15, { sides: 8, u0: (ci + e / cut.length) / 3, u1: (ci + (e + 1) / cut.length) / 3 });
        m.bead(pts[a], 0.13, 1.8);
      });
    });
  });

  // 12 rmt_moments.walk_to_dyck: a tree walk of 32 steps as a crown, U (to a new vertex) in cyan, D (back) in magenta;
  // inside it, the tree, each vertex where the walk first reaches it, pulled in by its depth
  ex(12, () => {
    const k = 16, w = planeTreeWalk(dyckTree(randDyck(k))), word = walkToDyck(w), n = 2 * k, Rr = 2.15, d = [0];
    for (const ch of word) d.push(d[d.length - 1] + (ch === 'U' ? 1 : -1));
    const md = max(...d), an = (t) => t / n * TAU, P = d.map((y, t) => [cos(an(t)) * Rr, -1.0 + y / md * 3.4, sin(an(t)) * Rr]);
    for (let t = 0; t < n; t++) {
      m.H = word[t] === 'U' ? 0.5 : 0.12; m.line([P[t], P[t + 1]], 0.04, 1.2, { u0: t / n, u1: (t + 1) / n });
      m.U = t / n; m.bead(P[t], 0.065, 1.6); m.line([P[t], [P[t][0], -2.8, P[t][2]]], 0.006, 0.14, { sides: 3 });
    }
    const pos = [];
    w.forEach((v, t) => { if (!pos[v]) { const r = 0.12 + 1.6 * d[t] / md; pos[v] = [cos(an(t)) * r, -2.7 + 3.6 * d[t] / md, sin(an(t)) * r]; } });
    for (let t = 0; t < n; t++) if (word[t] === 'U') m.line([pos[w[t]], pos[w[t + 1]]], 0.035, -0.5, { sides: 6 });
    pos.forEach((p, v) => m.bead(p, v ? 0.07 : 0.12, -0.5));
  });

  // 13 walk1d.walk_saddle_z(6, 0.6): the landscape of |z^-7 / (1 - (2 - q²) z)| round its saddle z* = 7 / (8 (2 - q²)),
  // with the Cauchy contour |z| = z* through it; the book's 1 / (2 - q²) is the pole
  ex(13, (h) => {
    const N = 6, q = 0.6, [zs, zb] = walkSaddleZ(N, q), Wn = 0.24, Rr = 2.2;
    const lF = (x, y) => -(N + 1) * 0.5 * Math.log(x * x + y * y) - 0.5 * Math.log((1 - x / zb) ** 2 + (y / zb) ** 2), h0 = lF(zs, 0);
    const H = (X, Z) => clamp((lF(zs + X / Rr * Wn, Z / Rr * Wn) - h0) * 0.85 - 0.3, -2.8, 2.5);
    const NR = 44, NA = 128, at = (X, Z, e = 0) => [X, H(X, Z) + e, Z];
    const vid = (X, Z) => { const y = H(X, Z); m.U = (y + 2.8) / 5.3; return m.v(X, y, Z, -0.25); };
    const c = vid(0, 0), rings = [];
    for (let i = 1; i <= NR; i++) { const r = Rr * i / NR, rg = []; for (let j = 0; j < NA; j++) rg.push(vid(r * cos(j / NA * TAU), r * sin(j / NA * TAU))); rings.push(rg); }
    for (let j = 0; j < NA; j++) m.tri(c, rings[0][(j + 1) % NA], rings[0][j]);
    for (let i = 0; i + 1 < NR; i++) for (let j = 0; j < NA; j++) { const j2 = (j + 1) % NA; m.quad(rings[i][j], rings[i][j2], rings[i + 1][j2], rings[i + 1][j]); }
    const th = 2 * Math.asin(Wn / (2 * zs)) * 0.97;
    m.H = h + 0.08; m.line(Array.from({ length: 61 }, (_, k) => { const a = mix(-th, th, k / 60); return at((zs * cos(a) - zs) / Wn * Rr, zs * sin(a) / Wn * Rr, 0.05); }), 0.035, 1.4, { sides: 6 });
    m.H = h - 0.05; m.line(Array.from({ length: 81 }, (_, k) => at(mix(-Rr, Rr, k / 80), 0, 0.04)), 0.012, 0.35, { sides: 4 });
    m.H = h; m.bead(at(0, 0, 0.08), 0.11, 2.2);
    const xp = (zb - zs) / Wn * Rr; m.H = h + 0.45; m.line([[xp, 2.45, 0], [xp, 2.95, 0]], 0.03, 1.2, { sides: 6 }); m.line(ring(0.18, 2.55, 24).map(([x, y, z]) => [x + xp, y, z]), 0.015, 1, { sides: 4 });
  });

  // 14 at_cohomology.mobius_walk(6): carrying an orientation round a Möbius band of 12 triangles; it comes back reversed
  ex(14, (h) => {
    const n = 6, sg = mobiusWalk(n, true), T = bandGeometry(n, true), R0 = 1.6, Wb = 1.2;
    // square i is [i, i + 1] x [0, 1] in the flat picture; round the band it turns half over, so x = n meets x = 0 upside down
    const F = ([s, t]) => { const ph = s / n * TAU, wd = (t - 0.5) * Wb, rr = R0 + wd * cos(ph / 2); return [rr * cos(ph), rr * sin(ph), wd * sin(ph / 2)]; };
    T.forEach((t, k) => {
      const c = [0, 1].map((a) => (t[0][a] + t[1][a] + t[2][a]) / 3), sh = t.map((p) => [mix(c[0], p[0], 0.9), mix(c[1], p[1], 0.9)]);
      // the face, split into 16 so it follows the twist
      const L = 4, P = (i, j) => { const a = i / L, b = j / L; return F([sh[0][0] + (sh[1][0] - sh[0][0]) * a + (sh[2][0] - sh[0][0]) * b, sh[0][1] + (sh[1][1] - sh[0][1]) * a + (sh[2][1] - sh[0][1]) * b]); };
      for (let i = 0; i < L; i++) for (let j = 0; i + j < L; j++) { m.tri3(P(i, j), P(i + 1, j), P(i, j + 1), -1); if (i + j + 1 < L) m.tri3(P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), -1); }
      m.H = h + 0.5; m.U = k / (2 * n);
      for (let e = 0; e < 3; e++) { const a = sh[e], b = sh[(e + 1) % 3]; m.line(Array.from({ length: 9 }, (_, q) => F([mix(a[0], b[0], q / 8), mix(a[1], b[1], q / 8)])), 0.01, 0.4, { sides: 3, u0: k / (2 * n), u1: k / (2 * n) }); }
      // the orientation it carries: an arrow round its middle, counter-clockwise in the flat picture for +1
      const arrow = (s, r, hue, u) => {
        const a0 = 0.6, a1 = a0 + s * 1.45 * PI, pts = Array.from({ length: 25 }, (_, q) => { const an = mix(a0, a1, q / 24); return F([c[0] + r * cos(an), c[1] + r * sin(an)]); });
        m.H = hue; m.line(pts, 0.02, 1.4, { sides: 5, u0: u, u1: u });
        const ae = a1 + s * 0.45, tip = F([c[0] + r * cos(ae), c[1] + r * sin(ae)]); m.line([pts[24], tip], (q) => (q ? 0.004 : 0.055), 1.6, { sides: 6, u0: u, u1: u });
      };
      arrow(sg[k], 0.15, h, k / (2 * n));
      if (!k) arrow(sg[2 * n], 0.24, h + 0.38, 1);
    });
    m.H = h + 0.2; const C = T.map((t) => F([(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3]));
    m.line([...C, C[0]], 0.012, 0.3, { sides: 3 });
  });

  // 15 counting.hook_walks((5, 4, 3, 2), (0, 0)): all 46 hook walks from the corner cell, as arches from cell to cell,
  // each as thick as the share of walks taking it; columns at the corners where they stop
  ex(15, (h) => {
    const lam = [5, 4, 3, 2], W = hookWalks(lam, [0, 0]), s = 0.7, yb = -2.75, X = (j) => (j - 2) * s, Z = (i) => (i - 1.5) * s;
    const flow = new Map(), end = new Map();
    for (const [p, wt] of W) { for (let t = 1; t < p.length; t++) { const k = [...p[t - 1], ...p[t]].join(); flow.set(k, (flow.get(k) || 0) + wt); } const e = p[p.length - 1].join(); end.set(e, (end.get(e) || 0) + wt); }
    for (const [i, j] of youngCells(lam)) m.box([X(j) - 0.31, yb - 0.08, Z(i) - 0.31], [X(j) + 0.31, yb, Z(i) + 0.31], -0.5);
    const fm = max(...flow.values());
    for (const [k, f] of flow) {
      const [a, b, i, j] = k.split(',').map(Number), q = sqrt(f / fm);
      m.H = h + 0.12 * (1 - q); m.line(arc([X(b), yb + 0.05, Z(a)], [X(j), yb + 0.05, Z(i)], 0.7 + 0.85 * (abs(i - a) + abs(j - b)), 28), 0.01 + 0.04 * q, 0.25 + 1.1 * q, { sides: 5 });
    }
    m.H = h; m.bead([X(0), yb + 0.1, Z(0)], 0.16, 2);
    for (const [k, pr] of end) { const [i, j] = k.split(',').map(Number); m.H = h - 0.1; m.line([[X(j), yb, Z(i)], [X(j), yb + 0.15 + pr * 4, Z(i)]], 0.17, 1.2, { sides: 12, cap: true }); }
  });

  // 16 walk1d.walk_prob(N, d), N = 0..12: Pascal's triangle of the chances, beads as bright as their share of their row;
  // below, N = 12 as bars, and the bell curve they tend to
  ex(16, (h) => {
    const NN = 12, sx = 0.17, P = (N, d) => [d * sx, 2.6 - N * 0.36, 0];
    for (let N = 0; N <= NN; N++) {
      const top = walkProb(N, N % 2);
      for (let d = -N; d <= N; d += 2) {
        const rel = walkProb(N, d) / top; m.U = N / NN;
        m.bead(P(N, d), 0.035 + 0.05 * rel, 0.3 + 1.3 * rel);
        if (N < NN) for (const e of [-1, 1]) m.line([P(N, d), P(N + 1, d + e)], 0.007 + 0.012 * rel, 0.15 + 0.8 * rel, { u0: N / NN, u1: (N + 1) / NN, sides: 4 });
      }
    }
    const pm = walkProb(NN, 0);
    for (let d = -NN; d <= NN; d += 2) { const y = -2.95 + 1.15 * walkProb(NN, d) / pm; m.U = 0; m.box([d * sx - 0.06, -2.95, -0.15], [d * sx + 0.06, y, 0.15], -1); m.U = 1; m.box([d * sx - 0.07, y, -0.16], [d * sx + 0.07, y + 0.04, 0.16], 1.4); }
    m.H = h + 0.4; m.line(Array.from({ length: 81 }, (_, k) => { const x = mix(-2.2, 2.2, k / 80); return [x, -2.91 + 1.15 * exp(-((x / sx) ** 2) / (2 * NN)), 0.24]; }), 0.014, 0.7, { sides: 4 });
  });

  // 17 pers_forms.random_walk(400, seed): its 14 sine waves round a circle (it is periodic), and outside it the bars of its
  // sublevel persistence; the light follows a water line rising and falling through them
  ex(17, (h) => {
    const f = sineWalk(400, rnd() * 1e6 | 0), n = f.length, Rr = 1.8, sc = min(0.95, 2.8 / max(...f.map(abs))); // (some seeds' waves are too tall for the case)
    m.line(f.map((v, i) => { const a = i / (n - 1) * TAU; return [cos(a) * Rr, v * sc, sin(a) * Rr]; }), 0.03, 1.1, { sides: 5 });
    for (const [b, e, i] of sublevel(f)) {
      const a = i / (n - 1) * TAU, r2 = Rr + 0.36, top = e === Infinity ? 2.9 : e * sc, L = (top - b * sc) / 2;
      m.H = h + 0.25 * min(L, 1); m.line([[cos(a) * r2, b * sc, sin(a) * r2], [cos(a) * r2, top, sin(a) * r2]], 0.035, 1.3, { sides: 6, cap: true });
      m.line([[cos(a) * Rr, b * sc, sin(a) * Rr], [cos(a) * r2, b * sc, sin(a) * r2]], 0.008, 0.4, { sides: 3 });
    }
    m.H = h; m.line(ring(Rr, -2.95), 0.05, -0.5, { sides: 8 });
  });

  // 18 walk1d.all_walks(9): all 512 walks of ±1, in order round a circle, out from the middle with time, up with position:
  // a porcelain ruffle, every 8th walk glowing on it
  ex(18, (h) => {
    const N = 9, A = allWalks(N), K = A.length, rows = [];
    const pos = A.map((s) => { const o = [0]; for (const x of s) o.push(o[o.length - 1] + x); return o; });
    const at = (i, t, e = 0) => { const a = (i + 0.5) / K * TAU, r = 0.3 + 2.0 * t / N; return [cos(a) * r, pos[i][t] * 0.3 + e, sin(a) * r]; };
    for (let i = 0; i < K; i++) { const rw = []; for (let t = 0; t <= N; t++) { m.U = t / N; rw.push(m.v(...at(i, t), -0.5)); } rows.push(rw); }
    for (let i = 0; i < K; i++) for (let t = 0; t < N; t++) { const a = rows[i], b = rows[(i + 1) % K]; m.quad(a[t], b[t], b[t + 1], a[t + 1]); }
    for (let i = 4; i < K; i += 8) { m.H = h + 0.2 * pos[i][N] / N; m.line(Array.from({ length: N + 1 }, (_, t) => at(i, t, 0.035)), 0.016, 1.1, { sides: 4 }); }
    m.H = h; m.line(ring(0.3, 0, 24), 0.03, 1.2, { sides: 5 });
  });

  // 19 perm_forms.walk('sjt', 4): the 24 permutations in Steinhaus–Johnson–Trotter order, inverted, are the corners of
  // the permutohedron (a truncated octahedron), and each step is one of its edges: a Hamiltonian path
  ex(19, (h) => {
    const W = permWalk(4), s = 0.95, rt2 = sqrt(2), rt6 = sqrt(6), rt12 = sqrt(12);
    const V = (p) => { const c = p.map((v) => v - 2.5); return [(c[0] - c[1]) / rt2 * s, (c[0] + c[1] + c[2] - 3 * c[3]) / rt12 * s, (c[0] + c[1] - 2 * c[2]) / rt6 * s]; };
    const adj = (p, q) => { const d = p.map((v, i) => i).filter((i) => p[i] !== q[i]); return d.length === 2 && abs(p[d[0]] - p[d[1]]) === 1; };
    m.H = h + 0.5;
    for (let a = 0; a < 24; a++) for (let b = a + 1; b < 24; b++) if (adj(W[a], W[b])) m.line([V(W[a]), V(W[b])], 0.018, 0.4, { sides: 5 });
    m.line(W.map(V), 0.05, 1.3, { sides: 6, hf: (u) => h + 0.3 * u });
    W.forEach((p, k) => { m.U = k / 23; m.H = h + 0.3 * m.U; m.bead(V(p), k % 23 ? 0.07 : 0.13, 1.7); });
  });

  // 20 … 69 walk017's fifty (x017*.js), in the outer ring
  X017.forEach((x, j) => ex(20 + j, () => x.build(m, x.hue)));

  return { m: m.pack(), R };
}

// the pieces that are flat, by which way they face (the angle of their front, atan2(x, z)): these sway rather than turn
const XFRONT = { 0: PI / 4, 4: 0, 11: 0, 14: 0, 16: 0 };
// the plaques on the pedestals: [title, the function, what is shown]
const XTEXT = [
  ['列與行的影子', 'counting.walk_rows_cols(path)', '鉤上漫步經過的列集合 A 與行集合 B：把路徑投影到兩面牆上，亮起的就是它經過的列與行。'],
  ['卡塔蘭風車', 'rmt_moments.tree_walks(4)', '4 條邊的平面樹各走一圈：C₄ = 14 條樹形閉路徑，每片葉片的邊緣是一條路徑的高度。'],
  ['不交叉的穹頂', 'rmt_moments.walk_pairing(walk)', '樹形閉路徑裡同一條邊的去與回配成一對：24 步排成一圈，拱橋彼此巢狀、從不交叉。'],
  ['角落的機率', 'counting.hook_walk_probs((6, 5, 3, 3, 1))', '方塊的高度是鉤長；光柱是鉤上漫步停在各角落的精確機率 H(λ) / (n·H(λ−c))，加起來是 1。'],
  ['樹的輪廓', 'counting.plane_tree_walk(pt)', '沿平面樹的輪廓走一圈：經過 2n + 1 個頂點，每條邊來回各走一次。'],
  ['橢圓曲線上的循環', 'ell_forms.cyclic_walk(3, 2, 127)', 'y² = x³ + 3x + 2 在 F₁₂₇ 上連無窮遠點共 139 個點（質數）：G, 2G, …, 138G 走遍環面上的每一點。'],
  ['漫步的帷幕', 'art_kit.walk1d(150, seed, k=36)', '36 條 ±1 隨機漫步並排，顏色依終點的位置。'],
  ['時空之塔', 'art_kit.lattice_walk(1000, seed)', '方格上的隨機漫步，時間往上長；底下是它在地上留下的足跡。'],
  ['所有路徑的光錐', "walk_rec._all_walks('sq', 7)", '方格上全部 4⁷ = 16384 條 7 步漫步，時間往上；每一段的亮度是走過它的路徑數（取對數）。'],
  ['繞圈的單位步', 'infinite_series.unit_walk(x, n)', '部分和 Σ e^{ikx} 永遠留在半徑 1/(2 sin(x/2)) 的圓上（walk_circle）；x = 0.5、1、2.5，往上疊成螺旋。'],
  ['楊表的天際線', 'perm_forms.hook_walk(staircase(7), rng)', 'Greene–Nijenhuis–Wilf 的鉤上漫步均勻抽出一張標準楊表：塔高是格子裡的數字，依序亮起。'],
  ['博羅米恩環', 'braid_forms._walk([1,-2,1,-2,1,-2], 3)', '沿閉辮的每個分量走，每經過一個交叉就換一條新邊：三個分量、十二條邊。'],
  ['從樹到 Dyck 字', 'rmt_moments.walk_to_dyck(walk)', '走到新頂點記 U（青）、回到舊頂點記 D（洋紅）：王冠是 32 步的 Dyck 路徑，中間是那棵樹。'],
  ['鞍點', 'walk1d.walk_saddle_z(6, 0.6)', '|z⁻⁷ / (1 − (2−q²) z)| 的地形：精確鞍點 z* ≈ 0.534，光圈是過鞍點的 Cauchy 圍道；書上的近似 1/(2−q²) 正好是極點。'],
  ['Möbius 帶上的定向', 'at_cohomology.mobius_walk(6)', '帶著局部定向沿 12 個三角形走一圈：每一步都 +1，回到起點時卻翻成 −1（橘色箭頭）。'],
  ['鉤上漫步之泉', 'counting.hook_walks((5, 4, 3, 2), (0, 0))', '從角落 (0, 0) 出發的全部 46 條鉤上漫步，拱的粗細是流量；停在各角落的機率 5/16、3/16、3/16、5/16。'],
  ['帕斯卡之光', 'walk1d.walk_prob(N, d)', 'N 步後位於 d 的機率 C(N, (N+d)/2) / 2ᴺ，N = 0 … 12；底下是 N = 12 的分布與它趨近的鐘形曲線。'],
  ['持續的冠冕', 'pers_forms.random_walk(400, seed)', '14 個隨機相位正弦波之和（名叫漫步，其實不是）；外圈光柱是它的 sublevel 持續條碼，亮光隨水位上下掃過。'],
  ['2⁹ 條漫步的裙襬', 'walk1d.all_walks(9)', '全部 512 條 ±1 漫步依字典序繞一圈排開：從中心往外是時間，高度是位置。'],
  ['排列多面體上的漫步', "perm_forms.walk('sjt', 4)", 'Steinhaus–Johnson–Trotter 依序列出 24 個排列（取反排列）：每一步都沿著排列多面體的一條邊。'],
];
// and walk017's, after them
XTEXT.push(...X017.map((x) => [x.t, x.f, x.d]));
// the plaques drawn into one texture, PLQC across and PLQR down, white on black
function plaqueAtlas() {
  const W = 768, H = 288, cv = document.createElement('canvas'), x = cv.getContext('2d');
  cv.width = W * PLQC; cv.height = H * PLQR;
  const CJK = '"Microsoft JhengHei","PingFang TC","Noto Sans TC","Noto Sans CJK TC",sans-serif', MONO = 'Consolas,"Cascadia Mono",Menlo,monospace';
  x.fillStyle = '#000'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = x.strokeStyle = '#fff';
  XTEXT.forEach(([title, fn, desc], e) => {
    const ox = (e % PLQC) * W, oy = (e / PLQC | 0) * H;
    x.lineWidth = 3; x.strokeRect(ox + 16, oy + 16, W - 32, H - 32);
    x.font = `600 52px ${CJK}`; x.fillText(title, ox + 46, oy + 88);
    x.font = `26px ${MONO}`; x.globalAlpha = 0.75; x.fillText(fn, ox + 46, oy + 132, W - 92); x.globalAlpha = 1;
    x.font = `25px ${CJK}`;
    let line = '', y = oy + 180;
    // (punctuation that may not start a line hangs at the end of the one before)
    for (const ch of desc) { if (x.measureText(line + ch).width > W - 92 && !'，。、；：！？）」』…'.includes(ch)) { x.fillText(line, ox + 46, y); line = ''; y += 34; } line += ch; }
    x.fillText(line, ox + 46, y);
  });
  return cv;
}
