# Makes the ground under the streets even: each street gets a smooth height along its length and is level from side to side,
# out past the kerbs and footpaths, and the ground beside it eases back to its own height.
# flat(H, X0, Z0, CELL, roads, keep) changes H in place; keep is a grid of 0..1, 1 where nothing may change (railway, bridge ends, seams).
import math, collections, numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
FOOT = {'footway', 'path', 'steps', 'cycleway', 'pedestrian', 'track', 'bridleway', 'corridor', 'platform'}
def flat(H, X0, Z0, CELL, roads, keep, even=600, step=5.0, side=4.5, ease=9.0, most=2.5, rails=(), seam=None):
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
    N = len(P); g = np.array([at(H, *q) for q in P]); hold = np.array([at(keep, *q) for q in P]); w = np.where(hold > .95, 1e4, 1.0); I, J, V = [], [], []
    for _, s in seq:
        for a, n, b in zip(s, s[1:], s[2:]):
            if len({a, n, b}) < 3: continue
            la, lb = max(1, math.dist(P[a], P[n])), max(1, math.dist(P[n], P[b])); c = [step / la, -step / la - step / lb, step / lb]
            for i, x in zip((a, n, b), c):
                for j, y in zip((a, n, b), c): I.append(i); J.append(j); V.append(even * x * y)
    # streets under a railway bridge: the height is carried through from one side to the other, the bank above does not count
    pts_ = np.array(P); below = np.zeros(N, bool); ry = np.full(N, 1e9)
    for q in rails:
        if q.get('kind') != 'bridge': continue
        for a, b in zip(q['p'], q['p'][1:]):
            A, B = np.array([a[0], a[2]]), np.array([b[0], b[2]]); l2 = max(1e-6, ((B - A) ** 2).sum()); tt = np.clip(((pts_ - A) @ (B - A)) / l2, 0, 1); d_ = np.hypot(*(pts_ - A - tt[:, None] * (B - A)).T); c_ = d_ < 14; ry[c_] = np.minimum(ry[c_], a[1])
    cand = ry < 1e8
    def solve(w): return spsolve(coo_matrix((V + list(w), (I + list(range(N)), J + list(range(N)))), shape=(N, N)).tocsc(), w * g)
    if cand.any():
        y = solve(np.where(cand, 1e-4, w)); below = cand & (y < ry - 3); w = np.where(below, 1e-4, w)
    y = solve(w); g = np.where(below, y, g)
    y = np.clip(y, g - most, g + most)      # never a deep cutting or a high bank for the sake of evenness
    num, den, best = np.zeros_like(H), np.zeros_like(H), np.full_like(H, 1e9)
    for hw, s in seq:      # every grid point near a street takes the height of the nearest piece of it
        R_ = hw + side + ease; m = int(R_ / CELL) + 1
        for n in s:
            x, z = P[n]; i, j = round((x - X0) / CELL), round((z - Z0) / CELL); i0, i1, j0, j1 = max(0, i - m), min(NX, i + m + 1), max(0, j - m), min(NZ, j + m + 1)
            if i0 >= i1 or j0 >= j1: continue
            d = np.hypot((X0 + np.arange(i0, i1) * CELL)[None] - x, (Z0 + np.arange(j0, j1) * CELL)[:, None] - z); e = np.maximum(d - hw - side, 0)
            q = 1 / (1 + d ** 4) * (d < R_); num[j0:j1, i0:i1] += q * y[n]; den[j0:j1, i0:i1] += q; best[j0:j1, i0:i1] = np.minimum(best[j0:j1, i0:i1], e)
    f = np.clip(1 - best / ease, 0, 1); f = f * f * (3 - 2 * f) * (1 - keep); t = np.where(den > 0, num / np.maximum(den, 1e-12), H)
    c = most * 1.2; far = np.abs(t - H) > most * 2.2      # a cliff or a wall beside the street stays a cliff
    under = np.clip((f - .5) / .3, 0, 1); H += (np.where(far, 0, np.clip(t - H, -c, c)) * (1 - under) + np.clip(t - H, -2.4 * most, 2.4 * most) * under) * f      # right under the street the ground always follows it
    # what is left: a bank that spills onto a street is dug away, and a street above a drop keeps its own level height (vy), with a wall at its edge
    rp = np.array([(a[0] + (b[0] - a[0]) * k / m_, a[2] + (b[2] - a[2]) * k / m_) for q in rails if q.get('kind') in ('surface', 'cutting', None) for a, b in zip(q['p'], q['p'][1:]) for m_ in [max(1, round(math.dist((a[0], a[2]), (b[0], b[2])) / 4))] for k in range(m_ + 1)] or [(1e9, 1e9)]); from scipy.spatial import cKDTree; rt = cKDTree(rp); nd = nv = 0
    def edges(hw, s, i):
        a, b = P[s[max(0, i - 1)]], P[s[min(len(s) - 1, i + 1)]]; l = math.dist(a, b) or 1; nx, nz = -(b[1] - a[1]) / l, (b[0] - a[0]) / l; x, z = P[s[i]]; return [at(H, x + nx * hw * k, z + nz * hw * k) for k in (-1, -.5, 0, .5, 1)]
    for rnd in range(2):
        for hw, s in seq:
            for i, n in enumerate(s):
                if max(edges(hw, s, i)) < y[n] + .2: continue
                x, z = P[n]; nd += 1
                for j_ in range(max(0, int((z - Z0 - hw - 5) / CELL)), min(NZ, int((z - Z0 + hw + 5) / CELL) + 2)):
                    for i_ in range(max(0, int((x - X0 - hw - 5) / CELL)), min(NX, int((x - X0 + hw + 5) / CELL) + 2)):
                        gx, gz = X0 + i_ * CELL, Z0 + j_ * CELL; d = math.hypot(gx - x, gz - z)
                        if d > hw + 4 or H[j_, i_] <= y[n] or H[j_, i_] > y[n] + 5 and not below[n] or seam is not None and seam[j_, i_] or keep[j_, i_] > .99 and H[j_, i_] < 1.1: continue
                        if rt.query((gx, gz))[0] > (4.2 if not below[n] else 4.2 if d > hw + 1 else 0): H[j_, i_] = y[n]
    live = [r for r in roads if not (r.get('br') or r.get('layer', 0) < 0 or r.get('vy') or r['k'] in FOOT)]
    for r, (hw, s) in zip(live, seq):
        if len(s) > 1 and any(min(edges(hw, s, i)) < y[n] - .4 for i, n in enumerate(s)): r['p'] = [[round(float(c), 1) for c in P[n]] for n in s]; r['vy'] = [round(float(y[n]), 2) for n in s]; nv += 1
    print('streets under railway bridges, points', int(below.sum()), 'banks dug', nd, 'streets with their own height', nv); return N
