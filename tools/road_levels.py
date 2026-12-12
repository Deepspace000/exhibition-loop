"""Works out the height of every bridge, ramp, cutting and road tunnel so that they all join up, keep their headroom and have sensible slopes.
Run after build_scene.py and make_tip.py:  python tools/road_levels.py
Reads data/scene.base.json (made from scene.json the first time) and writes data/scene.json:
  road['vy']  height of each point of a road that does not follow the ground (bridges, ramps on walls, tunnels)
  road['tn']  1 for a road tunnel (added at the end of the list, so the numbers of the other roads stay the same)
  height      the ground, with cuttings and embankments for those roads"""
import json, math, os, base64, heapq, collections, shutil, sys
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix, csr_matrix
from scipy.sparse.linalg import spsolve
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); D = os.path.join(ROOT, 'data')
BASE = os.path.join(D, 'scene.base.json')
if not os.path.exists(BASE): shutil.copy(os.path.join(D, 'scene.json'), BASE)
S = json.load(open(BASE, encoding='utf-8')); M = S['meta']; NX, NZ, CELL = M['nx'], M['nz'], M['cell']
grid = lambda s: np.frombuffer(base64.b64decode(s), '<i2').astype(float).reshape(NZ, NX) / 10
H, H0 = grid(S['height']).copy(), grid(S['height0'])
def samp(G, x, z):
    fx = min(max((x - M['xmin']) / CELL, 0), NX - 1.001); fz = min(max((z - M['zmin']) / CELL, 0), NZ - 1.001); i, j = int(fx), int(fz); a, b = fx - i, fz - j
    return G[j, i] * (1 - a) * (1 - b) + G[j, i + 1] * a * (1 - b) + G[j + 1, i] * (1 - a) * b + G[j + 1, i + 1] * a * b
# ================================================================ the ground (laser survey) and the railway
from scipy.ndimage import distance_transform_edt, median_filter
LID = np.load(os.path.join(D, 'streets', 'lidar.npy')).astype(float); nan = np.isnan(LID); LID[nan] = -1.
c = np.zeros((NZ, NX)); cnt = np.zeros((NZ, NX)); pad = np.pad(LID, 2, mode='edge')
for a in range(-1, 2):
    for b in range(-1, 2): c += pad[2 + a:2 + a + LID.shape[0], 2 + b:2 + b + LID.shape[1]][::4, ::4]
G0 = c / 9; G0 = np.where(G0 < -1, -1, G0); OLD0, OLDH = H0, H; H0 = G0
def lid(x, z): i = min(max(int(round((x - M['xmin']) / 1.25)), 1), LID.shape[1] - 2); j = min(max(int(round((z - M['zmin']) / 1.25)), 1), LID.shape[0] - 2); return float(np.median(LID[j - 1:j + 2, i - 1:i + 2]))
RN = {}; RP = []; rkind = []; rlay = []; RE = collections.defaultdict(list); RW = []
for r in S['rails']:
    ids = []
    for nid, q in zip(r['n'], r['p']):
        if nid not in RN: RN[nid] = len(RP); RP.append(list(q)); rkind.append(set()); rlay.append(r['layer'])
        rkind[RN[nid]].add(r['kind']); ids.append(RN[nid])
        if r['kind'] == 'surface': rlay[RN[nid]] = r['layer']
    RW.append(ids)
    for a, b in zip(ids, ids[1:]): L = max(.5, math.hypot(RP[a][0] - RP[b][0], RP[a][2] - RP[b][2])); RE[a].append((b, L)); RE[b].append((a, L))
RP = np.array(RP, float); nr = len(RP); k0 = ['surface' if 'surface' in k else 'bridge' if 'bridge' in k else 'tunnel' for k in rkind]; gl = np.array([lid(q[0], q[2]) for q in RP]); old = RP[:, 1].copy()
edge_out = (RP[:, 0] < M['xmin']) | (RP[:, 0] > M['xmax']) | (RP[:, 2] < M['zmin']) | (RP[:, 2] > M['zmax'])
w_ = np.array([.25 if k == 'surface' else .0005 for k in k0]); t_ = np.where(np.array(k0) == 'surface', gl + .35, old); w_[edge_out] = 1e-4
ROOF = cKDTree(np.array([[a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] for r in S['roads'] if r.get('br') for a, b in zip(r['p'], r['p'][1:]) for f in np.linspace(0, 1, max(2, int(math.dist(a, b) / 3)))]))      # the survey shows the bridge, not the railway under it
und = np.array([k == 'surface' for k in k0]) & (ROOF.query(RP[:, [0, 2]])[0] < 16); low_ = np.array([LID[max(0, int(round((q[2] - M['zmin']) / 1.25)) - 6):int(round((q[2] - M['zmin']) / 1.25)) + 7, max(0, int(round((q[0] - M['xmin']) / 1.25)) - 6):int(round((q[0] - M['xmin']) / 1.25)) + 7] for q in RP], dtype=object); low_ = np.array([float(np.percentile(a, 8)) if a.size else g for a, g in zip(low_, gl)])
w_ = np.where(und & ~edge_out, .02, w_); t_ = np.where(und, np.minimum(low_ + .4, t_), t_)
tcov = np.full(nr, 1e9)      # how far into a tunnel
pq = [(0., i) for i in range(nr) if k0[i] != 'tunnel']
for _, i in pq: tcov[i] = 0
while pq:
    x, a = heapq.heappop(pq)
    if x > tcov[a]: continue
    for b, L in RE[a]:
        if x + L < tcov[b]: tcov[b] = x + L; heapq.heappush(pq, (x + L, b))
