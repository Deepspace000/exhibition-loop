# Makes the suburb packs (data/packraw, and their pictures in data/packs) of the lines in PACKED (src/lines.js). Run after the map data of one of them, or anything that builds houses, streets or trees, has changed:
#   python tools/find_need.py && python tools/make_rail.py && python tools/bake_packs.py [port] [square ...]        then tools/bake_life.py and tools/join_packs.py
# For a long run give it the port of a frozen copy of the program (tools/snapshot.py).
# It opens the game twice: once with the railway only, once with everything worked out, and saves what the first one lacks.
import array, base64, io, json, math, multiprocessing, os, re, sys, tempfile, time
from PIL import Image
from playwright.sync_api import sync_playwright
import part_full as PF
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); port = sys.argv[1] if len(sys.argv) > 1 else '8079'; only = sys.argv[2:]; out = 'data/packs'; raw = 'data/packraw'; [os.makedirs(d, exist_ok=True) for d in (out + '/ground', raw)]
names = re.findall(r"'(\w+)'", re.search(r'PACKED = \[(.*?)\]', open('src/lines.js', encoding='utf8').read()).group(1)); SQ = set()
for n in names:      # every square that any house, street, park or tree of these lines reaches into
    q = json.load(open(f'data/lines/{n}.json', encoding='utf8')); pts = [p for k in ('buildings', 'roads', 'areas') for o in q[k] for p in o['p']] + [t for t in q['trees']]
    for o in q['roads']:      # a long straight stretch may cross a square without a corner in it
        for a, b in zip(o['p'], o['p'][1:]): n = int(math.dist(a, b) // 200); pts += [[a[0] + (b[0] - a[0]) * i / (n + 1), a[1] + (b[1] - a[1]) * i / (n + 1)] for i in range(1, n + 1)]
    for p in pts: SQ.add((math.floor(p[0] / 800), math.floor(p[1] / 800)))
squares = [f'{i},{j}' for i, j in sorted(SQ)]; D = base64.b64decode; HAVE = os.path.join(tempfile.gettempdir(), 'btel_have.bin'); GROUP = 30
NEW = os.environ.get('NEW', '').split()      # set by tools/bake_new.py: only these sections are new
def page(p, mode, have=None, full=''):
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); g = b.new_page(viewport={'width': 640, 'height': 360}); g.set_default_timeout(600000); bad = []; g.on('requestfailed', lambda r: bad.append(r.url))
    g.on('pageerror', lambda e: print('ERR', str(e)[:300], flush=True)); g.on('console', lambda m: print('LOG', m.text[:200], flush=True) if m.type == 'error' else 0)
    g.route('**/__have.bin', lambda r: r.fulfill(body=have, content_type='application/octet-stream'))
    g.goto(f'http://localhost:{port}/index.html?nomenu&keep&packs={mode}{full}'); g.wait_for_function('!!window.APP?.frame', timeout=600000); bad = [u for u in bad if '8179' in u or '8079' in u]
    if bad: raise RuntimeError('files that did not arrive: ' + ' '.join(bad[:3]))
    g.evaluate("(async()=>{window.PP=await import('/tools/packs_page.js');window.b64=a=>{const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(s)};APP.lazy&&(APP.lazy.update=()=>{})})()"); return b, g
def heights(g, ids): return [r for i in ids for r in g.evaluate('n=>PP.heights().filter(q=>q[0]===n).map(([i,a,c])=>[i,b64(a),b64(c)])', i)]      # one section at a time: all at once is too much for one answer
def group(a):      # one group of squares in a page of its own: the whole map fills most of the memory a page may have
    part, kit = a; have = open(HAVE, 'rb').read()
    for again in range(4):
        b = None
        try:
            with sync_playwright() as p:
                b, g = page(p, '0', have, PF.query(PF.of(part)) if NEW else ''); g.evaluate("([S,C])=>fetch('/__have.bin').then(r=>r.arrayBuffer()).then(b=>{window.MK=PP.maker(APP.scene,S,new Float64Array(b),C,APP.squares.later)})", [part, kit]); got = {}
                for k in part:
                    r = g.evaluate('k=>MK.make(k)', k); got[k] = 0
                    if r: z = D(r); open(f"{raw}/{k.replace(',', '_')}.bin", 'wb').write(z); got[k] = len(z)
                R = g.evaluate('({own:MK.sheetIds(),lost:MK.lost,stats:MK.stats})'); sheets = {}
                for i in R['own']:
                    q = g.evaluate('i=>MK.sheet(i)', i); same = q[1] == q[0]; sheets[i] = [1, 2 if same else 1 if q[1] else 0]      # 2: at night the same picture
                    for w, n in zip(q, ('', '-night')):
                        if w and not (n and same) and not os.path.exists(f'{out}/{i}{n}.webp'): Image.open(io.BytesIO(D(w))).save(f'{out}/{i}{n}.{os.getpid()}.webp', quality=86, method=6); os.replace(f'{out}/{i}{n}.{os.getpid()}.webp', f'{out}/{i}{n}.webp')
                b.close(); return got, sheets, R['lost'], R['stats']
        except Exception as e: print('again', part[0], str(e)[:200], flush=True); time.sleep(5)
    raise RuntimeError('squares from ' + part[0] + ' not made')
