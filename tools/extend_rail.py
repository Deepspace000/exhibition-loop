"""Adds the railway beside Grey Street: the four tracks from the Melbourne Street bridge to the cutting under Vulture Street, South Brisbane and South Bank stations, and the part of the train routes, signals and boards that runs over them.
Run after extend_tip.py and before road_levels.py: python tools/extend_rail.py . Heights come from the laser survey; road_levels.py then joins them to the rest."""
import json, math, os, numpy as np
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); F = os.path.join(D, 'scene.base.json'); S = json.load(open(F, encoding='utf8')); M = S['meta']
xy = lambda c: ((c['lon'] - 153.027) * 98782.386, -(c['lat'] + 27.455) * 110750.0); r2 = lambda v: round(float(v), 2); r1 = lambda v: round(float(v), 1)
E = json.load(open(os.path.join(D, 'tip', 'rail.json'), encoding='utf8'))['elements']; WAY = {e['id']: e for e in E if e['type'] == 'way'}; TAG = {e['id']: e.get('tags', {}) for e in E if e['type'] == 'node'}
LID = np.load(os.path.join(D, 'streets', 'lidar.npy'))
def lid(x, z): j, i = int(round((x - M['xmin']) / 1.25)), int(round((z - M['zmin']) / 1.25)); return float(np.nanmedian(LID[i - 1:i + 2, j - 1:j + 2]))
END = 3108.0      # the track stops at the edge of the map
JOIN = {n: q for r in S['rails'] for n, q in zip(r['n'], r['p'])}      # points of the railway that is already there
have = {r['id'] for r in S['rails']}; PX = {}
DN = [144849532, 1322803483, 144846609, 144846489, 144846327, 144846287, 144357999, 144357783, 144357705, 144057142, 423062910, 507293985, 144057139]
UP = [144849609, 144849533, 1322803482, 144849531, 144846329, 144357889, 144357809, 144357798, 144357715, 144057486, 144057256, 507293982, 423062911]
def chain(ws):
    ids, pt = [], []
    for w in ws:
        n, g = WAY[w]['nodes'], [xy(c) for c in WAY[w]['geometry']]
        if not ids and n[0] not in JOIN or ids and n[0] != ids[-1]: n, g = n[::-1], g[::-1]
        assert not ids or n[0] == ids[-1], w
        k = 1 if ids else 0; ids += n[k:]; pt += g[k:]
    return ids, pt
main = chain(DN)[1]; acc = [0.]
for a, b in zip(main, main[1:]): acc.append(acc[-1] + math.dist(a, b))
def along(x, z):
    best = (1e9, 0)
    for a, b, s in zip(main, main[1:], acc):
        dx, dz = b[0] - a[0], b[1] - a[1]; l = dx * dx + dz * dz; t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)); best = min(best, (math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), s + t * math.sqrt(l)))
    return best[1]
BR = [(0, 14), (232, 671), (857, 894)]      # Melbourne Street, the viaduct behind the Convention Centre, Tribune Street
TAB = [(0, 9.2), (14, 9.6), (40, 9.9), (231, 9.9), (672, 11.5), (760, 12.6), (859, 13.7), (893, 14.0), (938, 15.0), (1031, 16.1), (1130, 16.7)]
yat = lambda s: float(np.interp(s, [q[0] for q in TAB], [q[1] for q in TAB]))
def dens(ids, pt, step):      # points no more than `step` apart, cut off at the edge of the map
    I, P = [], []
    for k in range(len(ids)):
        if k:
            a, b = pt[k - 1], pt[k]; l = math.dist(a, b); m = max(1, math.ceil(l / step)); lo, hi = sorted((ids[k - 1], ids[k]))
            for j in range(1, m):
                q = (a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m)
                if q[1] <= END: I.append(f'{lo}x{hi}x{j if ids[k - 1] == lo else m - j}'); P.append(q)
                elif P and P[-1][1] < END - .5: f = (END - P[-1][1]) / (q[1] - P[-1][1]); P.append((P[-1][0] + (q[0] - P[-1][0]) * f, END)); I.append(f'{lo}x{hi}xend'); return I, P
        if pt[k][1] > END: return I, P
        I.append(ids[k]); P.append(pt[k])
    return I, P
