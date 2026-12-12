"""Adds the southern tip of the city centre (Gardens Point, the Botanic Gardens, the river bend, the edge of South Bank and Kangaroo Point) to data/scene.json.
python tools/make_tip.py <scene.json without the tip>.  Uses data/tip (tools/fetch_tip.py, tools/fetch_tip_nodes.py). The railway data is not touched.
Also works out the height of every elevated road of the Riverside Expressway ('hy': one height for each point of the road)."""
import json, math, os, sys, re, base64, collections, heapq
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt, grey_opening
from scipy.spatial import cKDTree
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
from shapely.prepared import prep
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..', 'data'); T = os.path.join(D, 'tip')
S = json.load(open(sys.argv[1], encoding='utf8')); m = S['meta']
LAT0, LON0 = m['lat0'], m['lon0']; MLAT = 110750.0; MLON = 111320 * math.cos(math.radians(LAT0)); CELL = 5.0; XMIN, XMAX, ZMIN, OZ = m['xmin'], m['xmax'], m['zmin'], m['zmax']
xz = lambda lat, lon: ((lon - LON0) * MLON, -(lat - LAT0) * MLAT); r1 = lambda v: round(float(v), 1); r2 = lambda v: round(float(v), 2)
TIP = [(-735, OZ), (-665, 2230), (-570, 2400), (-470, 2590), (-420, 2720), (-330, 2880), (-190, 2995), (-60, 3060), (100, 3090), (280, 3110), (450, 3070), (590, 2990), (690, 2850), (740, 2700), (790, 2500), (812, 2350), (812, OZ)]
tip = Polygon(TIP); rect = box(XMIN, ZMIN, XMAX, OZ); whole = unary_union([rect, Polygon([(-735, OZ - 5)] + TIP + [(812, OZ - 5)])]).buffer(0)
load = lambda n: json.load(open(os.path.join(T, n + '.json'), encoding='utf8'))['elements']

# ---------------------------------------------------------------- ground
nz0, nx = m['nz'], m['nx']; nz = math.ceil((3112 - ZMIN) / CELL) + 1
dec = lambda s: np.frombuffer(base64.b64decode(s), '<i2').reshape(nz0, nx) / 10.0
H, H0 = dec(S['height']), dec(S['height0'])
tiles = {}
for d in (os.path.join(D, 'dem'), T):
    for f in os.listdir(d):
        if re.match(r'14_\d+_\d+\.png', f):
            _, tx, ty = f[:-4].split('_'); a = np.asarray(Image.open(os.path.join(d, f)).convert('RGB')).astype(float); tiles[(int(tx), int(ty))] = a[:, :, 0] * 256 + a[:, :, 1] + a[:, :, 2] / 256 - 32768
