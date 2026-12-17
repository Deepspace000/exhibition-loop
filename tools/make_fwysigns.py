# Where the road signs of the motorways stand: data/fwysigns.json, drawn by src/fwysigns.js.      python tools/make_fwysigns.py
# Worked out from the roads of the map: start of a motorway, speed signs, "trucks entering" before a ramp joins, "wrong way" at the foot of an exit, green signs with the towns ahead.
import collections, glob, json, math, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); d2 = lambda a, b: math.hypot(a[0] - b[0], a[1] - b[1])
F = [json.load(open(f, encoding='utf8')) for f in ['data/scene.json'] + sorted(glob.glob('data/lines/*.json'))]; W = json.load(open('data/westfwy.json', encoding='utf8'))
roads, seen = [], set()
for q in F:
    for r in q['roads']:
        k = (r.get('k'), tuple(map(tuple, (r['p'][0][:2], r['p'][-1][:2]))), len(r['p']))
        if k not in seen and len(r['p']) > 1: seen.add(k); roads.append(dict(p=[p[:2] for p in r['p']], w=r['w'], k=r['k'], n=r.get('n') or '', br=r.get('br'), tn=r.get('tn'), ms=r.get('ms') or 0, ow=r.get('ow')))
roads = [r for r in roads if not (r['n'] == 'Western Freeway' and all(p[0] > -5500 and p[1] < 3000 for p in r['p']))]
for r in W['roads']: roads.append(dict(p=r['p'], w=max(r['w']) * 3.5 + 4.6, k=r['k'], n=r['n'], br=0, tn=0, ms=90, ow=1, wf=1))
MW = [r for r in roads if r['k'] == 'motorway' and r['n'] != 'Port Drive']; LK = [r for r in roads if r['k'] == 'motorway_link']; C = 60
grid = collections.defaultdict(list)      # every stretch of road, to keep the posts off the tar
for r in roads:
    if r['tn'] or r['w'] < 1 or r['k'] == 'none': continue
    for a, b in zip(r['p'], r['p'][1:]):
        for i in range(int(min(a[0], b[0]) // C), int(max(a[0], b[0]) // C) + 1):
            for j in range(int(min(a[1], b[1]) // C), int(max(a[1], b[1]) // C) + 1): grid[i, j].append((a, b, r['w'] / 2))
rails = collections.defaultdict(list); houses = collections.defaultdict(list)
for q in F:
    for r in q.get('rails', []):
        for p in r['p']: rails[int(p[0] // 10), int(p[2 if len(p) > 2 else 1] // 10)].append((p[0], p[2] if len(p) > 2 else p[1]))
    for b in q['buildings']: houses[int(b['p'][0][0] // 100), int(b['p'][0][1] // 100)].append(b['p'])
def seg(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz or 1))); return math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1])
def inside(P, x, z):
    c = False
    for a, b in zip(P, P[1:] + P[:1]):
        if (a[1] > z) != (b[1] > z) and x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]: c = not c
    return c
def free(p, pad=0.7):
    i, j = int(p[0] // C), int(p[1] // C)
    if any(seg(p, a, b) < w + pad for I in (-1, 0, 1) for J in (-1, 0, 1) for a, b, w in grid.get((i + I, j + J), ())): return False
    i, j = int(p[0] // 10), int(p[1] // 10)
    if any(d2(p, q) < 5 for I in (-1, 0, 1) for J in (-1, 0, 1) for q in rails.get((i + I, j + J), ())): return False
    i, j = int(p[0] // 100), int(p[1] // 100); return not any(inside(P, *p) for I in (-1, 0, 1) for J in (-1, 0, 1) for P in houses.get((i + I, j + J), ()))
# ---- carriageways: the pieces of one direction joined end to end
def chains(L):
    L = list(L); st = collections.defaultdict(list)
    for r in L: st[round(r['p'][0][0] / 2), round(r['p'][0][1] / 2)].append(r)
    def nxt(r):
        e = r['p'][-1]; c = [q for i in (-1, 0, 1) for j in (-1, 0, 1) for q in st.get((round(e[0] / 2) + i, round(e[1] / 2) + j), ()) if q is not r and d2(q['p'][0], e) < 2.2]; v = (e[0] - r['p'][-2][0], e[1] - r['p'][-2][1])
        def turn(q): u = (q['p'][1][0] - q['p'][0][0], q['p'][1][1] - q['p'][0][1]); return (u[0] * v[0] + u[1] * v[1]) / (math.hypot(*u) * math.hypot(*v) or 1)
        c = [q for q in c if turn(q) > 0.5]; return max(c, key=lambda q: (q['n'] == r['n'], turn(q))) if c else None
    N = {id(r): nxt(r) for r in L}; took = {}
    for r in L:
        q = N[id(r)]
        if q is not None: took.setdefault(id(q), r)
    out, used = [], set()
    for r in [r for r in L if id(r) not in took] + L:
        if id(r) in used: continue
        ch = []; q = r
        while q is not None and id(q) not in used: used.add(id(q)); ch.append(q); t = N[id(q)]; q = t if t is not None and took.get(id(t)) is q else None
        P = []
        for q in ch:
            for i, p in enumerate(q['p']):
                if P and i == 0 and d2(P[-1]['p'], p) < 2.2: P[-1]['r'] = q; continue
                P.append({'p': p, 'r': q})
        d = 0
        for i, q in enumerate(P): d += d2(P[i - 1]['p'], q['p']) if i else 0; q['d'] = d
        out.append({'P': P, 'L': d})
    return out
def at(c, d):      # place, direction and road, d metres along
    P = c['P']; d = max(0, min(c['L'], d)); i = next((i for i in range(1, len(P)) if P[i]['d'] >= d), len(P) - 1); a, b = P[i - 1], P[i]; l = b['d'] - a['d'] or 1; f = (d - a['d']) / l
    return (a['p'][0] + (b['p'][0] - a['p'][0]) * f, a['p'][1] + (b['p'][1] - a['p'][1]) * f), ((b['p'][0] - a['p'][0]) / l, (b['p'][1] - a['p'][1]) / l), a['r']
OUT = []
def put(c, d, side, kind, text=None, back=False, tries=(0, 12, -12, 24, -24, 40, -40, 60, -60), gap=26, off=(2.2, 3.4, 5.2)):
    for t in tries:
        if not 2 < d + t < c['L'] - 2: continue
        p, u, r = at(c, d + t)
        if r['br'] or r['tn']: continue
        for o in off:
            o += r['w'] / 2; q = (p[0] + u[1] * o * side, p[1] - u[0] * o * side); yaw = math.atan2(-u[0], -u[1]) if not back else math.atan2(*u)
            if not free(q) or any(d2(q, s[1:3]) < gap and not (s[0] == kind and d2(q, s[1:3]) > 9 and abs(s[5] - side) > 1) for s in OUT) or any(s[0] == kind and s[4] == text and d2(q, s[1:3]) < 150 and math.cos(s[3] - yaw) > 0.7 and s[5] == side for s in OUT): continue
            OUT.append([kind, round(q[0], 1), round(q[1], 1), round(yaw, 3), text, side]); return True
    return False
GO = {  # name: (route, axis that tells the two ways apart, towns towards + and towards -)
 'Ipswich Motorway': ('M7', 0, ['Brisbane', 'Rocklea'], ['Ipswich', 'Toowoomba']), 'Gateway Motorway': ('M1', 1, ['Gold Coast', 'Port of Brisbane'], ['Airport', 'Sunshine Coast']), 'Bruce Highway': ('M1', 1, ['Brisbane', 'Gold Coast'], ['Caboolture', 'Sunshine Coast']),
 'Port of Brisbane Motorway': ('M4', 0, ['Port of Brisbane', 'Wynnum'], ['City', 'Gateway Mwy']), 'Gympie Arterial Road': ('M3', 1, ['Chermside', 'City'], ['Strathpine', 'Caboolture']), 'Centenary Motorway': ('M5', 1, ['Ipswich', 'Springfield'], ['Toowong', 'City']), 'Western Freeway': ('M5', 1, ['Ipswich', 'Toowoomba'], ['Toowong', 'City']),
 'Inner City Bypass': ('M3', 0, ['Airport', 'Bowen Hills'], ['Toowong', 'Ipswich']), 'Cunningham Highway': ('15', 1, ['Warwick', 'Yamanto'], ['Brisbane', 'Dinmore']), 'Warrego Highway': ('M2', 0, ['Brisbane', 'Ipswich'], ['Toowoomba', 'Gatton']), 'Pacific Motorway': ('M3', 1, ['Gold Coast', 'Logan'], ['City', 'Airport']),
 'Logan Motorway': ('M2', 0, ['Gold Coast', 'Logan'], ['Ipswich', 'Toowoomba']), 'Southern Cross Way': ('M7', 1, ['Gateway Mwy', 'City'], ['Airport', 'Gateway Mwy'])}
# the Western Freeway from the Toowong roundabout, with the signs that stand there
CM, CL = chains(MW), chains(LK); bike = W['bike']
wf = max((c for c in CM if c['P'][0]['r'].get('wf') and c['P'][0]['r']['n'] == 'Western Freeway' and c['P'][0]['p'][0] > -4700), key=lambda c: c['L'])
near = lambda c, q: min(c['P'], key=lambda p: d2(p['p'], q))['d']
fine = [((a[0] + (b[0] - a[0]) * t / 20), (a[1] + (b[1] - a[1]) * t / 20)) for a, b in zip(bike, bike[1:]) for t in range(21)]
X = min((d2(at(wf, d)[0], q), d) for d in range(0, 600, 4) for q in fine)[1]; print('the overpass is', X, 'm along')
few = (0, -4, 4, -8, 8, -14, 14)
for a in [(X - 95, 1, 'truck', 'R'), (X - 95, -1, 'truck', 'R'), (X - 80, -1, 'green', 'Western Freeway|M5|Ipswich|Toowoomba'), (X - 46, -1, 'start'), (X - 14, 1, 'limit', 90), (X - 14, -1, 'limit', 90), (X + 42, -1, 'merge', 'R')]: print(a[2], put(wf, *a[:3], a[3] if len(a) > 3 else None, tries=few, gap=5, off=(2.2, 1.1, 3.4, 5, 7, 9)))
other = next(c for c in CM if c is not wf and c['P'][0]['r']['n'] == 'Western Freeway' and c['L'] > 900 and d2(at(wf, X)[0], min((p['p'] for p in c['P']), key=lambda p: d2(p, at(wf, X)[0]))) < 60); print('wrong', put(other, near(other, at(wf, X)[0]), -1, 'wrong', back=True, tries=few, gap=5, off=(2.2, 1.1, 3.4, 5)), put(other, near(other, at(wf, X)[0]), 1, 'wrong', back=True, tries=few, gap=5, off=(2.2, 1.1, 3.4, 5)))
# ---- everywhere
pts = collections.defaultdict(list)
for c in CM:
    for q in c['P']: pts[int(q['p'][0] // 4), int(q['p'][1] // 4)].append((q['p'], c, q['d']))
hit = lambda p: next(((c, d) for i in (-1, 0, 1) for j in (-1, 0, 1) for q, c, d in pts.get((int(p[0] // 4) + i, int(p[1] // 4) + j), ()) if d2(p, q) < 2.2), None)
plain = collections.defaultdict(list)
for r in roads:
    if not r['k'].startswith('motorway') and r['w'] > 4.5:
        for p in r['p']: plain[int(p[0] // 4), int(p[1] // 4)].append(p)
street = lambda p: any(d2(p, q) < 2.2 for i in (-1, 0, 1) for j in (-1, 0, 1) for q in plain.get((int(p[0] // 4) + i, int(p[1] // 4) + j), ()))
for c in CM: c['in'] = []
for c in CL:
    a, b = c['P'][0]['p'], c['P'][-1]['p']; h, e = hit(b), hit(a)
    if h and c['L'] > 60:      # joins a motorway: from which side?
        m, d = h; p, u, _ = at(m, d - 25); q = at(c, c['L'] - 25)[0]; m['in'].append((d, 'L' if (q[0] - p[0]) * u[1] - (q[1] - p[1]) * u[0] > 0 else 'R'))
        if street(a): put(c, 16, 1, 'start', gap=12, tries=(0, 8, 16, 28))
    if e and street(b) and c['L'] > 60:
        for s in (1, -1): put(c, c['L'] - 20, s, 'wrong', back=True, tries=(0, -8, -16, 6, -26), gap=8)
        put(c, 70, 1, 'exit', None, tries=(0, 10, -10, 20), gap=14)
for c in CM:
    n0 = c['P'][0]['r']['n']
    if c['L'] < 250: continue
    ms = lambda d: min(110, max(60, at(c, d)[2]['ms'] or 80))
    if street(c['P'][0]['p']): put(c, 30, 1, 'start')
    if street(c['P'][-1]['p']): put(c, c['L'] - 30, 1, 'end')
    for k, (d, s) in enumerate(sorted(c['in'])):
        for side in (1, -1): put(c, d - 130, side, 'truck' if k % 2 == 0 else 'merge', s, gap=20)
        put(c, d + 110, 1, 'limit', ms(d + 110)); nm = at(c, min(c['L'], d + 260))[2]['n']
        if nm in GO: r, ax, plus, minus = GO[nm]; a, b = at(c, d)[0], at(c, d + 500)[0]; t = plus if b[ax] > a[ax] else minus; put(c, d + 260, 1, 'green', '|'.join([nm, r, *t]))
    d = 120
    while d < c['L'] - 80: put(c, d, 1, 'limit', ms(d), tries=(0, 20, -20, 45, -45, 80, 120)) if not any(s[0] == 'limit' and d2(s[1:3], at(c, d)[0]) < 500 and math.cos(s[3] - math.atan2(-at(c, d)[1][0], -at(c, d)[1][1])) > 0.8 for s in OUT) else 0; d += 700
for s in OUT: s.pop()
json.dump({'signs': OUT}, open('data/fwysigns.json', 'w', encoding='utf8'), separators=(',', ':')); print(len(OUT), collections.Counter(s[0] for s in OUT), collections.Counter(str(s[4]) for s in OUT if s[0] in ('limit', 'green')), os.path.getsize('data/fwysigns.json'))
