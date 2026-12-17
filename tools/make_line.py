"""Builds one new section of the model (one railway line and the suburbs along it) as its own file, data/linesrc/<name>.json (then run tools/pack_lines.py), which the viewer joins to the rest at a seam.
The finished city in data/scene.json is never changed.   python tools/make_line.py doomben
Sources: OpenStreetMap, Overture buildings, Queensland laser survey (ground). tools/lines/<name>.py holds what is particular to each line."""
import json, math, os, re, sys, base64, collections, heapq, numpy as np
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..', 'data'); NAME = sys.argv[1]
CFG = {}; exec(open(os.path.join(HERE, 'lines', NAME + '.py'), encoding='utf8').read(), CFG); SRC = os.path.join(D, CFG['FOLDER'])
S = json.load(open(os.path.join(D, 'linesrc', '_scene.json'), encoding='utf8')); M = S['meta']; CELL = CFG.get('CELL', 5); Q = round(CELL / 1.25); PREV = []
for n_ in CFG.get('ON', []):      # the sections built before this one, joined the same way as src/lines.js does
    L_ = json.load(open(os.path.join(D, 'linesrc', n_ + '.json'), encoding='utf8')); PREV.append(L_); assert L_['base'] == dict(roads=len(S['roads']), signals=len(S['signals']), buildings=len(S['buildings'])), 'rebuild ' + n_
    for r in S['rails']:
        for k_, q_ in zip(r['n'], r['p']):
            if str(k_) in L_['railY']: q_[1] = L_['railY'][str(k_)]
    for k_ in ('rails', 'railnodes', 'platforms', 'buildings', 'roads', 'roadnodes', 'areas', 'trees', 'pois', 'signals', 'boards', 'stopmarks'): S[k_] = S[k_] + L_[k_]
    S['routes'] = L_['routes']; M['outline'] = L_['meta']['outline']
xz = lambda la, lo: ((lo - 153.027) * 98782.386, -(la + 27.455) * 110750.0)
gx = lambda c: xz(c['lat'], c['lon'])
r1 = lambda v: round(float(v), 1)
r2 = lambda v: round(float(v), 2)
load = lambda n: json.load(open(os.path.join(SRC, n + '.json'), encoding='utf8'))['elements']
POLY = [tuple(q) for q in CFG['POLY']]; PG = Polygon(POLY); assert PG.is_valid; pn = prep(PG); core = box(M['xmin'], M['zmin'], M['xmax'], M['edge']) if not PREV else Polygon(M['outline'])
X0, Z0, X1, Z1 = CFG['GRID']; NX, NZ = round((X1 - X0) / CELL) + 1, round((Z1 - Z0) / CELL) + 1; print('section', round(PG.area / 1e6, 2), 'square km, grid', NX, NZ)
geoms = lambda g: list(g.geoms) if hasattr(g, 'geoms') else [g]

# ================================================================ ground
LID = np.load(os.path.join(SRC, CFG.get('LIDAR', 'lidar.npy')), mmap_mode='r')
if 'LID0' in CFG: i_, j_ = round((X0 - CFG['LID0'][0]) / 1.25), round((Z0 - CFG['LID0'][1]) / 1.25); LID = LID[max(0, j_):j_ + (NZ - 1) * Q + 1, max(0, i_):i_ + (NX - 1) * Q + 1]
LID = np.array(LID, dtype=float); bad = np.isnan(LID)
if bad.any():
    ii = distance_transform_edt(bad, return_distances=False, return_indices=True); LID = LID[ii[0], ii[1]]
pad = np.pad(LID, 2, mode='edge'); acc = np.zeros((NZ, NX))
for a in range(-1, 2):
    for b in range(-1, 2): acc += pad[2 + a:2 + a + LID.shape[0], 2 + b:2 + b + LID.shape[1]][::Q, ::Q]