txs = sorted({k[0] for k in tiles}); tys = sorted({k[1] for k in tiles}); mo = np.zeros((len(tys) * 256, len(txs) * 256))
for (tx, ty), a in tiles.items(): mo[(ty - tys[0]) * 256:(ty - tys[0] + 1) * 256, (tx - txs[0]) * 256:(tx - txs[0] + 1) * 256] = a
bad = mo < -12
if bad.any(): ii = distance_transform_edt(bad, return_distances=False, return_indices=True); mo = mo[ii[0], ii[1]]
mo = np.maximum(mo, -1.0); n = 2 ** 14
gx = XMIN + np.arange(nx) * CELL; gz = ZMIN + np.arange(nz) * CELL; lon = LON0 + gx / MLON; lat = LAT0 - gz / MLAT
px = np.clip((lon + 180) / 360 * n * 256 - txs[0] * 256 - .5, 0, mo.shape[1] - 1.001); py = np.clip((1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n * 256 - tys[0] * 256 - .5, 0, mo.shape[0] - 1.001)
PX, PY = np.meshgrid(px, py); x0 = PX.astype(int); y0 = PY.astype(int); fx = PX - x0; fy = PY - y0
h = mo[y0, x0] * (1 - fx) * (1 - fy) + mo[y0, x0 + 1] * fx * (1 - fy) + mo[y0 + 1, x0] * (1 - fx) * fy + mo[y0 + 1, x0 + 1] * fx * fy
h = gaussian_filter(h, 18 / CELL)
# the height data has the buildings of the tip in it: cut off every bump narrower than 130 m, and let the point slope down to the river walls
op = gaussian_filter(grey_opening(np.minimum(h, 40), size=(27, 27)), 25 / CELL); XX, ZZ = np.meshgrid(gx, gz)
pen = (XX > -330) & (XX < 480) & (ZZ > 2060); op = np.where(pen, np.minimum(op, 14 - 5.5 * np.clip((ZZ - 2450) / 200, 0, 1)), op)
from PIL import ImageDraw
rv = Image.new('1', (nx, nz)); dr_ = ImageDraw.Draw(rv)
for a in S['areas']:
    if a['k'] == 'water' and 'River' in a['n']: dr_.polygon([((q[0] - XMIN) / CELL, (q[1] - ZMIN) / CELL) for q in a['p']], fill=1)
rd_ = distance_transform_edt(~np.array(rv)) * CELL; cap = np.where(pen & (ZZ > 1960), gaussian_filter(np.minimum(3.0 + .1 * rd_, 14), 2) + 30 * np.clip((2050 - ZZ) / 90, 0, 1) ** 1.5, 1e3)      # the land rises slowly from the river walls
op = np.minimum(op, cap); H = np.minimum(H, cap[:nz0]); H0 = np.minimum(H0, cap[:nz0])
k_ = np.clip((ZZ - 2050) / 54, 0, 1); h = h * (1 - k_) + np.minimum(h, op) * k_
print('seam, new minus old ground', np.abs(h[nz0 - 1] - H0[-1]).max().round(2))
off = np.arange(nz - nz0)[:, None]; fade = np.clip(1 - off / 12, 0, 1)
N0 = h[nz0:] + (H0[-1] - h[nz0 - 1])[None, :] * fade; N1 = h[nz0:] + (H[-1] - h[nz0 - 1])[None, :] * fade
G0 = np.vstack([H0, N0]); G = np.vstack([H, N1])

# ---------------------------------------------------------------- areas, trees, places
KEEP = {('leisure', 'park'): 'park', ('landuse', 'grass'): 'grass', ('leisure', 'garden'): 'park', ('leisure', 'pitch'): 'pitch', ('natural', 'wood'): 'wood', ('natural', 'scrub'): 'scrub', ('natural', 'water'): 'water', ('leisure', 'swimming_pool'): 'pool', ('landuse', 'construction'): 'construction', ('landuse', 'brownfield'): 'construction', ('landuse', 'flowerbed'): 'grass', ('natural', 'wetland'): 'scrub'}
have = {(a['k'], tuple(a['p'][0]), len(a['p'])) for a in S['areas']}; pw = prep(whole); ht = {tuple(t) for t in S['trees']}; na = nt = np_ = 0
for e in load('landuse'):
    t = e.get('tags', {})
    if e['type'] == 'node':
        x, z = xz(e['lat'], e['lon'])
        if z <= OZ or not pw.contains(Point(x, z)): continue
        if t.get('natural') == 'tree':
            q = [r1(x), r1(z)]
            if tuple(q) not in ht: S['trees'].append(q); nt += 1
        elif t.get('name'): S['pois'].append(dict(x=r1(x), z=r1(z), n=t['name'], k=t.get('shop') or t.get('amenity') or t.get('tourism') or '')); np_ += 1
        continue
    kind = next((KEEP[(k, t[k])] for k in ('natural', 'leisure', 'landuse') if (k, t.get(k)) in KEEP), None)
    if not kind or 'River' in t.get('name', ''): continue
    gs = [e['geometry']] if 'geometry' in e else [q['geometry'] for q in e.get('members', []) if q.get('role') in ('outer', '') and q.get('geometry')]
    for g in gs:
        p = [xz(c['lat'], c['lon']) for c in g]
        if len(p) < 4 or p[0] != p[-1] or max(q[1] for q in p) <= OZ: continue
        if (kind, (r1(p[0][0]), r1(p[0][1])), len(p)) in have: continue
        pg = Polygon(p).buffer(0).intersection(whole)
        for o in (pg.geoms if hasattr(pg, 'geoms') else [pg]):
            if o.is_empty or o.geom_type != 'Polygon' or o.area < 4: continue
            S['areas'].append(dict(k=kind, n=t.get('name', ''), p=[[r1(a), r1(b)] for a, b in o.exterior.coords])); na += 1
print('areas', na, 'trees', nt, 'places', np_)
river = [a for a in S['areas'] if a['k'] == 'water' and 'River' in a['n']]
riv = unary_union([Polygon(a['p']).buffer(0) for a in river]).intersection(box(-2500, -2500, 2500, 3300)); priv = prep(riv)
S['areas'] = [a for a in S['areas'] if a not in river]       # the river stops at the edge of the model
for o in (lambda g: g.geoms if hasattr(g, 'geoms') else [g])(riv.intersection(whole)):
    if o.geom_type == 'Polygon' and o.area > 500: S['areas'].append(dict(k='water', n='Brisbane River', p=[[r1(a), r1(b)] for a, b in o.exterior.coords])); print('river piece', len(o.exterior.coords), 'holes', len(o.interiors), round(o.area))

# ---------------------------------------------------------------- buildings
DEF = dict(house=6.0, detached=6.0, residential=7.5, apartments=14.0, commercial=10.0, retail=6.0, office=16.0, roof=4.0, shed=3.0, garage=3.0, carport=2.8, shelter=3.0, school=8.0, university=14.0, hotel=20.0, church=12.0, hospital=18.0, kiosk=4.0, pavilion=4.5)
SKIP = {'One William Street', 'Casino', 'HMAS Diamantina', 'CLS2 Carpentaria'}
tags = []
for e in load('buildings'):
    t = e.get('tags', {}); g = e.get('geometry') or next((q['geometry'] for q in e.get('members', []) if q.get('geometry')), None)
    if not g or not (t.get('height') or t.get('building:levels') or t.get('roof:shape')): continue
    p = [xz(c['lat'], c['lon']) for c in g]; tags.append((sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p), t))