st_open = [(-75, 1180, 190), (685, 105, 130)]      # Central and Fortitude Valley lie in covered cuttings: the survey shows their roofs
ubr = np.where((np.array(k0) == 'tunnel') & (tcov > 25), gl - 7.2, 1e3)
for x, z, q in st_open: ubr = np.where(np.hypot(RP[:, 0] - x, RP[:, 2] - z) < q, 1e3, ubr)
for x, z, q, yy, lo, hi in [(-90, 1180, 135, 13.6, 17, 27), (690, 90, 120, 2.8, -2, 10)]:        # both stations lie level
    m = (np.hypot(RP[:, 0] - x, RP[:, 2] - z) < q) & (old > lo) & (old < hi) & (np.array(k0) == 'tunnel'); w_ = np.where(m, .6, w_); t_ = np.where(m, yy, t_); print('station', x, z, int(m.sum()), np.percentile(gl[m], [0, 10, 50]).round(1), np.percentile(old[m], [0, 50, 100]).round(1))
A0r = []; I, J, V = [], [], []
def term(ix, cf, w):
    for a, x in zip(ix, cf):
        for b, y in zip(ix, cf): I.append(a); J.append(b); V.append(w * x * y)
for ids in RW:
    for a, b, c_ in zip(ids, ids[1:], ids[2:]): u = max(3, math.hypot(*(RP[a] - RP[b])[[0, 2]])); v = max(3, math.hypot(*(RP[b] - RP[c_])[[0, 2]])); term([a, b, c_], [1 / u, -1 / u - 1 / v, 1 / v], 900)
for n in range(nr):
    for x in range(len(RE[n])):
        for y in range(x + 1, len(RE[n])):
            a, la = RE[n][x]; b, lb_ = RE[n][y]; u = (RP[a] - RP[n])[[0, 2]] / la; v = (RP[b] - RP[n])[[0, 2]] / lb_
            if u @ v < -.9: term([a, n, b], [1 / max(3, la), -1 / max(3, la) - 1 / max(3, lb_), 1 / max(3, lb_)], 500)
rtree = cKDTree(RP[:, [0, 2]])
for a, b in rtree.query_pairs(9): 
    if k0[a] == k0[b] and rlay[a] == rlay[b] and abs(old[a] - old[b]) < 6.5: term([a, b], [1, -1], .5 if k0[a] == 'tunnel' else .03)
def cross(a, b, c, d):
    r, s, q = b - a, d - c, c - a; x = r[0] * s[1] - r[1] * s[0]
    if abs(x) < 1e-6: return None
    t = (q[0] * s[1] - q[1] * s[0]) / x; u = (q[0] * r[1] - q[1] * r[0]) / x
    return (t, u, abs(x) / (math.hypot(*r) * math.hypot(*s) + 1e-9)) if -.02 <= t <= 1.02 and -.02 <= u <= 1.02 else None
rs = [(a, b, i) for i, ids in enumerate(RW) for a, b in zip(ids, ids[1:])]; rm = np.array([(RP[a] + RP[b])[[0, 2]] / 2 for a, b, _ in rs]); rl = np.array([math.hypot(*(RP[a] - RP[b])[[0, 2]]) for a, b, _ in rs]); rc = []
RK = {'tunnel': -1, 'surface': 0, 'bridge': 1}
for x, y in cKDTree(rm).query_pairs(60):
    a, b, i = rs[x]; c_, d, j = rs[y]
    if {a, b} & {c_, d} or np.hypot(*(rm[x] - rm[y])) > (rl[x] + rl[y]) / 2: continue
    q = cross(RP[a][[0, 2]], RP[b][[0, 2]], RP[c_][[0, 2]], RP[d][[0, 2]])
    if not q or q[2] < .03: continue
    la, lb_ = (RK[S['rails'][i]['kind']], S['rails'][i]['layer']), (RK[S['rails'][j]['kind']], S['rails'][j]['layer'])
    if la == lb_: continue
    if la < lb_: a, b, c_, d = c_, d, a, b; q = (q[1], q[0])
    t, u = np.clip(q[:2], 0, 1); rc.append(([a, b, c_, d], [1 - t, t, -(1 - u), -u], 6.5))
Ar = coo_matrix((V, (I, J)), shape=(nr, nr)).tocsr(); y_ = old.copy()
for it in range(60):
    I, J, V = [], [], []; K = 4. * min(1, .2 + it / 12); hi = y_ > ubr; dia = w_ + 1e-7 + K * hi; rhs = w_ * t_ + K * np.where(hi, ubr, 0)
    for ix, cf, need in rc:
        if sum(q * y_[a] for a, q in zip(ix, cf)) < need + .05:
            term(ix, cf, K * 2)
            for a, q in zip(ix, cf): rhs[a] += K * 2 * q * (need + .1)
    for a in RE:
        for b, L in RE[a]:
            if y_[a] - y_[b] > .028 * L: term([a, b], [1, -1], K * 2); rhs[a] += K * 2 * .028 * L; rhs[b] -= K * 2 * .028 * L
    y_ = y_ + .8 * (spsolve((Ar + coo_matrix((V + list(dia), (I + list(range(nr)), J + list(range(nr)))), shape=(nr, nr))).tocsc(), rhs) - y_)
