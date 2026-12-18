# Run inside make_line.py: the train routes with the new line joined on, its stops, signals, speed boards and stopping marks.
# CFG['SWAP']  pairs of routes that exchange their southern halves at a point of track they share
# CFG['ROUTES']  for each route: {'after': [tracks past its end]} or {'before': [tracks ahead of its start]}, or a new route {'copy': id, 'after': [...]}; a track is a map id
import copy
LEN_ = 146.2; RT = {r['id']: copy.deepcopy(r) for r in S['routes']}; SIG0 = len(S['signals']); SIG = []; BRD = []; MRK = []; STX = {}
END_ = {n: q for r in S['rails'] for n, q in ((r['n'][0], r['p'][0]), (r['n'][-1], r['p'][-1]))}
for r in RT.values():      # the ends of the routes at the southern edge of the city take the number of the rail end there
    for k_ in (0, -1):
        if r['nid'][k_].endswith('xend'): p_ = r['pts'][k_]; n_ = min(END_, key=lambda n: math.hypot(END_[n][0] - p_[0], END_[n][2] - p_[2])); assert math.hypot(END_[n_][0] - p_[0], END_[n_][2] - p_[2]) < 2, (r['id'], p_, END_[n_]); r['nid'][k_] = str(n_)
nset = {n for n in loose}
for r in RT.values():      # the part of the old routes that reached past the old edge gets the new track heights
    nid = r['nid']
    for i, n in enumerate(nid):
        if n.isdigit() and int(n) in nset: r['pts'][i][1] = r2(Y[int(n)])
        elif '_' in n:
            a, b, k = n.split('_')
            if int(a) in nset or int(b) in nset:
                j = i
                while '_' in nid[j]: j -= 1
                e = i
                while '_' in nid[e]: e += 1
                ya, yb = Y[int(nid[j])], Y[int(nid[e])]; r['pts'][i][1] = r2(ya + (yb - ya) * (i - j) / (e - j))
def dist(pts):
    d = [0.]
    for a, b in zip(pts, pts[1:]): d.append(d[-1] + math.hypot(b[0] - a[0], b[2] - a[2]))
    return d
def cut(r, k, first):      # the part of a route before (first) or after point k
    d = dist(r['pts']); L = d[k]; o = dict(r)
    if first: o.update(pts=r['pts'][:k + 1], nid=r['nid'][:k + 1], ms=r['ms'][:k], tun=r['tun'][:k], sigs=[q for q in r['sigs'] if q[0] <= k], stops=[q for q in r['stops'] if q['d'] <= L])
    else: o.update(pts=r['pts'][k:], nid=r['nid'][k:], ms=r['ms'][k:], tun=r['tun'][k:], sigs=[[q[0] - k, q[1]] for q in r['sigs'] if q[0] > k], stops=[{**q, **{c: r1(q[c] - L) for c in ('d0', 'd1', 'd', 'd_old') if c in q}} for q in r['stops'] if q['d'] > L])
    return o
def join(a, b, like):
    assert a['nid'][-1] == b['nid'][0], (a['nid'][-1], b['nid'][0]); n = len(a['pts']) - 1; L = dist(a['pts'])[-1]; o = dict(like)
    o.update(pts=a['pts'] + b['pts'][1:], nid=a['nid'] + b['nid'][1:], ms=a['ms'] + b['ms'], tun=a['tun'] + b['tun'], sigs=a['sigs'] + [[k + n, s] for k, s in b['sigs']], stops=a['stops'] + [{**q, **{c: r1(q[c] + L) for c in ('d0', 'd1', 'd', 'd_old') if c in q}} for q in b['stops']])
    o['len'] = r1(dist(o['pts'])[-1]); return o
for a, b, (x, z) in CFG.get('SWAP', []):      # the starts (down) of two routes change places at a shared point
    A_, B_ = RT[a], RT[b]; sh = [n for n in A_['nid'] if n in set(B_['nid']) and n.isdigit()]; n = min(sh, key=lambda n: math.dist(XY[int(n)], (x, z))); i, j = A_['nid'].index(n), B_['nid'].index(n); print('swap', a, b, 'at', [round(v) for v in XY[int(n)]])
    if A_['dir'] == 'Down': RT[a], RT[b] = join(cut(B_, j, True), cut(A_, i, False), A_), join(cut(A_, i, True), cut(B_, j, False), B_)
    else: RT[a], RT[b] = join(cut(A_, i, True), cut(B_, j, False), A_), join(cut(B_, j, True), cut(A_, i, False), B_)
