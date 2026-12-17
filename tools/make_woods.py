"""Where the forests of the islands stand, for src/wildwood.js:   python tools/make_woods.py <source folder of the Stradbroke model>
Writes woods/north.png, south.png (Stradbroke) and bribie.png, one grey picture each with a dot for every 12 m, and woods/woods.json (where they lie).
0 nothing, 1 dry forest, 2 trees behind a beach, 3 paperbark swamp, 4 mangroves, 5 heath, 6 trees between houses, 7 low bushes only."""
import gzip, json, math, os, sys
import cv2, numpy as np, shapely as sh
from shapely.geometry import LineString, Polygon, box
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); D, O, S, C = R + '/data', R + '/woods', sys.argv[1], 12; os.makedirs(O, exist_ok=True); info = {k: v for k, v in (json.load(open(O + '/woods.json')) if os.path.exists(O + '/woods.json') else {}).items() if k in ('boondall', 'gcnorth', 'gcsouth')}      # that one is made by make_boondall.py
rat, off = np.array([98782.386 / 98837, 110750 / 110805]), np.array([42772.773138, 23811.25])      # from the model's own metres to ours
def save(name, G, x, z, c):
    cv2.imwrite(f'{O}/{name}.png', G, [cv2.IMWRITE_PNG_COMPRESSION, 9]); info[name] = [round(x, 1), round(z, 1), c[0], c[1], G.shape[1], G.shape[0]]; print(name, G.shape, {i: round((G == i).sum() * c[0] * c[1] / 1e4) for i in range(8)}, 'ha', os.path.getsize(f'{O}/{name}.png') // 1024, 'KB')
WIDE = dict(residential=6.4, secondary=8, tertiary=7, unclassified=5.6, secondary_link=6, service=4.5, track=3.4, runway=60, footway=1.8, path=1.3, steps=1.5)
for k, name in ((0, 'north'), (1, 'south')):
    q = np.load(f'{S}/design{k}.npz', allow_pickle=False); X, Z, d = (int(q[v]) for v in 'XZd'); wc, wet, pond, sand, dist, y = q['wc'], q['wet'], q['pond'].copy(), q['sand'], q['dist'].astype(float), q['elev'] / 64.; n1 = gaussian_filter(np.random.default_rng(5 + k).standard_normal(wc.shape).astype('float32'), 110 / d); n1 /= n1.std()
    if k: pond[round((16450 - Z) / d):round((17600 - Z) / d)] = False
    I = json.loads(gzip.open(f'{S}/layout{k}.gz').read()); no = np.zeros(wc.shape, 'uint8'); px = lambda p: np.int32(np.rint((np.asarray(p) - [X, Z]) / d * 16)); house = no.copy()
    for t, g in I['p']:
        for l in sh.get_parts(sh.from_wkb(bytes.fromhex(g) if isinstance(g, str) else g)):
            p = sh.get_coordinates(l)
            if len(p) > 1: cv2.polylines(no, [px(p)], False, 1, max(1, math.ceil((WIDE.get(t, 4) + 3.5) / d)), shift=4)
    for x, zz, w, l, a, *_ in I['b']: r = math.hypot(w, l) / 2 + 3; c = tuple(int(v) for v in px([x, zz])); cv2.circle(no, c, int(r / d * 16), 1, -1, shift=4); cv2.circle(house, c, int((r + 22) / d * 16), 1, -1, shift=4)
    G = np.zeros(wc.shape, 'uint8'); land = (dist > 14) & ~pond; tree, grass = np.isin(wc, (10, 20)), wc == 30
    G[land & ~sand & (wc != 60)] = 5; G[land & tree & ~sand] = 1; G[land & grass & (n1 > -.4)] = 1; G[land & (dist < 122) & ~sand & (wc != 60)] = 2; G[land & ~sand & (wet | (wc == 90)) & (y < 7)] = 3; G[land & sand & (dist > 30) & (dist < 120) & (n1 > .2)] = 7
    G[wc == 95] = 4; G[(house > 0) & (G > 0) & (G != 4)] = 6; G[(no > 0) | pond] = 0; save(name, G, X * rat[0] + off[0] - d / 2 * rat[0], Z * rat[1] + off[1] - d / 2 * rat[1], [d * rat[0], d * rat[1]])
# ---- Bribie Island: the map of OpenStreetMap, the detailed one where there is one
x0, z0, x1, z1 = 7572, -74000, 20400, -38850; w, h = (x1 - x0) // C, (z1 - z0) // C; B = box(x0, z0, x1, z1); G = np.zeros((h, w), 'uint8'); P = lambda a: np.int32(np.rint((np.asarray(a)[:, :2] - [x0, z0]) / C * 16)); xy = lambda g: [((p['lon'] - 153.027) * 98782.386, -(p['lat'] + 27.455) * 110750) for p in g]
fill = lambda p, v, M=None: cv2.fillPoly(G if M is None else M, [P(p)], v, shift=4); water, sea = np.zeros_like(G), np.zeros_like(G); kind = lambda t: None if t.get('natural') == 'water' else 4 if t.get('wetland') == 'mangrove' else 3 if t.get('natural') == 'wetland' else 5 if t.get('natural') in ('scrub', 'heath') else 1 if t.get('natural') == 'wood' or t.get('landuse') == 'forest' else None
def each(f):
    for e in json.load(open(f'{D}/region/{f}.json', encoding='utf8'))['elements']:
        t = e.get('tags') or {}
        if 'geometry' in e: yield t, [xy(e['geometry'])], []
        elif 'members' in e: yield t, [xy(m['geometry']) for m in e['members'] if m.get('geometry') and m.get('role') != 'inner'], [xy(m['geometry']) for m in e['members'] if m.get('geometry') and m.get('role') == 'inner']
near = lambda p: any(x0 - 4000 < a < x1 + 4000 and z0 - 4000 < b < z1 + 4000 for a, b in p)
def area(parts):      # closed shapes out of the pieces of an outline
    for p in sh.get_parts(sh.polygonize([LineString(q) for q in parts if len(q) > 1])): yield sh.get_coordinates(p.exterior if hasattr(p, 'exterior') else p)
todo = []
for t, out, inn in each('green'):
    v = kind(t)
    if v and any(near(p) for p in out): todo += [(v, p) for p in area(out)]
for v, p in sorted(todo, key=lambda a: -Polygon(a[1]).area): fill(p, v)
for t, out, inn in each('water'):
    if any(near(p) for p in out):
        for p in area(out): fill(p, 1, water)
for t, out, inn in each('coast'):
    for p in out:
        if near(p): cv2.polylines(sea, [P(p)], False, 1, 1, shift=4)
no, house = np.zeros_like(G), np.zeros_like(G)
for n in ('bribie', 'woorim', 'whitepatch'):
    d = json.load(open(f'{D}/linesrc/{n}.json', encoding='utf8'))
    for a in sorted(d['areas'], key=lambda a: -Polygon(a['p']).area):
        if a['k'] in ('wood', 'scrub'): fill(a['p'], 1 if a['k'] == 'wood' else 5)
        elif a['k'] in ('water', 'pool'): fill(a['p'], 1, water)
        else: fill(a['p'], 1, no)
    for r in d['roads']:
        if len(r['p']) > 1: cv2.polylines(no, [P(r['p'])], False, 1, max(1, math.ceil((r['w'] + 4) / C)), shift=4)
    for b in d['buildings']:
        if len(b['p']) > 2: fill(b['p'], 1, no); fill(sh.get_coordinates(Polygon(b['p']).convex_hull.buffer(22).exterior), 1, house)
wcq = np.load(f'{D}/region/wc/bribie.npz'); W = wcq['wc']; lo = 153.027 + (x0 + (np.arange(w) + .5) * C) / 98782.386; la = -27.455 - (z0 + (np.arange(h) + .5) * C) / 110750      # what the satellite map of 2021 (ESA WorldCover) shows there, so that the gaps of the other map are filled
W = W[np.clip(((float(wcq['lat1']) - la) / (float(wcq['lat1']) - float(wcq['lat0'])) * W.shape[0]).astype(int), 0, W.shape[0] - 1)][:, np.clip(((lo - float(wcq['lon0'])) / (float(wcq['lon1']) - float(wcq['lon0'])) * W.shape[1]).astype(int), 0, W.shape[1] - 1)]
G[(W == 10) & ~np.isin(G, (3, 4))] = 1; G[(W == 20) & (G == 0)] = 5; G[(W == 30) & (G == 1)] = 5; G[(W == 90) & (G != 4)] = 3; G[W == 95] = 4; G[np.isin(W, (60, 80))] = 0
beach = edt(sea == 0) * C; G[(beach < 150) & np.isin(G, (1, 5))] = 2; G[(beach < 22) & (G != 4)] = 0; G[(house > 0) & np.isin(G, (1, 2, 5))] = 6; G[(no > 0) | (water > 0)] = 0; save('bribie', G, x0, z0, [C, C]); json.dump(info, open(f'{O}/woods.json', 'w'), separators=(',', ':'))
cv2.imwrite(f'{R}/tools/dev/woods_look.png', np.hstack([cv2.resize(cv2.applyColorMap(cv2.imread(f'{O}/{n}.png', 0) * 34, cv2.COLORMAP_TURBO), None, fx=f, fy=f, interpolation=cv2.INTER_NEAREST)[:1500] if 0 else cv2.resize(cv2.applyColorMap(cv2.imread(f'{O}/{n}.png', 0) * 34, cv2.COLORMAP_TURBO), (500, 1400), interpolation=cv2.INTER_NEAREST) for n, f in (('north', .4), ('south', .4), ('bribie', .4))]))
