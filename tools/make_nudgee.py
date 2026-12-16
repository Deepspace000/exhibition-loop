# Nudgee and Nudgee Beach: Astra's model (tools/dev/nudgee/Nudgee, from the zip; that folder is not published) is made ready for the game in nudgee/.
# The streets round Nudgee station are already in the game, with trains, cars and people, so everything of the model inside the built map is left out.
# The land meets the built map at its height, is cut into squares (so only what is in view is drawn), and gets a height grid and an outline.
#   python -I tools/make_nudgee.py
import json, os, struct, base64, glob, numpy as np, shapely
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import distance_transform_edt
S, D = 'tools/dev/nudgee/Nudgee/', 'nudgee/'
os.makedirs(D + 'models', exist_ok=True)
open(D + 'Nudgee.js', 'w', encoding='utf8', newline='\n').write(open(S + 'Nudgee.mjs', encoding='utf8').read())
# the game's measure: x east, z south, from 153.027 E, 27.455 S. Astra's: the same axes from 153.0943 E, 27.3574 S, with slightly longer degrees.
LON, LAT, AX, AZ = 153.0943, -27.3574, 98837, 110805; OX, OZ = (LON - 153.027) * 98782.386, -(LAT + 27.455) * 110750; SX, SZ = 98782.386 / AX, 110750 / AZ
toG = lambda x, z: (OX + np.asarray(x) * SX, OZ + np.asarray(z) * SZ); game = lambda c: np.c_[(np.asarray(c)[:, 0] - 153.027) * 98782.386, -(np.asarray(c)[:, 1] + 27.455) * 110750]
def polys(g): return [shapely.Polygon(game(r[0]), [game(h) for h in r[1:]]) for r in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'])]
TILE = shapely.unary_union([p for f in json.load(open(S + 'shoreline.geojson', encoding='utf8'))['features'] if 'combined terrain' in f['properties']['kind'] for p in polys(f['geometry'])]).buffer(0)
# ---- the built map: its outline and its heights
LINES = {}; OUT = []
for f in glob.glob('data/lines/*.json'):
    q = json.load(open(f, encoding='utf8')); m = q['meta']
    if len(m.get('outline') or []) > len(OUT): OUT = m['outline']
    if m['xmax'] > 3800 and m['xmin'] < 9200 and m['zmin'] < -6500 and m['zmax'] > -15000: LINES[q['id']] = q
CITY = shapely.Polygon(OUT).buffer(0); print('sections beside it:', list(LINES))
HG = []
for q in LINES.values(): m = q['meta']; HG.append((m, np.frombuffer(base64.b64decode(q['height']), '<i2').reshape(m['nz'], m['nx']) / m['hs'], shapely.Polygon(m['poly']).buffer(0)))
def gameH(x, z):
    out = np.full(np.shape(x), np.nan)
    for m, H, P in HG:
        u = (x - m['xmin']) / m['cell']; v = (z - m['zmin']) / m['cell']; ok = np.isnan(out) & (u >= 0) & (v >= 0) & (u <= m['nx'] - 1.001) & (v <= m['nz'] - 1.001) & shapely.contains_xy(P.buffer(3), x, z)
        if not ok.any(): continue
        U, V = u[ok], v[ok]; i, j = U.astype(int), V.astype(int); a, b = U - i, V - j; out[ok] = (H[j, i] * (1 - a) + H[j, i + 1] * a) * (1 - b) + (H[j + 1, i] * (1 - a) + H[j + 1, i + 1] * a) * b
    return out
near = CITY.intersection(shapely.box(*TILE.buffer(200).bounds)); EDGE = near.boundary
BLD = shapely.STRtree([shapely.Polygon(b['p']) for q in LINES.values() for b in q['buildings'] if len(b['p']) > 2])
# ---- reading and writing GLB files
DT = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1', 5120: 'i1'}; NC = {'VEC3': 3, 'VEC4': 4, 'SCALAR': 1, 'VEC2': 2}
class Glb:
    def __init__(s, f): r = open(f, 'rb').read(); l = struct.unpack_from('<I', r, 12)[0]; s.j = json.loads(r[20:20 + l]); s.b = r[28 + l:]
    def view(s, k): v = s.j['bufferViews'][k]; return s.b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
    def acc(s, k): a = s.j['accessors'][k]; v = s.j['bufferViews'][a['bufferView']]; n = NC[a['type']]; assert not v.get('byteStride'); return np.frombuffer(s.b, DT[a['componentType']], a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
class Out:
    def __init__(s, src): s.src = src; s.j = {'asset': {'version': '2.0', 'generator': 'make_nudgee'}, 'scene': 0, 'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': [], 'materials': src.j['materials']}; s.parts = []; s.n = 0; s.ext = set(); s.geo = {}; \
        [s.j.__setitem__(k, json.loads(json.dumps(src.j[k]))) for k in ('textures', 'samplers', 'images') if k in src.j]; [im.__setitem__('bufferView', s.raw(src.view(im['bufferView']))) for im in s.j.get('images', [])]
    def raw(s, b, target=None):
        v = {'buffer': 0, 'byteOffset': s.n, 'byteLength': len(b)}
        if target: v['target'] = target
        s.j['bufferViews'].append(v); b = bytes(b) + b'\0' * (-len(b) % 4); s.parts.append(b); s.n += len(b); return len(s.j['bufferViews']) - 1
    def acc(s, A, ct, norm=False, target=34962, mm=False):
        A = np.ascontiguousarray(A.astype(DT[ct])); a = {'bufferView': s.raw(A.tobytes(), target), 'componentType': ct, 'count': len(A), 'type': {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[A.shape[1] if A.ndim > 1 else 1]}
        if norm: a['normalized'] = True
        if mm: a['min'] = A.min(0).tolist(); a['max'] = A.max(0).tolist()
        s.j['accessors'].append(a); return len(s.j['accessors']) - 1
    def mesh(s, name, P, N, C, UV, I, mat):
        at = {'POSITION': s.acc(P, 5126, mm=True), 'NORMAL': s.acc(np.c_[np.round(N * 127), np.zeros(len(N))], 5120, True)}; s.ext.add('KHR_mesh_quantization'); s.j['bufferViews'][-1]['byteStride'] = 4
        C = np.c_[C, np.full(len(C), 255)] if C.shape[1] == 3 else C; at['COLOR_0'] = s.acc(C, 5121, True)
        if UV is not None: at['TEXCOORD_0'] = s.acc(UV, 5126)
        pr = {'attributes': at, 'indices': s.acc(I.reshape(-1), 5123 if len(P) < 65535 else 5125, target=34963), 'material': mat}; s.j['meshes'].append({'name': name, 'primitives': [pr]}); return len(s.j['meshes']) - 1
    def save(s, f):
        s.j['scenes'] = [{'nodes': list(range(len(s.j['nodes'])))}]; s.j['buffers'] = [{'byteLength': s.n}]
        if s.ext: s.j['extensionsUsed'] = sorted(s.ext); s.j['extensionsRequired'] = sorted(s.ext)
        t = json.dumps(s.j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); b = b''.join(s.parts); open(f, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(b)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(b), b'BIN\0') + b); print(f, round(os.path.getsize(f) / 1e6, 2), 'MB', len(s.j['nodes']), 'parts')
def prim(G, n): p = G.j['meshes'][n['mesh']]['primitives'][0]; a = p['attributes']; P = G.acc(a['POSITION']).astype(float); I = G.acc(p['indices']).reshape(-1, 3).astype(np.int64) if 'indices' in p else np.arange(len(P)).reshape(-1, 3); return P, G.acc(a['NORMAL']).astype(float), G.acc(a['COLOR_0']), G.acc(a['TEXCOORD_0']) if 'TEXCOORD_0' in a else None, I, p.get('material', 0)
# ---- how much the land is raised or lowered so that it meets the built map: all of the difference at the edge, none from about 70 m on (further where the difference is large)
L = Glb(S + 'models/land.glb'); TN = next(n for n in L.j['nodes'] if n['name'] == 'terrain'); P0 = prim(L, TN)[0]; K = np.unique(np.round(P0[:, [0, 2]] * 20).astype(np.int64), axis=0, return_index=True)[1]; HA = LinearNDInterpolator(P0[K][:, [0, 2]], P0[K][:, 1])
ED = np.array([q for g in (EDGE.geoms if hasattr(EDGE, 'geoms') else [EDGE]) for q in [g.interpolate(t).coords[0] for t in np.arange(0, g.length, 4)]]); ea = np.c_[(ED[:, 0] - OX) / SX, (ED[:, 1] - OZ) / SZ]; eh = HA(ea[:, 0], ea[:, 1]); eg = gameH(ED[:, 0], ED[:, 1]); ok = ~np.isnan(eh) & ~np.isnan(eg); ED, DIFF = ED[ok], (eg - eh)[ok]
print('at the edge of the built map the model is off by', np.percentile(DIFF, [0, 5, 50, 95, 100]).round(2), 'm,', len(ED), 'points')
if os.environ.get('SHOW'): [print(np.round(ED[i]), round(float(gameH(ED[i:i+1,0],ED[i:i+1,1])[0]),1), DIFF[i].round(1)) for i in range(0, len(ED), 25)]; raise SystemExit
from scipy.spatial import cKDTree
KD = cKDTree(ED)
def lift(x, z): d, i = KD.query(np.c_[x, z], k=8); w = 1 / (d + 1); v = (DIFF[i] * w).sum(1) / w.sum(1); t = np.clip(1 - d[:, 0] / (60 + 14 * np.abs(v)), 0, 1); return v * t * t * (3 - 2 * t)
def depth(x, z): p = shapely.points(x, z); d = shapely.distance(p, EDGE); return np.where(shapely.contains_xy(near, x, z), -d, d)      # metres outside the built map; negative inside it
def newY(x, z, y):      # for the land: level with the built map at its edge, and just under its ground inside
    X, Z = toG(x, z); o = y + lift(X, Z); s = np.zeros(len(o)); c = np.nonzero(KD.query(np.c_[X, Z])[0] < 400)[0]; s[:] = np.where(shapely.contains_xy(near, X, Z), -999, 999); s[c] = depth(X[c], Z[c]); g = gameH(X, Z); i = s < 0; o[i] = np.where(np.isnan(g[i]), o[i], g[i]) - np.minimum(0.6, -s[i] * 0.15); return o, s
def tiles(o, name, P, N, C, UV, I, mat, size=700):
    c = P[I].mean(1); k = np.floor(c[:, 0] / size).astype(int) * 1000 + np.floor(c[:, 2] / size).astype(int)
    for v in np.unique(k): J = I[k == v]; u, inv = np.unique(J, return_inverse=True); o.j['nodes'].append({'name': f'{name}_{v}', 'mesh': o.mesh(name, P[u], N[u], C[u], None if UV is None else UV[u], inv.reshape(-1, 3), mat)})
GRID = None
for f in ('land', 'land-city'):
    G = Glb(S + f'models/{f}.glb'); o = Out(G); n = next(n for n in G.j['nodes'] if n['name'].startswith('terrain')); P, N, C, UV, I, mat = prim(G, n); y, s = newY(P[:, 0], P[:, 2], P[:, 1]); P[:, 1] = y
    I = I[(s[I] > -4).any(1)]; tiles(o, 'terrain', P, N, C, UV, I, mat); o.save(D + f'models/{f}.glb'); print(len(I), 'triangles of land')
    if f == 'land': GRID = P[np.unique(I)]
# ---- the creeks beyond the model (outlines from OpenStreetMap, fetched with tools/dev/nudwater.py; not published): Kedron Brook to its far bank, and the far halves of the creeks in the wetlands
from PIL import Image
def osm(want):
    L = []
    for e in json.load(open('tools/dev/nudwater.json', encoding='utf8'))['elements']:
        if e['id'] not in want: continue
        ws = [e] if e['type'] == 'way' else e['members']; ln = lambda r: shapely.union_all([shapely.LineString(game([(p['lon'], p['lat']) for p in w['geometry']])) for w in ws if len(w.get('geometry') or []) > 1 and (w.get('role') or 'outer') == r]); a = shapely.polygonize([ln('outer')]); b = shapely.polygonize([ln('inner')]) if e['type'] != 'way' else None
        L.append(shapely.union_all([q for q in a.geoms]).difference(shapely.union_all(list(b.geoms))) if b is not None else shapely.union_all(list(a.geoms)))
    return shapely.union_all(L)
def whole(P):      # pieces without holes
    if not P.interiors: return [P]
    x = P.interiors[0].centroid.x; a, b, c, d = P.bounds; return [q for B in (shapely.box(a, b, x, d), shapely.box(x, b, c, d)) for g in [P.intersection(B)] for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon' and p.area > 20 for q in whole(p)]
CREEK = osm({5187042, 4024380, 9446787, 597476045}).intersection(shapely.box(4200, -14400, 9200, -7200)).difference(near.buffer(1)).buffer(0); BEYOND = [q for p in CREEK.difference(TILE.buffer(-5)).buffer(-0.5).buffer(0.5).geoms if p.area > 400 for q in whole(p)]; print('creeks beyond the model', round(sum(p.area for p in BEYOND)), 'square metres in', len(BEYOND), 'pieces')
RJ = json.load(open('data/region.json', encoding='utf8'))['box']; RW = np.asarray(Image.open('data/region.webp').convert('RGB')).astype(float) / 255
def plain(x, z): i = np.clip((x - RJ[0]) / (RJ[2] - RJ[0]) * RW.shape[1], 0, RW.shape[1] - 1).astype(int); j = np.clip((z - RJ[1]) / (RJ[3] - RJ[1]) * RW.shape[0], 0, RW.shape[0] - 1).astype(int); c = RW[j, i]; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4) * 255      # the colour of the plain map, as light
# ---- water, buildings, walkways
G = Glb(S + 'models/water.glb'); o = Out(G); P, N, C, UV, I, mat = prim(G, G.j['nodes'][0]); s = newY(P[:, 0], P[:, 2], P[:, 1])[1]; I = I[(s[I] > -2).all(1)]; u, inv = np.unique(I, return_inverse=True); P, N, C, I = P[u], N[u], C[u].astype(float), inv.reshape(-1, 3); X, Z = toG(P[:, 0], P[:, 2])
tb = np.array([TILE.exterior.interpolate(t).coords[0] for t in np.arange(0, TILE.exterior.length, 20)]) if TILE.geom_type == 'Polygon' else None; pc = plain(tb[:, 0], tb[:, 1]); sea = tb[(pc[:, 2] > pc[:, 1] * 1.05) & (tb[:, 1] < -11500)]; print(len(sea), 'points of the edge lie in the bay'); d = cKDTree(sea).query(np.c_[X, Z])[0]; w = np.clip(1 - d / 800, 0, 1)[:, None]; w = w * w * (3 - 2 * w); C[:, :3] = C[:, :3] * (1 - w) + plain(X, Z) * w      # out in the bay the water takes on the colour of the plain map
CT = cKDTree(np.c_[X, Z]); VP, VI, VC = [], [], []
for p in BEYOND:      # the water of the creeks beyond, in small pieces, coloured like the nearest water of the model
    a, b, c, e = p.bounds
    for x in np.arange(np.floor(a / 60) * 60, c, 60):
        for z in np.arange(np.floor(b / 60) * 60, e, 60):
            q = p.intersection(shapely.box(x, z, x + 60, z + 60))
            for t in (shapely.constrained_delaunay_triangles(q).geoms if not q.is_empty else []): r = np.array(t.exterior.coords)[:3]; VI.append([len(VP) + k for k in ((0, 1, 2) if shapely.LinearRing(r).is_ccw is False else (0, 2, 1))]); VP += r.tolist()
VP = np.array(VP); dd, ii = CT.query(VP, k=24); near_c = C[ii, :3].mean(1); mid = np.median(C[(s[u] > 0) & (Z > -11500), :3], 0); w = np.clip(dd[:, :1] / 250, 0, 1); VC = near_c * (1 - w) + mid * w; n0 = len(P)
P = np.r_[P, np.c_[(VP[:, 0] - OX) / SX, np.full(len(VP), P[:, 1].mean()), (VP[:, 1] - OZ) / SZ]]; N = np.r_[N, np.tile([0., 1., 0.], (len(VP), 1))]; C = np.r_[C, np.c_[VC, np.full((len(VP), C.shape[1] - 3), 255)]]; I = np.r_[I, np.array(VI) + n0]; o.j['nodes'].append({'name': 'Estuary', 'mesh': o.mesh('Estuary', P, N, np.round(C).astype(np.uint8), None, I, mat)}); o.save(D + 'models/water.glb')
def clash(X, Z, r): q = shapely.points(X, Z); a = BLD.query(shapely.buffer(q, r), predicate='intersects')[0]; m = np.zeros(len(X), bool); m[a] = True; return m
G = Glb(S + 'models/centre.glb'); o = Out(G)
for n in G.j['nodes']:
    if n['name'] in ('RailCorridor', 'NudgeeStation'): continue      # the game has its own
    P, N, C, UV, I, mat = prim(G, n); par = np.arange(len(P))      # pieces that hang together go or stay as one
    key = np.unique(np.round(P * 50).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1); from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    T = key[I]; e = np.r_[T[:, [0, 1]], T[:, [1, 2]]]; comp = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(key.max() + 1,) * 2), directed=False)[1]; cid = comp[key]; nc = cid.max() + 1; cnt = np.bincount(cid, minlength=nc); cx = np.bincount(cid, P[:, 0], nc) / np.maximum(cnt, 1); cz = np.bincount(cid, P[:, 2], nc) / np.maximum(cnt, 1)
    X, Z = toG(cx, cz); keep = ~shapely.contains_xy(near.buffer(5), X, Z) & ~clash(X, Z, 4); P[:, 1] += lift(X, Z)[cid]; J = I[keep[cid[I[:, 0]]]]; print(n['name'], len(I), '->', len(J), 'triangles')
    if len(J): u, inv = np.unique(J, return_inverse=True); o.j['nodes'].append({'name': n['name'], 'mesh': o.mesh(n['name'], P[u], N[u], C[u], None, inv.reshape(-1, 3), mat)})
