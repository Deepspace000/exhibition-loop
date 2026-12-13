"""Sculpts the people of the city: bodies, faces, hands and clothes as smooth solids, three levels of detail, two bones a vertex.
Run: blender -b -P tools/make_people.py -- [names]      writes data/people.bin
Clothes follow photographs of commuters at Roma Street station and shoppers in Queen Street Mall (Wikimedia Commons)."""
import sys, json, struct, math
import numpy as np, bpy
A = np.array; V = lambda *a: np.array(a, float)
HIP, KNEE, ANK = V(.09, .92, 0), V(.095, .50, .005), V(.095, .085, -.012)
SHO, ELB, WRI = V(.170, 1.412, -.012), V(.243, 1.147, -.018), V(.290, .902, .012)      # arms a little away from the body, the game lowers them
# ---------------------------------------------------------------- solids
def ell(P, c, r):
    q = P - c; k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (A(r) ** 2), axis=1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def cone(P, a, b, ra, rb):
    ab = b - a; t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(P - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)
def box(P, c, h, r=.004):
    q = np.abs(P - c) - (A(h) - r); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
def U(k, *d):
    o = d[0]
    for e in d[1:]: h = np.clip(.5 + .5 * (e - o) / k, 0, 1); o = e + (o - e) * h - k * h * (1 - h)
    return o
def I(k, *d): return -U(k, *[-e for e in d])
def mir(P): Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0]); return Q
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def noise(P, f, s=0): x, y, z = P.T * f; return (np.sin(x * 1.3 + 2.1 * np.sin(y * .7 + s)) + np.sin(y * 1.1 + 1.7 * np.sin(z * .9 + s * 2)) + np.sin(z * 1.2 + 1.9 * np.sin(x * .8 + s * 3))) / 3

class Body:
    def __init__(s, f=False, fat=0., slim=0., kid=False): s.f, s.fat, s.slim, s.kid = f, fat, slim, kid
    def torso(s, P):
        M = mir(P); F = s.fat; b = 1 - s.slim * .1
        if s.f: d = [ell(P, V(0, .95, -.005), (.172 * b, .115, .118)), ell(P, V(0, 1.10, 0), (.122 * b + F * .05, .12, .092 + F * .05)), ell(P, V(0, 1.27, -.008), (.145 * b, .16, .1))]
        else: d = [ell(P, V(0, .95, 0), (.146 * b, .115, .102)), ell(P, V(0, 1.10, .0 + F * .03), (.122 * b + F * .03, .13, .086 + F * .032)), ell(P, V(0, 1.28, -.010), (.142 * b, .17, .094))]
        sh = .05 if s.f else .043
        d += [cone(P, V(-.145, 1.415, -.014), V(.145, 1.415, -.014), sh, sh), cone(M, V(.1, 1.43, -.02), V(.02, 1.50, -.014), .036, .05), ell(M, V(.072, .905, -.052), (.085, .1, .085))]
        o = U(.06, *d)
        if s.f: o = U(.035, o, ell(M, V(.07, 1.275, .072), (.06, .065, .052)))
        else: o = U(.04, o, ell(M, V(.065, 1.32, .052), (.065, .05, .028)))
        return o
    def upper(s, M, ex=0): r = (.041 if s.f else .0385) - s.slim * .004; return U(.02, cone(M, SHO, ELB, r + ex, r * .76 + ex), ell(M, SHO + V(0, -.02, 0), A([.05, .07, .056]) * (.88 if s.f else .70) + ex))
    def fore(s, M, ex=0): r = .032 if s.f else .031; return U(.015, cone(M, ELB, WRI, r + ex, .022 + ex), cone(M, ELB + V(0, -.03, 0), ELB + V(.004, -.12, .008), r + .003 + ex, r - .003 + ex))
    def arm(s, M, ex=0): return U(.015, s.upper(M, ex), s.fore(M, ex))
    def thigh(s, M, ex=0): return cone(M, HIP + V(0, -.02, 0), KNEE, (.09 if s.f else .075) + ex + s.fat * .015, .052 + ex)
    def shin(s, M, ex=0): return U(.03, cone(M, KNEE, ANK, .05 + ex, .034 + ex), ell(M, V(.097, .37, -.026), A([.044, .115, .045]) + ex))
    def leg(s, M, ex=0): return U(.03, s.thigh(M, ex), s.shin(M, ex))
    def neck(s, P): r = .047 if s.f else .0455; return cone(P, V(0, 1.42, -.02), V(0, 1.59, -.004), r * 1.08, r)
    def man(s, P):      # a long, slim face with a straight nose; eyes, brows and lips are painted on (src/facepaint.js)
        M = mir(P)
        o = U(.035, ell(P, V(0, 1.674, -.014), (.0655, .09, .092)), ell(P, V(0, 1.618, .029), (.0485, .084, .059)))
        o = U(.02, o, ell(P, V(0, 1.556, .066), (.0178, .018, .019)), cone(M, V(.0430, 1.602, -.006), V(.0125, 1.552, .060), .0155, .0115))
        o = U(.016, o, ell(M, V(.0375, 1.632, .060), (.0165, .014, .014)))
        o = U(.012, o, cone(M, V(.012, 1.677, .086), V(.0435, 1.675, .066), .0105, .0085))
        o = I(.011, o, -ell(M, V(.0302, 1.657, .0945), (.017, .0105, .0135)))
        o = U(.007, o, ell(M, V(.0300, 1.6555, .0735), (.0135, .0092, .0125)))
        o = U(.010, o, cone(P, V(0, 1.672, .088), V(0, 1.6165, .1115), .0062, .0098)); o = U(.006, o, ell(M, V(.0105, 1.6110, .0985), (.0070, .0062, .0085)))
        o = U(.007, o, ell(P, V(0, 1.5890, .0885), (.024, .0058, .0105)), ell(P, V(0, 1.5775, .0875), (.020, .0068, .0105)))
        o = I(.004, o, -ell(P, V(0, 1.5842, .1005), (.023, .0015, .008)))
        o = U(.006, o, ell(M, V(.0700, 1.641, -.012), (.0095, .033, .0195)))
        return U(.02, o, s.neck(P))
    def woman(s, P):      # softer: a finer jaw, a smaller nose and fuller lips; eyes, nose and mouth at the same heights, so the same painted sheet fits
        M = mir(P)
        o = U(.035, ell(P, V(0, 1.673, -.014), (.0665, .089, .091)), ell(P, V(0, 1.622, .031), (.0485, .076, .0580)))
        o = U(.02, o, ell(P, V(0, 1.558, .064), (.0145, .0155, .0175)), cone(M, V(.0405, 1.604, -.006), V(.0105, 1.556, .060), .0145, .0105))
        o = U(.016, o, ell(M, V(.0340, 1.629, .061), (.0200, .0185, .0150)))
        o = U(.012, o, cone(M, V(.012, 1.678, .085), V(.0435, 1.676, .066), .0084, .0075))
        o = I(.013, o, -ell(M, V(.0302, 1.657, .0965), (.0165, .0100, .0125)))
        o = U(.007, o, ell(M, V(.0300, 1.6555, .0735), (.0135, .0095, .0125)))
        o = U(.010, o, cone(P, V(0, 1.668, .0845), V(0, 1.6170, .1035), .0062, .0080)); o = U(.007, o, ell(M, V(.0085, 1.6115, .0935), (.0058, .0052, .0074)))
        o = U(.007, o, ell(P, V(0, 1.5892, .0880), (.0225, .0062, .0112)), ell(P, V(0, 1.5772, .0870), (.0190, .0074, .0112)))
        o = I(.004, o, -ell(P, V(0, 1.5842, .1005), (.0215, .0014, .008)))
        o = U(.006, o, ell(M, V(.0700, 1.643, -.012), (.0080, .030, .0175)))
        return U(.02, o, s.neck(P))
    def head(s, P): return s.woman(P) if s.f else s.man(P)
    def skull(s, P, ex): ex = np.asarray(ex)[..., None] if np.ndim(ex) else ex; return U(.035, ell(P, V(0, 1.672, -.014), A([.0675 if s.f else .0665, .09, .094]) + ex), ell(P, V(0, 1.63, .02), A([.0535 if s.f else .0525, .07, .058]) + ex))
    def hand(s, M):
        k = .88 if s.f else 1.; w = WRI; d = U(.012, cone(M, w + V(0, .02, 0), w + V(.001, -.03, .004), .022 * k, .02 * k), ell(M, w + V(.001, -.055, .006), (.0155 * k, .045, .037 * k)))
        for i, (z, l) in enumerate([(-.02, .058), (-.006, .07), (.0085, .074), (.023, .066)]):
            a = w + V(.0, -.088, .007 + z * k); b = a + V(-.006, -l * .55, .003); c = b + V(-.012, -l * .42, .006); d = U(.006, d, cone(M, a, b, .0088 * k, .008 * k), cone(M, b, c, .008 * k, .0065 * k))
        a = w + V(-.004, -.035, .032); b = a + V(-.008, -.035, .02); return U(.008, d, cone(M, a, b, .0115 * k, .0095 * k), cone(M, b, b + V(-.004, -.03, .004), .0095 * k, .0075 * k))
    def shoe(s, M, kind):
        x = ANK[0] + .003
        if kind == 'heel': return U(.014, ell(M, V(x, .052, -.04), (.026, .035, .034)), cone(M, V(x, .05, -.02), V(x + .004, .022, .1), .027, .019), ell(M, V(x + .003, .022, .135), (.03, .018, .05)))
        o = U(.03, ell(M, V(x, .055, -.035), (.037, .05, .045)), cone(M, V(x, .06, .0), V(x + .006, .04, .1), .038, .03), ell(M, V(x + .008, .032, .13), (.043, .032, .062))); return I(.006, o, -(M[:, 1] - .004))

