# Deception Bay: the water's outline, the shoreline, the creeks that run into it, and where the boats, floats, moorings and beacons stand.
# Reads the raw map data in data/redcliffe, data/deepbay and data/bribie (not published); writes data/decbay.json.   python tools/make_decbay.py
import json, math, os, random
from shapely.geometry import LineString, Polygon, Point, box, MultiLineString
from shapely.ops import linemerge, split, unary_union, nearest_points
H = os.path.dirname(os.path.abspath(__file__)); X = lambda lo: (lo - 153.027) * 98782.386; Z = lambda la: -(la + 27.455) * 110750
def raw(f): return list({(e['type'], e['id']): e for k in ('redcliffe', 'deepbay', 'bribie') for e in json.load(open(os.path.join(H, '..', 'data', k, f), encoding='utf8'))['elements']}.values())
E = raw('landuse.json')
BOX = box(250, -42600, 15450, -27300); LINE = [[8300, -28700], [10700, -42000]]      # LINE: from Scarborough to Sandstone Point. Pumicestone Passage and everything east of the line is clear water. East of it lies the open Moreton Bay
pts = lambda e: [(X(g['lon']), Z(g['lat'])) for g in e.get('geometry', [])]
coast = linemerge(unary_union([LineString(pts(e)) for e in E if e.get('tags', {}).get('natural') == 'coastline' and len(e.get('geometry', [])) > 1]))
coast = unary_union([g for g in (coast.geoms if hasattr(coast, 'geoms') else [coast]) if g.intersects(BOX.buffer(300))])
parts = split(BOX, coast); bay = max((g for g in parts.geoms if g.contains(Point(3500, -31000))), key=lambda g: g.area); print('bay', round(bay.area / 1e6, 2), 'square km, pieces', len(parts.geoms))
shore = coast.intersection(BOX.buffer(5)); shore_l = [list(g.coords) for g in (shore.geoms if hasattr(shore, 'geoms') else [shore]) if g.length > 30]
r1 = lambda p: [round(p[0], 1), round(p[1], 1)]
R = raw('roads.json')
ROADS = unary_union([LineString(pts(e)).buffer(7 if e['tags'].get('highway') in ('motorway', 'trunk', 'primary', 'secondary') else 5) for e in R if e.get('tags', {}).get('highway') in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'motorway_link', 'trunk_link', 'primary_link') and len(e.get('geometry', [])) > 1 and LineString(pts(e)).intersects(BOX.buffer(700))])
import glob
BUILT = unary_union([Polygon(json.load(open(f, encoding='utf8'))['meta']['outline']).buffer(0) for f in glob.glob(os.path.join(H, '..', 'data', 'linesrc', '[a-z]*.json'))]).buffer(-80)
WATER = unary_union([Polygon(pts(e)).buffer(0) for e in E if e.get('tags', {}).get('natural') == 'water' and len(e.get('geometry', [])) > 3] + [Polygon([(X(g['lon']), Z(g['lat'])) for g in m['geometry']]).buffer(0) for e in E if e['type'] == 'relation' and e.get('tags', {}).get('natural') == 'water' for m in e.get('members', []) if m.get('role') == 'outer' and len(m.get('geometry') or []) > 3] + [bay])      # water that is drawn already
# creeks: streams and rivers, and the longer drains, that lie near the bay
creeks = []
for e in E:
    t = e.get('tags', {}); w = t.get('waterway')
    if t.get('name') == 'Caboolture River': continue      # its water is drawn with the map
    if w not in ('stream', 'river', 'drain', 'ditch') or len(e.get('geometry', [])) < 2: continue
    l = LineString(pts(e)); 
    if not l.intersects(BOX.buffer(600)) or l.distance(shore) > 1500 or (w in ('drain', 'ditch') and l.length < 220): continue
    p = list(l.simplify(1.5).coords)
    if Point(p[0]).distance(shore) < Point(p[-1]).distance(shore): p = p[::-1]      # listed from the head down to the mouth
    l = LineString(p); L = l.length; st = w in ('stream', 'river'); m = round(Point(p[-1]).distance(shore)); tidal = m < 120
    wide = lambda d: (2.6 + (9 if tidal else 4) * (d / L) ** 1.5 if st else 2 + 1.6 * d / L)      # wider towards the mouth
    for g in (lambda r: r.geoms if hasattr(r, 'geoms') else [r])(l.difference(ROADS).difference(WATER).intersection(BUILT)):      # not drawn across roads: there it runs under a bridge or through a pipe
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
for kind, n, a, b_ in (('y', 10, 500, 1100), ('n', 2, 900, 1900), ('s', 2, 900, 1500)):
    for _ in range(n):
        q = spot(a, b_, clear=taken, gap=450)
        if q: beacons.append([round(q[0], 1), round(q[1], 1), kind, 1]); taken.append(q)
