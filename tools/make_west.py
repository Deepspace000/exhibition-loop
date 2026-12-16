# Packs Toowong and Auchenflower, modelled for this game by Astra:
#   data/west.bin         the buildings, houses, gardens and street furniture (packed with gzip); fetched when the view comes near
#   data/west/*.npy|json  for tools/make_line.py milton: the ground of both models, and the outlines of their buildings
# Left out, because the game has its own: ground, roads, tracks, platforms, street trees.
# Milton reaches east into the old city map (x > -1876.87): there its pieces are moved up or down onto the city's ground.
# Run:  python -I tools/make_west.py "<folder with Toowong/ and Auchenflower/>" ground "<folder with Milton/>"      (before make_line.py)
#       python -I tools/make_west.py "<folder>" pack
import json, struct, sys, os, gzip, math, numpy as np
from scipy.interpolate import LinearNDInterpolator
D, DO = sys.argv[1] + '/', sys.argv[2]; DM = sys.argv[3] + '/'; DW = sys.argv[4] + '/'
X = lambda lon, lat: ((lon - 153.027) * 98782.386, -(lat + 27.455) * 110750); KX, KZ = 98782.386 / 98837, 110750 / 110805
SUB = {'Toowong': X(152.985, -27.48), 'Auchenflower': X(152.995, -27.475), 'Milton': X(153.005, -27.469), 'WestEnd': X(153.0055, -27.4825)}; DIR = lambda s: (DM if s == 'Milton' else DW if s == 'WestEnd' else D) + s; EAST = ('Milton', 'WestEnd')      # these reach into the old city map
class Glb:
    def __init__(s, f): r = open(f, 'rb').read(); l = struct.unpack_from('<I', r, 12)[0]; s.j = json.loads(r[20:20 + l]); s.b = r[28 + l:]
    def acc(s, k):
        a = s.j['accessors'][k]; v = s.j['bufferViews'][a['bufferView']]; n = {'VEC3': 3, 'VEC4': 4, 'SCALAR': 1, 'VEC2': 2}[a['type']]; return np.frombuffer(s.b, {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']], a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
    def nodes(s):
        for n in s.j['nodes']:
            if 'mesh' not in n: continue
            p = s.j['meshes'][n['mesh']]['primitives'][0]; a = p['attributes']
            if 'COLOR_0' not in a or n['name'] == 'Murals': continue
            e = n.get('extensions', {}).get('EXT_mesh_gpu_instancing'); q = None
            if e: e = e['attributes']; q = np.c_[s.acc(e['TRANSLATION']), s.acc(e['ROTATION']), s.acc(e['SCALE'])].astype(float).copy()
            yield n['name'], s.acc(a['POSITION']).astype(float), s.acc(a['COLOR_0'])[:, :3].astype(int), s.acc(p['indices']).reshape(-1, 3).astype(int), q
def world(P, at): P = P.copy(); P[:, 0] = at[0] + P[:, 0] * KX; P[:, 2] = at[1] + P[:, 2] * KZ; return P
ground = {}
for s, at in SUB.items():
    P = next(p for n, p, *_ in Glb(DIR(s) + '/models/land.glb').nodes() if n.startswith('terrain')); P = world(P, at); ground[s] = LinearNDInterpolator(P[:, [0, 2]], P[:, 1])

if DO == 'ground':
    from shapely.geometry import shape, Polygon, Point
    from shapely.ops import unary_union, transform
    from scipy.ndimage import distance_transform_edt
    import shapely
    fix = lambda g: transform(lambda a, b: X(np.asarray(a), np.asarray(b)), g).buffer(0); M = {s: unary_union([fix(shape(f['geometry'])) for f in json.load(open(DIR(s) + '/land-mask.geojson', encoding='utf8'))['features']]) for s in SUB}
    X0, Z0 = -5876.865342, 895.75; L = np.load('data/west/lidar.npy').astype(float); nz, nx = L.shape; xx, zz = np.meshgrid(X0 + np.arange(nx) * 1.25, Z0 + np.arange(nz) * 1.25); A = np.full(L.shape, np.nan)
    for s in SUB: v = ground[s](xx, zz); m = shapely.contains_xy(M[s], xx, zz) & ~np.isnan(v); A[m] = v[m]
    d_ = ~np.isnan(A); ok = d_ & ~np.isnan(L); print('model ground less survey, metres', np.percentile((A - L)[ok], [1, 10, 50, 90, 99]).round(2))
    dist, ii = distance_transform_edt(~d_, return_indices=True); off = np.where(d_, 0, (A - np.nan_to_num(L))[ii[0], ii[1]]); k = np.clip(1 - dist * 1.25 / 60, 0, 1); k = k * k * (3 - 2 * k); out = np.where(d_, A, L + np.clip(off, -8, 8) * k)
    # west of Toowong station the tracks lie about 5 m below the streets and pass under High Street; the models' ground is level with the street there.
    # The ground along the tracks is taken from the survey instead: its lowest value beside the track, without the bridge decks, smoothed along the line
    from scipy.ndimage import median_filter, uniform_filter1d
    from scipy.spatial import cKDTree
    W = {e['id']: np.array([[X(q['lon'], q['lat'])[0], X(q['lon'], q['lat'])[1]] for q in e['geometry']]) for e in json.load(open('data/west/rail.json'))['elements'] if e.get('type') == 'way' and e.get('tags', {}).get('railway') == 'rail' and 'geometry' in e}
    dense = lambda p, st: np.concatenate([np.linspace(a, b, max(2, int(np.hypot(*(b - a)) / st) + 1))[:-1] for a, b in zip(p, p[1:])] + [p[-1:]])
    box = lambda p: p[(p[:, 0] < -3250) & (p[:, 0] > -3900) & (p[:, 1] > 3150)]; cl = W[1527348910]
    for k in (23730381, 1526672211, 1527718750, 23730373): p = W[k]; cl = np.concatenate([cl, p if np.hypot(*(p[0] - cl[-1])) < np.hypot(*(p[-1] - cl[-1])) else p[::-1]])
    cl = box(dense(cl, 2.)); ci, cj = ((cl[:, 0] - X0) / 1.25).round().astype(int), ((cl[:, 1] - Z0) / 1.25).round().astype(int); low = np.array([np.nanmin(L[j - 4:j + 5, i - 4:i + 5]) for i, j in zip(ci, cj)])
    s_ = np.arange(len(low)) / len(low); ok = np.ones(len(low), bool)
    for _ in range(6): fit = np.polyval(np.polyfit(s_[ok], low[ok], 3), s_); ok = low < fit + 1.2      # the decks over the track stand out above the rest: left out, then filled in from the line of the others
    prof = uniform_filter1d(median_filter(np.interp(s_, s_[ok], low[ok]), 21, mode='nearest'), 15, mode='nearest'); ramp = np.clip(np.arange(len(cl)) / 20, 0, 1); print('track ground west of Toowong station: survey', prof[::25].round(1))
    near = np.ones(L.shape, bool)
    for p in W.values():
        q = box(dense(p, 1.))
        if len(q): near[((q[:, 1] - Z0) / 1.25).round().astype(int), ((q[:, 0] - X0) / 1.25).round().astype(int)] = False
    j0, j1, i0, i1 = [f(v) for v, f in zip(np.r_[np.nonzero(~near.all(1))[0][[0, -1]], np.nonzero(~near.all(0))[0][[0, -1]]] + [-20, 20, -20, 20], (int,) * 4)]; dd = distance_transform_edt(near[j0:j1, i0:i1]) * 1.25
    wj, wi = np.nonzero(dd < 15); _, n_ = cKDTree(cl).query(np.c_[X0 + (wi + i0) * 1.25, Z0 + (wj + j0) * 1.25]); k = np.clip(1 - (dd[wj, wi] - 6) / 9, 0, 1); k = k * k * (3 - 2 * k) * ramp[n_]
    out[wj + j0, wi + i0] = out[wj + j0, wi + i0] * (1 - k) + prof[n_] * k
    # At the edge of the old city map (x = -1876.87) the ground must be the city's own, or the two meet in a step (a saw-tooth bank). Within 90 m of
    # the edge the ground runs into the height the city has on its edge at that place.
    import base64
    Jc = json.load(open('data/scene.json', encoding='utf8')); mc = Jc['meta']; Hc = np.frombuffer(base64.b64decode(Jc['height']), '<i2').astype(float).reshape(mc['nz'], mc['nx']) / 10; XMc = mc['xmin']
    zc = (Z0 + np.arange(nz) * 1.25 - mc['zmin']) / mc['cell']; okz = (zc >= 0) & (zc <= mc['nz'] - 1); edge = np.interp(zc, np.arange(mc['nz']), Hc[:, 0]); edge1 = np.interp(zc, np.arange(mc['nz']), Hc[:, 1])
    xs = X0 + np.arange(nx) * 1.25; ke = np.clip((XMc - xs) / 90, 0, 1); ke = ke * ke * (3 - 2 * ke); ke[xs >= XMc] = 0; rows = np.nonzero(okz)[0]; land = ~np.isnan(out[rows]) & (edge[rows] > .2)[:, None]
    tgt = np.where(xs[None, :] >= XMc, np.where(xs[None, :] >= XMc + mc['cell'], edge1[rows][:, None], edge[rows][:, None]), edge[rows][:, None]); new_ = out[rows] * ke[None, :] + tgt * (1 - ke[None, :]); d_ = np.abs(new_ - out[rows])[land]; out[rows] = np.where(land, new_, out[rows]); print('city edge: ground moved by up to', round(float(d_.max()), 1), 'm to meet the city')
    np.save('data/west/ground.npy', out.astype('f4'))      # next to the models the surveyed ground runs into theirs within 60 m
    U = unary_union([q.buffer(.5) for q in M.values()]); GS_ = [q for q in ([U] if U.geom_type == 'Polygon' else U.geoms) if q.area > 2000]
    F = []
    for s in SUB:
        for f in json.load(open(DIR(s) + '/footprints.geojson', encoding='utf8'))['features']:
            p = f['properties']; q = fix(shape(f['geometry'])); q = max(q.geoms, key=lambda a: a.area) if hasattr(q, 'geoms') else q
            if q.area > 4: F.append(dict(c=p['use'] if p['use'] != 'yes' else '', n=p['name'] or '', l=p['levels'], home=p.get('homeStyle') is not None, p=[[round(a, 1), round(b, 1)] for a, b in q.simplify(.2).exterior.coords[:-1]]))
    # the trees of the models, as places for the game's own trees of the same kind: the broad ones, gums, figs, kauri pines, palms and jacarandas
    KIND = dict(tree0='broad', tree1='broad', tree2='gum', tree3='lemon', tree4='fig', tree5='kauri', tree6='palm', tree7='jac'); TR = []
    for s, at in SUB.items():
        for f in ('suburb', 'centre'):
            for n, P, C, I, q in Glb(DIR(s) + f'/models/{f}.glb').nodes():
                n = n.replace('avenue', 'tree')
                if n in KIND and q is not None: W = world(q[:, :3], at); TR += [[round(float(w[0]), 1), round(float(w[2]), 1), KIND[n], round(float(k), 2)] for w, k in zip(W, q[:, 7])]
    json.dump(dict(tree=TR, mask=[[[round(a, 1), round(b, 1)] for a, b in Polygon(g.exterior).simplify(1.5).exterior.coords[:-1]] for g in GS_], foot=F), open('data/west/astra.json', 'w', encoding='utf8'), separators=(',', ':')); print('mask', round(U.area / 1e6, 2), 'km2, pieces', len(GS_), 'outlines', len(F), 'trees', len(TR)); sys.exit()

# ---- pack. The kinds of a face: 0 plain, 1 lamp, 2 window glass (the game decides which windows are lit), 3 stone and ground plants (no glow)
TILE = 320; big = {}; kit = {}; inst = {}
# the space the trains pass through is kept free: faces of the models that reach into it are left out (walls across the covered track at Toowong)
RAILT = None
if os.path.exists('data/linesrc/milton.json'):
    from scipy.spatial import cKDTree
    rp = np.concatenate([np.concatenate([np.linspace(a, b, max(2, int(np.linalg.norm(np.subtract(b, a)) / .5) + 1)) for a, b in zip(r['p'], r['p'][1:])]) for r in json.load(open('data/linesrc/milton.json', encoding='utf8'))['rails']]); RAILT = cKDTree(rp[:, [0, 2]]); RAILY = rp[:, 1]
BARY = np.array([[i, j, 8 - i - j] for i in range(9) for j in range(9 - i)]) / 8.
CH = json.load(open('data/west/churches.json')) if os.path.exists('data/west/churches.json') else []      # Astra's own churches (tools/make_churches.py) stand here instead of the ones in these models
def clear(W):      # True for the faces that stay
    import shapely
    ch = np.zeros(len(W), bool); md = W.mean(1)
    for r in CH:
        i = np.nonzero((abs(md[:, 0] - r[0][0]) < 90) & (abs(md[:, 2] - r[0][1]) < 90))[0]
        if len(i): ch[i] |= shapely.contains_xy(shapely.Polygon(r).buffer(1.3), md[i, 0], md[i, 2])
    if ch.any(): print('faces left out for a church', int(ch.sum()), md[ch].mean(0).round())
    if RAILT is None: return ~ch
    size = np.linalg.norm(W.max(1) - W.min(1), axis=1); d, _ = RAILT.query(W.mean(1)[:, [0, 2]]); keep = ~ch
    for i in np.nonzero(d < size + 3)[0]:
        q = BARY @ W[i]; dd, n = RAILT.query(q[:, [0, 2]]); h = q[:, 1] - RAILY[n]
        if ((dd < 2.5) & (h > .25) & (h < 5.6)).any(): keep[i] = False
    return keep
gone = 0
# Milton: how far the game's ground lies above the model's own (the city map east of x = -1876.87, the rebuilt section west of it), smoothed, so that buildings stand on the ground they are drawn on
LIFT = None
def incity(x, z):      # the old city map: its square north of z 2104.25 and, south of that, only the South Brisbane tip. Mirrors inMap in src/world.js.
    import shapely
    m = incity.m = getattr(incity, 'm', None) or json.load(open('data/scene.json', encoding='utf8'))['meta']; x = np.asarray(x, float); z = np.asarray(z, float); box = (x > m['xmin']) & (x < m['xmax']) & (z > m['zmin'])
    return box & ((z < m['edge']) | shapely.contains_xy(shapely.Polygon(m['tip']), x, z))
if os.path.exists('data/linesrc/milton.json'):
    import base64
    from scipy.ndimage import gaussian_filter, map_coordinates
    def grid(J): m = J['meta']; return np.frombuffer(base64.b64decode(J['height']), '<i2').astype(float).reshape(m['nz'], m['nx']) / m.get('hs', 10), m['xmin'], m['zmin'], m['cell']
    GC, GS = grid(json.load(open('data/scene.json', encoding='utf8'))), grid(json.load(open('data/linesrc/milton.json', encoding='utf8')))
    def gameh(x, z):
        o = np.zeros(x.shape)
        for (H, x0, z0, c), m in ((GC, x >= -1876.865), (GS, x < -1876.865)): o[m] = map_coordinates(H, [(z[m] - z0) / c, (x[m] - x0) / c], order=1, mode='nearest')
        return o
    LIFTS = {}
    for sn in EAST:
      ax, az = SUB[sn]; gx, gz = np.meshgrid(np.arange(ax - 1200, ax + 1200, 5.), np.arange(az - 1200, az + 1200, 5.)); ag = ground[sn](gx, gz); gh_ = gameh(gx, gz); wet = gh_ < .25; dl = np.where(np.isnan(ag) | wet, np.nan, gh_ - ag)      # wet: the game's river
      print(sn + ': game ground less model ground, metres', np.nanpercentile(dl, [1, 10, 50, 90, 99]).round(2), 'east of the city edge', np.nanpercentile(dl[gx >= -1876.865], [1, 10, 50, 90, 99]).round(2))
      ok = ~np.isnan(dl); w = gaussian_filter(ok.astype(float), 2); dl = np.where(w > .05, gaussian_filter(np.where(ok, dl, 0), 2) / np.maximum(w, 1e-6), 0)
      dl = np.where(wet, 0, dl); print(sn + ': low land (model ground under 0.6 m) that is not river in the game, cells', int((~wet & (ag < .6)).sum()))      # what stands in the river (ferry terminals, piers) keeps its height: the water is at 0 in both
      LIFTS[sn] = (lambda dl, x0, z0: lambda x, z: map_coordinates(dl, [(z - z0) / 5, (x - x0) / 5], order=1, mode='nearest'))(dl, gx[0, 0], gz[0, 0])
    LIFT = LIFTS
def kinds(C, T):      # glass: dark and upright
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); l = np.linalg.norm(n, axis=1) + 1e-9; up = abs(n[:, 1]) / l; lum = C @ np.array([.3, .59, .11]); k = np.zeros(len(C), int); dark = (lum < 66) & (C[:, 2] >= C[:, 0] * .95) & (up < .35); k[dark] = 2; return k, l / 2
for s, at in SUB.items():
    for f in ('centre', 'suburb', 'suburb-city') + (('arts', 'market') if s == 'WestEnd' else ()):
        sat = int(f == 'market')
        for name, P, C, I, q in Glb(DIR(s) + f'/models/{f}.glb').nodes():
            if name.startswith(('tree', 'avenue')) or name == 'foundations' and f == 'suburb-city' or name.startswith('streetKit0'): continue
            T, c = P[I], C[I[:, 0]]; k, ar = kinds(c, T)
            if q is not None:
                n = name + ('~' if f == 'suburb-city' else ''); k[(c == [0xf2, 0xd4, 0x82]).all(1)] = 1
                if n not in kit: kit[n] = (T, c, k)
                if f != 'suburb-city': W = world(q[:, :3], at); g = ground[s](W[:, 0], W[:, 2]); W[:, 1] -= np.where(np.isnan(g), W[:, 1], g); inst.setdefault(name, []).append(np.c_[W, q[:, 3:]])
                continue
            W = world(T.reshape(-1, 3), at)
            rel = np.zeros(len(W) // 3, bool)
            if s in EAST and LIFT:      # south of the old city map (z > 3115.75) and east of the section there is only the plain ground of the region: pieces there are kept as heights over the model's ground, and the game stands them on its own ground when it loads them
                md = W.reshape(-1, 3, 3).mean(1); rel = (md[:, 0] >= -1876.865) & ~incity(md[:, 0], md[:, 2]); rv = np.repeat(rel, 3); g_ = ground[s](W[rv, 0], W[rv, 2]); W[rv, 1] -= np.where(np.isnan(g_), 0, g_); W[~rv, 1] += LIFT[s](W[~rv, 0], W[~rv, 2])
            W = W.reshape(-1, 3, 3); ok_ = clear(W); gone += int((~ok_).sum()); W, c, k, ar, rel = W[ok_], c[ok_], k[ok_], ar[ok_], rel[ok_]; lamp = np.isin((c[:, 0] << 16) | (c[:, 1] << 8) | c[:, 2], [0xffa852, 0xeb9840, 0xffb348, 0xf2d482]); k[lamp] = 1
            # which square a piece belongs to: joined triangles stay together
            mid = W.mean(1); sq = np.floor(mid[:, [0, 2]] / TILE).astype(int); size = np.linalg.norm(W.max(1) - W.min(1), axis=1); fine = (size < 1.6) & (ar < .9) | lamp
            for t in np.unique(np.c_[sq, fine, rel], axis=0): m = (sq == t[:2]).all(1) & (fine == t[2]) & (rel == t[3]); big.setdefault((int(t[0]), int(t[1]), int(t[2]), sat, int(t[3])), []).append((W[m], c[m], k[m]))
M, PP, CC, II, QQ = [], [], [], [], []; nv = ni = nq = 0
def mesh(name, T, c, k, o=(0, 0, 0), q=None, **more):
    global nv, ni, nq
    T = T - np.array(o); u = max(float(np.abs(T).max()) / 32000, 1e-4); v = np.zeros(T.shape[0] * 3, [('p', '<i2', 3), ('c', 'u1', 4)]); v['p'] = np.round(T.reshape(-1, 3) / u); v['c'][:, :3] = np.repeat(np.round(c * .85), 3, 0); v['c'][:, 3] = np.repeat(k, 3)
    w, inv = np.unique(v, return_inverse=True); I = inv.reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    if len(w) > 65535: h = len(T) // 2; a = np.argsort(T.mean(1)[:, 0]); mesh(name, T[a[:h]] + o, c[a[:h]], k[a[:h]], o, q, **more); mesh(name, T[a[h:]] + o, c[a[h:]], k[a[h:]], o, q, **more); return
    order = np.full(len(w), -1); f = I.ravel(); _, first = np.unique(f, return_index=True); seq = f[np.sort(first)]; order[seq] = np.arange(len(seq)); w = w[seq]; I = order[I]      # corners in the order they are used: packs smaller
    M.append(dict(name=name, u=u, o=[round(float(a), 2) for a in o], v=[nv, len(w)], i=[ni, I.size], **({'q': q} if q is not None else {}), **more)); PP.append(w['p'].copy()); CC.append(w['c'].copy()); II.append(I.ravel().astype('<u2')); nv += len(w); ni += I.size
for (a, b, fine, sat, rel), L in sorted(big.items()): T = np.concatenate([x[0] for x in L]); mesh('west', T, np.concatenate([x[1] for x in L]), np.concatenate([x[2] for x in L]), ((a + .5) * TILE, 0, (b + .5) * TILE), fine=fine, **({'sat': 1} if sat else {}), **({'rel': 1} if rel else {}))
lone = []
for n, (T, c, k) in kit.items():
    more = {'sat': 1} if n.startswith('Stall') else {}
    if not n.endswith('~'): q = np.concatenate(inst[n]); more['q'] = [nq, len(q)]; nq += len(q); QQ.append(q)
    mesh(n, T, c, k, **more)
Q = np.concatenate(QQ); ox, oz = Q[:, 0].min(), Q[:, 2].min(); yaw = 2 * np.arctan2(Q[:, 4], Q[:, 6]); print('tilt of instances', np.abs(Q[:, [3, 5]]).max().round(4), 'scale', Q[:, 7:].min(0).round(2), Q[:, 7:].max(0).round(2), 'height over the ground', np.percentile(Q[:, 1], [0, 1, 50, 99, 100]).round(2))
q = np.zeros(len(Q), [('x', '<u2'), ('z', '<u2'), ('y', '<i2'), ('a', '<i2'), ('s', '<u2', 3)]); q['x'] = np.round((Q[:, 0] - ox) * 16); q['z'] = np.round((Q[:, 2] - oz) * 16); q['y'] = np.round(Q[:, 1] * 100); q['a'] = np.round((yaw + np.pi) % (2 * np.pi) / (2 * np.pi) * 65535 - 32768); q['s'] = np.round(Q[:, 7:] * 4000)
h = json.dumps(dict(models=M, nv=nv, ni=ni, nq=nq, at=[float(ox), float(oz)]), separators=(',', ':')).encode(); h += b' ' * (-(4 + len(h)) % 4); pad = b'\0' * (ni % 2 * 2)
raw = struct.pack('<I', len(h)) + h + np.concatenate(CC).tobytes() + np.concatenate(II).tobytes() + pad + np.concatenate(PP).tobytes() + q.tobytes(); open('data/west.bin', 'wb').write(gzip.compress(raw, 9, mtime=0))
print('faces left out of the way of trains', gone); print(len(M), 'pieces', ni // 3, 'triangles', nv, 'corners', nq, 'placed', len(raw) // 1000, 'KB', os.path.getsize('data/west.bin') // 1000, 'KB packed')

# ---- the painted walls of West End (arts.glb, Murals): data/westart.json and the picture beside it
G_ = Glb(DIR('WestEnd') + '/models/arts.glb'); n_ = next(n for n in G_.j['nodes'] if n.get('name') == 'Murals'); pr = G_.j['meshes'][n_['mesh']]['primitives'][0]; a_ = pr['attributes']
P = world(G_.acc(a_['POSITION']).astype(float), SUB['WestEnd']); rw = (P[:, 0] >= -1876.865) & ~incity(P[:, 0], P[:, 2]); gw = ground['WestEnd'](P[:, 0], P[:, 2]); P[:, 1] += np.where(rw, -np.where(np.isnan(gw), 0, gw), LIFT['WestEnd'](P[:, 0], P[:, 2]) if LIFT else 0); im = G_.j['images'][G_.j['textures'][G_.j['materials'][pr['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; v = G_.j['bufferViews'][im['bufferView']]
ext = {'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp'}[im['mimeType']]; open('data/westart.' + ext, 'wb').write(G_.b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])
json.dump(dict(img='westart.' + ext, r=rw.astype(int).tolist(), p=P.round(2).ravel().tolist(), uv=G_.acc(a_['TEXCOORD_0']).astype(float).round(4).ravel().tolist(), i=G_.acc(pr['indices']).ravel().astype(int).tolist()), open('data/westart.json', 'w'), separators=(',', ':')); print('painted walls', len(P), 'corners', im['mimeType'], v['byteLength'] // 1000, 'KB')