o.save(D + 'models/centre.glb')
# ---- houses, gardens and trees
for f in ('homes', 'homes-city', 'trees', 'trees-city'):
    G = Glb(S + f'models/{f}.glb'); o = Out(G); a = b = 0; o.ext.add('EXT_mesh_gpu_instancing')
    for n in G.j['nodes']:
        at = n['extensions']['EXT_mesh_gpu_instancing']['attributes']; T, R, Q = (G.acc(at[k]).astype(float) for k in ('TRANSLATION', 'ROTATION', 'SCALE')); X, Z = toG(T[:, 0], T[:, 2]); m = ~shapely.contains_xy(near.buffer(3 if f[0] == 't' else 7), X, Z) & ~clash(X, Z, 2 if f[0] == 't' else 7); a += len(m); b += m.sum()
        if not m.any(): continue
        T = T.copy(); T[:, 1] += lift(X, Z); P, N, C, UV, I, mat = prim(G, n); extra = {k: o.acc(G.acc(v)[m], G.j['accessors'][v]['componentType'], bool(G.j['accessors'][v].get('normalized')), None) for k, v in at.items() if k not in ('TRANSLATION', 'ROTATION', 'SCALE')}
        o.j['nodes'].append({'name': n['name'], 'mesh': o.mesh(n['name'], P, N, C, UV, I, mat), 'extensions': {'EXT_mesh_gpu_instancing': {'attributes': {'TRANSLATION': o.acc(T[m], 5126, target=None), 'ROTATION': o.acc(R[m], 5126, target=None), 'SCALE': o.acc(Q[m], 5126, target=None), **extra}}}})
    o.save(D + f'models/{f}.glb'); print(f, a, '->', b, 'things kept')