H0 = np.maximum(acc / 9, -1)
cg = lambda s: np.frombuffer(base64.b64decode(s), '<i2').astype(float).reshape(M['nz'], M['nx']) / 10
CH, CH0 = cg(S['height']), cg(S['height0'])
def lid(x, z, k=1):
    i = min(max(int(round((x - X0) / 1.25)), k), LID.shape[1] - 1 - k); j = min(max(int(round((z - Z0) / 1.25)), k), LID.shape[0] - 1 - k)
    return float(np.median(LID[j - k:j + k + 1, i - k:i + k + 1]))
def samp(G, x, z):
    fx = min(max((x - X0) / CELL, 0), NX - 1.001); fz = min(max((z - Z0) / CELL, 0), NZ - 1.001); i, j = int(fx), int(fz); a, b = fx - i, fz - j
    return G[j, i] * (1 - a) * (1 - b) + G[j, i + 1] * a * (1 - b) + G[j + 1, i] * (1 - a) * b + G[j + 1, i + 1] * a * b

# ================================================================ railway
RE = load('rail'); tags = {e['id']: e.get('tags', {}) for e in RE if e['type'] == 'node'}; XY = {}; ways = {}; CY = {}
for r in S['rails']:
    for n, q in zip(r['n'], r['p']): CY[n] = q[1]; XY[n] = (q[0], q[2])
coreids = {r['id'] for r in S['rails']}
for e in RE:
    if e['type'] != 'way' or e.get('tags', {}).get('railway') != 'rail' or e['id'] in coreids: continue
    g = [gx(q) for q in e['geometry']]
    if not any(pn.contains(Point(q)) for q in g): continue
    for n, q in zip(e['nodes'], g): XY.setdefault(n, q)
    t = e['tags']
    ways[e['id']] = dict(id=e['id'], n=e['nodes'], name=t.get('name', ''), kind='bridge' if t.get('bridge') else 'surface', layer=int(t.get('layer', 0) or 0), service=t.get('service', ''),
                         ms=int(t['maxspeed']) if str(t.get('maxspeed', '')).isdigit() else 0, elec=t.get('electrified') == 'contact_line')
for w in CFG.get('SKIP', []): ways.pop(w, None)
BARE = not ways and not CFG['STATIONS']      # a section without a railway: one track far away keeps the sums below going
if BARE: XY[-1], XY[-2] = (1e7, 1e7), (1e7 + 50, 1e7); ways[-1] = dict(id=-1, n=[-1, -2], name='', kind='surface', layer=0, service='', ms=0, elec=False)
OUTL = PG.buffer(-2)      # rails end 2 m inside the edge of the model
for w in [] if BARE else list(ways.values()):      # cut at the outer edge; keep what lies in this section or in the city
    keep = [pn.contains(Point(XY[n])) or n in CY or core.contains(Point(XY[n])) for n in w['n']]
    if all(keep): continue
    a = keep.index(True); b = len(keep) - 1 - keep[::-1].index(True); ids = w['n'][a:b + 1]; full = w['n']
    for side, k in ((0, a), (1, b)):
        o = k - 1 if side == 0 else k + 1
        if not 0 <= o < len(keep): continue
        p, q = XY[full[k]], XY[full[o]]; x = LineString([p, q]).intersection(OUTL)
        if x.is_empty or x.length < 1: continue
        e = x.coords[-1] if math.dist(x.coords[0], p) < 1 else x.coords[0]; nid = 8900000000000 + w['id'] % 1000000000 * 2 + side; XY[nid] = e
        ids = [nid] + ids if side == 0 else ids + [nid]
    w['n'] = ids
    if len(ids) < 2: del ways[w['id']]
