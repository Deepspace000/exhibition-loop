"""Runways, taxiways, aprons, stands, lights and jet bridges of Brisbane Airport from OpenStreetMap: python tools/make_airfield.py   writes data/airfield.json (after tools/make_line.py airport)
The paved ground is cut into the same 10 m squares as the ground of the airport section, so it lies on it exactly. Run inside tools/make_line.py through HEIGHT it also levels the ground under the paving."""
import json, math, os, sys, base64, collections, numpy as np
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union, polygonize, linemerge
from shapely.prepared import prep
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..', 'data')
X = lambda c: ((c['lon'] - 153.027) * 98782.386, -(c['lat'] + 27.455) * 110750.0); r1 = lambda v: round(float(v), 1); r2 = lambda v: round(float(v), 2)
L = json.load(open(os.path.join(D, 'linesrc', 'airport.json'), encoding='utf8')); M = L['meta']; PG = Polygon(M['poly']); pn = prep(PG); C = M['cell']
A = json.load(open(os.path.join(D, 'air', 'aero.json'), encoding='utf8')); A = A['elements'] if isinstance(A, dict) else A
G = collections.defaultdict(list)
for e in A: G[e.get('tags', {}).get('aeroway')].append(e)
geoms = lambda g: [q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'Polygon' and q.area > .5]
way = lambda e: [X(q) for q in e['geometry']]
def poly(e):
    if e['type'] == 'way': return Polygon(way(e)).buffer(0)
    ls = {r: [LineString([X(q) for q in m['geometry']]) for m in e['members'] if m.get('geometry') and (m.get('role') or 'outer') == r] for r in ('outer', 'inner')}
    f = lambda q: unary_union(list(polygonize(unary_union(q)))) if q else Polygon()
    return f(ls['outer']).difference(f(ls['inner']))
# ---- paving: 0 shoulder, 1 taxiway, 2 apron, 3 runway
RW = []
for a, b, w, names in (((8984, -5727), (10600, -8896), 45, ('01R', '19L')), ((7883, -7966), (9381, -10901), 60, ('01L', '19R'))):
    pts = [q for e in G['runway'] for q in way(e) if LineString([a, b]).distance(Point(q)) < 12]; u = np.array([b[0] - a[0], b[1] - a[1]]) / math.dist(a, b); P = np.array(pts); s = (P - a) @ u; lo, hi = P[s.argmin()], P[s.argmax()]
    ends = [hi, lo] if names[0][:2] == '01' and hi[1] > lo[1] else [lo, hi]; RW.append(dict(a=[r2(v) for v in ends[0]], b=[r2(v) for v in ends[1]], w=w, n=list(names))); print('runway', names, 'length', round(math.dist(lo, hi)), RW[-1]['a'], RW[-1]['b'])