dr = y_ - old; sf = np.array([k == 'surface' for k in k0]) & ~edge_out; print('railway: crossings', len(rc), 'least room', [round(float(sum(q * y_[a] for a, q in zip(ix, cf))), 1) for ix, cf, _ in sorted(rc, key=lambda q: sum(c * y_[a] for a, c in zip(q[0], q[1])))[:6]], 'off the survey', np.percentile((y_ - t_)[sf], [1, 10, 50, 90, 99]).round(2), 'moved', np.percentile(dr, [0, 5, 50, 95, 100]).round(1))
print('steepest', sorted(((round(abs(y_[a] - y_[b]) / L * 100, 1), [round(v) for v in RP[a]], k0[a]) for a in RE for b, L in RE[a] if a < b and L > 8), reverse=True, key=lambda q: q[0])[:6])
for r, ids in zip(S['rails'], RW):
    for q, i in zip(r['p'], ids): q[1] = round(float(y_[i]), 2)
dl = []; dp = []       # how much the line moved, at close steps, so everything that stands beside it moves as well
for ids in RW:
    for a, b in zip(ids, ids[1:]):
        for k in range(max(1, int(math.hypot(*(RP[a] - RP[b])[[0, 2]]) / 3)) + 1): f = min(1, k * 3 / max(3, math.hypot(*(RP[a] - RP[b])[[0, 2]]))); dp.append([RP[a][0] + (RP[b][0] - RP[a][0]) * f, old[a] + (old[b] - old[a]) * f, RP[a][2] + (RP[b][2] - RP[a][2]) * f]); dl.append(dr[a] + (dr[b] - dr[a]) * f)
dp = np.array(dp); dl = np.array(dl); dt = cKDTree(dp * [1, 2, 1])
pt2 = cKDTree(dp[:, [0, 2]])
def shift(x, y, z): _, i = dt.query([x, y * 2, z]); return float(dl[i])
for r in S['routes']:
    P_ = np.array(r['pts'], float); _, i = dt.query(P_ * [1, 2, 1]); e = dl[i]; e = np.convolve(np.pad(e, 2, mode='edge'), np.ones(5) / 5, 'valid')
    for q, v in zip(r['pts'], e):       # the train path lies on the rails: nearest track in plan, at the old height
        near = [j for j in pt2.query_ball_point([q[0], q[2]], 2.2)]; y0 = q[1]
        if near: near = [j for j in near if abs(dp[j][1] - y0) < 2.5] or near
        if near: j = min(near, key=lambda j: math.hypot(dp[j][0] - q[0], dp[j][2] - q[2]) + .2 * abs(dp[j][1] - y0)); v = dp[j][1] + dl[j] - y0
        q[1] = round(y0 + float(v), 2)
for k in ('signals', 'boards', 'stopmarks', 'railnodes'):
    for q in S[k]:
        q['y'] = round(q['y'] + shift(q['x'], q['y'], q['z']), 2)
        if 'ay' in q: q['ay'] = round(q['ay'] + shift(q['ax'], q['ay'], q['az']), 2)
for q in S['platforms']:
    v = [shift(a, q['y'], b) for a, b in q['p']]; q['y'] = round(q['y'] + float(np.median(v)), 2)
H = H0.copy(); bd = np.full(H.shape, 1e9); tg = np.zeros(H.shape)
for r in S['rails']:
    if r['kind'] != 'surface': continue
    for a, b in zip(r['p'], r['p'][1:]):
        n = max(1, int(math.hypot(a[0] - b[0], a[2] - b[2]) / 2))
        for k in range(n + 1):
            x, yy, z = [a[c] + (b[c] - a[c]) * k / n for c in range(3)]; ci = int(round((x - M['xmin']) / CELL)); cj = int(round((z - M['zmin']) / CELL)); i0, i1, j0, j1 = max(0, ci - 3), min(NX, ci + 4), max(0, cj - 3), min(NZ, cj + 4)
            if i0 >= i1 or j0 >= j1: continue
            dd = np.hypot((M['xmin'] + np.arange(i0, i1) * CELL)[None, :] - x, (M['zmin'] + np.arange(j0, j1) * CELL)[:, None] - z); sb = bd[j0:j1, i0:i1]; ms = dd < sb; sb[ms] = dd[ms]; tg[j0:j1, i0:i1][ms] = yy
f = np.clip((10 - bd) / 5, 0, 1); f = f * f * (3 - 2 * f); H = H * (1 - f) + (tg - .55) * f
cq = []       # the two covered stations: enough ground above the hall (the survey is patchy under the buildings there)
for a, b in {(a, b) for a in RE for b, _ in RE[a] if a < b and k0[a] == k0[b] == 'tunnel' and tcov[a] > 25 and tcov[b] > 25}:
    if any(math.hypot(RP[a][0] - x, RP[a][2] - z) < q + 20 for x, z, q in [(-90, 1180, 190), (690, 90, 150)]): cq += [(RP[a][0] + (RP[b][0] - RP[a][0]) * f, RP[a][2] + (RP[b][2] - RP[a][2]) * f, y_[a] + (y_[b] - y_[a]) * f + 7.5) for f in np.linspace(0, 1, 8)]
cq = np.array(cq); cx, cz = np.meshgrid(M['xmin'] + np.arange(NX) * CELL, M['zmin'] + np.arange(NZ) * CELL); cd, ci = cKDTree(cq[:, :2]).query(np.stack([cx, cz], -1).reshape(-1, 2), distance_upper_bound=22); ok = np.isfinite(cd); up_ = np.full(cd.shape, -99.); up_[ok] = cq[ci[ok], 2] - np.clip(cd[ok] - 11, 0, 99) * .7; up_ = up_.reshape(H.shape)
print('ground raised over the stations', int((up_ > H0).sum()), 'cells, most', round(float((up_ - H0).max()), 1)); H = np.maximum(H, up_); H0 = np.maximum(H0, up_)
for q, (a, b) in {4585: (29., 29.), 4141: (29., 29.), 3955: (None, 29.), 3957: (29., None)}.items():       # Story Bridge, as levelStory in src/world.js
    p = S['roads'][q]['p']; S['roads'][q]['ye'] = [samp(H0, *p[0]) if a is None else a, samp(H0, *p[-1]) if b is None else b]

