# python tools/rough.py [section ...] : how uneven the streets are, as the game draws them. For every 5 m of street: the change of slope from one piece to the next, and the tilt change of the two edges.
import json, base64, math, sys, os, collections, numpy as np
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); EVENED = '--even' in sys.argv; sys.argv = [a for a in sys.argv if a != '--even']; FOOT = {'footway', 'path', 'steps', 'cycleway', 'pedestrian', 'track', 'bridleway', 'corridor', 'platform'}
def load(n):
    L = json.load(open(os.path.join(D, 'scene.json') if n == 'scene' else os.path.join(D, 'linesrc', n + '.json'), encoding='utf8')); m = L['meta']; k = m.get('hs', 10)
    e = os.path.join(D, 'even', n + '.json')
    if EVENED and n != 'scene' and os.path.exists(e): E = json.load(open(e)); k = E['hs']; L['height'], L['height0'] = E['height'], E['height0']; [L['roads'][int(i)].update(v) for i, v in E['put'].items()]
    return L, m, np.frombuffer(base64.b64decode(L['height']), '<i2').reshape(m['nz'], m['nx']) / k, np.frombuffer(base64.b64decode(L['height0']), '<i2').reshape(m['nz'], m['nx']) / k
def at(H, m, x, z):
    fx = np.clip((np.asarray(x) - m['xmin']) / m['cell'], 0, m['nx'] - 1.001); fz = np.clip((np.asarray(z) - m['zmin']) / m['cell'], 0, m['nz'] - 1.001); i = fx.astype(int); j = fz.astype(int); a = fx - i; b = fz - j
    return H[j, i] * (1 - a) * (1 - b) + H[j, i + 1] * a * (1 - b) + H[j + 1, i] * (1 - a) * b + H[j + 1, i + 1] * a * b
def resample(p, s=5):
    o = []
    for a, b in zip(p, p[1:]):
        n = max(1, math.ceil(math.dist(a, b) / s)); o += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
    return np.array(o + [tuple(p[-1])])
def line(r, P, H0, m):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; hy = r.get('hy') or r.get('vy')
    if not hy: e = r.get('ye') or [None, None]; y = [float(at(H0, m, *q)) if v is None else v for v, q in zip(e, (P[0], P[-1]))]; return y[0] + (y[1] - y[0]) * d / (d[-1] or 1)
    q = np.array(r['p']); return np.interp(d, np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))] * 1.0, hy)
def drawn(r, H, H0, m):      # points of the middle, and the height of the left edge and the right edge
    P = resample(r['p']); t = np.gradient(P, axis=0) if len(P) > 1 else np.zeros_like(P); t /= np.maximum(np.hypot(*t.T), 1e-9)[:, None]; hw = r['w'] / 2; N = np.c_[-t[:, 1], t[:, 0]] * hw; Y = line(r, P, H0, m) if r.get('br') or r.get('vy') else None
    if r.get('tn'): return P, Y + .4, Y + .4
    if r.get('br'): own = r.get('hy') or r.get('vy'); return (P, *[np.maximum(Y, at(H, m, *(P if own else P + s * N).T)) + .5 for s in (-1, 1)])
    e = [at(H, m, *(P + s * N).T) for s in (-1, 1)]; up = np.zeros(len(P))
    for f in (.25, .5, .75) if Y is None else (): up = np.maximum(up, at(H, m, *(P + (2 * f - 1) * N).T) - (e[0] * (1 - f) + e[1] * f))
    return (P, *[np.maximum(v + up, Y if Y is not None else -99) for v in e])
def bumps(P, y):
    d = np.hypot(*np.diff(P, axis=0).T); g = np.diff(y) / np.maximum(d, 1.5); return np.abs(np.diff(g)) * 100
if __name__ == '__main__':
    tot = collections.defaultdict(list)
    for n in sys.argv[1:] or ['scene'] + sorted(f[:-5] for f in os.listdir(os.path.join(D, 'linesrc')) if f.endswith('.json')):
        L, m, H, H0 = load(n); A = collections.defaultdict(list); worst = []
        for i, r in enumerate(L['roads']):
            if r['k'] in FOOT or len(r['p']) < 2 or r.get('layer', 0) < 0 and not r.get('tn'): continue
            P, a, b = drawn(r, H, H0, m); k = 'bridge' if r.get('br') else 'tunnel' if r.get('tn') else 'own' if r.get('vy') else 'ground'
            if len(P) < 3: continue
            v = np.maximum(bumps(P, a), bumps(P, b)); A[k] += list(v); j = int(v.argmax()); worst.append((round(float(v[j]), 1), k, r.get('n', r['k']), [round(float(c)) for c in P[j + 1]]))
        print(n, ' | '.join(f'{k} {len(v)}: half {np.percentile(v, 50):.1f} 90% {np.percentile(v, 90):.1f} 99% {np.percentile(v, 99):.1f}, over 4%: {np.mean(np.array(v) > 4) * 100:.0f}%' for k, v in A.items()))
        if len(sys.argv) > 1:
            for q in sorted(worst, reverse=True)[:14]: print('  ', q)
