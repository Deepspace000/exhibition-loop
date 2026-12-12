"""Turn the OSM / Overture / DEM downloads into data/scene.json for the viewer.
World frame: x = east metres, z = south metres, y = up. Origin = bbox centre."""
import re, json, math, base64, os, sys, collections
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, '..', 'data')
S, W, N, E = -27.474, 153.008, -27.436, 153.046
LAT0, LON0 = (S + N) / 2, (W + E) / 2
MLAT = 110750.0
MLON = 111320.0 * math.cos(math.radians(LAT0))
XMIN, XMAX = (W - LON0) * MLON, (E - LON0) * MLON
ZMIN, ZMAX = -(N - LAT0) * MLAT, -(S - LAT0) * MLAT
CELL = 5.0


def xz(lat, lon):
    return ((lon - LON0) * MLON, -(lat - LAT0) * MLAT)


def load(n):
    d = json.load(open(os.path.join(D, n + '.json'), encoding='utf-8'))
    return d['elements'] if isinstance(d, dict) else d


# ---------------------------------------------------------------- DEM
def build_dem():
    z = 14
    n = 2 ** z
    tiles = {}
    for f in os.listdir(os.path.join(D, 'dem')):
        if f.endswith('.png'):
            _, tx, ty = f[:-4].split('_')
            a = np.asarray(Image.open(os.path.join(D, 'dem', f)).convert('RGB')).astype(np.float64)
            tiles[(int(tx), int(ty))] = a[:, :, 0] * 256 + a[:, :, 1] + a[:, :, 2] / 256 - 32768
    txs = sorted({k[0] for k in tiles}); tys = sorted({k[1] for k in tiles})
    mosaic = np.zeros((len(tys) * 256, len(txs) * 256))
    for (tx, ty), a in tiles.items():
        mosaic[(ty - tys[0]) * 256:(ty - tys[0] + 1) * 256, (tx - txs[0]) * 256:(tx - txs[0] + 1) * 256] = a
    bad = mosaic < -12
    if bad.any():
        ii = distance_transform_edt(bad, return_distances=False, return_indices=True)
        mosaic = mosaic[ii[0], ii[1]]
    mosaic = np.maximum(mosaic, -1.0)
    nx = int(round((XMAX - XMIN) / CELL)) + 1
    nz = int(round((ZMAX - ZMIN) / CELL)) + 1
    gx = XMIN + np.arange(nx) * CELL
    gz = ZMIN + np.arange(nz) * CELL
    lon = LON0 + gx / MLON
    lat = LAT0 - gz / MLAT
    px = (lon + 180) / 360 * n * 256 - txs[0] * 256 - 0.5
    py = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n * 256 - tys[0] * 256 - 0.5
    PX, PY = np.meshgrid(px, py)
    x0 = np.clip(np.floor(PX).astype(int), 0, mosaic.shape[1] - 2); y0 = np.clip(np.floor(PY).astype(int), 0, mosaic.shape[0] - 2)
    fx = PX - x0; fy = PY - y0
    h = (mosaic[y0, x0] * (1 - fx) * (1 - fy) + mosaic[y0, x0 + 1] * fx * (1 - fy)
         + mosaic[y0 + 1, x0] * (1 - fx) * fy + mosaic[y0 + 1, x0 + 1] * fx * fy)
    h = gaussian_filter(h, 18.0 / CELL)
    return h, nx, nz


H0, NX, NZ = build_dem()


def sample(Hg, x, z):
    fx = min(max((x - XMIN) / CELL, 0), NX - 1.001); fz = min(max((z - ZMIN) / CELL, 0), NZ - 1.001)
    i = int(fx); j = int(fz); a = fx - i; b = fz - j
    return (Hg[j, i] * (1 - a) * (1 - b) + Hg[j, i + 1] * a * (1 - b) + Hg[j + 1, i] * (1 - a) * b + Hg[j + 1, i + 1] * a * b)


