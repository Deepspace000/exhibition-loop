"""The real comings and goings at Brisbane Airport over one weekday and one weekend day, from adsb.lol history (ODbL): python tools/make_planes.py <weekday.jsonl> <weekend.jsonl>   writes data/planes.json
Each line of the input is one aircraft (see the recipe in the project notes). No registration, flight number or owner is kept: only the kind of aircraft, a colour scheme and the movement.
For every aircraft: moves (arrival, taxi, push back, departure) and the times it stands parked. Positions on the ground are drawn on to the painted lines of data/airfield.json."""
import json, math, sys, os, base64, collections, numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d, median_filter
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..', 'data'); F = json.load(open(os.path.join(D, 'airfield.json'))); PT = np.array(F['pt'])
KIND = dict(B738='B738', B38M='B738', B737='B738', B734='B738', B733='B738', A320='A320', A20N='A320', A319='A320', A21N='A21N', A321='A21N', B752='A21N', E190='E190', E195='E190', E290='E190', E295='E190', BCS1='E190', BCS3='E190', F70='E190', F100='E190', CRJ9='E190',
            DH8D='DH8D', DH8C='DH8D', AT72='DH8D', AT76='DH8D', AT75='DH8D', SF34='DH8D', A333='A333', A332='A333', A339='A333', A306='A333', B789='B789', B788='B789', B78X='B789', A359='A359', A35K='A359', B77W='B77W', B772='B77W', B77L='B77W', B744='B77W', B748='B77W', A388='A388', B763='A333')
