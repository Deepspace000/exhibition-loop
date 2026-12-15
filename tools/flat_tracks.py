"""Takes the humps out of the tracks of the city section (data/scene.json): level beside every platform, long even slopes in between,
with the headroom at bridges, roads and tunnels kept. The ground, signals, boards and train paths move with the tracks.
python tools/flat_tracks.py [-n]     (-n: only report). Run once, then python tools/pack_lines.py"""
import json, math, os, base64, sys, re, collections, numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); F = os.path.join(D, 'scene.json')
S = json.load(open(F, encoding='utf8')); M = S['meta']; NX, NZ, C = M['nx'], M['nz'], M['cell']
if M.get('eventracks'): raise SystemExit('already done')
grid = lambda k: np.frombuffer(base64.b64decode(S[k]), '<i2').astype(float).reshape(NZ, NX) / 10
H = grid('height')
def sm(x, z):
    fx = min(max((x - M['xmin']) / C, 0), NX - 1.01); fz = min(max((z - M['zmin']) / C, 0), NZ - 1.01); i, j = int(fx), int(fz); a, b = fx - i, fz - j
    return H[j, i] * (1 - a) * (1 - b) + H[j, i + 1] * a * (1 - b) + H[j + 1, i] * (1 - a) * b + H[j + 1, i + 1] * a * b
ix = {}; P = []; kinds = []; seg = []; adj = collections.defaultdict(list)
for r in S['rails']:
    for n, q in zip(r['n'], r['p']):
        if n not in ix: ix[n] = len(P); P.append(q[:]); kinds.append(set())
        kinds[ix[n]].add(r['kind'])
    for a, b in zip(r['n'], r['n'][1:]):
        a, b = ix[a], ix[b]; l = max(2, math.hypot(P[a][0] - P[b][0], P[a][2] - P[b][2])); adj[a].append((b, l)); adj[b].append((a, l)); seg.append((a, b, l, r['kind'], r['layer']))
P = np.array(P, float); XZ = P[:, [0, 2]]; old = P[:, 1].copy(); N = len(P)
# ---- what may not move: the joins with the line sections, and the tracks inside the Milton model
ids = re.findall(r"'([a-z0-9]+)'", re.search(r'LINES = \[(.*?)\]', open(os.path.join(D, '..', 'src', 'lines.js'), encoding='utf8').read()).group(1)); fix = np.zeros(N, bool)
def inside(x, z, p):
    c = False
    for a, b in zip(p, p[1:] + p[:1]):
        if (a[1] > z) != (b[1] > z) and x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]: c = not c
    return c
for f in ids:
    L = json.load(open(os.path.join(D, 'linesrc', f + '.json'), encoding='utf8')); own = {n for r in L['rails'] for n in r['n']} | {int(k) for k in L.get('railY', {})}
    for n in own & set(ix): fix[ix[n]] = True
    if L.get('model'):
        for p in ([L['model']] if isinstance(L['model'][0][0], (int, float)) else L['model']):
            for i in range(N):
                if inside(*XZ[i], p): fix[i] = True
fix |= (XZ[:, 0] < M['xmin'] + 40) | (XZ[:, 1] < M['zmin'] + 40); print('points', N, 'held', int(fix.sum()))
# ---- the sums: A y = b
I, J, V = [], [], []; rhs = np.zeros(N)
def term(i, c, w, t=0., out=None):
    A = (I, J, V) if out is None else out
    for a, x in zip(i, c):
        rhs_[a] += w * x * t
        for b, y in zip(i, c): A[0].append(a); A[1].append(b); A[2].append(w * x * y)
rhs_ = rhs
for i in range(N): term([i], [1], 1e5 if fix[i] else .002 if 'surface' in kinds[i] else .001, old[i])
for n in range(N):
    q = adj[n]
    for x in range(len(q)):
        for k in range(x + 1, len(q)):
            (a, la), (b, lb) = q[x], q[k]
            if ((XZ[a] - XZ[n]) / la) @ ((XZ[b] - XZ[n]) / lb) < -.9: la, lb = max(la, 6), max(lb, 6); term([a, n, b], [1 / la, -1 / la - 1 / lb, 1 / lb], 8000 * 2 / (la + lb) * 20)
for a, b in cKDTree(XZ).query_pairs(7):      # tracks side by side stay at one height
    if abs(old[a] - old[b]) < 1.2: term([a, b], [1, -1], .15)
def segd(x, z, p):
    m = 1e9
    for a, b in zip(p, p[1:] + p[:1]):
        dx, dz = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz + 1e-9))); m = min(m, math.hypot(a[0] + dx * t - x, a[1] + dz * t - z))
    return m
