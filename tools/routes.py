# Executed inside build_scene.py: builds train routes, signals and stops on the rail graph.
import heapq

G = collections.defaultdict(list)   # node -> [(next, length, wayindex)]
for wi, w in enumerate(ways):
    for a, b in zip(w['nodes'], w['nodes'][1:]):
        l = math.hypot(node_xy[a][0] - node_xy[b][0], node_xy[a][1] - node_xy[b][1])
        G[a].append((b, l, wi)); G[b].append((a, l, wi))

def edge_cost(l, wi, pref):
    w = ways[wi]; nm = w['name']
    mult = 1.0; fixed = 0.0
    if nm.endswith(' Up') or nm.endswith(' Down'):
        if not nm.endswith(' ' + pref): mult = 5.0
    if w['service'] in ('yard', 'siding'): mult = 8.0
    if w['service'] == 'crossover': fixed = 4.0
    if nm == '': mult = max(mult, 1.3)
    return l * mult + fixed

def turn_ok(p, n, q):
    if p is None: return True
    ax, az = node_xy[n][0] - node_xy[p][0], node_xy[n][1] - node_xy[p][1]
    bx, bz = node_xy[q][0] - node_xy[n][0], node_xy[q][1] - node_xy[n][1]
    la, lb = math.hypot(ax, az), math.hypot(bx, bz)
    if la < 1e-6 or lb < 1e-6: return True
    return (ax * bx + az * bz) / (la * lb) > math.cos(math.radians(38))

def leg(start_state, target, pref):
    p0, n0 = start_state
    pq = [(0.0, 0, p0, n0)]; best = {(p0, n0): 0.0}; par = {}; cnt = 0
    while pq:
        c, _, p, n = heapq.heappop(pq)
        if n == target and (p, n) != (p0, n0):
            path = [(p, n)]
            while path[-1] in par: path.append(par[path[-1]])
            return c, [s[1] for s in reversed(path)], (p, n)
        if best.get((p, n), 1e18) < c: continue
        for q, l, wi in G[n]:
            if q == p or not turn_ok(p, n, q): continue
            nc = c + edge_cost(l, wi, pref)
            if nc < best.get((n, q), 1e18):
                best[(n, q)] = nc; par[(n, q)] = (p, n); cnt += 1
                heapq.heappush(pq, (nc, cnt, n, q))
    return None

def route_nodes(wps, prefs):
    state = (None, wps[0]); nodes = [wps[0]]
    for t, pref in zip(wps[1:], prefs):
        r = leg(state, t, pref)
        if r is None:
            print('  NO PATH to', t); return None
        c, path, state = r
        nodes += path[1:]
    return nodes

def nearest_node(x, z, name_part):
    best = None
    for w in ways:
        if name_part in w['name']:
            for n in w['nodes']:
                d = math.hypot(node_xy[n][0] - x, node_xy[n][1] - z)
                if best is None or d < best[0]: best = (d, n)
    return best

STOP = {'RS4': 11159799657, 'RS5': 11159955191, 'RS6': 26335278, 'RS7': 563687836, 'RS8': 11159799656, 'RS9': 11159799654,
        'C1': 7044912064, 'C2': 72648312, 'C3': 1959960471, 'C4': 287514683, 'C5': 9739090561, 'C6': 287515469,
        'FV1': 7044912076, 'FV2': 7044912075, 'FV3': 11160246736, 'FV4': 11160246737,
        'BH1': 255786632, 'BH2': 7044912078, 'BH3': 11160246734, 'BH4': 11160246735}