num = lambda v: float(re.match(r'[\d.]+', str(v)).group()) if v and re.match(r'[\d.]+', str(v)) else 0
new = []; inner = prep(whole.buffer(-3))
for f in json.load(open(os.path.join(T, 'overture_buildings.geojson'), encoding='utf8'))['features']:
    pr = f['properties']; nm = ((pr.get('names') or {}).get('primary')) or ''; g = f['geometry']
    if pr.get('is_underground') or nm in SKIP: continue
    hg = pr.get('height'); src = 'h'
    if not hg and pr.get('num_floors'): hg = pr['num_floors'] * 3.5 + 1; src = 'f'
    if not hg: hg = DEF.get(pr.get('class') or '', 6.0); src = 'd'
    for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
        ring = [xz(c[1], c[0]) for c in poly[0]]; cx = sum(p[0] for p in ring[:-1]) / (len(ring) - 1); cz = sum(p[1] for p in ring[:-1]) / (len(ring) - 1); pg = Polygon(ring)
        if cz <= OZ or not inner.contains(pg): continue
        b = dict(h=r1(hg), s=src, c=pr.get('class') or '', p=[[r1(a), r1(q)] for a, q in ring[:-1]])
        if pr.get('min_height'): b['mh'] = r1(pr['min_height'])
        if nm: b['n'] = nm
        if len(poly) > 1: b['holes'] = [[[r1(a), r1(q)] for a, q in [xz(c[1], c[0]) for c in hole][:-1]] for hole in poly[1:]]
        for x, z, t in tags:
            if abs(x - cx) < 3 and abs(z - cz) < 3 or pg.contains(Point(x, z)) and math.hypot(x - cx, z - cz) < 6:
                if num(t.get('height')): b['h'] = r1(num(t['height'])); b['s'] = 'o'
                elif num(t.get('building:levels')): b['h'] = r1((num(t['building:levels']) + .5 * num(t.get('roof:levels'))) * 3.5 + 1.5); b['s'] = 'o'
                if t.get('roof:shape'): b['rs'] = t['roof:shape']
                break
        new.append((b, pg))
