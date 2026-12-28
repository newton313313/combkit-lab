// ============================================================================
// The full definitions: LaTeX set by the browser itself, as MathML, with no library. Only what definitions/*.txt uses is
// known; the build sets every formula once and stops at anything else. (build.mjs runs this file on its own: nothing from
// the others is used here.)
//   texMath(latex, display) -> a string of <math> elements: one if inline; if display, one for each part that may go on
//     a line of its own (split at \quad, \qquad and before \Rightarrow, \iff at the top level)
//   texText(text) -> HTML of a line of text with $formulas$ in it
//   texDefs(file) -> Map id -> { title, def: [lines], steps: [[latex, reason]], note: [lines] }
// ============================================================================
const texEsc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const TEX = (() => {
  const list = (s) => Object.fromEntries(s.trim().split(/\s+/).map((p) => { const k = p.indexOf(':'); return [p.slice(0, k), p.slice(k + 1)]; }));
  return {
    // letters (italic), and signs that stand like a letter but upright
    it: list('alpha:α beta:β gamma:γ delta:δ epsilon:ϵ varepsilon:ε zeta:ζ eta:η theta:θ kappa:κ lambda:λ mu:μ nu:ν xi:ξ pi:π rho:ρ sigma:σ tau:τ phi:ϕ varphi:φ chi:χ psi:ψ omega:ω'),
    up: list('Gamma:Γ Delta:Δ Lambda:Λ Pi:Π infty:∞ partial:∂ nabla:∇ ell:ℓ forall:∀ ldots:… cdots:⋯ #:#'),
    rel: list('le:≤ ge:≥ ne:≠ approx:≈ sim:∼ equiv:≡ cong:≅ doteq:≐ propto:∝ to:→ leftarrow:← mapsto:↦ Rightarrow:⇒ iff:⟺ in:∈ notin:∉ ni:∋ mid:∣ nmid:∤ ll:≪ gg:≫'),
    bin: list('cdot:⋅ times:× pm:± mp:∓ setminus:∖ circ:∘ cap:∩ square:□ perp:⟂'),
    big: list('sum:∑ prod:∏ int:∫ iint:∬ oint:∮ bigcup:⋃'),
    open: list('langle:⟨ lfloor:⌊ lceil:⌈ {:{'), close: list('rangle:⟩ rfloor:⌋ rceil:⌉ }:}'),
    fn: new Set('sin cos arcsin arccos arctan sinh cosh tanh ln log exp det deg arg'.split(' ')), lim: new Set(['lim', 'max', 'min', 'inf']),
    space: { ',': 0.17, ';': 0.28, ' ': 0.25, quad: 1, qquad: 2 },
    accent: { bar: '¯', hat: '^', tilde: '~', dot: '˙', overline: '‾' },
    size: { big: 1.2, bigl: 1.2, bigr: 1.2, Big: 1.8, Bigl: 1.8, Bigr: 1.8 },
    bb: { R: 'ℝ', Z: 'ℤ', N: 'ℕ', P: 'ℙ', C: 'ℂ', Q: 'ℚ' }, cal: { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ' },
  };
})();
// a letter or digit of a string in another alphabet: the code points where its A, a, 0, Α and α are
const texAlpha = (s, A, a, d, GA, ga) => [...s].map((c) => {
  const k = c.codePointAt(0), f = (o, b) => { if (!o) throw new Error('no such letter: ' + c); return String.fromCodePoint(o + k - b); };
  return c >= 'A' && c <= 'Z' ? f(A, 65) : c >= 'a' && c <= 'z' ? f(a, 97) : c >= '0' && c <= '9' ? f(d, 48) : c >= 'Α' && c <= 'Ω' ? f(GA, 0x391) : c >= 'α' && c <= 'ω' ? f(ga, 0x3b1) : f(0);
}).join('');
function texMath(src, display = false) {
  const T = src.match(/\\[a-zA-Z]+|\\[^]|[^]/g) || [];
  let p = 0;
  const fail = (m) => { throw new Error(m + ' in: ' + src); }, skip = () => { while (T[p] === ' ') p++; }, peek = () => { skip(); return T[p]; };
  const eat = (t) => { if (peek() !== t) fail(`"${t}" expected, not "${T[p]}"`); p++; };
  // the raw text of a {group} (for \text and names)
  const raw = () => { eat('{'); let d = 1, s = ''; while (p < T.length) { const t = T[p++]; if (t === '{') d++; else if (t === '}' && !--d) return s; s += t; } fail('} missing'); };
  const row = (s) => `<mrow>${s}</mrow>`, mo = (c, a = '') => `<mo${a}>${texEsc(c)}</mo>`, sp = (w) => `<mspace width="${w}em"></mspace>`;
  const mtext = (s) => s.split('$').map((x, i) => (i % 2 ? texMath(x).replace(/^<math>|<\/math>$/g, '') : x && `<mtext>${texEsc(x).replace(/ /g, '\u00a0')}</mtext>`)).join('');
  // one argument: a {group}, or the next sign alone (one digit of a number)
  const arg = () => { if (peek() === '{') { p++; const s = seq('}'); eat('}'); return row(s); } if (p >= T.length) fail('argument missing'); return /\d/.test(T[p]) ? `<mn>${T[p++]}</mn>` : atom('')[0]; };
  const plain = () => { if (peek() !== '{') { const t = T[p++]; return TEX.it[t.slice(1)] || TEX.up[t.slice(1)] || t; } return raw().replace(/\\([a-zA-Z]+) ?/g, (_, n) => TEX.it[n] || TEX.up[n] || fail('\\' + n)); };
  const delim = () => { const t = T[(skip(), p++)], n = t.slice(1); return t === '.' ? '' : t[0] !== '\\' ? t : TEX.open[n] || TEX.close[n] || fail('no such bracket ' + t); };
  const cells = (end) => { const R = [[]]; for (;;) { R[R.length - 1].push(seq('&', '\\\\', '\\end')); const t = T[p++]; if (t === '\\\\') R.push([]); else if (t === '\\end') { if (raw() !== end) fail('\\end'); return `<mtable>${R.map((r) => `<mtr>${r.map((c) => `<mtd>${c}</mtd>`).join('')}</mtr>`).join('')}</mtable>`; } else if (t !== '&') fail('\\end missing'); } };
  // one thing and its class: 'o' a letter, number or group, 'f' a function name, 'b' an operation, 'r' a relation, '(' and
  // ')' brackets, ',' punctuation, 'B' a big operator (its limits go below and above), 'I' an integral, 's' space. prev: the
  // class before it; a sign with nothing to its left is a prefix
  const lone = (prev) => !prev || 'br(,BIf'.includes(prev);
  function atom(prev) {
    const t = T[(skip(), p++)];
    if (t === '{') { const s = seq('}'); eat('}'); return [row(s), 'o']; }
    if (/\d/.test(t)) { let s = t; while (/\d/.test(T[p] || '') || (T[p] === '.' && /\d/.test(T[p + 1] || ''))) s += T[p++]; return [`<mn>${s}</mn>`, 'o']; }
    if (/^[a-zA-Z]$/.test(t)) return [`<mi>${t}</mi>`, 'o'];
    if (t[0] !== '\\') {
      if (t === '+' || t === '-') return [mo(t === '-' ? '−' : t, lone(prev) ? ' form="prefix"' : ' form="infix"'), 'b'];
      if (t === '=' || t === '<' || t === '>' || t === ':') return [mo(t, ' form="infix"'), 'r'];
      if (t === '(' || t === '[') return [mo(t, ' form="prefix" stretchy="false"'), '('];
      if (t === ')' || t === ']') return [mo(t, ' form="postfix" stretchy="false"'), ')'];
      if (t === '|') { const o = lone(prev); return [mo(t, ` form="${o ? 'prefix' : 'postfix'}" stretchy="false" lspace="0" rspace="0"`), o ? '(' : ')']; }
      if (t === ',' || t === ';') return [mo(t, ' separator="true" lspace="0" rspace="0.17em"'), ','];
      if (t === '!') return [mo(t, ' form="postfix" lspace="0" rspace="0"'), ')'];
      if (t === '*') return [mo('∗', ' lspace="0" rspace="0"'), 'o'];
      if (t === '/') return [mo(t, ' lspace="0" rspace="0"'), 'b'];
      if (t === '.') return [mo(t, ' lspace="0" rspace="0"'), ','];
      fail(`"${t}" unknown`);
    }
    const n = t.slice(1);
    if (n === '!') return ['', prev];
    if (n in TEX.space) return [sp(TEX.space[n]), 's'];
    if (n in TEX.it) return [`<mi>${TEX.it[n]}</mi>`, 'o'];
    if (n in TEX.up) return [`<mi mathvariant="normal">${TEX.up[n]}</mi>`, 'o'];
    if (n in TEX.rel) return [mo(TEX.rel[n], ' form="infix" lspace="0.28em" rspace="0.28em" stretchy="false"'), 'r'];
    if (n in TEX.bin) return [mo(TEX.bin[n], lone(prev) ? ' form="prefix" lspace="0" rspace="0"' : ' form="infix" lspace="0.22em" rspace="0.22em"'), n === 'square' || n === 'perp' ? 'o' : 'b'];
    if (n in TEX.big) return [mo(TEX.big[n], ' largeop="true"'), n.endsWith('int') ? 'I' : 'B'];
    if (n in TEX.open) return [mo(TEX.open[n], ' form="prefix" stretchy="false"'), '('];
    if (n in TEX.close) return [mo(TEX.close[n], ' form="postfix" stretchy="false"'), ')'];
    if (TEX.fn.has(n)) return [`<mi>${n}</mi>`, 'f'];
    if (TEX.lim.has(n)) return [mo(n, ' form="prefix" movablelimits="true" lspace="0" rspace="0"'), 'B'];
    if (n in TEX.size) { const d = delim(), z = TEX.size[n], o = n.endsWith('l'); return [mo(d, ` form="${o ? 'prefix' : 'postfix'}" stretchy="true" symmetric="true" minsize="${z}em" maxsize="${z}em" lspace="0" rspace="0"`), o ? '(' : ')']; }
    if (n in TEX.accent) return [`<mover accent="true">${arg()}${mo(TEX.accent[n], n === 'overline' ? ' stretchy="true"' : ' stretchy="false"')}</mover>`, 'o'];
    switch (n) {
      case 'frac': case 'cfrac': case 'tfrac': { const a = arg(), b = arg(), f = `<mfrac>${a}${b}</mfrac>`; return [n === 'frac' ? f : `<mstyle displaystyle="${n === 'cfrac'}"${n === 'cfrac' ? ' scriptlevel="0"' : ''}>${f}</mstyle>`, 'o']; }
      case 'binom': { const a = arg(), b = arg(); return [row(mo('(', ' form="prefix"') + `<mfrac linethickness="0">${a}${b}</mfrac>` + mo(')', ' form="postfix"')), 'o']; }
      case 'sqrt': return [`<msqrt>${arg()}</msqrt>`, 'o'];
      case 'left': { const a = delim(), s = seq('\\right'); eat('\\right'); const b = delim(), at = ' stretchy="true" symmetric="true" lspace="0" rspace="0"'; return [row((a && mo(a, ' form="prefix"' + at)) + row(s) + (b && mo(b, ' form="postfix"' + at))), 'o']; }
      case 'text': return [row(mtext(raw())), 'o'];
      case 'mathrm': return [`<mi mathvariant="normal">${texEsc(plain())}</mi>`, 'o'];
      case 'operatorname': return [`<mi mathvariant="normal">${texEsc(raw())}</mi>`, 'f'];
      case 'mathbf': return [`<mi>${texAlpha(plain(), 0x1d400, 0x1d41a, 0x1d7ce)}</mi>`, 'o'];
      case 'boldsymbol': return [`<mi>${texAlpha(plain(), 0x1d468, 0x1d482, 0x1d7ce, 0x1d6a8, 0x1d736)}</mi>`, 'o'];
      case 'mathsf': return [`<mi>${texAlpha(plain(), 0x1d5a0, 0x1d5ba)}</mi>`, 'o'];
      case 'mathbb': { const c = plain(); return [`<mi>${TEX.bb[c] || texAlpha(c, 0x1d538)}</mi>`, 'o']; }
      case 'mathcal': { const c = plain(); return [`<mi>${TEX.cal[c] || texAlpha(c, 0x1d49c)}</mi>`, 'o']; }
      case 'mathbin': return [mo(TEX.bin[(skip(), T[p++]).slice(1)] || fail('\\mathbin'), ' form="infix" lspace="0.22em" rspace="0.22em"'), 'b'];
      case 'not': eat('\\equiv'); return [mo('≢'), 'r'];
      case 'pmod': return [sp(0.6) + mo('(', ' stretchy="false"') + '<mi mathvariant="normal">mod</mi>' + sp(0.3) + arg() + mo(')', ' stretchy="false"'), 'o'];
      case 'begin': { const e = raw(), s = cells(e); if (e === 'cases') return [row(mo('{', ' form="prefix" stretchy="true"') + s.replace('<mtable>', '<mtable class="cases">')), 'o']; if (e === 'pmatrix') return [row(mo('(', ' form="prefix" stretchy="true"') + s + mo(')', ' form="postfix" stretchy="true"')), 'o']; fail('\\begin{' + e + '}'); }
    }
    fail(t + ' unknown');
  }
  // things in a row, with their primes and scripts, up to one of the ends (not taken); at the top level of a display the
  // parts are pushed to `parts` as they end
  function seq(...ends) {
    const top = !ends.length, start = p; let s = '', prev = '', fn = false;
    for (;;) {
      const t = peek();
      if (t === undefined) { if (!top) fail(ends[0] + ' missing'); break; }
      if (ends.includes(t)) break;
      if (t === '}' || t === '&' || t === '\\\\' || t === '\\right' || t === '\\end') fail(t + ' out of place');
      if (top && display && p > start) {
        if (t === '\\quad' || t === '\\qquad') { p++; parts.push(s); s = prev = ''; fn = false; continue; }
        if ((t === '\\Rightarrow' || t === '\\iff') && s) { parts.push(s); s = ''; prev = 'o'; fn = false; }
      }
      let [b, c] = atom(prev), sub = '', sup = '', pr = '';
      for (;;) { const q = peek(); if (q === "'") { p++; pr += '′'; } else if (q === '_' && !sub) { p++; sub = arg(); } else if (q === '^' && !sup) { p++; sup = arg(); } else break; }
      if (pr) sup = row(mo(pr, ' lspace="0" rspace="0"') + sup);
      if (sub || sup) { const u = c === 'B', k = (u ? ['munder', 'mover', 'munderover'] : ['msub', 'msup', 'msubsup'])[sub && sup ? 2 : sup ? 1 : 0]; b = `<${k}>${b || '<mi></mi>'}${sub}${sup}</${k}>`; }
      // a thin space round the name of a function (or lim, max …), as in TeX
      const nm = c === 'f' || (c === 'B' && t.slice(1) in TEX.big === false);
      if (fn ? 'ofBI'.includes(c) : nm && (prev === 'o' || prev === ')')) s += sp(0.17);
      s += b; fn = nm; if (c) prev = c === 's' ? prev : c;
    }
    if (top) parts.push(s);
    return s;
  }
  const parts = []; seq();
  return parts.filter(Boolean).map((s) => `<math${display ? ' displaystyle="true"' : ''}>${s}</math>`).join(display ? ' ' : '');
}
const texText = (s) => s.split('$').map((x, i) => (i % 2 ? texMath(x) : texEsc(x))).join('');
// one line of a definition: text, or a formula on its own ($$ … $$)
const texLine = (l) => { const d = /^\$\$(.*)\$\$$/.exec(l); return d ? `<div>${texMath(d[1].trim(), true)}</div>` : `<p>${texText(l)}</p>`; };
const texDefs = (file) => new Map(file.split(/^# /m).slice(1).map((b) => {
  const [head, ...L] = b.split('\n').map((l) => l.trim()).filter(Boolean), k = head.indexOf(' ');
  const o = { title: head.slice(k + 1), def: [], steps: [], note: [] };
  for (const l of L) if (l.startsWith('> ')) { const c = l.indexOf(' ;; '); o.steps.push(c < 0 ? [l.slice(2), ''] : [l.slice(2, c), l.slice(c + 4)]); } else if (l.startsWith('! ')) o.note.push(l.slice(2)); else o.def.push(l);
  return [head.slice(0, k), o];
}));