EDGE = {}
if PREV:      # tracks the last section cut off at its edge go on here under the number 9000000000000 + their own
    full_ = {e['id']: e['nodes'] for e in RE if e['type'] == 'way'}
    for r in S['rails']:
        for side in (0, -1):
            n = r['n'][side]
            if r['id'] not in full_ or n < 8900000000000 and n in (full_[r['id']][0], full_[r['id']][-1]) or not PG.buffer(6).contains(Point(XY[n])): continue
            f_ = full_[r['id']]; sh_ = [f_.index(m) for m in r['n'] if m in f_]; f_ = f_ if len(sh_) < 2 or sh_[0] < sh_[-1] else f_[::-1]; f_ = f_ if side == -1 else f_[::-1];      # the map may run the track the other way by now
            k_ = f_.index(next(m for m in (r['n'][::-1] if side == -1 else r['n']) if m in f_)); rest = [n] + f_[k_ + 1:]
            for e in RE:
                if e['type'] == 'way' and e['id'] == r['id']:
                    for a_, q_ in zip(e['nodes'], e['geometry']): XY.setdefault(a_, gx(q_))
            ids_ = rest if side == -1 else rest[::-1]; w = {k: r.get(k) for k in ('name', 'kind', 'layer', 'service', 'ms', 'elec')}; ways[9000000000000 + r['id']] = dict(w, id=9000000000000 + r['id'], n=ids_); EDGE[r['id']] = n
    for w in [w for w in ways.values() if w['id'] > 9e12]:
        out_ = [k for k, n in enumerate(w['n']) if n not in CY and not pn.contains(Point(XY[n]))]
        if out_: w['n'] = w['n'][:out_[0]] if w['n'][0] in CY else w['n'][out_[-1] + 1:]
    print('tracks taken up at the seam', {k: ways[9000000000000 + k]['name'] for k in EDGE})
loose = set() if PREV and not CFG.get('LOOSE') else {n for r in S['rails'] for n, q in zip(r['n'], r['p']) if q[2] < M['zmin'] - 1 and pn.contains(Point(q[0], q[2]))}      # ends of the city's tracks that reach into this section: their height is worked out again
allw = list(ways.values()) + [dict(id=r['id'], n=r['n'], kind=r['kind'], layer=r['layer'], city=1) for r in S['rails'] if any(n in loose for n in r['n'])]
ids = sorted({n for w in allw for n in w['n']}); ix = {n: i for i, n in enumerate(ids)}; P = np.array([XY[n] for n in ids]); N = len(ids); cnt = collections.Counter()
for w in allw:
    for n in w['n']: cnt[n, w['kind']] += 1
kind = np.array(['surface' if cnt[n, 'surface'] else 'bridge' for n in ids]); fixed = np.array([n in CY and n not in loose for n in ids]); g0 = np.array([lid(*q) for q in P])
tgt = np.where(fixed, [CY.get(n, 0) for n in ids], g0 + .4); w_ = np.where(fixed, 1e5, np.where(kind == 'surface', .02, 1e-5)); I, J, V = [], [], []
EVEN = float(os.environ.get('EVEN', CFG.get('EVEN', 300)))
for w in allw:      # viaducts keep a set height above the ground
    if CFG.get('LIFT', {}).get(w['id']):
        for n in w['n']:
            i = ix[n]
            if not fixed[i] and kind[i] == 'bridge': tgt[i] = g0[i] + CFG['LIFT'][w['id']]; w_[i] = .004
for x_, z_, r_, y_ in CFG.get('PIN', []):      # track held at a set height near a point (the approach to a bridge, where the ground falls away to the water)
    for i in range(N):
        if not fixed[i] and math.dist(P[i], (x_, z_)) < r_: tgt[i] = y_; w_[i] = 1
def term(a, b, w):
    for i, x in zip(a, b):
        for j, y_ in zip(a, b): I.append(i); J.append(j); V.append(w * x * y_)
adj = collections.defaultdict(list)
for w in allw:
    for a, b in zip(w['n'], w['n'][1:]):
        a, b = ix[a], ix[b]; l = max(2, math.dist(P[a], P[b])); adj[a].append((b, l)); adj[b].append((a, l))
for n in range(N):
    for x in range(len(adj[n])):
        for k in range(x + 1, len(adj[n])):
            a, la = adj[n][x]; b, lb = adj[n][k]
            if (P[a] - P[n]) @ (P[b] - P[n]) < -.9 * max(.1, math.dist(P[a], P[n]) * math.dist(P[b], P[n])): term([a, n, b], [1 / la, -1 / la - 1 / lb, 1 / lb], 260 * EVEN)      # EVEN: how strongly the track is kept to long, even grades instead of following each rise of the ground
