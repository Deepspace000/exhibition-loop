# Packs Scarborough Boat Harbour, modelled for this game by Astra:
#   data/harbour.bin     every shape (near and far) with the places it stands; loaded only when the view comes near
#   src/harbourmap.js    what the game has to know before that: paved yards, outlines of the buildings, people, lamps
# Left out, because the game has its own: ground, roads, parking bays, cars, most trees, the houses along the east side.
# Run:  python -I tools/make_harbour.py
import json, struct, os, re, numpy as np
D = 'art/astra-Scarborough-Harbour/Scarborough-Harbour/'; AX, AZ, KX, KZ = (153.10711939244084 - 153.027) * 98782.386, -(-27.19351969676459 + 27.455) * 110750, 98782.386 / 99085, 110750 / 110805
SKIP = re.compile(r'fig|foreshore|ute_|suv|van_|sedan|hatch|wagon|guest|bays|lamp$'); SHIP = re.compile(r'tinny|canopy|fish|sport|cruiser|yacht|houseboat|catam'); ROWS = re.compile(r'granite|buoy|power|pile')
class Glb:
    def __init__(s, f): r = open(D + 'models/' + f, 'rb').read(); l = struct.unpack_from('<I', r, 12)[0]; s.j = json.loads(r[20:20 + l]); s.b = r[28 + l:]
    def acc(s, k):
        a = s.j['accessors'][k]; v = s.j['bufferViews'][a['bufferView']]; n = {'VEC3': 3, 'VEC4': 4, 'SCALAR': 1}[a['type']]; return np.frombuffer(s.b, {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']], a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
    def node(s, name):
        n = next((x for x in s.j['nodes'] if x['name'] == name), None)
        if not n: return None
        p = s.j['meshes'][n['mesh']]['primitives'][0]; a = p['attributes']; e = n.get('extensions', {}).get('EXT_mesh_gpu_instancing'); q = None
        if e: e = e['attributes']; q = np.c_[s.acc(e['TRANSLATION']), s.acc(e['ROTATION']), s.acc(e['SCALE'])].astype('<f4').copy()
        elif any(n.get('translation', [0])): q = np.array([[*n['translation'], *n.get('rotation', [0, 0, 0, 1]), 1, 1, 1]], '<f4')
        return s.acc(a['POSITION']), s.acc(a['COLOR_0'])[:, :3], s.acc(p['indices']).reshape(-1, 3), q
hexes = lambda C: (C[:, 0].astype(int) << 16) | (C[:, 1].astype(int) << 8) | C[:, 2]
def clusters(T):      # pieces that do not touch each other on the plan -> a number for every triangle
    lo, hi = T[:, :, [0, 2]].min(1), T[:, :, [0, 2]].max(1); G = np.zeros((780, 660), bool)
    for a, c in zip(lo, hi): G[int(a[0] + 370):int(c[0] + 371), int(a[1] + 295):int(c[1] + 296)] = 1
    L = np.zeros(G.shape, int); k = 0
    for i, q in zip(*np.nonzero(G)):
        if L[i, q]: continue
        k += 1; st = [(i, q)]; L[i, q] = k
        while st:
            x, z = st.pop()
            for u, v in ((x + 1, z), (x - 1, z), (x, z + 1), (x, z - 1)):
                if G[u, v] and not L[u, v]: L[u, v] = k; st.append((u, v))
    return L[(lo[:, 0] + 370).astype(int), (lo[:, 1] + 295).astype(int)]
def hull(P):
    P = sorted(set(map(tuple, np.round(P, 1).tolist()))); o = []
    for W in (P, P[::-1]):
        h = []
        for p in W:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (p[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0]) <= 0: h.pop()
            h.append(p)
        o += h[:-1]
    return o
W = lambda p: [round(float(AX + p[0] * KX), 1), round(float(AZ + p[1] * KZ), 1)]
near, far = Glb('harbour.glb'), Glb('harbour-city.glb'); feet = []
def houses(P, C, I, first):      # the houses behind the harbour are the game's own; a third of the windows have light at night
    t = clusters(P[I]); keep = np.ones(len(I), bool)
    for c in range(1, t.max() + 1):
        m = t == c; q = P[I[m]].reshape(-1, 3); x = (q[:, 0].min() + q[:, 0].max()) / 2; z = (q[:, 2].min() + q[:, 2].max()) / 2
        if x > 300 and not (z < -100 and x < 355): keep[m] = 0
        elif first: feet.append([W(p) for p in hull(q[:, [0, 2]])])
    I = I[keep]; h = hexes(C)[I[:, 0]]; k = np.zeros(len(I), 'u1'); k[h == 0x051118] = 3; g = h == 0x0a1b24; n = np.cumsum(g) // 2; k[g] = np.where((n[g] * 2654435761 >> 7) % 10 < 5, 1, 2); return P, C, I, k
M, PP, CC, II, QQ, nv, ni, nq = [], [], [], [], [], 0, 0, 0
def add(name, P, C, I, k=None, q=None, **info):
    global nv, ni, nq
    k = np.zeros(len(I), 'u1') if k is None else k; u = float(np.abs(P).max()) / 32000; v = np.zeros(I.size, [('p', '<i2', 3), ('c', 'u1', 4)]); i = I.ravel(); v['p'] = np.round(P[i] / u); v['c'][:, :3] = np.round(C[i] * 0.8); v['c'][:, 3] = np.repeat(k, 3)
    w, inv = np.unique(v, return_inverse=True); I = inv.reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    M.append(dict(name=name, u=u, v=[nv, len(w)], i=[ni, I.size], **info)); PP.append(w['p']); CC.append(w['c']); II.append(I.ravel().astype('<u4')); nv += len(w); ni += I.size
    if q is not None: M[-1]['q'] = [nq, len(q)]; QQ.append(q.astype('<f4')); nq += len(q)
    return len(I) * (1 if q is None else len(q))
# ---- paved yards
P, C, I, _ = near.node('foreshore'); yard = I[hexes(C)[I[:, 0]] == 0x77766c]; T = P[yard][:, :, [0, 2]]; QP, QC, QI, _ = near.node('quay'); top = QI[np.isin(hexes(QC)[QI[:, 0]], [0x4e4d49, 0x55554f])]
tri = [[W(p) for p in t] for t in np.concatenate([T, QP[top][:, :, [0, 2]]]) if abs((t[1] - t[0])[0] * (t[2] - t[0])[1] - (t[1] - t[0])[1] * (t[2] - t[0])[0]) > 1]
pave = [[W(p) for p in t] for t in P[I[np.isin(hexes(C)[I[:, 0]], [0x9d8d6d])]][:, :, [0, 2]]]
# ---- points of the game's 5 m ground grid that lie in the water beside a quay wall: the ground must stay low there
U = P[I]; U = U[U[:, :, 1].min(1) > 1.8][:, :, [0, 2]]; wet = []
def land(q):
    s = [(U[:, (i + 1) % 3, 0] - U[:, i, 0]) * (q[1] - U[:, i, 1]) - (U[:, (i + 1) % 3, 1] - U[:, i, 1]) * (q[0] - U[:, i, 0]) for i in range(3)]; return (((s[0] >= 0) & (s[1] >= 0) & (s[2] >= 0)) | ((s[0] <= 0) & (s[1] <= 0) & (s[2] <= 0))).any()
seg2 = [(a, b) for t in QP[QI] for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])) if min(a[1], b[1]) > 2]; seg2 = list({tuple(sorted((tuple(np.round(a, 2).tolist()), tuple(np.round(b, 2).tolist())))): (a, b) for a, b in seg2}.values()); seg2 = [(a[[0, 2]].astype(float), b[[0, 2]].astype(float)) for a, b in seg2]; SA, SB = np.array([s[0] for s in seg2]), np.array([s[1] for s in seg2])
for gx in np.arange(4373.134658, 9624, 5):
    if abs(gx - AX) > 290: continue
    for gz in np.arange(-29774.25, -24874, 5):
        if abs(gz - AZ) > 250: continue
        q = np.array([(gx - AX) / KX, (gz - AZ) / KZ]); d = SB - SA; t = np.clip(((q - SA) * d).sum(1) / np.maximum((d * d).sum(1), 1e-9), 0, 1)
        e = np.hypot(*(SA + d * t[:, None] - q).T).min()
        if e > 9: continue
        if e < 3.8 or not land(q): wet.append([round((gx - 4373.134658) / 5), round((gz + 29774.25) / 5)])
