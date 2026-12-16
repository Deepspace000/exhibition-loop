# The whole region as a plain map around the built suburbs: data/region.json (suburb borders, names, railway lines, stations), data/region.webp (the painted ground) and data/region.hgt (heights, one point every 250 m).
# Run after tools/fetch_region.py:  python tools/make_region.py
import json, math, os, io, struct, urllib.request, collections, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from shapely.geometry import LineString, Polygon, MultiPolygon, Point, box
from shapely.ops import linemerge, polygonize, unary_union, polylabel
from shapely.prepared import prep
from shapely import STRtree
D = 'data/region/'; 
def L(n):      # both halves of the download, each thing once
    a = {}
    for f in (n, n + '_s'):
        for e in json.load(open(D + f + '.json', encoding='utf8'))['elements']:
            k = (e['type'], e['id'])
            if k not in a or len(e.get('members', [])) > len(a[k].get('members', [])): a[k] = e
    return list(a.values())

X = lambda lon: (lon - 153.027) * 98782.386; Z = lambda lat: -(lat + 27.455) * 110750; XY = lambda g: [(X(p['lon']), Z(p['lat'])) for p in g]
B = (-57000, -54750, 52500, 80250); BOX = box(*B); CELL = 250
def poly(e):      # an area of the map as a shape
    if e['type'] == 'way':
        p = XY(e['geometry']); return Polygon(p).buffer(0) if len(p) > 3 and p[0] == p[-1] else None
    r = {'outer': [], 'inner': []}
    for m in e['members']:
        if m['type'] == 'way' and 'geometry' in m and len(m['geometry']) > 1: r['inner' if m['role'] == 'inner' else 'outer'].append(LineString(XY(m['geometry'])))
    if not r['outer']: return None
    o = unary_union([q.buffer(0) for q in polygonize(unary_union(r['outer']))]); i = unary_union([q.buffer(0) for q in polygonize(unary_union(r['inner']))]) if r['inner'] else None
    return o.difference(i) if i is not None and not i.is_empty else o
parts = lambda g: [] if g is None or g.is_empty else [g] if g.geom_type == 'Polygon' else [q for q in getattr(g, 'geoms', []) if q.geom_type == 'Polygon']
# ---- land and sea: on the coastline of the map the land is always on the left
coast = [LineString([(x, -z) for x, z in XY(e['geometry'])]) for e in L('coast')]; FB = box(B[0], -B[3], B[2], -B[1]); cl = unary_union([c.intersection(FB) for c in coast]); faces = list(polygonize(unary_union([cl, FB.exterior]))); segs = [(a, b) for c in coast for a, b in zip(c.coords, c.coords[1:])]; T = STRtree([LineString(s) for s in segs]); land = []
for f in faces:
    p = f.representative_point(); v = 0
    for k in T.query(f.exterior, 'intersects')[:4000]:
        (ax, ay), (bx, by) = segs[k]; l = math.hypot(bx - ax, by - ay)
        if l < 1: continue
        mx, my, nx, ny = (ax + bx) / 2, (ay + by) / 2, -(by - ay) / l, (bx - ax) / l
        if f.contains(Point(mx + nx * 0.5, my + ny * 0.5)): v += 1
        elif f.contains(Point(mx - nx * 0.5, my - ny * 0.5)): v -= 1
        if abs(v) > 12: break
    if v > 0: land.append(Polygon([(x, -y) for x, y in f.exterior.coords], [[(x, -y) for x, y in h.coords] for h in f.interiors]))
land = unary_union(land).buffer(0); print('land', round(land.area / 1e6), 'km2 in', len(parts(land)), 'pieces')
water = unary_union([g.intersection(BOX) for g in (poly(e) for e in L('water')) if g is not None and not g.is_empty and g.area > 15000])
green = [g.intersection(BOX).intersection(land) for g in (poly(e) for e in L('green')) if g is not None and not g.is_empty and g.area > 2e5]
# ---- suburbs
subs = {}
for e in L('suburbs'):
    g = poly(e)
    if g is None or g.is_empty: continue
    g = g.intersection(BOX).intersection(land)
    if g.area < 2e4: continue
    n = e['tags']['name']; subs[n] = unary_union([subs[n], g]) if n in subs else g
