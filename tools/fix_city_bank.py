# The railway embankment beside Railway Terrace, east of Milton station (old city map, x -1876 ... -1655).
# The city's ground dropped from track level to street level inside one 5 m cell, on a slant to the grid, which drew a saw-tooth bank
# that reached into the street. This gives the south side one even bank: track level up to 4 m from the outer rail, street level from 10 m.
# Safe to run again: it works from the track and street levels, not from the old bank. Run: python tools/fix_city_bank.py
import json, base64, numpy as np
from scipy.ndimage import minimum_filter
from scipy.spatial import cKDTree
p = 'data/scene.json'; S = json.load(open(p, encoding='utf8')); m = S['meta']; c = m['cell']
H = np.frombuffer(base64.b64decode(S['height']), '<i2').astype(float).reshape(m['nz'], m['nx']) / 10
pts = []
for r in S['rails']:
    q = np.array(r['p'], float)
    for a, b in zip(q[:-1], q[1:]): n = max(2, int(np.hypot(*(b - a)[[0, 2]]) / 1.) + 1); pts.append(a + (b - a) * np.linspace(0, 1, n)[:, None])
pts = np.concatenate(pts); pts = pts[(pts[:, 0] < -1600) & (pts[:, 2] > 1250) & (pts[:, 2] < 1500)]; tree = cKDTree(pts[:, [0, 2]])
i0, i1 = 0, int((-1655 - m['xmin']) / c); j0, j1 = int((1300 - m['zmin']) / c), int((1500 - m['zmin']) / c)
X, Z = np.meshgrid(m['xmin'] + np.arange(i0, i1) * c, m['zmin'] + np.arange(j0, j1) * c); d, k = tree.query(np.c_[X.ravel(), Z.ravel()]); d = d.reshape(X.shape); near = pts[k].reshape(X.shape + (3,))
south = Z - near[..., 2] > (X - near[..., 0]) * -.36          # the tracks run about 20 degrees off the x axis: this is the side of Railway Terrace
sub = H[j0:j1, i0:i1]; far = np.where(d > 11, sub, 99); street = minimum_filter(far, 9)          # street level: the lowest ground within 20 m that is clear of the tracks
t = np.clip((10 - d) / 6, 0, 1); new = street + (near[..., 1] - 0.55 - street) * t          # top of the bank a little under rail height
w = np.clip((X - m['xmin'] - 5) / 15, 0, 1) * np.clip((-1655 - X) / 15, 0, 1)          # nothing changes on the edge of the map (the next section is fitted to it) or at the road underpass
ok = south & (d > 4) & (d < 16) & (street < 90) & (near[..., 1] - street > 2.5)
sub[ok] = (sub * (1 - w) + new * w)[ok]; print('cells changed', int(ok.sum()))
# The cutting below Upper Roma Street (x -1570 ... -1310): the same fault the other way up. The ground jumped 10 to 12 m from track level up to the
# street inside one cell, and the street's parked cars stood on the teeth. A slope that steep cannot be drawn on a 5 m grid, so, as in real life, a
# retaining wall stands there: the ground is at track level up to 10 m from the nearest rail and at street level from there on, and a wall with a flat
# top (data/cutwall.json, drawn by src/cutwall.js) covers the step between.
from scipy.ndimage import map_coordinates, gaussian_filter1d
pts2 = []
for r in S['rails']:
    q = np.array(r['p'], float)
    for a_, b_ in zip(q[:-1], q[1:]): n = max(2, int(np.hypot(*(b_ - a_)[[0, 2]]) / 1.) + 1); pts2.append(a_ + (b_ - a_) * np.linspace(0, 1, n)[:, None])
pts2 = np.concatenate(pts2); pts2 = pts2[(pts2[:, 0] > -1640) & (pts2[:, 0] < -1240) & (pts2[:, 2] > 1150) & (pts2[:, 2] < 1420)]; tree2 = cKDTree(pts2[:, [0, 2]])
A, B = np.array([-1640., 1345.]), np.array([-1217., 1171.]); L = np.linalg.norm(B - A); D = (B - A) / L; Nn = np.array([-D[1], D[0]]); Nn = Nn if Nn[1] > 0 else -Nn      # along the tracks, and across them to the south
i0, i1 = int((-1580 - m['xmin']) / c), int((-1300 - m['xmin']) / c); j0, j1 = int((1200 - m['zmin']) / c), int((1420 - m['zmin']) / c)
X, Z = np.meshgrid(m['xmin'] + np.arange(i0, i1) * c, m['zmin'] + np.arange(j0, j1) * c); d, k = tree2.query(np.c_[X.ravel(), Z.ravel()]); d = d.reshape(X.shape); near = pts2[k].reshape(X.shape + (3,))
side = (X - near[..., 0]) * Nn[0] + (Z - near[..., 2]) * Nn[1] > 0; ux, uz = (X - near[..., 0]) / np.maximum(d, .01), (Z - near[..., 2]) / np.maximum(d, .01)
smp = lambda x, z: map_coordinates(H, [(z - m['zmin']) / c, (x - m['xmin']) / c], order=1, mode='nearest')
outer = np.maximum(smp(near[..., 0] + ux * 18, near[..., 2] + uz * 18), smp(near[..., 0] + ux * 23, near[..., 2] + uz * 23)); track = near[..., 1] - 0.55
t = (X - A[0]) * D[0] + (Z - A[1]) * D[1]; w = np.clip((t - 75) / 25, 0, 1) * np.clip((330 - t) / 25, 0, 1); real = side & (outer - track > 2.5) & (w > 0)      # w: where the wall is at full height along the tracks
sub = H[j0:j1, i0:i1]; lowc = real & (d > 3) & (d < 10); highc = real & (d >= 10) & (d < 17) & (sub < outer - .5)
sub[lowc] = (sub * (1 - w) + track * w)[lowc]; sub[highc] = (sub * (1 - w) + outer * w)[highc]; print('cutting: cells set to track level', int(lowc.sum()), 'raised to street level', int(highc.sum()))
# the wall: 3.6 m outside the outermost rail on that side, its flat top reaching back to 11.2 m
st = np.arange(70, 336, 3.); q = pts2[:, [0, 2]] - A; ta = q @ D; off = q @ Nn; env = np.array([off[(abs(ta - s_) < 4) & (off < 16)].max() for s_ in st]); env = gaussian_filter1d(env, 3)
rail_y = np.array([pts2[(abs(ta - s_) < 4)][:, 1].mean() for s_ in st]); wl = A + np.outer(st, D) + np.outer(env + 3.6, Nn); inn = A + np.outer(st, D) + np.outer(env + 11.2, Nn); bk = A + np.outer(st, D) + np.outer(env + 13.5, Nn)
top = gaussian_filter1d(np.maximum(smp(bk[:, 0], bk[:, 1]), smp(inn[:, 0], inn[:, 1])), 1.5) + .12; fade = np.clip((st - 75) / 25, 0, 1) * np.clip((330 - st) / 25, 0, 1); top = rail_y - .6 + np.maximum(0, top - rail_y + .6) * fade
json.dump([[round(float(v), 2) for v in (wl[i][0], wl[i][1], inn[i][0], inn[i][1], rail_y[i] - 1.6, top[i])] for i in range(len(st))], open('data/cutwall.json', 'w'), separators=(',', ':')); print('wall', len(st), 'posts, up to', round(float((top - rail_y).max()), 1), 'm high')
S['height'] = base64.b64encode(np.round(H * 10).astype('<i2').tobytes()).decode(); json.dump(S, open(p, 'w', encoding='utf8', newline='\n'), separators=(',', ':'), ensure_ascii=False)