FOOT = {'footway', 'cycleway', 'path', 'steps', 'pedestrian'}
BIG = {'motorway': .3, 'motorway_link': .3, 'trunk': .4, 'trunk_link': .4, 'busway': .3, 'primary': .5, 'primary_link': .4}
GMAX = {'motorway': .055, 'motorway_link': .08, 'trunk': .07, 'trunk_link': .08, 'busway': .07, 'primary': .08, 'primary_link': .09, 'secondary': .09, 'tertiary': .11, 'cycleway': .09, 'footway': .12, 'path': .14, 'pedestrian': .08, 'steps': .55, 'service': .14}
OWN = {4585, 4141, 3955, 3957}      # the Story Bridge keeps its height
WETLB = {811: 13.5, 1176: 13.5, 1178: 13.5, 602: 12., 485: 12., 595: 12., 689: 12.}
R = S['roads']; BASEN = len(R)

# ---- road tunnels from the map
WID = dict(motorway=11, motorway_link=6, trunk=11, primary=10, secondary=9, tertiary=8, residential=6.5, unclassified=6.5, service=4, busway=7.5, cycleway=3.2)
xz = lambda la, lo: (round((lo - 153.027) * 98782.386, 1), round(-(la + 27.455) * 110750, 1))
have = collections.Counter(tuple(q) for r in R for q in r['p']); added = []
for e in json.load(open(os.path.join(D, 'streets', 'osm_streets.json'), encoding='utf-8'))['elements']:
    t = e.get('tags', {}); k = t.get('highway')
    if e['type'] != 'way' or t.get('tunnel') != 'yes' or k not in WID or t.get('indoor') == 'yes' or 'geometry' not in e: continue
    p = [list(xz(g['lat'], g['lon'])) for g in e['geometry']]
    p = [q for q in p if M['xmin'] + 6 < q[0] < M['xmax'] - 6 and M['zmin'] + 6 < q[1] < M['edge'] + 900]
    if len(p) < 2: continue
    w = WID[k]
    if t.get('lanes', '').isdigit() and k not in FOOT: w = max(w, int(t['lanes']) * 3.3 + 1)
    r = dict(k=k, w=w, p=p, tn=1, layer=int(t['layer']) if t.get('layer', '').lstrip('-').isdigit() else -1)
    if t.get('name'): r['n'] = t['name']
    if t.get('oneway') == 'yes': r['ow'] = 1
    added.append(r)
# keep only tunnels that reach the surface somewhere (through other tunnels if need be); walking tunnels must do so directly
reach = {i for i, r in enumerate(added) if any(have[tuple(q)] for q in (r['p'][0], r['p'][-1]))}
while True:
    pts = {tuple(q) for i in reach for q in (added[i]['p'][0], added[i]['p'][-1])}
    more = {i for i, r in enumerate(added) if i not in reach and r['k'] not in FOOT and (tuple(r['p'][0]) in pts or tuple(r['p'][-1]) in pts)}
    if not more: break
    reach |= more
R += [r for i, r in enumerate(added) if i in reach]
print('tunnels', len(R) - BASEN, 'of', len(added))

# ---- more points on the roads near bridges and tunnels
special = lambda i: bool(R[i].get('br') or R[i].get('tn')) and i not in OWN
src = [q for i in range(len(R)) if special(i) for q in R[i]['p']]; st = cKDTree(np.array(src))
def dense(p, step=10):
    o = [p[0]]
    for a, b in zip(p, p[1:]):
        L = math.dist(a, b); c = max(1, math.ceil(L / step - .2)); o += [[round(a[0] + (b[0] - a[0]) * k / c, 1), round(a[1] + (b[1] - a[1]) * k / c, 1)] for k in range(1, c)] + [b]
    return o
use = []
for i, r in enumerate(R):
    if (r.get('layer') or 0) < 0 and not r.get('tn') and not r.get('br'): continue
    fixedway = i in OWN or bool(r.get('hy'))
    if special(i) or st.query(np.array(r['p']))[0].min() < 130:
        if not fixedway: r['_p'] = dense(r['p'])
        use.append(i)
def K_(i, q):       # a point inside a tunnel is never the same point as one on the street above it
    c = (round(q[0], 1), round(q[1], 1)); r = R[i]
    return ('t',) + c if r.get('tn') and c not in ((round(r['p'][0][0], 1), round(r['p'][0][1], 1)), (round(r['p'][-1][0], 1), round(r['p'][-1][1], 1))) else c
ND, P, own = {}, [], []; way = {}; ends = collections.Counter()
for i in use:
    q = R[i].get('_p') or R[i]['p']; ids = []
    for c in q:
        k = K_(i, c)
        if k not in ND: ND[k] = len(P); P.append(c); own.append([])
        if not ids or ids[-1] != ND[k]: ids.append(ND[k]); own[ND[k]].append(i)
    way[i] = ids
N = len(P); P = np.array(P, float); g0 = np.array([samp(H0, *q) for q in P]); g1 = np.array([samp(H, *q) for q in P])
print('roads', len(use), 'points', N)

