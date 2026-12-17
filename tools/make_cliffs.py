"""The cliffs of the Redcliffe peninsula, from the 1.25 m height survey: python tools/make_cliffs.py   writes data/cliffs.json
The ground of the game is a net of 5 m squares, too coarse for a cliff. Here the squares over each cliff are found, and 25 exact heights are kept for each one (src/cliffs.js puts them in)."""
import base64, json, numpy as np, os
from scipy.ndimage import distance_transform_edt as dt, gaussian_filter as gf, label, map_coordinates as mc
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); X0, Z0 = -5196.865342, -31404.25; A = np.load(os.path.join(D, 'redcliffe', 'lidar_all.npy'), mmap_mode='r')
# where: x from, x to, z from, z to, colour (0 = red earth, 1 = pale rock)
ZONES = [(8600, 8800, -29240, -28470, 0), (8790, 8920, -27790, -27520, 0), (8740, 8850, -26480, -26170, 0), (8690, 8860, -25130, -24890, 0), (8740, 8900, -24680, -24520, .15), (8080, 8260, -22330, -22060, 1), (7980, 8080, -21780, -21690, 1), (7800, 8010, -21480, -21310, 1), (6960, 7160, -21980, -21840, 1)]
x0, x1, z0, z1 = 6800, 9100, -29400, -21100; i0, i1, j0, j1 = [round(v / 1.25) for v in (x0 - X0, x1 - X0, z0 - Z0, z1 - Z0)]
H = np.array(A[j0:j1, i0:i1], dtype='f4'); ox, oz = X0 + i0 * 1.25, Z0 + j0 * 1.25; sea = H < .6; lb, n = label(sea); s = np.bincount(lb.ravel()); s[0] = 0; sea = np.isin(lb, np.where(s > 40000)[0]); far = dt(~sea) * 1.25
gz, gx = np.gradient(gf(H, .5), 1.25); G = np.hypot(gx, gz); C = (G > .62) & (far < 60) & (H > .9) & (H < 20); lb, n = label(C, np.ones((3, 3))); s = np.bincount(lb.ravel()); s[0] = 0; C = np.isin(lb, np.where(s > 25)[0])
Z = np.zeros_like(C); T = np.zeros_like(H)
for a, b, c, d, t in ZONES: q = np.s_[int((c - oz) / 1.25):int((d - oz) / 1.25), int((a - ox) / 1.25):int((b - ox) / 1.25)]; Z[q] = 1; T[q] = t
C &= Z; near = dt(~C) * 1.25; W = np.clip(1 - (near - 2.5) / 5, 0, 1); W = W * W * (3 - 2 * W); R = np.clip((G - .5) / .45, 0, 1) * (near < 3); R = gf(R.astype('f4'), .6); out = {}
at = lambda M, x, z: mc(M, [(z - oz) / 1.25, (x - ox) / 1.25], order=1, mode='nearest')
for sec in ('redcliffe', 'clontarf'):
    f = os.path.join(D, 'linesrc', sec + '.json')
    if not os.path.exists(f): continue
    m = json.load(open(f, encoding='utf8'))['meta']; cell = m['cell']; cells = []; hs = []; ws = []; rs = []; ts = []; u = np.arange(5) * cell / 4; P = np.array(m['poly'])
    def isin(x, z):
        a, b = P, np.roll(P, 1, 0); k = (a[:, 1] > z) != (b[:, 1] > z); return (k & (x < (b[:, 0] - a[:, 0]) * (z - a[:, 1]) / np.where(k, b[:, 1] - a[:, 1], 1) + a[:, 0])).sum() % 2 == 1
    jj, ii = np.where(near < 7.5); todo = set(zip(((oz + jj * 1.25 - m['zmin']) // cell).astype(int), ((ox + ii * 1.25 - m['xmin']) // cell).astype(int)))
    for j, i in sorted(todo):
        x, z = m['xmin'] + i * cell, m['zmin'] + j * cell
        if not (0 <= i < m['nx'] - 1 and 0 <= j < m['nz'] - 1 and all(isin(x + a, z + b) for a in (-.1, cell + .1) for b in (-.1, cell + .1))): continue
        gz_, gx_ = np.meshgrid(z + u, x + u, indexing='ij'); cells.append(int(j * m['nx'] + i)); hs.append(at(H, gx_, gz_)); ws.append(at(W, gx_, gz_)); rs.append(at(R, gx_, gz_)); ts.append(float(T[int((z - oz) / 1.25), int((x - ox) / 1.25)]))
    if not cells: print(sec, 'none'); continue
    b64 = lambda a, t: base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
    out[sec] = dict(cells=cells, h=b64(np.round(np.array(hs) * 100), '<i2'), w=b64(np.round(np.array(ws) * 255), 'u1'), r=b64(np.round(np.clip(np.array(rs), 0, 1) * 255), 'u1'), t=b64(np.round(np.array(ts) * 255), 'u1')); print(sec, len(cells), 'squares, highest', round(float(np.max(hs)), 1))
json.dump(out, open(os.path.join(D, 'cliffs.json'), 'w'), separators=(',', ':')); print(os.path.getsize(os.path.join(D, 'cliffs.json')) // 1024, 'KB')
