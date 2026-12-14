// walk017 exhibits, part e: walk_eps, rnt, rt_vicsek, rt_trap (ten functions from combkit's copies of walk017's modules, ported and drawn)
X017.push(...(() => {
  const gauss = () => sqrt(-2 * Math.log(1 - rnd())) * cos(TAU * rnd());
  const expo = (scale) => -Math.log(1 - rnd()) * scale;

  // ---------------------------------------------------------------- walk_eps (chapter 12: the epsilon expansion)
  // walk_eps.AB / beta / fixed_point: dr/dl = 2r + Au/(1+r), du/dl = eps u - Bu²/(1+r)², A = 4(n+2), B = 4(n+8), and the
  // Wilson-Fisher point r* = -A eps/(2B + A eps), u* = 4B eps/(2B + A eps)²
  const AB = (n = 1) => [4 * (n + 2), 4 * (n + 8)];
  const beta = (r, u, eps, n = 1) => { const [A, B] = AB(n); return [2 * r + A * u / (1 + r), eps * u - B * u * u / (1 + r) ** 2]; };
  const fixedPoint = (eps, n = 1) => { const [A, B] = AB(n), den = 2 * B + A * eps; return [-A * eps / den, 4 * B * eps / den ** 2]; };
  const rk4 = (r, u, h, eps, n) => {
    const [a1, b1] = beta(r, u, eps, n), [a2, b2] = beta(r + h / 2 * a1, u + h / 2 * b1, eps, n), [a3, b3] = beta(r + h / 2 * a2, u + h / 2 * b2, eps, n), [a4, b4] = beta(r + h * a3, u + h * b3, eps, n);
    return [r + h / 6 * (a1 + 2 * a2 + 2 * a3 + a4), u + h / 6 * (b1 + 2 * b2 + 2 * b3 + b4)];
  };
  // walk_eps.flow_line: one flow line in the (r, u) plane until it leaves the box, npts points evenly in l (RK4 with h = 0.002,
  // the exit by bisection, cubic Hermite in between, in place of solve_ivp's events and dense output)
  const flowLine = (r0, u0, eps = 1, n = 1, lmax = 10, npts = 40, box = [-0.45, 0.45, -0.001, 0.06]) => {
    const ev = ([r, u]) => min(r - box[0], box[1] - r, u - box[2], box[3] - u), h = 0.002, L = [0], Y = [[r0, u0]];
    let y = Y[0], l = 0;
    while (l < lmax - 1e-12) {
      const hh = min(h, lmax - l), y2 = rk4(y[0], y[1], hh, eps, n);
      if (ev(y2) <= 0) {
        let a = 0, b = hh;
        for (let k = 0; k < 50; k++) { const c = (a + b) / 2; if (ev(rk4(y[0], y[1], c, eps, n)) > 0) a = c; else b = c; }
        L.push(l + b); Y.push(rk4(y[0], y[1], b, eps, n)); break;
      }
      l += hh; y = y2; L.push(l); Y.push(y);
    }
    const end = L[L.length - 1], out = [];
    for (let q = 0; q < npts; q++) {
      const lq = end * q / (npts - 1); let k = min(floor(lq / h), L.length - 2);
      while (k > 0 && L[k] > lq) k--; while (k < L.length - 2 && L[k + 1] < lq) k++;
      const dl = L[k + 1] - L[k], s = dl > 0 ? clamp((lq - L[k]) / dl, 0, 1) : 0, A = Y[k], B = Y[k + 1], dA = beta(A[0], A[1], eps, n), dB = beta(B[0], B[1], eps, n);
      const s2 = s * s, s3 = s2 * s, h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = 3 * s2 - 2 * s3, h11 = s3 - s2;
      out.push([0, 1].map((i) => h00 * A[i] + h10 * dl * dA[i] + h01 * B[i] + h11 * dl * dB[i]));
    }
    out.end = end;   // the l it stopped at (the points are evenly spaced in l from 0 to it)
    return out;
  };
  // walk_eps.flow_end / r_critical: out through r = +0.5 (1), r = -0.5 (-1) or neither by l = 40 (0); the critical r(0) by bisection
  const flowEnd = (r0, u0, eps = 1, n = 1, lmax = 40) => {
    let y = [r0, u0];
    for (let l = 0; l < lmax; l += 0.005) { y = rk4(y[0], y[1], 0.005, eps, n); if (y[0] >= 0.5) return 1; if (y[0] <= -0.5) return -1; }
    return 0;
  };
  const rCritical = (u0, eps = 1, n = 1) => {
    const lin = -AB(n)[0] * u0 / (2 - eps);
    let lo = max(-0.45, 1.5 * lin - 1e-3), hi = u0 < 0.01 ? min(0.05, 0.5 * lin + 1e-3) : 0.05;
    for (let k = 0; k < 36; k++) { const mid = (lo + hi) / 2; if (flowEnd(mid, u0, eps, n) > 0) hi = mid; else lo = mid; }
    return (lo + hi) / 2;
  };
  // walk_eps.matchings / ring_sizes: every pairing of the 2n shell legs (fragment i has legs 2i, 2i + 1), (2n - 1)!! of them,
  // and the sizes of the rings each pairing closes the fragments into, largest first
  const matchingsOf = (legs) => {
    if (!legs.length) return [[]];
    const o = [];
    for (let i = 1; i < legs.length; i++) for (const m of matchingsOf([...legs.slice(1, i), ...legs.slice(i + 1)])) o.push([[legs[0], legs[i]], ...m]);
    return o;
  };
  const matchings = (n) => matchingsOf([...Array(2 * n).keys()]);
  const ringSizes = (m, n) => {
    const par = [...Array(n).keys()], find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    for (const [a, b] of m) { const ra = find(a >> 1), rb = find(b >> 1); if (ra !== rb) par[ra] = rb; }
    const c = new Map(); for (let i = 0; i < n; i++) c.set(find(i), (c.get(find(i)) || 0) + 1);
    return [...c.values()].sort((a, b) => b - a);
  };
  // walk_eps.toy_H / toy_A / toy_Heff / toy_Z: one inner variable s, one shell variable S'; Z as the double integral of e^-H
  // and as A times the integral of e^-H' (Simpson's rule in place of scipy's dblquad and quad)
  const toyH = (s, Sp, r, u) => 0.5 * r * s * s + u * s ** 4 + 0.5 * (r + 1) * Sp * Sp + 6 * u * s * s * Sp * Sp;
  const toyA = (r) => sqrt(2 * PI / (r + 1));
  const toyHeff = (s, r, u) => 0.5 * r * s * s + u * s ** 4 + 0.5 * Math.log1p(12 * u * s * s / (r + 1));
  const simpson = (f, a, b, n) => { const h = (b - a) / n; let t = f(a) + f(b); for (let i = 1; i < n; i++) t += (i % 2 ? 4 : 2) * f(a + i * h); return t * h / 3; };
  const toyZ = (r, u) => [simpson((s) => simpson((Sp) => exp(-toyH(s, Sp, r, u)), -12, 12, 400), -12, 12, 400), toyA(r) * simpson((s) => exp(-toyHeff(s, r, u)), -30, 30, 3000)];

  // ---------------------------------------------------------------- rnt (run-and-tumble particles, arXiv:2012.02900)
  const BASE = { w: 1, k: 1, alpha: 2, D: 0.2 };
  // rnt._ou_step: the exact OU step of length h with sigma fixed
  const ouStep = (x, s, h, z, w, k, D) => x * exp(-k * h) + s * w * (k === 0 ? h : -Math.expm1(-k * h) / k) + sqrt(max(k === 0 ? 2 * D * h : D * -Math.expm1(-2 * k * h) / k, 0)) * z;
  // rnt.trajectory: one particle, exact OU steps with a tumble at a uniform moment of the step (probability 1 - e^{-alpha dt/2}),
  // and the log-likelihood ratio S(t) summed along it (midpoint force); rnd() in place of numpy's generator
  const trajectory = (T = 8, dt = 0.01, x0 = 0, sigma0 = 1, p = BASE) => {
    const { w, k, alpha: a, D } = p, n = round(T / dt), t = [0], xs = [x0], ss = [sigma0], Ss = [0], pflip = -Math.expm1(-a * dt / 2);
    let x = x0, s = sigma0, S = 0;
    for (let i = 0; i < n; i++) {
      const flip = rnd() < pflip, u = flip ? dt * rnd() : dt, x1 = ouStep(x, s, u, gauss(), w, k, D);
      if (D > 0) S += (x1 - x) * (s * w - k * (x1 + x) / 2) / D;
      if (flip) s = -s;
      const x2 = ouStep(x1, s, dt - u, gauss(), w, k, D);
      if (D > 0) S += (x2 - x1) * (s * w - k * (x2 + x1) / 2) / D;
      x = x2; t.push((i + 1) * dt); xs.push(x); ss.push(s); Ss.push(S);
    }
    return { t, x: xs, s: ss, S: Ss };
  };
  // rnt.p_stat_d0 / p_phi_d0 (G.4): D = 0, P(x) = k G(1/2 + a)/(sqrt(pi) w G(a)) (1 - (kx/w)²)^{a - 1}, a = alpha/2k; the
  // right-movers' share (w + kx)/2w (lgamma by Lanczos)
  const LZ = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  const lgamma = (x) => { x -= 1; let s = LZ[0]; for (let i = 1; i < 9; i++) s += LZ[i] / (x + i); const t = x + 7.5; return 0.5 * Math.log(TAU) + (x + 0.5) * Math.log(t) - t + Math.log(s); };
  const pStatD0 = (x, w, k, alpha) => { const a = alpha / (2 * k), C = k * exp(lgamma(0.5 + a) - lgamma(a)) / (sqrt(PI) * w), u = 1 - (k * x / w) ** 2; return u > 0 ? C * abs(u) ** (a - 1) : 0; };
  const pPhiD0 = (x, w, k, alpha) => pStatD0(x, w, k, alpha) * (w + k * x) / (2 * w);
  // rnt.stat_coeff / p_stat_partial: the Hermite series (G.3) of the stationary P(x), only up to n <= N (odd n drop out of 'all')
  const statCoeff = (n, p = BASE) => { const c = p.w / sqrt(p.k * p.D); let v = 1; for (let j = 1; j <= n; j++) v *= c / (j + (j % 2 ? p.alpha / p.k : 0)); return v; };
  const pStatPartial = (x, N, species = 'all', p = BASE) => {
    const y = x * sqrt(p.k / p.D); let h0 = 1, h1 = y, tot = 0;
    for (let n = 0; n <= N; n++) {
      const hn = n === 0 ? 1 : n === 1 ? y : ([h0, h1] = [h1, y * h1 - (n - 1) * h0], h1);
      if (!(species === 'all' && n % 2)) tot += statCoeff(n, p) * hn;
    }
    const val = sqrt(p.k / (2 * PI * p.D)) * exp(-y * y / 2) * tot;
    return species === 'phi' ? val / 2 : val;
  };

  // ---------------------------------------------------------------- rt_vicsek (run-and-tumble + Vicsek alignment)
  // rt_vicsek.RTVicsek / simulate: N swimmers in a periodic L x L box; each step they turn to Arg[(1 - w)e^{i th} + w m] plus noise
  // (m: the mean heading of swimmers nearer than r), start a tumble with probability (1 - w)p0 (a stop of tumble_steps steps,
  // turning to a new heading), then swim v0. Returns the order phi(t) and the late means of phi, of the tumbling share and of
  // the largest cluster's share; each(s, k) sees the state after step k (k = -1 first). rnd() in place of numpy's generator
  const simulate = (w, nSteps = 1500, nAvg = 500, { N = 400, L = 20, r = 1, v0 = 0.15, eta = 0.4, p0 = 0.1, tumble_steps: ts = 4 } = {}, each = null) => {
    const px = new Float64Array(N), py = new Float64Array(N), th = new Float64Array(N), left = new Int32Array(N), from = new Float64Array(N), to = new Float64Array(N);
    for (let i = 0; i < N; i++) { px[i] = rr(0, L); py[i] = rr(0, L); }
    for (let i = 0; i < N; i++) th[i] = rr(-PI, PI);
    const near = (i, j, swimOnly) => { if (swimOnly && (left[i] || left[j])) return false; let dx = px[j] - px[i], dy = py[j] - py[i]; dx -= L * round(dx / L); dy -= L * round(dy / L); return dx * dx + dy * dy < r * r; };
    const order = () => { let c = 0, s = 0; for (let i = 0; i < N; i++) { c += cos(th[i]); s += sin(th[i]); } return hypot(c, s) / N; };
    const clusters = () => {
      const par = [...Array(N).keys()], find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (near(i, j, false)) { const a = find(i), b = find(j); if (a !== b) par[a] = b; }
      const c = new Array(N).fill(0); for (let i = 0; i < N; i++) c[find(i)]++;
      return c.filter((v) => v).sort((a, b) => b - a);
    };
    const step = () => {
      const swim = Array.from(left, (v) => v === 0), mc = new Float64Array(N), ms = new Float64Array(N), cnt = new Float64Array(N);
      if (w > 0) for (let i = 0; i < N; i++) for (let j = i; j < N; j++) if (near(i, j, true)) { mc[i] += cos(th[j]); ms[i] += sin(th[j]); cnt[i]++; if (j > i) { mc[j] += cos(th[i]); ms[j] += sin(th[i]); cnt[j]++; } }
      for (let i = 0; i < N; i++) {
        const c = w > 0 ? (1 - w) * cos(th[i]) + w * mc[i] / max(cnt[i], 1) : cos(th[i]), s = w > 0 ? (1 - w) * sin(th[i]) + w * ms[i] / max(cnt[i], 1) : sin(th[i]);
        const nw = atan2(s, c) + eta * (rnd() - 0.5); if (swim[i]) th[i] = nw;
      }
      for (let i = 0; i < N; i++) if (!swim[i]) { const fr = 1 - (left[i] - 1) / ts, d = ((to[i] - from[i] + PI) % TAU + TAU) % TAU - PI; th[i] = from[i] + fr * d; left[i]--; }
      const start = swim.map((sw) => sw && rnd() < (1 - w) * p0);
      for (let i = 0; i < N; i++) if (start[i]) { const tg = rr(-PI, PI); if (ts === 0) th[i] = tg; else { from[i] = th[i]; to[i] = tg; left[i] = ts; } }
      for (let i = 0; i < N; i++) if (!left[i]) { px[i] = ((px[i] + v0 * cos(th[i])) % L + L) % L; py[i] = ((py[i] + v0 * sin(th[i])) % L + L) % L; }
    };
    const st = { px, py, th, left, N, L }, phi = [], big = [], tf = [];
    if (each) each(st, -1);
    for (let k = 0; k < nSteps; k++) {
      step(); phi.push(order());
      if (k >= nSteps - nAvg) { tf.push(left.reduce((a, v) => a + (v > 0), 0) / N); if (k % 25 === 0) big.push(clusters()[0] / N); }
      if (each) each(st, k);
    }
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    return [phi, mean(phi.slice(-nAvg)), mean(tf), mean(big)];
  };

  // ---------------------------------------------------------------- rt_trap (run-and-tumble among traps, arXiv:2303.03078)
  const lam = (alpha = 1, v = 1, gamma = 1) => v / sqrt(gamma * (alpha + gamma));
  // rt_trap.tau_semi (53): the mean capture time with traps beyond |x| = a
  const tauSemi = (alpha = 1, v = 1, gamma = 1, a = 1) => 1 / gamma + alpha * a * a / (2 * v * v) + a / v * sqrt((alpha + gamma) / gamma);
  // combkit/data/rt_trap_sage.json (Sage): tau_semi at the defaults = 9/4; A, B of (74)(75)
  const SAGE = { tauSemi: 9 / 4, A: 0.14117, B: 2.0543 };
  // I0, I1 times e^-z by their power series (z stays below 10 here), in place of scipy.special.i0e / i1e
  const besselIe = (nu, z) => { const q = z * z / 4; let t = nu ? z / 2 : 1, s = t; for (let k = 1; k < 80 && t > s * 1e-17; k++) { t *= q / (k * (k + nu)); s += t; } return s * exp(-z); };
  // rt_trap.ballistic_weight / p_active (17): never tumbled nor caught, two deltas at x = +-vt of weight e^{-(gamma + alpha/2)t}/2
  // each; the rest, e^{-gamma t} times the free run-and-tumble density in Bessel functions
  const ballisticWeight = (t, alpha = 1, gamma = 1) => 0.5 * exp(-(gamma + alpha / 2) * t);
  const pActive = (x, t, alpha = 1, v = 1, gamma = 1) => {
    if (!(abs(x) < v * t)) return 0;
    const dl = sqrt(v * v * t * t - x * x), z = alpha * dl / (2 * v), r = dl > 1e-12 ? besselIe(1, z) / dl : alpha / (4 * v);
    return 0.5 * exp(-(gamma + alpha / 2) * t + z) * (alpha / (2 * v) * besselIe(0, z) + alpha * t / 2 * r);
  };
  // rt_trap.trajectory / swarm: event-driven, from x = 0 in a random direction; tumbles (rate alpha/2 of turning), crossing the
  // zone's edges and capture (rate gamma where a <= |x| < b) each on their own exponential clock. rnd() in place of numpy's generator
  const gammaAt = (x, s, gamma, a, b) => { const y = abs(x + s * 1e-12); return y >= a && (b == null || y < b) ? gamma : 0; };
  const trapTrajectory = (alpha = 1, v = 1, gamma = 1, a = 0, b = null, tmax = 20) => {
    let x = 0, t = 0, s = rnd() < 0.5 ? -1 : 1;
    const ts = [0], xs = [0], ss = [s], bounds = [...new Set([a, -a, ...(b != null ? [b, -b] : [])].filter((q) => q !== 0))].sort((p, q) => p - q);
    for (;;) {
      const g = gammaAt(x, s, gamma, a, b), tf = expo(2 / alpha), tg = g > 0 ? expo(1 / g) : Infinity;
      let tb = Infinity;
      for (const bb of bounds) { const d = (bb - x) * s; if (d > 1e-12) tb = min(tb, d / v); }
      const dtm = min(tf, tg, tb, tmax - t);
      x += s * v * dtm; t += dtm;
      if (dtm === tg) { ts.push(t); xs.push(x); ss.push(s); return [ts, xs, ss, true]; }
      if (t >= tmax - 1e-12) { ts.push(t); xs.push(x); ss.push(s); return [ts, xs, ss, false]; }
      if (dtm === tf) s = -s;
      ts.push(t); xs.push(x); ss.push(s);
    }
  };
  const swarm = (n, tmax, alpha = 1, v = 1, gamma = 1, a = 0, b = null) => Array.from({ length: n }, () => trapTrajectory(alpha, v, gamma, a, b, tmax));
  // rt_trap.lattice_solve / phi_curve: the exact transport lattice (dx = v dt: each step P_R moves one cell right, P_L one left,
  // then tumbling and capture by their exact exponentials); phi = -dS/dt, the capture-time density
  const latticeSolve = (alpha = 1, v = 1, gammaFn = null, T = 10, dt = 0.005) => {
    const dx = v * dt, nx = round((v * T + 5 * dx) / dx), M = 2 * nx + 1, x = Float64Array.from({ length: M }, (_, i) => (i - nx) * dx);
    const keep = x.map((q) => exp(-(gammaFn ? gammaFn(q) : 0) * dt)), ms = (1 + exp(-alpha * dt)) / 2, mf = (1 - exp(-alpha * dt)) / 2;
    let R = new Float64Array(M), Lp = new Float64Array(M);
    const B = new Float64Array(M), nT = round(T / dt), surv = [1], msd = [0];
    R[nx] = Lp[nx] = 0.5;
    for (let k = 1; k <= nT; k++) {
      R.copyWithin(1, 0, M - 1); R[0] = 0; Lp.copyWithin(0, 1); Lp[M - 1] = 0;
      let S = 0, X2 = 0;
      for (let i = 0; i < M; i++) {
        const r = ms * R[i] + mf * Lp[i], l = mf * R[i] + ms * Lp[i];
        B[i] += (1 - keep[i]) * (r + l); R[i] = r * keep[i]; Lp[i] = l * keep[i]; S += R[i] + Lp[i]; X2 += x[i] * x[i] * (R[i] + Lp[i] + B[i]);
      }
      surv.push(S); msd.push(X2);
    }
    const phi = surv.slice(1).map((s, k) => -(s - surv[k]) / dt);
    return { surv, phi, tMid: phi.map((_, k) => k * dt + dt / 2), msd, dx };
  };
  const phiCurve = (kind = 'finite', T = 10, dt = 0.002, alpha = 1, v = 1, gamma = 1, a = lam(alpha, v, gamma), b = 4 * lam(alpha, v, gamma)) => {
    const gf = kind === 'inf' ? () => gamma : kind === 'semi' ? (x) => (abs(x) >= a ? gamma : 0) : (x) => (abs(x) >= a && abs(x) < b ? gamma : 0);
    const lat = latticeSolve(alpha, v, gf, T, dt);
    return [lat.tMid, lat.phi];
  };

  const disc = (m, r, y0, y1, aux, n = 48) => m.line([[0, y0, 0], [0, y1, 0]], r, aux, { sides: n, cap: true });
  return [
    // walk_eps.flow_line: the critical flow lines from u0 = 0.002 and 0.04 (FLOW_U0), and lines started delta off them, with l going
    // up: all climb to the Wilson-Fisher point and peel off at a height ~ ln(1/delta)/lambda_r
    { t: '重整化之樹', f: 'walk_eps.flow_line(r_c(u0) + δ, u0, eps=1.0)', d: '(r, u) 平面的重整化流，往上是 ℓ：從臨界值 r_c 偏 δ = ±10⁻¹…10⁻⁶ 出發，先流向威爾森–費雪點 (−1/7, 1/49)，δ 越小待越久，在 ℓ ≈ ln(1/δ)/1.9 分向兩邊。', hue: 0.56, front: 0, build: (m, h) => {
      const eps = 1, lmax = 8, X = (r) => r / 0.45 * 2.05, Z = (u) => (u - 0.03) / 0.03 * 0.95, Y = (l) => -2.75 + l / lmax * 5.6, [rs, us] = fixedPoint(eps);
      m.box([X(-0.45) - 0.05, -2.95, Z(0) - 0.05], [X(0.45) + 0.05, -2.85, Z(0.06) + 0.05], -1);
      m.H = h + 0.45; m.line([[X(-0.45), -2.84, Z(0)], [X(0.45), -2.84, Z(0)], [X(0.45), -2.84, Z(0.06)], [X(-0.45), -2.84, Z(0.06)], [X(-0.45), -2.84, Z(0)]], 0.015, 0.5, { sides: 4 });
      for (const u0 of [0.002, 0.04]) {
        const rc = rCritical(u0, eps);
        for (const d of [0, 1e-1, -1e-1, 1e-2, -1e-2, 1e-3, -1e-3, 1e-4, -1e-4, 1e-5, -1e-5, 1e-6, -1e-6]) {
          const P = flowLine(rc + d, u0, eps, 1, lmax, d ? 48 : 64), lv = d ? -Math.log10(abs(d)) : 7;
          m.H = h + (d > 0 ? 0.06 : d < 0 ? -0.06 : 0) + 0.02 * lv * Math.sign(d);
          m.line(P.map(([r, u], q) => [X(r), Y(P.end * q / (P.length - 1)), Z(u)]), d ? 0.02 : 0.045, d ? 0.85 : 1.5, { sides: d ? 4 : 6 });
          if (!d) { m.U = 0; m.bead([X(rc), -2.8, Z(u0)], 0.09, 1.6); }
        }
      }
      // the two fixed points are vertical lines in (r, u, l): Gaussian (0, 0) in porcelain, Wilson-Fisher glowing
      m.line([[X(0), -2.84, Z(0)], [X(0), 2.9, Z(0)]], 0.03, -0.5, { sides: 6 }); m.bead([X(0), 2.9, Z(0)], 0.08, -0.5);
      m.H = h + 0.5; m.line([[X(rs), -2.84, Z(us)], [X(rs), 2.9, Z(us)]], 0.012, 0.7, { sides: 4 }); m.U = 1; m.bead([X(rs), 2.9, Z(us)], 0.1, 1.8);
    } },

    // rnt.trajectory: one particle in the trap V = kx²/2, as a screw: time up, the position x out from the axis (x = 0 at radius
    // 1.2), and the entropy S(t) it has produced as the angle round it (1.25 turns for the mean (10/3) x 8); red while it runs
    // right (sigma = +1), blue while it runs left, beads where it tumbles. The porcelain thread is x = 0 at the mean rate
    { t: '熵的螺旋', f: 'rnt.trajectory(T=8, dt=0.01)  # w=k=1, α=2', d: '簡諧阱裡的跑-轉粒子：往上是時間，離軸遠近是位置 x，繞軸的角度是沿路累加的熵 S(t)。紅色往右跑、藍色往左；白線是平均熵產生率 αw²/(D(k+α)) = 10/3。', hue: 0, md: 2, build: (m, h) => {
      const T = 8, tr = trajectory(T, 0.01), n = tr.t.length - 1, Sd = BASE.alpha * BASE.w ** 2 / (BASE.D * (BASE.k + BASE.alpha)), BL = h + 0.33;
      const at = (t, x, S, e = 0) => { const a = TAU * 1.25 * S / (Sd * T), r = clamp(1.2 + 0.7 * x, 0.08, 2.3) + e; return [cos(a) * r, -2.7 + 5.5 * t / T, sin(a) * r]; };
      const P = tr.t.map((t, i) => at(t, tr.x[i], tr.S[i])), sg = (u) => tr.s[min(n, round(u * n))];
      const keep = P.map((_, i) => i).filter((i) => i % 2 === 0 || i === n || tr.s[i] !== tr.s[i - 1]);
      m.line(keep.map((i) => P[i]), 0.034, 1.3, { sides: 5, us: keep.map((i) => i / n), hf: (u) => (sg(u) > 0 ? h : BL) });
      for (let i = 1; i <= n; i++) if (tr.s[i] !== tr.s[i - 1]) { m.U = i / n; m.H = tr.s[i] > 0 ? h : BL; m.bead(P[i], 0.08, 1.8); }
      m.U = 0; m.H = h; m.bead(P[0], 0.11, 2);
      // the mean, x = 0 turning at 10/3; the walls x = +-xi (= w/k) it could not pass if D were 0, as rings at the bottom and top
      m.line(Array.from({ length: 121 }, (_, q) => at(T * q / 120, 0, Sd * T * q / 120)), 0.014, -0.5, { sides: 4 });
      m.H = h + 0.6; for (const x of [-1, 1]) for (const y of [-2.85, 2.9]) m.line(xRing(1.2 + 0.7 * x, y), 0.012, 0.5, { sides: 3 });
      disc(m, 0.5, -3, -2.85, -1, 24); m.line(xRing(1.2, -2.9), 0.04, -0.5, { sides: 6 });
    } },

    // walk_eps.toy_Z(0.2, 0.01): the landscape e^{-H(s, S')} of the two-variable toy; across it, slices along the shell variable S';
    // above, what each slice integrates to, A e^{-H'(s)}: integrating S' out leaves a function of s alone
    { t: '積掉殼層', f: 'walk_eps.toy_Z(0.2, 0.01)', d: '玩具模型 e^{−ℋ(s, S′)} 的地形，光線是沿殼層變數 S′ 的切片；上方是每片積分後的 A·e^{−ℋ′(s)}。兩種積分都得 Z = 9.0517 = 2.2882 × 3.9558。', hue: 0.3, build: (m, h) => {
      const r = 0.2, u = 0.01, [, Z1] = toyZ(r, u), A = toyA(r), X = (s) => s * 0.43, Zc = (Sp) => Sp * 0.34, Y0 = -2.55, Hs = 2.45;
      const E = (s, Sp) => exp(-toyH(s, Sp, r, u)), NS = 80, NP = 36, G = [];
      for (let i = 0; i <= NS; i++) { const s = -5 + 10 * i / NS, row = []; for (let j = 0; j <= NP; j++) { const Sp = -3 + 6 * j / NP, e = E(s, Sp); m.U = e; row.push(m.v(X(s), Y0 + Hs * e, Zc(Sp), -0.25)); } G.push(row); }
      for (let i = 0; i < NS; i++) for (let j = 0; j < NP; j++) m.quad(G[i][j], G[i][j + 1], G[i + 1][j + 1], G[i + 1][j]);
      m.box([X(-5) - 0.04, -2.8, Zc(-3) - 0.04], [X(5) + 0.04, Y0 - 0.02, Zc(3) + 0.04], -1);
      const Yc = (s) => 0.25 + 2.5 * exp(-toyHeff(s, r, u));   // A e^{-H'(s)} over A
      for (let s = -4; s <= 4; s++) {
        m.H = h + 0.03 * s; m.U = 0.5 + s / 10;
        m.line(Array.from({ length: 49 }, (_, j) => { const Sp = -3 + 6 * j / 48; return [X(s), Y0 + Hs * E(s, Sp) + 0.03, Zc(Sp)]; }), 0.022, 1.2, { sides: 4, u0: m.U, u1: m.U });
        m.line([[X(s), Y0 + Hs * E(s, 0) + 0.05, 0], [X(s), Yc(s), 0]], 0.008, 0.45, { sides: 3, u0: m.U, u1: m.U });
        m.bead([X(s), Yc(s), 0], 0.065, 1.7);
      }
      // the curve, on a porcelain fin whose area is Z / A
      const C = Array.from({ length: 101 }, (_, q) => -5 + q / 10), top = [], bot = [];
      for (const s of C) { m.U = (s + 5) / 10; top.push(m.v(X(s), Yc(s), 0, -0.5)); bot.push(m.v(X(s), 0.25, 0, -0.5)); }
      for (let q = 0; q < 100; q++) m.quad(bot[q], bot[q + 1], top[q + 1], top[q]);
      m.H = h + 0.12; m.line(C.map((s) => [X(s), Yc(s) + 0.02, 0]), 0.032, 1.4, { sides: 6 });
      m.line([[X(-5), 0.23, 0], [X(5), 0.23, 0]], 0.02, -0.5, { sides: 4 });
      if (!(Z1 > 9)) throw new Error('toy_Z');
    } },

    // rt_trap.p_active(x, t, alpha=2, v=1, gamma=0.25): the light cone |x| < vt, time going up to t = 4, as a lens as thick as
    // the density still moving (contour lines of it on the faces); on its rims the two ballistic fronts, as thick as their
    // weight e^{-(gamma + alpha/2)t}/2
    { t: '光錐', f: 'rt_trap.p_active(x, t, alpha=2, v=1, gamma=0.25)', d: '|x| < vt 的光錐，時間往上：厚度是還在動的密度 P(x, t)，即 e^{−γt} 乘自由跑-轉的 Bessel 解；兩緣是從沒翻滾的兩道波前，粗細是權重 e^{−(γ+α/2)t}/2。', hue: 0.12, build: (m, h) => {
      const al = 2, v = 1, g = 0.25, T = 4, NT = 60, NX = 36, X = (x) => x * 0.535, Y = (t) => -2.72 + 5.45 * t / T, th = 2.6;
      const tt = (i) => T * (0.004 + 0.996 * (i / NT) ** 1.25), F = [], Bk = [];
      for (let i = 0; i <= NT; i++) {
        const t = tt(i), fr = [], bk = [];
        for (let j = 0; j <= NX; j++) { const x = v * t * (2 * j / NX - 1) * 0.9999, p = pActive(x, t, al, v, g); m.U = p * 2; fr.push(m.v(X(x), Y(t), p * th, -0.25)); bk.push(m.v(X(x), Y(t), -p * th, -0.25)); }
        F.push(fr); Bk.push(bk);
      }
      for (let i = 0; i < NT; i++) for (let j = 0; j < NX; j++) { m.quad(F[i][j], F[i + 1][j], F[i + 1][j + 1], F[i][j + 1]); m.quad(Bk[i][j], Bk[i][j + 1], Bk[i + 1][j + 1], Bk[i + 1][j]); }
      // the rims, porcelain: along both edges of the cone and across the top
      const rim = (pts) => { const a = pts.map(([x, y, z]) => m.v(x, y, z, -0.5)), b = pts.map(([x, y, z]) => m.v(x, y, -z, -0.5)); for (let q = 0; q + 1 < pts.length; q++) m.quad(a[q], a[q + 1], b[q + 1], b[q]); };
      for (const sg of [-1, 1]) rim(Array.from({ length: NT + 1 }, (_, i) => { const t = tt(i), x = sg * v * t * 0.9999; return [X(x), Y(t), pActive(x, t, al, v, g) * th]; }));
      rim(Array.from({ length: NX + 1 }, (_, j) => { const x = v * T * (2 * j / NX - 1) * 0.9999; return [X(x), Y(T), pActive(x, T, al, v, g) * th]; }));
      // profiles of P(x, t) across both faces at t = 0.5, 1, 2, 3
      for (const t of [0.5, 1, 2, 3]) for (const sg of [1, -1]) { m.U = t / T; m.H = h + 0.5; m.line(Array.from({ length: 41 }, (_, j) => { const x = v * t * (2 * j / 40 - 1) * 0.9999; return [X(x), Y(t), sg * (pActive(x, t, al, v, g) * th + 0.012)]; }), 0.016, 1.1, { sides: 4, u0: t / T, u1: t / T }); }
      // the fronts, just outside the rims
      for (const sg of [-1, 1]) {
        const ts = Array.from({ length: 61 }, (_, q) => T * q / 60), wr = (t) => 0.02 + 0.34 * ballisticWeight(t, al, g);
        m.H = h; m.line(ts.map((t) => [X(sg * v * t) + sg * (wr(t) + 0.02), Y(t), 0]), (k) => wr(ts[k]), 1.6, { sides: 8, us: ts.map((t) => t / T) });
      }
      m.U = 0; m.H = h; m.bead([0, Y(0) - 0.02, 0], 0.2, 2);
      disc(m, 0.55, -3, -2.86, -1, 32);
    } },

    // walk_eps.matchings(3): the 15 ways to pair the six shell legs of three quartic fragments, as medallions: at the top the one
    // that closes every fragment on itself (1, 1, 1), then the 6 of type (2, 1), at the bottom the 8 triangles (3,);
    // each loop's colour is its ring's size
    { t: '十五種配對', f: 'walk_eps.matchings(3)', d: '三個四次片段的六條殼層腳，全部 5!! = 15 種配對：頂上 1 種各自成環 (1,1,1)，中層 6 種 (2,1)，底層 8 種三角環 (3)。顏色是環的大小。', hue: 0.75, build: (m, h) => {
      const n = 3, M = matchings(n), tiers = { '1,1,1': [], '2,1': [], '3': [] };
      for (const mm of M) tiers[ringSizes(mm, n).join()].push(mm);
      const leg = (l) => PI / 2 + (l >> 1) * TAU / 3 + (l & 1 ? 0.4 : -0.4);
      const medal = (mm, C, ph, u, S) => {
        const e1 = [-sin(ph), 0, cos(ph)], P = (a, rad) => [C[0] + e1[0] * rad * S * cos(a), C[1] + rad * S * sin(a), C[2] + e1[2] * rad * S * cos(a)];
        m.U = u; m.line(Array.from({ length: 33 }, (_, q) => P(q / 32 * TAU, 1)), 0.024, -0.5, { sides: 4, u0: u, u1: u });
        for (let i = 0; i < n; i++) {
          const a = PI / 2 + i * TAU / 3, F = P(a, 0.42);
          m.bead(F, 0.085, -0.5);
          for (const l of [2 * i, 2 * i + 1]) m.line([F, P(leg(l), 0.62)], 0.018, -0.5, { sides: 4, u0: u, u1: u });
        }
        // ring sizes per fragment
        const par = [...Array(n).keys()], find = (x) => (par[x] === x ? x : find(par[x]));
        for (const [a, b] of mm) par[find(a >> 1)] = find(b >> 1);
        const size = (i) => [...Array(n).keys()].filter((j) => find(j) === find(i)).length;
        for (const [p, q] of mm) {
          const A = leg(p), B = leg(q), sz = size(p >> 1);
          let d = B - A; while (d > PI) d -= TAU; while (d < -PI) d += TAU;
          const ctrl = (p >> 1) === (q >> 1) ? [A + d / 2, 1.05] : [A + d / 2, 0.08];
          const c0 = [cos(A) * 0.62, sin(A) * 0.62], c1 = [cos(ctrl[0]) * ctrl[1], sin(ctrl[0]) * ctrl[1]], c2 = [cos(B) * 0.62, sin(B) * 0.62];
          const pts = Array.from({ length: 15 }, (_, k) => { const t = k / 14, x = (1 - t) ** 2 * c0[0] + 2 * t * (1 - t) * c1[0] + t * t * c2[0], y = (1 - t) ** 2 * c0[1] + 2 * t * (1 - t) * c1[1] + t * t * c2[1]; return P(atan2(y, x), hypot(x, y)); });
          m.H = h + [0, -0.16, 0, 0.14][sz]; m.line(pts, 0.036, 1.4, { sides: 4, u0: u, u1: u + 0.1 });
        }
      };
      m.line([[0, -2.95, 0], [0, 1.4, 0]], 0.06, -0.5, { sides: 10 });
      disc(m, 0.6, -3, -2.85, -1, 32);
      [['1,1,1', 2.12, 0, 0.76], ['2,1', 0.45, 1.45, 0.7], ['3', -1.55, 1.98, 0.72]].forEach(([k, y, R, S], ti) => {
        const L = tiers[k];
        L.forEach((mm, j) => {
          const ph = R ? (j + 0.5 * ti) / L.length * TAU : -PI / 2, C = [cos(ph) * R, y, sin(ph) * R];
          if (R) m.line([[0, y - 0.95, 0], [C[0], C[1] - S, C[2]]], 0.014, -0.5, { sides: 4 });
          else m.line([[0, 1.4, 0], [0, y - S, 0]], 0.04, -0.5, { sides: 6 });
          medal(mm, C, ph, (ti * 8 + j) / 24, S);
        });
      });
    } },

    // rnt.p_stat_d0 / p_phi_d0 (G.4): the stationary density with D = 0, w = k = 1, for eight alpha from 0.6 to 8, fins through
    // the axis a half turn round; each porcelain fin is P(x) from the wall x = -xi to x = xi (= w/k = 1, the glowing ring), the
    // lines on it the right-movers (orange, piling at x = +1) and the left-movers (blue, at x = -1)
    { t: '鐘、平、U', f: 'rnt.p_stat_d0(x, w=1, k=1, alpha)', d: 'D = 0 的穩態 P(x) ∝ (1 − x²)^{α/2k − 1}，8 片繞軸，α 從 0.6 到 8：U 形、α = 2 全平、再成鐘形；外環是牆 x = ±ξ。橘線往右跑、藍線往左跑。', hue: 0.5, md: 1, build: (m, h) => {
      const AL = [0.6, 0.9, 1.4, 2, 2.8, 4, 5.6, 8], NQ = 60, Y = (p) => -2.6 + 1.95 * min(p, 2.65), R = 2.2;
      const xs = Array.from({ length: NQ + 1 }, (_, q) => sin(PI / 2 * 0.994 * (2 * q / NQ - 1)));
      AL.forEach((al, j) => {
        const an = j / AL.length * PI, c = cos(an), s = sin(an), P = (x, y) => [c * R * x, y, s * R * x], top = [], bot = [];
        xs.forEach((x) => { const p = pStatD0(x, 1, 1, al); m.U = (Y(p) + 2.6) / 5.2; top.push(m.v(...P(x, Y(p)), -0.5)); m.U = 0; bot.push(m.v(...P(x, -2.6), -0.5)); });
        for (let q = 0; q < NQ; q++) m.quad(bot[q], bot[q + 1], top[q + 1], top[q]);
        for (const [sg, hue] of [[1, 0.9], [-1, 0.33]]) { m.H = hue; m.line(xs.map((x) => P(x, Y(pPhiD0(sg * x, 1, 1, al)) + 0.015)), 0.026, 1.35, { sides: 4 }); }
        if (al === 2) { m.H = h; m.line([P(-0.999, Y(0.5) + 0.05), P(0.999, Y(0.5) + 0.05)], 0.022, 1.7, { sides: 4 }); }
      });
      m.H = h; m.line(xRing(R, -2.6), 0.03, 1.2, { sides: 5 });
      disc(m, 2.36, -3, -2.62, -1, 64);
    } },

    // rt_trap.swarm(24, 4, a=lambda, b=4 lambda): 24 particles from x = 0, each in its own plane through the axis, time going up;
    // traps in the ring a <= |x| < b on the floor. Where a line ends in a bead it was caught; the rest ran on
    { t: '陷阱環', f: 'rt_trap.swarm(24, 4, a=λ, b=4λ)  # α=v=γ=1', d: '24 個跑-轉粒子從中心出發，各佔一片經過軸的平面，時間往上。地上的環帶 λ ≤ |x| < 4λ 是陷阱區，速率 γ 捕獲；線停在光珠處就是被捕，平均捕獲時間發散。', hue: 0.88, build: (m, h) => {
      const L = lam(), a = L, b = 4 * L, n = 24, tmax = 4, S = swarm(n, tmax, 1, 1, 1, a, b), sx = 2.05 / b, XC = 2.33 / sx, Y = (t) => -2.75 + 1.38 * t;
      S.forEach(([ts, xs, , trapped], i) => {
        const th = PI * (i + 0.5) / n, P = (x, t) => [cos(th) * x * sx, Y(t), sin(th) * x * sx], pts = [P(xs[0], ts[0])];
        let out = false;
        for (let k = 1; k < ts.length; k++) {
          if (abs(xs[k]) > XC) { const f = (Math.sign(xs[k]) * XC - xs[k - 1]) / (xs[k] - xs[k - 1]); pts.push(P(Math.sign(xs[k]) * XC, ts[k - 1] + f * (ts[k] - ts[k - 1]))); out = true; break; }
          pts.push(P(xs[k], ts[k]));
        }
        m.H = trapped ? h : h + 0.4; m.line(pts, 0.03, trapped ? 1.25 : 0.8, { sides: 4, u0: 0, u1: ts[ts.length - 1] / tmax });
        m.U = 1; if (trapped && !out) m.bead(pts[pts.length - 1], 0.085, 1.9); else m.bead(pts[pts.length - 1], 0.04, 0.7);
      });
      // the floor: a stone disc, the trap ring in porcelain between glowing circles, faint walls at |x| = a and b
      disc(m, 2.38, -3, -2.86, -1, 64);
      const ann = (r0, r1, y, aux) => { const A = [], B = []; for (let q = 0; q <= 64; q++) { const an = q / 64 * TAU; A.push(m.v(cos(an) * r0, y, sin(an) * r0, aux)); B.push(m.v(cos(an) * r1, y, sin(an) * r1, aux)); } for (let q = 0; q < 64; q++) m.quad(A[q], B[q], B[q + 1], A[q + 1]); };
      ann(a * sx, b * sx, -2.84, -0.5);
      m.H = h + 0.5;
      for (const rad of [a * sx, b * sx]) { m.line(xRing(rad, -2.82), 0.025, 1.1, { sides: 4 }); for (let q = 0; q < 12; q++) { const an = q / 12 * TAU; m.line([[cos(an) * rad, -2.82, sin(an) * rad], [cos(an) * rad, 2.8, sin(an) * rad]], 0.006, 0.22, { sides: 3 }); } }
      m.U = 0; m.H = h; m.bead([0, Y(0), 0], 0.12, 2);
    } },

    // rnt.p_stat_partial(x, N, D=0.1): the Hermite series (G.3) of the stationary density summed up to N = 0, 2, ..., 30, each a
    // ring one above the other (x from -2 to 2 once round, x = 0 in front, the radius growing with the sum): the series swings
    // wide, even below zero, before it settles on P(x)
    { t: '收斂的花瓶', f: 'rnt.p_stat_partial(x, N, D=0.1)  # w=k=1, α=2', d: '穩態 P(x) 的 Hermite 級數只加到 N 階：N = 0、2、…、30 由下往上，每圈半徑隨部分和。P(0) 在 1.262、−0.841、2.313、−1.442 間擺盪，才收斂到 0.499。', hue: 0.36, md: 2, build: (m, h) => {
      const p = { ...BASE, D: 0.1 }, NS = Array.from({ length: 16 }, (_, i) => 2 * i), NQ = 80, Yn = (N) => -2.6 + 5.3 * N / 30, rad = (v) => 1.05 + 0.55 * v;
      const ring = (N) => Array.from({ length: NQ + 1 }, (_, q) => { const x = -2 + 4 * q / NQ, an = PI / 2 + PI * x / 2, r = rad(pStatPartial(x, N, 'all', p)); return [cos(an) * r, Yn(N), sin(an) * r]; });
      const RG = NS.map(ring);
      for (let k = 0; k + 1 < RG.length; k++) {
        const a = RG[k].map((q) => { m.U = NS[k] / 30; return m.v(q[0], q[1], q[2], -0.5); }), b = RG[k + 1].map((q) => { m.U = NS[k + 1] / 30; return m.v(q[0], q[1], q[2], -0.5); });
        for (let q = 0; q < NQ; q++) m.quad(a[q], a[q + 1], b[q + 1], b[q]);
      }
      const last = RG.length - 1;
      RG.forEach((pts, k) => { m.H = h + 0.25 * k / last; m.line(pts.map(([x, y, z]) => { const l = hypot(x, z); return [x * (l + 0.025) / l, y, z * (l + 0.025) / l]; }), k === last ? 0.04 : 0.026, k === last ? 1.7 : 1.1, { sides: 4, u0: NS[k] / 30, u1: NS[k] / 30 }); });
      // a thread up the front (x = 0) marks P(0) settling
      m.H = h + 0.5; m.line(NS.map((N) => [0, Yn(N), rad(pStatPartial(0, N, 'all', p)) + 0.07]), 0.012, 0.6, { sides: 3, us: NS.map((N) => N / 30) });
      disc(m, 0.7, -3, -2.6, -1, 32);
    } },

    // rt_vicsek.simulate(0.8, 300, N=150, L=12): three moments of the flock, steps 0, 40 and 300, from the bottom up, each swimmer
    // an arrow coloured by its heading (tumbling ones porcelain); beside them the order phi(t), time going up. A flat piece
    { t: '從亂到齊', f: 'rt_vicsek.simulate(0.8, 300, N=150, L=12.0)', d: '跑-轉加 Vicsek 對齊（w = 0.8）：150 隻菌在週期盒裡，第 0、40、300 步由下往上，箭頭顏色是游的方向。右邊是序參數 φ(t)，從亂向時的約 0.07 升到約 0.9。', hue: 0.2, front: 0, build: (m, h) => {
      const N = 150, L = 12, nS = 300, sq = 1.78, x0 = -1.98, YC = [-1.95, 0, 1.95], SN = [-1, 39, 299], snaps = [];
      const [phi] = simulate(0.8, nS, 100, { N, L }, (st, k) => { if (SN.includes(k)) snaps.push([k, Float64Array.from(st.px), Float64Array.from(st.py), Float64Array.from(st.th), Int32Array.from(st.left), hypot(st.th.reduce((a, t) => a + cos(t), 0), st.th.reduce((a, t) => a + sin(t), 0)) / N]); });
      const xc = 0.3, xw = 1.65, Yt = (k) => -2.85 + 5.7 * (k + 1) / nS, Xf = (f) => xc + xw * f;
      snaps.forEach(([k, px, py, th, left, ord], j) => {
        const yc = YC[j], X = (x) => x0 + x / L * sq, Y = (y) => yc - sq / 2 + y / L * sq, u = (k + 1) / nS;
        m.U = u; m.quad4([x0, yc - sq / 2, -0.06], [x0 + sq, yc - sq / 2, -0.06], [x0 + sq, yc + sq / 2, -0.06], [x0, yc + sq / 2, -0.06], -1);
        m.line([[x0, yc - sq / 2, 0], [x0 + sq, yc - sq / 2, 0], [x0 + sq, yc + sq / 2, 0], [x0, yc + sq / 2, 0], [x0, yc - sq / 2, 0]], 0.018, -0.5, { sides: 4, u0: u, u1: u });
        for (let i = 0; i < N; i++) {
          const c = cos(th[i]), s = sin(th[i]), x = X(px[i]), y = Y(py[i]);
          if (left[i]) { m.line([[x, y, -0.04], [x, y, 0.06]], 0.028, -0.5, { sides: 4, u0: u, u1: u, cap: true }); continue; }
          m.H = th[i] / TAU; m.line([[x - c * 0.07, y - s * 0.07, 0.02], [x + c * 0.09, y + s * 0.09, 0.02]], (q) => (q ? 0.005 : 0.04), 1.35, { sides: 4, u0: u, u1: u });
        }
        // a thread from the panel to its moment on the phi(t) chart
        m.H = h; m.line([[x0 + sq, yc, 0], [Xf(ord), Yt(k), 0]], 0.007, 0.4, { sides: 3, u0: u, u1: u });
        m.bead([Xf(ord), Yt(k), 0], 0.06, 1.9);
      });
      m.line([[Xf(0), -2.85, 0], [Xf(0), 2.85, 0]], 0.015, -0.5, { sides: 4 }); m.line([[Xf(1), -2.85, 0], [Xf(1), 2.85, 0]], 0.01, -0.5, { sides: 4 });
      m.H = h; m.line(phi.map((f, k) => [Xf(f), Yt(k), 0]), 0.024, 1.4, { sides: 4, us: phi.map((_, k) => (k + 1) / nS) });
      m.box([-2.05, -3, -0.25], [2.05, -2.92, 0.25], -1);
    } },

    // rt_trap.phi_curve(kind, T=6, dt=0.01): the capture-time density phi(t) round three rings, time going round: inside traps
    // everywhere ('inf'), then traps beyond a ('semi'), outside a <= |x| < b only ('finite'). Pins at the mean capture times
    { t: '捕獲的時刻', f: "rt_trap.phi_curve(kind, T=6, dt=0.01)", d: '捕獲時間 φ(t) 繞圈排開：內圈處處有陷阱，平均 1；中圈只在 |x| ≥ a，t = a/v 才跳起，平均 9/4；外圈只在 a ≤ |x| < b，t = b/v 又落下，平均發散。', hue: 0.66, md: 2, build: (m, h) => {
      const T = 6, dt = 0.01, th = (t) => -PI / 2 + t / T * TAU * 0.93, Y = (p) => -2.7 + 5.2 * p, L = lam(), taus = { inf: 1, semi: SAGE.tauSemi };
      disc(m, 2.38, -3, -2.82, -1, 64);
      [['inf', 0.85], ['semi', 1.5], ['finite', 2.15]].forEach(([kind, R], ri) => {
        const [tm, ph] = phiCurve(kind, T, dt), K = tm.length, idx = [];
        for (let q = 0; q < K; q += 3) idx.push(q); idx.push(K - 1);
        const P = (q, y) => [cos(th(tm[q])) * R, y, sin(th(tm[q])) * R];
        const a = idx.map((q) => { m.U = tm[q] / T; return m.v(...P(q, Y(max(ph[q], 0))), -0.25); }), b = idx.map((q) => { m.U = tm[q] / T; return m.v(...P(q, -2.8), -0.25); });
        for (let i = 0; i + 1 < idx.length; i++) m.quad(a[i], a[i + 1], b[i + 1], b[i]);
        m.H = h + 0.1 * ri; m.line(idx.map((q) => { const p = P(q, Y(max(ph[q], 0)) + 0.02); return p; }), 0.026, 1.3, { sides: 4, us: idx.map((q) => tm[q] / T) });
        m.line(xRing(R, -2.8).slice(0, 61).map(([x, y, z], q) => { const an = th(q / 60 * T); return [cos(an) * R, -2.8, sin(an) * R]; }), 0.02, -0.5, { sides: 4 });
        if (taus[kind]) { const an = th(taus[kind]), q = round(taus[kind] / dt), yt = Y(ph[q]) + 0.55; m.U = taus[kind] / T; m.H = h + 0.5; m.line([[cos(an) * R, Y(ph[q]), sin(an) * R], [cos(an) * R, yt, sin(an) * R]], 0.014, 0.8, { sides: 4, u0: m.U, u1: m.U }); m.bead([cos(an) * R, yt, sin(an) * R], 0.09, 1.9); }
      });
      // the start: a porcelain post where t = 0
      const a0 = th(0); m.line([[cos(a0) * 0.6, -2.8, sin(a0) * 0.6], [cos(a0) * 2.35, -2.8, sin(a0) * 2.35]], 0.03, -0.5, { sides: 6 });
      if (abs(L - Math.SQRT1_2) > 1e-12) throw new Error('lam');
    } },
  ];
})());
