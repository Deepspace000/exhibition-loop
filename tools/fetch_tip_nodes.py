"""Street furniture nodes (traffic lights, crossings, stops) and tourism shapes for the CBD tip. Writes data/tip/nodes.json."""
import urllib.request, urllib.parse, json, os
B = '-27.4850,153.0150,-27.4715,153.0400'
q = f'[out:json][timeout:60];(node["highway"~"^(traffic_signals|crossing|stop|give_way|bus_stop)$"]({B});way["tourism"]({B});node["tourism"="attraction"]({B});way["man_made"]({B});way["waterway"~"dock|boatyard"]({B});way["leisure"="marina"]({B});way["amenity"="ferry_terminal"]({B});node["amenity"="ferry_terminal"]({B});way["barrier"="hedge"]({B}););out body geom;'
for u in ('https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'):
    try:
        d = json.load(urllib.request.urlopen(urllib.request.Request(u, data=urllib.parse.urlencode({'data': q}).encode(), headers={'User-Agent': 'map-fetch/1.0'}), timeout=90)); break
    except Exception as e: print(u, e)
json.dump(d, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'tip', 'nodes.json'), 'w', encoding='utf8'), ensure_ascii=False)
for e in d['elements']:
    if e['type'] == 'way': print(e['tags'].get('name'), e['tags'].get('man_made') or e['tags'].get('tourism') or e['tags'].get('leisure') or e['tags'].get('amenity'), len(e['geometry']), round((e['geometry'][0]['lon'] - 153.027) * 98780), round(-(e['geometry'][0]['lat'] + 27.455) * 110750))
print(len(d['elements']))