CODE = CFG['STATIONS']
def chain(ws, start):      # the points of a list of tracks, starting at a point
    ids = [start]
    for w in ws:
        at_ = None
        if isinstance(w, tuple): w, at_ = w      # (track, point): the track before is left at this point (a loop that leaves a track and joins the same track again)
        if w not in ways and not any(r["id"] == w for r in S["rails"]): raise SystemExit(("no such track", w))
        q_ = ways[w]['n'] if w in ways else next(r['n'] for r in S['rails'] if r['id'] == w)
        if ids[-1] not in q_ and not set(ids) & set(q_): raise SystemExit(('tracks do not meet', w, ids[-1], XY[ids[-1]], [(XY[q_[0]], q_[0]), (XY[q_[-1]], q_[-1])]))
        if at_ is not None and at_ in ids and at_ in q_: ids = ids[:len(ids) - ids[::-1].index(at_)]
        elif ids[-1] not in q_: ids = ids[:max(i for i, n in enumerate(ids) if n in q_) + 1]      # the last track is left at a set of points part of the way along
        n = ways[w]['n'] if w in ways else next(r['n'] for r in S['rails'] if r['id'] == w); e = ids[-1]
        if e in (n[0], n[-1]): n = n if n[0] == e else n[::-1]
        else: k = n.index(e); n = n[k:] if w not in CFG.get('BACK', ()) else n[:k + 1][::-1]
        ids += n[1:]
    k = 1
    while k < len(ids) - 1:      # the map has a point out of order where two tracks meet: no going there and back
        if ids[k - 1] == ids[k + 1]: print('there and back taken out at', [round(v) for v in XY[ids[k]]]); del ids[k:k + 2]; k = max(1, k - 1)
        else: k += 1
    return ids
def trim(ids, q):      # only the first stretch of a siding is used: hold = (name, code, metres of the last track kept, where the front of the train stops, from the start of the route piece for up trains, from the points for down trains)
    if not q.get('hold'): return ids
    w = (q.get('after') or q.get('before'))[-1]; w = set(ways[w]['n']); k = next(i for i, n in enumerate(ids) if n in w and ids[i + 1] in w); keep = q['hold'][2]; s = 0
    for i in range(k, len(ids) - 1):
        l = math.dist(XY[ids[i]], XY[ids[i + 1]])
        if s + l >= keep - .05:
            a, b = ids[i], ids[i + 1]; f = min(1, (keep - s) / l); nid = b if b >= 8800000000000 and b < 8900000000000 else 8800000000000 + a % 1000000000 * 10 + 1
            if nid not in XY:
                XY[nid] = (XY[a][0] + (XY[b][0] - XY[a][0]) * f, XY[a][1] + (XY[b][1] - XY[a][1]) * f); Y[nid] = Y[a] + (Y[b] - Y[a]) * f; W_ = G[a][b]; m = W_['n']; j = min(m.index(a), m.index(b)); m.insert(j + 1, nid); G[a][nid] = G[nid][a] = G[nid][b] = G[b][nid] = W_
                for v in out['rails']:
                    if v['id'] == W_['id']: v['n'] = m; v['p'] = [[r2(XY[n][0]), r2(Y[n]), r2(XY[n][1])] for n in m]
            return ids[:i + 1] + [nid]
        s += l
    return ids
