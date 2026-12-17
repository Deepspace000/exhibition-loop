"""The closed roofs of the big forests round Deception Bay and on Bribie Island: python tools/make_canopy.py   writes data/canopy.json
A forest of 800 hectares has half a million trees. Here its inside becomes one surface of tree tops (src/canopy.js); real trees stand along its edges, roads and tracks.
For each section: a grid of 16 m cells, row by row, as runs of 0 = nothing, 1 = forest, 2 = low scrub."""
import json, os, numpy as np, shapely
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); C = 16; out = {}
for n in 'griffin northlakes decwest burpengary beachmere godwin bribie woorim whitepatch'.split():
    d = json.load(open(f'{D}/linesrc/{n}.json', encoding='utf8')); m = d['meta']; P = lambda a: Polygon(a['p']).buffer(0)
    W = {k: unary_union([p for p in (P(a) for a in d['areas'] if a['k'] == k) if p.area > 150000]) for k in ('wood', 'scrub')}
    if W['wood'].is_empty and W['scrub'].is_empty: continue
    no = unary_union([LineString([q[:2] for q in r['p']]).buffer(r['w'] / 2 + (5 if r['w'] > 4 else 3)) for r in d['roads'] if len(r['p']) > 1] + [Polygon(b['p']).buffer(13) for b in d['buildings'] if len(b['p']) > 2] + [P(a).buffer(7) for a in d['areas'] if a['k'] not in ('wood', 'scrub')] + [LineString([q[:2] for q in r['p']]).buffer(12) for r in d['rails'] if len(r.get('p', [])) > 1])
    i0, j0, i1, j1 = [int(v // C) for v in (m['xmin'], m['zmin'], m['xmax'], m['zmax'])]; w, h = i1 - i0 + 1, j1 - j0 + 1; X, Z = np.meshgrid((np.arange(w) + i0 + .5) * C, (np.arange(h) + j0 + .5) * C); pt = shapely.points(X.ravel(), Z.ravel()); sq = shapely.box(X.ravel() - C / 2, Z.ravel() - C / 2, X.ravel() + C / 2, Z.ravel() + C / 2)
    inside = Polygon(m.get('poly') or m['outline']).buffer(-12); G = np.zeros(w * h, 'u1')
    for v, k in ((2, 'scrub'), (1, 'wood')): shapely.prepare(W[k]); G[shapely.contains(W[k], pt)] = v
    shapely.prepare(no); shapely.prepare(inside); G[shapely.intersects(no, sq) | ~shapely.contains(inside, pt)] = 0
    cut = np.flatnonzero(np.diff(G)) + 1; st = np.r_[0, cut]; ln = np.diff(np.r_[st, len(G)]); out[n] = [i0, j0, w, h, [int(a) for p in zip(G[st], ln) for a in p]]; print(n, 'forest', round((G == 1).sum() * C * C / 1e4), 'ha, scrub', round((G == 2).sum() * C * C / 1e4), 'ha')
json.dump(out, open(f'{D}/canopy.json', 'w'), separators=(',', ':')); print(os.path.getsize(f'{D}/canopy.json') // 1024, 'KB')