for a, b in cKDTree(P).query_pairs(8): term([a, b], [1, -1], .02)
y = spsolve(coo_matrix((V + list(w_ + 1e-7), (I + list(range(N)), J + list(range(N)))), shape=(N, N)).tocsc(), w_ * tgt); Y = {n: float(y[i]) for n, i in ix.items()}
print('rails', len(ways), 'points', N, 'rail above ground', np.percentile((y - g0)[~fixed], [0, 5, 50, 95, 100]).round(2), 'steepest %', round(max(abs(y[a] - y[b]) / l * 100 for a in adj for b, l in adj[a] if l > 8), 2))
for n, q in CY.items(): Y.setdefault(n, q)
out = dict(id=NAME, title=CFG['TITLE'], meta=dict(xmin=X0, xmax=X1, zmin=Z0, zmax=Z1, cell=CELL, nx=NX, nz=NZ, poly=[list(q) for q in POLY]))
out['rails'] = [dict(w, p=[[r2(XY[n][0]), r2(Y[n]), r2(XY[n][1])] for n in w['n']]) for w in ways.values() if w['id'] != -1]
out['railY'] = {str(n): r2(Y[n]) for n in loose}      # new heights for the ends of the city's tracks
H = H0.copy(); bd = np.full(H.shape, 1e9); tg = np.zeros(H.shape)      # the ground follows the railway
for w in allw:
    if w['kind'] != 'surface': continue
    for a, b in zip(w['n'], w['n'][1:]):
        p, q = XY[a], XY[b]; m = max(1, int(math.dist(p, q) / 2))
        for k in range(m + 1):
            x, z, yy = p[0] + (q[0] - p[0]) * k / m, p[1] + (q[1] - p[1]) * k / m, Y[a] + (Y[b] - Y[a]) * k / m
            i, j = int(round((x - X0) / CELL)), int(round((z - Z0) / CELL)); i0, i1, j0, j1 = max(0, i - 3), min(NX, i + 4), max(0, j - 3), min(NZ, j + 4)
            if i0 >= i1 or j0 >= j1: continue
            dd = np.hypot((X0 + np.arange(i0, i1) * CELL)[None] - x, (Z0 + np.arange(j0, j1) * CELL)[:, None] - z); sb = bd[j0:j1, i0:i1]; ms = dd < sb; sb[ms] = dd[ms]; tg[j0:j1, i0:i1][ms] = yy
f = np.clip((10 - bd) / 5, 0, 1); f = f * f * (3 - 2 * f); H = H * (1 - f) + (tg - .55) * f
SEAM = np.zeros_like(H, bool)
for L_ in PREV:
    m_ = L_['meta']; hg = [np.frombuffer(base64.b64decode(L_[k]), '<i2').astype(float).reshape(m_['nz'], m_['nx']) / 10 for k in ('height', 'height0')]; pq = Polygon(m_['poly']).buffer(8); pp = prep(pq); nn = 0; b_ = pq.bounds
    for j in range(max(0, math.floor((b_[1] - Z0) / CELL)), min(NZ, math.ceil((b_[3] - Z0) / CELL) + 1)):
        for i in range(max(0, math.floor((b_[0] - X0) / CELL)), min(NX, math.ceil((b_[2] - X0) / CELL) + 1)):
            x, z = X0 + i * CELL, Z0 + j * CELL
            if not pp.contains(Point(x, z)): continue
            SEAM[j, i] = True
            fx, fz = min(max((x - m_['xmin']) / m_['cell'], 0), m_['nx'] - 1.001), min(max((z - m_['zmin']) / m_['cell'], 0), m_['nz'] - 1.001); a, b = int(fx), int(fz); u, v = fx - a, fz - b; nn += 1
            for G_, h_ in ((H, hg[0]), (H0, hg[1])): G_[j, i] = h_[b, a] * (1 - u) * (1 - v) + h_[b, a + 1] * u * (1 - v) + h_[b + 1, a] * (1 - u) * v + h_[b + 1, a + 1] * u * v
    print('ground heights shared with', L_['id'], nn)
