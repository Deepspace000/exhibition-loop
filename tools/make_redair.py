# Redcliffe airfield: the runway, taxiways and parking spots (from the map data kept in data/redcliffe, which is not published), written to data/redair.json,
# and Astra's small planes (tools/dev/redair_src/Redcliffe-Aircraft, from the zip; not published) copied into redair/ for the game.
#   python -I tools/make_redair.py
import json, os, shutil, numpy as np, shapely
S = 'tools/dev/redair_src/Redcliffe-Aircraft/'; os.makedirs('redair', exist_ok=True)
for f in ('fleet.js', 'aerotow.js'): shutil.copyfile(S + f, 'redair/' + f)
E = json.load(open('data/redcliffe/extra.json', encoding='utf8')); E = E.get('elements', E); L = json.load(open('data/lines/deception.json', encoding='utf8'))
g = lambda e: [[round((q['lon'] - 153.027) * 98782.386, 1), round(-(q['lat'] + 27.455) * 110750, 1)] for q in e['geometry']]
A = [e for e in E if 'aeroway' in e.get('tags', {}) and len(e.get('geometry', [])) > 1]; rw = [e for e in A if e['tags']['aeroway'] == 'runway'][0]; R = g(rw); R = [R[0], R[-1]]
taxi = [{'p': g(e), 's': {'grass': 'g', 'concrete': 'c'}.get(e['tags'].get('surface'), 'a'), 'w': 5 if e['tags'].get('ref', '').startswith('LANE') else 7.5} for e in A if e['tags']['aeroway'] == 'taxiway']
pads = [g(e) for e in A if e['tags']['aeroway'] == 'helipad']; field = shapely.Polygon(g([e for e in A if e['tags']['aeroway'] == 'aerodrome'][0]))
# parking: on the grass inside the airfield, clear of buildings, taxiways and the runway, near the aero club and along the visitors' strip
B = shapely.unary_union([shapely.Polygon(b['p']).buffer(0) for b in L['buildings'] if len(b['p']) > 2]); T = shapely.unary_union([shapely.LineString(t['p']) for t in taxi]); RW = shapely.LineString(R)
road = shapely.unary_union([shapely.LineString(r['p']).buffer(r.get('w', 5) / 2 + 2) for r in L['roads']]); club = shapely.Polygon([b for b in L['buildings'] if b.get('n') == 'Redcliffe Aero Club'][0]['p']).centroid
d = np.array(R[1]) - np.array(R[0]); d /= np.hypot(*d); yaw0 = float(np.arctan2(d[0], d[1])); spots = []
ok = field.buffer(-12).difference(B.buffer(13)).difference(T.buffer(13)).difference(RW.buffer(48)).difference(road).difference(shapely.unary_union([shapely.Polygon(p).buffer(10) for p in pads]))
cand = [(x, z) for x in np.arange(3600, 4760, 4.) for z in np.arange(-27830, -27290, 4.)]; cand = [c for c in cand if ok.contains(shapely.Point(c)) and T.distance(shapely.Point(c)) < 30]
cand.sort(key=lambda c: min(club.distance(shapely.Point(c)), 1.4 * abs(shapely.LineString([(4653, -27609), (4636, -27679)]).distance(shapely.Point(c)))))
for c in cand:
    if len(spots) >= 14: break
    if all(np.hypot(c[0] - s[0], c[1] - s[1]) >= 21 for s in spots): spots.append([round(c[0], 1), round(c[1], 1)])
o = {'runway': R, 'w': 18, 'taxi': taxi, 'pads': pads, 'spots': spots, 'yaw': round(yaw0, 4)}
json.dump(o, open('data/redair.json', 'w', encoding='utf8'), separators=(',', ':')); print('runway', R, round(float(np.hypot(*(np.array(R[1]) - np.array(R[0])))), 1), 'm; taxiways', len(taxi), 'spots', spots)
