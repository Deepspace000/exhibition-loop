# Fetch road furniture nodes (signals, stop, give way, crossings, bus stops) from OpenStreetMap via Overpass.
import json, os, time, urllib.request, urllib.parse
S, W, N, E = -27.474, 153.008, -27.436, 153.046
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'osm_road_nodes.json')
EPS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]
q = f'[out:json][timeout:180];node["highway"~"^(traffic_signals|stop|give_way|crossing|bus_stop|mini_roundabout)$"]({S},{W},{N},{E});out body;'
data = urllib.parse.urlencode({'data': q}).encode()
d = None
for attempt in range(4):
    for ep in EPS:
        try:
            req = urllib.request.Request(ep, data=data, headers={'User-Agent': 'exhibition-loop-diorama/1.0'})
            d = json.loads(urllib.request.urlopen(req, timeout=200).read())
            if 'elements' in d: break
        except Exception as e:
            print('retry', ep, e); d = None
    if d: break
    time.sleep(5 * (attempt + 1))
if not d: raise SystemExit('failed')
json.dump({"bbox": [S, W, N, E], "source": "OpenStreetMap via Overpass, ODbL", "elements": d['elements']}, open(OUT, 'w'), separators=(',', ':'))
from collections import Counter
print('WROTE', len(d['elements']), Counter(e.get('tags', {}).get('highway') for e in d['elements']))