# moorings: small boats on buoys off each ramp and off the foreshore, far enough out to float at low water
moor = []
for c in chan:
    for _ in range(9):
        u, v = rnd.uniform(260, 520), rnd.uniform(-190, 190) ; v += 60 * (1 if v > 0 else -1); x, z = c[0] + c[2] * u - c[3] * v, c[1] + c[3] * u + c[2] * v
        if deep(x, z) > 180 and all(math.hypot(x - q[0], z - q[1]) > 32 for q in taken): moor.append([round(x, 1), round(z, 1), round(rnd.uniform(0, 6.28), 2), rnd.choice(['tinny', 'tinny', 'fish', 'canopy', 'yacht', 'fish'])]); taken.append((x, z))
for _ in range(1500):      # the yachts in Pumicestone Passage, off Bongaree
    if sum(1 for m in moor if m[0] > 11400 and m[1] < -39800) >= 46: break
    x, z = rnd.gauss(12500, 420), rnd.gauss(-41200, 850)
    if 70 < deep(x, z) and all(math.hypot(x - q[0], z - q[1]) > 48 for q in taken): moor.append([round(x, 1), round(z, 1), round(rnd.uniform(0, 6.28), 2), rnd.choice(['yacht', 'yacht', 'yacht', 'fish', 'canopy', 'catamaran', 'houseboat', 'motor_yacht'])]); taken.append((x, z))
for _ in range(22):
    q = spot(230, 480, clear=taken, gap=45)
    if q: moor.append([round(q[0], 1), round(q[1], 1), round(rnd.uniform(0, 6.28), 2), rnd.choice(['tinny', 'fish', 'canopy', 'yacht'])]); taken.append(q)
# boats under way in Pumicestone Passage: up and down the deepest line between Sandstone Point and Bribie Island. Each route is a row of points; the boats go along it and come back on the other side
import heapq
def way(a, b, step=50):
    G = lambda p: (round(p[0] / step), round(p[1] / step)); a, b = G(a), G(b); Q = [(0, a)]; D_ = {a: 0}; F_ = {}
    while Q:
        d, c = heapq.heappop(Q)
        if c == b: break
        if d > D_[c]: continue
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                e = (c[0] + i, c[1] + j); k = deep(e[0] * step, e[1] * step)
                if (i or j) and k > 45 and d + math.hypot(i, j) * (1 + (160 / min(k, 400)) ** 2) < D_.get(e, 1e9): D_[e] = d + math.hypot(i, j) * (1 + (160 / min(k, 400)) ** 2); F_[e] = c; heapq.heappush(Q, (D_[e], e))
    if b not in F_: return None
    L = [b]
    while L[-1] != a: L.append(F_[L[-1]])
    return [[round(x, 1), round(z, 1)] for x, z in LineString([(x * step, z * step) for x, z in L[::-1]]).simplify(12).coords]
run = []
wetp = [(x, z, deep(x, z)) for x in range(11000, 15300, 100) for z in range(-42500, -39000, 100)]; north = max((q for q in wetp if q[1] < -42200), key=lambda q: q[2]); south = max((q for q in wetp if -39400 < q[1] < -39100 and q[0] < 13800), key=lambda q: q[2]); print('passage from', south, 'to', north)
W_ = way(south[:2], north[:2]); print('passage route', W_ and len(W_))
if W_:
    for k, (id_, v) in enumerate([('sport', 8), ('tinny', 5.5), ('motor_yacht', 4.2), ('fish', 6), ('catamaran', 2.6), ('canopy', 5), ('sports_cruiser', 5.5), ('sailing', 2.2), ('houseboat', 2), ('sport', 7)]): run.append([id_, v, round(k / 10, 2), W_])
for id_, v in (('fish', 6), ('tinny', 5), ('motor_yacht', 4.5), ('sport', 8), ('canopy', 5), ('sports_cruiser', 6)):      # and from place to place over the bays
    for _ in range(60):
        a_, b_ = spot(250, 2500), spot(250, 2500)
        if math.hypot(a_[0] - b_[0], a_[1] - b_[1]) < 2200: continue
        w_ = way(a_, b_, 80)
        if w_: run.append([id_, v, round(rnd.random(), 2), w_]); break
