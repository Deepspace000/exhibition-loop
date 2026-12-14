# Packs the models made for this game into the files the game loads:
#   road   art/fleet/*.glb   -> data/fleet.bin   (cars, utes, vans, trucks, motorbikes)
#   river  art/river/*.glb   -> data/river.bin   (ferries and boats, each in a near and a far version)
# Each model becomes one mesh: places in millimetres, a normal, and the number of its material for every corner.
# Run:  python -I tools/make_fleet.py [road|river|all]
import json, struct, sys, os
which = sys.argv[1] if len(sys.argv) > 1 else 'all'

def read(path):      # -> [(material name, linear colour, places, normals, corner numbers)]
    raw = open(path, 'rb').read(); jl = struct.unpack_from('<I', raw, 12)[0]; j = json.loads(raw[20:20 + jl]); b = raw[20 + jl + 8:]
    def acc(k):
        a = j['accessors'][k]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        n = a['count'] * {'VEC3': 3, 'SCALAR': 1}[a['type']]; return struct.unpack_from('<%d%s' % (n, {5126: 'f', 5123: 'H', 5125: 'I'}[a['componentType']]), b, o)
    out = []
    for nd in j['nodes']:
        for p in j['meshes'][nd['mesh']]['primitives']:
            m = j['materials'][p['material']]; out.append((m['name'], [round(x, 4) for x in m['pbrMetallicRoughness']['baseColorFactor'][:3]], acc(p['attributes']['POSITION']), acc(p['attributes']['NORMAL']), acc(p['indices'])))
    return out

