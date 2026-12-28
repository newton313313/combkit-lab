// Bundles src/*.js into the single self-contained ../index.html
//   npm run build            minified
//   npm run build:readable   unminified, for debugging
//   npm run build:dev        ../dev.html: unminified, plus the development tools in src/dev.js
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const FILES = ['quality.js', 'math.js', 'tex.js', 'x017a.js', 'x017b.js', 'x017c.js', 'x017d.js', 'x017e.js', 'shaders.js', 'world.js', 'walks.js', 'main.js', 'audio.js']; // concatenation order matters
const dev = process.argv.includes('--dev'), readable = dev || process.argv.includes('--readable');
const out = dev ? 'dev.html' : 'index.html';
if (dev) FILES.push('dev.js');

const src = (f) => readFileSync(path.join(here, 'src', f), 'utf8');
let js = FILES.map(src).join('\n');
const tpl = readFileSync(path.join(here, 'template.html'), 'utf8');
// everything runs inside one async function; startup errors are shown on screen
const wrap = (body) => `(async()=>{${body}\n})().catch(e=>{console.error(e);document.body.className='l e';document.getElementById('s').textContent=(e.cause?'':'Failed to start: ')+e.message});`;

// the catalogue (every piece's category) goes into the page as it is, a line per piece, so it can be changed there too
const cat = readFileSync(path.join(here, 'catalog.json'), 'utf8').replace(/\r/g, '');
if (cat.includes('<')) throw new Error('catalog.json: no "<", it would end the script element');
JSON.parse(cat);

// the full definitions, in LaTeX (definitions/*.txt, one after another), go in as they are too. Every formula is set here once
// with the page's own code (tex.js), so that a slip stops the build, not the reader
const defs = readdirSync(path.join(here, 'definitions')).filter((f) => f.endsWith('.txt')).sort().map((f) => readFileSync(path.join(here, 'definitions', f), 'utf8').replace(/\r/g, '').trim()).join('\n\n') + '\n';
if (/<\/?script|<!--/i.test(defs)) throw new Error('definitions: no script tags or comments, they would end the script element');
{
  const { texDefs, texLine, texText, texMath } = new Function(src('tex.js') + '\nreturn { texDefs, texLine, texText, texMath };')(), D = texDefs(defs), items = JSON.parse(cat).items;
  for (const x of items) {
    const d = D.get(x.id);
    if (!d) { console.warn(`definitions: none for ${x.id} ${x.title}`); continue; }
    if (d.title !== x.title) throw new Error(`definitions: ${x.id} is "${d.title}" there, "${x.title}" in the catalogue`);
    try { d.def.forEach(texLine); d.note.forEach(texText); for (const [f, why] of d.steps) { texMath(f, true); texText(why); } } catch (e) { throw new Error(`definitions: ${x.id}: ${e.message}`); }
  }
  for (const id of D.keys()) if (!items.some((x) => x.id === id)) throw new Error('definitions: no such piece: ' + id);
}

let html;
if (readable) {
  html = tpl.replace('/*SCRIPT*/', () => wrap(js));
} else {
  // shrink the WGSL inside /*wgsl*/ template literals, then minify the JS and the page's CSS
  const minWgsl = (s) => s.replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ').replace(/ ?([{}()\[\];,:=+\-*\/<>&|!%@]) ?/g, '$1').trim();
  js = js.replace(/\/\*wgsl\*\/`([^`]*)`/g, (_, w) => '`' + minWgsl(w) + '`');
  const code = transformSync(wrap(js), { minify: true, target: 'es2022', legalComments: 'none' }).code.trim();
  const css = (_, s) => '<style>' + transformSync(s, { loader: 'css', minify: true }).code.trim();
  html = tpl.replace(/<style>([^]*?)(?=<\/style>)/, css).replace(/>\s+</g, '><').replace('/*SCRIPT*/', () => code).replace(/<script>\s+/, '<script>').replace(/\s+<\/script>/, '</script>');
}
html = html.replace('/*CATALOG*/', () => cat).replace('/*DEFINITIONS*/', () => defs);
writeFileSync(path.join(here, '..', out), html);
const gz = gzipSync(Buffer.from(html), { level: 9 }).length;
console.log(`${out}: ${(html.length / 1024).toFixed(1)} kB${readable ? ' (readable)' : ''}, ${(gz / 1024).toFixed(1)} kB gzipped`);