plat = []
for p in S['platforms']:      # one height for all platforms of a station
    for k, v in (('Bowen Hills', 7.25), ('Fortitude', 3.1), ('Central', 13.7), ('South Bank', 15.35), ('South Brisbane', 9.8), ('Wilston', 9.6)):
        if k in p['name']: p['y'] = v
for p in S['platforms']:
    x0, x1, z0, z1 = min(q[0] for q in p['p']) - 4, max(q[0] for q in p['p']) + 4, min(q[1] for q in p['p']) - 4, max(q[1] for q in p['p']) + 4
    for a, b, l, k, la in seg:
        for f in np.linspace(0, 1, max(2, int(l / 8) + 1)):
            x, z = XZ[a] * (1 - f) + XZ[b] * f; y = old[a] * (1 - f) + old[b] * f
            if x0 < x < x1 and z0 < z < z1 and abs(y - p['y']) < 2.3 and segd(x, z, p['p']) < 2.6: plat.append((a, b, f, p['y'], p['name'] + ' ' + p['ref'])); term([a, b], [1 - f, f], 60, p['y'])
# ---- headroom: rail against road, rail against rail, tunnel against ground
def cut(a, b, c, d):
    r = b - a; s = d - c; x = r[0] * s[1] - r[1] * s[0]
    if abs(x) < 1e-6: return
    q = c - a; t = (q[0] * s[1] - q[1] * s[0]) / x; u = (q[0] * r[1] - q[1] * r[0]) / x
    if 0 <= t <= 1 and 0 <= u <= 1: return t, u