armT = lambda M: ((M - SHO) @ (ELB - SHO)) / ((ELB - SHO) @ (ELB - SHO)); foreT = lambda M: ((M - ELB) @ (WRI - ELB)) / ((WRI - ELB) @ (WRI - ELB))
AL = np.linalg.norm(ELB - SHO)
# ---------------------------------------------------------------- clothes: every piece is its own solid
def top(B, off, hem, sleeve, loose=0., wr=.0025, flare=0.):
    def f(P):
        M = mir(P); y = P[:, 1]; body = U(.05, B.torso(P), ell(P, V(0, 1.0, .0), (.14 + loose, .2, .1 + loose) if B.f else (.122 + loose, .2, .086 + loose))) - off - loose * ss(1.25, 1.0, y) - flare * ss(1.05, hem, y)
        ax = np.interp(y, [WRI[1], ELB[1], SHO[1]], [WRI[0], ELB[0], SHO[0]])
        if sleeve > 1: body = np.maximum(body, np.minimum(M[:, 0] - ax + .080, 1.27 - y))      # the sleeves are not sewn to the sides
        if sleeve > 0: arm = (B.upper(M, off + .006) if sleeve <= 1 else B.arm(M, off + .006)); arm = np.maximum(arm, ((armT(M) - sleeve) * AL) if sleeve <= 1 else (foreT(M) - (sleeve - 1)) * .25); body = U(.003 + .025 * ss(1.20, 1.33, y), body, arm)
        else: body = np.maximum(body, (M[:, 0] - .158))
        folds = noise(P * A([1, .6, 1]), 60) * wr * (1 + 1.6 * ss(1.18, 1.02, y)) + np.sin((y + M[:, 0] * .6 + P[:, 2] * .5) * 120) * wr * .5 * ss(1.16, 1.06, y)
        return I(.005, body + folds, hem - y)
    return f
