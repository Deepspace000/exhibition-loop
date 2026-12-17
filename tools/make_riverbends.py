"""Hamilton, Bulimba, Balmoral and Teneriffe: copies Astra's model into the game.   python tools/make_riverbends.py <folder with riverbends.js, tiles.js, data, land.geojson, places.csv>
Writes riverbends/ (the model itself, unchanged) and riverbends/place.json: the outline of its dry land (the plain map is cut out there) and the places for GO TO."""
import csv, json, math, os, shutil, sys
S = sys.argv[1]; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'riverbends'); os.makedirs(D, exist_ok=True)
for f in ('riverbends.js', 'tiles.js', 'README.md'): shutil.copyfile(f'{S}/{f}', f'{D}/{f}')
shutil.copytree(f'{S}/data', f'{D}/data', dirs_exist_ok=True); mask, hole = [], []
for f in json.load(open(f'{S}/land.geojson', encoding='utf8'))['features']:
    k = f['geometry']['coordinates']
    for p in (k if f['geometry']['type'] == 'MultiPolygon' else [k]):
        for i, r in enumerate(p): (hole if i else mask).append([[round((a - 153.027) * 98782.386, 1), round(-(b + 27.455) * 110750, 1)] for a, b, *_ in r])
pl = []
for r in csv.DictReader(open(f'{S}/places.csv', encoding='utf8')):
    if r['suburb'] == 'Brisbane River': continue
    a, b, n = float(r['view_x_offset']), float(r['view_z_offset']), r['label']; pl.append([n + ('' if r['suburb'] in n else ', ' + r['suburb']), float(r['x']), float(r['z']), round(max(90, math.hypot(a, b) * 1.1)), round(math.degrees(math.atan2(-a, b))) % 360])
json.dump({'mask': mask, 'holes': hole, 'places': pl}, open(f'{D}/place.json', 'w', encoding='utf8'), separators=(',', ':')); print(len(mask), 'outlines', len(hole), 'holes', pl, os.path.getsize(f'{D}/place.json') // 1024, 'KB')