print(len(subs), 'suburbs')
# ---- the railway lines: name, colour as on the map that was asked for, and the train route each follows
LINES = [['Caboolture and Sunshine Coast line', '#27925a', 'Roma Street → Gympie North'], ['Ipswich and Rosewood line', '#27925a', 'Roma Street → Ipswich', 'Ipswich → Rosewood'], ['Redcliffe Peninsula line', '#4fb6e0', 'Roma Street → Kippa-Ring'], ['Springfield line', '#4fb6e0', 'Roma Street → Springfield Central'],
  ['Doomben line', '#9052a0', 'Roma Street → Doomben'], ['Cleveland line', '#9052a0', 'Roma Street → Cleveland'], ['Shorncliffe line', '#2f62b5', 'Roma Street → Shorncliffe'], ['Airport line', '#f0b41c', 'Roma Street → Domestic Airport'], ['Gold Coast line', '#f0b41c', 'Roma Street → Varsity Lakes'],
  ['Ferny Grove line', '#d8323c', 'Roma Street → Ferny Grove'], ['Beenleigh line', '#d8323c', 'Roma Street → Beenleigh']]
W = {e['id']: LineString(XY(e['geometry'])) for e in L('rail')}; names = {e['id']: e['tags'].get('name') or '' for e in L('rail')}; st = L('stations'); rel = {e['tags'].get('name', ''): e for e in st if e['type'] == 'relation'}; out = []; used = unary_union([])
for n, c, *routes in LINES:
    ids = [m['ref'] for r in routes for k, e in rel.items() if k.endswith(r) for m in e['members'] if m['type'] == 'way' and m['ref'] in W]; g = linemerge(unary_union([W[i] for i in dict.fromkeys(ids)])).intersection(BOX); out.append([n, c, g])
out.append(['Tennyson line', '#8c9196', linemerge(unary_union([W[i] for i in W if names[i].startswith('Tennyson Branch Up')]))])
def lines(g): return [] if g.is_empty else [g] if g.geom_type == 'LineString' else [q for q in g.geoms if q.geom_type == 'LineString']
# where several lines share the way into the city the strip is drawn once, for the first of them; lines of one colour go first
draw = []
for n, c, g in out:
    own = g.difference(used.buffer(22)) if not used.is_empty else g; used = unary_union([used, g]); draw.append([n, c, [[[round(x), round(z)] for x, z in q.simplify(4).coords] for q in lines(own) if q.length > 60]])
SKIP = {'Bundamba Racecourse', 'Kunkala', 'Cabanda', 'The Workshops Rail Museum', 'RiverLink Shopping Centre'}; stations = {}
for e in st:
    if e['type'] != 'node' or e['tags'].get('railway') not in ('station', 'halt') or e['tags'].get('name') in SKIP: continue
    p = Point(X(e['lon']), Z(e['lat'])); on = [n for n, c, g in out if g.distance(p) < 90]
    if on and e['tags']['name'] not in stations: stations[e['tags']['name']] = [round(p.x), round(p.y), [next(i for i, q in enumerate(out) if q[0] == n) for n in on]]
print(len(stations), 'stations')
# ---- names
pl = {}; built = []
for e in L('places'): pl.setdefault(e['tags']['name'], (X(e['lon']), Z(e['lat'])))
S = []; border = []
for n, g in subs.items():
    big = max(parts(g), key=lambda q: q.area); p = Point(pl[n]) if n in pl and big.contains(Point(pl[n])) else polylabel(big.simplify(30), 60); S.append([n, round(p.x), round(p.y), round(g.area / 1e4), [i for i, (m, c, q) in enumerate(out) if q.intersection(g).length > 60]])