num = {}
def nn(i):      # every point needs a number in the list of rails
    if not isinstance(i, str): return i
    return num.setdefault(i, 8800000000000 + len(num))
H = {}
def height(i, p):
    if i in JOIN: return JOIN[i][1]
    return H.setdefault(i, r2(yat(along(*p))))
new = 0
for w, e in WAY.items():
    t = e.get('tags', {}); g = [xy(c) for c in e.get('geometry', []) if c]
    if t.get('railway') != 'rail' or w in have or not g or max(q[1] for q in g) < 2139 or max(q[0] for q in g) > -290 and min(q[1] for q in g) < 2139 or min(q[1] for q in g) > END: continue
    if min(q[0] for q in g) > -200: continue
    n = e['nodes']; assert len(n) == len(g)
    if g[0][1] > g[-1][1]: n, g = n[::-1], g[::-1]
    I, P = dens(n, g, 12)
    if len(P) < 2: continue
    kind = lambda a, b: 'bridge' if any(lo <= along((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) < hi for lo, hi in BR) else 'surface'
    ks = [kind(a, b) for a, b in zip(P, P[1:])]; k = 0
    while k < len(ks):
        j = k
        while j + 1 < len(ks) and ks[j + 1] == ks[k]: j += 1
        S['rails'].append(dict(id=w, n=[nn(i) for i in I[k:j + 2]], name=t.get('name', ''), kind=ks[k], layer=1 if ks[k] == 'bridge' else 0, service=t.get('service', ''), ms=int(t.get('maxspeed', 0) or 0), elec=t.get('electrified') != 'no', p=[[r2(p[0]), height(i, p), r2(p[1])] for i, p in zip(I[k:j + 2], P[k:j + 2])])); k = j + 1; new += 1
print('rails', new)
for i, t in TAG.items():
    if t.get('railway') == 'switch':
        x, z = xy(next(e for e in E if e['id'] == i and e['type'] == 'node'))
        if 2139 < z < END and x < -290 and i not in {q['id'] for q in S['railnodes']}: S['railnodes'].append(dict(id=i, r='switch', x=r2(x), z=r2(z), y=r2(yat(along(x, z))), name='', ref='', t={}))
for i, n, x, z in [(6955094203, 'South Brisbane', -830, 2236), (1576419660, 'South Bank', -396, 2983)]: S['railnodes'].append(dict(id=i, r='station', x=x, z=z, y=r2(yat(along(x, z))), name=n, ref='', t={}))
PL = {}
for w, st, ref in [(510046445, 'South Brisbane', '1'), (1204044596, 'South Brisbane', '2'), (510036072, 'South Brisbane', '3'), (510062674, 'South Bank', '1'), (1204044592, 'South Bank', '2'), (1204044591, 'South Bank', '3')]:
    p = [xy(c) for c in WAY[w]['geometry']]; cx, cz = sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p); PL[st, ref] = p
    S['platforms'].append(dict(ref=ref, name=f'{st} station, platform {ref}', layer=0, y=r2(yat(along(cx, cz))), p=[[r2(a), r2(b)] for a, b in p]))
