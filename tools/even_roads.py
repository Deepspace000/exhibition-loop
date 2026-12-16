"""Makes every street, ramp and bridge of the whole map even, all sections together: one smooth height along each street, carried across the joints
between two pieces of road, with the room over and under the railway kept. Then the ground is laid to the streets.
Reads data/linesrc/*.json (_scene.json is the city) and writes data/even/<id>.json (new heights, read by tools/pack_lines.py) and data/scene.json.
python tools/even_roads.py [section ...]   (no names: everything in src/lines.js)"""
import json, base64, math, os, re, sys, time, collections, numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import cg
from scipy.spatial import cKDTree
from rough import at, resample, line, FOOT
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); SRC = os.path.join(ROOT, 'data', 'linesrc'); OUT = os.path.join(ROOT, 'data', 'even'); os.makedirs(OUT, exist_ok=True)
RANK = dict(motorway=9, trunk=8, primary=7, secondary=6, tertiary=5, busway=5, residential=3, unclassified=3, service=2); lift = lambda k: .218 + RANK.get(k, 1) * .035
EVEN = 2500.; STEP = 5.; T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:5.0f} s', *a, flush=True)
J = open(os.path.join(ROOT, 'src', 'lines.js'), encoding='utf8').read(); IDS = sys.argv[1:] or ['_scene'] + re.findall(r"'([a-z0-9]+)'", re.search(r'LINES = \[(.*?)\]', J).group(1))
SEC = []
for n in IDS:
    L = json.load(open(os.path.join(SRC, n + '.json'), encoding='utf8')); m = L['meta']; g = lambda k: np.frombuffer(base64.b64decode(L[k]), '<i2').astype(float).reshape(m['nz'], m['nx']) / 10
    s = dict(id=n, m=m, H=g('height'), H0=g('height0'), R=L['roads'], rails=L['rails'], L=L if n == '_scene' else None); SEC.append(s)
say('read', len(SEC), 'sections')
RINGS = json.load(open(os.path.join(ROOT, 'bardon', 'place.json')))['mask']
# ---------------------------------------------------------------- the railway as points
rp, rk = [], []
for s in SEC:
    for r in s['rails']:
        for a, b in zip(r['p'], r['p'][1:]):
            n = max(1, math.ceil(math.dist((a[0], a[2]), (b[0], b[2])) / 3))
            for k in range(n + 1): rp.append([a[i] + (b[i] - a[i]) * k / n for i in range(3)]); rk.append({'bridge': 1, 'tunnel': 2}.get(r.get('kind'), 0))
rp = np.array(rp); rk = np.array(rk); RT = [cKDTree(rp[rk == k][:, [0, 2]]) if (rk == k).any() else None for k in (0, 1)]; RY = [rp[rk == k][:, 1] for k in (0, 1)]
# ---------------------------------------------------------------- every street in pieces of 5 m; ends that meet share one point
ix, P, obs, ROAD = {}, [], collections.defaultdict(list), []
def node(x, z):
    k = (round(float(x), 1), round(float(z), 1))
    if k not in ix: ix[k] = len(P); P.append((float(x), float(z)))
    return ix[k]
for si, s in enumerate(SEC):
    for ri, r in enumerate(s['R']):
        foot = r['k'] in FOOT; br = bool(r.get('br')); fix = bool(r.get('hy') or r.get('ye') and s['id'] == '_scene' or r.get('tn'))
        if len(r['p']) < 2 or r.get('layer', 0) < 0 and not r.get('tn') or foot and not (br or r.get('vy')): continue
        q = resample(r['p']); m = s['m']; own = br or bool(r.get('vy')) or bool(r.get('tn')); t = np.gradient(q, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-9)[:, None]; N = np.c_[-t[:, 1], t[:, 0]] * r['w'] / 2
        y = line(r, q, s['H0'], m) if own else None
        if br: y = np.maximum(y, at(s['H'], m, *q.T)) + .5 - lift(r['k'])
        elif r.get('tn'): pass
        else:
            e = [at(s['H'], m, *(q + f * N).T) for f in (-1, -.5, 0, .5, 1)]; g_ = np.median(e, axis=0); y = np.maximum(y, np.minimum(g_, y + 1)) if own else g_
        w = [node(*c) for c in q]
        if len(set(w)) < 2: continue
        for n, v in zip(w, y): obs[n].append((v, 2 if fix else 1 if own else 0))
        ROAD.append(dict(s=si, i=ri, w=w, hw=r['w'] / 2, t='foot' if foot and not br else 'footbr' if foot else 'fix' if fix else 'br' if br else 'own' if own else 'ground', tn=bool(r.get('tn')), n=r.get('n', '')))