for g in subs.values(): border += [q.exterior for q in parts(g.simplify(18))]
bl = linemerge(unary_union([LineString(b.coords) for b in border])); bl = [q.simplify(12) for q in lines(bl)]; bord = [[[round(x), round(z)] for x, z in q.coords] for q in bl if q.length > 60]
json.dump({'box': B, 'cell': CELL, 'lines': draw, 'stations': [[n, *v] for n, v in sorted(stations.items())], 'suburbs': sorted(S), 'borders': bord}, open('data/region.json', 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
for i, (n, c, g) in enumerate(out): print(n, round(g.length / 1000), 'km;', ', '.join(s[0] for s in sorted(S) if i in s[4]))
# ---- heights
def tile(z, x, y):
    f = f'{D}dem/{z}_{x}_{y}.png'; os.makedirs(D + 'dem', exist_ok=True)
    if not os.path.exists(f): open(f, 'wb').write(urllib.request.urlopen(urllib.request.Request(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', headers={'User-Agent': 'osm-region-fetch/1.0'}), timeout=60).read())
    a = np.asarray(Image.open(f).convert('RGB')).astype(float); return a[:, :, 0] * 256 + a[:, :, 1] + a[:, :, 2] / 256 - 32768
zl = 11; cache = {}; nx, nz = int((B[2] - B[0]) / CELL) + 1, int((B[3] - B[1]) / CELL) + 1; H = np.zeros((nz, nx)); R = 2 ** zl * 256
for j in range(nz):
    lat = -(B[1] + j * CELL) / 110750 - 27.455; py = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * R
    for i in range(nx):
        lon = (B[0] + i * CELL) / 98782.386 + 153.027; px = (lon + 180) / 360 * R; k = (int(px) >> 8, int(py) >> 8)
        if k not in cache: cache[k] = tile(zl, *k)
        a, u, v = cache[k], int(px) & 255, int(py) & 255; H[j, i] = np.median(a[max(0, v - 1):v + 2, max(0, u - 1):u + 2])
pland, pwat = prep(land), prep(water); sea = np.zeros_like(H, bool)
for j in range(nz):
    for i in range(nx):
        p = Point(B[0] + i * CELL, B[1] + j * CELL); sea[j, i] = not pland.contains(p)
H = np.where(sea, -2.5, np.maximum(H, 1.2)); open('data/region.hgt', 'wb').write(struct.pack('<4i', nx, nz, CELL, 0) + np.round(H * 10).clip(-32000, 32000).astype('<i2').tobytes())
# ---- the painted ground
N = 4096; k = N / (B[2] - B[0]); M = round((B[3] - B[1]) * k); SS = 2; im = Image.new('RGB', (N * SS, M * SS), (44, 92, 122)); g = ImageDraw.Draw(im); P = lambda c: [((x - B[0]) * k * SS, (z - B[1]) * k * SS) for x, z in c]
def fill(shape, col, hole=None):
    for q in parts(shape):
        g.polygon(P(q.exterior.coords), fill=col)
        for h in q.interiors:
            if hole: g.polygon(P(h.coords), fill=hole)
shallow = unary_union([land.buffer(d).simplify(60) for d in (1400,)]); fill(shallow.intersection(BOX), (58, 112, 138)); fill(land.buffer(500).simplify(40).intersection(BOX), (82, 138, 152)); SEA = (82, 138, 152)
fill(land.buffer(35).intersection(BOX), (206, 194, 158)); fill(land, (134, 150, 104), SEA); hue = [(140, 156, 108), (150, 160, 114), (130, 150, 108), (146, 152, 108), (136, 158, 118), (154, 156, 120)]
for n, s in sorted(subs.items(), key=lambda q: -q[1].area): fill(s, hue[sum(map(ord, n)) % 6])
for s in green: fill(s.simplify(15), (88, 118, 76))
for s in parts(water): g.polygon(P(s.exterior.coords), fill=(70, 118, 138))
for s in parts(water):
    for h in s.interiors: g.polygon(P(h.coords), fill=(134, 150, 104))
# built-up land is a little greyer: how close the streets lie together (the roads themselves are drawn by src/regionroads.js)
import glob; dn = Image.new('L', (N, M), 0); dg = ImageDraw.Draw(dn); seen = set()
for f in glob.glob(D + 'roads/*.json'):
    for e in json.load(open(f, encoding='utf8'))['elements']:
        if e['id'] in seen or e['tags']['highway'] not in ('residential', 'living_street', 'tertiary', 'secondary', 'unclassified') or len(e.get('geometry') or []) < 2: continue
        seen.add(e['id']); dg.line([(x / SS, z / SS) for x, z in P(XY(e['geometry']))], fill=255, width=1)
town = np.clip(np.asarray(dn.filter(ImageFilter.GaussianBlur(7))).astype(float) / 255 * 2.1, 0, 0.5)[:, :, None]
im = im.resize((N, M), Image.LANCZOS); a = np.asarray(im).astype(float); ld = (a[:, :, 2:3] < a[:, :, 1:2]); a = a * (1 - town * ld) + np.array([150., 146., 130.]) * town * ld; r = np.random.default_rng(3); nse = np.asarray(Image.fromarray((r.random((M // 8 + 1, N // 8 + 1)) * 255).astype('u1')).resize((N, M), Image.BICUBIC)).astype(float) / 255 - 0.5; a *= (1 + nse[:, :, None] * 0.07); Image.fromarray(a.clip(0, 255).astype('u1')).save('data/region.webp', quality=84); print([(f, os.path.getsize('data/' + f) // 1000) for f in ('region.json', 'region.hgt', 'region.webp')])

import moreton_standin; moreton_standin.run()      # the picture and the hills of Moreton Island
