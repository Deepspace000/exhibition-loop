# The map of the region goes on north of Caboolture up to Gympie: suburb borders and names, land and sea, heights. No railway.
# -> data/regionnorth.json, data/regionnorth.webp, data/regionnorth.hgt (read by src/region.js, which joins them to region.*). The roads: python tools/make_region_roads.py north
# Run after tools/fetch_region_north.py (and with the data of make_region.py there):  python tools/make_region_north.py
import json, math, os, io, glob, struct, urllib.request, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import linemerge, polygonize, unary_union, polylabel
from shapely.prepared import prep
from shapely import STRtree
D = 'data/region/'
def L(n):      # the northern download and the two older ones, each thing once
    a = {}
    for f in ('north/' + n, n, n + '_s'):
        if f.endswith('_s') and n != 'coast' or not os.path.exists(D + f + '.json'): continue
        for e in json.load(open(D + f + '.json', encoding='utf8'))['elements']:
            k = (e['type'], e['id'])
            if k not in a or len(e.get('members', [])) > len(a[k].get('members', [])): a[k] = e
    return list(a.values())

X = lambda lon: (lon - 153.027) * 98782.386; Z = lambda lat: -(lat + 27.455) * 110750; XY = lambda g: [(X(p['lon']), Z(p['lat'])) for p in g]
OLD = -54750; CELL = 250; ZN = OLD - 390 * CELL; B = (-57000, ZN, 52500, OLD); BOX = box(*B); WIDE = box(B[0], ZN, B[2], -40000)      # WIDE: a strip of the old map too, so that the two meet cleanly
def poly(e):      # an area of the map as a shape
    if e['type'] == 'way':
        p = XY(e['geometry']); return Polygon(p).buffer(0) if len(p) > 3 and p[0] == p[-1] else None
    r = {'outer': [], 'inner': []}
    for m in e['members']:
        if m['type'] == 'way' and 'geometry' in m and len(m['geometry']) > 1: r['inner' if m['role'] == 'inner' else 'outer'].append(LineString(XY(m['geometry'])))
    if not r['outer']: return None
    o = unary_union([q.buffer(0) for q in polygonize(unary_union(r['outer']))]); i = unary_union([q.buffer(0) for q in polygonize(unary_union(r['inner']))]) if r['inner'] else None
    return o.difference(i) if i is not None and not i.is_empty else o
def parts(g): return [] if g.is_empty else [g] if g.geom_type == 'Polygon' else [q for q in getattr(g, 'geoms', []) for q in parts(q)]
def lines(g): return [] if g.is_empty else [g] if g.geom_type == 'LineString' else [q for h in getattr(g, 'geoms', []) for q in lines(h)]
# ---- land and sea: on the coastline of the map the land is always on the left
coast = [LineString([(x, -z) for x, z in XY(e['geometry'])]) for e in L('coast')]; FB = box(B[0], 40000, B[2], -ZN); cl = unary_union([c.intersection(FB) for c in coast]); faces = list(polygonize(unary_union([cl, FB.exterior]))); segs = [(a, b) for c in coast for a, b in zip(c.coords, c.coords[1:])]; T = STRtree([LineString(s) for s in segs]); land = []
for f in faces:
    v = 0
    for k in T.query(f.exterior, 'intersects')[:4000]:
        (ax, ay), (bx, by) = segs[k]; l = math.hypot(bx - ax, by - ay)
        if l < 1: continue
        mx, my, nx, ny = (ax + bx) / 2, (ay + by) / 2, -(by - ay) / l, (bx - ax) / l
        if f.contains(Point(mx + nx * 0.5, my + ny * 0.5)): v += 1
        elif f.contains(Point(mx - nx * 0.5, my - ny * 0.5)): v -= 1
        if abs(v) > 12: break
    if v > 0: land.append(Polygon([(x, -y) for x, y in f.exterior.coords], [[(x, -y) for x, y in h.coords] for h in f.interiors]))
land = unary_union(land).buffer(0); print('land', round(land.intersection(BOX).area / 1e6), 'km2 north of the old edge')
water = unary_union([g.intersection(WIDE) for g in (poly(e) for e in L('water')) if g is not None and not g.is_empty and g.area > 15000])
green = [g.intersection(WIDE).intersection(land) for g in (poly(e) for e in L('green')) if g is not None and not g.is_empty and g.area > 2e5]
# ---- suburbs
subs = {}
for e in L('suburbs'):
    g = poly(e)
    if g is None or g.is_empty: continue
    g = g.intersection(WIDE).intersection(land)
    if g.area < 2e4: continue
    n = e['tags']['name']; subs[n] = unary_union([subs[n], g]) if n in subs else g
pl = {}
for e in L('places'): pl.setdefault(e['tags']['name'], (X(e['lon']), Z(e['lat'])))
S = []; border = []
for n, g in sorted(subs.items()):
    if g.intersection(BOX).area < 2e4: continue      # only those with ground north of the old edge; one that lies across it replaces its old entry
    big = max(parts(g), key=lambda q: q.area); p = Point(pl[n]) if n in pl and big.contains(Point(pl[n])) else polylabel(big.simplify(30), 60); S.append([n, round(p.x), round(p.y), round(g.area / 1e4), []])
    border += [q.exterior for q in parts(g.simplify(18).intersection(BOX))]