G = collections.defaultdict(set)
for k, (a, b, *_ ) in enumerate(seg):
    for i in range(int(min(XZ[a][0], XZ[b][0]) // 40), int(max(XZ[a][0], XZ[b][0]) // 40) + 1):
        for j in range(int(min(XZ[a][1], XZ[b][1]) // 40), int(max(XZ[a][1], XZ[b][1]) // 40) + 1): G[i, j].add(k)
lim = []      # (points, factors, least)   sum >= least
for r in S['rails' if 0 else 'roads']:
    vy = r.get('vy') or r.get('hy'); foot = r['k'] in ('footway', 'path', 'steps', 'cycleway', 'pedestrian')
    for k in range(len(r['p']) - 1):
        a, b = np.array(r['p'][k][:2]), np.array(r['p'][k + 1][:2]); c = set()
        for i in range(int(min(a[0], b[0]) // 40), int(max(a[0], b[0]) // 40) + 1):
            for j in range(int(min(a[1], b[1]) // 40), int(max(a[1], b[1]) // 40) + 1): c |= G.get((i, j), set())
        for e in c:
            s = seg[e]; t = cut(a, b, XZ[s[0]], XZ[s[1]])
            if not t: continue
            ry = vy[k] + (vy[k + 1] - vy[k]) * t[0] if vy else sm(*(a + (b - a) * t[0])); y = old[s[0]] * (1 - t[1]) + old[s[1]] * t[1]; g = ry - y; cf = [1 - t[1], t[1]]
            if abs(g) < 1.2 or -3 < g < 0: continue      # on the level, or a path the map has at the height of the track
            if g > 0: lim.append(([s[0], s[1]], [-cf[0], -cf[1]], min(g, 6.35) - ry))
            else: lim.append(([s[0], s[1]], cf, ry + min(-g, 3.7 if foot else 5.9)))
for k in range(len(seg)):
    a, b, l, kd, la = seg[k]; near = set()
    for i in range(int(min(XZ[a][0], XZ[b][0]) // 40), int(max(XZ[a][0], XZ[b][0]) // 40) + 1):
        for j in range(int(min(XZ[a][1], XZ[b][1]) // 40), int(max(XZ[a][1], XZ[b][1]) // 40) + 1): near |= G[i, j]
    for e in near:
        if e <= k: continue
        c, d = seg[e][:2]
        if {a, b} & {c, d}: continue
        t = cut(XZ[a], XZ[b], XZ[c], XZ[d])
        if not t: continue
        g = old[a] * (1 - t[0]) + old[b] * t[0] - old[c] * (1 - t[1]) - old[d] * t[1]
        if abs(g) < 1.5: print('flat crossing', XZ[a].round(), round(g, 2)); continue
        s = 1 if g > 0 else -1; lim.append(([a, b, c, d], [s * (1 - t[0]), s * t[0], -s * (1 - t[1]), -s * t[1]], min(abs(g), 6.2)))
    if kd == 'tunnel':
        for f in np.linspace(0, 1, max(2, int(l / 10))):
            x, z = XZ[a] * (1 - f) + XZ[b] * f; y = old[a] * (1 - f) + old[b] * f; g = sm(x, z) - y
            if g > 3: lim.append(([a, b], [-(1 - f), -f], min(g, 7.2) - sm(x, z)))
print('limits', len(lim), 'platform points', len(plat))
base = (list(I), list(J), list(V)); b0 = rhs.copy(); y = old.copy(); MAXG = .022; on = set(); hard = 400.
pen = np.zeros(len(lim)); ed = [(a, b, l) for a, b, l, *_ in seg if l > 4 and not (fix[a] and fix[b])]; pg = np.zeros(len(ed))
for it in range(60):      # limits that are broken are pressed on harder each time round
    v = np.array([sum(c * y[i] for i, c in zip(*q[:2])) - q[2] for q in lim]); pen = np.maximum(0, pen - v * .7); g = np.array([(y[a] - y[b]) / l for a, b, l in ed])
    pg = np.sign(g) * np.maximum(0, np.abs(pg) + (np.abs(g) - MAXG) * 60)
    O = ([], [], []); rhs_ = b0.copy()
    for q, p_, w in zip(lim, pen, v):
        if p_ > 0: term(q[0], q[1], 30, q[2] + p_, O)
    for (a, b, l), p_, w in zip(ed, pg, g):
        if p_: term([a, b], [1 / l, -1 / l], 3000, np.sign(w) * MAXG - p_ / 60 * .5, O)
    y = y + .7 * (spsolve(coo_matrix((base[2] + O[2], (base[0] + O[0], base[1] + O[1])), shape=(N, N)).tocsc(), rhs_) - y)
y[fix] = old[fix]; dy = y - old
v = np.array([sum(c * y[i] for i, c in zip(*q[:2])) - q[2] for q in lim]); bad = np.argsort(v)[:8]; print('headroom lost, worst', [(round(v[k], 2), XZ[lim[k][0][0]].round().tolist()) for k in bad])
pd = {}
for a, b, f, t, n in plat: e = y[a] * (1 - f) + y[b] * f - t; pd.setdefault(n, []).append(e)
print('track against platform', {k.replace(' station, platform', '')[:22]: (round(min(v), 2), round(max(v), 2)) for k, v in pd.items()})
gr = lambda Y: sorted(((abs(Y[a] - Y[b]) / l * 100, XZ[a].round().tolist()) for a, b, l, *_ in seg if l > 5), key=lambda t: -t[0])
for n, Y in (('before', old), ('after', y)): g = gr(Y); print(n, 'steepest', [(round(q[0], 1), q[1]) for q in g[:5]], 'over 2 %', sum(q[0] > 2 for q in g), 'over 1.5 %', sum(q[0] > 1.5 for q in g))
print('moved', np.percentile(dy, [0, 5, 50, 95, 100]).round(2), [(round(dy[i], 1), XZ[i].round().tolist()) for i in np.argsort(-np.abs(dy))[:400:40]])
# ---- heights along the train paths: nearest track at the old height
dp, dn = [], []
for a, b, l, *_ in seg:
    for f in np.linspace(0, 1, max(2, int(l / 1.5) + 1)): dp.append([XZ[a][0] * (1 - f) + XZ[b][0] * f, old[a] * (1 - f) + old[b] * f, XZ[a][1] * (1 - f) + XZ[b][1] * f]); dn.append(dy[a] * (1 - f) + dy[b] * f)
dp, dn = np.array(dp), np.array(dn); T = cKDTree(dp * [1, 2, 1])
def shift(x, yy, z, far=3.): d, i = T.query([x, yy * 2, z]); return float(dn[i]) if d < far else 0.
def bumps(p):
    d = np.concatenate([[0], np.cumsum([math.hypot(a[0] - b[0], a[2] - b[2]) for a, b in zip(p, p[1:])])]); u = np.arange(0, d[-1], 10.); h = np.interp(u, d, [q[1] for q in p]); k = 8
    return np.abs(h[k:-k] - (h[:-2 * k] + h[2 * k:]) / 2)      # how far the track stands off a straight line 160 m long
LF = os.path.join(D, 'linesrc', ids[-1] + '.json'); LL = json.load(open(LF, encoding='utf8'))
def path(r):
    q0 = [q for q in r['pts'] if M['xmin'] - 60 < q[0] < M['xmax'] + 60 and M['zmin'] - 300 < q[2] < M['zmax'] + 10]; b0_ = bumps(q0)
    for q in r['pts']:
        if M['xmin'] - 60 < q[0] < M['xmax'] + 60 and M['zmin'] - 300 < q[2] < M['zmax'] + 10: q[1] = round(q[1] + shift(*q), 2)
    b1 = bumps(q0)
    if r['id'] in ('MAIN_DN', 'MAIN_UP', 'SUB_DN', 'SUB_UP', 'FG_DN', 'FG_UP', 'LOOP'): print(r['id'], 'bumps (m) 90/99/most', np.percentile(b0_, [90, 99, 100]).round(2), '->', np.percentile(b1, [90, 99, 100]).round(2), ' '.join('%.1f' % q[1] for q in q0[::12]))
for r in LL['routes']: path(r)
if '-n' in sys.argv: raise SystemExit
for r in S['routes']:
    for q in r['pts']: q[1] = round(q[1] + shift(*q), 2)
for r in S['rails']:
    for n, q in zip(r['n'], r['p']): q[1] = round(float(y[ix[n]]), 2)
for k in ('signals', 'boards', 'stopmarks', 'railnodes'):
    for q in S[k]:
        q['y'] = round(q['y'] + shift(q['x'], q['y'], q['z'], 9), 2)
        if 'ay' in q: q['ay'] = round(q['ay'] + shift(q['ax'], q['ay'], q['az'], 9), 2)
# ---- the ground beside the tracks
sp, sd, sy = [], [], []
for a, b, l, k, la in seg:
    if k != 'surface': continue
    for f in np.linspace(0, 1, max(2, int(l / 2) + 1)): sp.append(XZ[a] * (1 - f) + XZ[b] * f); sd.append(dy[a] * (1 - f) + dy[b] * f); sy.append(y[a] * (1 - f) + y[b] * f)
gx, gz = np.meshgrid(M['xmin'] + np.arange(NX) * C, M['zmin'] + np.arange(NZ) * C); d, i = cKDTree(np.array(sp)).query(np.stack([gx, gz], -1).reshape(-1, 2), distance_upper_bound=18); ok = np.isfinite(d); ds = np.zeros(d.shape); yy = np.zeros(d.shape); ds[ok] = np.array(sd)[i[ok]]; yy[ok] = np.array(sy)[i[ok]]
d, ds, yy = [q.reshape(H.shape) for q in (d, ds, yy)]; f = np.clip((16 - np.where(np.isfinite(d), d, 99)) / 8, 0, 1); f = f * f * (3 - 2 * f); lev_ = np.abs(H - (yy - ds)) < 3.5
A = np.where(lev_, ds * f, 0); B = np.round((H + A) * 10) / 10; B = np.where(d < 5.2, np.minimum(B, np.floor((yy - .4) * 10) / 10), B); 
keep = np.zeros(H.shape, bool)      # the ground under a building stays, but for the strip the track needs
for b in S['buildings']:
    p = b['p']; i0, i1 = [int((v - M['xmin']) // C) for v in (min(q[0] for q in p) - 4, max(q[0] for q in p) + 9)]; j0, j1 = [int((v - M['zmin']) // C) for v in (min(q[1] for q in p) - 4, max(q[1] for q in p) + 9)]
    if i0 < 0 or j0 < 0 or i1 >= NX or j1 >= NZ or not (np.abs(B - H)[j0:j1, i0:i1] > .05).any(): continue
    for j in range(j0, j1):
        for i in range(i0, i1):
            x, z = M['xmin'] + i * C, M['zmin'] + j * C
            if not keep[j, i] and (inside(x, z, p) or segd(x, z, p) < 4): keep[j, i] = True
B = np.where(keep & (d >= 6), H, B)
H_ = H; nb = 0
for b in S['buildings']:
    if len(b['p']) < 3: continue
    p = b['p'][:-1] if b['p'][0] == b['p'][-1] else b['p']; H = H_; h0 = np.mean([sm(*q) for q in p]); H = B; h1 = np.mean([sm(*q) for q in p]); e = h0 - h1
    if b.get('c') == 'train_station':
        u = [(old[s[0]] * (1 - f) + old[s[1]] * f, y[s[0]] * (1 - f) + y[s[1]] * f) for s in seg for f in np.linspace(0, 1, max(2, int(s[2] / 3))) if inside(*(XZ[s[0]] * (1 - f) + XZ[s[1]] * f), p)]
        if u: e = max(q[0] for q in u) - max(q[1] for q in u); print('station building', b['n'] if 'n' in b else '', round(e, 2))
    if abs(e) > .12: b['up'] = round(float(e), 2); nb += 1
H = H_; print('buildings held at their old level', nb)
print('ground moved', np.percentile(np.abs(B - H)[np.abs(B - H) > .05], [50, 95, 100]).round(2), int((np.abs(B - H) > .05).sum()))
enc = lambda a: base64.b64encode(np.round(a * 10).astype('<i2').tobytes()).decode(); S['height0'] = enc(grid('height0') + B - H); S['height'] = enc(B); M['eventracks'] = 1
json.dump(S, open(F, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False); json.dump(LL, open(LF, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False); print('written')