# a paved strip behind every quay wall, over the gap where the ground drops
P = P.copy(); SP, SI = [], []
for a, b in seg2:
    l = np.hypot(*(b - a)); m = max(1, round(l / 5))
    if l < 1.5: continue
    for i in range(m):
        p, q = a + (b - a) * i / m, a + (b - a) * (i + 1) / m; o = np.array([-(b - a)[1], (b - a)[0]]) / l; c = (p + q) / 2
        for s in (o, -o):
            if land(c - s * 1.2) or not land(c + s * 1.2): continue
            w = 1.0
            while w < 11 and land(c + s * (w + 1)): w += 1
            k = len(SP); SP += [p, q, q + s * w, p + s * w]; SI += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
SP = np.array([[p[0], 2.03, p[1]] for p in SP], 'f4'); SI = np.array(SI); tri += [[W(p) for p in SP[i:i + 4, [0, 2]]] for i in range(0, len(SP), 4)]
F = np.cross(SP[SI][:, 1] - SP[SI][:, 0], SP[SI][:, 2] - SP[SI][:, 0])[:, 1] < 0; SI[F] = SI[F][:, ::-1]; yard = np.concatenate([yard, SI + len(P)]); P = np.concatenate([P, SP]); C = np.concatenate([C, np.full((len(SP), 3), 120, 'u1')]); YP, YC = P, C
# ---- palms only where the map has no road or building
L = json.load(open('data/lines/redcliffe.json')); seg = [(np.array(a[:2], float), np.array(b[:2], float), r['w'] / 2) for r in L['roads'] for a, b in zip(r['p'], r['p'][1:]) if abs(a[0] - AX) < 600 and abs(a[1] - AZ) < 500]
def clear(x, z, pad=1.6):
    c = np.array([x, z])
    for a, b, w in seg:
        d = b - a; t = np.clip(((c - a) @ d) / max(d @ d, 1e-6), 0, 1)
        if np.hypot(*(a + d * t - c)) < w + pad: return False
    return not any(inside(p, x, z) for p in feet) and not any(abs(b['p'][0][0] - x) < 150 and abs(b['p'][0][1] - z) < 150 and inside(b['p'], x, z) for b in L['buildings'])
