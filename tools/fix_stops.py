# The stop point of a train at a platform shorter than the train: centre the train on the platform.
# Run once on data/scene.json (keeps the old stop as d_old, so running it again changes nothing).
import json, math
P = 'data/scene.json'; S = json.load(open(P, encoding='utf8')); HALF = 72
def at(pts, d):
    a = 0
    for p, q in zip(pts, pts[1:]):
        l = math.hypot(q[0] - p[0], q[2] - p[2])
        if a + l >= d and l: t = (d - a) / l; return [p[i] + (q[i] - p[i]) * t for i in range(3)], ((q[0] - p[0]) / l, (q[2] - p[2]) / l)
        a += l
    return pts[-1], (1, 0)
it = list(S['routes'].values()) if isinstance(S['routes'], dict) else S['routes']
shift = {}
for R in it:
    for s in R['stops']:
        if s['d0'] >= 0 and s['d1'] - s['d0'] < 151 and 'd_old' not in s:
            new = round((s['d0'] + s['d1']) / 2 + HALF, 1)
            if abs(new - s['d']) > 4: shift.setdefault(s['st'] + s['plat'], round(new - s['d'], 1))
for R in it:
    for s in R['stops']:
        k = shift.get(s['st'] + s['plat'])
        if k is None or 'd_old' in s: continue
        o, _ = at(R['pts'], s['d']); s['d_old'] = s['d']; s['d'] = round(s['d'] + k, 1); n, h = at(R['pts'], s['d'])
        for m in S['stopmarks']:
            if math.hypot(m['x'] - o[0], m['z'] - o[2]) < 2: m.update(x=round(n[0], 2), y=round(n[1], 2), z=round(n[2], 2), hx=round(h[0], 3), hz=round(h[1], 3))
        print(s['st'] + s['plat'], s['d_old'], '->', s['d'])
json.dump(S, open(P, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
