# The whole region (Rosewood to past Moreton Island, Caboolture to Coolangatta) from OpenStreetMap: suburbs, railways, stations, coast, water, main roads. Raw answers go to data/region (not published).
# Run:  python tools/fetch_region.py
import json, os, urllib.request, urllib.parse, time
EP = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']; B = '-27.80,152.45,-26.96,153.56'; SOUTH = '-28.20,152.45,-27.80,153.62'      # the second part: Beenleigh to Coolangatta
Q = {'suburbs': f'relation["boundary"="administrative"]["admin_level"~"^(9|10)$"]({B});out geom;',
     'places': f'node["place"~"^(suburb|town|village|locality|island|city|hamlet|neighbourhood)$"]["name"]({B});out;',
     'rail': f'way["railway"~"^(rail|construction|proposed)$"]["service"!~"."]({B});out geom;',
     'stations': f'(node["railway"~"^(station|halt)$"]({B});relation["route"="train"]({B}););out body;',
     'coast': f'way["natural"="coastline"]({B});out geom;',
     'water': f'(relation["natural"="water"]["water"~"river|lake|reservoir|lagoon|harbour|bay"]({B});way["natural"="water"]["water"~"river|lake|reservoir|harbour"]({B});relation["waterway"="riverbank"]({B});way["waterway"="riverbank"]({B}););out geom;',
     'roads': f'way["highway"~"^(motorway|trunk|primary)$"]({B});out geom;',
     'green': f'(relation["boundary"~"national_park|protected_area"]["name"]({B});relation["landuse"="forest"]["name"]({B}););out geom;'}
for k, q in [*Q.items(), *[(k + '_s', q.replace(B, SOUTH)) for k, q in Q.items()]]:
    f = f'data/region/{k}.json'
    if os.path.exists(f): continue
    for i in range(6):
        try:
            r = urllib.request.urlopen(urllib.request.Request(EP[i % 3], urllib.parse.urlencode({'data': '[out:json][timeout:170];' + q}).encode(), {'User-Agent': 'osm-region-fetch/1.0'}), timeout=190).read(); d = json.loads(r)
            if not d['elements']: raise ValueError('empty')
            open(f, 'wb').write(r); print(k, len(d['elements']), len(r) // 1000, 'KB', flush=True); break
        except Exception as e: print(k, i, str(e)[:120], flush=True); time.sleep(8)