def keepmask(H, X0, Z0, CELL, rails, roads, ends=(), rings=(), seam=None):
    """1 where the ground must stay as it is: railway, roads on banks and bridges, tunnel mouths (ends), the water's edge, hand-built places (rings), the joins with other sections (seam)."""
    from scipy.ndimage import distance_transform_edt as edt; from PIL import Image, ImageDraw
    NZ, NX = H.shape; K = np.clip((1.1 - H) / .5, 0, 1)
    def mark(x, z, r0, r1):
        n = int(r1 / CELL) + 1; i, j = round((x - X0) / CELL), round((z - Z0) / CELL); i0, i1, j0, j1 = max(0, i - n), min(NX, i + n + 1), max(0, j - n), min(NZ, j + n + 1)
        if i0 < i1 and j0 < j1: d = np.hypot((X0 + np.arange(i0, i1) * CELL)[None] - x, (Z0 + np.arange(j0, j1) * CELL)[:, None] - z); K[j0:j1, i0:i1] = np.maximum(K[j0:j1, i0:i1], np.clip((r1 - d) / (r1 - r0), 0, 1))
    def along(p, st):
        for a, b in zip(p, p[1:]):
            n = max(1, round(math.dist(a, b) / st))
            for k in range(n + 1): yield a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n
    for w in rails:
        if w.get('kind') in ('surface', 'cutting', None):
            for q in along([[p[0], p[2]] for p in w['p']], 4): mark(*q, 5.5, 8.5)
    for r in roads:
        if r.get('vy') or r.get('layer', 0) < 0:
            for q in along(r['p'], 5): mark(*q, r['w'] / 2 + 2.5, r['w'] / 2 + 6)
        if r.get('br'):
            for q in (r['p'][0], r['p'][-1]): mark(*q, 9, 20)
    for q in ends: mark(*q, 25, 45)
    for m in ([seam] if seam is not None else []): K = np.maximum(K, np.clip(1 - edt(~m) * CELL / 20, 0, 1) if m.any() else 0)
    if rings:
        im = Image.new('1', (NX, NZ)); dr = ImageDraw.Draw(im)
        for r in rings: dr.polygon([((p[0] - X0) / CELL, (p[1] - Z0) / CELL) for p in r], fill=1)
        m = np.array(im)
        if m.any(): K = np.maximum(K, np.clip(1 - edt(~m) * CELL / 20, 0, 1))
    return K