# ---------------------------------------------------------------- rail
rail = load('rail')
ways = []
node_xy = {}
node_tags = {}
for e in rail:
    if e['type'] == 'node':
        node_tags[e['id']] = e.get('tags', {})
        node_xy[e['id']] = xz(e['lat'], e['lon'])
for e in rail:
    if e['type'] != 'way':
        continue
    t = e.get('tags', {})
    if t.get('railway') != 'rail':
        continue
    nm = t.get('name', '') or ''
    for nid, g in zip(e['nodes'], e['geometry']):
        node_xy[nid] = xz(g['lat'], g['lon'])
    layer = int(t.get('layer', 0) or 0)
    kind = 'tunnel' if t.get('tunnel') in ('yes', 'covered') else ('bridge' if t.get('bridge') else 'surface')
    ways.append(dict(id=e['id'], nodes=e['nodes'], name=nm, kind=kind, layer=layer,
                     service=t.get('service', ''), usage=t.get('usage', ''),
                     maxspeed=int(t['maxspeed']) if str(t.get('maxspeed', '')).isdigit() else 0,
                     elec=t.get('electrified', '') == 'contact_line'))

# The Exhibition platform road stops dead at its north-east end in OSM. Event trains do run through it,
# so join it to the Up line with an assumed turnout (flagged; replace when the real layout is known).
_dead = 11408672242
_ncl = next((w for w in ways if w['id'] == 4328200), None)
if _ncl and _dead in node_xy:
    _best = min(_ncl['nodes'], key=lambda n: abs(math.hypot(node_xy[n][0] - node_xy[_dead][0], node_xy[n][1] - node_xy[_dead][1]) - 95))
    ways.append(dict(id=-1, nodes=[_dead, _best], name='Cross River Rail Up', kind='surface', layer=0, service='', usage='main', maxspeed=25, elec=True, assumed=True))
    print('assumed Exhibition turnout to node', _best, [round(v) for v in node_xy[_best]])

# node kinds: surface wins at portals
nkind = {}
nlayer = {}
for w in ways:
    for nid in w['nodes']:
        k = nkind.get(nid)
        if k is None or w['kind'] == 'surface':
            nkind[nid] = w['kind']; nlayer[nid] = w['layer']
ids = list(nkind.keys())
idx = {n: i for i, n in enumerate(ids)}
P = np.array([node_xy[n] for n in ids])
terr = np.array([sample(H0, x, z) for x, z in P])
adj = collections.defaultdict(list)
for w in ways:
    for a, b in zip(w['nodes'], w['nodes'][1:]):
        ia, ib = idx[a], idx[b]
        l = max(0.5, float(np.hypot(*(P[ia] - P[ib]))))
        adj[ia].append((ib, 1.0 / l)); adj[ib].append((ia, 1.0 / l))
# couple neighbouring tracks so parallel roads sit level with each other
tree = cKDTree(P)
for ia, ib in tree.query_pairs(9.0):
    if nkind[ids[ia]] == nkind[ids[ib]] and nlayer[ids[ia]] == nlayer[ids[ib]]:
        adj[ia].append((ib, 0.08)); adj[ib].append((ia, 0.08))
y = terr.copy()
kinds = [nkind[n] for n in ids]
layers = [nlayer[n] for n in ids]
ANCH = 0.0015
for it in range(4000):
    for i in range(len(ids)):
        s = 0.0; ws = 0.0
        for j, wgt in adj[i]:
            s += y[j] * wgt; ws += wgt
        k = kinds[i]
        if k == 'surface':
            s += terr[i] * ANCH; ws += ANCH
        v = s / ws if ws else y[i]
        if k == 'tunnel':
            v = min(v, terr[i] - 8.0 - 7.0 * (abs(layers[i]) - 1))
        elif k == 'bridge' and layers[i] >= 2:
            v = max(v, terr[i] + 7.5)
        y[i] = v
node_y = {n: float(y[idx[n]]) for n in ids}

