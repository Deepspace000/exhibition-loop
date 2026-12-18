# The petrol stations of the built suburbs: src/fueldata.js. Where they are comes from OpenStreetMap (amenity=fuel), cut out of the map file by a helper into a pickle;
# how each one stands is worked out here from the game's own buildings and streets (data/scene.json and data/lines/*.json):
#   python tools/make_fuel.py data/goldline/au/fuel.pickle
# Each: [x, z, turn of the long side (rad), length, width, side the street is on (+1/-1), metres to the street, flags: 1 the map has the canopy as a roof-only building (not drawn as a block: fuel.js), 2 a shop is added]
# No names or brands are kept.
import pickle, sys, json, glob, math, collections
L = pickle.load(open(sys.argv[1], 'rb')); xy = lambda la, lo: ((lo - 153.027) * 98782.386, -(la + 27.455) * 110750); ST = []; seen = []
for s in sorted(L, key=lambda s: -len(s['g'])):      # outlines first: a point inside one is the same station
    P = [xy(*q) for q in s['g']]; cx = sum(p[0] for p in P) / len(P); cz = sum(p[1] for p in P) / len(P)
    if any(abs(cx - a) < 45 and abs(cz - b) < 45 for a, b in seen): continue
    seen.append((cx, cz)); ST.append((cx, cz, P[:-1] if len(P) > 3 else None))
C = 40; key = lambda x, z: (math.floor(x / C), math.floor(z / C)); want = set()
for x, z, _ in ST:
    for i in range(-4, 5):
        for j in range(-4, 5): want.add(key(x + i * C, z + j * C))
roads = collections.defaultdict(list); bld = collections.defaultdict(list); nb = 0
for f in ['data/scene.json'] + sorted(glob.glob('data/lines/*.json')):
    J = json.load(open(f, encoding='utf8'))
    for r in J.get('roads', []):
        if any(w in r.get('k', '') for w in ('footway', 'path', 'steps', 'cycleway', 'track', 'rail', 'corridor', 'platform', 'pedestrian')) or r.get('layer', 0) < 0 or r.get('br'): continue
        p = r['p']
        for a, b in zip(p, p[1:]):
            n = max(1, math.ceil(math.dist(a, b) / 20))
            for s in range(n + 1):
                k = key(a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n)
                if k in want: roads[k].append((a[0], a[1], b[0], b[1], (r.get('w') or 6) / 2))
    for b in J.get('buildings', []):
        p = b.get('p')
        if p and len(p) > 2 and key(*p[0]) in want: bld[key(*p[0])].append((p, b.get('c') or '')); nb += 1
def around(m, x, z, r=1):
    o = []; i0, j0 = key(x, z)
    for i in range(-r, r + 1):
        for j in range(-r, r + 1): o += m.get((i0 + i, j0 + j), [])
    return o
def road(x, z):
    m = None
    for s in set(around(roads, x, z, 2)):
        dx, dz = s[2] - s[0], s[3] - s[1]; l2 = dx * dx + dz * dz or 1; t = max(0, min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l2)); px, pz = s[0] + dx * t, s[1] + dz * t; d = math.hypot(px - x, pz - z) - s[4]
        if m is None or d < m[0]: m = (d, px, pz, math.atan2(dz, dx))
    return m
def IN(p, x, z):
    c = False; j = len(p) - 1
    for i in range(len(p)):
        if (p[i][1] > z) != (p[j][1] > z) and x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]: c = not c
        j = i
    return c
def area(p): return abs(sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p)))) / 2
def rect(P):
    best = None
    for d in range(0, 180, 3):
        a = math.radians(d); c, s = math.cos(a), math.sin(a); U = [x * c + z * s for x, z in P]; V = [-x * s + z * c for x, z in P]; A = (max(U) - min(U)) * (max(V) - min(V))
        if best is None or A < best[0]: best = (A, a, (min(U) + max(U)) / 2, (min(V) + max(V)) / 2, max(U) - min(U), max(V) - min(V), c, s)
    _, a, u, v, Ln, W, c, s = best; x, z = u * c - v * s, u * s + v * c
    if W > Ln: Ln, W = W, Ln; a += math.pi / 2
    return dict(x=x, z=z, yaw=a, L=Ln, W=W)
