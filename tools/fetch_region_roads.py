# Every street, road and highway of the region from OpenStreetMap, square by square. Raw answers go to data/region/roads (not published).
# Run:  python tools/fetch_region_roads.py
import json, os, urllib.request, urllib.parse, time
EP = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']
K = 'motorway|trunk|primary|secondary|tertiary|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link|unclassified|residential|living_street|road|busway'
os.makedirs('data/region/roads', exist_ok=True); NI, NJ = 8, 7
todo = [(i, j, '', -27.80, -26.96, 152.45, 153.56, NJ) for j in range(NJ) for i in range(NI)] + [(i, j, 's', -28.20, -27.80, 152.45, 153.62, 4) for j in range(4) for i in range(NI)]      # s: Beenleigh to Coolangatta
for i, j, part, S0, N0, W0, E0, NJ in todo:
    f = f'data/region/roads/{part}{i}_{j}.json'
    if os.path.exists(f): continue
    b = f'{S0 + (N0 - S0) * j / NJ:.5f},{W0 + (E0 - W0) * i / NI:.5f},{S0 + (N0 - S0) * (j + 1) / NJ:.5f},{W0 + (E0 - W0) * (i + 1) / NI:.5f}'
    q = f'[out:json][timeout:170];(way["highway"~"^({K})$"]({b});way["highway"="service"]["name"]({b}););out tags geom;'
    for n in range(9):
        try:
            r = urllib.request.urlopen(urllib.request.Request(EP[n % 3], urllib.parse.urlencode({'data': q}).encode(), {'User-Agent': 'osm-region-fetch/1.0'}), timeout=190).read(); d = json.loads(r)
            if d.get('remark') and 'error' in d['remark']: raise ValueError(d['remark'])
            open(f, 'wb').write(r); print(i, j, len(d['elements']), len(r) // 1000, 'KB', flush=True); break
        except Exception as e: print(i, j, n, str(e)[:100], flush=True); time.sleep(10)
    time.sleep(2)
