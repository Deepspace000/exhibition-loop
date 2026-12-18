# Every street, road and highway of the region outside the built suburbs -> data/regionroads.bin (read by src/regionroads.js).
# Run after tools/fetch_region_roads.py:  python tools/make_region_roads.py
# North of Caboolture up to Gympie (after tools/fetch_region_north.py):    python tools/make_region_roads.py north  -> data/regionroadsnorth.bin, a little coarser and without service lanes
import json, glob, math, struct, re, sys, collections, numpy as np
from shapely.geometry import LineString, box
X = lambda lon: (lon - 153.027) * 98782.386; Z = lambda lat: -(lat + 27.455) * 110750; NORTH = sys.argv[1:] == ['north']; BOX = box(-57000, -152250, 52500, -54750) if NORTH else box(-57000, -54750, 52500, 80250)
CLS = ['service', 'living_street', 'residential', 'unclassified', 'road', 'busway', 'tertiary_link', 'tertiary', 'secondary_link', 'secondary', 'primary_link', 'primary', 'trunk_link', 'trunk', 'motorway_link', 'motorway']
W = {}
for f in sorted(glob.glob('data/region/north/roads/*.json' if NORTH else 'data/region/roads/*.json')):
    for e in json.load(open(f, encoding='utf8'))['elements']:
        if len(e.get('geometry') or []) > 1: W[e['id']] = e
if NORTH:      # a way that the older download already has is in regionroads.bin
    have = {e['id'] for f in glob.glob('data/region/roads/*.json') for e in json.load(open(f, encoding='utf8'))['elements']}; W = {k: e for k, e in W.items() if k not in have and e['tags']['highway'] != 'service'}
def num(s, d):
    m = re.match(r'[\d.]+', s or ''); return float(m[0]) if m else d
def info(t):
    h = t['highway']; one = t.get('oneway') in ('yes', '-1', '1') or t.get('junction') in ('roundabout', 'circular') or h in ('motorway', 'motorway_link') and t.get('oneway') != 'no'; big = h in ('motorway', 'trunk', 'primary', 'secondary')
    ln = int(num(t.get('lanes'), 0)) or (2 if not one else 3 if h == 'motorway' else 2 if big else 1); ln = max(1, min(8, ln)); w = num(t.get('width'), 0)
    if not 2.5 <= w <= 40: w = {'service': 5, 'living_street': 5.5, 'residential': 7.4, 'unclassified': 7.2, 'road': 6.5, 'busway': 7.4}.get(h) or (ln * 3.5 + (3.6 if h == 'motorway' else 2.4 if h in ('trunk',) or h.endswith('_link') else 1.6))
    if h in ('residential', 'unclassified') and one: w = min(w, 5.5)
    if t.get('surface') in ('unpaved', 'gravel', 'dirt', 'ground', 'earth', 'sand', 'fine_gravel', 'compacted'): d = 1; w = min(w, 6)
    else: d = 0
    br = t.get('bridge') not in (None, 'no'); return (CLS.index(h), round(w * 5), ln, (1 if one else 0) | (2 if br else 0) | (4 if d else 0) | (8 if t.get('junction') in ('roundabout', 'circular') else 0), (t.get('name') or t.get('ref') or '').strip(), int(num(t.get('layer'), 1)) if br else 0)
R = []; deg = collections.Counter(); tun = 0
for e in W.values():
    t = e['tags']
    if t.get('tunnel') not in (None, 'no') or t.get('area') == 'yes' or t['highway'] not in CLS: tun += 1; continue
    p = [(round(X(q['lon']), 2), round(Z(q['lat']), 2)) for q in e['geometry']]; p = [q for i, q in enumerate(p) if not i or q != p[i - 1]]
    if len(p) < 2: continue
    if t.get('oneway') == '-1': p.reverse()
    R.append([info(t), p])
    for i, q in enumerate(p): deg[q] += 1 if i in (0, len(p) - 1) else 2
print(len(W), 'ways,', tun, 'in tunnels or left out')
# a bridge over a road or a railway stands clear of it; the roads that lead to it climb up to it at 1 in 18
import heapq
from shapely import STRtree
RAIL = [LineString([(X(q['lon']), Z(q['lat'])) for q in e['geometry']]) for f_ in (('north/rail',) if NORTH else ('rail', 'rail_s')) for e in json.load(open(f'data/region/{f_}.json', encoding='utf8'))['elements'] if len(e.get('geometry') or []) > 1 and e['tags'].get('bridge') in (None, 'no') and e['tags'].get('tunnel') in (None, 'no')]
low = [LineString(p) for k, p in R if not k[3] & 2] + RAIL; T = STRtree(low); lift = {}; seg = collections.defaultdict(list); G = 1 / 18; nb = 0
for k, p in R:
    if not k[3] & 2:
        for a, b in zip(p, p[1:]): l = math.dist(a, b); seg[a].append((b, l)); seg[b].append((a, l))
        continue
    g = LineString(p); hit = [i for i in T.query(g, 'crosses')]; need = 5.6 + 5 * max(0, k[5] - 1) if hit else 0.8; nb += 1
    for q in (p[0], p[-1]): lift[q] = max(lift.get(q, 0), need)
