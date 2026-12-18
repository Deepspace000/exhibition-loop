# The schools of the built suburbs: src/schooldata.js. Their grounds and names come from OpenStreetMap (amenity=school, cut out of the map file by a helper into a pickle);
# the buildings on each ground are the game's own (data/scene.json and data/lines/*.json), so the game can leave those out as plain blocks and build school buildings in their place (src/schools.js).
#   python tools/make_schools.py data/goldline/au/schools.pickle
# Each: { n: name, t: 0 state school / 1 private, l: 0 primary / 1 secondary / 2 both, g: outline of the ground, s: [x, z, turn] of the name sign by the street,
#         b: [[height, core (1: a building of the first map, 0: of a suburb pack), x, z, x, z, ...], ...] }
import pickle, sys, json, glob, math, collections, re
L = pickle.load(open(sys.argv[1], 'rb')); xy = lambda la, lo: ((lo - 153.027) * 98782.386, -(la + 27.455) * 110750)
def IN(p, x, z):
    c = False; j = len(p) - 1
    for i in range(len(p)):
        if (p[i][1] > z) != (p[j][1] > z) and x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]: c = not c
        j = i
    return c
area = lambda p: abs(sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p)))) / 2
SC = []
for s in L:
    t = s['t']
    if t.get('amenity') != 'school' or len(s['g']) < 4 or not t.get('name'): continue
    P = [xy(*q) for q in s['g']]
    if P[0] == P[-1]: P = P[:-1]
    if len(P) < 3 or area(P) < 1500 or area(P) > 600000: continue
    SC.append((t, P))
C = 50; key = lambda x, z: (math.floor(x / C), math.floor(z / C)); want = set()
for t, P in SC:
    xs = [p[0] for p in P]; zs = [p[1] for p in P]
    for i in range(math.floor(min(xs) / C) - 1, math.floor(max(xs) / C) + 2):
        for j in range(math.floor(min(zs) / C) - 1, math.floor(max(zs) / C) + 2): want.add((i, j))
roads = collections.defaultdict(list); bld = collections.defaultdict(list)
for f in ['data/scene.json'] + sorted(glob.glob('data/lines/*.json')):
    J = json.load(open(f, encoding='utf8')); core = 1 if f.endswith('scene.json') else 0
    for r in J.get('roads', []):
        if any(w in r.get('k', '') for w in ('footway', 'path', 'steps', 'cycleway', 'track', 'rail', 'corridor', 'platform', 'pedestrian', 'service')) or r.get('layer', 0) < 0 or r.get('br'): continue
        p = r['p']
        for a, b in zip(p, p[1:]):
            n = max(1, math.ceil(math.dist(a, b) / 25))
            for q in range(n + 1):
                k = key(a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n)
                if k in want: roads[k].append((a[0], a[1], b[0], b[1], (r.get('w') or 6) / 2))
    for b in J.get('buildings', []):
        p = b.get('p')
        if p and len(p) > 2:
            cx = sum(q[0] for q in p) / len(p); cz = sum(q[1] for q in p) / len(p)
            if key(cx, cz) in want: bld[key(cx, cz)].append((p, b.get('h') or 4, core, cx, cz, b.get('c') or ''))
def road(x, z):
    m = None; i0, j0 = key(x, z)
    for i in range(-1, 2):
        for j in range(-1, 2):
            for s in roads.get((i0 + i, j0 + j), []):
                dx, dz = s[2] - s[0], s[3] - s[1]; l2 = dx * dx + dz * dz or 1; t = max(0, min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l2)); d = math.hypot(s[0] + dx * t - x, s[1] + dz * t - z) - s[4]
                if m is None or d < m[0]: m = (d, math.atan2(dz, dx))
    return m
PRIV = re.compile(r"\b(college|grammar|st\.?|saint|catholic|christian|lutheran|anglican|adventist|montessori|steiner|baptist|islamic|academy|our lady|holy|sacred|marist|mercy|loreto|lourdes|mary|trinity|emmanuel|girls|boys)\b", re.I)
out = []; stat = collections.Counter(); R = lambda v: round(v, 1)
for t, P in sorted(SC, key=lambda q: -area(q[1])):
    cx = sum(p[0] for p in P) / len(P); cz = sum(p[1] for p in P) / len(P)
    if any(IN(o['_p'], cx, cz) for o in out): stat['inside another school'] += 1; continue
    xs = [p[0] for p in P]; zs = [p[1] for p in P]; B = []
    for i in range(math.floor(min(xs) / C), math.floor(max(xs) / C) + 1):
        for j in range(math.floor(min(zs) / C), math.floor(max(zs) / C) + 1):
            for p, h, core, bx, bz, c in bld.get((i, j), []):
                if IN(P, bx, bz) and area(p) > 12 and c != 'roof': B.append([R(h), core] + [R(v) for q in (p[:-1] if p[0] == p[-1] else p) for v in q])
    if not B: stat['no buildings of the game on it'] += 1; continue
    name = t['name']; op = t.get('operator:type', '')
    state = bool(re.search(r"\bstate\b", name, re.I)) or op in ('government', 'public')
    priv = not state      # (in Queensland every state school has State in its name)
    lv = t.get('isced:level', ''); hi = bool(re.search(r"\b(high|secondary|college|grammar)\b", name, re.I)) or '3' in lv; lo = bool(re.search(r"\b(primary|state school|junior)\b", name, re.I)) or lv.startswith('1'); level = 2 if hi and lo else 1 if hi else 0
    best = None      # the name sign: on the longest side of the ground that lies along a street
    for i in range(len(P)):
        a, b = P[i - 1], P[i]; ln = math.dist(a, b)
        if ln < 12: continue
        mx, mz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2; rd = road(mx, mz)
        if rd and rd[0] < 14 and (best is None or ln > best[0]):
            nx, nz = -(b[1] - a[1]) / ln, (b[0] - a[0]) / ln
            if not IN(P, mx + nx * 2, mz + nz * 2): nx, nz = -nx, -nz
            best = (ln, R(mx + nx * 2.2), R(mz + nz * 2.2), round(math.atan2(b[1] - a[1], b[0] - a[0]), 3), R(nx), R(nz))
    if not best: stat['no street beside it (no sign)'] += 1
    out.append(dict(n=name, t=1 if priv else 0, l=level, g=[R(v) for p in P for v in p], s=list(best[1:]) if best else None, b=B, _p=P)); stat['private' if priv else 'state'] += 1; stat['buildings'] += len(B)
for o in out: del o['_p']
open('src/schooldata.js', 'w', encoding='utf8', newline='\n').write("// The schools of the built suburbs (tools/make_schools.py): name, state (0) or private (1), primary (0) / secondary (1) / both (2), outline of the ground, name sign [x, z, turn, inward x, inward z], buildings [height, core, x, z, ...].\nexport const SCHOOLS = " + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ";\n")
import os; print(len(SC), 'school grounds in the region;', len(out), 'in built suburbs;', dict(stat), os.path.getsize('src/schooldata.js') // 1024, 'KB')
for o in out[:6] + out[-4:]: print(o['n'], o['t'], o['l'], len(o['b']))
