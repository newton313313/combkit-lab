// The museum tour: shots (camera = position + look-at as a function of u in [0,1]), cross-dissolves between them,
// captions drawn over the frames, and a runner that sends 1920x1080 BGRA frames to recv.py (ffmpeg).
// Loaded into tour-capture.html (build_tour.py: it has window.__dbg) with fetch + new Function; then TOUR.setup()
// before anything else (see README.md).
(() => {
  const d = __dbg, C = d.CASES, { cos, sin, abs, sign, min, max, PI, round } = Math, TAU = 2 * PI;
  const R = 'http://127.0.0.1:18736', W = 1920, H = 1080, T = 120, DIS = 1.0;
  // once the page has loaded: stop its own frame loop, fix the canvas at W x H, and read each frame back from the GPU
  // (copyTextureToBuffer, a ring of 4 buffers) as BGRA bytes: grab()
  let grab;
  const setup = async () => {
    localStorage.removeItem('museumLoad'); localStorage.removeItem('museum');
    while (document.body.className !== 'm') await new Promise((r) => setTimeout(r, 100));
    self.__cap = 1; self.__capW = W; self.__capH = H; d.setPix(W * H);
    const dev = d.device, ctx = d.canvas.getContext('webgpu'), BPR = W * 4;
    ctx.configure({ device: dev, format: navigator.gpu.getPreferredCanvasFormat(), alphaMode: 'opaque', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    const ring = Array.from({ length: 4 }, () => dev.createBuffer({ size: BPR * H, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }));
    let ri = 0;
    grab = async () => {
      d.render(); const b = ring[ri++ % ring.length], e = dev.createCommandEncoder();
      e.copyTextureToBuffer({ texture: ctx.getCurrentTexture() }, { buffer: b, bytesPerRow: BPR }, [W, H]); dev.queue.submit([e.finish()]);
      await b.mapAsync(GPUMapMode.READ); const a = new Uint8Array(b.getMappedRange()).slice(); b.unmap(); return a;
    };
    return d.size();
  };
  const CY = -53.5, DEG = PI / 180;
  const polar = (a, r, y) => [cos(a) * r, y, sin(a) * r];
  const ss = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
  const mix = (a, b, u) => a + (b - a) * u;
  const mix3 = (a, b, u) => a.map((v, i) => mix(v, b[i], u));
  const add = (...v) => v.reduce((a, b) => a.map((x, i) => x + b[i]));
  const mul = (a, k) => a.map((x) => x * k);
  const ai = (i) => (i + 0.5) / 20 * TAU, ao = (j) => j / 50 * TAU;
  const caseC = (e) => [C[e][0], CY, C[e][1]];
  // the plaque's face: the side of the pedestal towards the tank, axis-aligned (as in W_PLAQUE)
  const plaqueN = (e) => { const [x, z] = C[e]; return abs(x) > abs(z) - 0.5 ? [-sign(x), 0, 0] : [0, 0, -sign(z)]; };

  // along a ring: the camera at radius r, looking `lead` radians ahead at radius rT
  const parade = (r, rT, a0, a1, y, yT, lead) => (u) => { const a = mix(a0, a1, u); return [...polar(a, r, y), ...polar(a + lead, rT, yT)]; };
  // a piece: start on its plaque, then rise and pull back to the piece in its case
  const hero = (e, side = 1, far = 12) => (u) => {
    const c = caseC(e), n = plaqueN(e), t = [n[2], 0, -n[0]];
    const P = add([c[0], -58.6, c[2]], mul(n, 3.215));
    const k = ss((u - 0.28) / 0.64), h = ss(u / 0.28);
    const p0 = add(P, mul(n, mix(4.1, 3.6, h)), mul(t, -0.5 * side), [0, 0.35, 0]), q0 = add(P, mul(t, -0.15 * side), [0, 0.05, 0]);
    const p1 = add(c, mul(n, far), mul(t, 2.6 * side), [0, 2, 0]), q1 = add(c, [0, 0.4, 0]);
    const q = mix3(q0, q1, ss((u - 0.24) / 0.46));
    return [...mix3(p0, p1, k), ...q];
  };
  // round a piece: from a0 to a1 degrees off its plaque's side, at distance r and height y
  const orbit = (e, a0, a1, r = 9.5, y = -52.3) => (u) => {
    const c = caseC(e), n = plaqueN(e), a = mix(a0, a1, u) * DEG, ca = cos(a), sa = sin(a);
    const dir = [n[0] * ca - n[2] * sa, 0, n[0] * sa + n[2] * ca];
    return [c[0] + dir[0] * r, y, c[2] + dir[2] * r, c[0], CY + 0.3, c[2]];
  };
  // shots: [start, end, camera]; each runs DIS/2 into its neighbours for the dissolve
  const S = [
    // the hall from a high corner, round the tank
    [0, 12, (u) => { const a = mix(138, 104, u) * DEG, r = mix(306, 292, u); return [...polar(a, r, mix(16, 2, u)), 0, -38, 0]; }],
    // the inner ring: the first twenty
    [12, 27, parade(186, 207, ai(4.3), ai(8.0), -51.5, -53.5, 0.09)],
    [27, 34.5, hero(1)],
    // the outer ring: walk017's fifty
    [34.5, 49, parade(223, 241, ao(0.6), ao(6.2), -52, -54, 0.06)],
    [49, 56.5, hero(68, -1)],
    [56.5, 68, parade(227, 241, ao(29.5), ao(35.5), -55.5, -52.5, 0.05)],
    [68, 75.5, hero(61)],
    [75.5, 83, hero(20, -1)],
    // round two pieces: Cauchy's urchin and the self-avoiding tree
    [83, 89, orbit(26, -40, 15)],
    [89, 95, orbit(41, 30, -20)],
    // the Platonic solids at one end of the hall
    [95, 107, (u) => { const x = mix(-118, 30, u); return [x, -51.5, 263, x + 26, -53.5, 283]; }],
    // back and up to the whole hall
    [107, 120, (u) => { const k = ss(u * 1.04), a = mix(70.5, 96, ss(u)) * DEG, r = mix(252, 300, k); return [...polar(a, r, mix(-53, 24, k)), 0, mix(-48, -36, k), 0]; }],
  ];
  // the cameras at time t with their weights (two during a dissolve)
  const camsAt = (t) => {
    const out = [];
    for (let i = 0; i < S.length; i++) {
      const [a, b, f] = S[i], ia = i ? a - DIS / 2 : a, ib = i < S.length - 1 ? b + DIS / 2 : b;
      if (t < ia || t >= ib) continue;
      let w = 1;
      if (i && t < a + DIS / 2) w = ss((t - ia) / DIS);
      out.push([w, f((t - a) / (b - a))]);
    }
    return out; // [outgoing (w=1), incoming (w = blend)]
  };

  // captions: [start, end, kind, small line, big line]
  const CAPS = [
    [1.2, 9.6, 'title', '隨機漫步的博物館', 'combkit lab'],
    [12.8, 19, 'corner', '內圈', '二十件 walk 展品'],
    [35.3, 41.5, 'corner', '外圈', 'walk017 的五十件展品'],
    [95.8, 102, 'corner', '兩端', '柏拉圖多面體'],
    [110.5, 119, 'title', '七十件漫步，一座只有水的水槽', 'combkit lab'],
  ];
  const CJK = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif', LAT = '"Segoe UI Light","Segoe UI",system-ui,sans-serif';
  const capImg = CAPS.map(([, , kind, small, big]) => {
    const cw = kind === 'title' ? 1400 : 1000, ch = kind === 'title' ? 420 : 240;
    const cv = new OffscreenCanvas(cw, ch), x = cv.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#eef8ff'; x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 28;
    if (kind === 'title') {
      x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      x.font = `300 132px ${LAT}`; x.letterSpacing = '6px'; x.fillText(big, cw / 2, 205);
      x.fillRect(cw / 2 - 120, 252, 240, 2);
      x.font = `400 44px ${CJK}`; x.letterSpacing = '12px'; x.fillText(small, cw / 2 + 6, 330);
      return { x: (W - cw) / 2, y: H - ch - 40, w: cw, h: ch, img: x.getImageData(0, 0, cw, ch).data };
    }
    x.fillRect(40, 60, 3, 128);
    x.globalAlpha = 0.8; x.font = `400 32px ${CJK}`; x.letterSpacing = '10px'; x.fillText(small, 68, 100);
    x.globalAlpha = 1; x.font = `600 58px ${CJK}`; x.letterSpacing = '3px'; x.fillText(big, 66, 176);
    return { x: 56, y: H - ch - 60, w: cw, h: ch, img: x.getImageData(0, 0, cw, ch).data };
  });
  const overlay = (f, t) => {
    CAPS.forEach(([a, b], i) => {
      if (t < a || t > b) return;
      const al = ss((t - a) / 0.9) * ss((b - t) / 0.9); if (al <= 0) return;
      const c = capImg[i], im = c.img;
      for (let yy = 0; yy < c.h; yy++) {
        let o = ((c.y + yy) * W + c.x) * 4, s = yy * c.w * 4;
        for (let xx = 0; xx < c.w; xx++, o += 4, s += 4) {
          const k = im[s + 3] * al / 255; if (k <= 0) continue;
          f[o] += (im[s + 2] - f[o]) * k; f[o + 1] += (im[s + 1] - f[o + 1]) * k; f[o + 2] += (im[s] - f[o + 2]) * k;
        }
      }
    });
  };
  // one finished frame at time t (BGRA)
  const frameAt = async (t) => {
    const cs = camsAt(t); let f = null;
    for (const [w, cam] of cs) {
      d.lookAt(...cam); d.F[26] = t;
      const a = await grab();
      if (!f) f = a; else for (let i = 0; i < f.length; i++) f[i] += (a[i] - f[i]) * w;
    }
    overlay(f, t);
    // fade in from black and out to black
    const g = ss(t / 1.2) * ss((T - t) / 1.6);
    if (g < 1) for (let i = 0; i < f.length; i++) f[i] *= g;
    return f;
  };
  const still = async (t, name) => { const f = await frameAt(t); await fetch(`${R}/png/${name}?w=${W}&h=${H}`, { method: 'POST', body: f }); };
  // a still from any camera [x, y, z, look-at x, y, z] at hall time t, without captions; door: how far the tank's door
  // is open (0 to 1)
  const snap = async (cam, name, t = 30, door = 0) => {
    d.lookAt(...cam); d.F[26] = t; d.F[27] = door;
    await fetch(`${R}/png/${name}?w=${W}&h=${H}`, { method: 'POST', body: await grab() });
  };
  // POST with retries (the odd connection to the receiver times out)
  const post = async (url, body) => {
    for (let n = 0; ; n++) {
      try { const r = await fetch(url, { method: 'POST', body }); if (r.ok) return r; throw new Error('status ' + r.status); }
      catch (e) { self.__retries = (self.__retries || 0) + 1; if (n > 8) throw e; await new Promise((r) => setTimeout(r, 300 * (n + 1))); }
    }
  };
  // render [from, to) at fps into <dir>/<name> (recv.py: lossless RGB H.264, the final encode is a second step)
  const run = async ({ fps = 60, from = 0, to = T, name = 'master.mkv' } = {}) => {
    await fetch(`${R}/start?w=${W}&h=${H}&fps=${fps}&out=${name}`, { method: 'POST' });
    const N = round((to - from) * fps), q = []; self.__prog = { k: 0, N, t0: performance.now(), done: false };
    for (let k = 0; k < N; k++) {
      const f = await frameAt(from + k / fps);
      q.push(post(`${R}/v/${k}`, f)); if (q.length > 2) await q.shift();
      self.__prog.k = k + 1;
    }
    await Promise.all(q); await fetch(`${R}/end`, { method: 'POST' });
    self.__prog.done = true; self.__prog.ms = performance.now() - self.__prog.t0;
  };
  // the camera's path for the sound: position at time t (the incoming shot during a dissolve)
  const posAt = (t) => { const cs = camsAt(t); const c = cs[cs.length - 1][1]; return c.slice(0, 3); };
  // the museum's own ambience along the path, rendered offline, sent as out/<name> (16-bit WAV)
  const sound = async (name = 'sound.wav', sr = 48000) => {
    const ac = new OfflineAudioContext({ numberOfChannels: 2, length: sr * T, sampleRate: sr });
    const F = d.F, keep = [F[0], F[1], F[2]];
    const set = (t) => { const p = posAt(min(t, T - 1e-3)); F[0] = p[0]; F[1] = p[1]; F[2] = p[2]; };
    set(0); const tick = d.mkSound(ac);
    for (let k = 1; k < T * 10; k++) ac.suspend(k / 10).then(() => { set(ac.currentTime); tick(); ac.resume(); });
    const b = await ac.startRendering();
    F[0] = keep[0]; F[1] = keep[1]; F[2] = keep[2];
    const n = b.length, L = b.getChannelData(0), Rr = b.getChannelData(1), buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf);
    const s4 = (o, s) => { for (let i = 0; i < 4; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    s4(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); s4(8, 'WAVE'); s4(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s4(36, 'data'); v.setUint32(40, n * 4, true);
    let peak = 0;
    for (let i = 0, o = 44; i < n; i++, o += 4) {
      const l = max(-1, min(1, L[i])), r = max(-1, min(1, Rr[i])); peak = max(peak, abs(l), abs(r));
      v.setInt16(o, l * 32767, true); v.setInt16(o + 2, r * 32767, true);
    }
    await fetch(`${R}/f/${name}`, { method: 'POST', body: buf });
    return peak;
  };
  self.TOUR = { setup, hero, orbit, parade, S, CAPS, camsAt, frameAt, still, snap, run, sound, posAt, T };
})();
