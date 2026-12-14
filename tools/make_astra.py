# Packs the ferry terminals and the flower beds Astra modelled for this game:
#   data/terminals.bin   the CityCat terminals (near and far) and the simple far versions of the flower beds; loaded with the game
#   data/gardens.bin     the detailed flower beds; loaded only when the view comes near Roma Street Parkland
# The faces are flat, so no normals are kept (the shader works them out) and corners that share a place and a colour become one.
# Run:  python -I tools/make_astra.py
import json, struct, os, numpy as np
T, G = 'art/astra-Brisbane-Terminals/', 'art/astra-Roma-Street-Gardens/'
USE = ('south_bank', 'qut_gardens_point', 'north_quay', 'riverside', 'howard_smith_wharves')      # sydney_street and new_farm_park lie on the part of the river that is not built yet

def read(f):      # -> {material: (places, colours 0..255, corner numbers)}
    r = open(f, 'rb').read(); l = struct.unpack_from('<I', r, 12)[0]; j = json.loads(r[20:20 + l]); b = r[28 + l:]; o = {}
    def acc(k):
        a = j['accessors'][k]; v = j['bufferViews'][a['bufferView']]; n = {'VEC3': 3, 'VEC4': 4, 'SCALAR': 1}[a['type']]
        return np.frombuffer(b, {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']], a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
    for nd in j['nodes']:
        assert not set(nd) & {'translation', 'rotation', 'scale', 'matrix'}, f
        for p in j['meshes'][nd['mesh']]['primitives']:
            c = acc(p['attributes']['COLOR_0'])[:, :3]; c = c if c.dtype == np.uint8 else np.round(np.clip(c, 0, 1) * 255).astype('u1')
            o[j['materials'][p['material']]['name']] = (acc(p['attributes']['POSITION']), c, acc(p['indices']).ravel())
    return o

class Pack:
    def __init__(s): s.m, s.P, s.C, s.I, s.nv, s.ni = [], [], [], [], 0, 0
    def add(s, name, parts, **info):      # parts: [(places, colours, corner numbers, kind)]; kind 0 plain, 1 lamp, 2 glass
        P, C, I, n = [], [], [], 0
        for p, c, i, k in parts: P.append(p); C.append(np.c_[c, np.full(len(c), k, 'u1')]); I.append(i.astype('u4') + n); n += len(p)
        P, C, I = np.concatenate(P), np.concatenate(C), np.concatenate(I); u = float(np.abs(P).max()) / 32000
        v = np.zeros(len(P), [('p', '<i2', 3), ('c', 'u1', 4)]); v['p'] = np.round(P / u); v['c'] = C; w, inv = np.unique(v, return_inverse=True); I = inv.ravel()[I].reshape(-1, 3)
        I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
        s.m.append(dict(name=name, u=u, v=[s.nv, len(w)], i=[s.ni, I.size], **info)); s.P.append(w['p']); s.C.append(w['c']); s.I.append(I.ravel().astype('<u4')); s.nv += len(w); s.ni += I.size
    def save(s, out):
        h = json.dumps(dict(models=s.m, nv=s.nv, ni=s.ni), separators=(',', ':')).encode(); h += b' ' * (-(4 + len(h)) % 4)
        open(out, 'wb').write(struct.pack('<I', len(h)) + h + np.concatenate(s.I).tobytes() + np.concatenate(s.C).tobytes() + np.concatenate(s.P).astype('<i2').tobytes())
        print(out, len(s.m), 'models', s.nv, 'corners', s.ni // 3, 'triangles', os.path.getsize(out) // 1000, 'KB')

K = Pack(); kind = {'structure': 0, 'lighting': 1, 'glass': 2}
for t in json.load(open(T + 'terminals.json')):
    if t['id'] not in USE: continue
    for f, e in ((t['file'], ''), (t['distantFile'], '~')):      # the modelled passengers are left out: the game has its own
        K.add(t['id'] + e, [(*q, kind[n]) for n, q in read(T + f).items() if n in kind], **({} if e else dict(title=t['name'], lon=t['location']['lon'], lat=t['location']['lat'], bearing=t['riverBearingDeg'], berth=[t['berths'][0]['x'], t['berths'][0]['z']], gates=t['gateX'], shore=t['shoreXYZ'])))
N = Pack()
for g in json.load(open(G + 'garden.json')):
    K.add(g['id'] + '~', [(*read(G + g['distantFile'])['garden'], 0)], min=g['min'], max=g['max'], bed=1); N.add(g['id'], [(*read(G + g['file'])['garden'], 0)])
K.save('data/terminals.bin'); N.save('data/gardens.bin')