run = unary_union([LineString([r['a'], r['b']]).buffer(r['w'] / 2, cap_style=2) for r in RW]); runsh = unary_union([LineString([r['a'], r['b']]).buffer(r['w'] / 2 + 7.5, cap_style=3) for r in RW])
stop = unary_union([LineString(way(e)).buffer(24, cap_style=2) for e in G['stopway']])
tw = unary_union([LineString(way(e)).buffer(11.5) for e in G['taxiway']]); sh = unary_union([LineString(way(e)).buffer(19) for e in G['taxiway']]); ap = unary_union([poly(e) for e in G['apron']]); ln = unary_union([LineString(way(e)).buffer(9) for e in G['parking_position'] if e['type'] == 'way'])
build = unary_union([Polygon(b['p']).buffer(0) for b in L['buildings']]); apron = ap.union(ln).buffer(4).buffer(-4).difference(build)
lay = [unary_union([sh, runsh, stop]).difference(unary_union([tw, apron, run])), tw.difference(unary_union([apron, run])), apron.difference(run), run]; lay = [q.intersection(PG) for q in lay]; print('paving, hectares', [round(q.area / 1e4, 1) for q in lay])
H = np.frombuffer(base64.b64decode(L['height']), '<i2').astype(float).reshape(M['nz'], M['nx']) / 10
full, vert, kind = [[] for _ in lay], [], []
import shapely
for k, q in enumerate(lay):
    pq = prep(q); x0, z0, x1, z1 = q.bounds; i0, i1, j0, j1 = int((x0 - M['xmin']) // C), int((x1 - M['xmin']) // C) + 1, int((z0 - M['zmin']) // C), int((z1 - M['zmin']) // C) + 1
    for j in range(j0, j1 + 1):
        row = q.intersection(box(x0 - 1, M['zmin'] + j * C, x1 + 1, M['zmin'] + (j + 1) * C))
        if row.is_empty: continue
        pr = prep(row)
        for i in range(i0, i1 + 1):
            b = box(M['xmin'] + i * C, M['zmin'] + j * C, M['xmin'] + (i + 1) * C, M['zmin'] + (j + 1) * C)
            if pr.contains(b) or pq.contains(b): full[k].append(j * M['nx'] + i); continue
            if not pr.intersects(b): continue
            for g in geoms(row.intersection(b)):
                for t in geoms(shapely.constrained_delaunay_triangles(g)):
                    c = list(t.exterior.coords)[:3]
                    if t.exterior.is_ccw: c = c[::-1]
                    vert += [(v - o) * 10 for q_ in c for v, o in ((q_[0], M['xmin']), (q_[1], M['zmin']))]; kind.append(k)
print('whole squares', [len(q) for q in full], 'edge triangles', len(kind))
# ---- the network the planes taxi on
pt, ix, ed = [], {}, []
def node(n, q):
    if n not in ix: ix[n] = len(pt); pt.append([r1(q[0]), r1(q[1])])
    return ix[n]
for k, e in [('t', e) for e in G['taxiway']] + [('p', e) for e in G['parking_position'] if e['type'] == 'way'] + [('r', e) for e in G['runway']]:
    ids = [node(n, q) for n, q in zip(e['nodes'], way(e))]; ed.append([k, e['tags'].get('ref', ''), ids])
deg = collections.Counter(n for e in ed for n in e[2])
jb = [way(e) for e in G['jet_bridge']]; ST = []; miss = 0
ends = collections.defaultdict(list)
for k, _, ids in ed:
    if k == 'p':
        for m, n in ((ids[1], ids[0]), (ids[-2], ids[-1])): ends[n].append(m)
for e in G['parking_position']:
    if e['type'] != 'node': continue
    n = ix.get(e['id'])
    if n is None or not pn.contains(Point(X(e))): miss += 1; continue
    nb = [q for k, _, ids in ed for a, b in zip(ids, ids[1:]) for q in ((b,) if a == n else (a,) if b == n else ())]
    if not nb: miss += 1; continue
    # the way in is the side that leads on to the taxiways; the nose points away from it
    m = max(nb, key=lambda q: build.distance(Point(pt[q]))); h = [pt[n][0] - pt[m][0], pt[n][1] - pt[m][1]]; l = math.hypot(*h) or 1; t = e['tags']; f = lambda k_: float(t[k_]) if str(t.get(k_, '')).replace('.', '').isdigit() else 0
    br = min([min(LineString(b).distance(Point(pt[n])), 99) for b in jb] + [99]); ST.append([t.get('ref', ''), n, round(h[0] / l, 3), round(h[1] / l, 3), f('maxlength') or f('maxlen'), f('clearance') or f('width') or f('wingspan'), r1(br)])
print('stands', len(ST), 'not on the network', miss, 'with a jet bridge', sum(s[6] < 25 for s in ST), 'tags', collections.Counter(k for e in G['parking_position'] if e['type'] == 'node' for k in e['tags']).most_common(9))
LI = collections.defaultdict(list)
for e in G['navigationaid']:
    x, z = X(e)
    if pn.contains(Point(x, z)): LI[e['tags'].get('navigationaid')].append([r1(x), r1(z)])
BR = []; used = set()
for w in jb:      # from the terminal to the plane, with the stand it serves
    if build.distance(Point(w[0])) > build.distance(Point(w[-1])): w = w[::-1]
    d = sorted((math.dist(w[-1], (pt[s[1]][0] + 2 * s[3], pt[s[1]][1] - 2 * s[2])), i) for i, s in enumerate(ST)); q = next((i for e, i in d if e < 24 and i not in used), -1); used.add(q); BR.append([[[r1(a), r1(b)] for a, b in w], q])
print('bridges with a stand', sum(b[1] >= 0 for b in BR), 'of', len(BR), 'longest', round(max(LineString(w).length for w in jb)))
out = dict(runways=RW, full=full, tri=base64.b64encode(np.round(np.clip(vert, 0, 65535)).astype('<u2').tobytes()).decode(), kind=base64.b64encode(np.array(kind, 'u1').tobytes()).decode(), pt=pt, ed=ed, stands=ST, bridges=BR, lights=LI,
           hold=[[r1(v) for v in X(e)] + [e['tags'].get('holding_position:type', ''), ix.get(e['id'], -1)] for e in G['holding_position']], gates=[[r1(v) for v in X(e)] + [e['tags'].get('ref', '')] for e in G['gate'] if e['type'] == 'node'],
           socks=[[r1(v) for v in X(e)] for e in G['windsock']], tower=[[r1(a), r1(b)] for a, b in way(G['tower'][0])])
# the open airfield: no trees grow here
bare = unary_union([unary_union(lay).buffer(120).buffer(-30), LineString([RW[0]['a'], RW[0]['b']]).buffer(230), LineString([RW[1]['a'], RW[1]['b']]).buffer(200)]).intersection(PG).simplify(3); out['bare'] = [[[r1(a), r1(b)] for a, b in q.exterior.coords[:-1]] for q in geoms(bare)]
F = os.path.join(D, 'airfield.json'); json.dump(out, open(F, 'w'), separators=(',', ':')); print(os.path.getsize(F) // 1024, 'KB', {k: len(v) for k, v in LI.items()}, 'nodes', len(pt), 'ways', len(ed))
