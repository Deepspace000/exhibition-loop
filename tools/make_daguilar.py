# D'Aguilar Range (Astra's model): copy Range.js, its tiles and credits into daguilar/, and write daguilar/place.json:
# the outline of its 12 localities (world metres, simplified), its box and its Go To places.
# usage: python tools/make_daguilar.py <unzipped DAguilarRange folder>
import sys, os, json, csv, shutil
src = sys.argv[1]; out = 'daguilar'; os.makedirs(out + '/tiles', exist_ok=True)
X = lambda lo: (lo - 153.027) * 98782.386; Z = lambda la: -(la + 27.455) * 110750
for f in ('Range.js', 'CREDITS.md', 'THREE-LICENSE.txt'): shutil.copy(os.path.join(src, f), out)
for f in os.listdir(os.path.join(src, 'tiles')):
    if f != 'ride.bin': shutil.copy(os.path.join(src, 'tiles', f), out + '/tiles')
def simp(r, tol=6.0):      # Douglas-Peucker
    if len(r) < 4: return r
    a, b = r[0], r[-1]; dx, dz = b[0] - a[0], b[1] - a[1]; L = (dx * dx + dz * dz) ** 0.5 or 1; m, k = 0, 0
    for i in range(1, len(r) - 1):
        d = abs((r[i][0] - a[0]) * dz - (r[i][1] - a[1]) * dx) / L
        if d > m: m, k = d, i
    return simp(r[:k + 1], tol)[:-1] + simp(r[k:], tol) if m > tol else [a, b]
rings = []
for fn in ('boundaries.geojson', 'road-edge.geojson'):
    J = json.load(open(os.path.join(src, fn)))
    for g in [f['geometry'] for f in J['features']] if 'features' in J else [J]:
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        for p in polys:
            q = [[round(X(a), 1), round(Z(b), 1)] for a, b in p[0]]; h = len(q) // 2
            r = simp(q[:h + 1])[:-1] + simp(q[h:])      # (a closed ring: in two halves)
            if len(r) >= 4: rings.append(r)
xs = [p[0] for r in rings for p in r]; zs = [p[1] for r in rings for p in r]
places = []
for row in csv.DictReader(open(os.path.join(src, 'locations.csv'), encoding='utf8')):
    t = [float(row[k]) for k in ('target_x', 'target_y', 'target_z', 'offset_x', 'offset_y', 'offset_z')]
    places.append([row['view'], t[0], t[1], t[2], t[0] + t[3], t[1] + t[4], t[2] + t[5]])
json.dump({'box': [min(xs), min(zs), max(xs), max(zs)], 'mask': rings, 'places': places}, open(out + '/place.json', 'w'), separators=(',', ':'))
print(len(rings), 'rings', sum(len(r) for r in rings), 'points', len(places), 'places', [round(v) for v in (min(xs), min(zs), max(xs), max(zs))])
