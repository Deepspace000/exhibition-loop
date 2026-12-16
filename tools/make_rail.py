# Makes the small railway file of each line whose suburbs are kept in packs (data/rail/<line>.json): tracks, platforms, signals, the ground heights and the water.
# The houses, streets and trees come from the packs (tools/bake_packs.py).   python tools/make_rail.py
import json, math, os, re
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); os.makedirs('data/rail', exist_ok=True)
names = re.findall(r"'(\w+)'", re.search(r'PACKED = \[(.*?)\]', open('src/lines.js', encoding='utf8').read()).group(1))
pts = lambda o: [o] if isinstance(o, list) and len(o) > 1 and all(isinstance(v, (int, float)) for v in o[:2]) else [p for v in (o.values() if isinstance(o, dict) else o if isinstance(o, list) else []) for p in pts(v)]
key = lambda p: (math.floor(p[0] * 2 + 0.5), math.floor(p[1] * 2 + 0.5))
every = re.findall(r"'(\w+)'", re.search(r'LINES = \[(.*?)\]', open('src/lines.js', encoding='utf8').read()).group(1))
ends = {key(r['p'][e]) for f in ['data/scene.json'] + [f'data/lines/{n}.json' for n in every] for r in json.load(open(f, encoding='utf8'))['roads'] if r.get('tn') for e in (0, -1)}      # where any road tunnel ends
for n in names:
    q = json.load(open(f'data/lines/{n}.json', encoding='utf8')); q['slim'] = 1
    own = [b for b in q['buildings'] if b.get('c') == 'stadium' and b.get('holes')]      # outlines that a hand-built place needs (src/eastside.js: the Gabba); the packs leave such models to the game
    P = [p for o in q['platforms'] for p in pts(o)]; close = lambda b: any(abs(b['p'][0][0] - x) < 90 and abs(b['p'][0][1] - z) < 90 for x, z in (p[:2] for p in P))
    q['extra'] = {'tunnels': [r for r in q['roads'] if r.get('tn')], 'open': [r['p'][e] for r in q['roads'] if not r.get('tn') for e in (0, -1) if key(r['p'][e]) in ends], 'roofs': [b for b in q['buildings'] if b.get('c') in ('roof', 'shelter', 'carport') and close(b)]}
    for k in ('buildings', 'roads', 'trees', 'pois', 'roadnodes', 'footbridges'): q[k] = []
    q['areas'] = [a for a in q['areas'] if a['k'] in ('railway', 'water')]; q['streets'] = {'lanes': {}, 'turn': {}, 'bus': {}, 'power': {}, 'shops': [], 'signals': []}; q['base'] = {}
    q['buildings'] = own
    f = f'data/rail/{n}.json'; old = json.load(open(f, encoding='utf8')) if os.path.exists(f) else {}
    if 'dh' in old: q['dh'] = old['dh']
    json.dump(q, open(f, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False); print(n, os.path.getsize(f) // 1000, 'KB')
