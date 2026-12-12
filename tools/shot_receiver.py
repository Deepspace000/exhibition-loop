"""Tiny local receiver for screenshots posted from the page (POST /<name>.jpg with the image bytes). Saves into the folder given as argv[1]."""
import sys, os, re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer as HTTPServer
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
class H(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*'); self.send_header('Access-Control-Allow-Headers', '*'); self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
    def do_OPTIONS(self): self.send_response(204); self._cors(); self.end_headers()
    def do_POST(self):
        name = re.sub(r'[^A-Za-z0-9._-]', '', self.path.strip('/')) or 'shot.jpg'
        data = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        open(os.path.join(OUT, name), 'wb').write(data)
        self.send_response(200); self._cors(); self.end_headers(); self.wfile.write(b'ok')
    def log_message(self, *a): pass
HTTPServer(('127.0.0.1', 8097), H).serve_forever()
