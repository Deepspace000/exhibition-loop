# Mount Coot-tha: Astra's model (tools/dev/mtcoottha_src/MtCoottha, from the zip; that folder is not published) is copied into coottha/ for the game,
# with a height grid worked out from its terrain, its outline in the game's measure, and the extra forest trees that fill the mountain.
#   python -I tools/make_coottha.py
import json, os, shutil, struct, sys, numpy as np, shapely
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import gaussian_filter, distance_transform_edt
from scipy.spatial import cKDTree
S, D = 'tools/dev/mtcoottha_src/MtCoottha/', 'coottha/'
os.makedirs(D + 'models', exist_ok=True)
open(D + 'MtCoottha.js', 'w', encoding='utf8', newline='\n').write(open(S + 'MtCoottha.mjs', encoding='utf8').read())
for f in ('land', 'land-city', 'centre', 'gardens', 'gardens-city', 'trees', 'trees-city'): shutil.copyfile(S + f'models/{f}.glb', D + f'models/{f}.glb')
# the game's measure: x east, z south, from 153.027 E, 27.455 S. Astra's: the same axes from 152.949 E, 27.476 S, with slightly longer degrees.
AX, AZ = 98837, 110805; OX, OZ = (152.949 - 153.027) * 98782.386, -(-27.476 + 27.455) * 110750; SX, SZ = 98782.386 / AX, 110750 / AZ
loc = lambda c: np.c_[(np.asarray(c)[:, 0] - 152.949) * AX, (-27.476 - np.asarray(c)[:, 1]) * AZ]          # lon, lat -> Astra's metres
polys = lambda g: [shapely.Polygon(loc(r[0]), [loc(h) for h in r[1:]]) for r in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'])]
gj = lambda f: json.load(open(S + f, encoding='utf8'))['features']
B = shapely.unary_union([p for f in gj('boundary.geojson') for p in polys(f['geometry'])]).buffer(0)
class Glb:
    def __init__(s, f): r = open(f, 'rb').read(); l = struct.unpack_from('<I', r, 12)[0]; s.j = json.loads(r[20:20 + l]); s.b = r[28 + l:]
    def acc(s, k): a = s.j['accessors'][k]; v = s.j['bufferViews'][a['bufferView']]; n = {'VEC3': 3, 'VEC4': 4, 'SCALAR': 1, 'VEC2': 2}[a['type']]; return np.frombuffer(s.b, {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']], a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
# ---- the height of the ground on a 5 m grid (Astra's metres): the terrain and its closer patches, the higher one where they overlap
C = 5.; x0, z0 = -3400., -2100.; nx, nz = 1361, 841; gx, gz = np.meshgrid(x0 + np.arange(nx) * C, z0 + np.arange(nz) * C); H = np.full(gx.shape, np.nan); G = Glb(S + 'models/land.glb')
for n in G.j['nodes']:
    if not n.get('name', '').startswith('terrain'): continue
    P = G.acc(G.j['meshes'][n['mesh']]['primitives'][0]['attributes']['POSITION']).astype(float); lo, hi = P.min(0), P.max(0)
    i0, i1 = max(0, int((lo[0] - x0) / C)), min(nx, int((hi[0] - x0) / C) + 2); j0, j1 = max(0, int((lo[2] - z0) / C)), min(nz, int((hi[2] - z0) / C) + 2)
    h = LinearNDInterpolator(P[:, [0, 2]], P[:, 1])(gx[j0:j1, i0:i1], gz[j0:j1, i0:i1]); H[j0:j1, i0:i1] = np.fmax(H[j0:j1, i0:i1], h); print(n['name'], len(P), 'corners')
inside = shapely.contains_xy(B, gx, gz); edge = shapely.contains_xy(B.buffer(12), gx, gz)
k = distance_transform_edt(np.isnan(H) | ~inside, return_distances=False, return_indices=True); Hf = H[k[0], k[1]]; H = np.where(inside, H, np.where(edge, Hf, np.nan)); H = np.where(np.isnan(H) & edge, Hf, H)      # a rim of 12 m outside the outline, for smooth reading at the edge
np.where(np.isnan(H), -32768, np.round(H * 10)).astype('<i2').tofile(D + 'ground.bin'); print('ground', nx, 'x', nz, 'top', np.nanmax(H).round(1), 'm')
hat = lambda x, z: H[np.clip(np.round((z - z0) / C).astype(int), 0, nz - 1), np.clip(np.round((x - x0) / C).astype(int), 0, nx - 1)]
# ---- the extra trees. Astra's 2,799 trees leave broad openings on purpose; the forest between them is planted here, on a 12 m grid shaken about,
# inside the outline, clear of Astra's no-planting areas (roads, paths, water, buildings, quarry, car parks), the Botanic Gardens and the lookout, and clear of Astra's own trees.
no = [p for f in gj('avoid-planting.geojson') for p in polys(f['geometry'])]; sites = gj('sites.geojson')
no += [p.buffer(6) for f in sites if f['properties']['kind'] in ('building', 'water') for p in polys(f['geometry'])]
no += [p.buffer(10) for f in sites if f['properties'].get('name') in ('Mount Coot-tha Botanic Gardens', 'Mt Coot-Tha Lookout', 'Mount Coot-tha Quarry') for p in polys(f['geometry'])]
NO = shapely.unary_union([p.buffer(0) for p in no]); OK = B.buffer(-8).difference(NO.buffer(2.5)); R = np.random.default_rng(4066)
cx, cz = np.meshgrid(np.arange(x0, x0 + nx * C, 12.), np.arange(z0, z0 + nz * C, 12.)); cx = cx.ravel() + R.uniform(-4.6, 4.6, cx.size); cz = cz.ravel() + R.uniform(-4.6, 4.6, cz.size)
m = shapely.contains_xy(OK, cx, cz); cx, cz = cx[m], cz[m]; A = np.array(json.load(open(S + 'tree-positions.json'))['trees'])
d, i = cKDTree(A[:, [0, 2]]).query(np.c_[cx, cz]); m = d > A[i, 3] + 3.5; cx, cz = cx[m], cz[m]; gy, gxx = np.gradient(np.nan_to_num(H, nan=0), C); sl = np.hypot(gxx, gy)
m = ~np.isnan(hat(cx, cz)) & (sl[np.clip(np.round((cz - z0) / C).astype(int), 0, nz - 1), np.clip(np.round((cx - x0) / C).astype(int), 0, nx - 1)] < 1.3); cx, cz = cx[m], cz[m]
# kinds: open eucalypt forest on the slopes and ridges (grey gum, bloodwood, spotted gum, she-oak, wattle below); in the gullies, where the ground is hollow, broad-leaved trees
KIND = ['gum', 'bloodwood', 'lemon', 'sheoak', 'wattle', 'tuckeroo', 'fig', 'hoop']; Hs = gaussian_filter(np.nan_to_num(H, nan=0), 6); hollow = gaussian_filter(np.nan_to_num(H, nan=0), 14) - Hs
ho = hollow[np.clip(np.round((cz - z0) / C).astype(int), 0, nz - 1), np.clip(np.round((cx - x0) / C).astype(int), 0, nx - 1)]; u = R.random(cx.size); wet = ho > 2.2
kind = np.select([u < .46, u < .66, u < .80, u < .88, u < .96], [0, 1, 2, 3, 4], 0); kind = np.where(wet, np.select([u < .5, u < .68, u < .76], [5, 6, 7], kind), kind)
tall = np.array([[16, 26], [14, 22], [22, 32], [9, 14], [5, 8], [9, 15], [12, 18], [18, 28]]); ht = tall[kind, 0] + R.random(cx.size) * (tall[kind, 1] - tall[kind, 0])
T = np.zeros(cx.size, dtype=[('x', '<i2'), ('z', '<i2'), ('k', 'u1'), ('h', 'u1')]); T['x'] = np.round(cx * 4); T['z'] = np.round(cz * 4); T['k'] = kind; T['h'] = np.round(ht * 4); T.tofile(D + 'trees.bin')
print('extra trees', cx.size, {KIND[a]: int((kind == a).sum()) for a in range(len(KIND))})
# ---- where it stands, for the game
g = lambda p: [round(OX + p[0] * SX, 1), round(OZ + p[1] * SZ, 1)]; ring = [g(p) for p in np.array(B.exterior.coords)]; xs = [p[0] for p in ring]; zs = [p[1] for p in ring]
V = json.load(open(S + 'placement.json', encoding='utf8'))['views']; want = {'Mount Coot-tha Lookout': 'Mount Coot-tha Lookout', 'Sir Thomas Brisbane Planetarium': 'Sir Thomas Brisbane Planetarium', 'Brisbane Botanic Gardens': 'Brisbane Botanic Gardens Mt Coot-tha', 'Broadcast ridge': 'Television towers', 'The Summit': 'Mount Coot-tha summit', 'Mount Coot-tha Quarry': 'Mount Coot-tha Quarry', 'J C Slaughter Falls': 'J C Slaughter Falls', 'Simpson Falls': 'Simpson Falls'}
o = {'at': [OX, OZ], 'scale': [SX, SZ], 'box': [min(xs), min(zs), max(xs), max(zs)], 'mask': [ring], 'grid': {'x0': x0, 'z0': z0, 'c': C, 'nx': nx, 'nz': nz}, 'kinds': KIND, 'trees': int(cx.size),
     'places': [[want[v['name']], *g([v['xyz'][0], v['xyz'][2]])] for v in V if v['name'] in want]}
json.dump(o, open(D + 'place.json', 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False); print(o['box'], [p[0] for p in o['places']])