drop = set()
for i, (b, p) in enumerate(new):
    for j, (o, q) in enumerate(new):
        if i == j or j in drop or i in drop or b.get('mh') or o.get('mh') or not q.contains(p.centroid): continue
        if p.area < q.area * .97 and b['h'] <= o['h'] + .3 or p.area >= q.area * .97 and q.area >= p.area * .97 and i > j: drop.add(i)
S['buildings'] += [b for i, (b, p) in enumerate(new) if i not in drop]; print('buildings', len(new) - len(drop), 'dropped', len(drop))

# ---------------------------------------------------------------- roads
WID = dict(motorway=11, motorway_link=6, trunk=11, trunk_link=6, primary=10, primary_link=6, secondary=9, secondary_link=5.5, tertiary=8, tertiary_link=5, residential=6.5, unclassified=6.5, living_street=5, service=3.6, busway=7.5, pedestrian=5, footway=1.8, cycleway=2.4, path=1.5, track=2.5, steps=1.6)
old = {}
for i, r in enumerate(S['roads']): old.setdefault((r['k'], tuple(r['p'][0]), tuple(r['p'][-1]), len(r['p'])), i)
def clip(p):
    g = LineString(p).intersection(whole); out = []
    for o in (g.geoms if hasattr(g, 'geoms') else [g]):
        if o.geom_type == 'LineString' and o.length > 3: out.append(list(o.coords))
    if len(out) > 1:       # pieces that only touch are one road
        mg = [out[0]]
        for q in out[1:]:
            if math.dist(mg[-1][-1], q[0]) < .5: mg[-1] += q[1:]
            else: mg.append(q)
        out = mg
    return out
nr = nx_ = miss = 0; RN = {'Kangaroo Point Bridge': 7.0, 'Neville Bonner Bridge': 6.4, 'Goodwill Bridge': 6.5}
for e in load('roads'):
    t = e.get('tags', {}); hw = t.get('highway'); tun = t.get('tunnel')
    if hw not in WID or 'geometry' not in e or tun == 'yes' or t.get('indoor') or t.get('level') and hw in ('footway', 'steps') and str(t['level']).startswith('-'): continue
    p = [xz(c['lat'], c['lon']) for c in e['geometry']]
    if max(q[1] for q in p) <= OZ: continue
    w = WID[hw]
    if t.get('lanes', '').isdigit() and hw not in ('footway', 'cycleway', 'path', 'steps'): w = max(w, int(t['lanes']) * 3.3 + 1)
    r = dict(k=hw, w=w)
    if t.get('bridge'): r['br'] = 1; r['layer'] = int(t['layer']) if str(t.get('layer', '1')).lstrip('-').isdigit() and t.get('layer') else 1
    if t.get('name'): r['n'] = t['name']
    if t.get('oneway') == 'yes': r['ow'] = 1
    mm = re.match(r'\s*(\d+)\s*(km/h)?\s*(;|$)', str(t.get('maxspeed', '')))
    if mm and 5 <= int(mm.group(1)) <= 110: r['ms'] = int(mm.group(1))
    if t.get('name') in RN: r['w'] = RN[t['name']]
    q0 = [q for q in p if XMIN - 30 < q[0] < XMAX + 30 and ZMIN - 30 < q[1] < OZ + 30]; idx = None
    if len(q0) >= 2: idx = old.get((hw, (r1(q0[0][0]), r1(q0[0][1])), (r1(q0[-1][0]), r1(q0[-1][1])), len(q0)))
    ps = clip(p)
    if not ps: continue
    if idx is None and len(q0) >= 2: miss += 1
    for k, q in enumerate(ps):
        o = dict(r, p=[[r1(a), r1(b)] for a, b in q])
        if k == 0 and idx is not None: S['roads'][idx] = {**S['roads'][idx], 'p': o['p'], 'w': o['w']}; nx_ += 1
        else: S['roads'].append(o); nr += 1
