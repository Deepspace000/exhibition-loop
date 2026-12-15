# Deception Bay: the water's outline, the shoreline, the creeks that run into it, and where the boats, floats, moorings and beacons stand.
# Reads the raw map data in data/redcliffe (not published); writes data/decbay.json.   python tools/make_decbay.py
import json, math, os, random
from shapely.geometry import LineString, Polygon, Point, box, MultiLineString
from shapely.ops import linemerge, split, unary_union, nearest_points
H = os.path.dirname(os.path.abspath(__file__)); X = lambda lo: (lo - 153.027) * 98782.386; Z = lambda la: -(la + 27.455) * 110750
E = json.load(open(os.path.join(H, '..', 'data', 'redcliffe', 'landuse.json'), encoding='utf8'))['elements']
BOX = box(250, -32400, 7450, -27300); pts = lambda e: [(X(g['lon']), Z(g['lat'])) for g in e.get('geometry', [])]
coast = linemerge(MultiLineString([pts(e) for e in E if e.get('tags', {}).get('natural') == 'coastline' and len(e.get('geometry', [])) > 1]))
coast = unary_union([g for g in (coast.geoms if hasattr(coast, 'geoms') else [coast]) if g.intersects(BOX.buffer(300))])
parts = split(BOX, coast); bay = max((g for g in parts.geoms if g.contains(Point(3500, -31000))), key=lambda g: g.area); print('bay', round(bay.area / 1e6, 2), 'square km, pieces', len(parts.geoms))
shore = coast.intersection(BOX.buffer(5)); shore_l = [list(g.coords) for g in (shore.geoms if hasattr(shore, 'geoms') else [shore]) if g.length > 30]
r1 = lambda p: [round(p[0], 1), round(p[1], 1)]
R = json.load(open(os.path.join(H, '..', 'data', 'redcliffe', 'roads.json'), encoding='utf8'))['elements']
ROADS = unary_union([LineString(pts(e)).buffer(7 if e['tags'].get('highway') in ('motorway', 'trunk', 'primary', 'secondary') else 5) for e in R if e.get('tags', {}).get('highway') in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'motorway_link', 'trunk_link', 'primary_link') and len(e.get('geometry', [])) > 1 and LineString(pts(e)).intersects(BOX.buffer(700))])
# creeks: streams and rivers, and the longer drains, that lie near the bay
creeks = []
for e in E:
    t = e.get('tags', {}); w = t.get('waterway')
    if w not in ('stream', 'river', 'drain', 'ditch') or len(e.get('geometry', [])) < 2: continue
    l = LineString(pts(e)); 
    if not l.intersects(BOX.buffer(600)) or (w in ('drain', 'ditch') and l.length < 220): continue
    p = list(l.simplify(1.5).coords)
    if Point(p[0]).distance(shore) < Point(p[-1]).distance(shore): p = p[::-1]      # listed from the head down to the mouth
    l = LineString(p); L = l.length; st = w in ('stream', 'river'); m = round(Point(p[-1]).distance(shore)); tidal = m < 120
    wide = lambda d: (2.6 + (9 if tidal else 4) * (d / L) ** 1.5 if st else 2 + 1.6 * d / L)      # wider towards the mouth
    for g in (lambda r: r.geoms if hasattr(r, 'geoms') else [r])(l.difference(ROADS)):      # not drawn across roads: there it runs under a bridge or through a pipe
        if g.length < 8: continue
        q = []; n = max(1, int(g.length / 6))
        for k in range(n + 1): c = g.interpolate(k / n, normalized=True); d = l.project(c); q.append([round(c.x, 1), round(c.y, 1), round(wide(d), 1), round(L - d)])
        creeks.append({'n': t.get('name', ''), 'k': 's' if st else 'd', 't': 1 if tidal else 0, 'p': q, 'm': m})
# creeks that end near each other are one creek: the lower one is the wider
print('creeks', len(creeks), 'named', sorted({c['n'] for c in creeks if c['n']}), 'tidal pieces', sum(c['t'] for c in creeks))
ramps = []
for e in E:
    t = e.get('tags', {})
    if t.get('leisure') == 'slipway' and e.get('geometry'):
        c = LineString(pts(e)).centroid if len(e['geometry']) > 1 else Point(pts(e)[0])
        if BOX.buffer(100).contains(c) and c.distance(shore) < 150 and all(c.distance(q) > 80 for q in ramps): ramps.append(c)      # the lanes of one ramp count once
rnd = random.Random(20261215)
def out_dir(p, far=400):      # which way is out to sea from a point on or near the shore
    best = None
    for k in range(48):
        a = k * math.pi / 24; q = Point(p.x + math.cos(a) * far, p.y + math.sin(a) * far)
        if bay.contains(q):
            d = q.distance(shore)
            if best is None or d > best[0]: best = (d, math.cos(a), math.sin(a))
    return best and best[1:]
