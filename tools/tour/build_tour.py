"""Builds a capture copy of the museum page for the tour video: the same sources as index.html (readable, not minified,
in build.mjs's order), with the frame loop able to stand still (self.__cap), the canvas size fixable (self.__capW/__capH)
and a window.__dbg hook for tour.js (and for tests: with self.__manual set the page's own frame loop stops, and
__dbg.frame(now) runs one frame of it by hand).
usage (from the repo root): python tools/tour/build_tour.py source tour-capture.html"""
import sys, re, pathlib

src, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
# the files and their order, as build.mjs has them
m = re.search(r"const FILES = \[([^\]]*)\]", (src / 'build.mjs').read_text(encoding='utf-8'))
files = re.findall(r"'([^']+)'", m.group(1))
js = '\n'.join((src / 'src' / f).read_text(encoding='utf-8') for f in files)

def sub(a, b):
    global js
    assert js.count(a) == 1, 'not found once in the sources: ' + a
    js = js.replace(a, b)

sub('function frame(now) {\n  requestAnimationFrame(frame);', 'function frame(now) {\n  if (!self.__manual) requestAnimationFrame(frame);\n  if (self.__cap) return;')
sub('DW = max(2, round(canvas.clientWidth * devicePixelRatio)); DH = max(2, round(canvas.clientHeight * devicePixelRatio));',
    'DW = self.__capW || max(2, round(canvas.clientWidth * devicePixelRatio)); DH = self.__capH || max(2, round(canvas.clientHeight * devicePixelRatio));')
sub("addEventListener('resize', resize);", "addEventListener('resize', () => self.__cap || resize());")
js += ("\nwindow.__dbg = { lookAt, F, go: () => ui(false), HALLV, render, frame, Q, device, canvas, CASES, X017, XTEXT, mkSound, flyTo, pickAt, EXV, EXT,"
       " size: () => [W, H], setPix: (v) => { pix = v; resize(); } };\n")
tpl = (src / 'template.html').read_text(encoding='utf-8')
wrap = ("(async()=>{" + js + "\n})().catch(e=>{console.error(e);document.body.className='l e';"
        "document.getElementById('s').textContent=(e.cause?'':'Failed to start: ')+e.message});")
tpl = tpl.replace('/*CATALOG*/', (src / 'catalog.json').read_text(encoding='utf-8'), 1)
tpl = tpl.replace('/*DEFINITIONS*/', '\n\n'.join(f.read_text(encoding='utf-8').strip() for f in sorted((src / 'definitions').glob('*.txt'))) + '\n', 1)
out.write_text(tpl.replace('/*SCRIPT*/', wrap, 1), encoding='utf-8', newline='\n')
print(out, len(js))