# ---------------------------------------------------------------- carve terrain to the formation
H = H0.copy()
best_d = np.full(H.shape, 1e9)
tgt = np.zeros(H.shape)
R_FLAT, R_OUT = 4.5, 16.0
rc = int(R_OUT / CELL) + 1
for w in ways:
    if w['kind'] != 'surface':
        continue
    pts = [(node_xy[n][0], node_xy[n][1], node_y[n]) for n in w['nodes']]
    for (x1, z1, y1), (x2, z2, y2) in zip(pts, pts[1:]):
        L = math.hypot(x2 - x1, z2 - z1)
        m = max(1, int(L / 2.0))
        for k in range(m + 1):
            f = k / m
            x = x1 + (x2 - x1) * f; z = z1 + (z2 - z1) * f; yy = y1 + (y2 - y1) * f
            ci = int(round((x - XMIN) / CELL)); cj = int(round((z - ZMIN) / CELL))
            i0, i1 = max(0, ci - rc), min(NX, ci + rc + 1); j0, j1 = max(0, cj - rc), min(NZ, cj + rc + 1)
            if i0 >= i1 or j0 >= j1:
                continue
            gx = XMIN + np.arange(i0, i1) * CELL; gz = ZMIN + np.arange(j0, j1) * CELL
            dd = np.hypot(gx[None, :] - x, gz[:, None] - z)
            sub = best_d[j0:j1, i0:i1]; msk = dd < sub
            sub[msk] = dd[msk]; tgt[j0:j1, i0:i1][msk] = yy
blend = np.clip((R_OUT - best_d) / (R_OUT - R_FLAT), 0, 1)
blend = blend * blend * (3 - 2 * blend)
H = H * (1 - blend) + (tgt - 0.55) * blend

# ---------------------------------------------------------------- output helpers
def r1(v): return round(float(v), 1)
def r2(v): return round(float(v), 2)

out = dict(meta=dict(lat0=LAT0, lon0=LON0, xmin=XMIN, xmax=XMAX, zmin=ZMIN, zmax=ZMAX, cell=CELL, nx=NX, nz=NZ))
out['height'] = base64.b64encode(np.round(H * 10).astype('<i2').tobytes()).decode()
out['height0'] = base64.b64encode(np.round(H0 * 10).astype('<i2').tobytes()).decode()
out['rails'] = [dict(id=w['id'], n=w['nodes'], name=w['name'], kind=w['kind'], layer=w['layer'], service=w['service'],
                     ms=w['maxspeed'], elec=w['elec'],
                     p=[[r2(node_xy[n][0]), r2(node_y[n]), r2(node_xy[n][1])] for n in w['nodes']]) for w in ways]

# rail point features
feat = []
for nid, t in node_tags.items():
    r = t.get('railway')
    if r in ('signal', 'switch', 'buffer_stop', 'railway_crossing', 'station', 'stop', 'level_crossing', 'milestone'):
        x, z = node_xy[nid]
        feat.append(dict(id=nid, r=r, x=r2(x), z=r2(z), y=r2(node_y.get(nid, sample(H, x, z))), name=t.get('name', ''), ref=t.get('ref', ''),
                         t={k: v for k, v in t.items() if k.startswith('railway:') or k in ('direction',)}))
out['railnodes'] = feat

# platforms
tk = cKDTree(P)
plats = []
for e in rail:
    t = e.get('tags', {})
    if e['type'] == 'way' and (t.get('railway') == 'platform') and 'geometry' in e:
        pts = [xz(g['lat'], g['lon']) for g in e['geometry']]
        cx = sum(p[0] for p in pts) / len(pts); cz = sum(p[1] for p in pts) / len(pts)
        ys = [y[tk.query(p)[1]] for p in pts]
        d, _ = tk.query((cx, cz))
        if d > 40:
            continue   # bus / ferry platforms
        plats.append(dict(ref=t.get('ref', ''), name=t.get('name', ''), layer=int(t.get('layer', 0) or 0),
                          y=r2(float(np.median(ys))), p=[[r2(a), r2(b)] for a, b in pts]))
