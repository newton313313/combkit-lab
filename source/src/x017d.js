// walk017 exhibits, part d: walk_crit, walk_cond, walk_rg (ten functions from combkit's copies of walk017's modules, ported and drawn)
X017.push(...(() => {
  const TC2D = 2 / Math.log(1 + sqrt(2));
  // Python's round(): halves to even
  const pyRound = (x) => { const f = floor(x), d = x - f; return d < 0.5 ? f : d > 0.5 ? f + 1 : f % 2 ? f + 1 : f; };
  // walk_crit._metropolis / mc_run(L, T, sweeps, replicas): the 2D Ising model on an L×L torus, all spins +1 at first,
  // checkerboard Metropolis (each colour flipped with min(1, e^{-ΔE/T}) from the spins before that half sweep); m after
  // every sweep, ms[t][k], and the replicas' last spins. rnd() in place of numpy's generator
  const mcRun = (L, T, sweeps, replicas) => {
    const n = L * L, acc = [-8, -4, 0, 4, 8].map((d) => min(1, exp(-d / T))), nb = new Int32Array(4 * n), ms = [], fl = new Int32Array(n);
    for (let i = 0; i < L; i++) for (let j = 0; j < L; j++) nb.set([((i + 1) % L) * L + j, ((i + L - 1) % L) * L + j, i * L + (j + 1) % L, i * L + (j + L - 1) % L], 4 * (i * L + j));
    const col = [[], []]; for (let i = 0; i < L; i++) for (let j = 0; j < L; j++) col[(i + j) % 2].push(i * L + j);
    const S = Array.from({ length: replicas }, () => new Int8Array(n).fill(1));
    for (let t = 0; t < sweeps; t++) {
      const row = [];
      for (const s of S) {
        for (const c of col) {
          let k = 0;
          for (const i of c) { const b = 4 * i, e = 2 * s[i] * (s[nb[b]] + s[nb[b + 1]] + s[nb[b + 2]] + s[nb[b + 3]]); if (rnd() < acc[(e + 8) >> 2]) fl[k++] = i; }
          for (let q = 0; q < k; q++) s[fl[q]] = -s[fl[q]];
        }
        let M = 0; for (let i = 0; i < n; i++) M += s[i];
        row.push(M / n);
      }
      ms.push(row);
    }
    return [ms, S];
  };
  // walk_crit.mc_snapshot(L, T, sweeps): one system's spins (±1, row by row) after that many sweeps
  const mcSnapshot = (L, T, sweeps = 400) => mcRun(L, T, sweeps, 1)[1][0];
  // walk_crit.flip_count / trace_replica / mc_trace(L, T, n_pts): how often m crosses from > 0.5 to < -0.5 and back; the
  // replica to draw (below T_c the first whose count is the replicas' mean, rounded; the closest if none is), its m(t)
  // at n_pts evenly spread sweeps
  const flipCount = (col, m0 = 0.5) => { let s = 1, n = 0; for (const v of col) if (abs(v) > m0) { const g = Math.sign(v); if (g !== s) n++; s = g; } return n; };
  const mcTrace = (L, T, nPts = 400, sweeps = 4000, replicas = 50) => {
    const [ms] = mcRun(L, T, sweeps, replicas);
    let rep = 0;
    if (T < TC2D) {
      const n = ms[0].map((_, k) => flipCount(ms.map((r) => r[k]))), want = pyRound(n.reduce((a, b) => a + b, 0) / n.length);
      rep = n.indexOf(want); if (rep < 0) rep = n.reduce((b, v, k) => (abs(v - want) < abs(n[b] - want) ? k : b), 0);
    }
    const idx = Array.from({ length: nPts }, (_, q) => pyRound(q * (sweeps - 1) / (nPts - 1)));
    return [idx.map((i) => i + 1), idx.map((i) => ms[i][rep])];
  };
  // walk_crit.landau_F / landau_min: F = r m²/2 + u m⁴/4 − h m, and of the real roots of u m³ + r m − h = 0 the one with
  // the lowest F (the largest, on a tie); Cardano and Viète in place of numpy's roots
  const landauF = (m, r, u = 1, h = 0) => r * m * m / 2 + u * m ** 4 / 4 - h * m;
  const landauMin = (r, u = 1, h = 0) => {
    const p = r / u, q = -h / u, D = q * q / 4 + p * p * p / 27;
    let R;
    if (D > 0) { const sd = sqrt(D); R = [Math.cbrt(-q / 2 + sd) + Math.cbrt(-q / 2 - sd)]; }
    else if (p === 0) R = [0];
    else { const a = 2 * sqrt(-p / 3), th = Math.acos(clamp(3 * q / (p * a), -1, 1)) / 3; R = [0, 1, 2].map((k) => a * cos(th - TAU * k / 3)); }
    const F = R.map((x) => landauF(x, r, u, h)), b = min(...F);
    return max(...R.filter((x, k) => F[k] - b < 1e-14));
  };
  // walk_crit.torus_edges / ising_exact(graph, K, H): all 2^Ns configurations of ±1 spins (spin i of number c is
  // 1 − 2·bit i), weight e^{K Σ_bonds s s + H Σ s} → Z, m = ⟨M⟩/Ns, absm, M2 = ⟨M²⟩, e, PM: the chance of each M
  const torusEdges = (L) => { const e = []; for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const i = x + L * y; e.push([i, (x + 1) % L + L * y], [i, x + L * ((y + 1) % L)]); } return e; };
  const ieCache = new Map();
  const isingExact = (graph, K, H = 0) => {
    const [Ns, edges] = graph, C = 2 ** Ns;
    if (!ieCache.has(graph)) {
      const bond = new Int32Array(C), Mv = new Int32Array(C);
      for (let c = 0; c < C; c++) { let b = 0, M = 0; for (const [i, j] of edges) b += ((c >> i) ^ (c >> j)) & 1 ? -1 : 1; for (let i = 0; i < Ns; i++) M += (c >> i) & 1 ? -1 : 1; bond[c] = b; Mv[c] = M; }
      ieCache.set(graph, [bond, Mv]);
    }
    const [bond, Mv] = ieCache.get(graph);
    let c0 = -Infinity; for (let c = 0; c < C; c++) c0 = max(c0, K * bond[c] + H * Mv[c]);
    let Z = 0, sM = 0, sA = 0, s2 = 0, sb = 0; const P = new Map();
    for (let c = 0; c < C; c++) { const w = exp(K * bond[c] + H * Mv[c] - c0), M = Mv[c]; Z += w; sM += w * M; sA += w * abs(M); s2 += w * M * M; sb += w * bond[c]; P.set(M, (P.get(M) || 0) + w); }
    return { Z: Z * exp(c0), m: sM / Z / Ns, absm: sA / Z / Ns, M2: s2 / Z, e: -sb / Z / Ns, PM: new Map([...P].sort((a, b) => a[0] - b[0]).map(([M, w]) => [M, w / Z])) };
  };
  // walk_cond.torus_neighbors / torus_walks(L, N): every self-avoiding walk of N steps from site 0 on the L×L torus
  // (site x + L y; steps tried E N W S), as lists of sites
  const torusWalks = (L, N) => {
    const nb = []; for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) nb.push([[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, b]) => (x + a + L) % L + L * ((y + b + L) % L)));
    const out = [], path = [0], seen = new Uint8Array(L * L); seen[0] = 1;
    const dfs = (s, n) => { if (n === N) { out.push(path.slice()); return; } for (const t of nb[s]) if (!seen[t]) { seen[t] = 1; path.push(t); dfs(t, n + 1); path.pop(); seen[t] = 0; } };
    dfs(0, 0);
    return out;
  };
  // walk_cond.D_box(L, r, u): the correlation hole on the L³ periodic lattice, (1/V) Σ_{q≠0} e^{iq·Δ}[1/(r + q̂² + u|M|²)
  // − 1/(r + q̂² + 3u|M|²)], q̂² = Σ 4 sin²(q_i/2), |M|² = −r/u. The weights are even in each q_i, so numpy's ifftn is a
  // product of cosines, done axis by axis; D[(x L + y) L + z]
  const dBox = (L, r = -1, u = 1) => {
    const M2 = -r / u, s = Array.from({ length: L }, (_, a) => 2 - 2 * cos(TAU * a / L)), C = [];
    for (let a = 0; a < L; a++) for (let x = 0; x < L; x++) C.push(cos(TAU * ((a * x) % L) / L));
    let A = new Float64Array(L ** 3);
    for (let a = 0; a < L; a++) for (let b = 0; b < L; b++) for (let c = 0; c < L; c++) { const q2 = s[a] + s[b] + s[c]; A[(a * L + b) * L + c] = a || b || c ? 1 / (r + q2 + u * M2) - 1 / (r + q2 + 3 * u * M2) : 0; }
    for (let ax = 0; ax < 3; ax++) {          // transform the first index, then rotate the indices (a, b, c) → (b, c, x)
      const B = new Float64Array(L ** 3);
      for (let a = 0; a < L; a++) for (let b = 0; b < L; b++) for (let c = 0; c < L; c++) { const v = A[(a * L + b) * L + c]; if (v) for (let x = 0; x < L; x++) B[(b * L + c) * L + x] += v * C[a * L + x]; }
      A = B;
    }
    return A.map((v) => v / L ** 3);
  };
  // walk_cond.sw_X(M, r, q2, u): the spin-wave matrix, X_ij = λ1 δ_ij + u M_i M_j with λ1 = r/2 + q²/2 + u|M|²/2
  const swX = (M, r, q2, u) => { const M2 = M.reduce((a, v) => a + v * v, 0), l1 = r / 2 + q2 / 2 + u * M2 / 2; return M.map((a, i) => M.map((b, j) => (i === j ? l1 : 0) + u * a * b)); };
  // walk_rg._koch_unit / koch_points(gen, p0, p1): the gen-th Koch curve from p0 to p1 (each segment's middle third
  // replaced by two sides of an equilateral triangle, on its left), 4^gen + 1 points
  const kochPoints = (gen, p0 = [0, 0], p1 = [1, 0]) => {
    const c = 0.5, s = sqrt(3) / 2;
    let P = [[0, 0], [1, 0]];
    for (let g = 0; g < gen; g++) {
      const Q = [];
      for (let k = 0; k + 1 < P.length; k++) { const [ax, ay] = P[k], dx = (P[k + 1][0] - ax) / 3, dy = (P[k + 1][1] - ay) / 3; Q.push(P[k], [ax + dx, ay + dy], [ax + dx + c * dx - s * dy, ay + dy + s * dx + c * dy], [ax + 2 * dx, ay + 2 * dy]); }
      Q.push(P[P.length - 1]); P = Q;
    }
    const vx = p1[0] - p0[0], vy = p1[1] - p0[1];
    return P.map(([x, y]) => [p0[0] + x * vx - y * vy, p0[1] + x * vy + y * vx]);
  };
  // walk_rg.ising_A / ising_Kp / ising_iterate / ring_Z_decimation(N, K): summing out every other spin of a ring of
  // Ising spins leaves a ring of half as many with K' = ½ ln cosh 2K, times A = 2√cosh 2K for each spin summed; from
  // N = 2^k spins down to one (with its bond to itself), Z = Π_j A(K_j)^{N/2^j} · 2e^{K_{k+1}}
  const isingA = (K) => 2 * sqrt(Math.cosh(2 * K)), isingKp = (K) => 0.5 * Math.log(Math.cosh(2 * K));
  const isingIterate = (K0, n) => { const o = [K0]; for (let i = 0; i < n; i++) o.push(isingKp(o[i])); return o; };
  const ringZDecimation = (N, K, book = false) => {
    const k = round(Math.log2(N)), Ks = isingIterate(K, k);
    let lnZ = 0; for (let j = 1; j <= k; j++) lnZ += N / 2 ** (book ? j + 1 : j) * Math.log(isingA(Ks[j - 1]));
    return exp(lnZ + Math.log(2) + Ks[k]);
  };
  // walk_rg.toy_eigen / toy_flow / toy_flow_line(c1, c2, ell_max, n): the toy linearised RG A = [[1, 2], [2, −2]], its
  // eigenvalues 2 (relevant, along (2, 1)) and −3 (irrelevant, along (1, −2)); δκ(ℓ) = c1 e^{2ℓ}(2, 1) + c2 e^{−3ℓ}(1, −2)
  const gcd = (a, b) => { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a; };
  const toyEigen = (A = [[1, 2], [2, -2]]) => {
    const [[a, b], [c, d]] = A, tr = a + d, sq = sqrt(tr * tr - 4 * (a * d - b * c));
    return [(tr + sq) / 2, (tr - sq) / 2].map((lam) => {
      let v = b !== 0 ? [b, lam - a] : [lam - d, c];
      const g = v.every(Number.isInteger) ? gcd(v[0], v[1]) : 1;
      v = v.map((x) => x / g); if (v[0] < 0) v = v.map((x) => -x);
      return [lam, v];
    });
  };
  const toyFlow = (c1, c2, ell) => { const [[l1, v1], [l2, v2]] = toyEigen(); return [0, 1].map((i) => c1 * exp(l1 * ell) * v1[i] + c2 * exp(l2 * ell) * v2[i]); };
  const toyFlowLine = (c1, c2, ellMax = 1, n = 30) => Array.from({ length: n }, (_, q) => toyFlow(c1, c2, ellMax * q / (n - 1)));

  // a disc: a short fat tube with caps
  const disc = (m, r, y0, y1, aux, sides = 40) => m.line([[0, y0, 0], [0, y1, 0]], r, aux, { sides, cap: true });
  return [
    // mc_snapshot at T = 1.5, T_c, 2.6 and 3.5: the four walls of a lantern, each a 16×16 magnet, the spins pointing up
    // glowing tiles on dark stone; colder to hotter going round
    { t: '四種溫度的磁鐵', f: 'walk_crit.mc_snapshot(16, T, 400)', d: '16×16 二維 Ising 磁鐵從全部朝上出發跑 400 次 Metropolis，亮格是朝上的自旋：T = 1.5 幾乎全亮，T_c = 2.27 與 2.6 成團成簇，T = 3.5 一半一半。', hue: 0.55, build: (m, h) => {
      const L = 16, s = 0.2, hw = L * s / 2, yb = -1.95, yt = yb + L * s;
      [1.5, TC2D, 2.6, 3.5].forEach((T, k) => {
        const S = mcSnapshot(L, T, 400), a = k * PI / 2, ca = cos(a), sa = sin(a);
        // wall k faces outward along (sin a, cos a): u runs along it, the wall's face at depth hw
        const W = (u, y, d) => [u * ca + d * sa, y, -u * sa + d * ca];
        m.U = k / 3; m.H = h + 0.05 * k;
        m.quad4(W(-hw, yb, hw - 0.01), W(hw, yb, hw - 0.01), W(hw, yt, hw - 0.01), W(-hw, yt, hw - 0.01), -1);
        for (let i = 0; i < L; i++) for (let j = 0; j < L; j++) {
          if (S[i * L + j] < 0) continue;
          const u = (j - (L - 1) / 2) * s, y = yb + (i + 0.5) * s, c = [W(u - 0.085, y - 0.085, hw), W(u + 0.085, y - 0.085, hw), W(u + 0.085, y + 0.085, hw), W(u - 0.085, y + 0.085, hw)], o = c.map((p) => W(0, 0, 0.07).map((v, q) => p[q] + v));
          m.quad4(o[0], o[1], o[2], o[3], 1.2);
          for (let e = 0; e < 4; e++) m.quad4(c[e], c[(e + 1) % 4], o[(e + 1) % 4], o[e], 1.2);
        }
      });
      m.U = 0; m.H = h;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.line([[a * (hw + 0.02), yb - 0.05, b * (hw + 0.02)], [a * (hw + 0.02), yt + 0.05, b * (hw + 0.02)]], 0.05, -0.5, { sides: 6 });
      const C4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * (hw + 0.02), yt + 0.05, b * (hw + 0.02)]);
      m.line([...C4, C4[0]], 0.05, -0.5, { sides: 6 });
      m.box([-hw - 0.08, yb - 0.15, -hw - 0.08], [hw + 0.08, yb, hw + 0.08], -1);
      m.line([[0, -2.95, 0], [0, yb - 0.15, 0]], 0.4, -0.5, { sides: 16 }); disc(m, 1.3, -3, -2.88, -1, 32);
    } },
    // landau_F(m, −1): the double well turned round, as for a two-component m: the Mexican hat, its ring of minima
    // (landau_min) glowing, a ball resting in it and one perched on the hump
    { t: '墨西哥帽', f: 'walk_crit.landau_F(m, -1)', d: '平均場自由能 F = r m²/2 + m⁴/4（r = −1）把 m 當平面向量轉一圈，切開是雙井：帽頂 m = 0 不穩定，最低的是 |m| = 1、F = −1/4 的一整圈。', hue: 0.08, build: (m, h) => {
      const r = -1, ms = landauMin(r), Fm = landauF(ms, r), mx = 1.35, sc = 2.3 / mx, ky = 7, yc = 1.05, F1 = landauF(mx, r), NR = 40, NA = 48;
      const Y = (x) => yc + ky * landauF(x, r), th = 0.4, A = (j) => PI * j / NA;
      // the half hat, a shell th thick: the top (stone with contour lines of F), the underside, the brim's edge, and the cut
      // through its middle, where the double well shows
      const vid = (x, a, e, aux) => { m.U = 0.6 * (landauF(x, r) - Fm) / (F1 - Fm); return m.v(cos(a) * x * sc, Y(x) - e, sin(a) * x * sc, aux); };
      for (const [e, aux] of [[0, -0.25], [th, -0.5]]) {
        const S = Array.from({ length: NR + 1 }, (_, i) => Array.from({ length: NA + 1 }, (_, j) => vid(mx * i / NR, A(j), e, aux)));
        for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) m.quad(S[i][j], S[i][j + 1], S[i + 1][j + 1], S[i + 1][j]);
      }
      m.U = 0;
      const p = (a, y) => [cos(a) * mx * sc, y, sin(a) * mx * sc];
      for (let j = 0; j < NA; j++) m.quad4(p(A(j), Y(mx)), p(A(j + 1), Y(mx)), p(A(j + 1), Y(mx) - th), p(A(j), Y(mx) - th), -0.5);
      const prof = Array.from({ length: 2 * NR + 1 }, (_, i) => { const x = mx * (i / NR - 1); return [x * sc, Y(abs(x)), 0]; });
      for (let i = 0; i < 2 * NR; i++) m.quad4(prof[i], prof[i + 1], [prof[i + 1][0], prof[i + 1][1] - th, 0], [prof[i][0], prof[i][1] - th, 0], -0.5);
      // the double well along the cut, the ring of minima, a ball resting in one well, one perched on the hump
      m.line(prof.map(([x, y]) => [x, y + 0.02, -0.03]), 0.045, 1.5, { sides: 6, hf: (u) => h + 0.1 * abs(2 * u - 1) });
      m.line(Array.from({ length: 49 }, (_, q) => { const a = PI * q / 48; return [cos(a) * ms * sc, Y(ms) + 0.05, sin(a) * ms * sc]; }), 0.045, 1.4, { sides: 6 });
      m.H = h + 0.12; m.bead([ms * sc, Y(ms) + 0.2, 0.22], 0.17, 1.9);
      m.H = h; m.bead([0, yc + 0.13, 0.22], 0.11, -0.5);
      m.line([[0, -2.9, 0.45], [0, yc - th, 0.45]], 0.16, -0.5, { sides: 16 });
      disc(m, 1.1, -3, -2.85, -1, 32);
    } },
    // mc_trace for (L, T) = (8, 2), (4, 2), (8, 3): three m(t) of 4000 sweeps each as fences round three tiers, the
    // trace glowing along the top
    { t: '翻面的磁鐵', f: 'walk_crit.mc_trace(L, T)', d: '磁化 m 隨 4000 次掃描的變化繞成三圈：外圈 L = 8、T = 2 久久才翻一次面，中圈 L = 4、T = 2 翻來翻去（平均 133 次掃描），頂層 T = 3 在 0 附近亂跳。', hue: 0.85, build: (m, h) => {
      const tiers = [[8, 2.0, 2.15, -2.82], [4, 2.0, 1.45, -0.95], [8, 3.0, 0.78, 0.92]];
      m.line([[0, -2.9, 0], [0, 0.92, 0]], 0.22, -0.5, { sides: 16 });
      tiers.forEach(([L, T, R, yf], k) => {
        const [, mt] = mcTrace(L, T, 400, 4000, T < TC2D ? 10 : 1), n = mt.length, y0 = yf + 0.95, A = 0.78;
        disc(m, R + 0.12, yf - 0.12, yf, -1, 48);
        const an = (i) => (0.02 + 0.96 * i / (n - 1)) * TAU, P = mt.map((v, i) => [R * cos(an(i)), y0 + A * v, R * sin(an(i))]);
        let prev = null;
        P.forEach((p, i) => { m.U = i / (n - 1); const a = m.v(p[0], yf, p[2], -0.5), b = m.v(...p, -0.5); if (prev) m.quad(prev[0], a, b, prev[1]); prev = [a, b]; });
        m.H = h + 0.09 * k; m.line(P, 0.026, 1.35, { sides: 4 });
        m.U = 0; m.bead(P[0], 0.06, 1.8);
        m.line(Array.from({ length: 65 }, (_, q) => { const a = (0.02 + 0.96 * q / 64) * TAU; return [(R + 0.03) * cos(a), y0, (R + 0.03) * sin(a)]; }), 0.008, 0.4, { sides: 3 });
      });
    } },
    // ising_exact(TORUS4, 1/T) for T = 1 … 5: the chance of each M on the 4×4 torus as a glowing net, M across, T in
    // depth; the line at the infinite lattice's T_c brighter
    { t: '一峰分成兩峰', f: 'walk_crit.ising_exact(TORUS4, 1/T)', d: '4×4 週期 Ising 的 2¹⁶ 個組態全部列舉：每條橫線是一個溫度下總磁化 M 的機率，T 從 5（後）降到 1.2（前），中間的一座峰分裂成 M = ±16 兩座。', hue: 0.3, build: (m, h) => {
      const G = [16, torusEdges(4)], NT = 25, T0 = 1.2, T1 = 5, Ms = Array.from({ length: 17 }, (_, i) => 2 * i - 16);
      const X = (M) => M * 0.1, Z = (T) => 1.55 - 3.1 * (T - T0) / (T1 - T0), Y = (p) => -2.45 + 8.6 * p;
      const rows = Array.from({ length: NT }, (_, j) => { const T = T0 + (T1 - T0) * j / (NT - 1), P = isingExact(G, 1 / T).PM; return [T, Ms.map((M) => P.get(M))]; });
      const V = rows.map(([T, p], j) => Ms.map((M, i) => { m.U = j / (NT - 1); return m.v(X(M), Y(p[i]) - 0.02, Z(T), -0.5); }));
      for (let j = 0; j + 1 < NT; j++) for (let i = 0; i < 16; i++) m.quad(V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]);
      rows.forEach(([T, p], j) => { m.H = h + 0.12 * j / (NT - 1); m.line(Ms.map((M, i) => [X(M), Y(p[i]), Z(T)]), 0.016, 0.85, { sides: 4, u0: j / (NT - 1), u1: j / (NT - 1) }); });
      Ms.forEach((M, i) => { m.H = h + 0.06; m.line(rows.map(([T, p]) => [X(M), Y(p[i]), Z(T)]), 0.012, 0.55, { sides: 4 }); });
      const pc = isingExact(G, 1 / TC2D).PM, C = Ms.map((M) => [X(M), Y(pc.get(M)) + 0.01, Z(TC2D)]);
      m.H = h + 0.45; m.line(C, 0.04, 1.6, { sides: 6 }); for (const q of C) m.bead(q, 0.07, 1.8);
      m.H = h; m.box([-1.68, -2.95, -1.68], [1.68, -2.6, 1.68], -1);
      for (const T of [T0, T1]) m.line([[X(-16), -2.58, Z(T)], [X(16), -2.58, Z(T)]], 0.02, -0.5, { sides: 5 });
    } },
    // torus_walks(4, 15): one of the 5712 walks that fill the 4×4 torus, on a doughnut standing on edge, its sites lighting
    // up in order
    { t: '走滿甜甜圈', f: 'walk_cond.torus_walks(4, 15)', d: '4×4 環面上走滿 16 格的自迴避漫步共有 5712 條，這是其中一條，格點依走到的順序亮起；4×4 環面其實就是四維超立方體。', hue: 0.0, md: 2, build: (m, h) => {
      const L = 4, W = torusWalks(L, L * L - 1), w = W[floor(rnd() * W.length)], R0 = 1.5, r0 = 0.72;
      const P = (x, y, e = 0) => { const a = x / L * TAU + PI / 4, b = y / L * TAU, rr = R0 + (r0 + e) * cos(b); return [rr * cos(a), rr * sin(a), (r0 + e) * sin(b)]; };
      const NA = 64, NB = 28, V = [];
      for (let i = 0; i < NA; i++) { const rw = []; for (let j = 0; j < NB; j++) rw.push(m.v(...P(i / NA * L, j / NB * L), -1)); V.push(rw); }
      for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) { const i2 = (i + 1) % NA, j2 = (j + 1) % NB; m.quad(V[i][j], V[i][j2], V[i2][j2], V[i2][j]); }
      m.H = h + 0.5;
      for (let k = 0; k < L; k++) { m.line(Array.from({ length: 49 }, (_, q) => P(k, q / 48 * L, 0.01)), 0.012, 0.4, { sides: 4 }); m.line(Array.from({ length: 97 }, (_, q) => P(q / 96 * L, k, 0.01)), 0.012, 0.4, { sides: 4 }); }
      const xy = (s) => [s % L, floor(s / L)], wrap = (d) => (d > 1 ? d - L : d < -1 ? d + L : d), pts = [];
      for (let k = 0; k + 1 < w.length; k++) { const [x1, y1] = xy(w[k]), [x2, y2] = xy(w[k + 1]), dx = wrap(x2 - x1), dy = wrap(y2 - y1); for (let q = 0; q < 16; q++) pts.push(P(x1 + dx * q / 16, y1 + dy * q / 16, 0.07)); }
      pts.push(P(...xy(w[w.length - 1]), 0.07));
      m.H = h; m.line(pts, 0.05, 1.3, { sides: 6, hf: (u) => h + 0.12 * u });
      w.forEach((s, k) => { m.U = k / (w.length - 1); m.H = h + 0.12 * m.U; m.bead(P(...xy(s), 0.07), k ? 0.1 : 0.15, 1.8); });
      m.U = 0; m.H = h; m.line([[0, -2.9, 0], [0, -2.15, 0]], 0.16, -0.5, { sides: 12 }); disc(m, 0.8, -3, -2.88, -1, 32);
    } },
    // sw_X(M, −1, q², 1) for q² = 4, 1, 1/2, 1/4 at |M|² = |r|/u: the shells σ·Xσ = 1 round the magnetisation M; along M
    // they stay put, across it they spread as q → 0 (the Goldstone modes)
    { t: 'Goldstone 飛碟', f: 'walk_cond.sw_X(M, -1, q2, 1)', d: '自旋波矩陣 X 的等值殼 σ·Xσ = 1，q² = 4、1、1/2、1/4 由內而外：沿 M 的縱向 λ₂ = q²/2 + 1，橫向 λ₁ = q²/2 → 0，殼越攤越平。', hue: 0.62, build: (m, h) => {
      const M = [2 / 3, 2 / 3, 1 / 3], sc = 0.8, yc = 0.55, nM = hypot(...M), e3 = M.map((v) => v / nM);
      const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = (a) => { const l = hypot(...a); return a.map((v) => v / l); };
      const e1 = nz(cr(e3, [0, 1, 0])), e2 = cr(e3, e1);
      [4, 1, 0.5, 0.25].forEach((q2, k) => {
        const X = swX(M, -1, q2, 1);
        const pt = (th, ph, e = 0) => {
          const d = [0, 1, 2].map((i) => cos(th) * e3[i] + sin(th) * (cos(ph) * e1[i] + sin(ph) * e2[i]));
          const q = d.reduce((a, di, i) => a + di * d.reduce((b, dj, j) => b + X[i][j] * dj, 0), 0), rr = sc / sqrt(q) + e;
          return [d[0] * rr, yc + d[1] * rr, d[2] * rr];
        };
        m.H = h + 0.07 * k; m.U = k / 3;
        if (!k) {
          const NT = 14, NP = 28, V = Array.from({ length: NT + 1 }, (_, i) => Array.from({ length: NP }, (_, j) => m.v(...pt(PI * i / NT, TAU * j / NP), -0.5)));
          for (let i = 0; i < NT; i++) for (let j = 0; j < NP; j++) { const j2 = (j + 1) % NP; m.quad(V[i][j], V[i][j2], V[i + 1][j2], V[i + 1][j]); }
          return;
        }
        for (let j = 0; j < 6; j++) m.line(Array.from({ length: 25 }, (_, i) => pt(PI * i / 24, TAU * j / 6)), 0.012, 0.6, { sides: 4 });
        for (const th of [0.7, PI / 2, PI - 0.7]) m.line(Array.from({ length: 65 }, (_, i) => pt(th, TAU * i / 64)), th === PI / 2 ? 0.032 : 0.012, th === PI / 2 ? 1.6 : 0.6, { sides: th === PI / 2 ? 6 : 4 });
      });
      m.H = h + 0.5; m.U = 0;
      const A = (t) => [e3[0] * t, yc + e3[1] * t, e3[2] * t];
      m.line([A(-1.3), A(2.2)], 0.045, -0.5, { sides: 8 }); m.line([A(2.2), A(2.62)], (q) => (q ? 0.005 : 0.12), -0.5, { sides: 12 });
      m.line([[0, -2.9, 0], [0, yc, 0]], 0.05, -0.5, { sides: 8 }); disc(m, 0.9, -3, -2.88, -1, 32);
    } },
    // D_box(32, −1): the correlation hole on the plane Δz = 0 of the 32³ box as a funnel, deep where the two ends of a
    // walk would meet, its lattice lines glowing
    { t: '相關的漏斗', f: 'walk_cond.D_box(32, -1)', d: '32³ 週期格子上的相關洞 D(Δ)（r = −1，|M|² = 1），漏斗的深度就是 D：Δ = 0、1、2、4 時為 0.105、0.058、0.032、0.013，遠處像 1/(4πΔ)。', hue: 0.16, build: (m, h) => {
      const L = 32, D = dBox(L, -1), Hh = L / 2, at = (x, y) => D[((((x % L) + L) % L) * L + (((y % L) + L) % L)) * L];
      const bil = (X, Y) => { const x = floor(X), y = floor(Y), fx = X - x, fy = Y - y; return mix(mix(at(x, y), at(x + 1, y), fx), mix(at(x, y + 1), at(x + 1, y + 1), fx), fy); };
      const sc = 2.25 / Hh, top = 1.75, kd = 40, Yf = (d) => top - kd * d, NR = 40, NA = 96, d0 = at(0, 0);
      const vid = (X, Y) => { const d = bil(X, Y); m.U = 1 - d / d0; return m.v(X * sc, Yf(d), Y * sc, -0.5); };
      const c = vid(0, 0), rings = [];
      for (let i = 1; i <= NR; i++) { const rho = Hh * (i / NR) ** 1.5, rg = []; for (let j = 0; j < NA; j++) rg.push(vid(rho * cos(j / NA * TAU), rho * sin(j / NA * TAU))); rings.push(rg); }
      for (let j = 0; j < NA; j++) m.tri(c, rings[0][(j + 1) % NA], rings[0][j]);
      for (let i = 0; i + 1 < NR; i++) for (let j = 0; j < NA; j++) { const j2 = (j + 1) % NA; m.quad(rings[i][j], rings[i][j2], rings[i + 1][j2], rings[i + 1][j]); }
      for (let a = -14; a <= 14; a += 2) {
        const lim = sqrt(Hh * Hh - a * a), ys = [-lim]; for (let y = Math.ceil(-lim); y <= lim; y++) ys.push(y); ys.push(lim);
        for (const sw of [0, 1]) { m.H = h + (a ? 0 : 0.4); m.line(ys.map((y) => { const [X, Y] = sw ? [y, a] : [a, y], d = bil(X, Y); return [X * sc, Yf(d) + 0.015, Y * sc]; }), a ? 0.011 : 0.024, a ? 0.6 : 1.4, { sides: 3, us: ys.map((y) => 1 - bil(sw ? y : a, sw ? a : y) / d0) }); }
      }
      m.H = h; m.line(xRing(2.27, top, 96), 0.06, -1, { sides: 8 });
      for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + 0.5; m.line([[2.27 * cos(a), top, 2.27 * sin(a)], [2.27 * cos(a), -2.92, 2.27 * sin(a)]], 0.04, -0.5, { sides: 6 }); }
      m.line(xRing(2.27, -2.92, 96), 0.06, -1, { sides: 8 });
    } },
    // ring_Z_decimation(32, 1): a ring of 32 Ising spins summed down, every other spin at a time, to one; each ring's bonds
    // as thick as its coupling K_j, the spins that stay glowing and joined to their place a floor up
    { t: '抽格之塔', f: 'walk_rg.ring_Z_decimation(32, 1.0)', d: '32 個 Ising 自旋的環一再把一半自旋加總掉：耦合 K → ½ ln cosh 2K，依序 1、0.66、0.35、0.11、0.013，鍵一層比一層細，最後剩 1 個自旋。', hue: 0.75, md: 2, build: (m, h) => {
      const N = 32, k = round(Math.log2(N)), Ks = isingIterate(1, k);
      ringZDecimation(N, 1);
      const Rj = (j) => 2.15 * (1 - j / (k + 0.6)), Yj = (j) => -2.45 + j * 0.98, at = (j, i) => { const a = TAU * i / (N >> j) + 0.2; return [Rj(j) * cos(a), Yj(j), Rj(j) * sin(a)]; };
      for (let j = 0; j <= k; j++) {
        const n = N >> j, K = Ks[j], u = j / k;
        m.U = u; m.H = h + 0.05 * j;
        if (n > 1) for (let i = 0; i < n; i++) { const a0 = TAU * i / n + 0.2, a1 = TAU * (i + 1) / n + 0.2, R = Rj(j); m.line(Array.from({ length: 9 }, (_, q) => { const a = mix(a0, a1, q / 8); return [R * cos(a), Yj(j), R * sin(a)]; }), 0.01 + 0.07 * K, 0.35 + 1.1 * K, { sides: 6, u0: u, u1: u }); }
        else m.line(xRing(0.25, Yj(j) + 0.3, 24).map(([x, y, z]) => [x, y, z]), 0.01 + 0.07 * K, 0.35 + 1.1 * K, { sides: 5, u0: u, u1: u });
        for (let i = 0; i < n; i++) {
          const p = at(j, i), stay = i % 2 === 0 && j < k;
          m.U = u; m.bead(p, j === k ? 0.17 : stay ? 0.1 : 0.08, stay || j === k ? 1.7 : -0.5);
          if (stay) m.line([p, at(j + 1, i / 2)], 0.012, 0.6, { sides: 4, u0: u, u1: (j + 1) / k });
        }
      }
      m.U = 0; disc(m, 2.3, -3, -2.88, -1, 48); m.line(xRing(2.2, -2.85, 96), 0.03, -0.5, { sides: 6 });
    } },
    // toy_flow_line: the RG flow near a fixed point, ℓ going up: started near the irrelevant direction (1, −2), the lines
    // close in on the fixed point (the axis) and then leave along the relevant one (2, 1); those with c1 = 0 stay in
    { t: '重整化的沙漏', f: 'walk_rg.toy_flow_line(c1, c2, 1.0)', d: '不動點附近的重整化流，往上是 ℓ：沿 (1, −2) 的無關方向按 e^{−3ℓ} 收縮，沿 (2, 1) 的相關方向按 e^{2ℓ} 放大；c1 = 0 的那幾條（亮）流進不動點。', hue: 0.45, build: (m, h) => {
      const n = 30, Y = (q) => -2.6 + 5.3 * q / (n - 1), [[, v1], [, v2]] = toyEigen();
      for (const c2 of [1, 0.6, -0.6, -1]) for (const c1 of [-0.12, -0.065, -0.03, -0.01, 0, 0.01, 0.03, 0.065, 0.12]) {
        const P = toyFlowLine(c1, c2, 1.0, n).map(([a, b], q) => [a, Y(q), b]);
        m.H = c1 ? h + (c1 > 0 ? 0.07 : -0.07) : h + 0.45;
        m.line(P, c1 ? 0.018 : 0.03, c1 ? 1.0 : 1.5, { sides: 4 });
        m.bead(P[0], 0.05, 1.5); m.U = 1; m.bead(P[n - 1], c1 ? 0.04 : 0.07, 1.6); m.U = 0;
      }
      m.H = h; m.line([[0, -2.85, 0], [0, 2.75, 0]], 0.02, -0.5, { sides: 6 });
      disc(m, 2.3, -3, -2.88, -1, 48);
      const nv = (v, t) => { const l = hypot(...v); return [v[0] / l * t, -2.86, v[1] / l * t]; };
      m.H = h + 0.07; m.line([nv(v1, -2.2), nv(v1, 2.2)], 0.03, 1.2, { sides: 5 });
      m.line([nv(v2, -2.2), nv(v2, 2.2)], 0.03, -0.5, { sides: 5 });
    } },
    // koch_points(g, p0, p1) for g = 1 … 5, p0 above p1: five porcelain fins round a post, each edged with a generation
    // of the Koch curve (its bumps on the left going down, so outward), the light going round them in order
    { t: 'Koch 風車', f: 'walk_rg.koch_points(g, p0, p1)', d: 'Koch 曲線第 1 到第 5 代排成五片葉：每一代把每段換成 4 段、每段長 1/3，總長 (4/3)ⁿ 無限增長，維度是 ln 4 / ln 3 = 1.2619。', hue: 0.95, md: 2, build: (m, h) => {
      const r0 = 0.55, yt = 2.75, yb = -2.6;
      for (let g = 1; g <= 5; g++) {
        const a = (g - 1) / 5 * TAU, ca = cos(a), sa = sin(a), W = ([rho, y], e = 0) => [rho * ca - e * sa, y, rho * sa + e * ca];
        const P = kochPoints(g, [r0, yt], [r0, yb]), u = (g - 1) / 4;
        m.U = u; m.H = h + 0.04 * g;
        for (let i = 0; i + 1 < P.length; i++) m.quad4(W([r0, P[i][1]]), W(P[i]), W(P[i + 1]), W([r0, P[i + 1][1]]), -0.5);
        m.line(P.map((p) => W(p)), g < 5 ? 0.03 : 0.022, 1.35, { sides: g < 5 ? 5 : 3, u0: u, u1: u });
        m.line([W([r0, yt]), W([r0, yb])], 0.012, 0.5, { sides: 4, u0: u, u1: u });
      }
      m.U = 0; m.H = h;
      m.line([[0, -2.9, 0], [0, yt + 0.1, 0]], r0 - 0.04, -0.5, { sides: 24, cap: true });
      disc(m, 1.2, -3, -2.85, -1, 32);
    } },
  ];
})());
