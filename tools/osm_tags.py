"""Merge building tags from Overpass results into data/osm_building_tags.json (only the tags the model uses).
usage: python tools/osm_tags.py [overpass-turbo export.geojson ...]   (data/osm_heights.json is always read)"""
import json, os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
COL = dict(green='#4a6b4f', grey='#8c8f91', gray='#8c8f91', white='#eceae4', black='#2b2d30', orange='#c9703a', darkgrey='#55595d', maroon='#6e2a26',
           red='#9c3a2e', beige='#d8cdb4', blue='#4f6f8f', dark_green='#33503a', brown='#6b4a36', silver='#b9bcbe', yellow='#d9c36a', cream='#e6dfc8', tan='#bfa67e')
def num(v):
    m = re.match(r'\s*([0-9]+(?:\.[0-9]+)?)', str(v or '')); return float(m.group(1)) if m else None
def colour(v):
    v = (v or '').strip().lower(); return v if re.fullmatch(r'#[0-9a-f]{6}', v) else COL.get(v)
def centre(g):
    t, c = g['type'], g['coordinates']
    ring = [c] if t == 'Point' else c[0] if t == 'Polygon' else c[0][0] if t == 'MultiPolygon' else c
    return sum(p[1] for p in ring) / len(ring), sum(p[0] for p in ring) / len(ring)
out = {}
def add(key, lat, lon, t):
    if 'building' not in t: return
    r = dict(lat=round(lat, 6), lon=round(lon, 6))
    h, lv, rl = num(t.get('height')), num(t.get('building:levels')), num(t.get('roof:levels'))
    if h and h > 2: r['h'] = h
    if lv and lv >= 1: r['lv'] = lv
    if rl: r['rl'] = rl
    if t.get('roof:shape'): r['rs'] = t['roof:shape']
    for k, tag in (('rc', 'roof:colour'), ('wc', 'building:colour')):
        if colour(t.get(tag)): r[k] = colour(t.get(tag))
    for k, tag in (('bm', 'building:material'), ('rm', 'roof:material')):
        if t.get(tag): r[k] = t[tag]
    if len(r) > 2: out.setdefault(key, {}).update(r)
for e in json.load(open(os.path.join(D, 'osm_heights.json'), encoding='utf-8'))['elements']:
    if 'center' in e: add(f"{e['type']}/{e['id']}", e['center']['lat'], e['center']['lon'], e['tags'])
for path in sys.argv[1:]:
    for f in json.load(open(path, encoding='utf-8'))['features']:
        p = f['properties']; lat, lon = centre(f['geometry']); add(p.get('@id') or p.get('id'), lat, lon, p)
json.dump(list(out.values()), open(os.path.join(D, 'osm_building_tags.json'), 'w'), separators=(',', ':'))
import collections
c = collections.Counter(k for r in out.values() for k in r if k not in ('lat', 'lon'))
print(len(out), 'buildings with tags', dict(c))
