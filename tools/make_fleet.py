# Packs the vehicle models (art/fleet/*.glb, made for this game) into data/fleet.bin, the one file the game loads.
# Each model becomes one mesh: places in millimetres, a normal, and the number of its material for every corner.
# Run:  python -I tools/make_fleet.py [source folder] [output file]
import json, struct, sys, os
src = sys.argv[1] if len(sys.argv) > 1 else 'art/fleet'
out = sys.argv[2] if len(sys.argv) > 2 else 'data/fleet.bin'
SKIP = ('bus_', 'cityglider', 'cityloop', 'metro_', 'bicycle')      # the game keeps its own buses; bicycles are not used yet
allv = json.load(open(os.path.join(src, 'all-vehicles.json'), encoding='utf8'))
mats, models, P, N, I = [], [], bytearray(), bytearray(), bytearray()
nv = ni = 0
def acc(j, b, k):
    a = j['accessors'][k]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    assert 'byteStride' not in v or v['byteStride'] in (0, {5126: 12, 5123: 2, 5125: 4}[a['componentType']])
    n = a['count'] * {'VEC3': 3, 'SCALAR': 1}[a['type']]; f = {5126: 'f', 5123: 'H', 5125: 'I'}[a['componentType']]
    return struct.unpack_from('<%d%s' % (n, f), b, o)
for e in allv:
    name = os.path.basename(e['file'])[:-4]
    if name.startswith(SKIP): continue
    raw = open(os.path.join(src, e['file']), 'rb').read(); jl = struct.unpack_from('<I', raw, 12)[0]; j = json.loads(raw[20:20 + jl]); b = raw[20 + jl + 8:]
    v0, i0, base = nv, ni, 0
    for nd in j['nodes']:
        for p in j['meshes'][nd['mesh']]['primitives']:
            m = j['materials'][p['material']]; key = [m['name']] + [round(x, 4) for x in m['pbrMetallicRoughness']['baseColorFactor'][:3]]
            if key not in mats: mats.append(key)
            mi = mats.index(key); pos = acc(j, b, p['attributes']['POSITION']); nor = acc(j, b, p['attributes']['NORMAL']); idx = acc(j, b, p['indices'])
            for q in range(0, len(pos), 3):
                P += struct.pack('<3h', *(max(-32767, min(32767, round(x * 1000))) for x in pos[q:q + 3]))
                N += struct.pack('<3bB', *(max(-127, min(127, round(x * 127))) for x in nor[q:q + 3]), mi)
            I += struct.pack('<%dH' % len(idx), *(base + x for x in idx)); base += len(pos) // 3; nv += len(pos) // 3; ni += len(idx)
    assert base < 65536
    models.append({'name': name, 'len': e['length'], 'w': e['width'], 'h': e['height'], 'axles': [[a['z'], a['radius']] for a in e['axles']], 'paint': 'paint' in e['materials'], 'v': [v0, nv - v0], 'i': [i0, ni - i0]})
head = json.dumps({'mats': mats, 'models': models, 'nv': nv, 'ni': ni}, separators=(',', ':')).encode()
head += b' ' * (-(4 + len(head)) % 4)
open(out, 'wb').write(struct.pack('<I', len(head)) + head + bytes(P) + (b'\0\0' if nv % 2 else b'') + bytes(N) + bytes(I))
print(len(models), 'models,', nv, 'corners,', ni // 3, 'triangles,', os.path.getsize(out), 'bytes ->', out)
