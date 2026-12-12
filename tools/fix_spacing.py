"""Run after build_scene.py. Moves two tracks apart where the map data draws them closer together than two trains are wide.
Safe to run twice."""
import json, math, os
F = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'scene.json')
S = json.load(open(F, encoding='utf8')); R = {r['id']: r for r in S['routes']}

def lateral(poly, x, z):          # signed distance of a point from a line
    best = (1e9, 0, 0, 0)
    for a, b in zip(poly, poly[1:]):
        dx, dz = b[0] - a[0], b[2] - a[2]; L2 = dx * dx + dz * dz or 1; t = max(0, min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / L2))
        px, pz = a[0] + dx * t, a[2] + dz * t; d = math.hypot(x - px, z - pz)
        if d < best[0]: L = math.sqrt(L2); nx, nz = dz / L, -dx / L; s = (x - px) * nx + (z - pz) * nz; best = (d, math.copysign(d, s), nx, nz)
    return best

def spread(move, ref, box, gap):
    ref_p, mv = R[ref]['pts'], [p[:] for p in R[move]['pts']]; done = {}
    inside = lambda x, z: box[0] < x < box[1] and box[2] < z < box[3]
    def shift(x, z):
        d, s, nx, nz = lateral(ref_p, x, z)
        if d >= gap or d < 1: return x, z
        k = math.copysign(gap - d, s); return round(x + nx * k, 2), round(z + nz * k, 2)
    moved = {(p[0], p[2]) for p in mv if inside(p[0], p[2])}; ids = {i for i, p in zip(R[move]['nid'], mv) if (p[0], p[2]) in moved}
    for r in S['routes']:
        for i, p in zip(r['nid'], r['pts']):
            if i in ids and r['id'] != ref: p[0], p[2] = shift(p[0], p[2]); done[i] = 1
    for r in S['rails']:
        for i, p in zip(r['n'], r['p']):
            if str(i) in ids: p[0], p[2] = shift(p[0], p[2])
    for k in ('signals', 'boards', 'stopmarks'):
        for o in S[k]:
            if inside(o['x'], o['z']) and lateral(mv, o['x'], o['z'])[0] < 0.4: o['x'], o['z'] = shift(o['x'], o['z']); print(' ', k, o.get('name', ''))
            if 'ax' in o and inside(o['ax'], o['az']) and lateral(mv, o['ax'], o['az'])[0] < 0.4: o['ax'], o['az'] = shift(o['ax'], o['az'])
    near = min((lateral([[x, 0, z] for x, z in q['p']], p[0], p[2])[0], q['name']) for q in S['platforms'] for p in R[move]['pts'] if inside(p[0], p[2]))
    print(move, 'from', ref, len(done), 'points; nearest platform edge', round(near[0], 2), near[1])

spread('MAIN_UP', 'FG_DN', (-185, -50, 1135, 1262), 3.65)
spread('SUB_UP', 'FG_DN', (-260, -205, 1296, 1320), 5.0)
spread('SUB_DN', 'SUB_UP', (-1500, -1312, 1215, 1290), 3.6)
json.dump(S, open(F, 'w'), separators=(',', ':'))