if CELL == 5:
  ci, cj = round((X0 - M['xmin']) / CELL), round((Z0 - M['zmin']) / CELL)      # the same ground heights along the seam as in the city
  assert abs(M['xmin'] + ci * CELL - X0) < 1e-3 and abs(M['zmin'] + cj * CELL - Z0) < 1e-3
  for j in range(NZ):
    for i in range(NX):
        a, b = i + ci, j + cj
        if 0 <= a < M['nx'] and 0 <= b < M['nz']: H[j, i] = CH[b, a]; H0[j, i] = CH0[b, a]; SEAM[j, i] = True

# ================================================================ points on the railway
out['railnodes'] = [dict(id=n, r=t['railway'], x=r2(XY[n][0]), z=r2(XY[n][1]), y=r2(Y[n]), name=t.get('name', ''), ref=t.get('ref', ''), t={}) for n, t in tags.items()
                    if t.get('railway') in ('switch', 'buffer_stop') and n in Y and n in XY and pn.contains(Point(XY[n]))]
rt = cKDTree(P)
for e in RE:
    t = e.get('tags', {})
    if e['type'] == 'node' and t.get('railway') == 'station' and {'North Wynnum': 'Wynnum North'}.get(t.get('name'), t.get('name')) in CFG['STATIONS'] and e['id'] not in {q['id'] for q in S['railnodes']}:
        x, z = gx(e); out['railnodes'].append(dict(id=e['id'], r='station', x=r2(x), z=r2(z), y=r2(y[rt.query((x, z))[1]]), name={'North Wynnum': 'Wynnum North'}.get(t['name'], t['name']), ref='', t={}))
out['platforms'] = []; PL = {tuple(q['name'].split(' station, platform ')): [tuple(a) for a in q['p']] for q in S['platforms'] if ' station, platform ' in q['name'] and q['name'].split(' station, ')[0] in CFG['STATIONS']}      # a station at the edge may be built already
for e in RE:
    t = e.get('tags', {})
    if e['type'] != 'way' or t.get('railway') != 'platform' or 'geometry' not in e or e['id'] in CFG.get('NOPLAT', ()): continue
    p = [gx(q) for q in e['geometry']]; cx, cz = np.mean(p, 0)
    if not pn.contains(Point(cx, cz)): continue
    st = min(CFG['STATIONS'], key=lambda s: min(math.hypot(q['x'] - cx, q['z'] - cz) for q in out['railnodes'] + S['railnodes'] if q['r'] == 'station' and q['name'] == s)); ref = CFG.get('REF', {}).get(e['id'], t.get('ref', ''))
    if e['nodes'][0] != e['nodes'][-1]:      # only the edge is in the map: the platform is drawn beside its track, as wide as there is room
        pl_ = LineString(p); m_ = max(2, round(pl_.length / 8)); TL_ = [LineString([XY[n] for n in w['n']]) for w in list(ways.values()) + [r for r in S['rails'] if r['id'] in EDGE] if len(w['n']) > 1]; near, dirs = [], []
        for k in range(m_ + 1):
            q = pl_.interpolate(k / m_, normalized=True); l = min(TL_, key=lambda l: l.distance(q)); c = l.interpolate(l.project(q)); g_ = math.dist((c.x, c.y), (q.x, q.y)); u = ((q.x - c.x) / g_, (q.y - c.y) / g_); near.append((c.x + u[0] * 1.62, c.y + u[1] * 1.62)); dirs.append(u)
        wide = CFG.get('WIDE', 4.5)
        while wide > 1.4 and any(l.distance(Point(a[0] + u[0] * wide, a[1] + u[1] * wide)) < 1.7 for a, u in zip(near, dirs) for l in TL_): wide -= .2
        p = near + [(a[0] + u[0] * wide, a[1] + u[1] * wide) for a, u in zip(near, dirs)][::-1] + near[:1]; print('platform beside its track', st, ref, 'length', round(pl_.length), 'width', round(wide, 1))
    out['platforms'].append(dict(ref=ref, name=f'{st} station, platform {ref}', layer=0, y=r2(np.median([y[rt.query(q)[1]] for q in p])), p=[[r2(a), r2(b)] for a, b in p])); PL[st, ref] = p
