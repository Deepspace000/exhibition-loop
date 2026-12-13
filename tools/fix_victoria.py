"""Victoria Bridge (the South East Busway over the river): one level deck with three bus lanes, the two-way cycle path and a footpath on each side.
Run after road_levels.py and after make_streets.py; it changes data/scene.json and data/streets.json. Running it twice changes nothing more."""
import json, math, os
D = os.path.join(os.path.dirname(__file__), '..', 'data')
S = json.load(open(os.path.join(D, 'scene.json'), encoding='utf8')); T = json.load(open(os.path.join(D, 'streets.json'), encoding='utf8')); R = S['roads']
if S['meta'].get('victoria'): raise SystemExit('already done')
A, B = (-686.2, 1980.2), (-496.2, 1870.4)
def find(k, a, b):
    g = [i for i, r in enumerate(R) if r['k'] == k and r.get('hy') and math.dist(r['p'][0], a) < 3 and math.dist(r['p'][-1], b) < 3]; assert len(g) == 1, (k, a, b, g); return g[0]
MAIN, CITY, RIGHT, LEFT, OUT, IN = find('busway', (-686, 1980), (-521, 1885)), find('busway', (-521, 1885), (-496, 1870)), find('busway', (-496, 1870), (-451, 1843)), find('busway', (-496, 1870), (-458, 1842)), find('busway', (-686, 1980), (-720, 2007)), find('busway', (-723, 2003), (-686, 1980))
CYC, FOOT, UP = find('cycleway', (-436, 1846), (-717, 2014)), find('footway', (-714, 2018), (-434, 1849)), find('cycleway', (-457, 1837), (-725, 1995))
a, b = R[MAIN]['p'][0], R[CITY]['p'][-1]; L = math.dist(a, b); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
st = lambda q: ((q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1], -(q[0] - a[0]) * u[1] + (q[1] - a[1]) * u[0])
# the height of the deck along the bridge comes from the bus lanes
prof = sorted((st(q)[0], y) for i in (IN, MAIN, CITY, RIGHT) for q, y in zip(R[i]['p'], R[i]['hy']))
def at(s):
    if s <= prof[0][0]: return prof[0][1]
    for (s0, y0), (s1, y1) in zip(prof, prof[1:]):
        if s <= s1: return y0 + (y1 - y0) * ((s - s0) / (s1 - s0) if s1 > s0 else 1)
    return prof[-1][1]
smooth = lambda s: sum(at(s + o) for o in range(-15, 16, 5)) / 7
def ease(t): t = max(0, min(1, t)); return t * t * (3 - 2 * t)
for i in (MAIN, CITY, RIGHT, LEFT, OUT, IN, CYC, FOOT, UP):
    r = R[i]; new = []
    for q, y in zip(r['p'], r['hy']):
        s, o = st(q); w = ease((s + 45) / 30) * ease((292 - s) / 45) if i in (CYC, FOOT, UP) else ease((s + 40) / 25) * ease((268 - s) / 20); new.append(round(y + (smooth(s) - y) * w, 2))
    r['hy'] = new
# three lanes lie 1.7 m to the downstream side of the line on the map, between the two paths
for i in (MAIN, CITY, RIGHT, LEFT, OUT, IN):
    new = []
    for q in R[i]['p']:
        s, o = st(q); m = 1.7 * ease((s + 30) / 30) * ease((258 - s) / 25); new.append([round(q[0] - u[1] * m, 2), round(q[1] + u[0] * m, 2)])
    R[i]['p'] = new
for i in (MAIN, CITY, RIGHT): R[i]['w'] = 10.5; T['lanes'][str(i)] = [2, 1, 0]
R[LEFT]['w'] = 5.6
S['meta']['victoria'] = 1
print([R[i]['hy'][::6] for i in (MAIN, UP, CYC, FOOT)])
for n, v in (('scene.json', S), ('streets.json', T)): json.dump(v, open(os.path.join(D, n), 'w', encoding='utf8', newline='\n'), separators=(',', ':'), ensure_ascii=False)