def trousers(B, end, loose, wr=.003, taper=0.):
    def f(P):
        M = mir(P); y = P[:, 1]; r0 = (.094 if B.f else .079) + loose * .6 + B.fat * .015; knee = .058 + loose; hem = .05 + loose * 1.05 - taper
        leg = U(.03, cone(M, HIP + V(0, -.02, 0), KNEE, r0, knee), cone(M, KNEE, V(.095, .05, -.012), knee, max(hem, .041))); leg = I(.006, leg, -np.maximum(M[:, 0] - .0095, y - .80))
        o = U(.035, leg, np.maximum(B.torso(P) - .008 - loose * .2, y - 1.02)); o = U(.03, o, np.maximum(ell(P, V(0, .93, -.005), (.165, .13, .112) if B.f else (.150, .13, .102)), y - 1.02))
        o = o + noise(P * A([1, .7, 1]), 55, 1) * wr + np.sin((y * 1.0 + P[:, 2] * .9) * 130) * wr * .7 * np.maximum(ss(.1, .02, np.abs(y - .5)), ss(.2, .08, y)); return I(.004, np.maximum(o, y - 1.01), end - y)
    return f
def skirt(B, end, wide, pleat=0.):
    def f(P):
        y = P[:, 1]; t = ss(1.0, end, y); lin = np.clip((1.0 - y) / (1.0 - end), 0, 1); a = np.arctan2(P[:, 2], P[:, 0]); r = .128 + (.065 + wide * 0) * ss(1.02, .9, y) + wide * lin + pleat * lin * np.sin(a * 14); q = P * A([1, 1, 1.32]); d = (np.hypot(q[:, 0], q[:, 2]) - r) * .75
        return I(.005, U(.02, d, np.maximum(B.torso(P) - .01, .93 - y)), np.maximum(y - 1.03, end - y))
    return f
def over(s, t, hem, gap=.007):      # cloth worn outside the trousers hangs over them
    return lambda P: I(.005, U(.015, s(P), np.maximum(np.maximum(t(P) - gap, P[:, 1] - 1.0), np.abs(P[:, 0]) - .19)), hem - P[:, 1])
def neckline(s, r, drop=0): return lambda P: I(.004, s(P), r - np.linalg.norm((P - V(0, 1.545 - drop, .04)) * A([1, .9, 1]), axis=1))
def slab(f, off, y0, y1): return lambda P: np.maximum(f(P) - off, np.maximum(y0 - P[:, 1], P[:, 1] - y1))
def hair(B, style):
    def f(P):
        M = mir(P); x, y, z = M.T; n = noise(P * A([1, .35, 1]), 190, 2) * .0022
        if style == 'wavy':      # dark, full on top, a neat fringe swept to one side, short over the ears
            X = P[:, 0]; n = (noise(np.stack([X + .5 * z, y * .5 + X * .4, z * .7], 1), 150, 2) * .0034 + noise(np.stack([X + .6 * y, y, z], 1), 300, 4) * .0012); up = ss(1.675, 1.735, y)
            ex = .011 + up * (.016 + .009 * ss(-.02, .07, z)); line = 1.7035 + .010 * X / .06 + .0035 * np.sin(X * 125 + .7) - .012 * ss(.042, .060, x)
            keep = np.minimum(np.minimum(line - y, np.maximum(z - .020 - (y - 1.66) * .35, 1.634 - y)), np.maximum(z + .034, 1.572 - y))
            return I(.006, B.skull(P, ex) + n, keep)
        if style == 'curly': o = np.maximum(B.skull(P, .026) + noise(P, 170, 1) * .006, -np.minimum(y - (1.692 - 1.5 * np.maximum(0, .0 - z)), 1)); return I(.01, o, -ell(P, V(0, 1.62, .09), (.063, .09, .06)))
        ex = {'short': .013, 'crop': .006, 'old': .009}.get(style, .015); line = 1.7285 - 9.5 * np.clip(np.abs(P[:, 0] + .014) - .004, 0, .1) ** 2 + .0012 * np.sin(P[:, 0] * 260) if B.f else 1.716 - x * .12; ex = ex + (.004 + .006 * ss(1.69, 1.75, y) if B.f else 0); keep = np.minimum(np.minimum(np.maximum(line - y, -1), np.maximum(z - .018 - (y - 1.66) * .35, 1.632 - y)), np.maximum(z + .034, 1.575 - y))
        if style == 'old': keep = np.minimum(np.maximum(np.maximum(z - .012, 1.63 - y), y - 1.70 - x * .3 + .2 * z), np.maximum(z + .034, 1.575 - y))
        o = I(.008, B.skull(P, ex + .004 * ss(1.70, 1.75, y)) + n, keep)
        if style == 'bob': o = U(.02, o, I(.01, U(.02, ell(M, V(.066, 1.61, -.012), (.022, .085, .052)), ell(P, V(0, 1.615, -.06), (.082, .085, .05))) + n * 1.4, 1.53 - y))
        if style == 'long': o = U(.02, o, U(.025, ell(M, V(.064, 1.565, -.022), (.023, .14, .045)), ell(P, V(0, 1.53, -.085), (.088, .18, .038))) + n * 2)
        if style == 'pony': o = U(.012, o, ell(P, V(0, 1.695, -.115), (.02, .018, .02)), cone(P, V(0, 1.69, -.13), V(0, 1.57, -.14), .021, .023) + n * 2, cone(P, V(0, 1.57, -.14), V(0, 1.475, -.115), .023, .008) + n * 2)
        if style == 'bun': o = U(.01, o, ell(P, V(0, 1.735, -.095), (.036, .034, .034)) + n * 2)
        return o
    return f
