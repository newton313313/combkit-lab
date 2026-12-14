// walk017 exhibits, part b: walk_bc, walk_var, walk_shape (ten functions from combkit's copies of walk017's modules, ported and drawn)
X017.push(...(() => {
  // ---------------------------------------------------------------- walk_bc (chapter 4: boundary conditions, steady states)
  // walk_gf.count1, which walk_bc counts with: the walks of N steps of ±1 that end d away, C(N, (N + d)/2)
  const count1 = (N, d) => { if (abs(d) > N || (N + d) % 2) return 0; const k = (N + d) / 2; let c = 1; for (let i = 1; i <= k; i++) c = c * (N - k + i) / i; return c; };
  // walk_bc.box_images: Ex. 4.3, the walks from x0 to x in N steps that touch neither wall, 0 nor L, by the images 2kL + x0
  // (counted +) and 2kL − x0 (counted −)
  const boxImages = (N, L, x0, x) => { let tot = 0; const K = floor(N / (2 * L)) + 2; for (let k = -K; k <= K; k++) tot += count1(N, x - x0 - 2 * k * L) - count1(N, x + x0 - 2 * k * L); return tot; };
  // walk_bc.conc_wall: (4.57)(4.58), a point source at (l, 0, 0) and its image at (−l, 0, 0), the absorbing wall x = 0
  const concWall = (x, y, z, l) => (1 / sqrt((x - l) ** 2 + y * y + z * z) - 1 / sqrt((x + l) ** 2 + y * y + z * z)) / (4 * PI);
  // walk_bc.tent_lattice: the steady state with a walker put in at x0 each step, walls at 0 and L: w(x) = ½(w(x − 1) +
  // w(x + 1)) + δ(x, x0), w(0..L), by its _solve_tridiag (Thomas' algorithm; floats in place of Fractions)
  const tentLattice = (L, x0) => {
    const n = L - 1, b = new Array(n).fill(1), d = Array.from({ length: n }, (_, i) => +(i + 1 === x0)), w = new Array(n).fill(0);
    for (let i = 1; i < n; i++) { const m = -0.5 / b[i - 1]; b[i] += m * 0.5; d[i] -= m * d[i - 1]; }
    w[n - 1] = d[n - 1] / b[n - 1];
    for (let i = n - 2; i >= 0; i--) w[i] = (d[i] + 0.5 * w[i + 1]) / b[i];
    return [0, ...w, 0];
  };
  // walk_bc.ine_list: e^−y I_n(y), n = 0..nmax (its series below y = 1; Miller's backward recurrence above, normed by
  // e^y = I0 + 2 Σ I_k)
  const ineSmall = (n, y) => {
    let s = 0, t = (y / 2) ** n, k = 0; const q = y * y / 4;
    for (let i = 2; i <= n; i++) t /= i;
    if (t === 0) return 0;
    for (;;) { s += t; k++; t *= q / (k * (k + n)); if (t < 1e-18 * s) return (s + t) * exp(-y); }
  };
  const ineList = (nmax, y) => {
    if (y < 1) return Array.from({ length: nmax + 1 }, (_, n) => ineSmall(n, y));
    const M = nmax + floor(sqrt(80 * y)) + 20; let b = new Array(M + 2).fill(0); b[M] = 1e-30;
    for (let k = M; k > 0; k--) { b[k - 1] = b[k + 1] + 2 * k / y * b[k]; if (b[k - 1] > 1e250) b = b.map((v) => v * 1e-250); }
    let nm = b[0]; for (let k = 1; k <= M; k++) nm += 2 * b[k];
    return b.slice(0, nmax + 1).map((v) => v / nm);
  };
  // walk_bc._hankel / walk_rec._ser_mul: e^−y I_n(y) √(2πy) ≈ Σ c_k y^−k, and products of truncated series
  const hankel = (n, K) => { let c = 1; const o = [1]; for (let k = 1; k <= K; k++) { c *= -(4 * n * n - (2 * k - 1) ** 2) / (k * 8); o.push(c); } return o; };
  const serMul = (a, b, n) => { const o = new Array(n + 1).fill(0); for (let i = 0; i <= n; i++) if (a[i]) for (let j = 0; j <= n - i; j++) o[i + j] += a[i] * b[j]; return o; };
  // walk_bc._sc_table / sc_green: the simple cubic lattice's G(z_c; r) = 3 ∫ Π e^−y I_ni(y) dy (Simpson on y = e^v − 1 up
  // to 1000, then the Hankel tail): the steady state round a source putting a walker in at the origin each step
  const scTabs = new Map();
  const scTable = (nmax) => {
    if (!scTabs.has(nmax)) { const P = 6000, hv = Math.log1p(1000) / P, o = []; for (let i = 0; i <= P; i++) { const v = i * hv; o.push([(i % P ? (i % 2 ? 4 : 2) : 1) * hv / 3 * exp(v), ineList(nmax, Math.expm1(v))]); } scTabs.set(nmax, o); }
    return scTabs.get(nmax);
  };
  const scGreen = (n1, n2, n3) => {
    [n1, n2, n3] = [abs(n1), abs(n2), abs(n3)].sort((a, b) => a - b);
    let val = 0;
    for (const [wt, r] of scTable(max(12, n3))) val += wt * r[n1] * r[n2] * r[n3];
    val *= 3;
    serMul(serMul(hankel(n1, 8), hankel(n2, 8), 8), hankel(n3, 8), 8).forEach((b, k) => { val += 3 * TAU ** -1.5 * b * 1000 ** (-k - 0.5) / (k + 0.5); });
    return val;
  };

  // ---------------------------------------------------------------- walk_var (chapter 5: variations on the walk)
  // I_n by its series (enough for the arguments here, below 10), for tele_cont's scipy i0e / i1e
  const besI = (n, y) => { let t = (y / 2) ** n, s = 0; for (let k = 2; k <= n; k++) t /= k; for (let k = 1; t > 1e-17 * s || k < 3; k++) { s += t; t *= y * y / 4 / (k * (k + n)); } return s; };
  // walk_var.tele_cont: (5.61) corrected, the telegraph process's continuous part (γe^−γt / 2v)[I0(γs) + t I1(γs)/s],
  // s = √(t² − x²/v²), 0 for |x| ≥ vt (the two spikes e^−γt/2 at ±vt are not in it)
  const teleCont = (x, t, v = 1, gam = 1) => {
    if (abs(x) >= v * t) return 0;
    const s = sqrt(max(t * t - (x / v) ** 2, 0)), y = gam * s;
    return gam / (2 * v) * exp(-gam * t) * (besI(0, y) + t * (s > 1e-12 ? besI(1, y) / s : gam / 2));
  };
  // walk_var.rt_mc: M run-and-tumble particles (speed v, a new random direction at rate γ; in 1 dimension the direction
  // flips) for a time t; their distances from the start (signed in 1 d), those that never turned put just past vt.
  // rnd() in place of numpy's generator, Gaussians by Box–Muller; the paths of the first `keep` go into `paths`
  const gauss = () => sqrt(-2 * Math.log(1 - rnd())) * cos(TAU * rnd());
  const rtMc = (dim, t, M = 100000, v = 1, gam = 1, keep = 0, paths = []) => {
    const out = [], newDir = () => { const d = Array.from({ length: dim }, gauss), l = hypot(...d); return d.map((c) => c / l); };
    for (let i = 0; i < M; i++) {
      const pos = new Array(dim).fill(0), P = i < keep ? [[...pos]] : null;
      let d = dim === 1 ? [rnd() < 0.5 ? -1 : 1] : newDir(), tl = t, turned = false;
      for (;;) {
        const tau = -Math.log(1 - rnd()) / gam, step = min(tau, tl);
        for (let k = 0; k < dim; k++) pos[k] += d[k] * v * step;
        if (P) P.push([...pos]);
        if (tau >= tl) break;
        tl -= step; turned = true; d = dim === 1 ? [-d[0]] : newDir();
      }
      const r = dim === 1 ? pos[0] : hypot(...pos);
      out.push(turned ? r : Math.sign(r) * v * t * (1 + 1e-12));
      if (P) paths.push(P);
    }
    return out;
  };
  // walk_var.persistent_dp: (5.11)(5.12), the walk that repeats its last step with chance Q (the first step either way):
  // x -> [L, R], the chance of being at x with the last step to the left, to the right
  const persistentDp = (N, Q) => {
    let cur = new Map([[0, [0.5, 0.5]]]);
    for (let n = 0; n < N; n++) {
      const nx = new Map();
      for (const [x, [Lw, Rw]] of cur) {
        const a = nx.get(x - 1) || [0, 0]; nx.set(x - 1, [a[0] + Q * Lw + (1 - Q) * Rw, a[1]]);
        const b = nx.get(x + 1) || [0, 0]; nx.set(x + 1, [b[0], b[1] + (1 - Q) * Lw + Q * Rw]);
      }
      cur = nx;
    }
    return cur;
  };
  // walk_var.eigs: (5.17)(5.18), the persistent walk's transfer matrix's eigenvalues Q cos q ± √((1 − Q)² − Q² sin² q),
  // as [re, im]
  const eigs = (q, Q) => { const c = Q * cos(q), D = (1 - Q) ** 2 - (Q * sin(q)) ** 2, d = sqrt(abs(D)); return D >= 0 ? [[c + d, 0], [c - d, 0]] : [[c, d], [c, -d]]; };

  // ---------------------------------------------------------------- walk_shape (chapter 6: the shape of a walk)
  // walk_shape.lattice_steps: M walks of N steps on the d-dimensional cubic lattice (rnd() in place of numpy's generator)
  const latticeSteps = (M, N, d) => Array.from({ length: M }, () => Array.from({ length: N }, () => { const s = rnd() * 2 * d | 0, e = new Array(d).fill(0); e[s % d] = s < d ? 1 : -1; return e; }));
  // walk_shape.sites: the N + 1 points of a walk from its steps
  const sites = (steps) => { const o = [steps[0].map(() => 0)]; for (const s of steps) o.push(o[o.length - 1].map((c, i) => c + s[i])); return o; };
  // walk_shape.tensor: (6.1)(6.2), the radius of gyration tensor T = Σ (r − r̄)(r − r̄)ᵀ / (N + 1)
  const tensor = (pts) => {
    const n = pts.length, d = pts[0].length, c = new Array(d).fill(0), T = c.map(() => new Array(d).fill(0));
    for (const p of pts) for (let i = 0; i < d; i++) c[i] += p[i];
    for (let i = 0; i < d; i++) c[i] /= n;
    for (const p of pts) for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) T[i][j] += (p[i] - c[i]) * (p[j] - c[j]);
    return T.map((r) => r.map((v) => v / n));
  };
  // walk_shape.principal: T's eigenvalues, largest first, and eigenvectors (columns), each turned so its first component
  // that is not 0 is positive (numpy's eigh; here Jacobi rotations)
  const principal = (T) => {
    const n = T.length, a = T.map((r) => [...r]), V = a.map((_, i) => a.map((_, j) => +(i === j)));
    for (let sw = 0; sw < 60; sw++) {
      let off = 0; for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p][q] ** 2;
      if (off < 1e-32) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        if (!a[p][q]) continue;
        const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = (th < 0 ? -1 : 1) / (abs(th) + sqrt(th * th + 1)), c = 1 / sqrt(t * t + 1), s = t * c;
        for (const M of [a, V]) for (let k = 0; k < n; k++) { const x = M[k][p], y = M[k][q]; M[k][p] = c * x - s * y; M[k][q] = s * x + c * y; }
        for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
      }
    }
    const o = a.map((_, i) => i).sort((i, j) => a[j][j] - a[i][i]), vecs = V.map((r) => o.map((i) => r[i]));
    for (let c = 0; c < n; c++) { const k = max(0, vecs.findIndex((r) => abs(r[c]) > 1e-12)); if (vecs[k][c] < 0) for (const r of vecs) r[c] = -r[c]; }
    return [o.map((i) => a[i][i]), vecs];
  };
  // walk_shape.batch_eigs for one 3 × 3 T: its eigenvalues, largest first (numpy's eigvalsh; here the trigonometric formula)
  const eigs3 = (T) => {
    const [[a, d, f], [, b, e], [, , c]] = T, p1 = d * d + e * e + f * f, q = (a + b + c) / 3;
    if (p1 < 1e-30) return [a, b, c].sort((x, y) => y - x);
    const p = sqrt(((a - q) ** 2 + (b - q) ** 2 + (c - q) ** 2 + 2 * p1) / 6), A = (a - q) / p, B = (b - q) / p, C = (c - q) / p, D = d / p, E = e / p, F = f / p;
    const r = (A * (B * C - E * E) - D * (D * C - E * F) + F * (D * E - B * F)) / 2, ph = Math.acos(clamp(r, -1, 1)) / 3;
    const l1 = q + 2 * p * cos(ph), l3 = q + 2 * p * cos(ph + TAU / 3);
    return [l1, 3 * q - l1 - l3, l3];
  };
  // walk_shape.sim3d (with lattice_steps, batch_tensor and batch_eigs): M walks of N steps on the cubic lattice, the
  // eigenvalues of each one's T, largest first (rnd() in place of numpy's generator)
  const sim3d = (M = 20000, N = 100) => {
    const out = [], X = new Float64Array(3 * (N + 1));
    for (let m = 0; m < M; m++) {
      const c = [0, 0, 0], p = [0, 0, 0];
      for (let k = 0; k <= N; k++) {
        if (k) { const s = rnd() * 6 | 0; p[s % 3] += s < 3 ? 1 : -1; }
        for (let i = 0; i < 3; i++) { X[3 * k + i] = p[i]; c[i] += p[i] / (N + 1); }
      }
      const T = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (let k = 0; k <= N; k++) for (let i = 0; i < 3; i++) for (let j = i; j < 3; j++) T[i][j] += (X[3 * k + i] - c[i]) * (X[3 * k + j] - c[j]) / (N + 1);
      for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) T[i][j] = T[j][i];
      out.push(eigs3(T));
    }
    return out;
  };

  // ---------------------------------------------------------------- drawing helpers
  // a small octahedron; a cube centred at c whose half-edges are the vectors A, B, C; a disc (a short capped tube)
  const octa = (m, c, r, aux) => { const P = [[r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]].map((d) => [c[0] + d[0], c[1] + d[1], c[2] + d[2]]); for (const a of [0, 1]) for (const b of [2, 3]) for (const e of [4, 5]) m.tri3(P[a], P[b], P[e], aux); };
  const cubeAt = (m, c, A, B, C, aux) => {
    const P = (i, j, k) => [0, 1, 2].map((q) => c[q] + i * A[q] + j * B[q] + k * C[q]);
    for (const s of [-1, 1]) { m.quad4(P(s, -1, -1), P(s, 1, -1), P(s, 1, 1), P(s, -1, 1), aux); m.quad4(P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1), aux); m.quad4(P(-1, -1, s), P(1, -1, s), P(1, 1, s), P(-1, 1, s), aux); }
  };
  const disc = (m, y0, y1, r, aux, n = 48) => m.line([[0, y0, 0], [0, y1, 0]], r, aux, { sides: n, cap: true });

  return [
    // 0 walk_bc.box_images(60, 16, 5, x): in front the walls' distribution; behind it, the images whose sum it is
    { t: '鏡子迴廊', f: 'walk_bc.box_images(60, 16, 5, x)', d: '最前排：從 5 出發、60 步都沒碰到 0 與 16 兩面牆的走法數。後排是鏡像點 32k ± 5 各自的二項分布，正的朝上、負的朝下，相加在牆上恰為零。', hue: 0.5, front: 0, build: (m, h) => {
      const N = 60, L = 16, x0 = 5, sx = 0.088, y0 = 0.12, Hc = 21 / 2 ** N, X = (x) => (x - L / 2) * sx, xs = [];
      for (let x = -15; x <= 31; x += 2) xs.push(x);
      const imgs = [[x0, 1], [-x0, -1], [2 * L - x0, -1], [x0 - 2 * L, 1], [2 * L + x0, 1], [-2 * L - x0, -1]];
      imgs.forEach(([c, sg], i) => {
        const z = 0.5 - i * 0.3, pts = xs.map((x) => [X(x), y0 + sg * Hc * count1(N, x - c), z]);
        m.H = sg > 0 ? h : h + 0.45;
        m.line(pts, 0.02, 0.9, { sides: 4 });
        pts.forEach((p) => { if (abs(p[1] - y0) > 0.04) m.line([[p[0], y0, z], p], 0.006, 0.3, { sides: 3 }); });
        m.line([[X(-16), y0, z], [X(32), y0, z]], 0.007, 0.25, { sides: 3 });
        if (c >= -16 && c <= 32) m.bead([X(c), y0, z], 0.06, 1.5);
      });
      // the sum, everywhere (faint) and between the walls (bright, over porcelain)
      const zf = 0.92, S = (x) => y0 + Hc * boxImages(N, L, x0, x);
      m.H = h + 0.2; m.line(xs.map((x) => [X(x), S(x), zf]), 0.012, 0.4, { sides: 4 });
      const inb = [0, ...xs.filter((x) => x > 0 && x < L), L], top = inb.map((x) => [X(x), S(x), zf]);
      m.line(top, 0.035, 1.4, { sides: 6 });
      top.forEach((p, k) => { if (k && k < top.length - 1) m.bead(p, 0.05, 1.6); });
      for (let k = 0; k + 1 < top.length; k++) m.quad4([top[k][0], y0, zf - 0.01], [top[k + 1][0], y0, zf - 0.01], [top[k + 1][0], top[k + 1][1], zf - 0.01], [top[k][0], top[k][1], zf - 0.01], -0.5);
      // the walls: stone frames standing across all the rows
      for (const xw of [0, L]) m.line([[X(xw), -2.86, -1.05], [X(xw), 2.55, -1.05], [X(xw), 2.55, 1.05], [X(xw), -2.86, 1.05]], 0.03, -1, { sides: 6 });
      m.box([-2.1, -3, -1.05], [2.1, -2.86, 1.05], -1);
    } },

    // 1 walk_bc.conc_wall(x, y, z, 0.75): the lines of flow from a source above an absorbing wall, all ending on it
    { t: '落在牆上的流線', f: 'walk_bc.conc_wall(x, y, z, 0.75)', d: '牆上方 0.75 處每步放進一個走路人，牆下是負的鏡像源。流線 −∇c 每條帶走同樣多的人，全部落在牆上；牆下是鏡子裡的另一半。', hue: 0.85, build: (m, h) => {
      const l = 0.75, yw = 0.15, e = 1e-4, nA = 7, nP = 5;
      const g = (p) => [0, 1, 2].map((i) => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return -(concWall(...a, l) - concWall(...b, l)) / (2 * e); });
      const dirn = (p) => { const v = g(p), n = hypot(...v); return v.map((c) => c / n); };
      const W = (p, s = 1) => [p[1], yw + s * p[0], p[2]], inside = (p) => hypot(p[1], p[2]) < 2.3 && p[0] < 2.85 - yw;
      for (let i = 0; i < nA; i++) for (let j = 0; j < nP; j++) {
        const ca = 1 - 2 * (i + 0.5) / nA, sa = sqrt(1 - ca * ca), ph = (j + 0.5 * (i % 2)) / nP * TAU, ds = 0.025;
        let p = [l + 0.06 * ca, 0.06 * sa * cos(ph), 0.06 * sa * sin(ph)]; const P = [p]; let out = false;
        for (let k = 0; k < 600; k++) {
          const d1 = dirn(p), q = p.map((c, a) => c + d1[a] * ds / 2), d2 = dirn(q), n = p.map((c, a) => c + d2[a] * ds);
          if (n[0] <= 0) { const f = p[0] / (p[0] - n[0]); P.push(p.map((c, a) => c + (n[a] - c) * f)); break; }
          if (!inside(n)) { out = true; break; }
          p = n; if (k % 3 === 2) P.push(p);
        }
        const K = P.length - 1, rr0 = (k) => (out ? 0.022 * min(1, 3.5 * (1 - k / K) + 0.08) : 0.022);
        m.H = h; m.line(P.map((p) => W(p)), rr0, out ? 0.8 : 1.15, { sides: 4, hf: (u) => h + 0.1 * u });
        m.H = h + 0.5; m.line(P.map((p) => W(p, -1)), (k) => rr0(k) * 0.55, 0.45, { sides: 3, u0: 1, u1: 0 });
        if (!out) { m.H = h + 0.1; m.U = 1; octa(m, W(P[K]), 0.045, 1.6); }
      }
      m.H = h; m.U = 0; m.bead([0, yw + l, 0], 0.13, 1.9);
      m.bead([0, yw - l, 0], 0.11, -1); m.H = h + 0.5; m.line(xRing(0.17, yw - l, 24), 0.012, 0.5, { sides: 3 });
      disc(m, yw - 0.07, yw, 2.3, -1, 64);
      for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + 0.5; m.line([[cos(a) * 2.05, -2.95, sin(a) * 2.05], [cos(a) * 2.05, yw - 0.07, sin(a) * 2.05]], 0.05, -0.5, { sides: 8 }); }
      m.line(xRing(2.05, -2.95), 0.05, -0.5, { sides: 8 });
    } },

    // 2 walk_bc.tent_lattice(16, x0): the steady state for each source x0 = 1..15, rows of tents making a roof
    { t: '帳篷屋頂', f: 'walk_bc.tent_lattice(16, x0)', d: '牆在 0 與 16，每步在 x0 放進一個走路人的穩定態。每一排是一頂帳篷 w(x) = 2x(16 − x0)/16（x ≤ x0），屋脊沿著 x = x0。', hue: 0.25, md: 1, build: (m, h) => {
      const L = 16, X = (x) => (x - L / 2) * 0.25, Z = (x0) => (x0 - L / 2) * 0.15, wm = 8, Y = (w) => -2.55 + w / wm * 5.1, rows = [];
      for (let x0 = 1; x0 < L; x0++) {
        const w = tentLattice(L, x0), r = [];
        for (let x = 0; x <= L; x++) { m.U = w[x] / wm; r.push(m.v(X(x), Y(w[x]), Z(x0), -0.25)); }
        rows.push(r);
        m.H = h + 0.25 * x0 / L; m.U = 0; m.line(w.map((v, x) => [X(x), Y(v) + 0.02, Z(x0)]), 0.02, 1.0, { sides: 5 });
        m.U = 1; m.bead([X(x0), Y(w[x0]) + 0.03, Z(x0)], 0.06, 1.7);
      }
      for (let i = 0; i + 1 < rows.length; i++) for (let x = 0; x < L; x++) m.quad(rows[i][x], rows[i][x + 1], rows[i + 1][x + 1], rows[i + 1][x]);
      m.H = h; m.U = 0;
      for (const xw of [0, L]) m.box([X(xw) - 0.05, -2.95, Z(1) - 0.2], [X(xw) + 0.05, -2.3, Z(L - 1) + 0.2], -1);
      m.box([X(0), -2.95, Z(1) - 0.2], [X(L), -2.6, Z(L - 1) + 0.2], -1);
    } },

    // 3 walk_bc.sc_green(n1, n2, n3), |n_i| ≤ 3: a cube of the cubic lattice stood on its corner, each site a cube as big as G
    { t: '晶格裡的穩定態', f: 'walk_bc.sc_green(n1, n2, n3)', d: '簡單立方格子在原點每步放進一個走路人的穩定態 G(r)，|nᵢ| ≤ 3：方塊越大 G 越大，中心 1.516，遠處趨近 3/(2πr)。切掉一角看得見核心。', hue: 0.66, build: (m, h) => {
      const s = 0.44, yc = 0.35, r3 = sqrt(3), r2 = sqrt(2), r6 = sqrt(6);
      const W = (n) => [(n[0] - n[1]) / r2 * s, yc + (n[0] + n[1] + n[2]) / r3 * s, (n[0] + n[1] - 2 * n[2]) / r6 * s];
      const E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => { const p = W(e), o = W([0, 0, 0]); return p.map((c, i) => c - o[i]); });
      const G = new Map(), gv = (n) => { const k = n.map(abs).sort().join(); if (!G.has(k)) G.set(k, scGreen(...n)); return G.get(k); };
      const g0 = gv([0, 0, 0]), lg = Math.log(gv([3, 3, 3])), lg0 = Math.log(g0);
      for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (let c = -3; c <= 3; c++) {
        if (a > 0 && b > 0 && c > 0) continue;
        const n = [a, b, c], gg = gv(n), f = (gg / g0) ** 0.6, k = 0.47 * f, q = (Math.log(gg) - lg) / (lg0 - lg);
        m.U = hypot(a, b, c) / (3 * r3); m.H = h + 0.2 * (1 - q);
        cubeAt(m, W(n), E[0].map((v) => v * k), E[1].map((v) => v * k), E[2].map((v) => v * k), 0.25 + 1.6 * q);
        m.H = h + 0.5;
        for (let i = 0; i < 3; i++) { const o = [...n]; o[i]++; if (o[i] <= 3 && !(o[0] > 0 && o[1] > 0 && o[2] > 0)) m.line([W(n), W(o)], 0.008, 0.3, { sides: 3 }); }
      }
      m.H = h; m.U = 0;
      const yb = W([-3, -3, -3])[1];
      m.line([[0, -2.95, 0], [0, yb - 0.08, 0]], 0.09, -0.5, { sides: 12 });
      disc(m, -3, -2.88, 0.7, -0.5, 32);
    } },

    // 4 walk_var.tele_cont(x, t, 1, 1): the telegraph process in its light cone: a landscape, and two walls of light for the spikes
    { t: '電報的光錐', f: 'walk_var.tele_cont(x, t, 1, 1)', d: '電報過程（有慣性漫步的連續極限），時間從尖端往外走。地形是 |x| < t 裡的連續部分；兩排光梳是從沒轉向、跑在光錐邊上的尖峰 e^{−t}/2，合起來總是 1。', hue: 0.0, md: 2, build: (m, h) => {
      const T = 4, NT = 48, NX = 36, Z = (t) => -2.0 + t / T * 3.3, sx = 1.92 / T, y0 = -2.72, Hc = 5.2, Hs = 10.2, rows = [];
      for (let i = 0; i <= NT; i++) {
        const t = max(T * i / NT, 1e-3), r = []; m.U = t / T;
        for (let j = 0; j <= NX; j++) { const x = (2 * j / NX - 1) * t * 0.99999; r.push(m.v(x * sx, y0 + Hc * teleCont(x, t), Z(t), -0.25)); }
        rows.push(r);
      }
      for (let i = 0; i < NT; i++) for (let j = 0; j < NX; j++) m.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
      // the cliffs at the cone's edges, and on them the spikes' walls of light, e^−t/2 high
      for (const sg of [-1, 1]) {
        const ed = [], tp = [];
        for (let i = 0; i <= NT; i++) { const t = T * i / NT, x = sg * t * sx, yc = y0 + Hc * teleCont(sg * t * 0.99999, max(t, 1e-3)); ed.push([x, yc, Z(t)]); tp.push([x * 1.004, y0 + Hs * exp(-t) / 2, Z(t)]); }
        for (let i = 0; i < NT; i++) {
          m.U = i / NT; m.quad4([ed[i][0], y0, ed[i][2]], [ed[i + 1][0], y0, ed[i + 1][2]], ed[i + 1], ed[i], -1);
          m.H = h - 0.1; m.line([[tp[i][0], ed[i][1], tp[i][2]], tp[i]], 0.011, 0.75, { sides: 4 });
        }
        m.H = h - 0.08; m.line(tp, 0.03, 1.5, { sides: 5 });
        m.H = h; m.line(ed, 0.02, 1.1, { sides: 4 });
      }
      m.H = h; m.U = 0;
      for (const t of [1, 2, 3, 4]) { const P = []; for (let j = 0; j <= 30; j++) { const x = (2 * j / 30 - 1) * t * 0.99999; P.push([x * sx, y0 + Hc * teleCont(x, t) + 0.015, Z(t)]); } m.U = t / T; m.line(P, 0.018, 1.2, { sides: 4 }); }
      m.U = 0; m.quad4([0, y0 - 0.01, Z(0)], [-T * sx, y0 - 0.01, Z(T)], [T * sx, y0 - 0.01, Z(T)], [0, y0 - 0.01, Z(0)], -0.5);
      disc(m, -3, y0 - 0.02, 2.3, -1, 64);
    } },

    // 5 walk_var.rt_mc(3, 3.0, 20000): run-and-tumble in 3 dimensions; 28 of the paths, and on the floor the distances of all
    { t: '跑一跑、轉個彎', f: 'walk_var.rt_mc(3, 3.0, 20000)', d: '速率 1、平均每單位時間換一次隨機方向的粒子，t = 3 時都在半徑 3 的球內。地上的環：兩萬個粒子離起點的距離分布，最外圈是從沒轉向的 e^{−3} ≈ 5%。', hue: 0.38, build: (m, h) => {
      const t = 3, K = 28, paths = [], D = rtMc(3, t, 20000, 1, 1, K, paths), s = 2.2 / t, yc = 0.45, W = (p) => [p[0] * s, yc + p[1] * s, p[2] * s];
      paths.forEach((P, i) => {
        const r = D[i], q = min(r / t, 1);
        m.line(P.map(W), 0.03, r > t ? 1.6 : 1.1, { sides: 5, hf: (u) => h + 0.25 * u * q });
        P.slice(1, -1).forEach((p) => octa(m, W(p), 0.065, 1.3));
        m.U = 1; m.H = h + 0.25 * q; m.bead(W(P[P.length - 1]), 0.085, 1.8);
      });
      m.H = h; m.U = 0; m.bead([0, yc, 0], 0.12, 2);
      m.H = h + 0.5; for (const y of [-0.8, -0.4, 0, 0.4, 0.8]) m.line(xRing(t * s * sqrt(1 - y * y), yc + y * t * s, 72), 0.008, 0.35, { sides: 3 });
      // the floor: rings as high as the share of the 20 000 in each twelfth of the radius; the spike at vt on its own
      const nb = 12, cnt = new Array(nb).fill(0); let spike = 0;
      for (const r of D) if (r > t) spike++; else cnt[min(nb - 1, floor(r / t * nb))]++;
      const yb = -2.85, hm = 0.9 / max(...cnt);
      cnt.forEach((c, b) => {
        const r0 = b / nb * t * s + 0.02, r1 = (b + 1) / nb * t * s - 0.02, y1 = yb + c * hm, A = 72, o = [];
        m.U = b / nb; m.H = h + 0.22 * b / nb;
        for (let k = 0; k <= A; k++) { const a = k / A * TAU; o.push([cos(a), sin(a)]); }
        for (let k = 0; k < A; k++) { const [c0, s0] = o[k], [c1, s1] = o[k + 1]; m.quad4([c0 * r0, y1, s0 * r0], [c0 * r1, y1, s0 * r1], [c1 * r1, y1, s1 * r1], [c1 * r0, y1, s1 * r0], 1.1); m.quad4([c0 * r1, yb, s0 * r1], [c1 * r1, yb, s1 * r1], [c1 * r1, y1, s1 * r1], [c0 * r1, y1, s0 * r1], -1); }
      });
      m.H = h + 0.25; m.line(xRing(t * s, yb + spike * hm, 72), 0.035, 1.6, { sides: 5 });
      disc(m, -3, yb, 2.3, -1, 64);
    } },

    // 6 walk_var.persistent_dp(12, Q): eight rows, Q = 0.05 to 0.97, the chance of each end point, split by the last step
    { t: '從針到雙角', f: 'walk_var.persistent_dp(12, Q)', d: '12 步、每步以機率 Q 跟上一步同向，八排 Q = 0.05 … 0.97：Q 小時來回抖、留在原地；Q = ½ 是二項分布；Q 大時衝向兩端。青：最後一步向左；洋紅：向右。', hue: 0.15, md: 1, build: (m, h) => {
      const N = 12, Qs = [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9, 0.97], yb = -2.8, Hc = 7.1, sx = 0.148, bw = 0.06, bd = 0.12;
      Qs.forEach((Q, i) => {
        const P = persistentDp(N, Q), z = (i - 3.5) * 0.37;
        for (const [x, [Lw, Rw]] of P) {
          const X = x * sx, y1 = yb + Hc * Lw, y2 = y1 + Hc * Rw;
          if (y2 - yb < 0.012) continue;
          m.U = 0; m.H = h + 0.35; if (Lw * Hc > 0.003) m.box([X - bw, yb, z - bd], [X + bw, y1, z + bd], 0.95);
          m.H = h; if (Rw * Hc > 0.003) m.box([X - bw, y1, z - bd], [X + bw, y2, z + bd], 0.95);
          m.U = 1; m.H = Rw > Lw ? h : h + 0.35; m.box([X - bw - 0.008, y2, z - bd - 0.008], [X + bw + 0.008, y2 + 0.03, z + bd + 0.008], 1.7);
        }
      });
      m.U = 0; m.box([-1.88, -2.98, -1.42], [1.88, yb, 1.42], -1);
    } },

    // 7 walk_var.eigs(q, Q): the two eigenvalues for q from 0 to π, one level for each Q; above Q = ½ they leave the real axis
    { t: '特徵值的酒杯', f: 'walk_var.eigs(q, Q)', d: '有慣性漫步轉移矩陣的兩個特徵值，q 從 0 到 π（顏色漸變），高度是 Q。Q > ½ 時 |sin q| 大的那段變成共軛複數，落在半徑 √(2Q − 1) 的瓷杯上。', hue: 0.75, build: (m, h) => {
      const nQ = 18, nq = 40, sc = 2.15, Y = (Q) => -2.65 + Q * 5.4;
      for (let i = 0; i < nQ; i++) {
        const Q = (i + 0.5) / nQ, A = [], B = [];
        for (let k = 0; k <= nq; k++) { const q = PI * (1 - cos(PI * k / nq)) / 2, [l1, l2] = eigs(q, Q); A.push([l1[0] * sc, Y(Q), l1[1] * sc]); B.push([l2[0] * sc, Y(Q), l2[1] * sc]); }
        m.line(A, 0.022, 1.15, { sides: 4, hf: (u) => h + 0.17 * u });
        m.line(B, 0.022, 1.15, { sides: 4, hf: (u) => h - 0.33 + 0.17 * u });
        m.H = h; m.U = 0; for (const P of [A[0], A[nq], B[0], B[nq]]) octa(m, P, 0.04, 1.4);
      }
      // the bowl the complex ones lie on, r = √(2Q − 1), in porcelain; the unit circle above it; the axis at Q = ½
      const NR = 20, NA = 64, rows = [];
      for (let i = 0; i <= NR; i++) { const Q = 0.5 + 0.5 * i / NR, r = sqrt(2 * Q - 1) * sc * 0.985, rw = []; m.U = i / NR; for (let k = 0; k < NA; k++) rw.push(m.v(r * cos(k / NA * TAU), Y(Q), r * sin(k / NA * TAU), -0.5)); rows.push(rw); }
      for (let i = 0; i < NR; i++) for (let k = 0; k < NA; k++) { const k2 = (k + 1) % NA; m.quad(rows[i][k], rows[i][k2], rows[i + 1][k2], rows[i + 1][k]); }
      m.H = h + 0.4; m.U = 1; m.line(xRing(sc, Y(1)), 0.025, 1.3, { sides: 5 });
      m.H = h; m.U = 0; m.line([[0, -2.95, 0], [0, Y(0.5), 0]], 0.05, -0.5, { sides: 10 });
      m.bead([0, Y(0.5), 0], 0.1, 1.8);
      m.line([[-sc, Y(0) - 0.08, 0], [sc, Y(0) - 0.08, 0]], 0.03, -0.5, { sides: 6 });
      disc(m, -3, -2.88, 1.0, -0.5, 40);
    } },

    // 8 walk_shape.principal(tensor(pts)): a 1000-step walk on the cubic lattice in its ellipsoid of gyration, longest axis up
    { t: '漫步的橢球', f: 'walk_shape.principal(tensor(pts))', d: '1000 步的三維格子漫步與它的迴轉半徑張量：三根光軸是主軸，橢球半軸 √5·Rᵢ，最長的立起來。平均 R₁² : R₂² : R₃² ≈ 12 : 2.7 : 1。', hue: 0.45, md: 2, build: (m, h) => {
      const pts = sites(latticeSteps(1, 1000, 3)[0]), T = tensor(pts), [vals, V] = principal(T), n = pts.length;
      const c = [0, 1, 2].map((i) => pts.reduce((a, p) => a + p[i], 0) / n);
      const loc = pts.map((p) => [0, 1, 2].map((j) => (p[0] - c[0]) * V[0][j] + (p[1] - c[1]) * V[1][j] + (p[2] - c[2]) * V[2][j]));
      const R = vals.map((v) => sqrt(5 * v)), ym = 0.1;
      let k = min(2.7 / R[0], 2.25 / R[1]);
      for (const p of loc) k = min(k, 2.85 / abs(p[0]) || k, 2.3 / hypot(p[1], p[2]) || k);
      const W = (p) => [p[1] * k, ym + p[0] * k, p[2] * k];
      m.line(loc.map(W), 0.022, 0.95, { sides: 4, us: loc.map((_, j) => j / (n - 1)), hf: (u) => h + 0.22 * u });
      m.U = 1; m.H = h + 0.5;
      // the ellipsoid: rings of latitude and meridians, and the three axes
      for (let i = 1; i < 8; i++) { const th = i / 8 * PI, P = []; for (let q = 0; q <= 64; q++) { const ph = q / 64 * TAU; P.push(W([R[0] * cos(th), R[1] * sin(th) * cos(ph), R[2] * sin(th) * sin(ph)])); } m.line(P, 0.008, 0.45, { sides: 3 }); }
      for (let j = 0; j < 6; j++) { const ph = j / 6 * PI, P = []; for (let q = 0; q <= 64; q++) { const th = q / 64 * TAU; P.push(W([R[0] * cos(th), R[1] * sin(th) * cos(ph), R[2] * sin(th) * sin(ph)])); } m.line(P, 0.008, 0.45, { sides: 3 }); }
      [0, 1, 2].forEach((a) => { const e = [0, 0, 0]; e[a] = R[a]; const f = e.map((v) => -v); m.H = h + 0.5 + 0.08 * a; m.line([W(f), W(e)], 0.03 - 0.006 * a, 1.5, { sides: 6 }); m.bead(W(e), 0.07, 1.8); m.bead(W(f), 0.07, 1.8); });
      m.H = h; m.bead(W([0, 0, 0]), 0.1, 2);
      m.U = 0; m.line(xRing(1.2, -2.95), 0.05, -0.5, { sides: 8 }); disc(m, -3, -2.93, 1.2, -1, 40);
    } },

    // 9 walk_shape.sim3d(20000, 100): every walk's (λ1, λ2, λ3) placed on the triangle rod / disc / sphere, a tower per bin
    { t: '棒、盤、球', f: 'walk_shape.sim3d(M=20000, N=100)', d: '兩萬條 100 步三維格子漫步，依主迴轉半徑平方 λ₁ ≥ λ₂ ≥ λ₃ 的比例落在「棒、盤、球」三角形上，塔高是條數：多半是扁長的雪茄形。', hue: 0.92, md: 1, build: (m, h) => {
      const E = sim3d(20000, 100), n = 18, Rr = 2.28, yb = -2.8, cnt = new Map();
      const Cn = [PI / 2, PI * 7 / 6, PI * 11 / 6].map((a) => [cos(a) * Rr, sin(a) * Rr]);
      const at = (a, b, c) => [a * Cn[0][0] + b * Cn[1][0] + c * Cn[2][0], a * Cn[0][1] + b * Cn[1][1] + c * Cn[2][1]];
      for (const [l1, l2, l3] of E) {
        const S = l1 + l2 + l3, a = (l1 - l2) / S, b = 2 * (l2 - l3) / S, c = 3 * l3 / S;
        const i = min(n - 1, floor(a * n)), j = min(n - 1, floor(b * n)), k = min(n - 1, floor(c * n)), key = i + ',' + j + ',' + k;
        cnt.set(key, (cnt.get(key) || 0) + 1);
      }
      const cm = max(...cnt.values());
      for (const [key, v] of cnt) {
        const [i, j, k] = key.split(',').map(Number), up = i + j + k === n - 1;
        const tri = up ? [[i + 1, j, k], [i, j + 1, k], [i, j, k + 1]] : [[i, j + 1, k + 1], [i + 1, j, k + 1], [i + 1, j + 1, k]];
        const P = tri.map(([a, b, c]) => at(a / n, b / n, c / n)), g = [0, 1].map((q) => (P[0][q] + P[1][q] + P[2][q]) / 3);
        const Q = P.map((p) => [mix(g[0], p[0], 0.86), mix(g[1], p[1], 0.86)]), y1 = yb + 0.03 + 5.3 * v / cm, f = v / cm;
        m.U = f; m.H = h + 0.12 * f;
        m.tri3([Q[0][0], y1, Q[0][1]], [Q[1][0], y1, Q[1][1]], [Q[2][0], y1, Q[2][1]], 1.2 + 0.6 * f);
        for (let e = 0; e < 3; e++) { const A = Q[e], B = Q[(e + 1) % 3]; m.quad4([A[0], yb, A[1]], [B[0], yb, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]], 0.45 + 0.5 * f); }
      }
      m.U = 0; m.H = h;
      const Cb = Cn.map(([x, z]) => [x * 1.02, z * 1.02]);
      for (const y of [yb, -3]) m.tri3([Cb[0][0], y, Cb[0][1]], [Cb[1][0], y, Cb[1][1]], [Cb[2][0], y, Cb[2][1]], -1);
      for (let e = 0; e < 3; e++) { const A = Cb[e], B = Cb[(e + 1) % 3]; m.quad4([A[0], -3, A[1]], [B[0], -3, B[1]], [B[0], yb, B[1]], [A[0], yb, A[1]], -1); m.H = h + 0.5; m.line([[A[0], yb + 0.01, A[1]], [B[0], yb + 0.01, B[1]]], 0.015, 0.7, { sides: 4 }); }
      // the three shapes at the corners: a rod, a disc, a ball
      const [rx, rz] = Cn[0].map((v) => v * 0.86), [dx, dz] = Cn[1].map((v) => v * 0.84), [bx, bz] = Cn[2].map((v) => v * 0.86);
      m.line([[rx, yb + 0.1, rz], [rx, yb + 1.0, rz]], 0.05, -0.5, { sides: 10, cap: true });
      m.line([[dx, yb + 0.25, dz], [dx, yb + 0.3, dz]], 0.24, -0.5, { sides: 24, cap: true }); m.line([[dx, yb, dz], [dx, yb + 0.25, dz]], 0.02, -0.5, { sides: 6 });
      m.bead([bx, yb + 0.3, bz], 0.18, -0.5); m.line([[bx, yb, bz], [bx, yb + 0.15, bz]], 0.02, -0.5, { sides: 6 });
    } },
  ];
})());
