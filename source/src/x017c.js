// walk017 exhibits, part c: walk_shape, walk_saw, walk_scale (ten functions from combkit's copies of walk017's modules, ported and drawn)
X017.push(...(() => {
  // an eight-faced bead (cheaper than m.bead), and a signed log10(1 + |v|)
  const dia = (m, [x, y, z], r, aux) => { const P = [[x + r, y, z], [x - r, y, z], [x, y + r, z], [x, y - r, z], [x, y, z + r], [x, y, z - r]]; for (const a of [0, 1]) for (const b of [2, 3]) for (const c of [4, 5]) m.tri3(P[a], P[b], P[c], aux); };
  const slog = (v) => Math.sign(v) * Math.log10(1 + abs(v));
  const comb = (n, k) => { let r = 1; for (let j = 1; j <= k; j++) r = r * (n - k + j) / j; return round(r); };
  const gauss = () => sqrt(-2 * Math.log(1 - rnd())) * cos(TAU * rnd());

  // walk_shape.fixman_K: K(s) = [√z / sinh √z]^{d/2}, z = 2is/d, the characteristic function of R²/(N+1) as N → ∞ (as [re, im])
  const fixmanK = (s, d, book = false) => {
    const t = (book ? -2 : 2) * s / d, a = sqrt(abs(t) / 2), wr = a, wi = t < 0 ? -a : a;
    if (hypot(wr, wi) < 1e-6) return [1, 0];
    const e = exp(-2 * wr), er = -e * cos(-2 * wi), ei = -e * sin(-2 * wi);
    const lr = wr + 0.5 * Math.log1p(2 * er + er * er + ei * ei) - Math.LN2, li = wi + atan2(ei, 1 + er);   // log sinh w
    const Er = d / 2 * (Math.log(hypot(wr, wi)) - lr), Ei = d / 2 * (atan2(wi, wr) - li), M = exp(Er);
    return [M * cos(Ei), M * sin(Ei)];
  };
  // walk_shape.fixman_density: (6.74), P(x) = (1/π) Re ∫ e^{isx} K(s) ds with s = u², trapezoid in u (step h); x = x0 + k dx,
  // e^{isx} stepped along x by rotation
  const fixmanDensity = (x0, dx, nx, d, book = false, h = 0.002) => {
    const U = 80 / sqrt(d) + 5, n = Math.ceil((U + h) / h), out = new Float64Array(nx);
    for (let j = 0; j < n; j++) {
      const u = j * h, s = u * u, [kr, ki] = fixmanK(s, d, book), w = (j === 0 || j === n - 1 ? h / 2 : h) * 2 * u, gr = kr * w, gi = ki * w;
      if (abs(gr) + abs(gi) < 1e-300) continue;
      let cr = cos(s * x0), ci = sin(s * x0); const sr = cos(s * dx), si = sin(s * dx);
      for (let k = 0; k < nx; k++) { out[k] += cr * gr - ci * gi; const t = cr * sr - ci * si; ci = cr * si + ci * sr; cr = t; }
    }
    return Array.from(out, (v) => v / PI);
  };
  // walk_shape.wick_pairings: every way to pair 2m objects 0..2m-1, (2m-1)!! of them
  const wickPairings = (m) => {
    const rec = (it) => { if (!it.length) return [[]]; const [a, ...rest] = it, out = []; rest.forEach((b, i) => { for (const sub of rec([...rest.slice(0, i), ...rest.slice(i + 1)])) out.push([[a, b], ...sub]); }); return out; };
    return rec([...Array(2 * m).keys()]);
  };

  // walk_saw.saw_list: every N-step self-avoiding walk on the square lattice, depth first, steps E, N, W, S
  const STEPS2 = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const sawList = (N) => {
    const out = [], path = [[0, 0]];
    const rec = () => {
      if (path.length === N + 1) { out.push(path.map((p) => [...p])); return; }
      const [x, y] = path[path.length - 1];
      for (const [dx, dy] of STEPS2) { const p = [x + dx, y + dy]; if (!path.some((q) => q[0] === p[0] && q[1] === p[1])) { path.push(p); rec(); path.pop(); } }
    };
    rec(); return out;
  };
  // walk_saw.n_coinc / ie_terms / ie_partial: over all 4^N walks, n_w = pairs of points that coincide; T_k = Σ C(n_w, k);
  // the partial sums Σ_{k≤K} (-1)^k T_k of the 1 - f expansion end at c_N
  const nCoinc = (N) => {
    const n = new Int32Array(4 ** N), X = new Int32Array(N + 1), Y = new Int32Array(N + 1);
    for (let w = 0; w < 4 ** N; w++) {
      for (let s = 0; s < N; s++) { const [dx, dy] = STEPS2[(w >> (2 * (N - 1 - s))) & 3]; X[s + 1] = X[s] + dx; Y[s + 1] = Y[s] + dy; }
      let c = 0; for (let j = 0; j <= N; j++) for (let i = j + 2; i <= N; i += 2) if (X[i] === X[j] && Y[i] === Y[j]) c++;
      n[w] = c;
    }
    return n;
  };
  const ieTerms = (N) => { const cnt = []; for (const v of nCoinc(N)) cnt[v] = (cnt[v] || 0) + 1; for (let j = 0; j < cnt.length; j++) cnt[j] = cnt[j] || 0; return cnt.map((_, k) => cnt.reduce((s, c, j) => s + (j >= k ? (c || 0) * comb(j, k) : 0), 0)); };
  const iePartial = (N) => { let s = 0; return ieTerms(N).map((t, k) => (s += (k % 2 ? -1 : 1) * t)); };
  // walk_saw.power_exp / power_table: the power of the l-th order term, 1 - l(4 - d)/2
  const powerExp = (l, d) => 1 - l * (4 - d) / 2;
  const powerTable = (dmax = 5, lmax = 4) => { const o = {}; for (let d = 1; d <= dmax; d++) o[d] = Array.from({ length: lmax + 1 }, (_, l) => powerExp(l, d)); return o; };
  // walk_saw.flory_F / flory_Rstar: Flory's exponent -cR²/m - u m²/R^d, largest at R* = (d u m³/2c)^{1/(d+2)}
  const floryF = (R, m, d, u = 1, c = 1) => -c * R * R / m - u * m * m / R ** d;
  const floryRstar = (m, d, u = 1, c = 1) => (d * u * m ** 3 / (2 * c)) ** (1 / (d + 2));

  // walk_scale.sample_steps: M steps in d dimensions, direction uniform, length r ≥ 1 with P(length > r) = r^-y (y = null: length 1);
  // rnd() in place of numpy's generator, 1 - rnd() so the length stays finite
  const sampleSteps = (M, y, d = 3) => {
    const v = Array.from({ length: M }, () => { const g = Array.from({ length: d }, gauss), l = hypot(...g); return g.map((c) => c / l); });
    return y == null ? v : v.map((g) => { const r = (1 - rnd()) ** (-1 / y); return g.map((c) => c * r); });
  };
  // walk_scale.trail: a footprint of N such steps from the origin
  const trail = (N, y) => { const p = [[0, 0, 0]]; for (const s of sampleSteps(N, y)) { const q = p[p.length - 1]; p.push([q[0] + s[0], q[1] + s[1], q[2] + s[2]]); } return p; };
  // walk_scale.collapse: (z_c - z) g(z; q) at z = z_c - eps, q = x √eps, g = 1/(1 - z χ(q)) on the cubic lattice, q along an axis
  const gLattice = (z, q, d = 1) => 1 / (1 - z * (2 * cos(q) + 2 * (d - 1)));
  const collapse = (eps, x, d = 1) => eps * gLattice(1 / (2 * d) - eps, x * sqrt(eps), d);
  const collapseLimit = (x, d = 1) => (1 / (2 * d)) / (1 + x * x / (2 * d) ** 2);
  // walk_scale.sd_K / sd_ratio: steepest descent (8.20), C(N; r)/C(N; 0) ≈ exp[-K (N+1)^{-ν/(1-ν)} r^{1/(1-ν)}]; ratio_exact in 1d
  const sdK = (nu, B, zc, book = false) => { const K = ((nu * zc) ** nu * B) ** (1 / (1 - nu)); return book ? K : (1 - nu) * K; };
  const sdRatio = (N, r, nu, B, zc, book = false) => exp(-sdK(nu, B, zc, book) * (N + 1) ** (-nu / (1 - nu)) * r ** (1 / (1 - nu)));
  const ratioExact = (N, x) => { const a = floor((N + x) / 2), b = floor(N / 2); let r = 1; for (let j = min(a, b) + 1; j <= max(a, b); j++) r *= a > b ? (N - j + 1) / j : j / (N - j + 1); return r; };

  return [
    // 0 the distribution of R²/(N+1) for d = 1 … 20: fins one behind the other; the mean 1/6 a mast behind them
    { t: '迴轉半徑的山脊', f: 'walk_shape.fixman_density(x, d)', d: 'R²/(N+1) 的分布（N → ∞，Fixman 的 K(s) 數值反轉）：由前到後 d = 1、2、3、5、10、20，平均都是 1/6（後方光柱），變異數 1/(45d)。', hue: 0.55, front: 0, build: (m, h) => {
      const ds = [1, 2, 3, 5, 10, 20], nx = 101, dx = 0.005, X = (x) => -2.0 + x / 0.5 * 4.0, yb = -2.5, sc = 0.42;
      m.box([-2.08, -2.85, -1.12], [2.08, yb, 1.12], -1);
      ds.forEach((d, k) => {
        const z = 0.92 - 1.84 * k / 5, p = fixmanDensity(0, dx, nx, d), top = [], bot = [];
        m.H = h + 0.065 * k;
        for (let i = 0; i < nx; i++) { const x = X(i * dx), y = yb + sc * max(p[i], 0); m.U = i / (nx - 1); bot.push(m.v(x, yb, z, -0.5)); top.push(m.v(x, y, z, -0.5)); }
        for (let i = 0; i + 1 < nx; i++) m.quad(bot[i], bot[i + 1], top[i + 1], top[i]);
        m.line(p.map((v, i) => [X(i * dx), yb + sc * max(v, 0) + 0.02, z]), 0.03, 1.3, { sides: 5 });
      });
      m.H = h + 0.5; m.U = 0; m.line([[X(1 / 6), yb, -1.04], [X(1 / 6), 2.85, -1.04]], 0.03, 1.1, { sides: 6, cap: true }); m.box([X(1 / 6) - 0.03, -2.85, 1.12], [X(1 / 6) + 0.03, yb, 1.15], 1.4);
    } },
    // 1 the 284 five-step self-avoiding walks as the tree of their beginnings: 4, 12, 36, 100, 284; the tips as high as
    // the walk's end is far
    { t: '自迴避之樹', f: 'walk_saw.saw_list(5)', d: '五步自迴避漫步的全部 284 條，依前綴長成一棵樹，每層 4、12、36、100、284 條；頂端光點越高越亮，終點離原點越遠（R = 1 … 5）。', hue: 0.3, md: 2, build: (m, h) => {
      const W = sawList(5), n = W.length, rL = [0, 0.55, 1.05, 1.5, 1.92, 2.3], Y = (k) => -2.6 + k * 0.98, nodes = new Map();
      W.forEach((w, i) => { for (let k = 1; k <= 5; k++) { const key = w.slice(0, k + 1).join(';'); const nd = nodes.get(key) || { k, a: [], end: w[k] }; nd.a.push(i); nodes.set(key, nd); } });
      const ang = (nd) => (nd.a[0] + nd.a[nd.a.length - 1] + 1) / 2 / n * TAU, P = (r, a, y) => [cos(a) * r, y, sin(a) * r];
      for (const [key, nd] of nodes) {
        const par = nd.k > 1 ? nodes.get(key.split(';').slice(0, -1).join(';')) : null, a1 = ang(nd), a0 = par ? ang(par) : a1, k = nd.k;
        const R = hypot(...nd.end), y1 = Y(k) + (k === 5 ? 0.11 * R : 0), S = k < 4 ? 8 : k < 5 ? 4 : 3;
        const pts = Array.from({ length: S + 1 }, (_, q) => { const t = q / S; return P(mix(rL[k - 1], rL[k], t), mix(a0, a1, t), Y(k - 1) + (y1 - Y(k - 1)) * t * (2 - t)); });
        m.H = h + 0.04 * k; m.line(pts, k < 4 ? 0.03 : k < 5 ? 0.018 : 0.011, 0.9 + 0.1 * k, { sides: k < 4 ? 5 : k < 5 ? 4 : 3, u0: (k - 1) / 5, u1: k / 5 });
        if (k === 5) { m.U = 1; m.H = h + 0.06 * R; dia(m, pts[S], 0.015 + 0.01 * R, 0.4 + 0.3 * R); }
      }
      m.U = 0; m.H = h; m.bead([0, Y(0), 0], 0.1, 1.6);
      m.line([[0, -3, 0], [0, Y(0), 0]], 0.06, -0.5, { sides: 8 }); m.line(xRing(0.5, -2.95, 40), 0.05, -0.5, { sides: 6 });
    } },
    // 2 a flight of 1200 long-tailed steps in space, knots joined by long jumps; and 1200 unit steps to the same scale
    { t: '長尾巴的飛行', f: 'walk_scale.trail(1200, 1.5)、trail(1200, None)', d: '1200 步三維長尾巴漫步，步長 P(> r) = r^−1.5：團塊之間偶有一大跳，寬度 ∝ N^{1/y}。腳邊的藍色小團是同樣 1200 步的普通漫步，同一比例尺，寬只 ∝ √N。', hue: 0.92, md: 2, build: (m, h) => {
      let best = null, bs = -1;
      for (let t = 0; t < 6; t++) {
        const p = trail(1200, 1.5), lo = [0, 1, 2].map((c) => min(...p.map((q) => q[c]))), hi = [0, 1, 2].map((c) => max(...p.map((q) => q[c])));
        let jm = 0; for (let k = 1; k < p.length; k++) jm = max(jm, hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1], p[k][2] - p[k - 1][2]));
        const sc = hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / jm; if (sc > bs) { bs = sc; best = [p, lo, hi]; }
      }
      // turn it (the steps are isotropic) so its longest axis, the top eigenvector of its gyration tensor, stands upright
      const p0 = best[0], cm = [0, 1, 2].map((c) => p0.reduce((a, q) => a + q[c], 0) / p0.length), T = [0, 1, 2].map((i) => [0, 1, 2].map((j) => p0.reduce((a, q) => a + (q[i] - cm[i]) * (q[j] - cm[j]), 0)));
      let v = [0.3, 1, 0.2]; for (let it = 0; it < 60; it++) { v = T.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]); const l = hypot(...v); v = v.map((c) => c / l); }
      const e1n = abs(v[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1], dt = e1n[0] * v[0] + e1n[2] * v[2], e1 = e1n.map((c, i) => c - dt * v[i]), l1 = hypot(...e1), a1 = e1.map((c) => c / l1);
      const a3 = [v[1] * a1[2] - v[2] * a1[1], v[2] * a1[0] - v[0] * a1[2], v[0] * a1[1] - v[1] * a1[0]], dot = (q, e) => q[0] * e[0] + q[1] * e[1] + q[2] * e[2];
      const p = p0.map((q) => [dot(q, a1), dot(q, v), dot(q, a3)]), lo = [0, 1, 2].map((c) => min(...p.map((q) => q[c]))), hi = [0, 1, 2].map((c) => max(...p.map((q) => q[c]))), c = lo.map((x, k) => (x + hi[k]) / 2);
      const s = min(2.25 / max(...p.map((q) => hypot(q[0] - c[0], q[2] - c[2]))), 2.7 / ((hi[1] - lo[1]) / 2));
      const P = p.map((q) => [(q[0] - c[0]) * s, (q[1] - c[1]) * s + 0.2, (q[2] - c[2]) * s]);
      m.line(P, 0.024, 1.2, { sides: 3, hf: (u) => h + 0.2 * u });
      // the plain walk of as many unit steps, to the same scale: a small knot by the foot, where the flight leaves room
      const w = trail(1200, null), wc = [0, 1, 2].map((k) => w.reduce((a, q) => a + q[k], 0) / w.length), wr = max(...w.map((q) => hypot(q[0] - wc[0], q[2] - wc[2]))) * s, wl = (wc[1] - min(...w.map((q) => q[1]))) * s;
      const kr = min(1.65, 2.3 - wr), ky = -2.55 + wl; let ph = 0, bd = -1;
      for (let j = 0; j < 24; j++) { const a = j / 24 * TAU, dd = min(9, ...P.filter((q) => q[1] < ky + wl + 0.5).map((q) => hypot(q[0] - kr * cos(a), q[2] - kr * sin(a)))); if (dd > bd) { bd = dd; ph = a; } }
      const kx = kr * cos(ph), kz = kr * sin(ph);
      m.H = h + 0.5; m.line(w.map((q) => [kx + (q[0] - wc[0]) * s, ky + (q[1] - wc[1]) * s, kz + (q[2] - wc[2]) * s]), 0.012, 1.2, { sides: 3 });
      m.line([[kx, -2.95, kz], [kx, ky - wl, kz]], 0.03, -0.5, { sides: 6 });
      m.U = 0; m.H = h; m.bead(P[0], 0.08, 1.8); m.U = 1; m.H = h + 0.2; m.bead(P[P.length - 1], 0.08, 1.8);
      m.U = 0; m.H = h; m.line([P[0], [P[0][0], -2.85, P[0][2]]], 0.008, 0.4, { sides: 3 });
      m.line(xRing(2.3, -2.95), 0.05, -0.5, { sides: 8 });
    } },
    // 3 the power of the l-th order term on a saddle: 1 - l(4 - d)/2 is a hyperbolic paraboloid; its contours are
    // hyperbolas, and the level 1 is the two lines l = 0 and d = 4 crossing at the saddle point
    { t: '臨界維度的馬鞍', f: 'walk_saw.power_table()', d: '第 l 階的冪次 1 − l(4 − d)/2（d = 1 … 5、l = 0 … 4，光點）落在一張馬鞍面上；等高線是雙曲線，d = 4 那條（亮線）全是 1：上臨界維度。', hue: 0.62, build: (m, h) => {
      const T = powerTable(), sp = 0.78, X = (d) => (d - 3) * sp, Z = (l) => (l - 2) * sp, Y = (v) => 0.5 + 0.62 * v, n = 32, g = [];
      for (let i = 0; i <= n; i++) { const d = 1 + 4 * i / n, row = []; for (let j = 0; j <= n; j++) { const l = 4 * j / n, v = powerExp(l, d); m.U = (v + 5) / 9; row.push(m.v(X(d), Y(v), Z(l), -0.25)); } g.push(row); }
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) m.quad(g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i + 1][j]);
      const rule = (f, r, aux) => m.line(Array.from({ length: 17 }, (_, q) => { const [d, l] = f(q / 16); return [X(d), Y(powerExp(l, d)) + 0.03, Z(l)]; }), r, aux, { sides: 5 });
      for (let d = 1; d <= 5; d++) { m.H = h + 0.06 * (d - 3); if (d !== 4) rule((t) => [d, 4 * t], 0.014, 0.6); }
      for (let l = 1; l <= 4; l++) { m.H = h; rule((t) => [1 + 4 * t, l], 0.014, 0.6); }
      m.H = h + 0.45; rule((t) => [4, 4 * t], 0.045, 1.8); rule((t) => [1 + 4 * t, 0], 0.045, 1.8);
      for (let d = 1; d <= 5; d++) for (let l = 0; l <= 4; l++) { const v = T[d][l]; m.U = (v + 5) / 9; m.H = v > 1 ? h - 0.2 : v < 1 ? h + 0.2 : h + 0.45; m.bead([X(d), Y(v) + 0.04, Z(l)], 0.09, 1.8); }
      m.H = h; m.line([[0, -2.9, 0], [0, Y(0), 0]], 0.09, -0.5, { sides: 10 });
      m.line([[0, -2.95, 0], [0, -2.8, 0]], 0.7, -1, { sides: 24, cap: true });
    } },
    // 4 the 15 ways to pair six Gaussian factors, as spokes of a pagoda: floor by number of crossings, 5, 6, 3, 1
    { t: 'Wick 的十五種配對', f: 'walk_shape.wick_pairings(3)', d: '六個高斯因子兩兩配對有 5!! = 15 種（所以 ⟨x⁶⟩ = 15）：每根輻條上六點、三道拱；由下而上交叉數 0、1、2、3，各 5、6、3、1 種。', hue: 0.1, build: (m, h) => {
      const P = wickPairings(3), cr = ([a, b], [p, q]) => (a < p && p < b && b < q) || (p < a && a < q && q < b);
      const nc = (A) => { let c = 0; for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (cr(A[i], A[j])) c++; return c; };
      const tiers = [[], [], [], []]; P.forEach((A) => tiers[nc(A)].push(A));
      const YT = [-2.35, -0.95, 0.45, 1.85], A0 = [0, PI / 6, PI / 3, 0];
      tiers.forEach((tr, c) => tr.forEach((A, k) => {
        const an = A0[c] + k / tr.length * TAU, ca = cos(an), sa = sin(an), y = YT[c];
        const at = (i) => { const r = c < 3 ? 0.55 + i * 0.33 : (i - 2.5) * 0.38; return [ca * r, y, sa * r]; };
        m.H = h; m.line([at(c < 3 ? -1.2 : -0.4), at(5.3)], 0.045, -0.5, { sides: 6, cap: true });
        A.forEach(([a, b], j) => {
          const cc = A.filter((B, i) => i !== j && cr([a, b], B)).length;
          m.H = h + 0.09 * cc; m.U = (c + j / 3) / 4; m.line(xArc(at(a), at(b), 0.18 + 0.16 * (b - a), 16), 0.03, 1.3, { sides: 5 });
        });
        m.H = h; m.U = c / 4; for (let i = 0; i < 6; i++) m.bead(at(i), 0.065, 1.7);
      }));
      m.line([[0, -2.9, 0], [0, YT[3], 0]], 0.12, -0.5, { sides: 12, cap: true });
      m.line([[0, -2.95, 0], [0, -2.82, 0]], 0.6, -1, { sides: 24, cap: true });
    } },
    // 5 the scaling collapse: eps·g(z_c - eps; q) against q (left: narrower as eps → 0), against x = q/√eps (right: all one)
    { t: '塌縮的兩條隧道', f: 'walk_scale.collapse(eps, x)', d: '一維 (z_c − z)·g(z; q)，ε = z_c − z 從 0.1 往前到 0.001。黃隧道對 q 畫，寬 ∝ √ε、越往前越窄；紫隧道對 x = q/√ε 畫，全疊成 (1/2)/(1 + x²/4)。', hue: 0.82, build: (m, h) => {
      const NE = 31, NQ = 61, Z = (t) => -1.05 + 2.1 * t, EP = (t) => 0.1 * 10 ** (-2 * t), yb = -2.6, sy = 10, W = 0.95;
      const tunnel = (cx, val, qmax) => {
        const g = [];
        for (let i = 0; i < NE; i++) { const t = i / (NE - 1), row = []; for (let j = 0; j < NQ; j++) { const s = mix(-1, 1, j / (NQ - 1)), v = val(EP(t), s * qmax); m.U = v / 0.5; row.push(m.v(cx + s * W, yb + sy * v, Z(t), -0.25)); } g.push(row); }
        for (let i = 0; i + 1 < NE; i++) for (let j = 0; j + 1 < NQ; j++) m.quad(g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i + 1][j]);
        for (const s of [-1, 1]) for (let i = 0; i + 1 < NE; i++) { const v0 = val(EP(i / (NE - 1)), s * qmax), v1 = val(EP((i + 1) / (NE - 1)), s * qmax), x = cx + s * W, z0 = Z(i / (NE - 1)), z1 = Z((i + 1) / (NE - 1)); m.quad4([x, yb, z0], [x, yb, z1], [x, yb + sy * v1, z1], [x, yb + sy * v0, z0], -1); }
        for (const e of [0.1, 0.05, 0.01, 0.001]) { const t = -Math.log10(e / 0.1) / 2; m.line(Array.from({ length: NQ }, (_, j) => { const s = mix(-1, 1, j / (NQ - 1)), v = val(e, s * qmax); return [cx + s * W, yb + sy * v + 0.03, Z(t)]; }), 0.025, 1.3, { sides: 5 }); }
        m.box([cx - W - 0.05, -2.9, -1.12], [cx + W + 0.05, yb, 1.12], -1);
      };
      m.H = h; tunnel(-1.02, (e, q) => collapse(e, q / sqrt(e)), 1.6);
      m.H = h + 0.4; tunnel(1.02, (e, x) => collapse(e, x), 6);
      m.H = h + 0.55; m.line(Array.from({ length: NQ }, (_, j) => { const s = mix(-1, 1, j / (NQ - 1)); return [1.02 + s * W, yb + sy * collapseLimit(s * 6) + 0.06, 1.14]; }), 0.03, 1.8, { sides: 5 });
    } },
    // 6 the 1 - f expansion summed term by term: partial sums swinging by 10^5 before settling on c_N, spiralling in
    { t: '排容的漩渦', f: 'walk_saw.ie_partial(N), N = 4, 6, 8', d: '把 4ᴺ 條漫步的重合點對做排容展開，部分和正負大擺（N = 8 時到 ±2×10⁵），最後停在自迴避的條數 c₄ = 100、c₆ = 780、c₈ = 5916。高度取帶號對數。', hue: 0.4, md: 2, build: (m, h) => {
      const Y = (v) => 0.47 * slog(v), cr = 0.17;
      let a0 = 0;
      [4, 6, 8].forEach((N, q) => {
        const P = iePartial(N), K = P.length, a00 = a0, A = (k) => a00 + k * 0.2, Rr = (k) => 2.2 - 1.85 * k / (K - 1);
        const pts = P.map((v, k) => [cos(A(k)) * Rr(k), Y(v), sin(A(k)) * Rr(k)]), sm = [];
        for (let k = 0; k + 1 < K; k++) for (let s = 0; s < 8; s++) { const t = s / 8; sm.push([cos(A(k + t)) * Rr(k + t), mix(pts[k][1], pts[k + 1][1], sstep(0, 1, t)), sin(A(k + t)) * Rr(k + t)]); }
        sm.push(pts[K - 1]); a0 += (K - 1) * 0.2 + 0.15;
        m.H = h + 0.12 * q; m.line(sm, 0.028, 1.2, { sides: 5 });
        const tp = [], bt = []; sm.forEach((p, i) => { m.U = i / (sm.length - 1); tp.push(m.v(p[0], p[1], p[2], -0.5)); bt.push(m.v(p[0], 0, p[2], -0.5)); });
        for (let i = 0; i + 1 < sm.length; i++) m.quad(bt[i], bt[i + 1], tp[i + 1], tp[i]);
        pts.forEach((p, k) => { m.U = k / (K - 1); m.bead(p, k === K - 1 ? 0.1 : 0.06, k === K - 1 ? 2 : 1.5);}); 
        const e = pts[K - 1], el = hypot(e[0], e[2]); m.U = 1; m.line([e, [e[0] * cr / el, e[1], e[2] * cr / el]], 0.02, 1.4, { sides: 4 }); m.line(xRing(cr + 0.02, e[1], 24), 0.025, 1.6, { sides: 4 });
      });
      m.U = 0; m.H = h + 0.5; m.line(xRing(2.25, 0, 72), 0.012, 0.45, { sides: 4 });
      m.line([[0, -2.95, 0], [0, 2.6, 0]], cr, -0.5, { sides: 16, cap: true }); m.line(xRing(1.2, -2.95), 0.06, -0.5, { sides: 8 });
    } },
    // 7 steepest descent: C(N; r)/C(N; 0) ≈ exp[-K (N+1)^{-ν/(1-ν)} r^{1/(1-ν)}], N = 20, as three domes in three sectors
    { t: '費雪的三座穹頂', f: 'walk_scale.sd_ratio(20, r, ν, 2, 1/2)', d: '最陡下降：exp[−K(N+1)^{−ν/(1−ν)} r^δ]，δ = 1/(1−ν)。ν = 1/2、3/5、3/4 三區，δ = 2、2.5、4：越來越寬、頂越平。光點是一維的精確比值。', hue: 0.95, build: (m, h) => {
      const N = 20, NU = [0.5, 0.6, 0.75], sc = 2.3 / (2.16 * (N + 1) ** 0.75), rmax = 2.3 / sc, yb = -2.6, sy = 5.2, NR = 40, NA = 24;
      const Yr = (nu, r) => yb + sy * sdRatio(N, r, nu, 2, 0.5), prof = (nu, a, e = 0.03) => Array.from({ length: NR + 1 }, (_, i) => { const r = rmax * i / NR; return [cos(a) * r * sc, Yr(nu, r) + e, sin(a) * r * sc]; });
      NU.forEach((nu, k) => {
        const a0 = k / 3 * TAU + 0.02, a1 = (k + 1) / 3 * TAU - 0.02, g = [];
        m.H = h + 0.12 * k;
        for (let i = 0; i <= NR; i++) { const r = rmax * i / NR, y = Yr(nu, r), row = []; m.U = (y - yb) / sy; for (let j = 0; j <= NA; j++) { const a = mix(a0, a1, j / NA); row.push(m.v(cos(a) * r * sc, y, sin(a) * r * sc, -0.5)); } g.push(row); }
        for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) m.quad(g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i + 1][j]);
        for (const a of [a0, (a0 + a1) / 2, a1]) m.line(prof(nu, a), 0.025, 1.4, { sides: 5 });
        // the wall up to the next sector's dome
        const nx = NU[(k + 1) % 3], ab = (k + 1) / 3 * TAU;
        for (let i = 0; i < NR; i++) { const r0 = rmax * i / NR, r1 = rmax * (i + 1) / NR, c = cos(ab) * sc, s = sin(ab) * sc; m.quad4([c * r0, Yr(nu, r0), s * r0], [c * r1, Yr(nu, r1), s * r1], [c * r1, Yr(nx, r1), s * r1], [c * r0, Yr(nx, r0), s * r0], -1); }
      });
      const am = TAU / 6; m.H = h + 0.55;
      for (let x = 0; x <= N; x += 2) m.bead([cos(am) * x * sc, yb + sy * ratioExact(N, x) + 0.06, sin(am) * x * sc], 0.06, 1.9);
      m.H = h; m.line(xRing(2.32, -2.62, 72), 0.04, 0.9, { sides: 5 }); m.line([[0, -2.95, 0], [0, -2.62, 0]], 0.5, -1, { sides: 16, cap: true });
    } },
    // 8 Flory's free energy for d = 3, m = 1000, round the axis as a function of |R|: a crater whose rim, the most likely size,
    // is R* = (3m³/2)^{1/5}; the wall inside is self-avoidance, the slope outside entropy
    { t: 'Flory 的火山口', f: 'walk_saw.flory_F(R, 1000, 3)', d: 'F(R) = −R²/m − m²/R³ 繞軸一圈，m = 1000：坑壁是自迴避，外坡是熵；火口邊緣是最可能的大小 R* = 68.4（亮環），普通漫步的 √m ≈ 31.6（細環）落在坑裡。', hue: 0.7, build: (m, h) => {
      const M = 1000, Rs = floryRstar(M, 3), Fs = -floryF(Rs, M, 3), sc = 1.1 / Rs, yr = 2.2, sy = 1.1, lo = -5.55, NR = 56, NA = 72, Rmax = 2.3 / sc;
      const f = (R) => max(lo, floryF(R, M, 3) / Fs), Y = (R) => yr + sy * (f(R) + 1), g = [];
      for (let i = 0; i <= NR; i++) { const R = Rmax * (i / NR) ** 1.3, y = Y(R), row = []; m.U = (f(R) - lo) / (-1 - lo) * 0.94; for (let j = 0; j < NA; j++) { const a = j / NA * TAU; row.push(m.v(cos(a) * R * sc, y, sin(a) * R * sc, -0.25)); } g.push(row); }
      for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const j2 = (j + 1) % NA; m.quad(g[i][j], g[i][j2], g[i + 1][j2], g[i + 1][j]); }
      m.line([[0, -2.95, 0], [0, -2.83, 0]], 0.85, -1, { sides: 24, cap: true });
      m.U = 0.94; m.H = h - 0.12; m.line(xRing(Rs * sc, Y(Rs) + 0.04, 96), 0.05, 1.8, { sides: 6 });
      m.U = 0.3; m.H = h + 0.45; m.line(xRing(sqrt(M) * sc, Y(sqrt(M)) + 0.03, 64), 0.025, 1.3, { sides: 5 });
      m.U = 0; m.H = h; for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + PI / 4, pts = Array.from({ length: 41 }, (_, i) => { const R = Rmax * (i / 40) ** 1.3; return [cos(a) * R * sc, Y(R) + 0.03, sin(a) * R * sc]; }); m.line(pts, 0.014, 0.8, { sides: 4 }); }
    } },
    // 9 400 long-tailed steps from one point: a sea urchin, each spike as long as the log of its step
    { t: '長尾巴的海膽', f: 'walk_scale.sample_steps(rng, 400, 1)', d: '400 個三維長尾巴步伐：方向均勻、長度 r ≥ 1、P(> r) = r⁻¹。刺長取 log r，球面就是 r = 1；穿過 10 倍光環的約一成，穿過 100 倍的約百分之一。', hue: 0.3, build: (m, h) => {
      let S = null, sd = 1e9;
      for (let t = 0; t < 5; t++) { const s = sampleSteps(400, 1), lm = Math.log(max(...s.map((v) => hypot(...v)))), e = abs(lm - Math.log(400 / Math.LN2)); if (e < sd) { sd = e; S = s; } }
      const L = S.map((s) => hypot(...s)), r0 = 0.45, yc = 0.3, k = min(0.32, 1.95 / Math.log(max(...L))), rho = (l) => r0 + k * Math.log(l);
      m.U = 0; m.bead([0, yc, 0], r0, -0.5);
      S.forEach((s, i) => {
        const l = L[i], u = s.map((c) => c / l), a = [u[0] * (r0 - 0.02), yc + u[1] * (r0 - 0.02), u[2] * (r0 - 0.02)], b = [u[0] * rho(l), yc + u[1] * rho(l), u[2] * rho(l)];
        m.H = h + 0.08 * Math.log(l); m.U = min(Math.log(l) / 6, 1);
        if (l > 1.05) m.line([a, b], (q) => (q ? 0.007 : 0.032), 0.7 + 0.22 * Math.log(l), { sides: 4 });
        if (l > 10) dia(m, b, 0.045, 1.8);
      });
      m.U = 0;
      for (const l of [10, 100]) { m.H = h + 0.08 * Math.log(l); const R = rho(l); for (const ax of [0, 1, 2]) m.line(Array.from({ length: 65 }, (_, q) => { const a = q / 64 * TAU, c = cos(a) * R, s = sin(a) * R; return ax === 0 ? [c, yc, s] : ax === 1 ? [c, yc + s, 0] : [0, yc + s, c]; }), 0.011, 0.55, { sides: 3 }); }
      m.H = h; m.line([[0, -2.95, 0], [0, yc - r0, 0]], 0.07, -0.5, { sides: 8 }); m.line(xRing(0.6, -2.95, 40), 0.06, -0.5, { sides: 6 });
    } },
  ];
})());