def inside(p, x, z):
    c = False
    for i in range(len(p)): a, b = p[i], p[i - 1]; c ^= (a[1] > z) != (b[1] > z) and x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]
    return c
tris = [0, 0]; add('yard', YP, YC, yard); done = set()
for G, e in ((near, ''), (far, '~')):
    for nd in G.j['nodes']:
        n = nd['name']
        if SKIP.search(n): continue
        P, C, I, q = G.node(n); k = None
        if n == 'waterfront': P, C, I, k = houses(P, C, I, not e)
        if n.startswith('palm'): q = q[[p[0] < 250 and p[2] < 262 and p[2] > 20 and clear(*W([p[0], p[2]])) for p in q]]
        if q is not None and not n.startswith('palm') and not ROWS.search(n): q = q[[p[1] < 1.5 or p[1] > 3 or not SHIP.search(n) or clear(*W([p[0], p[2]]), 0.6) for p in q]]      # boats on land stay off the road
        tris[bool(e)] += add(n + e, P, C, I, k, q, **({'s': 1} if ROWS.search(n) or n in ('warps', 'fingers') else {}))
h = json.dumps(dict(models=M, nv=nv, ni=ni, nq=nq), separators=(',', ':')).encode(); h += b' ' * (-(4 + len(h)) % 4)
open('data/harbour.bin', 'wb').write(struct.pack('<I', len(h)) + h + np.concatenate(II).tobytes() + np.concatenate(QQ).tobytes() + np.concatenate(CC).tobytes() + np.concatenate(PP).tobytes())
yaw = lambda r: round(float(2 * np.arctan2(r[4], r[6])), 2)
folk = [[*W([r[0], r[2]]), round(float(r[1]), 2), yaw(r)] for i in range(5) for r in near.node(f'guest{i}')[3]]; _, _, _, lq = near.node('lamp'); lamps = [[*W([r[0], r[2]]), yaw(r)] for r in lq]
js = lambda v: json.dumps(v, separators=(',', ':'))
open('src/harbourmap.js', 'w', newline='\n').write(f'// Written by tools/make_harbour.py from Astra\'s model of Scarborough Boat Harbour and the OpenStreetMap lines it follows. Do not edit by hand.\nexport const AT = {js([round(AX, 3), round(AZ, 3), KX, KZ])};\nexport const YARD = {js(tri)};\nexport const PAVE = {js(pave)};\nexport const WET = {js(wet)};\nexport const FEET = {js(feet)};\nexport const FOLK = {js(folk)};\nexport const LAMPS = {js(lamps)};\n')
print(len(M), 'shapes', nq, 'places', nv, 'corners; triangles near/far', tris, os.path.getsize('data/harbour.bin') // 1000, 'KB', len(tri), 'yard pieces', len(feet), 'buildings', len(wet), 'wet', [m['q'][1] for m in M if m['name'].startswith('palm')], os.path.getsize('src/harbourmap.js'))
