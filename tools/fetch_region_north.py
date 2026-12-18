# The part of the region north of Caboolture, up to Gympie: suburbs, coast, water, parks and every road. Raw answers go to data/region/north (not published).
# Run after tools/fetch_region.py:  python tools/fetch_region_north.py
import json, os, urllib.request, urllib.parse, time
EP = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']; S0, N0, W0, E0 = -26.96, -26.08, 152.45, 153.56; B = f'{S0},{W0},{N0},{E0}'
K = 'motorway|trunk|primary|secondary|tertiary|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link|unclassified|residential|living_street|road|busway'
Q = {'suburbs': f'relation["boundary"="administrative"]["admin_level"~"^(9|10)$"]({B});out geom;',
     'places': f'node["place"~"^(suburb|town|village|locality|island|city|hamlet|neighbourhood)$"]["name"]({B});out;',
     'rail': f'way["railway"="rail"]["service"!~"."]({B});out geom;',      # only so that road bridges stand clear of it: no railway is drawn here
     'coast': f'way["natural"="coastline"]({B});out geom;',
     'water': f'(relation["natural"="water"]["water"~"river|lake|reservoir|lagoon|harbour|bay"]({B});way["natural"="water"]["water"~"river|lake|reservoir|harbour"]({B});relation["waterway"="riverbank"]({B});way["waterway"="riverbank"]({B}););out geom;',
     'green': f'(relation["boundary"~"national_park|protected_area"]["name"]({B});relation["landuse"="forest"]["name"]({B}););out geom;'}
for j in range(4):
    for i in range(4):
        b = f'{S0 + (N0 - S0) * j / 4:.5f},{W0 + (E0 - W0) * i / 4:.5f},{S0 + (N0 - S0) * (j + 1) / 4:.5f},{W0 + (E0 - W0) * (i + 1) / 4:.5f}'
        Q[f'roads/{i}_{j}'] = f'(way["highway"~"^({K})$"]({b});way["highway"="service"]["name"]({b}););out tags geom;'
os.makedirs('data/region/north/roads', exist_ok=True)
for k, q in Q.items():
    f = f'data/region/north/{k}.json'
    if os.path.exists(f): continue
    for i in range(12):
        try:
            r = urllib.request.urlopen(urllib.request.Request(EP[i % 3], urllib.parse.urlencode({'data': '[out:json][timeout:170];' + q}).encode(), {'User-Agent': 'osm-region-fetch/1.0'}), timeout=190).read(); d = json.loads(r)
            if d.get('remark') and 'error' in d['remark'] or not d['elements'] and not k.startswith('roads'): raise ValueError(d.get('remark') or 'empty')
            open(f, 'wb').write(r); print(k, len(d['elements']), len(r) // 1000, 'KB', flush=True); break
        except Exception as e: print(k, i, str(e)[:120], flush=True); time.sleep(10)
    time.sleep(2)
