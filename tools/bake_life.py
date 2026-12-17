# Makes the second file of every suburb pack (data/packraw/life): streets, traffic lights, parked cars, house outlines, wires, lamps, parks and people. Run after tools/bake_packs.py, or alone when only these have changed:
#   python tools/bake_life.py [port]
# Then python tools/join_packs.py puts everything in the files that the game reads.
# It opens the game twice, with the railway only and with everything worked out, and saves what the first one lacks. The totals it prints belong in FULL_STREETS and FULL_PATHS (src/life.js).
import base64, json, os, sys, time, glob
from playwright.sync_api import sync_playwright
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); port = sys.argv[1] if len(sys.argv) > 1 else '8079'; only = set(sys.argv[2:]); out = 'data/packraw/life'; os.makedirs(out, exist_ok=True); have = ''
def page(p, mode):
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); g = b.new_page(viewport={'width': 640, 'height': 360}); g.set_default_timeout(400000)
    g.on('pageerror', lambda e: print('ERR', str(e)[:300])); g.on('console', lambda m: print('LOG', m.text[:200]) if m.type == 'error' else 0); g.route('**/__have.json', lambda r: r.fulfill(body=have, content_type='application/json'))
    g.goto(f'http://localhost:{port}/index.html?nomenu&keep&packs={mode}'); g.wait_for_function('!!window.APP?.shell', timeout=400000); g.evaluate("(async()=>{window.LP=await import('/tools/life_page.js');await LP.open()})()"); return b, g
with sync_playwright() as p:
    t = time.time(); b, g = page(p, 'bare'); have = g.evaluate('JSON.stringify(LP.keys())'); print('railway world', round(time.time() - t), 's', g.evaluate('LP.totals()')); b.close()
    b, g = page(p, '0'); T = g.evaluate('LP.totals()'); print('full world', round(time.time() - t), 's', T); R = g.evaluate("fetch('/__have.json').then(r=>r.json()).then(h=>LP.split(h))"); print(R['n']); print('all, city, city only', R['odd'])
    idx = json.load(open('data/packraw/index.json')); idx['life'] = {k: v for k, v in idx.get('life', {}).items() if only and k not in only}; old = set() if only else set(glob.glob(out + '/*.bin')); tot = 0; new = set()
    for k in R['squares']:
        if only and k not in only: continue      # python tools/bake_life.py 8179 i,j ...: only these squares, the others stay as they are
        if k not in idx['squares']: print('no pack for', k); continue
        f = f"{out}/{k.replace(',', '_')}.bin"; z = base64.b64decode(g.evaluate('k=>LP.make(k)', k)); open(f, 'wb').write(z); idx['life'][k] = len(z); tot += len(z); new.add(os.path.normpath(f))
    for f in old: 
        if os.path.normpath(f) not in new: os.remove(f)
    K = g.evaluate('LP.decks()')      # how high the street lies beside the rails of each level crossing
    for f in glob.glob('data/rail/*.json'):
        q = json.load(open(f, encoding='utf8')); d = q.get('extra', {}).get('decks')
        if d: q['extra']['decks'] = {n: K.get(n) for n in d}; json.dump(q, open(f, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
    T['stats'] = g.evaluate('APP.statsFixed()'); idx['all'] = T; json.dump(idx, open('data/packraw/index.json', 'w'), separators=(',', ':')); print(len(new), 'files', round(tot / 1e6, 2), 'MB', round(time.time() - t), 's'); b.close()
