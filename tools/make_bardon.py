# Bardon: Astra's model (tools/dev/bardon_src/Bardon, from the zip; that folder is not published) is copied into bardon/ for the game,
# with a height grid worked out from its terrain (for walking and riding) and its outline in the game's measure.
#   python -I tools/make_bardon.py
import json, os, shutil, struct, numpy as np, shapely
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import distance_transform_edt
S, D = 'tools/dev/bardon_src/Bardon/', 'bardon/'
os.makedirs(D + 'models', exist_ok=True)
open(D + 'Bardon.js', 'w', encoding='utf8', newline='\n').write(open(S + 'Bardon.mjs', encoding='utf8').read())
for f in ('land', 'land-city', 'centre', 'homes', 'homes-city', 'trees', 'trees-city', 'market'): shutil.copyfile(S + f'models/{f}.glb', D + f'models/{f}.glb')
# the game's measure: x east, z south, from 153.027 E, 27.455 S. Astra's: the same axes from 152.9763 E, 27.4595 S, with slightly longer degrees.
LON, LAT, AX, AZ = 152.9763, -27.4595, 98837, 110805; OX, OZ = (LON - 153.027) * 98782.386, -(LAT + 27.455) * 110750; SX, SZ = 98782.386 / AX, 110750 / AZ
loc = lambda c: np.c_[(np.asarray(c)[:, 0] - LON) * AX, (LAT - np.asarray(c)[:, 1]) * AZ]          # lon, lat -> Astra's metres
polys = lambda g: [shapely.Polygon(loc(r[0]), [loc(h) for h in r[1:]]) for r in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'])]
B = shapely.unary_union([p for f in json.load(open(S + 'boundary.geojson', encoding='utf8'))['features'] for p in polys(f['geometry'])]).buffer(0)
class Glb:
    def __init__(s, f): r = open(f, 'rb').read(); l = struct.unpack_from('<I', r, 12)[0]; s.j = json.loads(r[20:20 + l]); s.b = r[28 + l:]
    def acc(s, k): a = s.j['accessors'][k]; v = s.j['bufferViews'][a['bufferView']]; n = {'VEC3': 3, 'VEC4': 4, 'SCALAR': 1, 'VEC2': 2}[a['type']]; st = v.get('byteStride') or 0; dt = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(s.b, dt, a['count'] * n, o).reshape(-1, n) if not st or st == np.dtype(dt).itemsize * n else np.ndarray((a['count'], n), dt, s.b, o, (st, np.dtype(dt).itemsize))
# ---- the height of the ground on a 2.5 m grid (Astra's metres), from the detailed terrain
C = 2.5; x0, z0 = -1800., -1400.; nx, nz = 1441, 1121; gx, gz = np.meshgrid(x0 + np.arange(nx) * C, z0 + np.arange(nz) * C); H = np.full(gx.shape, np.nan); G = Glb(S + 'models/land.glb')
for n in G.j['nodes']:
    if not n.get('name', '').startswith('terrain'): continue
    for pr in G.j['meshes'][n['mesh']]['primitives']:
        P = G.acc(pr['attributes']['POSITION']).astype(float); P = P + np.array(n.get('translation', [0, 0, 0])); P = P[np.unique(np.round(P[:, [0, 2]] * 20).astype(np.int64), axis=0, return_index=True)[1]]; print(n['name'], len(P), 'corners', P.min(0).round(1), P.max(0).round(1))
        H = np.fmax(H, LinearNDInterpolator(P[:, [0, 2]], P[:, 1])(gx, gz))
inside = shapely.contains_xy(B, gx, gz); edge = shapely.contains_xy(B.buffer(8), gx, gz)
k = distance_transform_edt(np.isnan(H) | ~inside, return_distances=False, return_indices=True); Hf = H[k[0], k[1]]; H = np.where(inside & ~np.isnan(H), H, np.where(edge, Hf, np.nan))      # a rim of 8 m outside the outline, for smooth reading at the edge
np.where(np.isnan(H), -32768, np.round(H * 10)).astype('<i2').tofile(D + 'ground.bin'); print('ground', nx, 'x', nz, 'from', np.nanmin(H).round(1), 'to', np.nanmax(H).round(1), 'm; cells inside without height', int((inside & np.isnan(H)).sum()))
# ---- where it stands, for the game
g = lambda p: [round(OX + p[0] * SX, 1), round(OZ + p[1] * SZ, 1)]; ring = [g(p) for p in np.array(B.simplify(0.5).exterior.coords)]; xs = [p[0] for p in ring]; zs = [p[1] for p in ring]
V = json.load(open(S + 'placement.json', encoding='utf8'))['views']; want = {'Bardon 4065': 'Bardon', 'Bardon House': 'Bardon House', 'Bardon Markets': 'Bardon Markets', 'Bowman Park': 'Bowman Park', 'Purtell Park': 'Purtell Park', 'Bardon State School': 'Bardon State School', 'Rainworth State School': 'Rainworth State School', 'Rainworth shops': 'Rainworth shops', 'Jubilee Park': 'Jubilee Park', 'Bardon Bowls Club': 'Bardon Bowls Club'}
o = {'at': [OX, OZ], 'scale': [SX, SZ], 'box': [min(xs), min(zs), max(xs), max(zs)], 'mask': [ring], 'grid': {'x0': x0, 'z0': z0, 'c': C, 'nx': nx, 'nz': nz},
     'places': [[want[v['name']], *g([v['xyz'][0], v['xyz'][2]])] for v in V if v['name'] in want]}
json.dump(o, open(D + 'place.json', 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False); print(o['box'], len(ring), 'outline points', [p[0] for p in o['places']])