P = np.array(P); N = len(P); g = np.zeros(N); W = np.ones(N); say('streets', len(ROAD), 'points', N)
for n, q in obs.items():
    f = [v for v, k in q if k == 2]; gr = [v for v, k in q if k == 0]
    if f: g[n] = f[0]; W[n] = 1e4
    elif gr: g[n] = np.median(gr); W[n] = 1.
    else: g[n] = np.median([v for v, k in q]); W[n] = .5
g0 = g.copy(); typ = np.zeros(N, int); hwN = np.zeros(N); kind = np.array([''] * N, dtype=object)
for r in ROAD:
    for n in r['w']: hwN[n] = max(hwN[n], r['hw']); kind[n] = r['t'] if kind[n] in ('', r['t']) else 'mix'
# ---------------------------------------------------------------- even along each street, and across every joint where the street goes straight on
I, K, V = [], [], []
def bend(a, n, b, w):
    la, lb = max(1.5, math.dist(P[a], P[n])), max(1.5, math.dist(P[n], P[b])); c = (STEP / la, -STEP / la - STEP / lb, STEP / lb)
    for i, x in zip((a, n, b), c):
        for j, y in zip((a, n, b), c): I.append(i); K.append(j); V.append(w * x * y)
ends = collections.defaultdict(list)
for k, r in enumerate(ROAD):
    w = r['w']; ev = EVEN if r['t'] not in ('foot', 'footbr') else EVEN / 4
    for a, n, b in zip(w, w[1:], w[2:]):
        if len({a, n, b}) == 3: bend(a, n, b, ev)
    if w[0] != w[1]: ends[w[0]].append((w[1], k))
    if w[-1] != w[-2]: ends[w[-1]].append((w[-2], k))
nj = 0
for n, q in ends.items():
    for i in range(len(q)):
        for j in range(i):
            (a, k), (b, l) = q[i], q[j]
            if a == b: continue
            u, v = P[a] - P[n], P[b] - P[n]; c = float(u @ v) / (math.hypot(*u) * math.hypot(*v) + 1e-9)
            if c < -.8: bend(a, n, b, EVEN * (.5 if ROAD[k]['t'].startswith('foot') or ROAD[l]['t'].startswith('foot') else 1)); nj += 1
say('joints carried through', nj)
# ---------------------------------------------------------------- streets side by side, and the footpaths of a bridge, keep the same level
veh = np.array([not str(k).startswith('foot') for k in kind]); T = cKDTree(P); pr = T.query_pairs(13, output_type='ndarray'); d = np.hypot(*(P[pr[:, 0]] - P[pr[:, 1]]).T); a, b = pr.T; both = veh[a] & veh[b]; one = veh[a] ^ veh[b]
ok = (np.abs(g0[a] - g0[b]) < 1.2) & (both & (d < (hwN[a] + hwN[b]) * .9) & (d > 2.2) & (d < 11) | one & (d < hwN[a] + hwN[b] + 2.5)) & ~((W[a] > 10) & (W[b] > 10)); a, b = a[ok], b[ok]; wp = np.where(both[ok], .6, 8.) / np.maximum(1, d[ok] / 3)
I = np.r_[I, a, b, a, b]; K = np.r_[K, a, b, b, a]; V = np.r_[V, wp, wp, -wp, -wp]; BASE = coo_matrix((V, (I.astype(int), K.astype(int))), shape=(N, N)).tocsr(); say('side by side', len(a))
# ---------------------------------------------------------------- limits: room over and under the railway and other streets
lo, hi = np.full(N, -1e9), np.full(N, 1e9); d0, i0 = RT[0].query(P); y0 = RY[0][i0]; over = (d0 < 4.5) & (g0 > y0 + 3); lo[over] = np.minimum(g0, y0 + 6.5)[over]; level = (d0 < 2.6) & (np.abs(g0 - y0) < 1.3); W[level & (W < 60)] = 60.
if RT[1] is not None:
    d1, i1 = RT[1].query(P); y1 = RY[1][i1]; over1 = (d1 < 4.5) & (g0 > y1 + 3); lo[over1] = np.maximum(lo, np.minimum(g0, y1 + 6.5))[over1]; und = (d1 < hwN + 4) & (g0 < y1 - 2.5); hi[und] = np.maximum(g0, y1 - 5.2)[und]; wild = (d1 < hwN + 6) & (np.abs(g0 - y1) <= 2.5) & (W < 10); W[wild] = 1e-3      # a bank read as the street under a railway bridge does not count