# ---- what each point must do
hard = {}; ww = np.zeros(N); tgt = g1.copy(); lb = np.full(N, -99.); ub = np.full(N, 999.)
def line0(r):       # height of a bridge that keeps the straight line between its ends (as deckLine does)
    if r.get('hy'): return r['hy']
    p = r['p']; L = [0]
    for a, b in zip(p, p[1:]): L.append(L[-1] + math.dist(a, b))
    y0, y1 = (r['ye'] if r.get('ye') else (samp(H0, *p[0]), samp(H0, *p[-1]))); return [max(y0 + (y1 - y0) * d / (L[-1] or 1), samp(H, *q)) for d, q in zip(L, p)]
for i in use:
    if i in OWN:
        Y = line0(R[i])
        for q, y in zip(R[i]['p'], Y): hard[ND[K_(i, q)]] = y + .3
for q in (4311,):
    for c in R[q]['p']: hard[ND[(round(c[0], 1), round(c[1], 1))]] = 29.1
rail = [(q[0], q[1], q[2], r['kind'], r['layer']) for r in S['rails'] for q in (lambda p: [[a[k] + (b[k] - a[k]) * f / m for k in range(3)] for a, b in zip(p, p[1:]) for m in [max(4, math.ceil(math.hypot(a[0] - b[0], a[2] - b[2]) / 1.5))] for f in range(m)])(r['p'])]
RA = np.array([q[:3] for q in rail]); rk = [q[3] for q in rail]; rt = cKDTree(RA[:, [0, 2]]); rly = [q[4] for q in rail]; openr = np.array([k != 'tunnel' for k in rk])
# distance along the road from the nearest point on the ground, for bridges and tunnels
adj = collections.defaultdict(list)
for i in use:
    for a, b in zip(way[i], way[i][1:]): L = max(.5, math.dist(P[a], P[b])); adj[a].append((b, L, i)); adj[b].append((a, L, i))
up = np.array([all(R[i].get('br') for i in own[n]) for n in range(N)]); dn = np.array([all(R[i].get('tn') for i in own[n]) for n in range(N)])
def away(mask):
    d = np.where(mask, 1e9, 0.); pq = [(0., int(n)) for n in np.flatnonzero(~mask)]; heapq.heapify(pq)
    while pq:
        x, a = heapq.heappop(pq)
        if x > d[a]: continue
        for b, L, _ in adj[a]:
            if x + L < d[b]: d[b] = x + L; heapq.heappush(pq, (x + L, b))
    return d
du, dd = away(up), away(dn); COVER = 7.0
for n in range(N):
    if n in hard: continue
    ks = [R[i]['k'] for i in own[n]]; foot = all(k in FOOT for k in ks)
    if up[n]: ww[n] = .0004; lb[n] = g1[n] + (.2 if du[n] < 12 else .9)
    elif dn[n]: ww[n] = .0004; ub[n] = g0[n] - (3.6 if foot else COVER) * min(1, dd[n] / 4) - (min(24, max(0, dd[n] - 70) * .05) if all(k.startswith('motorway') for k in ks) else 0); lb[n] = g0[n] - 60
    else:
        ww[n] = max(BIG.get(k, 1.) for k in ks)
        if any(R[i].get('br') or R[i].get('tn') for i in own[n]): ww[n] = min(ww[n], .02 if foot else .3)       # a join
        d, j = rt.query(P[n])
        if d < 7 and openr[j] and not foot and not any(R[i].get('br') for i in own[n]) and rk[j] == 'surface' and abs(RA[j, 1] - g1[n]) < 1.2: ww[n] = 60; tgt[n] = g1[n]       # level crossing
        if g1[n] < .4: lb[n] = .9
for i in use:       # the expressway and the big river bridges stay close to their worked-out height
    if R[i].get('hy'):
        for q, y in zip(R[i]['p'], R[i]['hy']):
            n = ND[K_(i, q)]
            if up[n] and n not in hard: ww[n] = .05 * min(1, du[n] / 60) + .001; tgt[n] = y
    if i in WETLB:
        for q in R[i]['_p']:
            n = ND[K_(i, q)]
            if g0[n] < .2: lb[n] = WETLB[i]
for n in range(N):
    if up[n] and g0[n] < .2 and not any(R[i].get('hy') for i in own[n]): lb[n] = max(lb[n], (3.2 if R[own[n][0]]['k'] in FOOT else 5) * min(1, du[n] / 30))
# ---- roads, railways and bridges above one another
lev = lambda i: -1 if R[i].get('tn') else (R[i].get('layer') or 1) if R[i].get('br') else 0
seg = [(a, b, i) for i in use for a, b in zip(way[i], way[i][1:])]; mid = np.array([(P[a] + P[b]) / 2 for a, b, _ in seg]); sl = np.array([math.dist(P[a], P[b]) for a, b, _ in seg])
tr = cKDTree(mid); sep = {}; nbr = [set(b for b, _, _ in adj[n]) | {n} for n in range(N)]
def cross(a, b, c, d):
    r, s, q = b - a, d - c, c - a; x = r[0] * s[1] - r[1] * s[0]
    if abs(x) < 1e-6: return None
    t = (q[0] * s[1] - q[1] * s[0]) / x; u = (q[0] * r[1] - q[1] * r[0]) / x
    return (t, u, abs(x) / (math.hypot(*r) * math.hypot(*s) + 1e-9)) if -.02 <= t <= 1.02 and -.02 <= u <= 1.02 else None
