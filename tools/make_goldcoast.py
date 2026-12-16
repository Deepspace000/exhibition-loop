# The sharper picture of the land and coast from Beenleigh to Coolangatta (data/goldcoast.webp, 10 m a dot), laid over the wide one when the view is near.
# Run after tools/fetch_goldcoast.py and tools/make_region.py:  python tools/make_goldcoast.py
import json, glob, math, os, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import polygonize, unary_union
from shapely import STRtree
X = lambda lon: (lon - 153.027) * 98782.386; Z = lambda lat: -(lat + 27.455) * 110750; XY = lambda g: [(X(p['lon']), Z(p['lat'])) for p in g if p]
B = (16000, 28000, 52500, 80250); RES = 10; SS = 2; W, H = round((B[2] - B[0]) / RES), round((B[3] - B[1]) / RES); P = lambda c: [((x - B[0]) / RES * SS, (z - B[1]) / RES * SS) for x, z in c]
E = {}
for f in glob.glob('data/region/gc/*.json'):
    for e in json.load(open(f, encoding='utf8'))['elements']:
        k = (e['type'], e['id'])
        if k not in E: E[k] = e
for f in ('water', 'water_s'):
    for e in json.load(open(f'data/region/{f}.json', encoding='utf8'))['elements']: E.setdefault((e['type'], e['id']), e)
def rings(e):
    if e['type'] == 'way': p = XY(e.get('geometry') or []); return ([p], []) if len(p) > 3 and p[0] == p[-1] else ([], [])
    r = {'inner': [], 'outer': []}
    for m in e.get('members', []):
        if m['type'] == 'way' and len(m.get('geometry') or []) > 1:
            q = XY(m['geometry'])
            if len(q) > 1: r['inner' if m['role'] == 'inner' else 'outer'].append(LineString(q))
    f = lambda l: [list(q.exterior.coords) for q in polygonize(unary_union(l))] if l else []
    return f(r['outer']), f(r['inner'])
def kind(t):
    n, u, l = t.get('natural'), t.get('landuse'), t.get('leisure')
    if n == 'water' or t.get('waterway') or u == 'reservoir': return 'water'
    if n in ('beach', 'sand'): return 'sand'
    if n == 'wetland': return 'wet'
    if n == 'wood' or u == 'forest': return 'wood'
    if l == 'golf_course': return 'golf'
    if l in ('park', 'pitch', 'nature_reserve') or u in ('grass', 'recreation_ground', 'cemetery'): return 'park' if l != 'nature_reserve' else None
    if n in ('scrub', 'heath'): return 'scrub'
    if u in ('farmland', 'meadow') or n == 'grassland': return 'field'
    if u == 'residential': return 'homes'
    if u in ('commercial', 'retail', 'industrial'): return 'work'
    if u == 'quarry' or n == 'bare_rock': return 'rock'
COL = dict(homes=(158, 156, 134), work=(168, 165, 156), field=(160, 168, 112), park=(124, 156, 88), golf=(112, 158, 84), scrub=(112, 136, 86), wood=(76, 108, 66), wet=(116, 134, 96), rock=(166, 156, 140), sand=(230, 217, 178), water=(66, 120, 142)); ORDER = ['homes', 'work', 'field', 'park', 'golf', 'scrub', 'wood', 'wet', 'rock', 'sand', 'water']
by = {k: [] for k in ORDER}
for e in E.values():
    k = kind(e.get('tags', {}))
    if k: o, i = rings(e); by[k] += [(abs(Polygon(q).area) if len(q) > 3 else 0, q, 1) for q in o]; by.setdefault(k + '-', []).extend(i)
print({k: len(v) for k, v in by.items()})
# land and sea from the coastline: the land is on its left
co = {}
for f in ('coast', 'coast_s'):
    for e in json.load(open(f'data/region/{f}.json', encoding='utf8'))['elements']: co[e['id']] = e