far = (d < 7.5) & (np.abs(g0[pr[:, 0]] - g0[pr[:, 1]]) > 3); a, b = pr[far].T; up, dn = np.where(g0[a] > g0[b], a, b), np.where(g0[a] > g0[b], b, a); np.maximum.at(lo, up, np.minimum(g0[up], g0[dn] + 5.4)); np.minimum.at(hi, dn, np.maximum(g0[dn], g0[up] - 5.4))
say('points over', int((lo > -1e8).sum()), 'under', int((hi < 1e8).sum()))
def solve(y, rounds):
    W = free.copy(); G = g0.copy()
    for rnd in range(rounds):
        A = BASE + diags(W); M_ = diags(1 / A.diagonal()); y, info = cg(A, W * G, x0=y, rtol=1e-6, maxiter=2500, M=M_); e = y - g0
        W = np.where(free < 10, free / (1 + (e / .8) ** 2), free); far = np.abs(e) > 2.5; W = np.where(far & (free < 10) & (rnd > 1) & ~np.isin(kind, ['br', 'footbr']) & (free > .01), np.maximum(W, .2), W); G = g0.copy()      # one wrong height does not pull the street out of line
        l, h = y < lo + .02, y > hi - .02; W[l & (free < 1e3)] = 200; G[l] = np.maximum(lo, g0 * 0 + lo)[l]; W[h & ~l & (free < 1e3)] = 200; G[h & ~l] = hi[h & ~l]
        say('round', rnd, 'info', info, 'moved 50/90/99/most', np.percentile(np.abs(e), [50, 90, 99, 100]).round(2), 'limits', int(l.sum()), int(h.sum()))
    return y
free = W.copy(); Y = solve(g0.copy(), 7)
# ---------------------------------------------------------------- the ground
def keep(s):
    from PIL import Image, ImageDraw
    from scipy.ndimage import distance_transform_edt as edt
    m, H = s['m'], s['H']; C = m['cell']; K_ = np.clip((1.1 - H) / .5, 0, 1); X = m['xmin'] + np.arange(m['nx']) * C; Z = m['zmin'] + np.arange(m['nz']) * C; gx, gz = np.meshgrid(X, Z); q = np.c_[gx.ravel(), gz.ravel()]
    d, i_ = RT[0].query(q, distance_upper_bound=9); s['ry'] = np.r_[RY[0], -99][i_].reshape(H.shape); K_ = np.maximum(K_, np.clip((8.5 - d.reshape(H.shape)) / 3, 0, 1)); s['rd'] = d.reshape(H.shape)
    tn = [P[n] for r in ROAD if r['tn'] for n in (r['w'][0], r['w'][-1])]
    if tn: d, _ = cKDTree(np.array(tn)).query(q, distance_upper_bound=45); K_ = np.maximum(K_, np.clip((45 - d.reshape(H.shape)) / 20, 0, 1))
    im = Image.new('1', (m['nx'], m['nz'])); dr = ImageDraw.Draw(im)
    for r in RINGS: dr.polygon([((p[0] - m['xmin']) / C, (p[1] - m['zmin']) / C) for p in r], fill=1)
    k = np.array(im); s['ring'] = k; return np.maximum(K_, np.clip(1 - edt(~k) * C / 20, 0, 1)) if k.any() else K_