EXH = (405.0, -542.0)
STOP['EX1'] = nearest_node(EXH[0], EXH[1], 'Cross River Rail')[1]
mf = [w for w in ways if w['name'] == 'Mayne Fork'][0]
VIA_MAYNE_FORK = mf['nodes'][len(mf['nodes']) // 2]
STATION = {'RS': 'Roma Street', 'C': 'Central', 'FV': 'Fortitude Valley', 'BH': 'Bowen Hills', 'EX': 'Exhibition'}
SIGPFX = {'RS': 'RS', 'C': 'CL', 'FV': 'BS', 'BH': 'ME', 'EX': 'EX'}
E_W_SUB_IN, E_W_SUB_OUT = 315268809, 315267055
E_S_IN, E_S_OUT = 1587953718, 1587956349
E_N_SUB_OUT, E_N_SUB_IN = 359350335, 26337480
E_N_NCL_OUT, E_N_NCL_IN = 1846251003, 359350403
FG_ENDS = [26337683, 359754883]

# ---- Exhibition island platform (not in OSM): 165 m, between the platform road and the old Up line
def make_exhibition_platform():
    w = [w for w in ways if STOP['EX1'] in w['nodes']]
    chain = None
    for ww in ways:
        if 'Cross River Rail' in ww['name'] and ww['kind'] != 'tunnel':
            pass
    # walk the CRR road both ways from the stop node to collect ~95 m each side
    def walk(n, prev, dist):
        pts = [n]; d = 0
        while d < dist:
            nxt = [q for q, l, wi in G[n] if q != prev and turn_ok(prev, n, q) and 'Cross River' in ways[wi]['name']]
            if not nxt: break
            q = nxt[0]; d += math.hypot(node_xy[q][0] - node_xy[n][0], node_xy[q][1] - node_xy[n][1]); prev, n = n, q; pts.append(n)
        return pts
    n0 = STOP['EX1']; nbs = [q for q, l, wi in G[n0] if 'Cross River' in ways[wi]['name']]
    a = walk(n0, nbs[1] if len(nbs) > 1 else None, 90)[::-1] if nbs else [n0]
    b = walk(n0, nbs[0], 90) if len(nbs) > 1 else []
    # a walked away from nbs[1]... rebuild simply: backwards list + forwards list
    back = walk(n0, nbs[0], 90) if len(nbs) > 1 else [n0]     # goes toward nbs[1] side
    fwd = walk(n0, nbs[1] if len(nbs) > 1 else None, 90)       # goes toward nbs[0] side
    line = back[::-1] + fwd[1:]
    P2 = [np.array(node_xy[n]) for n in line]
    # resample and trim to 165 m centred on the station
    dense = [P2[0]]
    for p, q in zip(P2, P2[1:]):
        L = np.hypot(*(q - p)); m = max(1, int(L / 4))
        for k in range(1, m + 1): dense.append(p + (q - p) * k / m)
    dd = [0.0]
    for p, q in zip(dense, dense[1:]): dd.append(dd[-1] + float(np.hypot(*(q - p))))
    ic = int(np.argmin([np.hypot(*(p - np.array(EXH))) for p in dense])); dc = dd[ic]
    sel = [i for i in range(len(dense)) if abs(dd[i] - dc) <= 82.5]
    ncl = nearest_node(EXH[0], EXH[1], 'North Coast Line Up')[1]; toward = np.array(node_xy[ncl])
    near, far = [], []
    for i in sel:
        p = dense[i]; t = dense[min(i + 1, len(dense) - 1)] - dense[max(i - 1, 0)]; t = t / (np.hypot(*t) or 1); nrm = np.array([-t[1], t[0]])
        if np.dot(toward - p, nrm) < 0: nrm = -nrm
        near.append(p + nrm * 1.55); far.append(p + nrm * 9.6)
    ring = near + far[::-1]
    yy = float(np.median([node_y[n] for n in line]))
    return dict(ref='1', name='Exhibition', layer=1, y=r2(yy), elevated=1, p=[[r2(a), r2(b)] for a, b in ring])
try:
    out['platforms'].append(make_exhibition_platform())
    plats.append(out['platforms'][-1])
except Exception as e:
    print('exhibition platform failed', e)

ROUTE_DEF = [
    dict(id='SUB_DN', dir='Down', line='Suburban', wps=[E_W_SUB_IN, 'RS6', 'C3', 'FV2', 'BH2', E_N_SUB_OUT]),
    dict(id='SUB_UP', dir='Up', line='Suburban', wps=[E_N_SUB_IN, 'BH1', 'FV1', 'C1', 'RS4', E_W_SUB_OUT]),
    dict(id='MAIN_DN', dir='Down', line='Main', wps=[E_S_IN, 'RS9', 'C6', 'FV4', 'BH4', E_N_NCL_OUT]),
    dict(id='MAIN_UP', dir='Up', line='Main', wps=[E_N_NCL_IN, 'BH3', 'FV3', 'C5', 'RS8', E_S_OUT]),
    dict(id='FG_DN', dir='Down', line='Suburban', wps=[E_S_IN, 'RS7', 'C4', 'FV2', 'BH2', 'FGX']),
    dict(id='FG_UP', dir='Up', line='Suburban', wps=['FGX', 'BH1', 'FV1', 'C2', 'RS5', E_S_OUT]),
    dict(id='LOOP', dir='Down', line='Main', wps=['RS9', 'C6', 'FV4', VIA_MAYNE_FORK, 'EX1', 'RS9'], prefs=['Down', 'Down', 'Down', 'Up', 'Up'], loop=True),
]

def path_len(nodes):
    return sum(math.hypot(node_xy[a][0] - node_xy[b][0], node_xy[a][1] - node_xy[b][1]) for a, b in zip(nodes, nodes[1:]))
def edge_way(a, b):
    for q, l, wi in G[a]:
        if q == b: return ways[wi]
def nm_path(nodes):
    names = []
    for a, b in zip(nodes, nodes[1:]):
        w = edge_way(a, b); nm = w['name'] or w['service'] or '?'
        if not names or names[-1][0] != nm: names.append([nm, 0])
        names[-1][1] += math.hypot(node_xy[a][0] - node_xy[b][0], node_xy[a][1] - node_xy[b][1])
    return ' > '.join(f"{n} {round(l)}" for n, l in names)

osm_sig = [(node_xy[nid], t.get('ref', '').replace(' ', '')) for nid, t in node_tags.items() if t.get('railway') == 'signal' and t.get('ref')]
signals = []; sig_key = {}; routes_out = []; boards = []; stopmarks = []
ctr = collections.Counter()
TRAIN_LEN = 146.2

for rd in ROUTE_DEF:
    cands = [rd['wps']]
    if 'FGX' in rd['wps']:
        cands = [[e if w == 'FGX' else w for w in rd['wps']] for e in FG_ENDS]
    best = None
    for wl in cands:
        wps = [STOP.get(w, w) for w in wl]
        nodes = route_nodes(wps, rd.get('prefs') or [rd['dir']] * (len(wps) - 1))
        if nodes and (best is None or path_len(nodes) < path_len(best[0])): best = (nodes, wl)
    if best is None:
        print('route', rd['id'], 'FAILED'); continue
    nodes, wl = best
    print('route', rd['id'], 'len', round(path_len(nodes)), 'repeats', len(nodes) - len(set(nodes))); print('   ', nm_path(nodes))
    # ---- densify
    nid = [str(nodes[0])]; pts = [(node_xy[nodes[0]][0], node_y[nodes[0]], node_xy[nodes[0]][1])]; ms = []; tun = []; deg = [len(G[nodes[0]])]
    for a, b in zip(nodes, nodes[1:]):
        w = edge_way(a, b); l = math.hypot(node_xy[a][0] - node_xy[b][0], node_xy[a][1] - node_xy[b][1]); m = max(1, int(math.ceil(l / 20.0)))
        lo, hi = (a, b) if a < b else (b, a)
        for k in range(1, m + 1):
            f = k / m
            if k < m:
                j = k if a == lo else m - k
                nid.append(f"{lo}_{hi}_{j}"); deg.append(2)
            else:
                nid.append(str(b)); deg.append(len(G[b]))
            pts.append((node_xy[a][0] + (node_xy[b][0] - node_xy[a][0]) * f, node_y[a] + (node_y[b] - node_y[a]) * f, node_xy[a][1] + (node_xy[b][1] - node_xy[a][1]) * f))
            ms.append(w['maxspeed'] or (25 if w['service'] else 60)); tun.append(1 if w['kind'] == 'tunnel' else 0)
    dist = [0.0]
    for p, q in zip(pts, pts[1:]): dist.append(dist[-1] + math.hypot(q[0] - p[0], q[2] - p[2]))
    Ltot = dist[-1]
    # for a loop the first node repeats at the end: remember the first occurrence index of each id
    first_idx = {}
    for i, n in enumerate(nid): first_idx.setdefault(n, i)
    def at_d(d):
        d = max(0.0, min(Ltot, d))
        lo_, hi_ = 0, len(dist) - 1
        while hi_ - lo_ > 1:
            mid = (lo_ + hi_) // 2
            if dist[mid] <= d: lo_ = mid
            else: hi_ = mid
        f = (d - dist[lo_]) / max(1e-6, dist[hi_] - dist[lo_]); p, q = pts[lo_], pts[hi_]
        return (p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f), (q[0] - p[0], q[2] - p[2]), lo_
    # ---- stops
    stops = []
    seen_wp = 0
    for w in wl:
        if not isinstance(w, str) or w == 'FGX': continue
        st = ''.join(c for c in w if c.isalpha()); pl = ''.join(c for c in w if c.isdigit())
        target = str(STOP[w])
        idxs = [i for i, n in enumerate(nid) if n == target]
        if rd.get('loop') and w == wl[0]:
            if seen_wp: continue   # closing waypoint of the loop = the first stop
            seen_wp = 1; i = idxs[0]
        else:
            i = idxs[-1] if (rd.get('loop') and len(idxs) > 1 and stops) else idxs[0]
        dstopnode = dist[i]
        # platform extent
        cand = [p for p in plats if p['ref'] == pl]
        bestp = None
        for p in cand:
            cx = sum(q[0] for q in p['p']) / len(p['p']); cz = sum(q[1] for q in p['p']) / len(p['p'])
            dd_ = math.hypot(cx - pts[i][0], cz - pts[i][2])
            if bestp is None or dd_ < bestp[0]: bestp = (dd_, p)
        d0, d1 = dstopnode - 80, dstopnode + 80
        if bestp and bestp[0] < 260:
            ds = []
            for q in bestp[1]['p']:
                bi = min(range(max(0, i - 40), min(len(pts), i + 40)), key=lambda k: math.hypot(pts[k][0] - q[0], pts[k][2] - q[1]))
                if math.hypot(pts[bi][0] - q[0], pts[bi][2] - q[1]) < 12: ds.append(dist[bi])
            if ds and max(ds) - min(ds) > 60: d0, d1 = min(ds), max(ds)
        front = dstopnode + TRAIN_LEN / 2
        if d1 - d0 >= TRAIN_LEN + 6: front = min(max(front, d0 + TRAIN_LEN + 3), d1 - 3)
        stops.append(dict(st=st, name=STATION[st], plat=pl, d0=r1(d0), d1=r1(d1), d=r1(front)))
        (px, py, pz), (hx, hz), _ = at_d(front); hl = math.hypot(hx, hz) or 1
        stopmarks.append(dict(x=r2(px), y=r2(py), z=r2(pz), hx=round(hx / hl, 3), hz=round(hz / hl, 3), t='6'))
    # ---- signals
    def station_near(i):
        b = None
        for code, key in (('RS', 'RS9'), ('C', 'C3'), ('FV', 'FV2'), ('BH', 'BH2'), ('EX', 'EX1')):
            q = node_xy[STOP[key]]; dd_ = math.hypot(pts[i][0] - q[0], pts[i][2] - q[1])
            if b is None or dd_ < b[0]: b = (dd_, code)
        return b[1]
    def snap(d, fwd=False):
        _, _, i = at_d(d)
        if fwd: i += 1
        for off in range(0, 6):
            for k in ((i + off,) if fwd else (i + off, i - off)):
                if 1 <= k < len(nid) - 1 and deg[k] == 2 and deg[k + 1] == 2: return k
        return max(1, min(len(nid) - 2, i))
    mine = {}   # point index -> signal index
    for i in range(1, len(nid)):
        key = (nid[i - 1], nid[i])
        if key in sig_key: mine[i] = sig_key[key]
    def add_signal(d, ctl, fwd=False):
        k = snap(d, fwd)
        for j in mine:
            if abs(dist[j] - dist[k]) < 55: return
        (px, py, pz) = pts[k]; hx, hz = pts[k][0] - pts[k - 1][0], pts[k][2] - pts[k - 1][2]; hl = math.hypot(hx, hz) or 1
        real = None
        for (ox, oz), ref in osm_sig:
            if math.hypot(ox - px, oz - pz) < 14: real = ref
        code = station_near(k)
        rs = next((s for s in stops if s['st'] == 'RS'), None)
        if real: name = real
        elif ctl:
            ctr[(code, rd['dir'])] += 1
            name = f"{SIGPFX[code]}{ctr[(code, rd['dir'])] * 2 - (1 if rd['dir'] == 'Down' else 0):02d}"
        else:
            ch = abs(dist[k] - (rs['d'] if rs else 0)) / 100.0
            n = int(round(ch)); odd = rd['dir'] == 'Down'
            if (n % 2 == 1) != odd: n += 1
            name = f"{'CS' if rd['line'] == 'Suburban' else 'CM'}{n:03d}"
            while any(s['name'] == name for s in signals): n += 2; name = f"{name[:2]}{n:03d}"
        (ax, ay, az), _, _ = at_d(dist[k] - 80.0)
        signals.append(dict(name=name, x=r2(px), y=r2(py), z=r2(pz), hx=round(hx / hl, 3), hz=round(hz / hl, 3), ctl=1 if ctl else 0, real=1 if real else 0,
                            tun=tun[k - 1], ax=r2(ax), ay=r2(ay), az=r2(az)))
        sig_key[(nid[k - 1], nid[k])] = len(signals) - 1; mine[k] = len(signals) - 1
    for s in stops:
        add_signal(s['d'] + 12, True, True)           # platform starting signal
        add_signal(s['d0'] - 30, True)          # home signal protecting the platform
    if not rd.get('loop'): add_signal(60, False)
    for _ in range(40):                          # fill long gaps with automatics
        ks = sorted(mine); ds_ = [dist[k] for k in ks]
        if rd.get('loop'): gaps = [(ds_[i], (ds_[i + 1] if i + 1 < len(ds_) else ds_[0] + Ltot)) for i in range(len(ds_))]
        else: gaps = [(0.0, ds_[0])] + list(zip(ds_, ds_[1:])) + [(ds_[-1], Ltot)]
        a, b = max(gaps, key=lambda g: g[1] - g[0])
        if b - a <= 430: break
        n = int(math.ceil((b - a) / 380.0)); before = len(mine)
        for j in range(1, n): add_signal((a + (b - a) * j / n) % Ltot if rd.get('loop') else a + (b - a) * j / n, False)
        if len(mine) == before: break
    # ---- speed boards
    for i in range(1, len(ms)):
        if ms[i] != ms[i - 1] and dist[i] > 30:
            p = pts[i]
            if all(math.hypot(b['x'] - p[0], b['z'] - p[2]) > 12 for b in boards):
                hx, hz = pts[i + 1][0] - p[0], pts[i + 1][2] - p[2]; hl = math.hypot(hx, hz) or 1
                boards.append(dict(x=r2(p[0]), y=r2(p[1]), z=r2(p[2]), hx=round(hx / hl, 3), hz=round(hz / hl, 3), v=ms[i], tun=tun[i]))
    routes_out.append(dict(id=rd['id'], dir=rd['dir'], line=rd['line'], loop=1 if rd.get('loop') else 0, len=r1(Ltot),
                           pts=[[r2(a), r2(b), r2(c)] for a, b, c in pts], nid=nid, ms=ms, tun=tun, stops=stops,
                           sigs=[[k, mine[k]] for k in sorted(mine)]))
    print('    stops', [(s['st'] + s['plat'], round(s['d']), round(s['d1'] - s['d0'])) for s in stops], 'signals', len(mine))
out['routes'] = routes_out; out['signals'] = signals; out['boards'] = boards; out['stopmarks'] = stopmarks
print('signals', len(signals), 'real-named', sum(s['real'] for s in signals), 'boards', len(boards))
if os.environ.get('RDEBUG'):
    for w in ways:
        if 'Cross River' in w['name']:
            a, b = w['nodes'][0], w['nodes'][-1]
            print(w['id'], w['kind'], len(w['nodes']), [round(v) for v in node_xy[a]], 'deg', len(G[a]), [round(v) for v in node_xy[b]], 'deg', len(G[b]), 'has EX1', STOP['EX1'] in w['nodes'])
    st0 = (None, VIA_MAYNE_FORK)
    r = leg((None, STOP['FV4']), VIA_MAYNE_FORK, 'Down'); st0 = r[2]
    for w in ways:
        if 'Cross River' in w['name']:
            for n in (w['nodes'][0], w['nodes'][len(w['nodes']) // 2], w['nodes'][-1]):
                r = leg(st0, n, 'Up')
                print('   to', w['id'], [round(v) for v in node_xy[n]], (round(r[0]), nm_path(r[1])) if r else None)
