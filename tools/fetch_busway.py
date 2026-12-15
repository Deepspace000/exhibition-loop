# Busway stations: their platforms, shelters, footbridges and the busway roads at them, from OpenStreetMap, into data/busway/ (raw, not published).
#   python tools/fetch_busway.py
import json, os, urllib.request, urllib.parse
EPS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]
BOX = "-27.56,152.95,-27.38,153.10"
Q = f"""[out:json][timeout:180];(
 way["public_transport"="platform"]({BOX}); way["highway"="platform"]({BOX}); relation["public_transport"="platform"]({BOX});
 nwr["public_transport"="station"]["bus"="yes"]({BOX}); nwr["amenity"="bus_station"]({BOX}); node["highway"="bus_stop"]["name"~"station|Station"]({BOX});
 way["highway"="busway"]({BOX}); way["highway"="service"]["bus"="designated"]({BOX}); way["access"="no"]["bus"~"yes|designated"]["highway"]({BOX});
);out tags geom;"""
os.makedirs('data/busway', exist_ok=True)
for ep in EPS:
    try:
        req = urllib.request.Request(ep, data=urllib.parse.urlencode({'data': Q}).encode(), headers={'User-Agent': 'exhibition-loop-diorama/1.0'})
        d = json.loads(urllib.request.urlopen(req, timeout=200).read()); json.dump(d, open('data/busway/osm.json', 'w', encoding='utf8')); print(len(d['elements']), 'elements'); break
    except Exception as e: print(ep, e)