for st, (ra, ta), (rb, tb), p0, p1 in CFG.get('ISLANDS', []):      # island platforms drawn from the tracks on both sides
    side = []
    for tn in (ta, tb):
        ls = [LineString([XY[n] for n in w['n']]) for w in ways.values() if (w['id'] % 9000000000000 in tn if isinstance(tn, tuple) else w['name'] == tn) and len(w['n']) > 1]; m_ = max(2, round(math.dist(p0, p1) / 8)); row = []
        for k in range(m_ + 1):
            q = Point(p0[0] + (p1[0] - p0[0]) * k / m_, p0[1] + (p1[1] - p0[1]) * k / m_); l = min(ls, key=lambda l: l.distance(q)); c = l.interpolate(l.project(q)); row.append((c.x, c.y))
        side.append(row)
    for ref, me, he in ((ra, side[0], side[1]), (rb, side[1], side[0])):
        near, mid = [], []
        for a, b in zip(me, he): g_ = math.dist(a, b); near.append((a[0] + (b[0] - a[0]) * 1.62 / g_, a[1] + (b[1] - a[1]) * 1.62 / g_)); mid.append(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2))
        p = near + mid[::-1] + near[:1]; out['platforms'].append(dict(ref=ref, name=f'{st} station, platform {ref}', layer=0, y=r2(np.median([y[rt.query(q)[1]] for q in me])), p=[[r2(a), r2(b)] for a, b in p])); PL[st, ref] = p
    print('island', st, ra, rb, 'width', round(math.dist(side[0][3], side[1][3]) - 3.24, 1))
for st, ref, tn, p0, p1, wide, (hx_, hz_) in CFG.get('SIDES', []):      # side platforms: beside a track, `wide` metres across, on the side towards the point given
    ls = [LineString([XY[n] for n in w['n']]) for w in ways.values() if w['id'] % 9000000000000 in tn and len(w['n']) > 1]; m_ = max(2, round(math.dist(p0, p1) / 8)); near, far = [], []
    for k in range(m_ + 1):
        q = Point(p0[0] + (p1[0] - p0[0]) * k / m_, p0[1] + (p1[1] - p0[1]) * k / m_); l = min(ls, key=lambda l: l.distance(q)); c = l.interpolate(l.project(q)); e_ = l.interpolate(min(l.length, l.project(q) + 1)); b_ = l.interpolate(max(0, l.project(q) - 1)); dx, dz = e_.x - b_.x, e_.y - b_.y; g_ = math.hypot(dx, dz); nx_, nz_ = -dz / g_, dx / g_
        if nx_ * (hx_ - c.x) + nz_ * (hz_ - c.y) < 0: nx_, nz_ = -nx_, -nz_
        near.append((c.x + nx_ * 1.62, c.y + nz_ * 1.62)); far.append((c.x + nx_ * (1.62 + wide), c.y + nz_ * (1.62 + wide)))
    p = near + far[::-1] + near[:1]; out['platforms'].append(dict(ref=ref, name=f'{st} station, platform {ref}', layer=0, y=r2(np.median([y[rt.query(q)[1]] for q in near])), p=[[r2(a), r2(b)] for a, b in p])); PL[st, ref] = p
for st, ref, ids in CFG.get('PLATFILL', []):      # the map cuts the station building out of the platform: fill the hole
    q_ = next(q for q in out['platforms'] if q['name'] == f'{st} station, platform {ref}'); f_ = max(geoms(unary_union([Polygon(q_['p']).buffer(.05)] + [Polygon([gx(a) for a in e['geometry']]).buffer(.05) for e in load('buildings') if e['id'] in ids])), key=lambda g: g.area).buffer(-.05); q_['p'] = [[r2(a), r2(b)] for a, b in f_.exterior.coords]; PL[st, ref] = q_['p']; print('platform filled', st, ref, round(f_.area), 'square metres')
