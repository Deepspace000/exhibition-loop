"""The route of the Bicentennial Bikeway along Coronation Drive, from the Regatta at Toowong to North Quay: python tools/make_riverwalk.py   writes data/riverwalk.json
Source: OpenStreetMap (the cycleways of that name, in data/scene.json and the raw roads of the western section)."""
import json, math, os
from shapely.geometry import LineString, Point
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..', 'data'); gx = lambda q: ((q['lon'] - 153.027) * 98782.386, -(q['lat'] + 27.455) * 110750)
segs = [[tuple(p) for p in r['p']] for r in json.load(open(os.path.join(D, 'scene.json'), encoding='utf8'))['roads'] if r['k'] == 'cycleway' and r['p'][0][0] < -100 and 900 < r['p'][0][1] < 2500]
for e in json.load(open(os.path.join(D, 'west', 'roads.json')))['elements']:
    if e['type'] == 'way' and e.get('tags', {}).get('name') == 'Bicentennial Bikeway': segs.append([gx(q) for q in e['geometry']])
# one line: from the western end, always on to the piece that starts nearest where the last one stopped
start = min((p for s in segs for p in (s[0], s[-1])), key=lambda p: p[0]); line = []; left = segs[:]; cur = start
while left:
    k, s = min(enumerate(left), key=lambda q: min(math.dist(cur, q[1][0]), math.dist(cur, q[1][-1]))); d0, d1 = math.dist(cur, s[0]), math.dist(cur, s[-1])
    if min(d0, d1) > 25: break
    left.pop(k)
    if len(line) > 2 and all(LineString(line).distance(Point(q)) < 4 for q in (s[0], s[-1], s[len(s) // 2])): continue      # the same piece twice (the city's copy of a way cut at the edge)
    print('  piece', [round(v) for v in s[0]], [round(v) for v in s[-1]], round(min(d0, d1), 1))
    s = s if d0 <= d1 else s[::-1]; line += [p for p in s if not line or math.dist(p, line[-1]) > 0.5]; cur = line[-1]
out = [line[0]]; acc = 0      # a point every 3 m
for a, b in zip(line, line[1:]):
    l = math.dist(a, b); t = 3 - acc
    while t <= l: out.append((a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l)); t += 3
    acc = (acc + l) % 3
out = out[:next((i for i, q in enumerate(out) if q[0] > -1185), len(out))]      # Coronation Drive ends at the William Jolly Bridge
json.dump(dict(p=[[round(x, 1), round(z, 1)] for x, z in out]), open(os.path.join(D, 'riverwalk.json'), 'w')); print(len(out), 'points', round(len(out) * 3), 'm from', [round(v) for v in out[0]], 'to', [round(v) for v in out[-1]], 'pieces not used', len(left))