import glob
BUILT = unary_union([Polygon(json.load(open(f, encoding='utf8'))['meta']['outline']).buffer(0) for f in glob.glob(os.path.join(H, '..', 'data', 'linesrc', '*.json'))]).buffer(-80)
wet = bay.intersection(BUILT); print('bay inside the built map', round(wet.area / 1e6, 2), 'square km')
deep = lambda x, z: Point(x, z).distance(shore) if wet.contains(Point(x, z)) else -1
# beacons: at each boat ramp a marked channel straight out, red on the left coming in, green on the right; a yellow mark and a cardinal mark further out
beacons = []; chan = []
for c in ramps:
    d = out_dir(c)
    if not d: continue
    chan.append([round(c.x, 1), round(c.y, 1), round(d[0], 3), round(d[1], 3)])
    for k, u in enumerate([140, 300, 480, 680]):
        for s, kind in ((-1, 'g'), (1, 'r')):      # seen from the sea coming in: red to the left (port), green to the right
            x, z = c.x + d[0] * u - d[1] * 14 * s, c.y + d[1] * u + d[0] * 14 * s
            if deep(x, z) > 40: beacons.append([round(x, 1), round(z, 1), kind, 1 if k == 3 else 0])
def spot(dmin, dmax, tries=4000, clear=(), gap=0):
    b = bay.bounds
    for _ in range(tries):
        x, z = rnd.uniform(b[0] + 80, b[2] - 80), rnd.uniform(b[1] + 80, b[3] - 80); d = deep(x, z)
        if dmin < d < dmax and all(math.hypot(x - q[0], z - q[1]) > gap for q in clear): return x, z
    return None
taken = [b[:2] for b in beacons]
for kind, n, a, b_ in (('y', 5, 500, 1100), ('n', 1, 1300, 1900), ('s', 1, 900, 1500)):
    for _ in range(n):
        q = spot(a, b_, clear=taken, gap=450)
        if q: beacons.append([round(q[0], 1), round(q[1], 1), kind, 1]); taken.append(q)
# moorings: small boats on buoys off each ramp and off the foreshore, far enough out to float at low water
moor = []
for c in chan:
    for _ in range(9):
        u, v = rnd.uniform(260, 520), rnd.uniform(-190, 190) ; v += 60 * (1 if v > 0 else -1); x, z = c[0] + c[2] * u - c[3] * v, c[1] + c[3] * u + c[2] * v
        if deep(x, z) > 180 and all(math.hypot(x - q[0], z - q[1]) > 32 for q in taken): moor.append([round(x, 1), round(z, 1), round(rnd.uniform(0, 6.28), 2), rnd.choice(['tinny', 'tinny', 'fish', 'canopy', 'yacht', 'fish'])]); taken.append((x, z))
for _ in range(10):
    q = spot(230, 480, clear=taken, gap=45)
    if q: moor.append([round(q[0], 1), round(q[1], 1), round(rnd.uniform(0, 6.28), 2), rnd.choice(['tinny', 'fish', 'canopy', 'yacht'])]); taken.append(q)
# boats fishing at anchor, boats trolling slowly, and one prawn trawler working further out
fish = []
for _ in range(11):
    q = spot(160, 1500, clear=taken, gap=140)
    if q: fish.append([round(q[0], 1), round(q[1], 1), round(rnd.uniform(0, 6.28), 2), rnd.choice([1, 2, 2])]); taken.append(q)
troll = []
for _ in range(40):
    if len(troll) >= 3: break
    q = spot(450, 1600, clear=taken, gap=400)
    r = round(rnd.uniform(110, 170))
    if q and all(deep(q[0] + math.cos(a / 4) * r, q[1] + math.sin(a / 4) * r) > 150 for a in range(26)): troll.append([round(q[0], 1), round(q[1], 1), r]); taken.append(q)
trawl = None
for _ in range(400):      # the trawler's whole round must lie in the built water
    tq = spot(900, 2600, clear=taken, gap=300)
    if tq and all(deep(tq[0] + math.cos(a / 4) * 330, tq[1] + math.sin(a / 4) * 330) > 300 for a in range(26)): trawl = [round(tq[0], 1), round(tq[1], 1), 330]; break
# crab pot floats, in loose strings
pots = []
for _ in range(16):
    q = spot(120, 1300, clear=taken, gap=70)
    if not q: continue
    a = rnd.uniform(0, 6.28)
    for k in range(rnd.choice([2, 3, 3, 4])):
        x, z = q[0] + math.cos(a) * 26 * k + rnd.uniform(-4, 4), q[1] + math.sin(a) * 26 * k + rnd.uniform(-4, 4)
        if deep(x, z) > 80: pots.append([round(x, 1), round(z, 1), rnd.choice([0, 0, 1, 2])])
out = {'box': list(BOX.bounds), 'bay': [r1(p) for p in bay.simplify(4).exterior.coords], 'shore': [[r1(p) for p in LineString(l).simplify(3).coords] for l in shore_l], 'creeks': creeks, 'ramps': chan, 'beacons': beacons, 'moor': moor, 'fish': fish, 'troll': troll, 'trawl': trawl, 'pots': pots}
p = os.path.join(H, '..', 'data', 'decbay.json'); json.dump(out, open(p, 'w', encoding='utf8'), separators=(',', ':'))
print('ramps', len(chan), 'beacons', len(beacons), 'moorings', len(moor), 'fishing', len(fish), 'trolling', len(troll), 'trawler', trawl, 'floats', len(pots), 'shore points', sum(len(l) for l in out['shore']), 'bay points', len(out['bay']), os.path.getsize(p) // 1024, 'KB')
