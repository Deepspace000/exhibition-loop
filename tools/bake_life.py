# Makes the second file of every suburb pack (data/packraw/life): streets, traffic lights, parked cars, house outlines, wires, lamps, parks and people. Run after tools/bake_packs.py, or alone when only these have changed:
#   python tools/bake_life.py [port]
# Then python tools/join_packs.py puts everything in the files that the game reads.
# It opens the game twice, with the railway only and with everything worked out, and saves what the first one lacks. The totals it prints belong in FULL_STREETS and FULL_PATHS (src/life.js).
import base64, json, os, re, sys, time, glob
import part_full as PF
from playwright.sync_api import sync_playwright
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); port = sys.argv[1] if len(sys.argv) > 1 else '8079'; only = set(sys.argv[2:]); out = 'data/packraw/life'; os.makedirs(out, exist_ok=True); have = ''
NEW = os.environ.get('NEW', '').split()      # set by tools/bake_new.py: only these sections are new
def page(p, mode, full=''):
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); g = b.new_page(viewport={'width': 640, 'height': 360}); g.set_default_timeout(400000)
    g.on('pageerror', lambda e: print('ERR', str(e)[:300])); g.on('console', lambda m: print('LOG', m.text[:200]) if m.type == 'error' else 0); g.route('**/__have.json', lambda r: r.fulfill(body=have, content_type='application/json'))
    g.goto(f'http://localhost:{port}/index.html?nomenu&keep&packs={mode}{full}'); g.wait_for_function('!!window.APP?.shell', timeout=400000); g.evaluate("(async()=>{window.LP=await import('/tools/life_page.js');await LP.open()})()"); return b, g
with sync_playwright() as p:
    t = time.time(); b, g = page(p, 'bare'); have = g.evaluate('JSON.stringify(LP.keys())'); print('railway world', round(time.time() - t), 's', g.evaluate('LP.totals()')); b.close()
    if NEW:      # a part of the map at a time; the totals are the old ones and what each new section adds to the railway world
        num = lambda s: float(re.sub('[^0-9.]', '', s) or 0)
        def total(o, n, w):
            if isinstance(w, dict): return {k: total(o.get(k, 0), n.get(k, 0), v) for k, v in w.items()}
            if isinstance(w, list):
                if len(w) == 2 and isinstance(w[0], str) and isinstance(w[1], str):
                    if not re.match(r'[\d,.]+( \w+)?$', w[1]): return w
                    v = max(num(o[1]), num(w[1])) if num(n[1]) == num(w[1]) else num(o[1]) + num(w[1]) - num(n[1]); return [w[0], re.sub(r'[\d,.]+', f'{v:,.0f}', w[1], count=1)]
                if len(w) == 2 and isinstance(w[0], str): return [w[0], total(o[1], n[1], w[1])]
                return [total(next((a for a in o if a[0] == q[0]), q), next((a for a in n if a[0] == q[0]), q), q) for q in w]
            return max(o, w) if n == w else o + w - n
        idx = json.load(open('data/packraw/index.json')); idx.setdefault('life', {}); Q = sorted(only, key=lambda k: (int(k.split(',')[1]), int(k.split(',')[0]))); tot = 0; done = set()
        b, g = page(p, 'bare'); N = g.evaluate('LP.totals()'); N['stats'] = g.evaluate('APP.statsFixed()'); b.close(); T = idx['all']
        FRESH = os.environ['FRESH'].split()      # without the neighbours, which were counted before
        for i in range(0, len(FRESH), 5):
            b, g = page(p, '0', '&full=' + ','.join(FRESH[i:i + 5])); W = g.evaluate('LP.totals()'); W['stats'] = g.evaluate('APP.statsFixed()'); T = total(T, N, W); b.close(); print('totals', FRESH[i:i + 5], round(time.time() - t), 's', flush=True)
        idx['all'] = T; print(json.dumps(T))
        for i in range(0, len(Q), 70):
            part = Q[i:i + 70]; fl = PF.beside(PF.of(part)); b, g = page(p, '0', '&full=' + ','.join(fl)); R = g.evaluate("fetch('/__have.json').then(r=>r.json()).then(h=>LP.split(h))"); have_k = set(R['squares'])
            for k in part:
                if k not in have_k: idx['life'].pop(k, None); continue
                if k not in idx['squares']: print('no pack for', k); continue
                z = base64.b64decode(g.evaluate('k=>LP.make(k)', k)); open(f"{out}/{k.replace(',', '_')}.bin", 'wb').write(z); idx['life'][k] = len(z); tot += len(z); done.add(k)
            K = g.evaluate('LP.decks()')
            for n in fl:
                if n not in NEW: continue
                f = f'data/rail/{n}.json'; q = json.load(open(f, encoding='utf8')); d = q.get('extra', {}).get('decks')
                if d: q['extra']['decks'] = {s: K[s] if K.get(s) is not None else d[s] for s in d}; json.dump(q, open(f, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
            b.close(); print(len(done), 'of', len(Q), round(tot / 1e6, 1), 'MB', round(time.time() - t), 's', flush=True)
        json.dump(idx, open('data/packraw/index.json', 'w'), separators=(',', ':')); sys.exit()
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