def cap(P, B): y = P[:, 1]; o = np.maximum(B.skull(P, .0245), 1.70 - y - P[:, 2] * .05); brim = np.maximum(ell(P, V(0, 1.705, .085), (.07, .011, .085)), -(P[:, 2] - .05)); return U(.008, o, brim)
def widehat(P, B): y = P[:, 1]; return U(.01, np.maximum(B.skull(P, .0245), 1.70 - y), ell(P, V(0, 1.706, -.005), (.17, .0105, .18)))
def scarf(P, B):
    y = P[:, 1]; o = U(.03, B.skull(P, .016), ell(P, V(0, 1.50, -.005), (.1, .085, .085)), cone(P, V(0, 1.43, -.01), V(0, 1.6, -.01), .115, .075)); o = o + np.sin(y * 150 + np.abs(P[:, 0]) * 60) * .0018; return np.maximum(I(.008, o, -ell(P, V(0, 1.637, .1), (.05, .072, .05))), 1.36 - y)
# ---------------------------------------------------------------- meshing
def nets(f, lo, hi, h):
    lo, hi = A(lo, float), A(hi, float); n = np.ceil((hi - lo) / h).astype(int) + 2; g = [lo[i] + np.arange(n[i]) * h for i in range(3)]
    G = np.stack(np.meshgrid(*g, indexing='ij'), -1).reshape(-1, 3); D = np.concatenate([f(c) for c in np.array_split(G, max(1, len(G) // 200000))]).reshape(n)
    s = D < 0; c = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]; sl = lambda o: tuple(slice(o[i], n[i] - 1 + o[i]) for i in range(3)); cnt = sum(s[sl(o)].astype(int) for o in c); act = (cnt > 0) & (cnt < 8); ids = -np.ones(act.shape, int); idx = np.argwhere(act); ids[act] = np.arange(len(idx))
    P = np.zeros((len(idx), 3)); W = np.zeros(len(idx)); val = [D[sl(o)][act] for o in c]
    for a in range(8):
        for b in range(a + 1, 8):
            if sum(abs(c[a][i] - c[b][i]) for i in range(3)) != 1: continue
            va, vb = val[a], val[b]; m = (va < 0) != (vb < 0); t = va[m] / (va[m] - vb[m]); P[m] += A(c[a], float) + t[:, None] * (A(c[b], float) - A(c[a], float)); W[m] += 1
    P = lo + (idx + P / W[:, None]) * h; Q = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3; a = [slice(None)] * 3; b = [slice(None)] * 3; a[ax] = slice(0, n[ax] - 1); b[ax] = slice(1, n[ax]); e = s[tuple(a)] != s[tuple(b)]; E = np.argwhere(e); ok = (E[:, u] > 0) & (E[:, v] > 0) & (E[:, u] < n[u] - 1) & (E[:, v] < n[v] - 1); E = E[ok]; fl = s[tuple(a)][tuple(E.T)]
        def at(du, dv): q = E.copy(); q[:, u] -= du; q[:, v] -= dv; return ids[tuple(q.T)]
        q = np.stack([at(1, 1), at(0, 1), at(0, 0), at(1, 0)], 1); q[~fl] = q[~fl][:, ::-1]; Q.append(q)
    return P, np.concatenate(Q)
def grad(f, P, e=.0015): return np.stack([f(P + d) - f(P - d) for d in np.eye(3) * e], 1)
def dec(P, F, target):      # Blender's collapse keeps the shape
    me = bpy.data.meshes.new('m'); me.from_pydata(P.tolist(), [], F.tolist()); me.update(); ob = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(ob); n = sum(len(x) - 2 for x in F); m = ob.modifiers.new('t', 'TRIANGULATE'); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, target / n)
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = ev.to_mesh(); p = np.empty(len(q.vertices) * 3); q.vertices.foreach_get('co', p); t = np.array([list(x.vertices) for x in q.polygons if len(x.vertices) == 3], int).reshape(-1, 3); ev.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); return p.reshape(-1, 3), t
# ---------------------------------------------------------------- bones: 0 pelvis 1 torso 2 head, then left/right pairs: 3 4 upper arm, 5 6 forearm, 7 8 thigh, 9 10 shin, 11 12 foot (even = +x)
def bones(B, P, kind):
    n = len(P); M = mir(P); x, y, z = P.T; R = (x > 0).astype(int); a = np.zeros(n, int); b = np.zeros(n, int); w = np.zeros(n)      # w = share of b
    if kind == 'head': a[:] = 1; b[:] = 2; w = ss(1.47, 1.56, y); return a, b, w
    if kind == 'hairlong': a[:] = 1; b[:] = 2; w = ss(1.40, 1.56, y); return a, b, w
    if kind in ('arm', 'hand'):
        a[:] = 3 + R; b[:] = 5 + R; w = ss(-.14, .14, foreT(M)); w[armT(M) < .6] = 0; return a, b, w
    if kind == 'shoe': a[:] = 9 + R; b[:] = 11 + R; w = ss(.12, .07, y); return a, b, w
    def legs(i, sk=False):
        yy = y[i]; th = ss(1.0, .84, yy); 
        if not sk: th *= np.maximum(ss(0, .045, np.abs(x[i])), ss(.80, .74, yy))
        a[i] = 0; b[i] = 7 + R[i]; w[i] = th; k = yy < .62
        if sk: return
        j = i[k]; a[j] = 7 + R[j]; b[j] = 9 + R[j]; w[j] = ss(.56, .44, y[j]); k = y < .13; j = i[y[i] < .13]; a[j] = 9 + R[j]; b[j] = 11 + R[j]; w[j] = ss(.12, .07, y[j]) * .5
    if kind in ('leg', 'skirt'): legs(np.arange(n), kind == 'skirt'); return a, b, w
    if kind == 'bag': a[:] = 1; return a, b, w
    # tops: the body above the waist, arms where the arm is nearer than the ribs, and the hem moves with the legs
    ax = np.interp(y, [WRI[1], ELB[1], SHO[1]], [WRI[0], ELB[0], SHO[0]]); an = ss(-.012, .04, B.torso(P) - B.arm(M)) * np.maximum(ss(-.077, -.069, M[:, 0] - ax), ss(1.22, 1.32, y)) * (ss(1.08, 1.16, y) if kind == 'dress' else ss(.86, .89, y)); low = np.where((y < 1.0) & (an < .5))[0]; a[:] = 1; b[:] = 3 + R; w = an.copy(); j = an > .98; a[j] = 3 + R[j]; b[j] = 5 + R[j]; w[j] = ss(-.14, .14, foreT(M[j])) * (armT(M[j]) > .6)
    if len(low): legs(low, kind in ('dress', 'coat'))
    j = np.where((y >= 1.0) & (y < 1.12) & (an < .02))[0]; a[j] = 0; b[j] = 1; w[j] = ss(1.0, 1.12, y[j]); return a, b, w
SLOT = dict(skin=0, hair=1, top=2, leg=3, shoe=4, bag=5, white=6, dark=7, lip=8, silver=9, under=10, tie=11, eye=12, frame=13)
BOX = dict(head=([-.1, 1.42, -.13], [.1, 1.78, .14]), all=([-.32, 0, -.22], [.32, 1.6, .22]))
def person(name, B, pieces):
    """pieces: (slot, kind of bones, solid, (lo, hi), grid, triangles near, middle, far)"""
    fs = [p[2] for p in pieces]; LOD = [[], [], []]
    allf = lambda P: np.min([f(P) for f in fs], 0)
    for pi, (slot, kind, f, (lo, hi), h, *T) in enumerate(pieces):
        P, F = nets(f, lo, hi, h); oth = [g for k, g in enumerate(fs) if k != pi]; dp = np.min([g(P) for g in oth], 0); bad = (dp < -.011)[F].all(1); F = F[~bad]
        if not len(F): print('  empty', name, slot); continue
        for L in range(3):
            if not T[L]: continue
            p, t = dec(P, F, T[L]); used = np.unique(t); m = -np.ones(len(p), int); m[used] = np.arange(len(used)); p = p[used]; t = m[t]
            g = grad(f, p); g /= np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]; fn = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); mn = np.zeros_like(p); [np.add.at(mn, t[:, i], fn) for i in range(3)]; mn /= np.maximum(np.linalg.norm(mn, axis=1), 1e-12)[:, None]
            nn = g if L == 0 else g * .4 + mn * .6; bn = (nn * mn).sum(1) < .2; nn[bn] = mn[bn]; nn /= np.maximum(np.linalg.norm(nn, axis=1), 1e-9)[:, None]
            ao = np.ones(len(p))
            for d, k in ((.012, 14), (.03, 7), (.07, 3.2)): ao -= np.clip(d - allf(p + nn * d), 0, d) * k * .55
            ao = np.clip(ao, .38, 1); a, b, w = bones(B, p, kind); LOD[L].append((p, nn, ao, a, b, w, np.full(len(p), SLOT[slot]) + 100 * ((a == 0) & (b > 6) & (kind in ('skirt', 'dress', 'coat'))), t))
    out = []
    for L in LOD:
        k = 0; T = []
        for q in L: T.append(q[7] + k); k += len(q[0])
        out.append([np.concatenate([q[i] for q in L]) for i in range(7)] + [np.concatenate(T)])
    print(name, [(len(o[0]), len(o[7])) for o in out], flush=True); return out