# (the cut along the old edge is not a border)
seg = [LineString([a, b]) for r in border for a, b in zip(r.coords, r.coords[1:]) if not (abs(a[1] - OLD) < 3 and abs(b[1] - OLD) < 3)]
bl = [q.simplify(16) for q in lines(linemerge(unary_union(seg)))]; bord = [[[round(x), round(z)] for x, z in q.coords] for q in bl if q.length > 60]
print(len(S), 'suburbs', len(bord), 'border lines')
json.dump({'box': B, 'cell': CELL, 'suburbs': S, 'borders': bord}, open('data/regionnorth.json', 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
# ---- heights, rows from the north down to the row before the old map's first
def tile(z, x, y):
    f = f'{D}dem/{z}_{x}_{y}.png'; os.makedirs(D + 'dem', exist_ok=True)
    if not os.path.exists(f): open(f, 'wb').write(urllib.request.urlopen(urllib.request.Request(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', headers={'User-Agent': 'osm-region-fetch/1.0'}), timeout=60).read())
    a = np.asarray(Image.open(f).convert('RGB')).astype(float); return a[:, :, 0] * 256 + a[:, :, 1] + a[:, :, 2] / 256 - 32768
zl = 11; cache = {}; nx, nz = int((B[2] - B[0]) / CELL) + 1, int((OLD - ZN) / CELL); H = np.zeros((nz, nx)); R = 2 ** zl * 256; pland = prep(land); sea = np.zeros_like(H, bool)
for j in range(nz):
    lat = -(ZN + j * CELL) / 110750 - 27.455; py = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * R
    for i in range(nx):
        lon = (B[0] + i * CELL) / 98782.386 + 153.027; px = (lon + 180) / 360 * R; k = (int(px) >> 8, int(py) >> 8)
        if k not in cache: cache[k] = tile(zl, *k)
        a, u, v = cache[k], int(px) & 255, int(py) & 255; H[j, i] = np.median(a[max(0, v - 1):v + 2, max(0, u - 1):u + 2]); sea[j, i] = not pland.contains(Point(B[0] + i * CELL, ZN + j * CELL))
H = np.where(sea, -2.5, np.maximum(H, 1.2)); open('data/regionnorth.hgt', 'wb').write(struct.pack('<4i', nx, nz, CELL, 0) + np.round(H * 10).clip(-32000, 32000).astype('<i2').tobytes())
# ---- the painted ground, in the colours and at the scale of region.webp
N = 4096; k = N / (B[2] - B[0]); M = round((OLD - ZN) * k); SS = 2; MW = M + 160; im = Image.new('RGB', (N * SS, MW * SS), (44, 92, 122)); g = ImageDraw.Draw(im); kz = M / (OLD - ZN); P = lambda c: [((x - B[0]) * k * SS, (z - ZN) * kz * SS) for x, z in c]
def fill(shape, col, hole=None):
    for q in parts(shape):
        g.polygon(P(q.exterior.coords), fill=col)
        for h in q.interiors:
            if hole: g.polygon(P(h.coords), fill=hole)
fill(land.buffer(1400).simplify(60).intersection(WIDE), (58, 112, 138)); fill(land.buffer(500).simplify(40).intersection(WIDE), (82, 138, 152)); SEA = (82, 138, 152)
fill(land.buffer(35).intersection(WIDE), (206, 194, 158)); fill(land.intersection(WIDE), (134, 150, 104), SEA); hue = [(140, 156, 108), (150, 160, 114), (130, 150, 108), (146, 152, 108), (136, 158, 118), (154, 156, 120)]
for n, s in sorted(subs.items(), key=lambda q: -q[1].area): fill(s, hue[sum(map(ord, n)) % 6])
for s in green: fill(s.simplify(15), (88, 118, 76))
for s in parts(water): g.polygon(P(s.exterior.coords), fill=(70, 118, 138))
for s in parts(water):
    for h in s.interiors: g.polygon(P(h.coords), fill=(134, 150, 104))
dn = Image.new('L', (N, MW), 0); dg = ImageDraw.Draw(dn); seen = set()
for f in glob.glob(D + 'north/roads/*.json') + glob.glob(D + 'roads/*.json'):
    for e in json.load(open(f, encoding='utf8'))['elements']:
        if e['id'] in seen or e['tags']['highway'] not in ('residential', 'living_street', 'tertiary', 'secondary', 'unclassified') or len(e.get('geometry') or []) < 2: continue
        seen.add(e['id']); dg.line([(x / SS, z / SS) for x, z in P(XY(e['geometry']))], fill=255, width=1)
town = np.clip(np.asarray(dn.filter(ImageFilter.GaussianBlur(7))).astype(float) / 255 * 2.1, 0, 0.5)[:, :, None]
im = im.resize((N, MW), Image.LANCZOS); a = np.asarray(im).astype(float); ld = (a[:, :, 2:3] < a[:, :, 1:2]); a = a * (1 - town * ld) + np.array([150., 146., 130.]) * town * ld; r = np.random.default_rng(3); nse = np.asarray(Image.fromarray((r.random((MW // 8 + 1, N // 8 + 1)) * 255).astype('u1')).resize((N, MW), Image.BICUBIC)).astype(float) / 255 - 0.5; a *= (1 + nse[:, :, None] * 0.07)
Image.fromarray(a[:M].clip(0, 255).astype('u1')).save('data/regionnorth.webp', quality=84, method=6); print('picture', N, M, [(f, os.path.getsize('data/regionnorth.' + f) // 1000) for f in ('json', 'hgt', 'webp')], 'KB')