for x, y in tr.query_pairs(26):
    a, b, i = seg[x]; c, d, j = seg[y]
    if i == j or math.dist(mid[x], mid[y]) > (sl[x] + sl[y]) / 2 + 1 or lev(i) == lev(j) and not (lev(i) == -1 and (R[i]['layer'] != R[j]['layer'])) or nbr[a] & {c, d} or nbr[b] & {c, d}: continue
    q = cross(P[a], P[b], P[c], P[d])
    if not q: continue
    li, lj = (lev(i), lev(j)) if lev(i) != lev(j) else (R[i]['layer'], R[j]['layer'])
    if li < lj: a, b, c, d, i, j = c, d, a, b, j, i; q = (q[1], q[0], q[2])
    fu, fl = R[i]['k'] in FOOT, R[j]['k'] in FOOT; need = 3.4 if fl else 5.9 if fu else 6.4
    if R[j].get('tn') and not R[i].get('br'): need = 4.6 if fl else 7.2
    t, u = min(1, max(0, q[0])), min(1, max(0, q[1])); sep[(a, b, c, d)] = (t, u, need, i, j)
cons = [([a, b, c, d], [1 - t, t, -(1 - u), -u], need) for (a, b, c, d), (t, u, need, i, j) in sep.items()]; nroad = len(cons)
for x, (a, b, i) in enumerate(seg):      # the railway: over it or under it
    if i in OWN: continue
    seen = {}
    for j in rt.query_ball_point(mid[x], sl[x] / 2 + 3):
        q = RA[j]; v = P[b] - P[a]; t = float(np.dot([q[0] - P[a][0], q[2] - P[a][1]], v) / max(1e-6, v @ v))
        if not -.15 <= t <= 1.15 or math.dist(P[a] + v * t, (q[0], q[2])) > 1.6: continue
        s = (round(q[1] / 3), round(t * sl[x] / 3)); foot = R[i]['k'] in FOOT; kr = rk[j] if rk[j] != 'bridge' or R[i].get('layer', 1) >= rly[j] else 'above'
        if s not in seen or math.dist(P[a] + v * t, (q[0], q[2])) < seen[s][0]: seen[s] = (math.dist(P[a] + v * t, (q[0], q[2])), min(1, max(0, t)), q[1], kr)
    for _, t, y, kr in seen.values():
        if lev(i) > 0 and kr == 'tunnel' and not foot and y - 1 < (Y_ := (1 - t) * g1[a] + t * g1[b]) < y + 9: cons.append(([a, b], [1 - t, t], y + 6.9))
        elif lev(i) > 0 and kr != 'tunnel': cons.append(([a, b], [1 - t, t], y + 6.9) if kr != 'above' else ([a, b], [-(1 - t), -t], -(y - 6.2)))
        elif lev(i) == 0 and kr == 'surface' and not foot and (Y_ := (1 - t) * g1[a] + t * g1[b]) > y + 2.5 and Y_ < y + 12: cons.append(([a, b], [1 - t, t], y + 6.9))
        elif lev(i) == 0 and kr in ('bridge', 'above'): cons.append(([a, b], [-(1 - t), -t], -(y - (4.2 if R[i]['k'] in FOOT else 6.0))))
        elif lev(i) == -1 and kr != 'tunnel': cons.append(([a, b], [-(1 - t), -t], -(y - (4.6 if R[i]['k'] in FOOT else 7.4))))
print('crossings', nroad, 'with railway', len(cons) - nroad)
# parts of the same carriageway side by side keep the same height where they touch
tie = []; nt = cKDTree(P)
for a, b in nt.query_pairs(13):
    if b in nbr[a]: continue
    ra, rb = R[own[a][0]], R[own[b][0]]
    if lev(own[a][0]) == lev(own[b][0]) and ra['k'] not in FOOT and rb['k'] not in FOOT and ra.get('layer') == rb.get('layer') and math.dist(P[a], P[b]) < (ra['w'] + rb['w']) / 2 + 1.2: tie.append((a, b, (.6 if ra['k'] == rb['k'] else .06) if lev(own[a][0]) == 0 and not up[a] and not up[b] else .05 if ra['k'] == rb['k'] else .01))

# ---- solve: smooth lines, then push apart what is too close, again and again
I, J, V = [], [], []
def term(ix, cf, w):
    for a, x in zip(ix, cf):
        for b, y in zip(ix, cf): I.append(a); J.append(b); V.append(w * x * y)
for i in use:
    w = way[i]
    for a, b, c in zip(w, w[1:], w[2:]): u, v = max(2, math.dist(P[a], P[b])), max(2, math.dist(P[b], P[c])); term([a, b, c], [1 / u, -1 / u - 1 / v, 1 / v], 60 if lev(i) else 12)
for n in range(N):       # straight on through a join of two roads
    for x in range(len(adj[n])):
        for y in range(x + 1, len(adj[n])):
            a, la, i = adj[n][x]; b, lb_, j = adj[n][y]
            if i == j: continue
            u, v = (P[a] - P[n]) / la, (P[b] - P[n]) / lb_
            if u @ v < -.85: term([a, n, b], [1 / la, -1 / la - 1 / lb_, 1 / lb_], 40)
