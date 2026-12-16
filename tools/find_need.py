# Opens the game with everything worked out and saves which streets, houses and areas of the lines the hand-made places look up (src/need.js) in tools/need.json, for tools/make_rail.py.   python tools/find_need.py [port]
import json, os, sys
from playwright.sync_api import sync_playwright
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); port = sys.argv[1] if len(sys.argv) > 1 else '8079'
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); g = b.new_page(viewport={'width': 640, 'height': 360})
    g.goto(f'http://localhost:{port}/index.html?nomenu&keep&packs=0'); g.wait_for_function('!!window.APP?.frame', timeout=400000)
    R = g.evaluate("""()=>{const S=APP.world.S,o={};for(const k in S.need||{})o[k]=[...S.need[k]].map(q=>[q.p.length,+q.p[0][0].toFixed(2),+q.p[0][1].toFixed(2)]).sort((a,b)=>a[1]-b[1]||a[2]-b[2]||a[0]-b[0]);return o}""")
    json.dump(R, open('tools/need.json', 'w'), separators=(',', ':')); print({k: len(v) for k, v in R.items()}); b.close()
