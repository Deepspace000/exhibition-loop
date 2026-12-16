# Makes the suburb packs (data/packs) of the lines in PACKED (src/lines.js). Run after the map data of one of them, or anything that builds houses, streets or trees, has changed:
#   python tools/make_rail.py && python tools/bake_packs.py [port] [square ...]
# It opens the game twice: once with the railway only, once with everything worked out, and saves what the first one lacks.
import base64, gzip, io, json, math, os, re, sys, time
from PIL import Image
from playwright.sync_api import sync_playwright
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); port = sys.argv[1] if len(sys.argv) > 1 else '8079'; only = sys.argv[2:]; out = 'data/packs'; os.makedirs(out + '/ground', exist_ok=True)
names = re.findall(r"'(\w+)'", re.search(r'PACKED = \[(.*?)\]', open('src/lines.js', encoding='utf8').read()).group(1)); SQ = set()
for n in names:      # every square that any house, street, park or tree of these lines reaches into
    q = json.load(open(f'data/lines/{n}.json', encoding='utf8')); pts = [p for k in ('buildings', 'roads', 'areas') for o in q[k] for p in o['p']] + [t for t in q['trees']]
    for p in pts: SQ.add((math.floor(p[0] / 800), math.floor(p[1] / 800)))
squares = [f'{i},{j}' for i, j in sorted(SQ)]; print(len(squares), 'squares'); sets = {}
def page(p, mode):
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); g = b.new_page(viewport={'width': 640, 'height': 360}); g.set_default_timeout(400000)
    g.on('pageerror', lambda e: print('ERR', str(e)[:300])); g.on('console', lambda m: print('LOG', m.text[:200]) if m.type == 'error' else 0)
    g.route('**/__have.bin', lambda r: r.fulfill(body=sets['have'], content_type='application/octet-stream'))
    g.goto(f'http://localhost:{port}/index.html?nomenu&keep&packs={mode}'); g.wait_for_function('!!window.APP?.shell', timeout=400000); g.evaluate("(async()=>{window.PP=await import('/tools/packs_page.js');window.b64=a=>{const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(s)};APP.lazy&&(APP.lazy.update=()=>{})})()"); return b, g
D = base64.b64decode
with sync_playwright() as p:
    t = time.time(); b, g = page(p, 'bare'); kit = g.evaluate('PP.kitCards(APP.scene)'); HA = {i: (D(a), D(c)) for i, a, c in g.evaluate('PP.heights().map(([i,a,c])=>[i,b64(a),b64(c)])')}
    sets['have'] = D(g.evaluate('S=>b64(PP.have(APP.scene,S,APP.squares.later))', only or squares)); print('railway world', round(time.time() - t), 's', len(sets['have']) // 8, 'pieces in these squares', flush=True); b.close()
    t = time.time(); b, g = page(p, '0'); print('full world', round(time.time() - t), 's')
    import array
    for i, a, c in g.evaluate('PP.heights().map(([i,a,c])=>[i,b64(a),b64(c)])'):      # ground that a street or a pond has changed
        if i not in names: continue
        f = f'data/rail/{i}.json'; q = json.load(open(f, encoding='utf8')); q['dh'] = []
        for new, old in zip((D(a), D(c)), HA[i]):
            N, O = array.array('f', new), array.array('f', old); at = [k for k in range(len(N)) if abs(N[k] - O[k]) > 0.01]; q['dh'] += [base64.b64encode(array.array('I', at).tobytes()).decode(), base64.b64encode(array.array('h', [round(N[k] * 100) for k in at]).tobytes()).decode()]; print(i, 'ground points changed', len(at))
        json.dump(q, open(f, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
    idx = {'squares': {}, 'sheets': {}, 'kit': {}}; stats = {}; lost = {}; tot = 0; todo = list(only or squares); fails = 0
    if only: idx = json.load(open(out + '/index.json'))
    while todo:      # a fresh page for every group: the whole map fills most of the memory a page may have
        part = todo[:30]
        try:
            g.evaluate("([S,C])=>fetch('/__have.bin').then(r=>r.arrayBuffer()).then(b=>{window.MK=PP.maker(APP.scene,S,new Float64Array(b),C,APP.squares.later)})", [part, kit]); got = {}
            for k in part: got[k] = g.evaluate('k=>MK.make(k)', k)
            R = g.evaluate('({own:MK.sheetIds(),lost:MK.lost,stats:MK.stats})'); pics = {i: g.evaluate('i=>MK.sheet(i)', i) for i in R['own'] if i not in idx['sheets']}
        except Exception as e:
            fails += 1; print('again', part[0], str(e)[:80], flush=True)
            if fails > 4: raise
            try: b.close()
            except Exception: pass
            b, g = page(p, '0'); continue
        for k, r in got.items():
            f = f"{out}/{k.replace(',', '_')}.bin"; idx['squares'].pop(k, None)
            if r: z = D(r); open(f, 'wb').write(z); idx['squares'][k] = len(z); tot += len(z)
        for i, q in pics.items():
            same = q[1] == q[0]; idx['sheets'][i] = [1, 2 if same else 1 if q[1] else 0]      # 2: at night the same picture
            for w, n in zip(q, ('', '-night')):
                if w and not (n and same): Image.open(io.BytesIO(D(w))).save(f'{out}/{i}{n}.webp', quality=86, method=6)
        for k, v in R['stats'].items(): q = stats.setdefault(k, [0, 0]); q[0] += v[0]; q[1] += v[1]
        for k, v in R['lost'].items(): lost[k] = lost.get(k, 0) + v
        todo = todo[30:]; print(len(todo), 'squares left', round(tot / 1e6, 1), 'MB', round(time.time() - t), 's', flush=True)
        b.close(); b, g = page(p, '0') if todo or not only else (b, g)
    print(len(idx['squares']), 'packs', round(tot / 1e6, 1), 'MB'); print('not found in the city:', lost); print('; '.join(f'{k} {v[0]} {v[1]//1000}k' for k, v in sorted(stats.items(), key=lambda q: -q[1][1])[:40]))
    if not only:
        for i in names:
            for s, n in zip(g.evaluate('i=>APP.ground.bake(i).map(c=>c.toDataURL("image/png").split(",")[1])', i), ('', '-night')): f = f'{out}/ground/{i}{n}.webp'; Image.open(io.BytesIO(D(s))).convert('RGB').save(f, quality=80, method=4); print(f, os.path.getsize(f) // 1000, 'KB')
    idx['kit'] = {n: [len(kit[n]['m']), len(kit[n]['g'])] for n in {**idx['kit'], **stats} if n in kit}; json.dump(idx, open(out + '/index.json', 'w'), separators=(',', ':')); b.close()