FB = box(B[0] - 3000, -B[3] + 1, B[2] + 3000, -B[1] + 3000); coast = [LineString([(x, -z) for x, z in XY(e['geometry'])]) for e in co.values()]; coast = [c for c in coast if c.intersects(FB)]
faces = list(polygonize(unary_union([unary_union([c.intersection(FB) for c in coast]), FB.exterior]))); segs = [(a, b) for c in coast for a, b in zip(c.coords, c.coords[1:])]; T = STRtree([LineString(s) for s in segs])
land = Image.new('L', (W * SS, H * SS), 0); g = ImageDraw.Draw(land); faces.sort(key=lambda f: -f.area)
for f in faces:
    v = 0
    for k in T.query(f.exterior, 'intersects')[:3000]:
        (ax, ay), (bx, by_) = segs[k]; l = math.hypot(bx - ax, by_ - ay)
        if l < 1: continue
        mx, my, nx, ny = (ax + bx) / 2, (ay + by_) / 2, -(by_ - ay) / l, (bx - ax) / l
        if f.contains(Point(mx + nx * .5, my + ny * .5)): v += 1
        elif f.contains(Point(mx - nx * .5, my - ny * .5)): v -= 1
        if abs(v) > 12: break
    g.polygon(P([(x, -y) for x, y in f.exterior.coords]), fill=255 if v > 0 else 0)
    for h in f.interiors:
        if v > 0: g.polygon(P([(x, -y) for x, y in h.coords]), fill=0)
blur = lambda m, r: np.asarray(m.filter(ImageFilter.GaussianBlur(r * SS))).astype(float) / 255
im = Image.new('RGB', land.size, (138, 152, 106)); g = ImageDraw.Draw(im); wet = Image.new('L', land.size, 0); gw = ImageDraw.Draw(wet)
for k in ORDER:
    if k == 'water': continue
    for a, q, _ in sorted(by[k], key=lambda t: -t[0]): g.polygon(P(q), fill=COL[k])
for a, q, _ in sorted(by['water'], key=lambda t: -t[0]): gw.polygon(P(q), fill=255)
for q in by.get('water-', []): gw.polygon(P(q), fill=0)
for a, q, _ in by['sand']: gw.polygon(P(q), fill=0)
# streets close together make the ground greyer
dn = Image.new('L', land.size, 0); dg = ImageDraw.Draw(dn); seen = set()
for f in glob.glob('data/region/roads/*.json'):
    for e in json.load(open(f, encoding='utf8'))['elements']:
        if e['id'] in seen or len(e.get('geometry') or []) < 2 or e['tags']['highway'] not in ('residential', 'living_street', 'tertiary', 'unclassified', 'secondary'): continue
        seen.add(e['id']); dg.line(P(XY(e['geometry'])), fill=255, width=2)
a = np.asarray(im).astype(float); town = np.clip(blur(dn, 8) * 2.4, 0, .6)[..., None]; a = a * (1 - town * .7) + np.array([160., 155., 138.]) * town * .7
rng = np.random.default_rng(5); n1 = np.asarray(Image.fromarray((rng.random((H // 6 + 1, W // 6 + 1)) * 255).astype('u1')).resize(land.size, Image.BICUBIC)).astype(float) / 255 - .5; n2 = np.asarray(Image.fromarray((rng.random((H // 2, W // 2)) * 255).astype('u1')).resize(land.size, Image.BICUBIC)).astype(float) / 255 - .5; a *= 1 + (n1 * .10 + n2 * .10)[..., None]
l = blur(land, .6)[..., None]; w = blur(wet, .5)[..., None]; ground = a; dry = Image.fromarray((np.asarray(land).astype(float) * (1 - np.asarray(wet).astype(float) / 255)).astype('u1'))
d1, d2, d3 = [blur(dry.resize((W // 4, H // 4)), r / SS / 4).clip(0, 1) for r in (14, 45, 130)]; big = lambda m: np.asarray(Image.fromarray((m * 255).astype('u1')).resize(land.size, Image.BICUBIC)).astype(float)[..., None] / 255; d1, d2, d3 = big(d1), big(d2), big(d3)
sea = np.array([44., 92., 122.]); sea = sea + (np.array([58., 116., 140.]) - sea) * np.clip(d3 * 3, 0, 1); sea = sea + (np.array([84., 150., 160.]) - sea) * np.clip(d2 * 2.2, 0, 1); sea = sea + (np.array([120., 182., 178.]) - sea) * np.clip(d1 * 1.4, 0, 1)
xx = (B[0] + np.arange(W * SS) / SS * RES)[None, :, None]; up = big(blur(ImageChops.multiply(wet, land).resize((W // 4, H // 4)).point(lambda v: 255 if v > 90 else 0), 6)); up = np.clip(up * 1.6, 0, 1) * .75      # rivers and lakes are a plainer blue; near the sea they take its colour bit by bit
water = sea * (1 - up) + np.array(COL['water']) * up; l = l * (1 - w); a = water * (1 - l) + ground * l
im = Image.fromarray(a.clip(0, 255).astype('u1')).resize((W, H), Image.LANCZOS); im.save('data/goldcoast.webp', quality=86, method=6); print('goldcoast.webp', W, H, os.path.getsize('data/goldcoast.webp') // 1000, 'KB')