# ---- the height of the ground on a 4 m grid (Astra's metres), for walking, riding and the names
MASK = TILE.buffer(-4).difference(near).buffer(0); MASK = shapely.MultiPolygon([p for p in (MASK.geoms if hasattr(MASK, 'geoms') else [MASK]) if p.area > 2000] + BEYOND); C4 = 4.; x0, z0 = -1660., -3400.; nx, nz = 920, 1640; gx, gz = np.meshgrid(x0 + np.arange(nx) * C4, z0 + np.arange(nz) * C4); q = GRID[np.unique(np.round(GRID[:, [0, 2]] * 20).astype(np.int64), axis=0, return_index=True)[1]]; H = LinearNDInterpolator(q[:, [0, 2]], q[:, 1])(gx, gz)
X, Z = toG(gx, gz); edge = shapely.contains_xy(MASK.buffer(12), X, Z); k = distance_transform_edt(np.isnan(H), return_distances=False, return_indices=True); H = np.where(edge, H[k[0], k[1]], np.nan); H = np.where(shapely.contains_xy(shapely.union_all(BEYOND), X, Z) & ~shapely.contains_xy(TILE, X, Z), -0.9, H)
np.where(np.isnan(H), -32768, np.round(H * 10)).astype('<i2').tofile(D + 'ground.bin'); print('ground', nx, 'x', nz, 'from', np.nanmin(H).round(1), 'to', np.nanmax(H).round(1), 'm')
r1 = lambda r: [[round(x, 1), round(z, 1)] for x, z in r.coords]; rings = [[r1(p.exterior.simplify(0.5))] + [r1(h.simplify(0.5)) for h in p.interiors] for p in MASK.geoms]; b = MASK.bounds
V = json.load(open(S + 'placement.json', encoding='utf8'))['views']; want = {'Nudgee Beach': 'Nudgee Beach', 'Nudgee Creek': 'Nudgee Creek', 'Bird hide': 'Bird hide', 'Tabbil-ban dhagun': 'Tabbil-ban dhagun walk', 'Nudgee Golf Club': 'Nudgee Golf Club', 'Nudgee boat ramp': 'Nudgee boat ramp', 'Nudgee Waterhole Reserve': 'Nudgee Waterhole Reserve', 'Nudgee Cemetery': 'Nudgee Cemetery', 'Boondall Wetlands': 'Boondall Wetlands'}
o = {'at': [OX, OZ], 'scale': [SX, SZ], 'box': [round(v, 1) for v in b], 'mask': rings, 'grid': {'x0': x0, 'z0': z0, 'c': C4, 'nx': nx, 'nz': nz}, 'places': [[want[v['name']], round(float(toG(v['xyz'][0], 0)[0]), 1), round(float(toG(0, v['xyz'][2])[1]), 1)] for v in V if v['name'] in want]}
json.dump(o, open(D + 'place.json', 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False); print(o['box'], [len(r) for r in rings], o['places'])

# ---- the forests round the model (outlines from OpenStreetMap, tools/dev/nudwood.py): the rest of Boondall Wetlands and the banks of Kedron Brook. The game stands them on the plain ground.
LAND = {'mangrove': [], 'wood': [], 'marsh': []}
for e in json.load(open('tools/dev/nudwood.json', encoding='utf8'))['elements']:
    t = e['tags']; k = 'mangrove' if t.get('wetland') == 'mangrove' else 'wood' if t.get('natural') == 'wood' else 'marsh' if t.get('name') == 'Boondall Wetlands' else None
    if not k: continue
    ws = [e] if e['type'] == 'way' else e['members']; ln = lambda r: list(shapely.polygonize([shapely.union_all([shapely.LineString(game([(p['lon'], p['lat']) for p in w['geometry']])) for w in ws if len(w.get('geometry') or []) > 1 and (w.get('role') or 'outer') == r])]).geoms)
    LAND[k].append(shapely.union_all(ln('outer')).difference(shapely.union_all(ln('inner') if e['type'] != 'way' else [])))
rb = open('data/regionroads.bin', 'rb').read(); n, npt, nb, _ = struct.unpack_from('<4i', rb, 0); pt = np.frombuffer(rb, '<i2', npt * 2, 16 + n * 16).reshape(-1, 2); a = 0; RD = []
for i in range(n):
    k, w, ln, f, nm, c, x, z = struct.unpack_from('<4B2H2i', rb, 16 + i * 16); q = pt[a:a + c]; a += c
    q = np.c_[(x + np.cumsum(q[:, 0], dtype=float)) / 4, (z + np.cumsum(q[:, 1], dtype=float)) / 4]
    if c > 1 and 3500 < q[0, 0] < 10000 and -15500 < q[0, 1] < -6500: RD.append(shapely.LineString(q).buffer(w / 10 + 6))
FREE = shapely.box(4200, -14400, 9000, -7300).difference(shapely.union_all([MASK.buffer(7), near.buffer(5), CREEK.buffer(6)] + RD)); rng = np.random.default_rng(7); E = []; print(len(RD), 'roads kept clear')
from scipy.ndimage import gaussian_filter
NOISE = gaussian_filter(rng.normal(size=(720, 490)), 7); NOISE /= NOISE.std()      # for the open salt flats between the trees of the marsh
for k, step in (('mangrove', 12.5), ('wood', 15.5), ('marsh', 12.5)):
    A = shapely.union_all(LAND[k]).intersection(FREE); A = A.difference(shapely.union_all(LAND['mangrove'])) if k != 'mangrove' else A; A = A.difference(shapely.union_all(LAND['wood'])) if k == 'marsh' else A; shapely.prepare(A); gx, gz = np.meshgrid(np.arange(4200, 9000, step), np.arange(-14400, -7300, step)); X = gx.ravel() + rng.uniform(-.45, .45, gx.size) * step; Z = gz.ravel() + rng.uniform(-.45, .45, gx.size) * step; m = shapely.contains_xy(A, X, Z) & (rng.random(len(X)) < 0.93)
    if k == 'marsh': d = shapely.distance(shapely.points(X, Z), CREEK); m &= NOISE[((Z + 14400) / 10).astype(int).clip(0, 719), ((X - 4200) / 10).astype(int).clip(0, 489)] > np.clip(d / 110, 0, 1) * 3 - 2.4
    X, Z = X[m], Z[m]; big = rng.random(len(X)) < 0.7
    kind = (np.where(big, rng.integers(0, 4, len(X)), rng.integers(4, 8, len(X))) if k != 'wood' else 8 + rng.integers(0, 7, len(X))); size = rng.uniform(.8, 1.24, len(X)) if k != 'wood' else rng.uniform(.7, 1.45, len(X)); E.append(np.c_[np.round((X - 6600) * 10), np.round((Z + 10900) * 8), kind, np.round(size * 100)]); print(k, round(A.area / 1e6, 2), 'square km,', len(X), 'trees')
E = np.vstack(E).astype(int); r = np.zeros(len(E), dtype=[('x', '<i2'), ('z', '<i2'), ('k', 'u1'), ('s', 'u1')]); r['x'], r['z'], r['k'], r['s'] = E[:, 0], E[:, 1], E[:, 2], E[:, 3]; r.tofile(D + 'more.bin')
