# Packs the centre of Redcliffe, modelled for this game by Astra:
#   data/cbd.bin      the shops, arcades, civic buildings and what stands in front of them; loaded only when the view comes near
#   src/cbdmap.js     what the game has to know before that: where each shop stands, which buildings of the map it replaces, what is left of those, paving
# Left out, because the game has its own: ground, roads, trees, cars, houses, beach, breakwater, jetty deck, lagoon; and what is not there in reality (checked on the State's aerial photograph): three towers and the shops that would stand on car parks.
# Run:  python -I tools/make_cbd.py
import json, struct, math, numpy as np
from shapely.geometry import Polygon, Point, LineString
from shapely.ops import unary_union
D = 'tools/dev/cbd_in/Redcliffe-CBD/'; AX, AZ, KX, KZ = (153.115 - 153.027) * 98782.386, -(-27.229 + 27.455) * 110750, 98782.386 / 99085, 110750 / 110805
class Glb:
    def __init__(s, f): r = open(D + 'models/' + f, 'rb').read(); l = struct.unpack_from('<I', r, 12)[0]; s.j = json.loads(r[20:20 + l]); s.b = r[28 + l:]
    def acc(s, k):
        a = s.j['accessors'][k]; v = s.j['bufferViews'][a['bufferView']]; n = {'VEC3': 3, 'VEC4': 4, 'SCALAR': 1}[a['type']]; return np.frombuffer(s.b, {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']], a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
    def node(s, name):
        n = next(x for x in s.j['nodes'] if x['name'] == name); p = s.j['meshes'][n['mesh']]['primitives'][0]; a = p['attributes']; e = n.get('extensions', {}).get('EXT_mesh_gpu_instancing'); q = None
        if e: e = e['attributes']; q = np.c_[s.acc(e['TRANSLATION']), s.acc(e['ROTATION']), s.acc(e['SCALE'])].astype('<f4').copy()
        return s.acc(a['POSITION']), s.acc(a['COLOR_0'])[:, :3], s.acc(p['indices']).reshape(-1, 3), q
near = Glb('redcliffe.glb'); F = json.load(open(D + 'frontages.json')); N = {n: near.node(n) for n in ('shoppingStreets', 'windowDetails', 'arcades', 'arcadeRoof', 'civicAndHomes', 'jetty')}
hexes = lambda C: (C[:, 0].astype(int) << 16) | (C[:, 1].astype(int) << 8) | C[:, 2]
KEEP = [*range(0, 48), *range(50, 66), *range(67, 76), *range(79, 83), 117, 118, *range(127, 156)]; BACK = {73: 2.4, 79: 2.4, 80: 2.4, 81: 2.4, 82: 2.4, **{i: 0.9 for i in range(31, 36)}}      # metres to set a front back from the kerb
GLASS, PANE = {0x03080a, 0x070e13, 0x10202b, 0x081117, 0x02070c}, 0
G, anchors = [], []      # pieces: chunk, layer, points, colours, triangles, kind of each triangle, anchor
def anchor(x, z): anchors.append([round(float(AX + x * KX), 1), round(float(AZ + z * KZ), 1)]); return len(anchors) - 1
def take(node, I, chunk, layer, a, dx=0, dz=0):
    P, C, _, _ = N[node]; h = hexes(C)[I[:, 0]]; k = np.zeros(len(I), 'u1'); g = np.isin(h, list(GLASS)); n = np.cumsum(g) // 2; k[g] = np.where((n[g] * 2654435761 >> 7) % 10 < 6, 3, 2); k[h == 0x03080a] = np.where((n[h == 0x03080a] * 2654435761 >> 9) % 10 < 8, 3, 2)
    k[np.isin(h, [0xffefb8, 0xffe29d])] = 1; T = P[I].reshape(-1, 3).astype(float); T[:, 0] += dx; T[:, 2] += dz; G.append((chunk, layer, T, C[I].reshape(-1, 3), np.repeat(k, 3), a))
units = []; foot = []
for i, e in enumerate(F):
    if i not in KEEP: continue
    x, _, z = e['front']; y = e['yaw']; b = BACK.get(i, 0); fx, fz = math.sin(y), math.cos(y); dx, dz = -fx * b, -fz * b; ch = 'abc'[0 if z < -165 else 1 if z < -60 else 2]; a = anchor(x + dx, z + dz); e['a'] = a
    for node, s, n in e['ranges']: take(node, N[node][2][s // 3:(s + n) // 3], ch, int(node == 'windowDetails'), a, dx, dz)
    w, d = e['width'] / 2, e['depth']; q = [[x + dx + fz * u - fx * v, z + dz - fx * u - fz * v] for u, v in ((w, 0), (-w, 0), (-w, d), (w, d))]; q = [[AX + p[0] * KX, AZ + p[1] * KZ] for p in q]
    units.append([e['name'], *anchors[a], round(y, 3), round(e['width'], 1), round(d, 1), int(i >= 127), int(e['source'] != 'infill')]); foot.append((Polygon(q), i))
# ---- the lanes between the shops, and the gate of the jetty
from scipy import ndimage as nd
def comps(node):
    P, _, I, _ = N[node]; T = P[I][:, :, [0, 2]]; lo, hi = np.floor(T.min(1)).astype(int) + 600, np.floor(T.max(1)).astype(int) + 600; M = np.zeros((1200, 1200), bool)
    for a, c in zip(lo, hi): M[a[0]:c[0] + 1, a[1]:c[1] + 1] = 1
    return nd.label(M)[0][lo[:, 0], lo[:, 1]]
used = np.zeros(len(N['arcades'][2]), bool); div = 3
for e in F:
    for n, s, c in e['ranges']:
        if n == 'arcades': used[s // div:(s + c) // div] = 1
for node in ('arcades', 'arcadeRoof'):
    P, _, I, _ = N[node]; c = comps(node)
    for k in np.unique(c):
        m = c == k
        if node == 'arcades': m &= ~used
        if not m.any(): continue
        v = P[I[m]].reshape(-1, 3); x, z = (v[:, 0].min() + v[:, 0].max()) / 2, (v[:, 2].min() + v[:, 2].max()) / 2; take(node, I[m], 'abc'[0 if z < -165 else 1 if z < -60 else 2], 0, anchor(x, z))
P, _, I, _ = N['jetty']; m = (P[I][:, :, 0].max(1) < 9.2) & (P[I][:, :, 1].min(1) > 1.9); v = P[I[m]].reshape(-1, 3); print('gate', m.sum(), v.min(0), v.max(0)); take('jetty', I[m], 'a', 0, anchor(0, -285)); gate = len(anchors) - 1
# ---- the library, the entertainment centre, the council's offices and the RSL in the detail of the model, on the outlines of the map
B = [b for id in ('redcliffe', 'clontarf') for b in json.load(open(f'data/lines/{id}.json'))['buildings']]; R = [r for id in ('redcliffe', 'clontarf') for r in json.load(open(f'data/lines/{id}.json'))['roads']]
P, _, I, _ = N['civicAndHomes']; c = comps('civicAndHomes'); civic = []
for x0, z0 in ((-430, -462), (-341, -412), (-264, -419), (-157, -449)):
    for k in np.unique(c):
        v = P[I[c == k]].reshape(-1, 3)
        if abs(v[:, 0].min() - x0) < 1.5 and abs(v[:, 2].min() - z0) < 1.5: x, z = (v[:, 0].min() + v[:, 0].max()) / 2, (v[:, 2].min() + v[:, 2].max()) / 2; take('civicAndHomes', I[c == k], 'd', 0, anchor(x, z)); civic.append((len(anchors) - 1, Polygon([(AX + p[0] * KX, AZ + p[1] * KZ) for p in v[:, [0, 2]]]).convex_hull if 0 else (AX + x * KX, AZ + z * KZ)))
# ---- buildings of the map that the shops replace, and the parts of them that stay
U = unary_union([p.buffer(0.3) for p, _ in foot]); gone, rest, plots = [], [], []; gatebox = Polygon([(AX + x * KX, AZ + z * KZ) for x, z in ((-3, -297), (10, -297), (10, -271), (-3, -271))])
for b in B:
    q = b['p'][0]
    if abs(q[0] - AX) > 520 or abs(q[1] - AZ) > 560: continue
    p = Polygon([t[:2] for t in b['p']]).buffer(0); s = [round(p.representative_point().x, 1), round(p.representative_point().y, 1)]; hit = next((a for a, pt in civic if p.contains(Point(pt))), None)
    if hit is not None: gone.append(s); plots.append([hit, [[round(x, 1), round(z, 1)] for x, z in p.simplify(0.5).exterior.coords[:-1]]]); continue
    if p.intersects(gatebox): gone.append(s); continue
    f = p.intersection(U).area
    if f < 0.12 * p.area and f < 60: continue
    gone.append(s); r = p.difference(U.buffer(0.2)).buffer(-1.5).buffer(1.5, join_style=2)
    for g in (r.geoms if hasattr(r, 'geoms') else [r]):
        if g.area > 70: rest.append([b['h'], [[round(x, 1), round(z, 1)] for x, z in g.simplify(0.4).exterior.coords[:-1]]])
# the white building on the corner of Sutton Street and the shopping centre Bluewater Square, traced from the aerial photograph
px = lambda x0, z0, s, L: [[round(x0 + a / s, 1), round(z0 + b / s, 1)] for a, b in L]
rest.append([8.5, px(8560, -25420, 3, [(112, 163), (198, 157), (206, 292), (118, 294)])])
blue = px(8560, -25100, 3, [(190, 606), (240, 572), (312, 548), (412, 520), (478, 478), (500, 560), (522, 640), (546, 742), (556, 830), (520, 846), (440, 836), (262, 806), (232, 700), (205, 640)])
# ---- paving from the fronts to the kerb
pave = []
for (p, i), u in zip(foot, units):
    if i >= 127: continue
    x, z, y, w = u[1], u[2], u[3], u[4] / 2 + 0.2; fx, fz = math.sin(y), math.cos(y); o = 9 if i < 44 else 5; pave.append([[round(x + fz * a + fx * b, 1), round(z - fx * a + fz * b, 1)] for a, b in ((w, -0.5), (-w, -0.5), (-w, o), (w, o))])
# ---- furniture: pots, menu boards, tables in front of the shops that stay
props = {}; keepP = [(u[1], u[2]) for u in units]; out = [np.array([F[i]['front'][0], F[i]['front'][2]]) for i in range(len(F)) if i not in KEEP]; ins = [np.array([F[i]['front'][0], F[i]['front'][2]]) for i in KEEP]
for n in ('flowerbox0', 'flowerbox1', 'flowerbox2', 'menu0', 'menu1', 'bistro0', 'bistro1', 'bistro2'):
    P, C, I, q = near.node(n); q = np.array([r for r in q if min(np.hypot(*(a - r[[0, 2]])) for a in ins) < min([9] + [np.hypot(*(a - r[[0, 2]])) for a in out])], '<f4'); props[n] = (P, C, I, q)
# ---- write
M, PP, CC, II, QQ, GG, nv, ni, nq = [], [], [], [], [], [], 0, 0, 0
def mesh(name, T, C, k, seg=None, q=None):
    global nv, ni, nq
    u = float(np.abs(T).max()) / 32000; v = np.zeros(len(T), [('g', '<u2'), ('p', '<i2', 3), ('c', 'u1', 4)]); v['p'] = np.round(T / u); v['c'][:, :3] = np.round(C * 0.85); v['c'][:, 3] = k
    if seg is not None: v['g'] = seg
    w, inv = np.unique(v, return_inverse=True); I = inv.reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]; m = dict(name=name, u=u, v=[nv, len(w)], i=[ni, I.size])
    if seg is not None: g = w['g']; s = np.r_[0, np.nonzero(np.diff(g))[0] + 1]; m['g'] = [[int(a), int(g[a])] for a in s]
    M.append(m); PP.append(w['p']); CC.append(w['c']); II.append(I.ravel().astype('<u4')); nv += len(w); ni += I.size
    if q is not None: m['q'] = [nq, len(q)]; QQ.append(q); nq += len(q)
    return len(I) * (1 if q is None else len(q))
t = {}
for ch in 'abcd':
    for la in (0, 1):
        g = [x for x in G if x[0] == ch and x[1] == la]
        if g: t[ch + str(la)] = mesh('shops ' + ch + ('+' if la else ''), np.concatenate([x[2] for x in g]), np.concatenate([x[3] for x in g]).astype(float), np.concatenate([x[4] for x in g]), np.concatenate([np.full(len(x[2]), x[5]) for x in g]))
for n, (P, C, I, q) in props.items(): t[n] = mesh(n, P[I].reshape(-1, 3).astype(float), C[I].reshape(-1, 3).astype(float), np.zeros(I.size, 'u1'), None, q)
h = json.dumps(dict(models=M, nv=nv, ni=ni, nq=nq), separators=(',', ':')).encode(); h += b' ' * (-(4 + len(h)) % 4)
open('data/cbd.bin', 'wb').write(struct.pack('<I', len(h)) + h + np.concatenate(II).tobytes() + np.concatenate(QQ).tobytes() + np.concatenate(CC).tobytes() + np.concatenate(PP).tobytes())
js = lambda v: json.dumps(v, separators=(',', ':'), ensure_ascii=False)
open('src/cbdmap.js', 'w', newline='\n', encoding='utf8').write(f'''// Written by tools/make_cbd.py from Astra's model of the centre of Redcliffe and the OpenStreetMap lines it follows. Do not edit by hand.
export const AT = {js([round(AX, 3), round(AZ, 3), KX, KZ])}, GATE = {gate};
// the points that give each piece its height on the game's ground
export const ANCHOR = {js(anchors)};
// shops: name, x, z, direction it faces, width, depth, 1 = in an arcade, 1 = a name from the map or a local guide
export const UNITS = {js(units)};
export const GONE = {js(gone)};
export const REST = {js(rest)};
export const BLUE = {js(blue)};
export const PLOTS = {js(plots)};
export const PAVE = {js(pave)};
''')
import os; print(t, sum(t.values()), os.path.getsize('data/cbd.bin') // 1000, 'KB', len(units), 'shops', len(gone), 'gone', len(rest), 'rest', len(plots), 'civic', os.path.getsize('src/cbdmap.js'))