print('routes', len(run))
# yachts with their sails up, each on a wide round: in Deception Bay, and (from the height survey, which knows the open water) in Bramble Bay and off Redcliffe
import numpy as np
from scipy.ndimage import distance_transform_edt, label as lab_
A_ = np.load(os.path.join(H, '..', 'data', 'redcliffe', 'lidar_all.npy'), mmap_mode='r')[::8, ::8]; s_ = A_ < 0; lb_, n_ = lab_(s_); s_ = lb_ == np.argmax(np.bincount(lb_.ravel())[1:]) + 1; far_ = distance_transform_edt(np.pad(s_, 1, constant_values=1))[1:-1, 1:-1] * 10
open_ = lambda x, z: far_[int((z + 31404.25) / 10), int((x + 5196.87) / 10)] if -31300 < z < -14500 and -5100 < x < 10600 else -1
sail = []
for far__, n, xs, zs in ((deep, 9, (2500, 13000), (-40500, -29500)), (open_, 16, (3800, 10200), (-28500, -15500))):
    k = 0
    for _ in range(6000):
        if k >= n: break
        x, z, r = rnd.uniform(*xs), rnd.uniform(*zs), rnd.uniform(150, 330)
        if far__(x, z) > r + 130 and all(math.hypot(x - q[0], z - q[1]) > r + q[2] + 40 for q in sail): sail.append([round(x, 1), round(z, 1), round(r)]); k += 1
    print('sailing', k)
more = []      # boats at anchor or fishing in Bramble Bay
for _ in range(9000):
    if len(more) >= 34: break
    x, z = rnd.uniform(3600, 9400), rnd.uniform(-23000, -14800); d = open_(x, z)
    if 160 < d < 1500 and all(math.hypot(x - q[0], z - q[1]) > 90 for q in more): more.append([round(x, 1), round(z, 1), round(rnd.uniform(0, 6.28), 2), rnd.choice(['fish', 'tinny', 'fish', 'canopy', 'yacht', 'motor_yacht'])])
print('bramble bay at anchor', len(more))
# boats fishing at anchor, boats trolling slowly, and one prawn trawler working further out
fish = []
for _ in range(26):
    q = spot(160, 1500, clear=taken, gap=140)
    if q: fish.append([round(q[0], 1), round(q[1], 1), round(rnd.uniform(0, 6.28), 2), rnd.choice([1, 2, 2])]); taken.append(q)
troll = []
for _ in range(140):
    if len(troll) >= 7: break
    q = spot(450, 1600, clear=taken, gap=400)
    r = round(rnd.uniform(110, 170))
    if q and all(deep(q[0] + math.cos(a / 4) * r, q[1] + math.sin(a / 4) * r) > 150 for a in range(26)): troll.append([round(q[0], 1), round(q[1], 1), r]); taken.append(q)
trawl = None
for _ in range(400):      # the trawler's whole round must lie in the built water
    tq = spot(900, 2600, clear=taken, gap=300)
    if tq and all(deep(tq[0] + math.cos(a / 4) * 330, tq[1] + math.sin(a / 4) * 330) > 300 for a in range(26)): trawl = [round(tq[0], 1), round(tq[1], 1), 330]; break
# crab pot floats, in loose strings
pots = []
for _ in range(38):
    q = spot(120, 1300, clear=taken, gap=70)
    if not q: continue
    a = rnd.uniform(0, 6.28)
    for k in range(rnd.choice([2, 3, 3, 4])):
        x, z = q[0] + math.cos(a) * 26 * k + rnd.uniform(-4, 4), q[1] + math.sin(a) * 26 * k + rnd.uniform(-4, 4)
        if deep(x, z) > 80: pots.append([round(x, 1), round(z, 1), rnd.choice([0, 0, 1, 2])])
# the distance to the shore on a 50 m grid (on land: minus the distance), so that the game need not work it out
import base64, numpy as np, shapely
C = 50; x0, z0, x1, z1 = BOX.bounds; nx, nz = round((x1 - x0) / C), round((z1 - z0) / C); gx, gz = np.meshgrid(x0 + np.arange(nx + 1) * C, z0 + np.arange(nz + 1) * C); P = shapely.points(gx.ravel(), gz.ravel()); dd = shapely.distance(P, shore); shapely.prepare(bay); dd = np.where(shapely.contains(bay, P), dd, -dd)
out = {'line': LINE, 'grid': [C, nx, nz, base64.b64encode(np.clip(np.round(dd), -32000, 32000).astype('<i2').tobytes()).decode()], 'box': list(BOX.bounds), 'bay': [r1(p) for p in bay.simplify(4).exterior.coords], 'shore': [[r1(p) for p in LineString(l).simplify(3).coords] for l in shore_l], 'creeks': creeks, 'ramps': chan, 'beacons': beacons, 'moor': moor, 'fish': fish, 'troll': troll, 'run': run, 'sail': sail, 'bramble': more, 'trawl': trawl, 'pots': pots}
p = os.path.join(H, '..', 'data', 'decbay.json'); json.dump(out, open(p, 'w', encoding='utf8'), separators=(',', ':'))
print('ramps', len(chan), 'beacons', len(beacons), 'moorings', len(moor), 'fishing', len(fish), 'trolling', len(troll), 'trawler', trawl, 'floats', len(pots), 'shore points', sum(len(l) for l in out['shore']), 'bay points', len(out['bay']), os.path.getsize(p) // 1024, 'KB')
