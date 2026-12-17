# Opens the game with everything worked out and saves which streets, houses and areas of the lines the hand-made places look up (src/need.js) in tools/need.json, for tools/make_rail.py.   python tools/find_need.py [port]
import json, os, sys
import part_full as PF
from playwright.sync_api import sync_playwright
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); port = sys.argv[1] if len(sys.argv) > 1 else '8079'
new = [n for n in os.environ.get('NEW', '').split()]; R = {k: {tuple(q) for q in L} for k, L in json.load(open('tools/need.json')).items()} if new else {}      # NEW: only these sections are looked at and added to what the others need
with sync_playwright() as p:
  for mine in [new[i:i + 3] for i in range(0, len(new), 3)] or [[]]:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); g = b.new_page(viewport={'width': 640, 'height': 360})
    g.goto(f'http://localhost:{port}/index.html?nomenu&keep&packs=0' + (PF.query(set().union(*(PF.SQ[n] for n in mine))) if mine else '')); g.wait_for_function('!!window.APP?.frame', timeout=400000)
    G = g.evaluate("""()=>{const S=APP.world.S,o={};for(const k in S.need||{})o[k]=[...S.need[k]].map(q=>[q.p.length,+q.p[0][0].toFixed(2),+q.p[0][1].toFixed(2)]).sort((a,b)=>a[1]-b[1]||a[2]-b[2]||a[0]-b[0]);return o}""")
    b.close()
    for k, L in G.items(): R[k] = R.get(k, set()) | {tuple(q) for q in L}
  json.dump({k: sorted(L, key=lambda q: (q[1], q[2], q[0])) for k, L in R.items()}, open('tools/need.json', 'w'), separators=(',', ':')); print({k: len(v) for k, v in R.items()})