print('roads new', nr, 'made longer', nx_, 'no old match', miss)
hn = {(q['k'], q['x'], q['z']) for q in S['roadnodes']}; nn = 0; piers = []
for e in load('nodes'):
    t = e.get('tags', {})
    if e['type'] == 'way':
        p = [xz(c['lat'], c['lon']) for c in e['geometry']]
        if (t.get('man_made') == 'pier' or t.get('amenity') == 'ferry_terminal') and p[0] == p[-1] and Polygon(p).area > 12 and pw.contains(Polygon(p)): piers.append(dict(n=t.get('name', ''), p=[[r1(a), r1(b)] for a, b in p[:-1]]))
        continue
    k = t.get('highway')
    if not k: continue
    x, z = xz(e['lat'], e['lon'])
    if z <= OZ or not pw.contains(Point(x, z)): continue
    o = dict(k=k, x=r1(x), z=r1(z)); dr = t.get('direction') or t.get('traffic_signals:direction')
    if dr in ('forward', 'backward'): o['dir'] = dr
    if t.get('name'): o['n'] = t['name']
    if t.get('crossing'): o['c'] = t['crossing']
    if (k, o['x'], o['z']) not in hn: S['roadnodes'].append(o); nn += 1
S['piers'] = piers; print('street nodes', nn, 'pontoons', len(piers))

# ---------------------------------------------------------------- heights of the elevated roads
def samp(g, x, z):
    fx = min(max((x - XMIN) / CELL, 0), nx - 1.001); fz = min(max((z - ZMIN) / CELL, 0), nz - 1.001); i = int(fx); j = int(fz); a = fx - i; b = fz - j
    return g[j, i] * (1 - a) * (1 - b) + g[j, i + 1] * a * (1 - b) + g[j + 1, i] * (1 - a) * b + g[j + 1, i + 1] * a * b
inreg = lambda q: -760 < q[0] < 240 and q[1] > 1500 or q[1] > OZ and whole.covers(Point(q)) or q[1] > 1780 and 330 < q[0] < 812
key = lambda q: (round(q[0] * 2), round(q[1] * 2))
VB = lambda q: -475 < q[0] < -440 and 1830 < q[1] < 1856
for r in S['roads']:       # the short streets at the city end of Victoria Bridge are part of the bridge: the expressway runs under them
    if not r.get('br') and (VB(r['p'][0]) or VB(r['p'][-1])) and (r.get('layer') or 0) >= 0 and not r['k'].startswith('motorway'): r['br'] = 1; r['layer'] = 3; print('bridge end', r['k'], r.get('n'), r['p'][0], r['p'][-1])
ER = [i for i, r in enumerate(S['roads']) if r.get('br') and any(inreg(q) for q in r['p']) and not any(q[0] < -765 and q[1] < 1520 for q in r['p'])]
for i in ER:       # enough points for a smooth height line
    r = S['roads'][i]; o = [r['p'][0]]
    for a, b in zip(r['p'], r['p'][1:]):
        L = math.dist(a, b); c = max(1, math.ceil(L / 9)); o += [[r2(a[0] + (b[0] - a[0]) * k / c), r2(a[1] + (b[1] - a[1]) * k / c)] for k in range(1, c + 1)]
    r['p'] = o
ND = {}; P = []; lay = []; adj = collections.defaultdict(list); nw = []; own = []
for i in ER:
    r = S['roads'][i]; pr_ = None
    for q in r['p']:
        k = key(q)
        if k not in ND: ND[k] = len(P); P.append(q); lay.append(r.get('layer', 1)); nw.append(r['w']); own.append(i)
        c = ND[k]; lay[c] = max(lay[c], r.get('layer', 1)); nw[c] = max(nw[c], r['w'])
        if pr_ is not None and pr_ != c: L = max(.5, math.dist(P[pr_], q)); adj[pr_].append((c, 1 / L)); adj[c].append((pr_, 1 / L))
        pr_ = c