def piece(ids, rid, up, refs, like, hold=None, ext=()):      # a stretch of route with stops and signals
    nid, pts, ms = [str(ids[0])], [[r2(XY[ids[0]][0]), r2(Y[ids[0]]), r2(XY[ids[0]][1])]], []
    for a, b in zip(ids, ids[1:]):
        w = G[a][b]; l = math.dist(XY[a], XY[b]); m = max(1, math.ceil(l / 20)); lo, hi = min(a, b), max(a, b)
        for k in range(1, m + 1):
            f = k / m; nid.append(f'{lo}_{hi}_{k if a == lo else m - k}' if k < m else str(b)); pts.append([r2(XY[a][0] + (XY[b][0] - XY[a][0]) * f), r2(Y[a] + (Y[b] - Y[a]) * f), r2(XY[a][1] + (XY[b][1] - XY[a][1]) * f)]); ms.append(w['ms'] or 40)
    d = dist(pts); L = d[-1]; stops = []
    def at(x): k = min(len(d) - 2, max(0, int(np.searchsorted(d, x)) - 1)); l = d[k + 1] - d[k] or 1; f = (x - d[k]) / l; a, b = pts[k], pts[k + 1]; return [a[c] + (b[c] - a[c]) * f for c in range(3)], ((b[0] - a[0]) / l, (b[2] - a[2]) / l)
    x_ = [(q[0], q[2]) for q in ext]; x0_ = sum(math.dist(a, b) for a, b in zip(x_, x_[1:])) if x_ and not up else 0      # ext: the older track beyond the seam, for a platform that lies across it
    line = LineString((x_ if not up else []) + [(q[0], q[2]) for q in pts][1 if x_ and not up else 0:] + (x_[1:] if up else []))
    for st, ref in refs:
        p = [q for q in PL[st, ref] if line.distance(Point(q)) < 13]; s = [line.project(Point(q)) - x0_ for q in p]; s0, s1 = min(s), max(s); x = min(max((s0 + s1) / 2 + LEN_ / 2, s0 + LEN_ + 1), s1 - 2) if s1 - s0 > LEN_ + 3 else (s0 + s1 + LEN_) / 2
        stops.append(dict(st=CODE[st], name=st, plat=ref, d0=r1(s0), d1=r1(s1), d=r1(x if x_ and (s0 < 0 or s1 > L) else min(x, L - 1)))); h = at(x)
        if (st, ref, up) not in STX: STX[st, ref, up] = 1; MRK.append(dict(x=r2(h[0][0]), y=r2(h[0][1]), z=r2(h[0][2]), hx=round(h[1][0], 3), hz=round(h[1][1], 3), t='6'))
    if hold: n_, c_, keep_, at_ = hold; x = at_ if up else L - keep_ + at_; stops.append(dict(st=c_, name=n_, plat='', d0=r1(max(0, x - LEN_)), d1=r1(x), d=r1(x), hid=1))      # a siding where a train waits and turns back: no platform
    stops.sort(key=lambda q: q['d']); want = []      # signals: [distance, controlled, name]
    last = max([s[0] for s in like['sigs']] + [0]) if like else 0
    for q in stops:
        if q['d'] + 12 < L - 20: want.append([q['d'] + 12, 1])
        if q['d0'] - 35 > 30: want.append([q['d0'] - 35, 1])
    want += [[x, c] for x, c in CFG.get('SIGNALS', {}).get(rid, [])]; want.sort(); k = 0
    while k < len(want):      # two that would stand too close together become one
        if k and want[k][0] - want[k - 1][0] < 70: want.pop(k if not any(abs(want[k][0] - q['d'] - 12) < 1 for q in stops) else k - 1); k = max(0, k - 1); continue
        k += 1
    pos = [0] + [q[0] for q in want] + [L]
    for a, b in zip(pos, pos[1:]):
        n = math.ceil((b - a) / 470)
        want += [[a + (b - a) * j / n, 0] for j in range(1, n)]
    sg = []
    for w in want:      # never on the road of a level crossing: the signal stands in front of it, or past the road when it belongs to a platform just before
        for X, Z, R in CFG.get('CROSSINGS', []):
            i = min(range(len(d)), key=lambda k: math.hypot(pts[k][0] - X, pts[k][2] - Z)); off = math.hypot(pts[i][0] - X, pts[i][2] - Z)
            if off < 25 and abs(w[0] - d[i]) < R: w[0] = d[i] + R if any(0 <= w[0] - q['d'] < 40 for q in stops) else d[i] - R
    for x, c in sorted(want):
        k = min(range(1, len(d) - 1), key=lambda k: abs(d[k] - x) + (99 if c and any(0 < q['d'] + 3 - d[k] < 30 for q in stops) else 0)); key = (nid[k - 1], nid[k])
        if any(s[0] == k for s in sg): continue
        if key not in STX:
            p = pts[k]; h = at(d[k] - .5)[1]; a = at(max(0, d[k] - 80))[0]; st = min(CFG['STATIONS'], key=lambda s: min((math.hypot(v['x'] - p[0], v['z'] - p[2]) for v in out['railnodes'] if v['r'] == 'station' and v['name'] == s), default=1e9), default=''); pre = CFG['SIGPFX'].get(st) or next(iter(CFG['SIGPFX'].values()))
            real = next((t['ref'].split(';')[0].replace(' ', '') for n, t in tags.items() if t.get('railway') == 'signal' and t.get('ref') and n in XYN and math.dist(XYN[n], (p[0], p[2])) < 30 and '?' not in t['ref']), None); SIGN[pre, up] += 2; nm = f'{pre}{SIGN[pre, up] + (0 if up else 1):02d}'
            if real and real not in {s['name'] for s in SIG}: nm = real
            STX[key] = SIG0 + len(SIG); SIG.append(dict(name=nm, x=p[0], y=p[1], z=p[2], hx=round(h[0], 3), hz=round(h[1], 3), ctl=1 if c else 0, real=1 if real == nm else 0, tun=0, ax=r2(a[0]), ay=r2(a[1]), az=r2(a[2])))
        sg.append([k, STX[key]])
    for i in range(1, len(ms)):
        if ms[i] != ms[i - 1] and 25 < d[i] < L - 20 and all(math.hypot(b['x'] - pts[i][0], b['z'] - pts[i][2]) > 12 for b in BRD): h = at(d[i] + .5)[1]; BRD.append(dict(x=pts[i][0], y=pts[i][1], z=pts[i][2], hx=round(h[0], 3), hz=round(h[1], 3), v=ms[i], tun=0))
    print('  ', rid, round(L), 'm, stops', [(q['st'], q['plat'], round(q['d1'] - q['d0'])) for q in stops], 'signals', len(sg), 'steepest %', round(max(abs(a[1] - b[1]) / max(8, l2 - l1) * 100 for a, b, l1, l2 in zip(pts, pts[1:], d, d[1:])), 1))
    return dict(pts=pts, nid=nid, ms=ms, tun=[0] * len(ms), sigs=sg, stops=stops)