for k, p in R:      # pieces of one bridge one after another keep the height of the highest
    if k[3] & 2: m = max(lift[p[0]], lift[p[-1]]); lift[p[0]] = lift[p[-1]] = m
heap = [(-v, q) for q, v in lift.items()]; heapq.heapify(heap); up = dict(lift)
while heap:
    v, q = heapq.heappop(heap); v = -v
    if v < up.get(q, 0) - 1e-6: continue
    for b, l in seg[q]:
        w = v - l * G
        if w > up.get(b, 0) + 0.05: up[b] = w; heapq.heappush(heap, (-w, b))
print(nb, 'bridges', len(up), 'raised points')
# join pieces of one street that meet end to end, with nothing else there
ends = collections.defaultdict(list)
for i, (k, p) in enumerate(R): ends[p[0]].append(i); ends[p[-1]].append(i)
used = [False] * len(R); out = []
def grow(k, p, at):
    while True:
        q = p[-1]; c = [i for i in ends[q] if not used[i] and R[i][0] == k]
        if deg[q] != 2 or not c or len(p) > 900 or not k[3] & 2 and LineString(p).length > 1800: return p
        i = c[0]; r = R[i][1]
        if r[0] == q: pass
        elif k[3] & 1: return p
        else: r = r[::-1]
        if r[0] != q: return p
        used[i] = True; p = p + r[1:]
for i, (k, p) in enumerate(R):
    if used[i]: continue
    used[i] = True; p = grow(k, p, 1)
    if not k[3] & 1 or k[3] & 2: p = grow(k, p[::-1], 0)[::-1] if not k[3] & 1 else p
    out.append([k, p])
names = {'': 0}; N = ['']; rec = bytearray(); pts = []; js = []; hs = []; n = 0; km = 0; kc = collections.Counter()
for k, p in sorted(out, key=lambda r: r[0][0]):
    j = [deg[q] > 2 or q == p[0] and deg[q] == 2 and i in (0, len(p) - 1) and False for i, q in enumerate(p)]; keep = [0]
    for a in [i for i in range(1, len(p)) if j[i] or i == len(p) - 1]:      # simplify from junction to junction
        s = keep[-1]
        if a - s > 1:
            c = list(LineString(p[s:a + 1]).simplify(2.5 if NORTH else 0.35).coords)[1:-1]; m = s
            for q in c:
                m = p.index(q, m + 1); keep.append(m)
        keep.append(a)
    q = [p[i] for i in keep]; jj = [j[i] for i in keep]
    if not LineString(q).intersects(BOX): continue
    # long straight pieces are cut so that each step fits
    P, Jn, U = [q[0]], [jj[0]], [up.get(q[0], 0)]
    for a, b, f in zip(q, q[1:], jj[1:]):
        l = math.dist(a, b); ua, ub = up.get(a, 0), up.get(b, 0); bd = k[3] & 2; m = max(math.ceil(l / 4000), 1 if bd or ua + ub == 0 else math.ceil(l / 25))
        for s in range(1, m): P.append((a[0] + (b[0] - a[0]) * s / m, a[1] + (b[1] - a[1]) * s / m)); Jn.append(False); d = l * s / m; U.append(ua + (ub - ua) * s / m if bd else max(ua - d * G, ub - (l - d) * G, 0))
        P.append(b); Jn.append(f); U.append(ub)
    nm = k[4]
    if nm not in names: names[nm] = len(N); N.append(nm)
    u = [(round(x * 4), round(z * 4)) for x, z in P]; fl = k[3] | (16 if deg[p[0]] == 1 else 0) | (32 if deg[p[-1]] == 1 else 0)
    rec += struct.pack('<BBBBHHii', k[0], k[1], k[2] | (max(0, min(7, k[5])) << 4), fl, names[nm], len(u), *u[0]); pts.append([(b[0] - a[0], b[1] - a[1]) for a, b in zip([u[0]] + u, u)]); js += Jn; hs += [min(255, round(v * 8)) for v in U]; n += 1; l = LineString(P).length / 1000; km += l; kc[CLS[k[0]]] += l
A = np.array([c for r in pts for c in r], '<i2'); nb = '\n'.join(N).encode()
open('data/regionroadsnorth.bin' if NORTH else 'data/regionroads.bin', 'wb').write(struct.pack('<4i', n, len(A), len(nb), 0) + bytes(rec) + A.tobytes() + np.array(js, 'u1').tobytes() + np.array(hs, 'u1').tobytes() + nb)
print(n, 'roads', len(A), 'points', len(N), 'names', round(km), 'km', {k: round(v) for k, v in kc.items()})
