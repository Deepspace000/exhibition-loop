# Makes the small pictures of the ground of every line outside the city, shown from far away (data/far/<line>.webp and <line>-night.webp).
# Run again after the map data of a line changes. Needs the local server:  python tools/bake_far.py [port] [line ...]
import base64, io, os, sys
import part_full as PF
from PIL import Image
from playwright.sync_api import sync_playwright
port = sys.argv[1] if len(sys.argv) > 1 else '8079'; only = sys.argv[2:]; out = os.path.join(os.path.dirname(__file__), '..', 'data', 'far'); os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    for mine in ([only[i:i + 3] for i in range(0, len(only), 3)] if PF.SQ else [only]):
     b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); g = b.new_page(); g.goto(f'http://localhost:{port}/index.html?nomenu&keep&packs=0' + (PF.query(set().union(*(PF.SQ[n] for n in mine))) if PF.SQ else '')); g.wait_for_function('!!window.APP?.shell', timeout=400000)
     for q in g.evaluate('APP.ground.sections.map(q => q.id)'):
        if mine and q not in mine: continue
        r = g.evaluate("""async id => (await APP.ground.wild(), APP.ground.bake(id)).map((c, i) => { const w = i ? 256 : 640, h = Math.round(w * (i ? 1 : c.height / c.width)); let s = c; while (s.width > w * 2) { const k = document.createElement('canvas'); k.width = s.width >> 1; k.height = s.height >> 1; k.getContext('2d').drawImage(s, 0, 0, k.width, k.height); s = k; } const k = document.createElement('canvas'); k.width = w; k.height = h; k.getContext('2d').drawImage(s, 0, 0, w, h); return k.toDataURL('image/png'); })""", q)
        for s, n in zip(r, ('', '-night')): f = os.path.join(out, q + n + '.webp'); Image.open(io.BytesIO(base64.b64decode(s.split(',')[1]))).convert('RGB').save(f, quality=82, method=6); print(os.path.basename(f), os.path.getsize(f))
     b.close()
