"""Receives the tour from the capture page (raw BGRA frames read back from the GPU).
  POST /png/<name>?w=&h=       a still: raw BGRA -> <dir>/<name>.png
  POST /start?w=&h=&fps=&out=   start ffmpeg on raw frames from stdin: lossless RGB H.264 (the final encode is a second step)
  POST /v/<i>                   frame i (written to ffmpeg in order by one writer thread)
  POST /end                     wait for every frame, close ffmpeg and wait for it
  POST /f/<name>                any file, as is (the sound)
  GET  /js/<name>               a script from this folder
  GET  /n                       frames written so far
usage: python recv.py <port> <dir> <ffmpeg>"""
import sys, os, pathlib, zlib, struct, subprocess, threading
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

port, root, FF = int(sys.argv[1]), pathlib.Path(sys.argv[2]), sys.argv[3]
root.mkdir(parents=True, exist_ok=True)
S = {'p': None, 'next': 0, 'wait': {}, 'n': 0, 'err': None}
cv = threading.Condition()
AHEAD = 24  # frames held at most before the sender is made to wait

def png(path, data, w, h):
    rgb = bytearray(w * h * 3)
    rgb[0::3] = data[2::4]; rgb[1::3] = data[1::4]; rgb[2::3] = data[0::4]
    raw = b''.join(b'\x00' + bytes(rgb[y * w * 3:(y + 1) * w * 3]) for y in range(h))
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 6)) + ch(b'IEND', b''))

def writer(p):
    while True:
        with cv:
            while S['next'] not in S['wait'] and S['p'] is p and not S.get('closing'):
                cv.wait()
            if S['p'] is not p: break  # a new run has started
            if S['next'] not in S['wait']:
                if S.get('closing'): break
                continue
            data = S['wait'].pop(S['next'])
        try:
            p.stdin.write(data)
        except Exception as e:
            S['err'] = repr(e); print('write failed', e, flush=True); break
        with cv:
            S['next'] += 1; S['n'] += 1; cv.notify_all()
    p.stdin.close(); p.wait()
    with cv:
        S['done'] = True; cv.notify_all()

class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'  # keep connections open between frames
    def reply(self, code=204, body=b''):
        self.send_response(code)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.send_header('Access-Control-Allow-Private-Network', 'true')
        if code != 204: self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if body: self.wfile.write(body)

    def do_OPTIONS(self): self.reply()

    def do_GET(self):
        if self.path.startswith('/js/'):
            self.reply(200, (pathlib.Path(__file__).parent / os.path.basename(self.path.split('?')[0])).read_bytes())
        else:
            self.reply(200, f"{S['n']} {S['err'] or ''}".strip().encode())

    def do_POST(self):
        u = urlparse(self.path); q = {k: v[0] for k, v in parse_qs(u.query).items()}
        data = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        name = os.path.basename(u.path)
        if u.path.startswith('/png/'):
            png(root / (name + '.png'), data, int(q['w']), int(q['h']))
        elif u.path == '/start':
            w, h, fps, out = q['w'], q['h'], q['fps'], q['out']
            p = subprocess.Popen([FF, '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgra', '-s', f'{w}x{h}', '-r', fps, '-i', '-',
                                  '-c:v', 'libx264rgb', '-preset', 'ultrafast', '-qp', '0', '-pix_fmt', 'bgr0', str(root / out)], stdin=subprocess.PIPE)
            with cv:
                S.update(p=p, next=0, wait={}, n=0, err=None, closing=False, done=False)
            threading.Thread(target=writer, args=(p,), daemon=True).start()
        elif u.path.startswith('/v/'):
            i = int(name)
            with cv:
                while i - S['next'] > AHEAD and not S['err']:
                    cv.wait()
                S['wait'][i] = data; cv.notify_all()
        elif u.path == '/end':
            with cv:
                S['closing'] = True; cv.notify_all()
                while not S['done']:
                    cv.wait()
                S['p'] = None
        elif u.path.startswith('/f/'):
            (root / name).write_bytes(data)
        self.reply(500 if S['err'] else 204)

    def log_message(self, *a): pass

ThreadingHTTPServer.request_queue_size = 64
ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
