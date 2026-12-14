// walk017 exhibits, part a: walk1d, walk_gf, walk_rec (ten functions from combkit's copies of walk017's modules, ported and drawn)
X017.push(...(() => {
  const comb = (n, k) => { if (k < 0 || k > n) return 0; let c = 1; for (let i = 1; i <= k; i++) c = c * (n - k + i) / i; return c; };
  const gauss = () => sqrt(-2 * Math.log(1 - rnd())) * cos(TAU * rnd());
  // a small octahedron (8 triangles), for clouds of points
  const oct = (m, c, r, aux) => {
    const v = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(([a, b, d]) => m.v(c[0] + a * r, c[1] + b * r, c[2] + d * r, aux));
    for (const [a, b, d] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) m.tri(v[a], v[b], v[d]);
  };
  const disc = (m, r, y0, y1, aux = -1) => m.line([[0, y0, 0], [0, y1, 0]], r, aux, { sides: 48, cap: true });

  // walk1d.fourier_count: (1/2π)∫ e^{−iqd}(2cos q)^N dq on M equally spaced points (exact when M > N + |d|); the term is
  // the integrand at q, as [re, im]
  const fourierTerm = (q, N, d) => { const a = (2 * cos(q)) ** N; return [cos(q * d) * a, -sin(q * d) * a]; };
  const fourierCount = (N, d, M) => { M = M || 2 * (N + abs(d)) + 2; let s = 0; for (let k = 0; k < M; k++) s += fourierTerm(-PI + TAU * k / M, N, d)[0]; return s / M; };
  // walk1d.biased_prob: n heads in N tosses of a coin with heads p, C(N, n) p^n (1 − p)^(N − n)
  const biasedProb = (N, n, p) => comb(N, n) * p ** n * (1 - p) ** (N - n);
  // walk1d.fourth_moment_pairings: the index tuples (i, j, k, l) in [0, N)^4 in which every index appears an even number
  // of times (those where Δ_iΔ_jΔ_kΔ_l averages to 1, not 0); the Python returns how many, N + 3N(N − 1)
  const fourthMomentPairings = (N) => {
    const o = [];
    for (let c = 0; c < N ** 4; c++) { const t = [c / N ** 3 | 0, (c / N ** 2 | 0) % N, (c / N | 0) % N, c % N]; if (t.every((i) => t.filter((j) => j === i).length % 2 === 0)) o.push(t); }
    return o;
  };
  // walk_gf.legendre_gf: P_0 … P_nmax from 1/sqrt(1 − 2xz + z²) = Σ P_n(x) z^n, by expanding (1 − t)^(−1/2) with t = 2xz − z²
  // (coefficients of x^0, x^1, …)
  const legendreGf = (nmax) => Array.from({ length: nmax + 1 }, (_, n) => {
    const p = new Array(n + 1).fill(0);
    for (let mm = n % 2; mm <= n; mm += 2) { const k = (n + mm) / 2, j = (n - mm) / 2; p[mm] = comb(2 * k, k) / 4 ** k * comb(k, j) * 2 ** mm * (-1) ** j; }
    return p;
  });
  const polyEval = (p, x) => p.reduceRight((s, c) => s * x + c, 0);
  // walk_gf.count_grid: C(N; y) = Σ_i C(N − 1; y − s_i), the number of N-step walks to each lattice point (keys "x,y,z")
  const FCC = [];
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) for (const sa of [1, -1]) for (const sb of [1, -1]) { const s = [0, 0, 0]; s[a] = sa; s[b] = sb; FCC.push(s); }
  const countGrid = (N, steps) => {
    let cur = new Map([[steps[0].map(() => 0).join(), 1]]);
    for (let t = 0; t < N; t++) {
      const nxt = new Map();
      for (const [k, c] of cur) { const p = k.split(',').map(Number); for (const s of steps) { const q = p.map((a, i) => a + s[i]).join(); nxt.set(q, (nxt.get(q) || 0) + c); } }
      cur = nxt;
    }
    return cur;
  };
  // walk_gf.chi_sc: the simple cubic lattice's structure function Σ e^{iq·w} over its 6 neighbours
  const chiSc = (qx, qy, qz) => 2 * (cos(qx) + cos(qy) + cos(qz));
  // walk_gf.steps_cauchy_3d / trail_3d: n isotropic Cauchy steps r0·Z/|W| (Z three Gaussians, W one; rnd() in place of
  // Python's random), and the trail they make
  const stepsCauchy3d = (n, r0) => Array.from({ length: n }, () => { const w = abs(gauss()); return [0, 1, 2].map(() => r0 * gauss() / w); });
  const trail3d = (steps) => { const o = [[0, 0, 0]]; for (const s of steps) { const p = o[o.length - 1]; o.push([p[0] + s[0], p[1] + s[1], p[2] + s[2]]); } return o; };
  // walk_rec.no_return_probs: P_n, the chance of no return to the origin in n steps, from u_n (return_probs: in the cubic
  // lattice as a mix of a square and a line walk, weighted by logs) through the renewal equation u_n = Σ f_k u_(n−k)
  // (first_return_probs); here for the bipartite lattices 1d, sq, sc, bcc
  const returnProbs = (kind, nmax) => {
    const u = new Array(nmax + 1).fill(0);
    if (kind !== 'sc') { const dim = { '1d': 1, sq: 2, bcc: 3 }[kind]; let c = 1; for (let k = 0; k <= nmax >> 1; k++) { u[2 * k] = c ** dim; c *= (2 * k + 1) / (2 * k + 2); } return u; }
    const u2 = returnProbs('sq', nmax), u1 = returnProbs('1d', nmax), lg = [0], a = Math.log(2 / 3), b = Math.log(1 / 3);
    for (let k = 1; k <= nmax; k++) lg.push(lg[k - 1] + Math.log(k));
    for (let n = 0; n <= nmax; n += 2) {
      const hh = 12 * sqrt(2 * n / 9) + 6, lo = max(0, Math.trunc(2 * n / 3 - hh)), hi = min(n, Math.trunc(2 * n / 3 + hh));
      let s = 0; for (let mm = lo - lo % 2; mm <= hi; mm += 2) s += exp(lg[n] - lg[mm] - lg[n - mm] + mm * a + (n - mm) * b) * u2[mm] * u1[n - mm];
      u[n] = s;
    }
    return u;
  };
  const noReturnProbs = (kind, nmax) => {
    const v = returnProbs(kind, nmax).filter((_, n) => n % 2 === 0), K = v.length - 1, f = new Array(K + 1).fill(0), o = [];
    for (let k = 1; k <= K; k++) { let s = v[k]; for (let j = 1; j < k; j++) s -= f[j] * v[k - j]; f[k] = s; }
    let acc = 1; for (let n = 0; n <= nmax; n++) { acc -= n % 2 ? 0 : f[n / 2]; o.push(acc); }
    return o;
  };
  // walk_rec.never_return_dp: the walks of N steps that never come back to the origin, counted step by step with the
  // origin cleared each time; returns their number, and (for the piece) the counts at each point that it adds up
  const STEPS = { '1d': [[1], [-1]], sq: [[1, 0], [0, 1], [-1, 0], [0, -1]], sc: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] };
  const neverReturnDp = (kind, N) => {
    const S = STEPS[kind], o = S[0].map(() => 0).join();
    let cur = new Map([[o, 1]]);
    for (let t = 0; t < N; t++) {
      const nxt = new Map();
      for (const [k, c] of cur) { const p = k.split(',').map(Number); for (const s of S) { const q = p.map((a, i) => a + s[i]).join(); nxt.set(q, (nxt.get(q) || 0) + c); } }
      nxt.delete(o); cur = nxt;
    }
    let tot = 0; for (const c of cur.values()) tot += c;
    return [tot, cur];
  };
  // walk_rec.trail: one walk of n steps on the lattice (rnd() in place of Python's random), its points
  const trail = (kind, n) => { const S = STEPS[kind], o = [S[0].map(() => 0)]; for (let t = 0; t < n; t++) { const s = S[rnd() * S.length | 0]; o.push(o[t].map((a, i) => a + s[i])); } return o; };

  return [
    // ---------------------------------------------------------------- walk1d (chapter 1)
    { t: '傅立葉的豎琴', f: 'walk1d.fourier_count(10, d)', d: '把 M 個取樣值 e^{−iqd}(2cos q)¹⁰/M 頭尾相接、往上排成鏈：d = −10…10 的 11 條鏈都停在頂端的尺上，落點正是走法數 1、10、45、120、210、252。', md: 2, hue: 0.55, front: 0, build: (m, h) => {
      const N = 10, s = 4.2 / 252, x0 = -2.1, Y = (u) => -2.45 + 4.95 * u;
      for (let d = -N; d <= N; d += 2) {
        const M = 2 * (N + abs(d)) + 2, P = [[x0, Y(0), 0]];
        let re = 0, im = 0;
        for (let k = 0; k < M; k++) { const [a, b] = fourierTerm(-PI + TAU * k / M, N, d); re += a / M; im += b / M; P.push([x0 + re * s, Y((k + 1) / M), im * s]); }
        m.H = h + 0.07 * abs(d) / 2; m.line(P, 0.018, 1.1, { sides: 4 });
        P.forEach((p, k) => { m.U = k / M; oct(m, p, k ? 0.045 : 0.08, 1.6); });
        m.U = 1; m.bead(P[M], 0.075, 1.8);
      }
      m.H = h + 0.5;
      m.line([[x0 - 0.05, 2.5, 0], [x0 + 252 * s + 0.05, 2.5, 0]], 0.03, -0.5, { sides: 8, cap: true });
      for (let k = 0; k <= 10; k++) { const x = x0 + comb(10, k) * s; m.line([[x, 2.5, 0], [x, 2.85, 0]], 0.012, 1.2, { sides: 4 }); }
      m.box([-2.2, -3, -0.3], [2.2, -2.85, 0.3], -1);
      m.line([[x0, -2.85, 0], [x0, Y(0), 0]], 0.03, -0.5, { sides: 6 });
    } },
    { t: '偏心硬幣的帆', f: 'walk1d.biased_prob(12, n, p)', d: '13 面帆是 12 次擲幣恰得 n 次正面的機率 C(12,n)pⁿ(1−p)¹²⁻ⁿ，橫軸是正面機率 p，帆頂在 p = n/12；橫穿的亮線是公平硬幣 p = ½。', hue: 0.08, build: (m, h) => {
      const N = 12, X = (p) => (p - 0.5) * 3.5, Zn = (n) => (n - N / 2) * 0.25, y0 = -2.78, Y = (P) => y0 + 5.4 * P, K = 72;
      for (let n = 0; n <= N; n++) {
        const pts = Array.from({ length: K + 1 }, (_, k) => [X(k / K), Y(biasedProb(N, n, k / K)), Zn(n)]);
        for (let k = 0; k < K; k++) { m.U = k / K; m.quad4([pts[k][0], y0, pts[k][2]], [pts[k + 1][0], y0, pts[k][2]], pts[k + 1], pts[k], -0.5); }
        m.H = h + 0.3 * n / N; m.line(pts, 0.028, 1.3, { sides: 5 });
      }
      m.H = h + 0.55; const F = Array.from({ length: N + 1 }, (_, n) => [X(0.5), Y(biasedProb(N, n, 0.5)) + 0.03, Zn(n)]);
      m.line(F, 0.03, 1.5, { sides: 6 }); F.forEach((p) => m.bead(p, 0.06, 1.8));
      m.box([-1.8, -3, -1.5], [1.8, y0, 1.5], -1);
    } },
    { t: '成對的指標', f: 'walk1d.fourth_moment_pairings(6)', d: '平均 Δ_iΔ_jΔ_kΔ_l ≠ 0 的指標組（l 由 i, j, k 決定）：中軸是全相同的 6 組，三片鰭是三種兩兩配對，各 30 組，共 3N² − 2N = 96；灰點三者互異。', hue: 0.75, build: (m, h) => {
      const N = 6, T = fourthMomentPairings(N), c = (N - 1) / 2, s = 0.55, r2 = sqrt(2), r3 = sqrt(3), r6 = sqrt(6);
      const E = (i, j, k) => { const a = (i - c) * s, b = (j - c) * s, g = (k - c) * s; return [(a - b) / r2, (a + b + g) / r3 + 0.25, (a + b - 2 * g) / r6]; };
      const on = new Set(T.map((t) => t.slice(0, 3).join()));
      const pl = [[(u, v) => [u, u, v], h], [(u, v) => [v, u, u], h + 0.14], [(u, v) => [u, v, u], h - 0.14]];
      for (const [f, hue] of pl) {
        m.H = hue;
        for (let u = 0; u < N; u++) { m.line(Array.from({ length: N }, (_, v) => E(...f(u, v))), 0.016, 0.7, { sides: 4 }); m.line(Array.from({ length: N }, (_, v) => E(...f(v, u))), 0.016, 0.7, { sides: 4 }); }
      }
      for (const [i, j, k] of T) {
        m.U = (i + j + k) / (3 * N - 3);
        if (i === j && j === k) { m.H = h + 0.5; m.bead(E(i, j, k), 0.12, 1.8); continue; }
        m.H = i === j ? h : j === k ? h + 0.14 : h - 0.14; m.bead(E(i, j, k), 0.075, 1.5);
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) if (!on.has([i, j, k].join())) oct(m, E(i, j, k), 0.04, -0.5);
      const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 0, 1], [0, 1, 1], [1, 1, 1]].map((p) => p.map((v) => v * (N - 1)));
      for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) if (C[a].filter((v, q) => v !== C[b][q]).length === 1) m.line([E(...C[a]), E(...C[b])], 0.012, -0.5, { sides: 4 });
      const yb = E(0, 0, 0)[1]; m.line([[0, -3, 0], [0, yb - 0.1, 0]], (k) => (k ? 0.08 : 0.5), -0.5, { sides: 24, cap: true });
    } },
    // ---------------------------------------------------------------- walk_gf (chapter 2)
    { t: '勒壤德的塔', f: 'walk_gf.legendre_gf(8)', d: '由 1/√(1−2xz+z²) 展開得到 P₀…P₈，一層一盤，盤緣半徑隨 Pₙ(cos θ) 起伏；亮珠是零點，第 n 層 2n 顆；一側都是 Pₙ(1) = 1，另一側交替 ±1。', hue: 0.33, build: (m, h) => {
      const L = legendreGf(8), R0 = 1.45, A = 0.8, K = 120, Y = (n) => -2.35 + n * 0.62;
      const at = (p, n, th) => { const r = R0 + A * polyEval(p, cos(th)); return [r * cos(th), Y(n), r * sin(th)]; };
      L.forEach((p, n) => {
        const ring = Array.from({ length: K + 1 }, (_, k) => at(p, n, k / K * TAU)), c = m.v(0, Y(n), 0, -0.5);
        const ids = ring.map((q, k) => { m.U = k / K; return m.v(q[0], q[1], q[2], -0.5); });
        for (let k = 0; k < K; k++) m.tri(c, ids[k + 1], ids[k]);
        m.H = h + 0.04 * n; m.line(ring.map(([x, y, z]) => [x, y + 0.02, z]), 0.03, 1.2, { sides: 4 });
        m.H = h + 0.5;
        for (let k = 0; k < 400; k++) {
          let a = 1 - 2 * k / 400, b = 1 - 2 * (k + 1) / 400;
          if (polyEval(p, a) * polyEval(p, b) > 0) continue;
          for (let it = 0; it < 40; it++) { const cc = (a + b) / 2; if (polyEval(p, a) * polyEval(p, cc) <= 0) b = cc; else a = cc; }
          for (const sg of [1, -1]) { const th = sg * Math.acos(a); m.U = th / TAU + 0.5; m.bead([R0 * cos(th), Y(n) + 0.03, R0 * sin(th)], 0.06, 1.8); }
        }
      });
      m.H = h + 0.5; m.U = 0;
      m.line([[R0 + A, Y(0), 0], [R0 + A, Y(8), 0]], 0.02, 0.8, { sides: 5 });
      m.line(L.map((p, n) => [-(R0 + A * polyEval(p, -1)), Y(n), 0]), 0.02, 0.8, { sides: 5 });
      m.H = h; m.line([[0, -2.85, 0], [0, Y(8), 0]], 0.09, -0.5, { sides: 12, cap: true });
      disc(m, 1.2, -3, -2.85);
    } },
    { t: '面心立方的光球', f: 'walk_gf.count_grid(5, FCC_STEPS)', d: '面心立方格子每步走向 12 個最近鄰之一，5 步可到 561 個格點；每顆的大小與亮度是走到那裡的走法數，回到原點的最多：4320 條。', hue: 0.6, build: (m, h) => {
      const G = countGrid(5, FCC), s = 0.31, yc = 0.35, cm = max(...G.values()), lm = Math.log(cm), r2 = sqrt(2), r3 = sqrt(3), r6 = sqrt(6);
      for (const [k, c] of G) {
        const [x, y, z] = k.split(',').map(Number), f = Math.log(c) / lm;
        m.U = hypot(x, y, z) / 7.1; m.H = h + 0.3 * (1 - f); oct(m, [(x - y) / r2 * s, yc + (x + y + z) / r3 * s, (x + y - 2 * z) / r6 * s], 0.03 + 0.12 * (c / cm) ** (1 / 3), 0.35 + 1.4 * f);
      }
      m.H = h; m.line([[0, -2.85, 0], [0, yc - 10 / r3 * s - 0.05, 0]], 0.05, -0.5, { sides: 10 });
      disc(m, 0.8, -3, -2.85);
    } },
    { t: '布里淵區的零面', f: 'walk_gf.chi_sc(qx, qy, qz) = 0', d: '簡單立方的結構函數 χ = 2(cos qx + cos qy + cos qz) 在布里淵區 [−π, π]³ 內的零面（Schwarz P 曲面）：中心 q = 0 處 χ = 6，八個角 χ = −6。', hue: 0.15, build: (m, h) => {
      // the zone [−π, π]³ (a cube of half-side a) stood on a corner, its diagonal q_x = q_y = q_z upright
      const n = 26, a = 1.4, yc = 0.2, n1 = n + 1, F = new Float64Array(n1 ** 3), id = (i, j, k) => (i * n1 + j) * n1 + k, H3 = a * sqrt(3);
      const Rot = ([x, y, z]) => [(x - y) / sqrt(2), yc + (x + y + z) / sqrt(3), (x + y - 2 * z) / sqrt(6)];
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) for (let k = 0; k <= n; k++) F[id(i, j, k)] = chiSc(-PI + TAU * i / n, -PI + TAU * j / n, -PI + TAU * k / n);
      const pos = (g) => Rot([(-1 + 2 * (g / n1 / n1 | 0) / n) * a, (-1 + 2 * ((g / n1 | 0) % n1) / n) * a, (-1 + 2 * (g % n1) / n) * a]);
      const cache = new Map(), V = (g0, g1) => {
        const key = g0 < g1 ? g0 * 1e6 + g1 : g1 * 1e6 + g0; let r = cache.get(key);
        if (r === undefined) { const t = F[g0] / (F[g0] - F[g1]), p = pos(g0), q = pos(g1), y = mix(p[1], q[1], t); m.U = (y - yc + H3) / (2 * H3); r = m.v(mix(p[0], q[0], t), y, mix(p[2], q[2], t), -0.25); cache.set(key, r); }
        return r;
      };
      const P = m.p, tri = (A, B, C, g) => {
        const ux = P[B * 3] - P[A * 3], uy = P[B * 3 + 1] - P[A * 3 + 1], uz = P[B * 3 + 2] - P[A * 3 + 2], vx = P[C * 3] - P[A * 3], vy = P[C * 3 + 1] - P[A * 3 + 1], vz = P[C * 3 + 2] - P[A * 3 + 2];
        if ((uy * vz - uz * vy) * g[0] + (uz * vx - ux * vz) * g[1] + (ux * vy - uy * vx) * g[2] < 0) m.tri(A, C, B); else m.tri(A, B, C);
      };
      const TET = [[0, 1, 3, 7], [0, 1, 5, 7], [0, 2, 3, 7], [0, 2, 6, 7], [0, 4, 5, 7], [0, 4, 6, 7]];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
        const g = Array.from({ length: 8 }, (_, c) => id(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1)));
        for (const tt of TET) {
          const nd = tt.map((c) => g[c]), Pp = nd.filter((x) => F[x] > 0), Nn = nd.filter((x) => F[x] <= 0);
          if (!Pp.length || !Nn.length) continue;
          const gr = [0, 1, 2].map((q) => Pp.reduce((s, x) => s + pos(x)[q], 0) / Pp.length - Nn.reduce((s, x) => s + pos(x)[q], 0) / Nn.length);
          if (Pp.length === 1) tri(V(Pp[0], Nn[0]), V(Pp[0], Nn[1]), V(Pp[0], Nn[2]), gr);
          else if (Nn.length === 1) tri(V(Pp[0], Nn[0]), V(Pp[1], Nn[0]), V(Pp[2], Nn[0]), gr);
          else { const A = V(Pp[0], Nn[0]), B = V(Pp[0], Nn[1]), C = V(Pp[1], Nn[1]), D = V(Pp[1], Nn[0]); tri(A, B, C, gr); tri(A, C, D, gr); }
        }
      }
      m.H = h + 0.5; m.U = 0;
      const cx = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 0, 1], [0, 1, 1], [1, 1, 1]].map((c) => Rot(c.map((v) => (2 * v - 1) * a)));
      for (let p = 0; p < 8; p++) for (let q = p + 1; q < 8; q++) if (hypot(cx[p][0] - cx[q][0], cx[p][1] - cx[q][1], cx[p][2] - cx[q][2]) < 2 * a + 1e-6) m.line([cx[p], cx[q]], 0.014, 0.6, { sides: 4 });
      for (const c of cx) m.bead(c, 0.09, 1.7);
      m.H = h; m.bead([0, yc, 0], 0.16, 2);
      m.line([[0, -3, 0], [0, yc - H3 - 0.06, 0]], (k) => (k ? 0.12 : 0.7), -1, { sides: 24, cap: true });
    } },
    { t: '柯西的海膽', f: 'walk_gf.steps_cauchy_3d(400, 1, rng)', d: '400 個三維 Cauchy 步 r₀Z/|W| 從同一點射出：一半短於 2.26 r₀（亮圈的半徑），卻有約 12% 長過 10 r₀，伸到玻璃前被截斷（亮珠）。', hue: 0.9, build: (m, h) => {
      const S = stepsCauchy3d(400, 1), k = 0.22, Rm = 2.25, c = [0, 0.25, 0], med = 2.2644 * k;
      for (const s of S) {
        const L = hypot(...s), e = min(L * k, Rm) / L, p = [c[0] + s[0] * e, c[1] + s[1] * e, c[2] + s[2] * e], f = clamp(Math.log(L) / Math.log(40), 0, 1);
        m.H = h + 0.2 * f; m.line([c, p], 0.011, 0.6 + 0.7 * f, { sides: 4 });
        if (L * k > Rm) m.bead(p, 0.055, 1.9); else oct(m, p, 0.03, 1.4);
      }
      m.H = h + 0.5; m.U = 0;
      m.line(xRing(med, c[1], 64), 0.018, 1.2, { sides: 5 });
      m.H = h; m.bead(c, 0.08, 1.8);
      m.line([[0, -2.85, 0], [0, c[1] - 0.08, 0]], 0.04, -0.5, { sides: 8 });
      disc(m, 0.7, -3, -2.85);
    } },
    // ---------------------------------------------------------------- walk_rec (chapter 3)
    { t: '維度的分水嶺', f: "walk_rec.no_return_probs(kind, 4000)", d: '牆高是 N 步內從沒回到原點的機率 P_N，繞一圈是 log N（到 4000 步，亮珠在 10、100、1000）：一維趨近 0，平面慢慢降到 0.28，立方停在 1/1.516 = 0.66。', md: 2, hue: 0.45, build: (m, h) => {
      const nmax = 4000, L = Math.log(nmax), th = (N) => -0.35 * PI + 1.7 * PI * Math.log(N) / L, y0 = -2.8, Y = (P) => y0 + 5.3 * P, J = 170;
      const Ns = [...new Set(Array.from({ length: J + 1 }, (_, j) => round(exp(L * j / J))))];
      for (const [kind, r, hue] of [['1d', 2.15, h], ['sq', 1.6, h + 0.12], ['sc', 1.05, h + 0.24]]) {
        const P = noReturnProbs(kind, nmax), pts = Ns.map((N) => [r * cos(th(N)), Y(P[N]), r * sin(th(N))]);
        for (let j = 0; j + 1 < pts.length; j++) { m.U = j / pts.length; m.quad4([pts[j][0], y0, pts[j][2]], [pts[j + 1][0], y0, pts[j + 1][2]], pts[j + 1], pts[j], -0.5); }
        m.H = hue; m.line(pts, 0.035, 1.4, { sides: 6, us: Ns.map((N) => Math.log(N) / L) });
        m.bead(pts[pts.length - 1], 0.08, 1.8);
        m.H = hue + 0.5; for (const N of [10, 100, 1000]) { m.U = Math.log(N) / L; m.bead([r * cos(th(N)), Y(P[N]), r * sin(th(N))], 0.065, 1.8); }
      }
      m.H = h + 0.24; m.line(xRing(1.05, Y(1 / 1.516386), 96), 0.012, 0.6, { sides: 4 });
      m.box([-1.6, -3, -1.6], [1.6, y0, 1.6], -1);
    } },
    { t: '不回家的火山口', f: "walk_rec.never_return_dp('sq', 40)", d: '方格上 40 步、每步都把原點清零的計數：網高是停在各點、從沒回家的走法數，原點是 0，成了火山口；總數 5.69×10²³，占 4⁴⁰ 的 47%。', hue: 0.02, build: (m, h) => {
      const N = 40, F = neverReturnDp('sq', N)[1], Rc = 14, s = 2.25 / Rc, ok = (x, y) => x * x + y * y <= Rc * Rc && (x + y + N) % 2 === 0;
      let vm = 0; for (let x = -Rc; x <= Rc; x++) for (let y = -Rc; y <= Rc; y++) if (ok(x, y)) vm = max(vm, F.get(x + ',' + y) || 0);
      const at = (x, y) => { const v = (F.get(x + ',' + y) || 0) / vm; return [x * s, -2.35 + 4.9 * v, y * s, v]; };
      for (const sg of [1, -1]) for (let c = -2 * Rc; c <= 2 * Rc; c += 2) {
        const pts = []; for (let x = -Rc; x <= Rc; x++) { const y = sg * (x - c); if (ok(x, y)) pts.push(at(x, y)); }
        if (pts.length > 1) { m.line(pts.map((p) => p.slice(0, 3)), 0.016, 1.1, { sides: 4, us: pts.map((p) => p[3]), hf: (u) => h + 0.16 * (1 - u) }); }
      }
      for (let x = -Rc; x <= Rc; x++) for (let y = -Rc; y <= Rc; y++) if (ok(x, y)) { const p = at(x, y); m.U = p[3]; m.H = h + 0.16 * (1 - p[3]); oct(m, p, 0.03, 1.5); }
      m.H = h + 0.5; m.U = 0; m.line([[0, -2.85, 0], [0, -2.35, 0]], 0.05, 1.6, { sides: 8, cap: true });
      disc(m, 2.3, -3, -2.85, -0.5);
    } },
    { t: '三維的足跡', f: "walk_rec.trail('sc', 800, seed)", d: '簡單立方格子上 800 步的漫步，沿它最長的方向立起；每個走過的格點一塊瓷方塊，重複走過的較大；長期只有約 1/1.516 ≈ 66% 的步踏上新格點。', md: 2, hue: 0.2, build: (m, h) => {
      const n = 800, T = trail('sc', n), mu = [0, 1, 2].map((q) => T.reduce((a, p) => a + p[q], 0) / T.length);
      // turned so that the walk's longest direction (its covariance's top eigenvector, by power iteration) stands upright
      const C = [0, 1, 2].map((a) => [0, 1, 2].map((b) => T.reduce((t, p) => t + (p[a] - mu[a]) * (p[b] - mu[b]), 0)));
      let v = [1, 1, 1];
      for (let it = 0; it < 60; it++) { const w = C.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]), l = hypot(...w); v = w.map((x) => x / l); }
      const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], ea0 = cr(v, abs(v[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]), ea = ea0.map((x) => x / hypot(...ea0)), eb = cr(v, ea);
      const W = (d) => [d[0] * ea[0] + d[1] * ea[1] + d[2] * ea[2], d[0] * v[0] + d[1] * v[1] + d[2] * v[2], d[0] * eb[0] + d[1] * eb[1] + d[2] * eb[2]];
      const Q = T.map((p) => W(p.map((x, q) => x - mu[q]))), ylo = Math.min(...Q.map((q) => q[1])), yhi = Math.max(...Q.map((q) => q[1]));
      const s = Math.min(2.15 / (0.6 + Math.max(...Q.map((q) => hypot(q[0], q[2])))), 5.3 / (yhi - ylo + 1)), ym = (ylo + yhi) / 2;
      const P = (k) => [Q[k][0] * s, (Q[k][1] - ym) * s + 0.15, Q[k][2] * s], AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(W), seen = new Map();
      T.forEach((p, k) => { const key = p.join(); if (!seen.has(key)) seen.set(key, [k, 0]); seen.get(key)[1]++; });
      for (const [k, cnt] of seen.values()) {
        const c = P(k), e = (0.24 + 0.05 * min(cnt - 1, 3)) * s, corner = (i, j, l) => c.map((x, q) => x + e * (i * AX[0][q] + j * AX[1][q] + l * AX[2][q]));
        m.U = k / n;
        for (const sg of [-1, 1]) {
          m.quad4(corner(sg, -1, -1), corner(sg, 1, -1), corner(sg, 1, 1), corner(sg, -1, 1), -0.5);
          m.quad4(corner(-1, sg, -1), corner(1, sg, -1), corner(1, sg, 1), corner(-1, sg, 1), -0.5);
          m.quad4(corner(-1, -1, sg), corner(1, -1, sg), corner(1, 1, sg), corner(-1, 1, sg), -0.5);
        }
      }
      for (let k = 0; k < n; k++) { m.H = h + 0.25 * k / n; m.line([P(k), P(k + 1)], 0.1 * s, 1.3, { sides: 4, u0: k / n, u1: (k + 1) / n }); }
      m.U = 0; m.H = h; m.bead(P(0), 0.1, 1.9); m.U = 1; m.H = h + 0.25; m.bead(P(n), 0.1, 1.9);
      m.H = h; m.line(xRing(2.2, -2.9), 0.04, -0.5, { sides: 8 });
    } },
  ];
})());
