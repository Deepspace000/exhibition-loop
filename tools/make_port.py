# Copies Astra's model of Fisherman Islands (the Port of Brisbane) from art/ into port/ for the game.  python tools/make_port.py
import json, os, shutil
S, D = 'art/astra-Fisherman-Islands/Fisherman-Islands/', 'port/'
for d in ('models', 'ships'): os.makedirs(D + d, exist_ok=True)
s = open(S + 'Port.mjs', encoding='utf8').read(); open(D + 'Port.js', 'w', encoding='utf8', newline='\n').write(s)
for f in ['models/island-city.glb', 'models/equipment.glb', 'operations.json'] + ['ships/' + f for f in sorted(os.listdir(S + 'ships')) if f.endswith('.glb')]: shutil.copyfile(S + f, D + f)
g = json.load(open(S + 'island-mask.geojson', encoding='utf8')); X = lambda p: [round((p[0] - 153.027) * 98782.386, 1), round(-(p[1] + 27.455) * 110750, 1)]; P = []
for f in g['features']:
    q = f['geometry']; P += [[[X(p) for p in r] for r in poly] for poly in ([q['coordinates']] if q['type'] == 'Polygon' else q['coordinates'])]
x = [p[0] for a in P for r in a for p in r]; z = [p[1] for a in P for r in a for p in r]; kx, kz = 98782.386 / 98945, 110750 / 110805
o = {'at': X([153.18, -27.37]), 'scale': [kx, kz], 'box': [min(x), min(z), max(x), max(z)], 'mask': P, 'places': [[l['name'].replace(' · ', ', '), l['x'], l['z'], l['y']] for l in json.load(open(S + 'locations.json', encoding='utf8'))]}
json.dump(o, open(D + 'place.json', 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False); print(o['at'], o['box'], len(P), [l[0] for l in o['places']])