def pieces(pos, idx, sets=False):      # the separate solid pieces of a mesh: [(xmin, xmax, ymin, ymax, zmin, zmax, corners)], with sets also the corner numbers of each
    n = len(pos) // 3; par = list(range(n))
    def find(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    key = {}
    for i in range(n):
        k = (round(pos[i * 3], 3), round(pos[i * 3 + 1], 3), round(pos[i * 3 + 2], 3))
        if k in key: par[find(i)] = find(key[k])
        else: key[k] = i
    for t in range(0, len(idx), 3): par[find(idx[t])] = find(idx[t + 1]); par[find(idx[t + 1])] = find(idx[t + 2])
    g = {}
    for i in range(n): g.setdefault(find(i), []).append(i)
    return [(min(pos[i * 3] for i in v), max(pos[i * 3] for i in v), min(pos[i * 3 + 1] for i in v), max(pos[i * 3 + 1] for i in v), min(pos[i * 3 + 2] for i in v), max(pos[i * 3 + 2] for i in v), len(v)) + ((set(v),) if sets else ()) for v in g.values()]

def figures(parts):      # where the modelled people are: [x, feet height, z, top of head, the way they face]. A head is a skin piece of 42 corners; body pieces have 30, 36 or 42.
    import math
    C = [c for m, col, pos, nor, idx in parts for c in pieces(pos, idx) if c[6] in (30, 36, 42)]
    out = []
    for m, col, pos, nor, idx in parts:
        if m != 'fixed_skin': continue
        for h in pieces(pos, idx):
            if h[6] != 42: continue
            hx, hz = (h[0] + h[1]) / 2, (h[4] + h[5]) / 2
            mine = [c for c in C if abs((c[0] + c[1]) / 2 - hx) < 0.75 and abs((c[4] + c[5]) / 2 - hz) < 0.9 and c[3] > h[3] - 1.9 and c[2] < h[3]]; feet = min(c[2] for c in mine)
            shoe = [c for c in mine if c[2] < feet + 0.03]; sx = sum((c[0] + c[1]) / 2 for c in shoe) / len(shoe) - hx; sz = sum((c[4] + c[5]) / 2 for c in shoe) / len(shoe) - hz
            out.append([round(hx, 2), round(feet, 2), round(hz, 2), round(h[3], 2), round(math.atan2(sx, sz), 2) if math.hypot(sx, sz) > 0.12 else 0])
    return out

def without_figures(parts, people):      # the same model with the modelled people taken off (the game puts its own passengers on the ferries)
    out = []
    for m, col, pos, nor, idx in parts:
        gone = set()
        for c in pieces(pos, idx, True):
            if c[6] in (30, 36, 42) and any(abs((c[0] + c[1]) / 2 - p[0]) < 0.75 and abs((c[4] + c[5]) / 2 - p[2]) < 0.9 and c[3] > p[3] - 1.9 and c[2] < p[3] + 0.12 for p in people): gone |= c[7]
        keep = [i for t in range(0, len(idx), 3) if idx[t] not in gone for i in idx[t:t + 3]]
        if keep: out.append((m, col, pos, nor, keep))
    return out

class Pack:
    def __init__(self): self.mats, self.models, self.P, self.N, self.I, self.nv, self.ni = [], [], bytearray(), bytearray(), bytearray(), 0, 0
    def add(self, name, parts, info):
        v0, i0, base = self.nv, self.ni, 0
        for m, col, pos, nor, idx in parts:
            if m == 'paint': info['paintCol'] = col; col = [1, 1, 1]      # body paint is stored white; the game tints it
            key = [m] + col
            if key not in self.mats: self.mats.append(key)
            mi = self.mats.index(key)
            for q in range(0, len(pos), 3):
                self.P += struct.pack('<3h', *(max(-32767, min(32767, round(x * info.get('unit', 1000)))) for x in pos[q:q + 3]))
                self.N += struct.pack('<3bB', *(max(-127, min(127, round(x * 127))) for x in nor[q:q + 3]), mi)
            self.I += struct.pack('<%dH' % len(idx), *(base + x for x in idx)); base += len(pos) // 3; self.nv += len(pos) // 3; self.ni += len(idx)
        assert base < 65536, name
        self.models.append({'name': name, **info, 'paint': 'paintCol' in info, 'v': [v0, self.nv - v0], 'i': [i0, self.ni - i0]})
    def save(self, out):
        head = json.dumps({'mats': self.mats, 'models': self.models, 'nv': self.nv, 'ni': self.ni}, separators=(',', ':')).encode(); head += b' ' * (-(4 + len(head)) % 4)
        open(out, 'wb').write(struct.pack('<I', len(head)) + head + bytes(self.P) + (b'\0\0' if self.nv % 2 else b'') + bytes(self.N) + bytes(self.I))
        print(len(self.models), 'models,', self.nv, 'corners,', self.ni // 3, 'triangles,', os.path.getsize(out), 'bytes ->', out)

if which in ('road', 'all'):
    src = 'art/fleet'; K = Pack(); SKIP = ('bus_', 'cityglider', 'cityloop', 'metro_', 'bicycle')      # the game keeps its own buses; bicycles are not used yet
    for e in json.load(open(src + '/all-vehicles.json', encoding='utf8')):
        name = os.path.basename(e['file'])[:-4]
        if not name.startswith(SKIP): K.add(name, read(os.path.join(src, e['file'])), {'len': e['length'], 'w': e['width'], 'h': e['height'], 'axles': [[a['z'], a['radius']] for a in e['axles']]})
    K.save('data/fleet.bin')
if which in ('river', 'all'):
    src = 'art/river'; K = Pack(); SKIP = ('container', 'bulk', 'tanker', 'cruise')      # the big ships wait until more of the river is built
    for e in json.load(open(src + '/fleet.json', encoding='utf8')):
        if e['id'] in SKIP: continue
        near = read(os.path.join(src, e['file'])); far = read(os.path.join(src, e['distantFile'])); unit = 1000 if e['length'] < 60 else 100; people = figures(near)
        if e['id'].startswith(('citycat', 'kittycat')): near = without_figures(near, people); far = without_figures(far, figures(far))      # ferries: our own passengers
        K.add(e['id'], near, {'len': e['length'], 'w': e['beam'], 'h': e['height'], 'draft': e['draft'], 'v': e['cruiseMps'], 'people': people, 'unit': unit})
        K.add(e['id'] + '~', far, {'unit': unit})
        if e['id'] in ('tinny', 'canopy', 'sport', 'rib', 'hire'):      # the same boats empty, for the moorings
            K.add(e['id'] + '-', without_figures(near, people), {'len': e['length'], 'w': e['beam'], 'h': e['height'], 'unit': unit}); K.add(e['id'] + '-~', without_figures(far, figures(far)), {'unit': unit})
    K.save('data/river.bin')