# ---- the train routes
CODE = {'South Brisbane': 'SBE', 'South Bank': 'SBK'}; LEN = 146.2; seen = {}; marks = set()
def extend(rid, ws, down):
    R = next(r for r in S['routes'] if r['id'] == rid); I, P = dens(*chain(ws), 16); Y = [height(i, p) for i, p in zip(I, P)]
    if down: I, P, Y = I[::-1], P[::-1], Y[::-1]
    j = 0 if down else -1; assert str(I[-1 if down else 0]) == R['nid'][j], (I[-1 if down else 0], R['nid'][j])
    pts = [[r2(p[0]), y, r2(p[1])] for p, y in zip(P, Y)]; nid = [str(i) for i in I]; d = [0.]
    for a, b in zip(pts, pts[1:]): d.append(d[-1] + math.hypot(b[0] - a[0], b[2] - a[2]))
    old = [0.]
    for a, b in zip(R['pts'], R['pts'][1:]): old.append(old[-1] + math.hypot(b[0] - a[0], b[2] - a[2]))
    L0 = 0 if down else old[-1]; k0 = 0 if down else len(old) - 1; stops, sg = [], []
    def at(x): k = min(len(d) - 2, max(0, int(np.searchsorted(d, x)) - 1)); f = (x - d[k]) / (d[k + 1] - d[k]); a, b = pts[k], pts[k + 1]; l = d[k + 1] - d[k]; return [a[c] + (b[c] - a[c]) * f for c in range(3)], ((b[0] - a[0]) / l, (b[2] - a[2]) / l)
    for st, ref in ([('South Bank', '2'), ('South Brisbane', '2')] if down else [('South Brisbane', '1'), ('South Bank', '1')]):
        q = PL[st, ref]; s = [min(zip([math.hypot(p[0] - a, p[2] - b) for p in pts], d))[1] for a, b in q]; s0, s1 = min(s), max(s); x = min(max((s0 + s1) / 2 + LEN / 2, s0 + LEN + 1), s1 - 2) if s1 - s0 > LEN + 3 else (s0 + s1 + LEN) / 2
        stops.append(dict(st=CODE[st], name=st, plat=ref, d0=r1(s0 + L0), d1=r1(s1 + L0), d=r1(x + L0))); p, h = at(x); print('  ', rid, st, ref, 'platform', round(s1 - s0), 'stop', round(x))
        if (st, ref) not in marks: marks.add((st, ref)); S['stopmarks'].append(dict(x=r2(p[0]), y=r2(p[1]), z=r2(p[2]), hx=round(h[0], 3), hz=round(h[1], 3), t='6'))
    def sig(x, ctl, name):
        k = min(range(1, len(d) - 1), key=lambda k: abs(d[k] - x) + (99 if ctl == 2 and d[k] < x else 0)); key = (nid[k - 1], nid[k])
        if key not in seen: p = pts[k]; _, h = at(d[k] - .5); a = at(max(0, d[k] - 80))[0]; seen[key] = len(S['signals']); S['signals'].append(dict(name=name, x=p[0], y=p[1], z=p[2], hx=round(h[0], 3), hz=round(h[1], 3), ctl=1 if ctl else 0, real=0, tun=0, ax=r2(a[0]), ay=r2(a[1]), az=r2(a[2])))
        sg.append([k + k0, seen[key]])
    a, b = [(q['d'] - L0, q['d0'] - L0) for q in stops]
    if down: sig(20, 0, 'CM033'); sig(a[0] + 10, 2, 'CM031'); sig((a[0] + b[1]) / 2, 0, 'CM027'); sig(b[1] - 30, 1, 'CM023')      # the signal already near the Melbourne Street bridge lets trains out of South Brisbane
    else: sig(a[0] + 10, 2, 'CM018'); sig((a[0] + b[1]) / 2 - 60, 0, 'CM022'); sig(b[1] - 30, 1, 'CM026'); sig(b[0] + 10, 2, 'CM030')
    n = len(pts) - 1; ms = [60] * n; tun = [0] * n
    if down:
        R['pts'] = pts[:-1] + R['pts']; R['nid'] = nid[:-1] + R['nid']; R['ms'] = ms + R['ms']; R['tun'] = tun + R['tun']
        for q in R['stops']:
            for c in ('d0', 'd1', 'd', 'd_old'):
                if c in q: q[c] = r1(q[c] + d[-1])
        R['sigs'] = sorted(sg) + [[k + n, s] for k, s in R['sigs']]; R['stops'] = stops + R['stops']
    else: R['pts'] += pts[1:]; R['nid'] += nid[1:]; R['ms'] += ms; R['tun'] += tun; R['sigs'] += sorted(sg); R['stops'] += stops
    R['len'] = r1(old[-1] + d[-1]); print(rid, 'now', R['len'], 'm,', [q['st'] for q in R['stops']], len(R['pts']), len(R['ms']))
for r in ('MAIN_DN', 'FG_DN'): extend(r, DN, True)
for r in ('MAIN_UP', 'FG_UP'): extend(r, UP, False)
json.dump(S, open(F, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