N = len(P); gr = np.array([max(samp(G, *q), .2) for q in P]); fixed = {}
ends = collections.defaultdict(list)
for i, r in enumerate(S['roads']):
    if r.get('br') and i in set(ER) if False else r.get('br'): continue
    if (r.get('layer') or 0) < 0: continue
    for q in r['p']:
        k = key(q)
        if k in ND: fixed[ND[k]] = samp(G, *q)
es = set(ER)
for i, r in enumerate(S['roads']):       # joins other bridges that keep their own height
    if r.get('br') and i not in es:
        L = [0]
        for a, b in zip(r['p'], r['p'][1:]): L.append(L[-1] + math.dist(a, b))
        a, b = samp(G0, *r['p'][0]), samp(G0, *r['p'][-1])
        for q, d in zip(r['p'], L):
            if key(q) in ND: fixed[ND[key(q)]] = max(a + (b - a) * d / L[-1], samp(G, *q))
# distance along the roads from the ground
dist = np.full(N, 1e9); pq = [(0.0, i) for i in fixed]
for i in fixed: dist[i] = 0
heapq.heapify(pq)
while pq:
    d, i = heapq.heappop(pq)
    if d > dist[i]: continue
    for j, w in adj[i]:
        if d + 1 / w < dist[j]: dist[j] = d + 1 / w; heapq.heappush(pq, (dist[j], j))
name = lambda i: S['roads'][own[i]].get('n', ''); kind = lambda i: S['roads'][own[i]]['k']
lb = np.zeros(N); LOW = ('Riverwalk', 'Mangrove', 'Boardwalk')
PEAK = {'Pacific Motorway': 15.5, 'Goodwill Bridge': 13.0, 'Neville Bonner Bridge': 12.5, 'Kangaroo Point Bridge': 14.0}
for i in range(N):
    nm = name(i); wet = priv.contains(Point(P[i])); k = kind(i); dr = min(1.0, dist[i] / 90)
    if any(q in nm for q in LOW): lb[i] = gr[i] + .5 if not wet else 2.4; continue
    if nm in PEAK: bank = riv.boundary.distance(Point(P[i])) if wet else 0; lb[i] = max(gr[i] + 4 * dr, (7.5 + (PEAK[nm] - 7.5) * min(1, bank / 95) ** .7) * min(1, dist[i] / 120)); continue
    if k != 'steps' and lay[i] == 3 and -560 < P[i][0] < -430 and P[i][1] < 1900: lb[i] = 13.6; continue
    if k in ('footway', 'cycleway', 'pedestrian', 'steps', 'path'): lb[i] = (gr[i] + 3.4 * dr) if not wet else 4.5 * min(1, dist[i] / 40); continue
    lb[i] = max(gr[i] + 1.2 * dr, 6.3 * min(1, dist[i] / 70))
    if k == 'busway' and -575 < P[i][0] < -430: lb[i] = max(lb[i], 13.6 if i not in fixed else 0)
tree = cKDTree(np.array(P)); near = collections.defaultdict(list); sep = []
def gdist(i, j, lim=170):
    q = [(0, i)]; seen = {i: 0}
    while q:
        d, a = heapq.heappop(q)
        if a == j: return d
        if d > seen[a]: continue
        for b, w in adj[a]:
            e = d + 1 / w
            if e < lim and e < seen.get(b, 1e9): seen[b] = e; heapq.heappush(q, (e, b))
    return 1e9