out['platforms'] = plats

# ---------------------------------------------------------------- buildings (Overture: OSM footprints + measured heights)
g = json.load(open(os.path.join(D, 'overture_buildings.geojson'), encoding='utf-8'))
tunnel_pts = []
for w in ways:
    if w['kind'] == 'tunnel':
        for a, b in zip(w['nodes'], w['nodes'][1:]):
            pa, pb = np.array(node_xy[a]), np.array(node_xy[b]); L = np.hypot(*(pb - pa)); m = max(1, int(L / 6))
            for k in range(m + 1):
                tunnel_pts.append(pa + (pb - pa) * k / m)
ttree = cKDTree(np.array(tunnel_pts))
DEF = dict(house=6.0, detached=6.0, residential=7.5, apartments=14.0, commercial=10.0, retail=7.0, office=16.0, roof=4.0, industrial=8.0,
           shed=3.0, garage=3.0, carport=2.8, shelter=3.0, school=8.0, university=12.0, hotel=20.0, church=12.0, hospital=18.0, warehouse=8.0)
blds = []; stats = collections.Counter()
for f in g['features']:
    pr = f['properties']
    if pr.get('is_underground'):
        continue
    geom = f['geometry']
    polys = [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']
    hgt = pr.get('height'); src = 'h'
    if not hgt and pr.get('num_floors'):
        hgt = pr['num_floors'] * 3.4 + 1.0; src = 'f'
    if not hgt:
        hgt = DEF.get(pr.get('class') or '', 6.5); src = 'd'
    stats[src] += 1
    nm = ((pr.get('names') or {}).get('primary')) or ''
    for poly in polys:
        ring = [xz(c[1], c[0]) for c in poly[0]]
        if len(ring) < 4:
            continue
        cx = sum(p[0] for p in ring) / len(ring); cz = sum(p[1] for p in ring) / len(ring)
        if not (XMIN < cx < XMAX and ZMIN < cz < ZMAX):
            continue
        d, _ = ttree.query((cx, cz))
        b = dict(h=r1(hgt), s=src, c=pr.get('class') or '', p=[[r1(a), r1(bb)] for a, bb in ring[:-1]])
        if pr.get('min_height'): b['mh'] = r1(pr['min_height'])
        if nm: b['n'] = nm
        if d < 22: b['over'] = 1
        if pr.get('roof_shape'): b['rs'] = pr['roof_shape']
        if len(poly) > 1:
            b['holes'] = [[[r1(a), r1(bb)] for a, bb in [xz(c[1], c[0]) for c in hole][:-1]] for hole in poly[1:]]
        blds.append(b)
# ---- height corrections. The machine-estimated heights are far too low in Kelvin Grove Urban Village.
# 'r' = storey count found in a published source, 'e' = estimate (village blocks are 6 to 12 storeys).
def _area(p): return abs(sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))) / 2
def _inpoly(p, x, z):
    c = False; j = len(p) - 1
    for i in range(len(p)):
        if (p[i][1] > z) != (p[j][1] > z) and x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]: c = not c
        j = i
    return c
STOREYS = {'Skyview': (12, 'r'), 'Vista': (6, 'r'), 'Quest Kelvin Grove': (9, 'r'), 'Horizons': (9, 'e'), 'KG[8] Apartments': (8, 'e'),
           'Building 1': (7, 'e'), 'Building 2': (8, 'e'), 'Building 3': (7, 'e'), 'Building 4': (7, 'e'), 'Theodore Apartments': (7, 'e'),
           'Ramsgate Residences': (7, 'e'), 'Edenview Apartments': (6, 'e'), 'Clarence Court': (6, 'e'), 'Zest': (15, 'r'), 'Zest Apartments': (15, 'r')}