SIGN = collections.Counter(); XYN = {e['id']: gx(e) for e in RE if e['type'] == 'node'}
if any(q.get('copy') for q in CFG['ROUTES'].values()) and next(iter(CFG['ROUTES'].values())).get('copy'): BASE0 = {k: copy.deepcopy(v) for k, v in RT.items()}
for rid, q in CFG['ROUTES'].items():
    base = RT[q.get('copy', rid)] if q.get('copy', rid) in RT else None; up = bool(q.get('before')) or q.get('up', False)
    if q.get('copy'): base = copy.deepcopy(BASE0[q['copy']])
    if q.get('at'):      # only the part of the copied route on this side of a place
        k_ = min((i for i, n in enumerate(base['nid']) if n.isdigit()), key=lambda i: math.hypot(base['pts'][i][0] - q['at'][0], base['pts'][i][2] - q['at'][1])); base = cut(base, k_, base['dir'] == 'Down'); base = dict(base, stops=[q_ for q_ in base['stops'] if base['dir'] == 'Down' or q_['d0'] >= 0 and q_['d'] > 250])
    elif 'BASE0' not in globals(): BASE0 = {k: copy.deepcopy(v) for k, v in RT.items()}
    if q.get('after'): ids_ = trim(chain(q['after'], int(base['nid'][-1])), q); r = join(base, piece(ids_, rid, False, q['stops'], base, q.get('hold'), base['pts'][-16:]), base)
    else: ids_ = trim(chain(q['before'], int(base['nid'][0])), q)[::-1]; r = join(piece(ids_, rid, True, q['stops'], None, q.get('hold'), base['pts'][:16]), base, base)
    r = dict(r, id=rid); r.update(q.get('set', {})); RT[rid] = r
for r in RT.values():      # nothing may turn back on itself, and every stop comes after the one before
    a = [math.degrees(math.acos(max(-1, min(1, ((q[0] - p[0]) * (s[0] - q[0]) + (q[2] - p[2]) * (s[2] - q[2])) / ((math.hypot(q[0] - p[0], q[2] - p[2]) * math.hypot(s[0] - q[0], s[2] - q[2])) or 1))))) for p, q, s in zip(r['pts'], r['pts'][1:], r['pts'][2:])]
    ds = [q['d'] for q in r['stops']]; print('route', r['id'], r['len'], 'm', [q['st'] + q['plat'] for q in r['stops']], 'sharpest bend', round(max(a)), 'signals', len(r['sigs'])); assert ds == sorted(ds) and len(r['ms']) == len(r['pts']) - 1
out['routes'] = [RT[r['id']] for r in S['routes'] if r['id'] != 'LOOP'] + [r for k, r in RT.items() if k not in {q['id'] for q in S['routes']}] + [RT['LOOP']]
out['signals'] = SIG; out['boards'] = BRD; out['stopmarks'] = MRK; print('new signals', len(SIG), 'boards', len(BRD))