print('platforms', [q['name'].replace(' station, platform', '') for q in out['platforms']])
G = collections.defaultdict(dict)
for w in list(ways.values()) + S['rails']:
    for a, b in zip(w['n'], w['n'][1:]): G[a][b] = G[b][a] = w
exec(open(os.path.join(HERE, 'line_routes.py'), encoding='utf8').read())
exec(open(os.path.join(HERE, 'line_town.py'), encoding='utf8').read())
if not CFG.get('ROUGH'):      # even streets: level from side to side, smooth along their length
    from flat_roads import flat, keepmask
    Hb = H.copy(); rings_ = json.load(open(os.path.join(HERE, '..', 'bardon', 'place.json')))['mask']; K_ = keepmask(H, X0, Z0, CELL, [w for w in out['rails']], list(R) + [r for r in S['roads'] if pn.context.intersects(Point(r['p'][0]).buffer(300))], [q for l, _ in TN for q in (l.coords[0], l.coords[-1])], rings_, SEAM)
    n_ = flat(H, X0, Z0, CELL, [r for r in R], K_, rails=[q for q in S['rails'] + out['rails']], seam=SEAM); H = np.round(H * 10) / 10; Hb = np.round(Hb * 10) / 10; H0 = np.round(H0 * 10) / 10 + H - Hb; dd_ = np.abs(H - Hb); print('streets made even, points', n_, 'ground moved (m) 50/90/99/most', np.percentile(dd_[dd_ > .05], [50, 90, 99, 100]).round(2) if (dd_ > .05).any() else 0)
out['height'] = base64.b64encode(np.round(H * 10).astype('<i2').tobytes()).decode(); out['height0'] = base64.b64encode(np.round(H0 * 10).astype('<i2').tobytes()).decode()
OLD = Polygon(M['outline']) if PREV else box(M['xmin'], M['zmin'], M['xmax'], M['edge']).union(Polygon([(M['tip'][0][0], M['edge'] - 60)] + [tuple(q) for q in M['tip']] + [(M['tip'][-1][0], M['edge'] - 60)]))
u = OLD.buffer(.02, join_style=2).union(PG); u = max(geoms(u), key=lambda q: q.area); assert u.geom_type == 'Polygon'
while u.interiors:      # country left out in the middle: a slit 5 cm wide joins it to the outside, so the edge stays one line
    h_ = max(u.interiors, key=lambda q: Polygon(q).area)
    if Polygon(h_).area < 400: u = Polygon(u.exterior, [q for q in u.interiors if Polygon(q).area >= 400]); continue
    from shapely.ops import nearest_points; a_, b_ = nearest_points(LineString(u.exterior.coords), LineString(h_.coords)); print('left out in the middle', round(Polygon(h_).area / 1e6, 2), 'square km, slit', round(a_.distance(b_)), 'm at', round(a_.x), round(a_.y)); d_ = a_.distance(b_) or 1; e_ = ((b_.x - a_.x) / d_ * 2, (b_.y - a_.y) / d_ * 2); u = u.difference(LineString([(a_.x - e_[0], a_.y - e_[1]), (b_.x + e_[0], b_.y + e_[1])]).buffer(.025, cap_style=2)); u = max(geoms(u), key=lambda q: q.area)
out['meta']['outline'] = [[round(a, 3), round(b, 3)] for a, b in u.exterior.coords[:-1]]; b = u.bounds
out['meta']['bounds'] = dict(xmin=b[0], zmin=b[1], xmax=b[2], zmax=b[3]); print('outline', len(out['meta']['outline']), 'points, bounds', [round(v) for v in b])
out['base'] = dict(roads=len(S['roads']), signals=len(S['signals']), buildings=len(S['buildings']))
F = os.path.join(D, 'linesrc', NAME + '.json'); json.dump(out, open(F, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False); print(F, os.path.getsize(F) // 1024, 'KB')