KG = (xz(-27.4495, 153.0095), xz(-27.4560, 153.0175))     # village box: (xmin, zmin) .. (xmax, zmax)
nfix = 0
# storey counts and heights tagged in OpenStreetMap beat the machine estimates ('o')
_osm = json.load(open(os.path.join(D, 'osm_building_tags.json'), encoding='utf-8'))      # made by tools/osm_tags.py
_g = collections.defaultdict(list)
for i, b in enumerate(blds):
    xs = [q[0] for q in b['p']]; zs = [q[1] for q in b['p']]
    for gx in range(int(min(xs) // 40), int(max(xs) // 40) + 1):
        for gz in range(int(min(zs) // 40), int(max(zs) // 40) + 1): _g[(gx, gz)].append(i)
nosm = 0; nlook = 0
for e in _osm:
    x, z = xz(e['lat'], e['lon'])
    cand = [i for i in _g[(int(x // 40), int(z // 40))] if _inpoly(blds[i]['p'], x, z)]      # a tower can stand on a podium: take the footprint centred on this tag
    cand.sort(key=lambda i: math.hypot(sum(q[0] for q in blds[i]['p']) / len(blds[i]['p']) - x, sum(q[1] for q in blds[i]['p']) / len(blds[i]['p']) - z))
    for i in cand:
        b = blds[i]
        if True:
            if e.get('h'): b['h'] = r1(e['h']); b['s'] = 'o'; nosm += 1
            elif e.get('lv'):
                per = 3.1 if b['c'] in ('apartments', 'residential', 'house', 'detached', 'hotel', 'terrace') else 3.6
                b['h'] = r1((e['lv'] + 0.5 * e.get('rl', 0)) * per + 1.5); b['s'] = 'o'; nosm += 1
            for k in ('rs', 'rc', 'wc', 'bm', 'rm'):
                if e.get(k): b[k] = e[k]; nlook += 1
            break
print('heights from OpenStreetMap tags', nosm, 'roof/wall look tags', nlook)
for b in blds:
    cx = sum(q[0] for q in b['p']) / len(b['p']); cz = sum(q[1] for q in b['p']) / len(b['p']); b['_c'] = (cx, cz); b['_a'] = _area(b['p'])
    st = STOREYS.get(b.get('n', ''))
    inkg = KG[0][0] < cx < KG[1][0] and KG[0][1] < cz < KG[1][1]
    if st and inkg and (st[1] == 'r' or b['s'] not in ('o', 'f')):
        b['h'] = r1(st[0] * 3.1 + 1.5); b['s'] = st[1]; nfix += 1
    elif inkg and b['c'] in ('apartments', 'hotel') and b['s'] not in ('f', 'o') and b['_a'] >= 700 and b['h'] < 19 and 'Terrace' not in b.get('n', ''):
        b['h'] = r1((6 + int(abs(cx * 7 + cz * 3)) % 4) * 3.1 + 1.5); b['s'] = 'e'; nfix += 1
# ---- drop exact duplicates and footprints hidden inside a taller building (they only cause flicker)
grid = collections.defaultdict(list)
for i, b in enumerate(blds):
    xs = [q[0] for q in b['p']]; zs = [q[1] for q in b['p']]
    for gx in range(int(min(xs) // 40), int(max(xs) // 40) + 1):
        for gz in range(int(min(zs) // 40), int(max(zs) // 40) + 1): grid[(gx, gz)].append(i)
drop = set()
for i, b in enumerate(blds):
    cx, cz = b['_c']
    for j in grid[(int(cx // 40), int(cz // 40))]:
        o = blds[j]
        if j == i or j in drop or i in drop or b.get('mh') or o.get('mh'): continue
        if not _inpoly(o['p'], cx, cz) or any(_inpoly(h, cx, cz) for h in o.get('holes', [])): continue
        same = abs(o['_a'] - b['_a']) / max(b['_a'], 1) < 0.05 and math.hypot(o['_c'][0] - cx, o['_c'][1] - cz) < 1
        if same: drop.add(i if (not b.get('n') or o.get('n')) and b['h'] <= o['h'] else j)
        elif b['_a'] < o['_a'] * 0.8 and b['h'] <= o['h'] + 0.3 and o['c'] != 'roof': drop.add(i)
blds = [b for i, b in enumerate(blds) if i not in drop]
for b in blds: b.pop('_c'); b.pop('_a')
print('height fixes', nfix, 'dropped duplicates/hidden', len(drop))
# Zest, 31 Musk Avenue: 15 storeys, missing from both map sources. Outline estimated from photos, placed between its neighbours at 19 and 57 Musk Avenue.
_zo = (-1264, -41); _zc, _zs = math.cos(0.14), math.sin(0.14)
_zp = [(-17, -12), (-6, -12), (-6, -14), (5, -14), (5, -12), (16, -12), (16, -3), (18, -3), (18, 6), (16, 6), (16, 13), (6, 13), (6, 15), (-5, 15), (-5, 13), (-17, 13), (-17, 5), (-19, 5), (-19, -5), (-17, -5)]
blds.append(dict(p=[[r1(_zo[0] + x * _zc - z * _zs), r1(_zo[1] + x * _zs + z * _zc)] for x, z in _zp], h=r1(15 * 3.1 + 1.5), c='apartments', n='Zest', s='r'))
out['buildings'] = blds
print('buildings', len(blds), dict(stats))

# ---------------------------------------------------------------- roads
WID = dict(motorway=11, motorway_link=6, trunk=11, trunk_link=6, primary=10, primary_link=6, secondary=9, secondary_link=5.5, tertiary=8,
           tertiary_link=5, residential=6.5, unclassified=6.5, living_street=5, service=3.6, busway=7.5, pedestrian=5, footway=1.8,
           cycleway=2.4, path=1.5, track=2.5, steps=1.6)
roads = []
for e in load('roads'):
    t = e.get('tags', {}); hw = t.get('highway')
    if hw not in WID or 'geometry' not in e:
        continue
    tun = t.get('tunnel')
    if tun in ('yes',) or t.get('indoor') or t.get('level') and hw in ('footway', 'steps') and str(t.get('level')).startswith('-'):
        continue
    pts = [xz(gg['lat'], gg['lon']) for gg in e['geometry']]
    pts = [p for p in pts if XMIN - 30 < p[0] < XMAX + 30 and ZMIN - 30 < p[1] < ZMAX + 30]
    if len(pts) < 2:
        continue
    w = WID[hw]
    if t.get('lanes', '').isdigit() and hw not in ('footway', 'cycleway', 'path', 'steps'):
        w = max(w, int(t['lanes']) * 3.3 + 1)
    r = dict(k=hw, w=w, p=[[r1(a), r1(b)] for a, b in pts])
    if t.get('bridge'): r['br'] = 1; r['layer'] = int(t.get('layer', 1) or 1) if str(t.get('layer', '1')).lstrip('-').isdigit() else 1
    if t.get('name'): r['n'] = t['name']
    if t.get('oneway') == 'yes': r['ow'] = 1
    _m = re.match(r'\s*(\d+)\s*(km/h)?\s*(;|$)', str(t.get('maxspeed', '')))
    if _m and 5 <= int(_m.group(1)) <= 110: r['ms'] = int(_m.group(1))
    roads.append(r)
out['roads'] = roads
print('roads', len(roads))

# road furniture nodes (traffic signals, stop, give way, crossings, bus stops) from tools/fetch_road_nodes.py
_rn = []
_rnp = os.path.join(D, 'osm_road_nodes.json')
if os.path.exists(_rnp):
    for e in json.load(open(_rnp, encoding='utf-8'))['elements']:
        t = e.get('tags', {}); k = t.get('highway')
        if e.get('type') != 'node' or not k: continue
        x, z = xz(e['lat'], e['lon'])
        if not (XMIN - 30 < x < XMAX + 30 and ZMIN - 30 < z < ZMAX + 30): continue
        o = dict(k=k, x=r1(x), z=r1(z))
        dr = t.get('direction') or t.get('traffic_signals:direction')
        if dr in ('forward', 'backward'): o['dir'] = dr
        if t.get('name'): o['n'] = t['name']
        if t.get('crossing'): o['c'] = t['crossing']
        _rn.append(o)
out['roadnodes'] = _rn
print('roadnodes', len(_rn))

# ---------------------------------------------------------------- land use / water / trees / POIs
areas = []; trees = []; pois = []
KEEP = {('leisure', 'park'): 'park', ('landuse', 'grass'): 'grass', ('leisure', 'garden'): 'park', ('leisure', 'pitch'): 'pitch',
        ('natural', 'wood'): 'wood', ('natural', 'scrub'): 'scrub', ('landuse', 'recreation_ground'): 'park', ('natural', 'water'): 'water',
        ('leisure', 'swimming_pool'): 'pool', ('landuse', 'railway'): 'railway', ('landuse', 'construction'): 'construction',
        ('landuse', 'brownfield'): 'construction', ('landuse', 'flowerbed'): 'grass', ('leisure', 'dog_park'): 'park',
        ('leisure', 'common'): 'park', ('natural', 'wetland'): 'scrub', ('leisure', 'stadium'): 'grass', ('leisure', 'track'): 'pitch'}
def join_rings(members):
    segs = [[xz(gg['lat'], gg['lon']) for gg in m['geometry']] for m in members if m.get('role') in ('outer', '') and m.get('geometry')]
    rings = []
    while segs:
        cur = segs.pop(0)
        changed = True
        while changed and cur[0] != cur[-1]:
            changed = False
            for i, s in enumerate(segs):
                if s[0] == cur[-1]: cur += s[1:]; segs.pop(i); changed = True; break
                if s[-1] == cur[-1]: cur += s[-2::-1]; segs.pop(i); changed = True; break
                if s[-1] == cur[0]: cur = s[:-1] + cur; segs.pop(i); changed = True; break
                if s[0] == cur[0]: cur = s[:0:-1] + cur; segs.pop(i); changed = True; break
        rings.append(cur)
    return rings
for e in load('landuse'):
    t = e.get('tags', {})
    if e['type'] == 'node':
        x, z = xz(e['lat'], e['lon'])
        if t.get('natural') == 'tree':
            trees.append([r1(x), r1(z)])
        elif t.get('name'):
            pois.append(dict(x=r1(x), z=r1(z), n=t['name'], k=t.get('shop') or t.get('amenity') or t.get('tourism') or ''))
        continue
    kind = None
    for k in ('natural', 'leisure', 'landuse'):
        if (k, t.get(k)) in KEEP: kind = KEEP[(k, t[k])]; break
    if not kind:
        continue
    rings = [[xz(gg['lat'], gg['lon']) for gg in e['geometry']]] if e['type'] == 'way' and 'geometry' in e else (join_rings(e.get('members', [])) if e['type'] == 'relation' else [])
    for ring in rings:
        if len(ring) >= 4:
            areas.append(dict(k=kind, n=t.get('name', ''), p=[[r1(a), r1(b)] for a, b in ring]))
out['areas'] = areas; out['trees'] = trees; out['pois'] = pois
print('areas', len(areas), 'trees', len(trees), 'pois', len(pois))

exec(open(os.path.join(HERE, 'routes.py'), encoding='utf-8').read())
json.dump(out, open(os.path.join(D, 'scene.json'), 'w'), separators=(',', ':'))
print('scene.json', os.path.getsize(os.path.join(D, 'scene.json')) // 1024, 'KB', 'grid', NX, NZ, 'H range', H.min(), H.max())
ry = [node_y[n] for n in ids]
print('rail y range', min(ry), max(ry))
