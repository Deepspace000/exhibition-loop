"""Measures building heights around Redcliffe from their shadows in the State's aerial photos (data/aerial, see fetch_aerial.py).
The photos were taken in August 2022. The 3.0 m crossbars at the Dolphins' ground throw a shadow of 2.63 m: height = 1.14 x shadow.
Writes data/aerial/heights_raw.json; the checked heights that go into the game are in tools/lines/redcliffe_heights.json.
Run:  python -u tools/measure_heights.py"""
import json, os, sys, numpy as np, functools
from PIL import Image, ImageDraw
from scipy import ndimage
K = 2048 / 500; RATIO = 1.14
@functools.lru_cache(12)
def tile(i, j):
    f = f'data/aerial/{i}_{j}.jpg'; return np.asarray(Image.open(f).convert('RGB')) if os.path.exists(f) else None
def patch(x0, z0, x1, z1):
    i0, j0 = int(x0 // 500), int(z0 // 500); W, H = int((x1 - x0) * K), int((z1 - z0) * K); out = np.full((H, W, 3), 255, 'u1')
    for i in range(i0, int(x1 // 500) + 1):
        for j in range(j0, int(z1 // 500) + 1):
            t = tile(i, j)
            if t is None: return None
            ox, oz = round((i * 500 - x0) * K), round((j * 500 - z0) * K); a, b, c, d = max(0, ox), min(W, ox + 2048), max(0, oz), min(H, oz + 2048)
            if a < b and c < d: out[c:d, a:b] = t[c - oz:d - oz, a - ox:b - ox]
    return out
def dark(im):
    f = im.astype(int); return ndimage.median_filter((f.sum(2) / 3 < 58).astype('u1'), 3).astype(bool)
def measure(p, az, reach=48):
    """the length at which the shadow is solid up to its end and bright ground starts straight after it"""
    X = [q[0] for q in p]; Z = [q[1] for q in p]; x0, z0 = min(X) - 8, min(Z) - 4; im = patch(x0, z0, max(X) + 16, max(Z) + reach + 5)
    if im is None: return None
    lum = ndimage.uniform_filter(im.astype(float).mean(2), 3); H, W = lum.shape; m = Image.new('L', (W, H)); ImageDraw.Draw(m).polygon([((a - x0) * K, (b - z0) * K) for a, b in p], fill=1); M = np.asarray(m).astype(bool)
    sx, sz = np.sin(az) * K, np.cos(az) * K; step = 0.5; seen = ndimage.binary_dilation(M, iterations=3); rows = []; L = 0; sweep = M.copy()
    while L < reach:      # the strip of ground that the next half metre of shadow would reach
        L += step; dx, dz = round(sx * L), round(sz * L); s = np.zeros_like(M)
        if dz >= H or dx >= W: break
        s[dz:, dx:] = M[:H - dz, :W - dx]; new = s & ~seen; seen |= s; rows.append(lum[new] if new.sum() > 8 else np.array([]))
    best = None; tot = dk = 0; cnt = [(len(r), (r < 60).sum()) for r in rows]
    for k in range(4, len(rows) - 4):
        tot = sum(c[0] for c in cnt[2:k]); dk = sum(c[1] for c in cnt[2:k]); a = np.concatenate(rows[k - 3:k]); b = np.concatenate(rows[k:k + 4])
        if tot < 40 or len(a) < 20 or len(b) < 20: continue
        f = dk / tot; fa = (a < 60).mean(); sc = (np.median(b) - np.median(a)) * f * fa
        if f > 0.72 and fa > 0.6 and (best is None or sc > best[1]): best = [k * step, round(float(sc), 1), round(float(f), 2), round(float(np.std(np.concatenate(rows[2:k]))), 1), round(float(np.median(b))), tot]
    return best
if __name__ == '__main__':
    out = {}
    for id in ('redcliffe', 'clontarf'):
        B = json.load(open(f'data/lines/{id}.json'))['buildings']
        for n, b in enumerate(B):
            p = b['p']; A = abs(sum(p[i][0] * p[i - 1][1] - p[i - 1][0] * p[i][1] for i in range(len(p))) / 2)
            if A < 90: continue
            r = measure([q[:2] for q in p], np.radians(6))
            if r: out[f'{id}:{n}'] = [round(A), b['h'], b.get('s'), b['c'], *r]
        print(id, len(B), len(out), flush=True)
    json.dump(out, open('data/aerial/heights_raw.json', 'w'))