HB = BOX['head']; 
def base(B, hs, hands=True):
    y = [('skin', 'head', B.head, HB, .0030, 1650, 230, 48)]
    if hs: y.append(('hair', 'hairlong' if hs in ('long', 'bob') else 'head', hair(B, hs), ([-.13, 1.32, -.19], [.13, 1.82, .14]), .0045, *((620, 110, 34) if hs != 'wavy' else (1000, 150, 40))))
    if hs: y.append(chest(B))
    if hands: y.append(('skin', 'hand', lambda P: B.hand(mir(P)), ([-.35, .68, -.07], [.35, .95, .1]), .0036, 620, 60, 12))
    return y
def P_(slot, kind, f, lo, hi, h, a, b, c): return (slot, kind, f, (lo, hi), h, a, b, c)
def shoes(B, kind, slot='shoe', sole=False): y = [P_(slot, 'shoe', lambda P: B.shoe(mir(P), kind), [-.16, -.01, -.1], [.16, .13, .21], .006, 360, 60, 16)]; return y + ([P_('white', 'shoe', lambda P: np.maximum(B.shoe(mir(P), kind) - .003, P[:, 1] - .022), [-.16, -.01, -.1], [.16, .03, .21], .005, 130, 24, 0)] if sole else [])
def bare(B, a=None, l=None):      # skin of arms from part a of the upper arm, of legs below height l
    y = []
    if a is not None: y.append(P_('skin', 'arm', lambda P: np.maximum(B.arm(mir(P)), (a - armT(mir(P))) * AL), [-.35, .87, -.1], [.35, 1.49, .1], .007, 420, 70, 16))
    if l is not None: y.append(P_('skin', 'leg', lambda P: np.maximum(B.leg(mir(P)), P[:, 1] - l), [-.2, .04, -.12], [.2, l + .02, .12], .0075, 520, 80, 20))
    return y