out = []; stat = collections.Counter()
for fx, fz, poly in ST:
    near = around(bld, fx, fz, 3)
    if not any(math.hypot(p[0][0] - fx, p[0][1] - fz) < 150 for p, c in near): stat['not in a built suburb'] += 1; continue
    inside = lambda x, z, skip=(): any(IN(p, x, z) for p, c in around(bld, x, z) if id(p) not in skip)
    roofs = sorted(((area(p), rect(p), p) for p, c in near if c == 'roof'), key=lambda o: -o[0]); roofs = [o for o in roofs if 45 < o[0] < 1400 and (IN(poly, o[1]['x'], o[1]['z']) if poly else math.hypot(o[1]['x'] - fx, o[1]['z'] - fz) < 32)]
    if roofs: q = roofs[0][1]; q['L'] = min(q['L'], 46); q['W'] = max(6.5, min(q['W'], 22)); q['mapped'] = 1; gone = {id(o[2]) for o in roofs}
    else:
        r0 = road(fx, fz); gone = set()
        if not r0 or r0[0] > 60: stat['no street near'] += 1; continue
        yaw, Ln, W = r0[3], 19, 9; to = math.atan2(r0[2] - fz, r0[1] - fx); q = None
        for back in (0, 6, -6, 12, 18, -12):
            x, z = fx + math.cos(to) * back, fz + math.sin(to) * back; free = True
            for u in (-0.5, 0, 0.5):
                for v in (-0.5, 0, 0.5):
                    px, pz = x + math.cos(yaw) * u * Ln - math.sin(yaw) * v * W, z + math.sin(yaw) * u * Ln + math.cos(yaw) * v * W; rd = road(px, pz)
                    if inside(px, pz) or (rd and rd[0] < 1.5): free = False
            if free: q = dict(x=x, z=z, yaw=yaw, L=Ln, W=W, mapped=0); break
        if not q: stat['no room'] += 1; continue
    rd = road(q['x'], q['z'])
    if not rd: stat['no street near'] += 1; continue
    to = math.atan2(rd[2] - q['z'], rd[1] - q['x']); cs, sn = math.cos(q['yaw']), math.sin(q['yaw']); side = 1 if math.cos(to) * -sn + math.sin(to) * cs >= 0 else -1
    shop = not any(c != 'roof' and any(math.hypot(a - q['x'], b - q['z']) < q['W'] / 2 + 24 for a, b in p) for p, c in around(bld, q['x'], q['z'], 1))
    if shop:
        d = q['W'] / 2 + 7.5; x, z = q['x'] + sn * side * d, q['z'] - cs * side * d
        for u in (-6, 0, 6):
            for v in (-3.5, 0, 3.5):
                px, pz = x + cs * u - sn * v, z + sn * u + cs * v; r2 = road(px, pz)
                if inside(px, pz) or (r2 and r2[0] < 1): shop = False
    out.append([round(q['x'], 1), round(q['z'], 1), round(q['yaw'], 3), round(q['L'], 1), round(q['W'], 1), side, round(max(0, rd[0]), 1), q['mapped'] | (2 if shop else 0)]); stat['mapped canopy' if q['mapped'] else 'canopy placed'] += 1; stat['shop added'] += shop
out.sort(); open('src/fueldata.js', 'w', encoding='utf8', newline='\n').write('// The petrol stations of the built suburbs (tools/make_fuel.py): [x, z, turn, length, width, street side, metres to the street, flags]\nexport const FUEL = ' + json.dumps(out, separators=(',', ':')) + ';\n')
print(len(ST), 'in the region;', len(out), 'in built suburbs;', dict(stat), '; buildings looked at', nb)
