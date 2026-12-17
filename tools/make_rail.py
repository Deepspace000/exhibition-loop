# Makes the small railway file of each line whose suburbs are kept in packs (data/rail/<line>.json): tracks, platforms, signals, the ground heights and the water.
# The houses, streets and trees come from the packs (tools/bake_packs.py).   python tools/make_rail.py
import json, math, os, re
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); os.makedirs('data/rail', exist_ok=True)
names = re.findall(r"'(\w+)'", re.search(r'PACKED = \[(.*?)\]', open('src/lines.js', encoding='utf8').read()).group(1))
pts = lambda o: [o] if isinstance(o, list) and len(o) > 1 and all(isinstance(v, (int, float)) for v in o[:2]) else [p for v in (o.values() if isinstance(o, dict) else o if isinstance(o, list) else []) for p in pts(v)]
key = lambda p: (math.floor(p[0] * 2 + 0.5), math.floor(p[1] * 2 + 0.5))
every = re.findall(r"'(\w+)'", re.search(r'LINES = \[(.*?)\]', open('src/lines.js', encoding='utf8').read()).group(1))
ends = {key(r['p'][e]) for f in ['data/scene.json'] + [f'data/lines/{n}.json' for n in every] for r in json.load(open(f, encoding='utf8'))['roads'] if r.get('tn') for e in (0, -1)}      # where any road tunnel ends
# the level crossings (SITES in src/crossings.js): their streets are needed with the railway
sites = [(m[0] or m[1], float(m[2]), float(m[3]), (float(m[4]), float(m[5])) if m[4] else None) for m in re.findall(r"""name: (?:'([^']*)'|"([^"]*)"), at: \[([-\d.]+), ([-\d.]+)\], pub: true(?:, node: \[([-\d.]+), ([-\d.]+)\])?""", open('src/crossings.js', encoding='utf8').read())]
seg = lambda x, z, a, b: math.dist((x, z), [a[i] + (b[i] - a[i]) * max(0, min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (math.dist(a, b) ** 2 or 1))) for i in (0, 1)])
big = lambda r: r['w'] > 6.4 and re.match('motorway|trunk|primary|secondary|tertiary|residential|unclassified|living', r['k']) and '_link' not in r['k']
def crossing(r, s): return big(r) and (min(math.dist(r['p'][0], s[3]), math.dist(r['p'][-1], s[3])) < 1.5 if s[3] else min((seg(s[1], s[2], a, b) for a, b in zip(r['p'], r['p'][1:])), default=99) < 7)
print(len(sites), 'public level crossings')
keep = {k: {tuple(q) for q in L} for k, L in json.load(open('tools/need.json')).items()} if os.path.exists('tools/need.json') else {}      # what hand-made places look up (tools/find_need.py)
for n in names:
    q = json.load(open(f'data/lines/{n}.json', encoding='utf8')); q['slim'] = 1
    own = [b for b in q['buildings'] if b.get('c') == 'stadium' and b.get('holes')]      # outlines that a hand-built place needs (src/eastside.js: the Gabba); the packs leave such models to the game
    q['extra'] = {'tunnels': [r for r in q['roads'] if r.get('tn')], 'open': [r['p'][e] for r in q['roads'] if not r.get('tn') for e in (0, -1) if key(r['p'][e]) in ends]}
    here = {s[0]: [r for r in q['roads'] if crossing(r, s)] for s in sites}; q['extra']['cross'] = [r for r in q['roads'] if any(r in L for L in here.values())]
    for k in ('roads', 'buildings', 'areas'): q['extra'][k] = [o for o in q[k] if o['p'] and (len(o['p']), round(o['p'][0][0], 2), round(o['p'][0][1], 2)) in keep.get(k, ())]
    for k in ('buildings', 'roads', 'trees', 'pois', 'roadnodes', 'footbridges'): q[k] = []
    q['areas'] = [a for a in q['areas'] if a['k'] in ('railway', 'water')]; q['streets'] = {'lanes': {}, 'turn': {}, 'bus': {}, 'power': {}, 'shops': [], 'signals': []}; q['base'] = {}
    q['buildings'] = own
    f = f'data/rail/{n}.json'; old = json.load(open(f, encoding='utf8')) if os.path.exists(f) else {}
    if 'dh' in old: q['dh'] = old['dh']
    q['extra']['decks'] = {s: old.get('extra', {}).get('decks', {}).get(s) for s, L in here.items() if L}; [print('  level crossing', s, len(L)) for s, L in here.items() if L]      # the heights are filled in by tools/bake_life.py
    json.dump(q, open(f, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False); print(n, os.path.getsize(f) // 1000, 'KB')