SIDE, EASE = 4.5, 9.
for s in SEC: s['K'] = keep(s)
def lay():
    sk = []
    for r in ROAD:
        if r['tn'] or r['t'] in ('footbr', 'foot'): continue
        code = {'ground': 0, 'own': 1, 'br': 2, 'fix': 3}[r['t']]
        for a, b in zip(r['w'], r['w'][1:]):
            if a != b: sk.append((*P[a], *P[b], Y[a], Y[b], r['hw'], code))
    sk = np.array(sk); 
    for s in SEC:
        m, H, C = s['m'], s['H'].copy(), s['m']['cell']; Hb = H.copy(); K_ = s['K']; x0, z0 = m['xmin'], m['zmin']; num, den = np.zeros_like(H), np.zeros_like(H); best = np.full_like(H, 1e9); who = np.full(H.shape, -1); yb = np.zeros_like(H); top = np.full_like(H, 1e9)
        c = (np.minimum(sk[:, 0], sk[:, 2]) > x0 - 25) & (np.maximum(sk[:, 0], sk[:, 2]) < x0 + m['nx'] * C + 25) & (np.minimum(sk[:, 1], sk[:, 3]) > z0 - 25) & (np.maximum(sk[:, 1], sk[:, 3]) < z0 + m['nz'] * C + 25)
        for ax, az, bx, bz, ya, yb_, hw, code in sk[c]:
            R_ = hw + SIDE + EASE; i0 = max(0, int((min(ax, bx) - R_ - x0) / C)); i1 = min(m['nx'], int((max(ax, bx) + R_ - x0) / C) + 2); j0 = max(0, int((min(az, bz) - R_ - z0) / C)); j1 = min(m['nz'], int((max(az, bz) + R_ - z0) / C) + 2)
            if i0 >= i1 or j0 >= j1: continue
            gx = x0 + np.arange(i0, i1) * C; gz = (z0 + np.arange(j0, j1) * C)[:, None]; dx, dz = bx - ax, bz - az; t = np.clip(((gx - ax) * dx + (gz - az) * dz) / (dx * dx + dz * dz), 0, 1); dd = np.hypot(gx - ax - t * dx, gz - az - t * dz); e = np.maximum(dd - hw, 0); v = ya + (yb_ - ya) * t; sl = (slice(j0, j1), slice(i0, i1))
            if code < 2: q = 1 / (.6 + e + dd * .15) ** 5 * (dd < R_); num[sl] += q * v; den[sl] += q
            top[sl] = np.minimum(top[sl], np.where(dd < hw + C * .74, v - (.72 if code == 2 else .02), 1e9))
            n_ = e + dd * .02 < best[sl]; best[sl] = np.where(n_, e + dd * .02, best[sl]); who[sl] = np.where(n_, code, who[sl]); yb[sl] = np.where(n_, v, yb[sl])
        t = np.where(den > 0, num / np.maximum(den, 1e-30), H); f = np.clip(1 - np.maximum(best - SIDE, 0) / EASE, 0, 1); f = f * f * (3 - 2 * f) * (1 - K_); dif = t - H; near = np.clip((7.5 - best) / 3, 0, 1)
        gr = (who == 0) & (den > 0); H = np.where(gr, H + np.where(np.abs(dif) > 6, 0, np.clip(dif, -3, 3) * (1 - near) + np.clip(dif, -6, 6) * near) * f, H)
        ow = (who == 1) & (den > 0); H = np.where(ow, H + np.where(dif > 0, np.where(dif < 1.2, dif, 0), np.where(dif > -6, dif, 0)) * f, H)      # a ramp: low ground beside it stays (a wall), high ground is dug away
        cap = yb - np.where(who == 2, .75, .04) + np.maximum(best - 1.5, 0) * .7; dig = (who >= 1) & (best < (5 if C < 9 else 8)) & (H > cap) & (H < cap + 5) & (s['rd'] > 4.4) & (K_ < .999); H = np.where(dig, cap, H); H = np.where((H > top) & (H < top + 9) & ((s['rd'] > 3.4) | (s['ry'] > top + 2.6)) & ~s['ring'], top, H)      # nothing stands up through a street
        s['Hn'] = H; mv = np.abs(H - Hb); say(s['id'], 'ground moved, points', int((mv > .05).sum()), '50/90/99/most', np.percentile(mv[mv > .05], [50, 90, 99, 100]).round(2) if (mv > .05).any() else 0); s['H0n'] = s['H0'] + H - Hb
