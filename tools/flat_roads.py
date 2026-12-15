# Makes the ground under the streets even: each street gets a smooth height along its length and is level from side to side,
# out past the kerbs and footpaths, and the ground beside it eases back to its own height.
# flat(H, X0, Z0, CELL, roads, keep) changes H in place; keep is a grid of 0..1, 1 where nothing may change (railway, bridge ends, seams).
import math, collections, numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
FOOT = {'footway', 'path', 'steps', 'cycleway', 'pedestrian', 'track', 'bridleway', 'corridor', 'platform'}
def flat(H, X0, Z0, CELL, roads, keep, even=40, step=5.0, side=4.5, ease=9.0):
    NZ, NX = H.shape
    def at(G, x, z):
        fx = min(max((x - X0) / CELL, 0), NX - 1.001); fz = min(max((z - Z0) / CELL, 0), NZ - 1.001); a, b = int(fx), int(fz); u, v = fx - a, fz - b
        return G[b, a] * (1 - u) * (1 - v) + G[b, a + 1] * u * (1 - v) + G[b + 1, a] * (1 - u) * v + G[b + 1, a + 1] * u * v
    P, ix, seq = [], {}, []
    def node(x, z):
        k = (round(x, 1), round(z, 1))
        if k not in ix: ix[k] = len(P); P.append((x, z))
        return ix[k]
    for r in roads:
        if r.get('br') or r.get('layer', 0) < 0 or r.get('vy') or r['k'] in FOOT: continue
        s = []
        for a, b in zip(r['p'], r['p'][1:]):
            n = max(1, round(math.dist(a, b) / step))
            for k in range(n): s.append(node(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n))
        s.append(node(*r['p'][-1])); seq.append((r['w'] / 2, s))
    if not P: return 0
    N = len(P); g = np.array([at(H, *q) for q in P]); hold = np.array([at(keep, *q) for q in P]); w = np.where(hold > .3, 1e4, 1.0); I, J, V = [], [], []
    for _, s in seq:
        for a, n, b in zip(s, s[1:], s[2:]):
            if len({a, n, b}) < 3: continue
            la, lb = max(1, math.dist(P[a], P[n])), max(1, math.dist(P[n], P[b])); c = [step / la, -step / la - step / lb, step / lb]
            for i, x in zip((a, n, b), c):
                for j, y in zip((a, n, b), c): I.append(i); J.append(j); V.append(even * x * y)
    y = spsolve(coo_matrix((V + list(w), (I + list(range(N)), J + list(range(N)))), shape=(N, N)).tocsc(), w * g)
    y = np.clip(y, g - 2.5, g + 2.5)      # never a deep cutting or a high bank for the sake of evenness
    num, den, best = np.zeros_like(H), np.zeros_like(H), np.full_like(H, 1e9)
    for hw, s in seq:      # every grid point near a street takes the height of the nearest piece of it
        R_ = hw + side + ease; m = int(R_ / CELL) + 1
        for n in s:
            x, z = P[n]; i, j = round((x - X0) / CELL), round((z - Z0) / CELL); i0, i1, j0, j1 = max(0, i - m), min(NX, i + m + 1), max(0, j - m), min(NZ, j + m + 1)
            if i0 >= i1 or j0 >= j1: continue
            d = np.hypot((X0 + np.arange(i0, i1) * CELL)[None] - x, (Z0 + np.arange(j0, j1) * CELL)[:, None] - z); e = np.maximum(d - hw - side, 0)
            q = 1 / (1 + d ** 4) * (d < R_); num[j0:j1, i0:i1] += q * y[n]; den[j0:j1, i0:i1] += q; best[j0:j1, i0:i1] = np.minimum(best[j0:j1, i0:i1], e)
    f = np.clip(1 - best / ease, 0, 1); f = f * f * (3 - 2 * f) * (1 - keep); t = np.where(den > 0, num / np.maximum(den, 1e-12), H)
    H += (t - H) * f; return N
