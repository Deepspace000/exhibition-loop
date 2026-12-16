# Copies the program (not the data) to tools/dev/snap and serves it on port 8179, so that a long bake keeps reading the same files while the game is worked on:
#   python tools/snapshot.py        then   python tools/bake_packs.py 8179
import os, shutil, subprocess, sys, functools, http.server
R = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); D = os.path.join(R, 'tools', 'dev', 'snap'); os.makedirs(D, exist_ok=True)
for n in ('src', 'lib'):
    if os.path.isdir(os.path.join(D, n)): shutil.rmtree(os.path.join(D, n))
    shutil.copytree(os.path.join(R, n), os.path.join(D, n))
os.makedirs(os.path.join(D, 'tools'), exist_ok=True)
for f in os.listdir(os.path.join(R, 'tools')):
    if f.endswith('.js'): shutil.copy2(os.path.join(R, 'tools', f), os.path.join(D, 'tools', f))
for f in os.listdir(R):
    s, t = os.path.join(R, f), os.path.join(D, f)
    if os.path.isfile(s): shutil.copy2(s, t)
    elif f not in ('src', 'lib', 'tools', 'node_modules', 'dist', 'research', '.git', '.claude') and not os.path.exists(t): subprocess.run(['cmd', '/c', 'mklink', '/J', t, s], check=True, stdout=subprocess.DEVNULL)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
http.server.ThreadingHTTPServer.request_queue_size = 512      # several browsers ask for a thousand files at once
print('serving', D, 'on 8179', flush=True); http.server.ThreadingHTTPServer(('127.0.0.1', 8179), functools.partial(H, directory=D)).serve_forever()