def stuck():      # points where the ground beside the railway cannot be dug away and still stands above the street
    up = np.zeros(N)
    for r in ROAD:
        if r['t'] not in ('ground', 'own', 'br'): continue
        q = P[r['w']]; t = np.gradient(q, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-9)[:, None]; N_ = np.c_[-t[:, 1], t[:, 0]] * r['hw']; s = SEC[r['s']]; e = np.max([at(s['Hn'], s['m'], *(q + f * N_).T) for f in (-1, 0, 1)], axis=0) - Y[r['w']]; e = np.where((e > .06) & (e < 3), e, 0); np.maximum.at(up, r['w'], e)
    return up
lay()
for again in range(2):
    u = stuck(); say('points the ground stands over', int((u > 0).sum())); lo = np.where(u > 0, np.maximum(lo, Y + u), lo); hi = np.where(u > 0, 1e9, hi); Y = solve(Y, 5); lay()
# ---------------------------------------------------------------- which streets lie on the ground and which need a height of their own
def thin(q, y):      # leaves out the points that a straight line through the others gives anyway
    k = [0]; i = 0
    while i < len(q) - 1:
        j = i + 1
        while j + 1 < len(q) and j + 1 - i < 12:
            c = q[i:j + 2]; d = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]; L_ = d[-1] or 1; u = d / L_; e = np.hypot(*(c - c[0] - (c[-1] - c[0]) * u[:, None]).T).max(); yv = y[i:j + 2]
            if e > .06 or np.abs(yv - yv[0] - (yv[-1] - yv[0]) * u).max() > .006: break
            j += 1
        k.append(j); i = j
    return k
res = collections.defaultdict(dict); cnt = collections.Counter()
for r in ROAD:
    s = SEC[r['s']]; o = s['R'][r['i']]
    if r['t'] == 'fix': continue
    q = np.array(P[r['w']]); yy = Y[r['w']]; m = s['m']; pq = resample(o['p']); same = len(pq) == len(q)
    if r['t'] in ('ground', 'own'):
        t = np.gradient(q, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-9)[:, None]; N_ = np.c_[-t[:, 1], t[:, 0]] * r['hw']; e = np.array([at(s['Hn'], m, *(q + f * N_).T) for f in (-1, -.5, 0, .5, 1)]); g_ = np.maximum(e[0], e[4]); bad = np.abs(e - yy).max(0)
        if bad.max() < .13:      # it lies on the ground
            if 'vy' in o: k = thin(q, yy * 0); res[r['s']][r['i']] = dict(p=q[k].round(1).tolist(), vy=None)
            cnt['on the ground'] += 1; continue
    k = thin(q, yy); v = yy + (lift(o['k']) - .5 if o.get('br') else 0); res[r['s']][r['i']] = dict(p=q[k].round(2).tolist(), vy=v[k].round(2).tolist()); cnt[r['t'] + ' own height'] += 1
say(dict(cnt)); enc = lambda a: base64.b64encode(np.round(a * 100).clip(-32000, 32000).astype('<i2').tobytes()).decode()
for si, s in enumerate(SEC):
    E = dict(nx=s['m']['nx'], nz=s['m']['nz'], roads=len(s['R']), hs=100, height=enc(s['Hn']), height0=enc(s['H0n']), put={str(k): v for k, v in res[si].items()})
    if s['L'] is None: json.dump(E, open(os.path.join(OUT, s['id'] + '.json'), 'w'), separators=(',', ':')); continue
    L = s['L']; L['meta']['hs'] = 100; L['height'], L['height0'] = E['height'], E['height0']
    for k, v in res[si].items():
        r = L['roads'][k]; r['p'] = v['p']; r.pop('vy', None); r.pop('ye', None)
        if v['vy']:
            r['vy'] = v['vy']
            if r.get('hy'): r['hy'] = v['vy']      # one height for each point
    json.dump(L, open(os.path.join(ROOT, 'data', 'scene.json' if len(sys.argv) < 2 else 'linesrc/_scene_try.json'), 'w', encoding='utf8', newline='\n'), separators=(',', ':'), ensure_ascii=False)
say('written')