SCALE = dict(SF34=.62, AT72=.84, AT76=.84, AT75=.84, DH8C=.8, F70=.86, E190=1, BCS1=1, BCS3=1.06, B763=.86, A306=.85)
WB = dict(B738=15.57, A320=12.9, A21N=16.89, E190=13.82, DH8D=13.83, A333=27.2, B789=26.8, A359=28.5, B77W=32.07, A388=30.09); SIZE = dict(B738=39.5, A320=37.6, A21N=44.5, E190=36.2, DH8D=32.8, A333=63.7, B789=62.8, A359=66.8, B77W=73.9, A388=72.7)
X = lambda la, lo: ((lo - 153.027) * 98782.386, -(la + 27.455) * 110750.0)
ss = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(v, float) - a) / (b - a), 0, 1))
# painted lines every 2 m, with their direction
LP, LD = [], []
for k, _, ids in F['ed']:
    for a, b in zip(PT[ids[:-1]], PT[ids[1:]]):
        n = max(1, int(math.dist(a, b) // 2)); u = (b - a) / (math.dist(a, b) or 1); LP += [a + (b - a) * i / n for i in range(n)]; LD += [u] * n
LP, LD = np.array(LP), np.array(LD); LT = cKDTree(LP); ST = [(s[0], PT[s[1]], np.array(s[2:4]), s[4]) for s in F['stands']]; STT = cKDTree(np.array([s[1] for s in ST]))
RW = [(np.array(r['a']), np.array(r['b']), r['w'], r['n']) for r in F['runways']]
def onrun(x, z, pad=12):
    for i, (a, b, w, _) in enumerate(RW):
        L = math.dist(a, b); u = (b - a) / L; s = (x - a[0]) * u[0] + (z - a[1]) * u[1]; d = abs(-(x - a[0]) * u[1] + (z - a[1]) * u[0])
        if -80 < s < L + 80 and d < w / 2 + pad: return i
    return -1
box = lambda x, z: 6500 < x < 11600 and -12600 < z < -4000
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
_e = [(a, b, math.dist(PT[a], PT[b]) * (1.6 if k == 'r' else 1)) for k, _, ids in F['ed'] for a, b in zip(ids[:-1], ids[1:])]
NET = coo_matrix(([max(e[2], .01) for e in _e], ([e[0] for e in _e], [e[1] for e in _e])), shape=(len(PT), len(PT))).tocsr(); NET = NET.maximum(NET.T); NT = cKDTree(PT); _pre = {}
def route(p, q, worst=1.9):      # along the painted lines from one place to another
    p, q = np.array(p, float), np.array(q, float); dr = math.dist(p, q); best = None
    for b in NT.query_ball_point(q, 60)[:40] or [int(NT.query(q)[1])]:
        pass
    a, b = int(NT.query(p)[1]), int(NT.query(q)[1])
    if b not in _pre: _pre[b] = dijkstra(NET, indices=b, return_predecessors=True)
    d, pr = _pre[b]
    if not np.isfinite(d[a]) or d[a] > worst * dr + 250 or math.dist(PT[a], p) > 70 or math.dist(PT[b], q) > 70: return np.array([p, q])
    o = [p, PT[a]]; n = a
    while n != b: n = pr[n]; o.append(PT[n])
    o.append(q); o = np.array(o)
    # no doubling back at either end
    while len(o) > 3 and (o[1] - o[0]) @ (o[2] - o[1]) < 0 and math.dist(o[0], o[1]) < 70: o = np.delete(o, 1, 0)
    while len(o) > 3 and (o[-1] - o[-2]) @ (o[-2] - o[-3]) < 0 and math.dist(o[-1], o[-2]) < 70: o = np.delete(o, -2, 0)
    return o
def walk(line, step=12):      # points every few metres, with the distance run
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]; u = np.r_[np.arange(0, s[-1], step), s[-1]]; return np.column_stack([np.interp(u, s, line[:, 0]), np.interp(u, s, line[:, 1])]), u
def sharp(line, w=3):      # the sharpest turn over some thirty metres, in radians
    l, _ = walk(line, 10)
    if len(l) < 2 * w + 1: return 0
    a, b = l[w:-w] - l[:-2 * w], l[2 * w:] - l[w:-w]; return float(np.abs(wrap(np.arctan2(a[:, 0], a[:, 1]) - np.arctan2(b[:, 0], b[:, 1]))).max())
def trim(q, goal, end):      # leave out the last (or first) places seen when the way on from there would mean turning on the spot
    P = q[:, 1:3] if end else q[::-1, 1:3]; best = (9, 0, None); run = 0
    for n in range(min(len(P) - 3, 400)):
        if n: run += math.dist(P[-n], P[-n - 1])
        if run > 450: break
        if n % 3: continue
        e = P[len(P) - 1 - n]; r_ = route(e, goal); i = len(P) - 1 - n
        while i > 0 and math.dist(P[i], e) < 35: i -= 1
        v = sharp(np.vstack([P[i], r_]))
        if v < best[0] - .1: best = (v, n, r_)
        if v < 1.75: break
    n = best[1]; return (q[:len(q) - n] if end else q[n:]), best[2]
def row(t, p, v): return [t, p[0], p[1], np.nan, v / .5144, np.nan, 1]
def wrap(a): return (a + np.pi) % (2 * np.pi) - np.pi
def hermite(tk, v, t):      # the same curve the game draws
    return PchipInterpolator(tk, v, axis=0)(t) if len(tk) > 2 else np.stack([np.interp(t, tk, v[:, j]) for j in range(v.shape[1])], 1)
def reduce(t, P, must):      # as few keys as will follow the path closely
    H = np.unwrap(P[:, 3]); V = np.column_stack([P[:, :3], H]); keep = sorted({0, len(t) - 1, *[int(np.argmin(abs(t - m))) for m in must]}); keep = sorted(set(keep) | set(range(0, len(t), 120)))
    tol = np.where(P[:, 2] < 1, .6, np.where(P[:, 2] < 150, 2.5, 12.0)); ty = np.where(P[:, 2] < 1, .05, np.where(P[:, 2] < 150, 1.0, 8.0)); th = np.where(P[:, 2] < 1, .045, .06)
    for _ in range(14):
        W = hermite(t[keep], V[keep], t); e = np.maximum.reduce([np.hypot(W[:, 0] - V[:, 0], W[:, 1] - V[:, 1]) / tol, abs(W[:, 2] - V[:, 2]) / ty, abs(W[:, 3] - V[:, 3]) / th]); add = []
        for a, b in zip(keep, keep[1:]):
            if b - a > 1:
                i = a + 1 + int(e[a + 1:b].argmax())
                if e[i] > 1: add.append(i)
        if not add: break
        keep = sorted(set(keep) | set(add))
    return keep, H
def day(path):
    A = [json.loads(l) for l in open(path)]; allt = [q[0] for a in A for q in a['near']]; t0 = round(min(allt) / 3600) * 3600; t0 = t0 if abs(min(allt) - t0) < 1800 else min(allt); T1 = t0 + 86400
    # what altimeters read on the ground, through the day
    g = sorted((q[0], q[3]) for a in A if a['t'] in KIND for q in a['near'] if isinstance(q[3], (int, float)) and (q[4] or 99) < 30 and box(*X(q[1], q[2])) and abs(q[3]) < 900); gt, ga = np.array([q[0] for q in g]), np.array([q[1] for q in g], float)
    tt = np.arange(t0, T1 + 1, 1800); qn = []
    for t in tt: m = abs(gt - t) < 5400; qn.append(np.median(ga[m]) if m.sum() > 5 else np.nan)
    qn = np.array(qn) if len(g) > 5 else np.zeros(len(tt)); ok = ~np.isnan(qn); zero = lambda t: np.interp(t, tt[ok], qn[ok])
    out, st = [], collections.Counter(); BUSY = collections.defaultdict(list)
    for a in A:
        if a['t'] not in KIND and not (a['t'] is None and any((q[7][:3] in ('QFA', 'VOZ', 'JST', 'QLK', 'ALK', 'UTY')) for q in a['near'])): continue
        kind = KIND.get(a['t'] or 'B738'); k = SCALE.get(a['t'], 1); wb = WB[kind] * k; p = []
        for q in a['near']:
            if q[1] is None: continue
            x, z = X(q[1], q[2]); gs = q[4]; p.append([q[0], x, z, np.nan if q[3] == 'ground' or q[3] is None else (q[3] - zero(q[0])) * .3048, gs if gs is not None else np.nan, q[5] if q[5] is not None else np.nan, 1 if q[3] == 'ground' else 0])
        p = np.array(sorted(p, key=lambda q: q[0])); p = p[np.r_[True, np.diff(p[:, 0]) > .4]]
        if len(p) < 20: continue
        # speed from positions where none was sent
        v = np.hypot(np.diff(p[:, 1]), np.diff(p[:, 2])) / np.diff(p[:, 0]); bad = np.r_[False, (v > 330)]; p = p[~bad]; v = np.r_[0, np.hypot(np.diff(p[:, 1]), np.diff(p[:, 2])) / np.diff(p[:, 0])]
        spd = np.where(np.isnan(p[:, 4]), v, p[:, 4] * .5144); inb = np.array([box(x, z) for x, z in p[:, 1:3]]); slow = inb & (spd < 26) & ~(p[:, 3] > 120)
        # places far from where its speed could have taken it are faults of the receivers
        good = np.ones(len(p), bool); l = 0; miss = 0
        for i in range(1, len(p)):
            dt = p[i, 0] - p[l, 0]; d_ = math.hypot(p[i, 1] - p[l, 1], p[i, 2] - p[l, 2]); s_ = max(spd[i] if spd[i] == spd[i] else 0, spd[l] if spd[l] == spd[l] else 0)
            if dt < 60 and (d_ > s_ * dt * 1.3 + 25 or s_ > 60 and dt > 3 and d_ < s_ * dt * .55 - 30) and miss < 6: good[i] = False; miss += 1
            else: l = i; miss = 0
        p, spd, inb, slow = p[good], spd[good], inb[good], slow[good]
        # ---- the spells on the ground
        ep = []; i = 0
        while i < len(p):
            if not slow[i]: i += 1; continue
            j = i
            while j + 1 < len(p) and (slow[j + 1] or (inb[j + 1] and not (p[j + 1, 3] > 120) and any(slow[j + 2:j + 40]) and p[min(j + 2, len(p) - 1), 0] - p[j, 0] < 120 and not np.any(p[j + 1:j + 40, 3] > 150))): j += 1
            if j - i > 4: ep.append((i, j))
            i = j + 1
        if not ep: continue
        items = []      # ('air', i, j) ('gnd', ...)
        rec = dict(m=KIND.get(a['t'] or 'B738'), k=k, call=collections.Counter(q[7][:3] for q in a['near'] if q[7] and q[7][0] != '@').most_common(1), moves=[], park=[])
        for e, (i, j) in enumerate(ep):
            q = p[i:j + 1]
            # places where it stood more than nine minutes
            pk = []; u = 0
            while u < len(q):
                w = u
                while w + 1 < len(q) and math.hypot(q[w + 1, 1] - q[u, 1], q[w + 1, 2] - q[u, 2]) < 9: w += 1
                if q[w, 0] - q[u, 0] > 540 and onrun(q[u, 1], q[u, 2], 30) < 0: pk.append([i + u, i + w]); u = w + 1
                else: u += 1
            for w in np.where(np.diff(q[:, 0]) > 540)[0]:
                if not any(u_ <= i + w and w_ >= i + w + 1 for u_, w_ in pk) and onrun(*q[w, 1:3], 20) < 0: pk.append([i + int(w), i + int(w) + 1])
            pk.sort()
            # first and last place, when the record starts or ends on the ground
            prev = p[i - 1, 0] if i else None; nxt = p[j + 1, 0] if j + 1 < len(p) else None; arr = i > 0 and p[i, 0] - p[i - 1, 0] < 180 and np.nanmax(np.r_[p[max(0, i - 400):i, 3], 0]) > 250; dep = j + 1 < len(p) and p[j + 1, 0] - p[j, 0] < 180 and np.nanmax(np.r_[p[j:j + 400, 3], 0]) > 250
            still = lambda a_, b_: math.hypot(p[a_, 1] - p[b_, 1], p[a_, 2] - p[b_, 2]) < 14
            if not arr and (not pk or not still(pk[0][0], i)): w = i; pk.insert(0, [i, i]) if onrun(*p[i, 1:3], 25) < 0 else None
            if not dep and (not pk or not still(pk[-1][1], j)): pk.append([j, j]) if onrun(*p[j, 1:3], 25) < 0 else None
            ep[e] = (i, j, arr, dep, pk)
        for e, (i, j, arr, dep, pk) in enumerate(ep):
            if not pk and not (arr and dep): st['no stand'] += 1; continue
            # where it stands: a marked stand, or the open apron
            P = []
            for u, w in pk:
                c = np.array([np.median(p[u:w + 1, 1]), np.median(p[u:w + 1, 2])]); L = SIZE[kind] * k; best = None
                pa, pb = p[u, 1:3], p[w, 1:3]; sure = p[w, 0] - p[u, 0] > 540 and math.dist(pa, pb) < 9; t_in, t_out = (p[u, 0] if len(P) or arr else t0), (p[w, 0] if dep or u != w else T1)
                if u == w and dep and not arr and not P: t_in, t_out = t0 if e == 0 else p[ep[e - 1][1], 0], p[w, 0]
                for n in STT.query_ball_point(c, 34 if sure else 330):
                    s = ST[n]; mid = s[1] - s[2] * wb * .45; d = math.dist(mid, c) if sure else (math.dist(mid, pa) + math.dist(mid, pb)) / 2; d += (12 if sure else 400) * bool(s[3] and L > s[3] + 6) + (0 if sure else 60 * max(0, (s[3] or 30) - L - 22) / 20 + 900 * any(t_in < o1 and t_out > o0 for o0, o1 in BUSY[n]))
                    if best is None or d < best[0]: best = (d, n)
                tr = p[u:w + 1, 5]; tr = tr[~np.isnan(tr)]
                if best and best[0] < (24 if sure else 330): n = best[1]; h = math.atan2(*ST[n][2]); P.append([u, w, n, ST[n][1] - ST[n][2] * wb, h]); BUSY[n].append((t_in, t_out)); st['stand' if sure else 'stand worked out'] += 1
                else:
                    h = math.pi - math.radians(np.median(tr)) if len(tr) else 0; hv = np.array([math.sin(h), math.cos(h)]); P.append([u, w, -1, c - hv * wb * .5, h]); st['open apron'] += 1
            seg = [];
            if arr: lo = i; seg.append((None, P[0] if P else None, 'arr'))
            for q_, w_ in zip(P, P[1:]):
                if math.dist(q_[3], w_[3]) > 25: seg.append((q_, w_, 'tow'))
            if dep: seg.append((P[-1] if P else None, None, 'dep'))
            if not P:
                st['touch and go'] += 1
                if DBG: print(a['t'], a['r'], len(q), [(round((q_[0] - t0) / 60, 1), *[round(v_) if v_ == v_ else None for v_ in q_[1:5]]) for q_ in q[::max(1, len(q) // 9)]])
                continue
            # parked spells
            pkof = {}
            for n_, q_ in enumerate(P):
                a0 = p[q_[0], 0] if (n_ or arr) else (p[q_[0], 0] - 7200 if e or q_[0] > 0 else t0); b0 = p[q_[1], 0] if (n_ < len(P) - 1 or dep) else T1
                if n_ == 0 and not arr: a0 = t0 if e == 0 else ep[e - 1][1] and p[ep[e - 1][1], 0] + 60
                q_pk = [a0, b0, q_[2], *[float(v_) for v_ in q_[3]], q_[4]]; rec['park'].append(q_pk); pkof[id(q_)] = q_pk
            for A_, B_, what in seg:
                i0 = A_[1] if A_ else i; i1 = B_[0] if B_ else j
                if what == 'arr':
                    while i0 > 0 and p[i0, 0] - p[i0 - 1, 0] < 200 and math.hypot(p[i0 - 1, 1] - 4500, p[i0 - 1, 2] + 4000) < 24000 and (e == 0 or i0 - 1 > ep[e - 1][1]): i0 -= 1
                if what == 'dep':
                    while i1 + 1 < len(p) and p[i1 + 1, 0] - p[i1, 0] < 200 and math.hypot(p[i1 + 1, 1] - 4500, p[i1 + 1, 2] + 4000) < 24000 and (e + 1 >= len(ep) or i1 + 1 < ep[e + 1][0]): i1 += 1
                q = p[i0:i1 + 1].copy()
                if len(q) < 6: st['short move'] += 1; continue
                m = move(q, A_, B_, what, wb, st)
                if m:
                    rec['moves'].append(m)
                    if A_: pkof[id(A_)][1] = float(m['t'][0])
                    if B_: pkof[id(B_)][0] = float(m['t'][-1])
        if rec['moves'] or rec['park']: out.append(rec)
    return out, t0, st
def fill(q, A, B, what, wb, st):      # places the record does not show
    low = (q[:, 6] > 0) | ~(q[:, 3] > 12) & (np.nan_to_num(q[:, 4], nan=999) < 90); box_ = np.array([box(*v) for v in q[:, 1:3]]); low &= box_
    if what == 'arr' and low.any():      # no record of the roll along the runway: it touched down 450 m past the threshold
        i = int(np.argmax(low)); 
        if i > 2 and onrun(*q[i, 1:3], 30) < 0 and q[i, 0] - q[i - 1, 0] > 5:
            last = q[i - 1]; d_ = last[1:3] - q[max(0, i - 6), 1:3]; best = None
            for a, b, w, nm in RW:
                for a_, b_ in ((a, b), (b, a)):
                    u = (b_ - a_) / math.dist(a, b); r_ = last[1:3] - a_; off = abs(-r_[0] * u[1] + r_[1] * u[0]); al = r_ @ u
                    if d_ @ u > 0 and al < 1500 and (best is None or off < best[0]): best = (off, a_ + u * max(450, al + 60), u)
            if best and best[0] < 500:
                td = best[1]; tt = last[0] + math.dist(td, last[1:3]) / 72; line, s = walk(route(td, q[i, 1:3], 3), 25); T = max(q[i, 0] - tt, s[-1] / 60); f = s / s[-1]; tt = q[i, 0] - T; new = [row(tt + T * (1 - math.sqrt(max(0, 1 - .92 * g))) / (1 - math.sqrt(.08)), p_, 30) for g, p_ in zip(f[:-1], line[:-1])]; q = np.vstack([q[:i][q[:i, 0] < tt - 1], new, q[i:]]); st['roll-out worked out'] += 1
    out = [q[0]]
    for a, b in zip(q[:-1], q[1:]):      # gaps on the ground
        d = math.dist(a[1:3], b[1:3])
        if d > 60 and b[0] - a[0] > 8 and box(*a[1:3]) and box(*b[1:3]) and not (a[3] > 12 or b[3] > 12) and d / (b[0] - a[0]) < 45:
            line, s = walk(route(a[1:3], b[1:3]), 15); T = b[0] - a[0]; T0 = max(0, T - s[-1] / 6) if d / T < 5 else 0; va, vb = [0 if v != v else v * .5144 for v in (a[4], b[4])]
            if vb > 25 and va < 18 and s[-1] > 20: T1 = min(T, 2 * s[-1] / vb); k_ = max(1, min(4, vb * T1 / s[-1])); out += [row(b[0] - T1 + T1 * g ** (1 / k_), p_, vb * g ** .5) for g, p_ in zip(s[1:-1] / s[-1], line[1:-1])]; st['gap'] += 1; out.append(b); continue
            if va > 25 and vb < 18 and s[-1] > 20: k_ = max(1, min(4, va * T / s[-1])); out += [row(a[0] + T * (1 - (1 - g) ** (1 / k_)), p_, va * (1 - g) ** .5) for g, p_ in zip(s[1:-1] / s[-1], line[1:-1])]; st['gap'] += 1; out.append(b); continue
            out += [row(a[0] + T0 + (T - T0) * g, p_, s[-1] / T) for g, p_ in zip(s[1:-1] / s[-1], line[1:-1])]; st['gap'] += 1
        out.append(b)
    q = np.array(out)
    if B is not None:
        goal = np.array(B[3]) + np.array([math.sin(B[4]), math.cos(B[4])]) * wb
        if math.dist(q[-1, 1:3], goal) > 34:
            q, r_ = trim(q, goal, True); line, s = walk(r_, 8); t0 = q[-1, 0]; q = np.vstack([q, [row(t0 + v / 6 + 6 * (v / s[-1]) ** 4, p_, 6) for v, p_ in zip(s[1:], line[1:])]]); B.append(q[-1, 0]); st['way in worked out'] += 1
    if A is not None:
        hv = np.array([math.sin(A[4]), math.cos(A[4])]); home = np.array(A[3]) + hv * wb
        if math.dist(q[0, 1:3], home) > 34:
            q, r_ = trim(q, home, False); line, s = walk(r_[::-1], 8); t1 = q[0, 0]; T = s[-1] / 6; new = [row(t1 - T + v / 6, p_, 6) for v, p_ in zip(s[:-1], line[:-1])]; back = len(line) > 4 and (line[min(4, len(line) - 1)] - line[0]) @ hv < 0
            if back:      # pushed back to where the line has turned into the taxiway, then a two-minute wait for the engines
                g = np.where((line - home) @ hv < -18)[0]; dirs = np.diff(line, axis=0); turned = [i for i in range(len(dirs)) if abs(dirs[i] @ hv) < .45 * np.linalg.norm(dirs[i]) and math.dist(line[i], home) > wb + 12]; k = min(turned[0] if turned else 10 ** 6, int(g[0]) + 8 if len(g) else 8, len(line) - 2); tb = new[k][0]; new = [row(tb - 200, home, 0), row(tb - 199, home, 0)] + [row(tb - 198 + 70 * j / k, line[j], 1) for j in range(1, k)] + [row(tb - 128, line[k], 0), row(tb - 1, line[k], 0)] + new[k:]
            q = np.vstack([new, q]); A.append(q[0, 0]); st['way out worked out'] += 1
    return q[np.r_[True, np.diff(q[:, 0]) > .01]]
def move(q, A, B, what, wb, st):
    q = fill(q, A, B, what, wb, st)
    if q is None: return None
    t, x, z = q[:, 0], q[:, 1].copy(), q[:, 2].copy(); air = q[:, 6] < 1; gs = np.where(np.isnan(q[:, 4]), 0, q[:, 4]) * .5144; ev = {}
    # touchdown and lift-off
    tTouch = tLift = None
    if what == 'arr':
        n = [i for i in range(len(q)) if onrun(x[i], z[i], 25) >= 0 and (q[i, 6] or np.isnan(q[i, 3]) or q[i, 3] < 6)]
        tTouch = t[n[0]] if n else t[len(t) // 2]
        rw = onrun(*np.array([np.interp(tTouch, t, x), np.interp(tTouch, t, z)]), 30)
        if rw < 0: st['landing off the runway'] += 1; return None
        a, b, w, nm = RW[rw]; L = math.dist(a, b); u = (b - a) / L; s = (x - a[0]) * u[0] + (z - a[1]) * u[1]; i = int(np.argmin(abs(t - tTouch))); up = s[min(i + 2, len(s) - 1)] > s[max(i - 2, 0)]; along = s if up else L - s; i2 = max(1, i); far = np.where((along > 330) & (t > t[0]) & (abs(t - tTouch) < 60))[0]
        if np.interp(tTouch, t, along) < 330 and len(far): tTouch = float(t[far[0]])
        ev['rw'] = nm[0 if up else 1]
    if what == 'dep':
        n = [i for i in range(len(q)) if not q[i, 6] and gs[i] > 55 and (np.isnan(q[i, 3]) or q[i, 3] > 4)]
        if not n: st['no lift-off'] += 1; return None
        tLift = t[n[0]] - 1; rw = onrun(np.interp(tLift, t, x), np.interp(tLift, t, z), 60)
        if rw < 0: st['lift-off away from the runway'] += 1
        else: ev['rw'] = RW[rw][3][0 if RW[rw][0][1] + 0 > np.interp(tLift + 5, t, z) - 1e9 and (np.interp(tLift + 8, t, z) < np.interp(tLift - 3, t, z)) else 1]
    gnd = np.ones(len(t), bool)
    if tTouch: gnd &= t >= tTouch - 4
    if tLift: gnd &= t <= tLift + 2
    # on to the painted lines
    dx, dz = np.zeros(len(t)), np.zeros(len(t)); d, n = LT.query(np.column_stack([x, z])); on = gnd & (d < 14); wgt = np.where(on, 1.0, 0); dx[on], dz[on] = (LP[n[on]] - np.column_stack([x, z])[on]).T
    T = np.arange(math.ceil(t[0]), math.floor(t[-1]) + 1, 1.0)
    if len(T) < 8: st['short move'] += 1; return None
    # leave out the jitter of a plane that stands still: keep a point once it has gone three metres
    keep = [0]; ref = 0
    for i in range(1, len(t)):
        if not gnd[i] or math.hypot(x[i] - x[ref], z[i] - z[ref]) > 3: 
            if i - 1 > keep[-1] and gnd[i] and t[i] - t[keep[-1]] > 12: keep.append(i - 1); x[i - 1], z[i - 1], dx[i - 1], dz[i - 1], wgt[i - 1] = x[ref], z[ref], dx[ref], dz[ref], wgt[ref]
            keep.append(i); ref = i
    keep = np.array(keep); f = lambda v: PchipInterpolator(t[keep], v[keep])(np.clip(T, t[keep[0]], t[keep[-1]])); W = gaussian_filter1d(np.interp(T, t[keep], wgt[keep]), 4); cx, cz = [gaussian_filter1d(np.interp(T, t[keep], (v * wgt)[keep]), 4) / np.maximum(W, .25) for v in (dx, dz)]; blend = ss(0.1, .8, W); PX, PZ = f(x) + cx * blend, f(z) + cz * blend
    sig = np.where(np.isin(np.arange(len(T)), np.where((T > (tTouch or -1e18) + 25) & (T < (tLift or 1e18) - 25))[0]), 0, 1)
    sm = lambda v, s: gaussian_filter1d(v, s, mode='nearest'); air_ = ss(0, 25, np.maximum((tTouch or -1e18) - T, T - (tLift or 1e18))); PX, PZ = sm(PX, 1.6) * (1 - air_) + sm(PX, 6) * air_, sm(PZ, 1.6) * (1 - air_) + sm(PZ, 6) * air_
    # runway centre line near touchdown and lift-off
    for tc, sg in ((tTouch, 1), (tLift, -1)):
        if tc is None: continue
        rw = onrun(np.interp(tc, T, PX), np.interp(tc, T, PZ), 60)
        if rw < 0: continue
        a, b, w, _ = RW[rw]; L = math.dist(a, b); u = (b - a) / L; off = -(PX - a[0]) * u[1] + (PZ - a[1]) * u[0]; k = (1 - ss(4, 70, sg * (tc - T))) * (1 - ss(4, 14, sg * (T - tc))) * (1 - ss(30, 150, abs(off))); PX, PZ = PX + off * u[1] * k, PZ - off * u[0] * k
    # height
    Y = np.zeros(len(T))
    if tTouch or tLift:
        ok = air & ~np.isnan(q[:, 3]) & ((t < tTouch) if tTouch else (t > tLift))
        if ok.sum() < 3: st['no height'] += 1; return None
        al = sm(median_filter(np.interp(T, t[ok], q[ok, 3]), 9, mode='nearest'), 6); s = np.r_[0, np.cumsum(np.hypot(np.diff(PX), np.diff(PZ)))]
        if tTouch:
            dist = np.interp(tTouch, T, s) - s; gl = np.maximum(dist, 0) * .0524; gl = np.where(dist > 0, gl * ss(-60, 420, dist) ** .5, 0); m = (dist > 2500) & (dist < 8000); al = al + (np.median((gl - al)[m]) if m.sum() > 5 and abs(np.median((gl - al)[m])) < 90 else 0); w = 1 - ss(1500, 5000, dist); Y = np.where(dist > 0, np.maximum(0, al * (1 - w) + gl * w), 0)
        else: dist = s - np.interp(tLift, T, s); tc = T - tLift; Y = np.where(tc > 0, np.maximum(al * ss(0, 22, tc), np.minimum(dist, 900) * .10 * ss(0, 9, tc)), 0); Y = np.where(tc > 0, np.maximum.accumulate(np.where(tc < 60, Y, 0)) * (tc < 60) + Y * (tc >= 60), 0)
    # the nose wheel follows this path; the main wheels trail behind it
    nose = np.column_stack([PX, PZ]); R = None; tPush = None; start = 0
    pushing = None
    if A is not None:      # leaving a stand
        h = A[4]; hv = np.array([math.sin(h), math.cos(h)]); home = np.array(A[3]); away = np.hypot(PX - PX[0], PZ - PZ[0]); g = np.where(away > 4)[0]; i0 = int(g[0]) - 1 if len(g) else 0; ahead = None
        g = np.where(away > 25)[0]; back = len(g) and (nose[g[0]] - nose[0]) @ hv < -8
        if back:
            v = np.r_[0, np.hypot(np.diff(PX), np.diff(PZ))]; v = sm(v, 2); i1 = None
            for i in range(int(g[0]), min(len(T) - 5, int(g[0]) + 420)):
                if v[i] < .25 and away[i] > 20: i1 = i; break
            if i1 is None: i1 = int(g[0]) + 20
            g = np.where(np.hypot(PX[i1:] - PX[i1], PZ[i1:] - PZ[i1]) > 45)[0]
            if not len(g): st['pushed back and no more'] += 1; return None
            i2 = i1 + int(g[0]); dv = nose[i2] - nose[i1]; dv = dv / np.linalg.norm(dv); n_ = LT.query(nose[i1])[1]; l = LD[n_]; dv = l if l @ dv > .8 else -l if l @ dv < -.8 else dv
            end = nose[i1] - dv * wb * .5; L = math.dist(end, home) * .42; B4 = [home, home - hv * L, end + dv * L, end]; pushing = (i0, i1, B4); ev['push'] = float(T[i1]); st['push back'] += 1
        else: nose = nose + (home + hv * wb - nose[i0]) * (1 - ss(0, 45, away))[:, None]
    if B is not None:      # coming on to a stand: stop exactly on the mark
        h = B[4]; hv = np.array([math.sin(h), math.cos(h)]); goal = np.array(B[3]) + hv * wb; left = np.r_[np.cumsum(np.hypot(np.diff(PX), np.diff(PZ))[::-1])[::-1], 0]; nose = nose + (goal - nose[-1]) * (1 - ss(0, 45, left))[:, None]
        lat = np.array([hv[1], -hv[0]]); o = (nose - goal) @ lat; al_ = (goal - nose) @ hv; k = (1 - ss(wb * .6, wb * 1.6, left)); nose = nose - np.outer(o * k, lat)
    if pushing:
        i0, i1, B4 = pushing; tau = ss(0, 1, (T - T[i0]) / (T[i1] - T[i0])); b = lambda f_: (1 - f_)[:, None] ** 3 * B4[0] + 3 * ((1 - f_) ** 2 * f_)[:, None] * B4[1] + 3 * ((1 - f_) * f_ ** 2)[:, None] * B4[2] + f_[:, None] ** 3 * B4[3]; dB = lambda f_: 3 * ((1 - f_) ** 2)[:, None] * (B4[1] - B4[0]) + 6 * ((1 - f_) * f_)[:, None] * (B4[2] - B4[1]) + 3 * (f_ ** 2)[:, None] * (B4[3] - B4[2])
        pr, pt_ = b(tau), -dB(tau); ph = np.arctan2(pt_[:, 0], pt_[:, 1]); e_ = np.array([math.sin(ph[i1]), math.cos(ph[i1])]); n0 = B4[3] + e_ * wb; aw = np.hypot(*(nose - nose[i1]).T); nose = nose + (n0 - nose[i1]) * (1 - ss(0, 70, aw))[:, None]; start = i1
    # trail: the main wheels are pulled along by the nose wheel
    rear, hd = np.zeros_like(nose), np.zeros(len(T)); fw = None
    if A is not None and not pushing: hv = np.array([math.sin(A[4]), math.cos(A[4])]); r = np.array(A[3], float)
    elif pushing: r = pushing[2][3].copy()
    else: d_ = nose[min(3, len(nose) - 1)] - nose[0]; d_ = d_ / (np.linalg.norm(d_) or 1); r = nose[0] - d_ * wb
    for i in range(start, len(T)):
        n0, n1 = nose[max(start, i - 1)], nose[i]
        for f_ in (.25, .5, .75, 1): c = n0 + (n1 - n0) * f_; d_ = c - r; l = np.linalg.norm(d_); r = c - d_ / l * wb if l > wb else r
        d_ = nose[i] - r; rear[i] = r; hd[i] = math.atan2(d_[0], d_[1])
    if pushing: i0, i1, _ = pushing; rear[:i1 + 1], hd[:i1 + 1] = pr[:i1 + 1], ph[:i1 + 1]
    if B is not None:      # the last degrees on the stand
        k = 1 - ss(0, 30, left); hd = hd + wrap(B[4] - hd) * k; rear = rear * (1 - k)[:, None] + (nose - np.column_stack([np.sin(hd), np.cos(hd)]) * wb) * k[:, None]; dd = np.array(B[3]) - rear[-1]; rear = rear + dd * k[:, None]
    hu = np.unwrap(hd); hs = gaussian_filter1d(hu, 2.2, mode='nearest'); hd = hs
    P = np.column_stack([rear, Y, hd]); must = [v for v in (tTouch, tLift, ev.get('push'), T[pushing[0]] if pushing else None) if v]
    vmax = np.hypot(*np.diff(P[:, :2], axis=0).T); st['jumps'] += int((vmax > 260).sum() > 0); ks, H = reduce(T, P, must); st[what] += 1
    return dict(w=what, t=T[ks], P=np.column_stack([P[ks, :3], H[ks]]), touch=tTouch, lift=tLift, push=ev.get('push'), out=float(T[pushing[0]]) if pushing else None, rw=ev.get('rw'))
DBG = '-v' in sys.argv; KEY = np.dtype([('t', '<u4'), ('x', '<i4'), ('z', '<i4'), ('y', '<u2'), ('h', '<u2')])
FLEET = dict(QFA=0, QLK=0, VOZ=1, JST=2, JQ_=2, ANZ=3, SIA=4, UAE=5, QTR=6, CPA=7, ALK=0, FJI=8, TGW=9, MAS=10, SOL=11, CES=12, CSN=13, EVA=14, CAL=15, KAL=16, ACA=17, UAL=18, AAL=19, DAL=20, TFX=21, QFR=21, TMN=22, XAX=23, VJC=23, CEB=24, GIA=25, ANG=26, ACI=27)
if __name__ == '__main__':
    days = []; KB = bytearray(); cols = collections.Counter()
    for f in sys.argv[1:3]:
        recs, t0, st = day(f); tod0 = (t0 + 36000) % 86400; print(os.path.basename(f), 'aircraft', len(recs), 'starts at', tod0 / 3600, 'h', dict(st)); L = []
        # never two planes on one spot: the one that was there first leaves the moment the next comes
        pk = sorted([(q[0], q, r) for r in recs for q in r['park']], key=lambda v: v[0]); clash = 0
        for i, (a0, q, r) in enumerate(pk):
            for b0, q2, r2 in pk[i + 1:]:
                if b0 < q[1] and math.dist(q[3:5], q2[3:5]) < 24 and r2 is not r: q[1] = min(q[1], b0 - 400); clash += 1
        for r in recs:
            r['park'] = [q for q in r['park'] if q[1] - q[0] > 60]; c = r['call'][0][0] if r['call'] else ''; cols[c] += 1
            mv = []
            for m in r['moves']:
                g_ = m['t'] >= t0 + 1; m['t'], m['P'] = m['t'][g_], m['P'][g_]
                if len(m['t']) < 4: continue
                n0 = len(KB) // 16; a = np.zeros(len(m['t']), KEY); a['t'] = np.round(np.maximum(m['t'] - t0, 0) * 10); a['x'] = np.round(m['P'][:, 0] * 100); a['z'] = np.round(m['P'][:, 1] * 100); a['y'] = np.clip(np.round(m['P'][:, 2] * 10), 0, 65535); a['h'] = np.round((m['P'][:, 3] % (2 * math.pi)) / (2 * math.pi) * 65535); KB.extend(a.tobytes())
                mv.append([m['w'][0], m['rw'] or '', n0, len(a), *[round(v - t0, 1) if v else -1 for v in (m['touch'], m['lift'], m['out'], m['push'])]])
            L.append([r['m'], r['k'], FLEET.get(c, -1), [[round(q[0] - t0), round(q[1] - t0), q[2], round(q[3], 1), round(q[4], 1), round(q[5], 3)] for q in r['park']], mv])
        days.append(dict(start=tod0, planes=L)); print('  clashes ended', clash, 'moves', sum(len(r[4]) for r in L), 'keys', len(KB) // 16)
    print(cols.most_common(40)); out = os.path.join(D, 'planes.json'); json.dump(dict(days=days, keys=base64.b64encode(bytes(KB)).decode()), open(out, 'w'), separators=(',', ':')); print(os.path.getsize(out) // 1024, 'KB')
