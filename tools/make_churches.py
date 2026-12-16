# Astra's 28 churches of Brisbane (tools/dev/churches/Brisbane-Churches, from the zip; that folder is not published) for the game:
#   churches/*.glb         the detailed models and the light ones for far off
#   src/churchlist.js      where they stand: number, name, place, turn, outline on the ground, colour of the walls
#   data/west/churches.json  their outlines, for tools/make_west.py (the church in Astra's older model of the suburb makes way)
#   python -I tools/make_churches.py
import json, os, shutil, shapely
S = 'tools/dev/churches/Brisbane-Churches/'; os.makedirs('churches', exist_ok=True); g = lambda p: (round((p[0] - 153.027) * 98782.386, 2), round(-(p[1] + 27.455) * 110750, 2))
F = {}
for f in json.load(open(S + 'footprints.geojson', encoding='utf8'))['features']: q = f['geometry']; F.setdefault(f['properties']['id'], []).extend(shapely.Polygon([g(p) for p in r[0]]) for r in ([q['coordinates']] if q['type'] == 'Polygon' else q['coordinates']))
TURN = {}      # models whose front faces the wrong way in the data: id -> degrees to turn
out = []
for c in json.load(open(S + 'churches.json', encoding='utf8')):
    i = c['id']; [shutil.copyfile(S + c[k]['file'], 'churches/' + os.path.basename(c[k]['file'])) for k in ('detail', 'city')]; x, z = g((c['longitude'], c['latitude'])); P = shapely.union_all(F.get(i, [])); P = max(P.geoms, key=lambda q: q.area) if hasattr(P, 'geoms') else P
    out.append([i, c['name'].replace('’', "'"), x, z, round(c['yawRadians'] + TURN.get(i, 0) * 3.141592653589793 / 180, 4), [list(map(lambda v: round(v, 1), p)) for p in P.simplify(0.3).exterior.coords[:-1]], int(c['masonry'], 16), round(c['detail']['xyz'][2] / 2, 1), c['address'].split(',')[1].strip()])
open('src/churchlist.js', 'w', encoding='utf8', newline='\n').write('// Made by tools/make_churches.py: [id, name, x, z, turn, outline, colour of the walls, half the length, suburb]\nexport const CHURCHES = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')).replace('],["', '],\n["') + ';\n')
json.dump([o[5] for o in out], open('data/west/churches.json', 'w')); print(len(out), 'churches', round(sum(os.path.getsize('churches/' + f) for f in os.listdir('churches')) / 1e6, 1), 'MB', round(os.path.getsize('src/churchlist.js') / 1e3), 'kB list')
# Astra's older models of Toowong, Milton and West End (data/west.bin) have churches of their own in three of these places: their faces are taken out of the file
import gzip, struct, numpy as np
raw = bytearray(gzip.open('data/west.bin').read()); n = struct.unpack_from('<I', raw)[0]; H = json.loads(raw[4:4 + n]); oi = 4 + n + H['nv'] * 4; op = oi + H['ni'] * 2 + H['ni'] % 2 * 2; I = np.frombuffer(raw, '<u2', H['ni'], oi); P = np.frombuffer(raw, '<i2', H['nv'] * 3, op).reshape(-1, 3); cut = 0; R = [shapely.Polygon(o[5]).buffer(4.5 if o[0] == 'ignatius' else 1.3) for o in out]
for m in H['models']:
    if m.get('q') or m['name'].endswith('~'): continue
    (v0, nv), (i0, ni) = m['v'], m['i']; t = I[i0:i0 + ni].reshape(-1, 3); W = P[v0:v0 + nv] * m['u'] + np.array(m['o']); c = W[t].mean(1)
    for r, o in zip(R, out):
        if abs(m['o'][0] - o[2]) > 700 or abs(m['o'][2] - o[3]) > 700: continue
        k = shapely.contains_xy(r, c[:, 0], c[:, 2]) & (t[:, 0] != t[:, 1])
        if k.any(): t[k] = 0; cut += int(k.sum()); print(o[1], int(k.sum()), 'faces of the older model taken out, heights', W[:, 1].min().round(), c[k, 1].min().round(1), c[k, 1].max().round(1))
if cut: open('data/west.bin', 'wb').write(gzip.compress(bytes(raw), 9, mtime=0)); print('data/west.bin', os.path.getsize('data/west.bin'))