FULL = ([-.36, .40, -.24], [.36, 1.56, .27])
def collar(B, slot='top', r=.012): return P_(slot, 'head', lambda P: np.maximum(np.abs(B.neck(P) - .009 - (1.53 - P[:, 1]) * .12) - .0045, np.maximum(1.468 + P[:, 2] * .28 - P[:, 1], P[:, 1] - 1.522 + P[:, 2] * .30)), [-.1, 1.42, -.11], [.1, 1.56, .09], .0042, 220, 24, 0)
def T_(slot, f, kind='top', n=(1250, 200, 84)): return P_(slot, kind, f, *FULL, .0085, *n)
def L_(slot, f, n=(800, 130, 56)): return P_(slot, 'leg', f, [-.24, .02, -.2], [.24, 1.03, .2], .0085, *n)
def belt(f): return P_('dark', 'leg', lambda P: np.maximum(f(P) - .007, np.abs(P[:, 1] - .988) - .016), [-.24, .96, -.2], [.24, 1.02, .2], .007, 110, 16, 0)
def strap(B, f, side=1): return P_('bag', 'bag', lambda P: np.maximum(np.abs(f(P) - .003) - .003, np.abs((P @ V(side * .78, .62, 0)) - .885 - 0 * P[:, 2]) - .016), [-.22, 1.0, -.2], [.22, 1.5, .2], .006, 220, 30, 0)
def backpack(B, f):
    d = lambda P: U(.03, box(P, V(0, 1.23, -.185), (.135, .19, .06), .05), box(P, V(0, 1.13, -.245), (.1, .085, .03), .025)); st = lambda P: np.maximum(np.abs(f(P) - .004) - .005, np.maximum(np.abs(np.abs(P[:, 0]) - .098) - .02, 1.1 - P[:, 1]))
    return [P_('bag', 'bag', d, [-.17, 1.0, -.3], [.17, 1.46, -.1], .009, 260, 44, 14), P_('bag', 'bag', st, [-.16, 1.08, -.2], [.16, 1.52, .2], .0065, 260, 36, 0)]