if __name__ == '__main__':
    print(len(squares), 'squares of', len(names), 'sections', flush=True); t = time.time()
    with sync_playwright() as p:
        b, g = page(p, 'bare'); kit = g.evaluate('PP.kitCards(APP.scene)'); HA = {i: (D(a), D(c)) for i, a, c in heights(g, NEW or names)}
        have = D(g.evaluate('S=>b64(PP.have(APP.scene,S,APP.squares.later))', only or squares)); open(HAVE, 'wb').write(have); print('railway world', round(time.time() - t), 's', len(have) // 8, 'pieces in these squares', flush=True); b.close()
        for mine in [NEW[i:i + 3] for i in range(0, len(NEW), 3)] or [[]]:
            b, g = page(p, '0', None, PF.query(set().union(*(PF.SQ[n] for n in mine))) if mine else ''); print('full world', mine, round(time.time() - t), 's', flush=True)
            for i, a, c in heights(g, mine or names):      # ground that a street or a pond has changed
                if i not in (mine or names): continue
                f = f'data/rail/{i}.json'; q = json.load(open(f, encoding='utf8')); q['dh'] = []; n = 0
                for new, old in zip((D(a), D(c)), HA[i]):
                    N, O = array.array('f', new), array.array('f', old); at = [k for k in range(len(N)) if abs(N[k] - O[k]) > 0.01]; n = max(n, len(at)); q['dh'] += [base64.b64encode(array.array('I', at).tobytes()).decode(), base64.b64encode(array.array('h', [max(-32768, min(32767, round(N[k] * 100))) for k in at]).tobytes()).decode()]
                print(i, 'ground points changed', n, flush=True); json.dump(q, open(f, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
            GR = os.environ.get('GROUND', '').split() if only and not mine else mine or names      # with a list of squares: GROUND='line line' names the sections whose painted ground is made again
            if GR:
                os.makedirs(out + '/ground', exist_ok=True)
                for i in GR:
                    for s, n in zip(g.evaluate('async i=>(await APP.ground.wild(),APP.ground.bake(i)).map(c=>c.toDataURL("image/png").split(",")[1])', i), ('', '-night')): Image.open(io.BytesIO(D(s))).convert('RGB').save(f'{out}/ground/{i}{n}.webp', quality=80, method=4)
                print('ground pictures', round(sum(os.path.getsize(f'{out}/ground/{f}') for f in os.listdir(out + '/ground')) / 1e6, 1), 'MB', round(time.time() - t), 's', flush=True)
            b.close()
    idx = {'squares': {}, 'sheets': {}, 'kit': {}}; stats = {}; lost = {}; todo = list(only or squares); old = [f'{d}/{f}' for d in (out, raw) for f in os.listdir(d) if f.endswith(('.bin', '.webp'))]
    if only: idx = json.load(open(raw + '/index.json'))
    else: [os.remove(f) for f in old]
    parts = [todo[i:i + GROUP] for i in range(0, len(todo), GROUP)]; done = 0
    with multiprocessing.Pool(min(3, len(parts)), maxtasksperchild=1) as P:
        for got, sheets, L, T in P.imap_unordered(group, [(q, kit) for q in parts]):
            for k, n in got.items(): idx['squares'].pop(k, None); idx['squares'].update({k: n} if n else {})
            idx['sheets'].update(sheets); done += len(got)
            for k, v in T.items(): q = stats.setdefault(k, [0, 0]); q[0] += v[0]; q[1] += v[1]
            for k, v in L.items(): lost[k] = lost.get(k, 0) + v
            print(done, 'of', len(todo), 'squares', round(sum(idx['squares'].values()) / 1e6, 1), 'MB', round(time.time() - t), 's', flush=True)
    print(len(idx['squares']), 'packs', round(sum(idx['squares'].values()) / 1e6, 1), 'MB'); print('not found in the city:', lost); print('; '.join(f'{k} {v[0]} {v[1]//1000}k' for k, v in sorted(stats.items(), key=lambda q: -q[1][1])[:40]))
    idx['kit'] = {n: [len(kit[n]['m']), len(kit[n]['g'])] for n in {**idx['kit'], **stats} if n in kit}; idx['squares'] = dict(sorted(idx['squares'].items())); json.dump(idx, open(raw + '/index.json', 'w'), separators=(',', ':'))