for a, b, w in tie: term([a, b], [1, -1], w)
A0 = coo_matrix((V, (I, J)), shape=(N, N)).tocsr(); hw = np.zeros(N)
for n, y in hard.items(): hw[n] = 1e4; tgt[n] = y
grade = [(a, b, max(1., L), max(GMAX.get(R[i]['k'], .13), 0 if lev(i) else min(.3, abs(g1[a] - g1[b]) / max(1., L)))) for a in adj for b, L, i in adj[a]]
Y = g1.copy()
for n, y in hard.items(): Y[n] = y
for it in range(70):
    I, J, V = [], [], []; rhs = ww * tgt + hw * tgt; dia = ww + hw + 1e-7; K = 3. * min(1, .2 + it / 15)
    lo, hi = Y < lb, Y > ub; dia = dia + K * (lo | hi); rhs = rhs + K * np.where(lo, lb, np.where(hi, ub, 0)) * (lo | hi)
    for nc, (ix, cf, need) in enumerate(cons):
        kw = K * (6 if nc >= nroad else 2)       # room over the railway counts most
        if sum(c * Y[a] for a, c in zip(ix, cf)) < need + .05:
            term(ix, cf, kw)
            for a, c in zip(ix, cf): rhs[a] += kw * c * (need + .08)
    for a, b, L, s in grade:
        if Y[a] - Y[b] > s * L: term([a, b], [1, -1], K * .6); rhs[a] += K * .6 * s * L; rhs[b] -= K * .6 * s * L
    A = A0 + coo_matrix((V + list(dia), (I + list(range(N)), J + list(range(N)))), shape=(N, N)).tocsr(); Z = spsolve(A.tocsc(), rhs); dm = np.abs(Z - Y).max(); Y = Y + (Z - Y) * (.8 if it < 50 else .45)
short = sorted(((need - sum(c * Y[a] for a, c in zip(ix, cf)), [round(v) for v in P[ix[0]]], R[own[ix[0]][0]]['k'], R[own[ix[0]][0]].get('n'), R[own[ix[-1]][0]]['k'] if len(ix) > 2 else 'rail', R[own[ix[-1]][0]].get('n')) for ix, cf, need in cons), key=lambda q: -q[0])
print('last move', round(dm, 2), 'short of headroom by over 0.6 m:', sum(q[0] > .6 for q in short)); [print('  ', round(q[0], 1), *q[1:]) for q in short[:14]]

# ---- the ground: cuttings and embankments
ch = [n for n in range(N) if not up[n] and not dn[n] and abs(Y[n] - g1[n]) > .12 and n not in hard]
print('ground points moved', len(ch), 'most up', round(max(Y[ch] - g1[ch]), 1), 'most down', round(min(Y[ch] - g1[ch]), 1))
moved = set(ch); claim = {}; order = []
def stamp(i, full):       # every grid point near the road: (distance from its edge, height)
    r = R[i]; hw2 = r['w'] / 2; w = way[i]
    for a, b in zip(w, w[1:]):
        if not full and a not in moved and b not in moved: continue
        A, B = P[a], P[b]; v = B - A; L2 = max(1e-6, v @ v); pad = hw2 + 34
        x0, x1 = int(max(0, (min(A[0], B[0]) - pad - M['xmin']) // CELL)), int(min(NX - 1, (max(A[0], B[0]) + pad - M['xmin']) // CELL + 1)); z0, z1 = int(max(0, (min(A[1], B[1]) - pad - M['zmin']) // CELL)), int(min(NZ - 1, (max(A[1], B[1]) + pad - M['zmin']) // CELL + 1))
        gx, gz = np.meshgrid(M['xmin'] + np.arange(x0, x1 + 1) * CELL, M['zmin'] + np.arange(z0, z1 + 1) * CELL); t = np.clip(((gx - A[0]) * v[0] + (gz - A[1]) * v[1]) / L2, 0, 1); d = np.hypot(gx - A[0] - v[0] * t, gz - A[1] - v[1] * t) - hw2; y = Y[a] + (Y[b] - Y[a]) * t
        yield z0, x0, d, y
BD = np.full((NZ, NX), 1e9); BY = np.zeros((NZ, NX)); LOWY = np.full((NZ, NX), 1e9)
for i in use:
    if lev(i): continue
    foot = R[i]['k'] in FOOT; core = 2.2 if foot else 3.9
    for z0, x0, d, y in stamp(i, False):
        s = (slice(z0, z0 + d.shape[0]), slice(x0, x0 + d.shape[1])); c = d < core; LOWY[s] = np.where(c, np.minimum(LOWY[s], y), LOWY[s]); m = d < BD[s]; BD[s] = np.where(m, d, BD[s]); BY[s] = np.where(m, y, BY[s])
raild = rt.query(np.stack(np.meshgrid(M['xmin'] + np.arange(NX) * CELL, M['zmin'] + np.arange(NZ) * CELL), -1).reshape(-1, 2))
safe = ((raild[0] < 6.5) & openr[raild[1]]).reshape(NZ, NX) | (H < .35)
# points beside roads that stay on the ground keep their height
keep = np.full((NZ, NX), 1e9); R2 = [r for j, r in enumerate(R[:BASEN]) if not r.get('br') and not (r.get('layer') or 0) < 0 and r['w'] > 4]
kp = np.array([q for r in R2 for q in dense(r['p'], 5) if ND.get((round(q[0], 1), round(q[1], 1))) not in moved]); kd = cKDTree(kp).query(np.stack(np.meshgrid(M['xmin'] + np.arange(NX) * CELL, M['zmin'] + np.arange(NZ) * CELL), -1).reshape(-1, 2))[0].reshape(NZ, NX)
H1 = H.copy(); core = np.where(LOWY < 1e8, LOWY, np.nan); inside = ~np.isnan(core); H1 = np.where(inside, core, H1)
dy = np.abs(BY - H); reachd = np.clip(dy * 1.5, 2, 30); f = np.clip((BD - 3.9) / reachd, 0, 1); f = f * f * (3 - 2 * f); bl = (BD < 1e8) & ~inside; H1 = np.where(bl, BY + (H - BY) * f, H1)
near = ~inside & (kd < 7) & (np.abs(H1 - H) > .1); H1 = np.where(near, H, H1); H1 = np.where(safe, H, H1)
# a few metres into a tunnel the ground is whole again
for i in use:
    if lev(i) != -1: continue
    for (z0, x0, d, y), (a, b) in zip(stamp(i, True), zip(way[i], way[i][1:])):
        if min(dd[a], dd[b]) < 8: continue
        s = (slice(z0, z0 + d.shape[0]), slice(x0, x0 + d.shape[1])); c = (d < 6) & ~inside[s] & (H[s] > H1[s]); H1[s] = np.where(c, H[s], H1[s])
# under a bridge the ground stays below the deck; a tunnel keeps its cover
for i in use:
    if lev(i) < 1: continue
    for z0, x0, d, y in stamp(i, True):
        s = (slice(z0, z0 + d.shape[0]), slice(x0, x0 + d.shape[1])); c = (d < 3) & ~inside[s] & ~safe[s] & (H1[s] > y - .6); H1[s] = np.where(c, np.minimum(H1[s], y - .6), H1[s])
H2 = np.round(H1, 1); print('ground cells changed', int((np.abs(H2 - H) > .15).sum()))
# ---- no tunnel roof may come out of the finished ground
import heapq as hq
low = 0; tq = []
for i in use:
    if lev(i) != -1: continue
    h_ = 3.1 if R[i]['k'] in FOOT else 5.
    for n in way[i]:
        if dd[n] < 9: continue
        w2 = R[i]['w'] / 2 + 1.2; c = min(samp(H2, P[n][0] + u * w2, P[n][1] + v * w2) for u, v in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))) - h_ - .4 - .9
        if Y[n] > c: low += 1; Y[n] = c; tq.append((c, int(n)))