WALK = ('footway', 'cycleway', 'pedestrian', 'steps', 'path')
for i, j in tree.query_pairs(17):
    d = math.dist(P[i], P[j]); lim = (nw[i] + nw[j]) / 2
    if d > max(lim, 4) + 4.5: continue
    if lay[i] == lay[j]:
        if kind(i).startswith('motorway') and kind(j).startswith('motorway') and d < lim + 2: near[i].append((j, .25)); near[j].append((i, .25))
        continue
    u, l = (i, j) if lay[i] > lay[j] else (j, i); g = gdist(u, l); s = 3.6 if kind(u) in WALK or kind(l) in WALK else 6.3
    if kind(u) in WALK and kind(l) in WALK: s = 3
    s = min(s, .075 * max(0, g - 12)) if g < 1e8 else s
    if s > .3: sep.append((u, l, s))
# elevated roads over streets on the ground
gp = []
for i, r in enumerate(S['roads']):
    if r.get('br') or (r.get('layer') or 0) < 0 or r['w'] < 5: continue
    for a, b in zip(r['p'], r['p'][1:]):
        L = math.dist(a, b); c = max(1, int(L / 6)); gp += [(a[0] + (b[0] - a[0]) * k / c, a[1] + (b[1] - a[1]) * k / c, r['w']) for k in range(c)]
gt = cKDTree(np.array([q[:2] for q in gp])); gp = np.array(gp)
for i in range(N):
    if dist[i] > 60:
        for j in gt.query_ball_point(P[i], nw[i] / 2 + 1.5): lb[i] = max(lb[i], samp(G, gp[j][0], gp[j][1]) + 5.6 * min(1, dist[i] / 90))
y = np.maximum(lb, gr + .3)
for i, v in fixed.items(): y[i] = v
bl = [(i, [q[0] for q in adj[i] + near[i]], np.array([q[1] for q in adj[i] + near[i]])) for i in range(N) if i not in fixed]
bl = [(i, np.array(a), w / w.sum()) for i, a, w in bl if len(a)]
for it in range(2600):
    for i, a, w in bl: y[i] = max(lb[i], float(y[a] @ w))
    if it % 2 == 0 and it < 2580:
        for u, l, s in sep:
            e = y[l] + s - y[u]
            if e > 0:
                if u in fixed: y[l] = max(lb[l] if l not in fixed else y[l], y[l] - e) if l not in fixed else y[l]
                elif y[l] - e * .5 > lb[l] and l not in fixed: y[l] -= e * .5; y[u] += e * .5
                else: y[u] += e
z2 = y.copy()         # take the corners out
for it in range(6):
    for i, a, w in bl: z2[i] = .5 * z2[i] + .5 * float(z2[a] @ w)
y = np.maximum(z2, lb - .5)
for i, v in fixed.items(): y[i] = v
for i in ER: S['roads'][i]['hy'] = [r2(y[ND[key(q)]]) for q in S['roads'][i]['p']]
for n_, i in enumerate(ER): S['roads'][i]['hy'] = [r2(v + (n_ % 4) * .02) for v in S['roads'][i]['hy']]       # decks that overlap do not flicker
wrst = sorted(((y[l] + s - y[u], S['roads'][own[u]].get('n') or kind(u), S['roads'][own[l]].get('n') or kind(l), [round(v) for v in P[u]], round(s, 1)) for u, l, s in sep), key=lambda q: -q[0])[:6]
gmax = sorted(((abs(y[i] - y[j]) * w, kind(i), name(i), [round(v) for v in P[i]]) for i in range(N) for j, w in adj[i] if i < j and 1 / w > 4), key=lambda q: -q[0])[:8]
print('elevated roads', len(ER), 'points', N, 'height', y.min().round(1), y.max().round(1), '\nleast room', wrst, '\nsteepest', gmax)

m['nz'] = nz; m['zmax'] = ZMIN + (nz - 1) * CELL; m['edge'] = OZ; m['tip'] = [[r1(a), r2(b)] for a, b in TIP]
enc = lambda a: base64.b64encode(np.round(a * 10).astype('<i2').tobytes()).decode()
S['height'] = enc(G); S['height0'] = enc(G0)
json.dump(S, open(os.path.join(D, 'scene.json'), 'w'), separators=(',', ':')); print('scene.json', os.path.getsize(os.path.join(D, 'scene.json')) // 1024, 'KB')
