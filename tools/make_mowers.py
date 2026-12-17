"""Back yards where somebody mows the lawn: python tools/make_mowers.py   writes data/mowers.json
Looks behind ordinary houses (away from their street) for a free piece of lawn, and takes four in every 800 m square: [x, z, direction the house faces, half width, half depth]."""
import json, math, os, random, re
from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); ids = re.findall(r"'([a-z0-9]+)'", re.search(r'LINES = \[(.*?)\]', open(os.path.join(D, '..', 'src', 'lines.js'), encoding='utf8').read()).group(1)); out = []; per = {}
for n in ['scene'] + ids:
    d = json.load(open(f'{D}/scene.json' if n == 'scene' else f'{D}/linesrc/{n}.json', encoding='utf8')); rnd = random.Random(n)
    B = [Polygon(b['p']).buffer(0) for b in d['buildings']]; tb = STRtree(B); R = [(LineString([q[:2] for q in r['p']]), r) for r in d['roads'] if len(r['p']) > 1]; tr = STRtree([q[0] for q in R]); bad = [Polygon(a['p']).buffer(0) for a in d['areas'] if a['k'] in ('water', 'pool', 'parking', 'wood', 'scrub', 'railway', 'construction', 'yard', 'pitch') and len(a['p']) > 3]; ta = STRtree(bad)
    rails = STRtree([LineString([q[:2] for q in r['p']]).buffer(8) for r in d['rails'] if len(r.get('p', [])) > 1]); T = STRtree([Point(t[0], t[1]).buffer(1.2) for t in d['trees']] or [Point(9e9, 9e9)]); order = list(range(len(B))); rnd.shuffle(order)
    for i in order:
        b = d['buildings'][i]; p = B[i]
        if b.get('c', '') not in ('', 'house', 'detached', 'residential') or not 75 < p.area < 330 or b['h'] > 8.5 or p.geom_type != 'Polygon': continue
        c = p.centroid; key = (int(c.x // 800), int(c.y // 800))
        if per.get(key, 0) >= 4: continue
        near = [k for k in tr.query(c.buffer(45)) if R[k][1]['w'] > 4 and R[k][1]['k'] in ('residential', 'tertiary', 'unclassified', 'secondary', 'living_street')]
        if not near: continue
        k = min(near, key=lambda k: R[k][0].distance(c)); l = R[k][0]; s = l.interpolate(l.project(c)); L = math.hypot(s.x - c.x, s.y - c.y)
        if not 8 < L < 40: continue
        r = p.minimum_rotated_rectangle; q = list(r.exterior.coords); E = [(q[j + 1][0] - q[j][0], q[j + 1][1] - q[j][1]) for j in range(2)]; best = max(((e[0] * g, e[1] * g) for e in E for g in (1, -1)), key=lambda e: (e[0] * (s.x - c.x) + e[1] * (s.y - c.y)) / math.hypot(*e)); m = math.hypot(*best); f = (best[0] / m, best[1] / m); t = (f[1], -f[0])
        back = max(-((x - c.x) * f[0] + (z - c.y) * f[1]) for x, z in p.exterior.coords); wide = min(13, max(abs((x - c.x) * t[0] + (z - c.y) * t[1]) for x, z in p.exterior.coords) * 2)
        for W, H in ((wide, 10), (wide, 7.5), (8, 7), (7, 5.5)):
            o = back + 1.6 + H / 2; x, z = c.x - f[0] * o, c.y - f[1] * o; Y = Polygon([(x + t[0] * W / 2 * a + f[0] * H / 2 * e, z + t[1] * W / 2 * a + f[1] * H / 2 * e) for a, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
            if len(tb.query(Y.buffer(.8), 'intersects')) or any(R[k][0].distance(Y) < R[k][1]['w'] / 2 + 2.5 for k in tr.query(Y.buffer(12))) or len(ta.query(Y, 'intersects')) or len(rails.query(Y, 'intersects')) or len(T.query(Y, 'intersects')): continue
            out.append([round(x, 1), round(z, 1), round(math.atan2(f[0], f[1]), 3), round(W / 2 - .5, 1), round(H / 2 - .5, 1)]); per[key] = per.get(key, 0) + 1; break
    print(n, len(out), flush=True)
json.dump(out, open(f'{D}/mowers.json', 'w'), separators=(',', ':')); print(len(out), 'yards in', len(per), 'squares', os.path.getsize(f'{D}/mowers.json') // 1024, 'KB')