hq.heapify(tq)
while tq:
    y, a = hq.heappop(tq)
    if y > Y[a] + 1e-6: continue
    for b, L, i in adj[a]:
        if dd[b] > 3 and Y[b] > y + .09 * L: Y[b] = y + .09 * L; hq.heappush(tq, (Y[b], b))
print('tunnel points lowered under the ground', low)
for i in use:       # and any pit left over a tunnel is filled
    if lev(i) != -1: continue
    h_ = 3.1 if R[i]['k'] in FOOT else 5.
    for (z0, x0, d, y), (a, b) in zip(stamp(i, True), zip(way[i], way[i][1:])):
        if min(dd[a], dd[b]) < 9: continue
        s = (slice(z0, z0 + d.shape[0]), slice(x0, x0 + d.shape[1])); c = (d < 5) & ~safe[s] & ~inside[s]; H2[s] = np.where(c, np.maximum(H2[s], np.round(y + h_ + .9, 1)), H2[s])
# ---- and no track may be under the ground
for r in S['rails']:
    if r['kind'] != 'surface': continue
    for a, b in zip(r['p'], r['p'][1:]):
        n = max(1, int(math.hypot(a[0] - b[0], a[2] - b[2]) / 2))
        for k in range(n + 1):
            x, yy, z = [a[c] + (b[c] - a[c]) * k / n for c in range(3)]; i_ = int((x - M['xmin']) // CELL); j_ = int((z - M['zmin']) // CELL)
            if 0 <= i_ < NX - 1 and 0 <= j_ < NZ - 1: H2[j_:j_ + 2, i_:i_ + 2] = np.minimum(H2[j_:j_ + 2, i_:i_ + 2], round(yy - .4, 1))
# ---- heights for the roads that do not lie on the ground
nv = 0
for i in use:
    r = R[i]; w = way[i]
    if i in OWN: continue
    if r.get('hy'): r['hy'] = [round(float(Y[ND[K_(i, q)]]), 2) for q in r['p']]; continue
    y = [float(Y[ND[K_(i, q)]]) for q in r['_p']]; far = max(abs(v - samp(H2, *q)) for v, q in zip(y, r['_p']))
    if lev(i): r['p'] = r['_p']; r['vy'] = [round(v, 2) for v in y]; r.pop('ye', None); nv += 1
    elif any(n in moved for n in w) and far > .18: r['p'] = r['_p']; r['vy'] = [round(v, 2) for v in y]; nv += 1
R[4311]['vy'] = [29.1, 29.1]
for q in (2340, 2342): R[q].pop('br', None); R[q].pop('vy', None); R[q]['layer'] = -1        # two paths that end in mid-air over the tracks at Central
for r in R: r.pop('_p', None)
print('roads with their own height', nv)
S['height0'] = base64.b64encode(np.round(H0 * 10).astype('<i2').tobytes()).decode(); S['height'] = base64.b64encode(np.round(H2 * 10).astype('<i2').tobytes()).decode()
json.dump(S, open(os.path.join(D, 'scene.json'), 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False); print('scene.json', os.path.getsize(os.path.join(D, 'scene.json')) // 1024, 'KB')
if '-v' in sys.argv:
    t = {}
    for n in ch:
        i = own[n][0]; k = (R[i].get('n') or '-', R[i]['k'], round(P[n][0] / 60), round(P[n][1] / 60)); e = Y[n] - g1[n]
        if k not in t or abs(e) > abs(t[k][0]): t[k] = (round(float(e), 1), [round(v) for v in P[n]])
    big = sorted(t.items(), key=lambda q: -abs(q[1][0])); print(len([1 for n in ch if abs(Y[n] - g1[n]) > 1.5]), 'points over 1.5 m')
    for k, v in big[:75]: print('  ', *v, k[0], k[1])