def satchel(side=1): return [P_('bag', 'bag', lambda P: U(.006, box(P, V(side * .07, 1.0, -.185), (.135, .105, .04), .022), box(P, V(side * .07, 1.035, -.215), (.138, .07, .016), .01)), [side * .07 - .16, .88, -.25], [side * .07 + .16, 1.13, -.13], .009, 170, 30, 12)]
def chest(B): return P_('skin', 'top', lambda P: np.maximum(B.torso(P), np.linalg.norm(P - V(0, 1.50, .02), axis=1) - .135), [-.15, 1.36, -.13], [.15, 1.56, .16], .008, 150, 24, 4)
def case(side=1): w = WRI + V(0, -.12, .01); return [P_('bag', 'hand', lambda P: U(.004, box(P, V(side * w[0], .60, w[2]), (.045, .135, .2), .018), np.maximum(np.abs(np.hypot((P[:, 1] - .735) * 1.1, (P[:, 2] - w[2])) - .05) - .007, np.abs(P[:, 0] - side * w[0]) - .008)), [side * w[0] - .06, .45, -.21], [side * w[0] + .06, .81, .24], .0085, 240, 36, 12)]
def make():
    C = {}
    m, f = Body(), Body(True); slim, big, girl = Body(slim=.7), Body(fat=.3), Body(True, slim=.8)
    # 1 dark suit, white shirt, tie, briefcase
    V_ = lambda P: (np.abs(P[:, 0]) - (P[:, 1] - 1.16) * .24) * .95
    tr = trousers(m, .035, .022); jk = over(top(m, .018, .80, 1.97, .006, .002), tr, .80, .01); jacket = lambda P: I(.004, jk(P), -np.maximum(np.maximum(V_(P), -P[:, 2] + .0), 1.14 - P[:, 1])); sh = top(m, .011, 1.1, .4)
    tie = lambda P: np.maximum(np.maximum(sh(P) - .006, np.abs(P[:, 0]) - (.013 + np.clip(1.5 - P[:, 1], 0, .3) * .07)), np.maximum(-P[:, 2], 1.1 - P[:, 1])); lap = lambda P: np.maximum(np.maximum(jk(P) - .005, -P[:, 2]), np.maximum(np.abs(V_(P) - .017) - .017 * np.clip((P[:, 1] - 1.15) / .12, 0, 1), np.maximum(1.15 - P[:, 1], P[:, 1] - 1.47)))
    C['suit'] = (m, base(m, 'wavy') + shoes(m, 'shoe') + [T_('top', jacket, n=(1400, 220, 90)), P_('under', 'top', lambda P: np.maximum(sh(P), np.maximum(V_(P) - .02, -P[:, 2])), [-.12, 1.1, -.01], [.12, 1.54, .19], .006, 260, 40, 8), P_('tie', 'top', tie, [-.05, 1.1, 0], [.05, 1.53, .19], .0045, 130, 20, 4), P_('top', 'top', lap, [-.15, 1.12, 0], [.15, 1.5, .2], .0055, 240, 0, 0), L_('leg', tr)] + case())
    # 2 office shirt, dark trousers, shoulder bag
    t2 = trousers(big, .035, .024); s2 = over(top(big, .012, .965, 1.95, .016, .003), t2, .965, .004); s2 = neckline(s2, .074)
    C['office'] = (big, base(big, 'short') + shoes(big, 'shoe') + [T_('top', s2), L_('leg', t2), belt(t2), strap(big, s2)] + satchel(-1))
    # 3 T-shirt and shorts
    t3 = trousers(m, .47, .034); s3 = over(top(m, .011, .88, .62, .014, .003), t3, .88); s3 = neckline(s3, .088)
    C['tee'] = (m, base(m, 'wavy') + bare(m, .5, .52) + shoes(m, 'shoe', 'shoe', True) + [T_('top', s3), L_('leg', t3, (620, 100, 26))])
    # 4 jeans and top, ponytail, shoulder bag
    t4 = trousers(f, .05, .004, .002, .004); s4 = over(top(f, .008, .93, .45, .006, .002), t4, .93); s4 = neckline(s4, .1, .01)
    C['jeans'] = (f, base(f, 'pony') + bare(f, .35) + shoes(f, 'shoe', 'shoe', True) + [T_('top', s4), L_('leg', t4), strap(f, s4)] + satchel(-1))
    # 5 summer dress, long hair
    s5 = neckline(top(f, .007, .97, .3, .0, .0015), .1, .01); k5 = skirt(f, .47, .13, .008); dress = lambda P: U(.02, np.maximum(s5(P), .99 - P[:, 1]), k5(P))
    C['dress'] = (f, base(f, 'long') + bare(f, .2, .55) + shoes(f, 'heel') + [P_('top', 'dress', dress, [-.36, .44, -.28], [.36, 1.56, .28], .0085, 1500, 230, 90), belt(dress)])
    # 6 office: blouse, blazer, skirt, bob, handbag
    k6 = skirt(girl, .50, .035); j6 = over(top(girl, .014, .86, 1.93, .004, .002), k6, .86); jk6 = lambda P: I(.004, j6(P), -np.maximum(np.abs(P[:, 0]) - .035 - np.clip(P[:, 1] - 1.2, 0, .2) * .12, -P[:, 2])); b6 = neckline(top(girl, .008, .93, .4, .004), .095, .01)
    C['blazer'] = (girl, base(girl, 'bob') + bare(girl, None, .58) + shoes(girl, 'heel') + [T_('top', jk6, n=(1300, 210, 90)), P_('under', 'top', lambda P: np.maximum(b6(P), np.maximum(np.abs(P[:, 0]) - .08, -P[:, 2])), [-.1, .9, 0], [.1, 1.5, .2], .006, 320, 44, 8), P_('leg', 'skirt', k6, [-.24, .46, -.2], [.24, 1.03, .2], .008, 520, 90, 24)] + satchel(1))
    # 7 student: hooded top, jeans, backpack
    t7 = trousers(slim, .04, .014, .003, .004); h7 = over(top(slim, .018, .87, 1.95, .014, .0035), t7, .87); h7 = neckline(h7, .078); hood = lambda P: U(.02, ell(P, V(0, 1.475, -.085), (.095, .055, .05)), cone(mir(P), V(.0, 1.47, -.07), V(.062, 1.475, .03), .035, .022)) + noise(P, 60) * .003
    C['student'] = (slim, base(slim, 'wavy') + shoes(slim, 'shoe', 'shoe', True) + [T_('top', h7), P_('top', 'top', hood, [-.14, 1.39, -.16], [.14, 1.56, .1], .007, 260, 36, 0), L_('leg', t7)] + backpack(slim, h7))
    # 8 hi-vis work shirt, navy trousers, boots
    t8 = trousers(m, .04, .03, .004); s8 = over(top(m, .014, .86, 1.95, .02, .0035), t8, .86); s8 = neckline(s8, .078)
    C['hivis'] = (m, base(m, 'short') + shoes(m, 'shoe') + [T_('top', s8), L_('leg', t8)])
    # 9 polo shirt and chinos, cap
    t9 = trousers(big, .04, .022); s9 = over(top(big, .012, .87, .7, .012, .003), t9, .87); s9 = neckline(s9, .08)
    C['polo'] = (big, base(big, 'short') + bare(big, .6) + shoes(big, 'shoe') + [T_('top', s9), L_('leg', t9), P_('bag', 'head', lambda P: cap(P, big), [-.1, 1.68, -.13], [.1, 1.79, .18], .005, 260, 40, 12)])
    # 10 gym clothes: singlet, leggings, bun
    C['gym'] = (girl, base(girl, 'bun') + bare(girl, -.35) + shoes(girl, 'shoe', 'shoe', True) + [T_('top', neckline(over(top(girl, .005, .93, 0, 0, .001), trousers(girl, .1, -.006, .0008, -.002), .93, .004), .115, .02), n=(800, 130, 70)), L_('leg', trousers(girl, .1, -.006, .0008, -.002))] + bare(girl, None, .14))
    # 11 headscarf, long top, wide trousers
    t11 = trousers(f, .04, .024); s11 = over(top(f, .012, .66, 1.96, .006, .003, .03), t11, .66, .012)
    C['scarf'] = (f, base(f, None) + shoes(f, 'shoe') + [P_('under', 'hairlong', lambda P: scarf(P, f), [-.15, 1.34, -.15], [.15, 1.8, .14], .0055, 640, 110, 26), P_('top', 'coat', s11, [-.36, .62, -.26], [.36, 1.56, .27], .0085, 1250, 200, 90), L_('leg', t11), strap(f, s11)] + satchel(-1))
    # 12 school uniform: shirt, shorts, wide hat, backpack
    t12 = trousers(slim, .50, .03); s12 = over(top(slim, .012, .92, .75, .014, .003), t12, .92); s12 = neckline(s12, .078)
    C['school'] = (slim, base(slim, 'short') + bare(slim, .6, .56) + shoes(slim, 'shoe') + [T_('top', s12), L_('leg', t12, (560, 90, 24)), P_('leg', 'head', lambda P: widehat(P, slim), [-.19, 1.68, -.2], [.19, 1.8, .2], .006, 300, 50, 14), P_('white', 'shoe', lambda P: np.maximum(slim.shin(mir(P), .004), P[:, 1] - .19), [-.16, .05, -.08], [.16, .21, .08], .007, 130, 20, 0)] + backpack(slim, s12))
    # ---- railway staff, all with dark rectangular sunglasses
    def bx(P, c, h, rr): return box(P, c, h, rr)
    frame = lambda P: np.minimum(np.minimum(np.maximum(bx(mir(P), V(.0345, 1.6565, .1015), (.0318, .0205, .0046), .005), -bx(mir(P), V(.0340, 1.6560, .1015), (.0248, .0132, .02), .004)), bx(P, V(0, 1.6640, .1030), (.0075, .0042, .0034), .002)), cone(mir(P), V(.0655, 1.6640, .0985), V(.0730, 1.6560, -.012), .0046, .0034))
    lens = lambda P: bx(mir(P), V(.0340, 1.6560, .1005), (.0262, .0146, .0024), .001)
    sun = [P_('frame', 'head', frame, [-.09, 1.63, -.025], [.09, 1.685, .112], .0022, 420, 90, 24), P_('dark', 'head', lens, [-.07, 1.638, .094], [.07, 1.674, .106], .0018, 260, 60, 12)]
    vest = lambda B, t: neckline((lambda P: np.maximum(over(top(B, .026, .84, .02, .006, .002), t, .84, .012)(P), -np.maximum(np.abs(P[:, 0]) - .012 - np.clip(P[:, 1] - 1.22, 0, .3) * .26, -P[:, 2]))), .092)
    # 13 station staff: pale blue shirt, orange vest, navy trousers
    ta = trousers(m, .035, .024); sa = neckline(over(top(m, .012, .965, .7, .012, .003), ta, .965, .004), .076)
    C['porter'] = (m, base(m, 'wavy') + bare(m, .55) + shoes(m, 'shoe') + sun + [T_('top', sa, n=(800, 130, 50)), T_('bag', vest(m, ta), n=(1000, 170, 60)), L_('leg', ta), belt(ta)])
    # 14 drivers and guards: pale blue shirt, navy tie, navy trousers
    tb = trousers(slim, .035, .022); sb = neckline(over(top(slim, .012, .965, 1.95, .014, .003), tb, .965, .004), .060); tie2 = lambda P: np.maximum(np.maximum(sb(P) - .006, np.abs(P[:, 0]) - (.013 + np.clip(1.5 - P[:, 1], 0, .35) * .06)), np.maximum(-P[:, 2], 1.08 - P[:, 1]))
    C['crew'] = (slim, base(slim, 'wavy') + shoes(slim, 'shoe') + sun + [T_('top', sb), P_('tie', 'top', tie2, [-.05, 1.06, 0], [.05, 1.53, .19], .0045, 140, 24, 6), collar(slim), L_('leg', tb), belt(tb)])
    # 15 track workers and cleaners: hi-vis shirt, navy trousers, white helmet
    tc = trousers(m, .04, .03, .004); sc = neckline(over(top(m, .014, .86, 1.95, .02, .0035), tc, .86), .078)
    helmet = lambda P: U(.006, np.maximum(m.skull(P, .026), 1.706 - P[:, 1]), np.maximum(ell(P, V(0, 1.712, .020), (.108, .008, .135)), 1.704 - P[:, 1]))
    C['works'] = (m, base(m, 'short') + shoes(m, 'shoe') + sun + [T_('top', sc), L_('leg', tc), P_('white', 'head', helmet, [-.13, 1.69, -.14], [.13, 1.82, .18], .0055, 420, 80, 20)])
    # 16 to 18 women on the staff
    tf = trousers(f, .035, .018); sf = neckline(over(top(f, .011, .95, .7, .008, .0025), tf, .95, .004), .084)
    C['porterF'] = (f, base(f, 'pony') + bare(f, .55) + shoes(f, 'shoe') + sun + [T_('top', sf, n=(800, 130, 50)), T_('bag', vest(f, tf), n=(1000, 170, 60)), L_('leg', tf), belt(tf)])
    tg = trousers(girl, .035, .016); sg = neckline(over(top(girl, .011, .95, 1.95, .008, .0025), tg, .95, .004), .064); tie3 = lambda P: np.maximum(np.maximum(sg(P) - .006, np.abs(P[:, 0]) - (.012 + np.clip(1.5 - P[:, 1], 0, .35) * .055)), np.maximum(-P[:, 2], 1.10 - P[:, 1]))
    C['crewF'] = (girl, base(girl, 'bun') + shoes(girl, 'shoe') + sun + [T_('top', sg), P_('tie', 'top', tie3, [-.05, 1.08, 0], [.05, 1.53, .21], .0045, 140, 24, 6), collar(girl), L_('leg', tg), belt(tg)])
    th = trousers(f, .04, .026, .004); sh2 = neckline(over(top(f, .014, .86, 1.95, .012, .003), th, .86), .082)
    helmetF = lambda P: U(.006, np.maximum(f.skull(P, .035), 1.706 - P[:, 1]), np.maximum(ell(P, V(0, 1.712, .020), (.108, .008, .135)), 1.704 - P[:, 1]))
    C['worksF'] = (f, base(f, 'bob') + shoes(f, 'shoe') + sun + [T_('top', sh2), L_('leg', th), P_('white', 'head', helmetF, [-.13, 1.69, -.14], [.13, 1.82, .18], .0055, 420, 80, 20)])
    return C
if __name__ == '__main__':
    want = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; C = make(); head = []; blob = b''
    for nm, (B, pcs) in C.items():
        if want and nm not in want: continue
        R = person(nm, B, pcs); e = []
        for p, nn, ao, a, b, w, sl, t in R:
            o = len(blob); rec = np.zeros(len(p), dtype=[('p', '<i2', 3), ('ao', '<i2'), ('n', 'i1', 3), ('w', 'u1'), ('a', 'u1'), ('b', 'u1'), ('s', 'u1'), ('x', 'u1')]); rec['p'] = np.round(p * 16000).astype(int); rec['ao'] = ao * 255; rec['n'] = np.round(nn * 127); rec['w'] = np.round(w * 255); rec['a'] = a; rec['b'] = b; rec['s'] = sl % 100; rec['x'] = sl // 100
            i = t.astype('<u2').tobytes(); blob += rec.tobytes() + i; blob += b'\0' * (-len(blob) % 4); e.append([o, len(p), len(t)])
        head.append({'n': nm, 'l': e})
    H = json.dumps(head).encode(); H += b' ' * (-len(H) % 4); open('data/people.bin', 'wb').write(struct.pack('<I', len(H)) + H + blob); print('bytes', len(blob) + len(H))
