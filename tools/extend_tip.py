"""Moves the south-west edge of the model out past Grey Street, the railway and Merivale Street, so that the Performing Arts Centre, the Glasshouse Theatre and the Grey Street side of South Bank are on the map.
Run once after make_tip.py and before road_levels.py: python tools/extend_tip.py <scene.base.json before> . Roads already there keep their numbers; new ones are added at the end."""
import json, math, os, re, sys
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
from shapely.prepared import prep
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); T = os.path.join(D, 'tip')
S = json.load(open(sys.argv[1], encoding='utf8')); m = S['meta']; old = [tuple(q) for q in m['tip']]; OZ = m['edge']; XMIN, XMAX, ZMIN = m['xmin'], m['xmax'], m['zmin']
xz = lambda c: ((c['lon'] - 153.027) * 111320 * math.cos(math.radians(m['lat0'])), -(c['lat'] - m['lat0']) * 110750.0); r1 = lambda v: round(float(v), 1)
load = lambda n: json.load(open(os.path.join(T, n + '.json'), encoding='utf8'))['elements']
i0 = next(i for i, q in enumerate(old) if q[0] == -60)
NEW = [(-1098, OZ), (-568, 3010), (-552, 3052), (-420, 3082), (-396, 3112), (-290, 3112), (-262, 3098), (-200, 3080), (-150, 3048)] + old[i0:]      # along the far side of Merivale Street, then round the railway cutting at Vulture Street
rect = box(XMIN, ZMIN, XMAX, OZ); was = unary_union([rect, Polygon([(old[0][0], OZ - 5)] + old + [(old[-1][0], OZ - 5)])]).buffer(0); now = unary_union([rect, Polygon([(NEW[0][0], OZ - 5)] + NEW + [(NEW[-1][0], OZ - 5)])]).buffer(0)
add = now.difference(was).buffer(0); m['tip'] = [list(q) for q in NEW]; pa = prep(add); pn = prep(now); geoms = lambda g: list(g.geoms) if hasattr(g, 'geoms') else [g]
print('new ground', round(add.area), 'square metres')
KEEP = {('leisure', 'park'): 'park', ('landuse', 'grass'): 'grass', ('leisure', 'garden'): 'park', ('leisure', 'pitch'): 'pitch', ('natural', 'wood'): 'wood', ('natural', 'scrub'): 'scrub', ('natural', 'water'): 'water', ('leisure', 'swimming_pool'): 'pool', ('natural', 'beach'): 'sand', ('natural', 'sand'): 'sand'}
na = nt = 0; kinds = {a['k'] for a in S['areas']}; ht = {tuple(t[:2]) for t in S['trees']}
for e in load('landuse'):
    t = e.get('tags', {})
    if e['type'] == 'node':
        x, z = xz(e)
        if not pa.contains(Point(x, z)): continue
        if t.get('natural') == 'tree':
            if (r1(x), r1(z)) not in ht: S['trees'].append([r1(x), r1(z)]); nt += 1
        elif t.get('name'): S['pois'].append(dict(x=r1(x), z=r1(z), n=t['name'], k=t.get('shop') or t.get('amenity') or t.get('tourism') or ''))
        continue
    kind = next((KEEP[(k, t[k])] for k in ('natural', 'leisure', 'landuse') if (k, t.get(k)) in KEEP), None)
    if not kind or kind not in kinds or 'River' in t.get('name', ''): continue
    for g in ([e['geometry']] if 'geometry' in e else [q['geometry'] for q in e.get('members', []) if q.get('role') in ('outer', '') and q.get('geometry')]):
        p = [xz(c) for c in g]
        if len(p) < 4 or p[0] != p[-1]: continue
        for o in geoms(Polygon(p).buffer(0).intersection(add)):
            if o.geom_type == 'Polygon' and o.area > 4: S['areas'].append(dict(k=kind, n=t.get('name', ''), p=[[r1(a), r1(b)] for a, b in o.exterior.coords])); na += 1
print('areas', na, 'trees', nt)
# ---- buildings
HT = {'Queensland Performing Arts Centre': 24, 'Glasshouse Theatre': 31, 'Australian Broadcasting Corporation': 24, 'Queensland Conservatorium S01': 17, 'South Bank Piazza': 14, 'South Bank House': 9, 'Plough Inn': 10, 'Emporium Hotel South Bank': 62, 'Thiess Centre': 24, 'South Brisbane Station': 11}
tags = []; num = lambda v: float(re.match(r'[\d.]+', str(v)).group()) if v and re.match(r'[\d.]+', str(v)) else 0
for e in load('buildings'):
    t = e.get('tags', {}); g = e.get('geometry') or next((q['geometry'] for q in e.get('members', []) if q.get('geometry')), None)
    if g and len(g) > 3: p = Polygon([xz(c) for c in g]).buffer(0); tags.append((p, t))
have = [Polygon(b['p']).buffer(0) for b in S['buildings'] if max(q[1] for q in b['p']) > OZ - 200 and len(b['p']) > 2]; inner = prep(now.buffer(-1.5)); new = []
for f in json.load(open(os.path.join(T, 'overture_buildings.geojson'), encoding='utf8'))['features']:
    pr = f['properties']; nm = ((pr.get('names') or {}).get('primary')) or ''; g = f['geometry']
    if pr.get('is_underground') or nm in ('One William Street', 'Casino', 'HMAS Diamantina', 'CLS2 Carpentaria'): continue
    for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
        ring = [((c[0] - 153.027) * 111320 * math.cos(math.radians(m['lat0'])), -(c[1] - m['lat0']) * 110750.0) for c in poly[0]]; pg = Polygon(ring).buffer(0)
        if not inner.contains(pg) or pg.centroid.y <= OZ - 30 or pg.area < 6: continue
        if any(q.intersection(pg).area > .5 * min(q.area, pg.area) for q in have): continue
        h, s = pr.get('height'), 'h'
        if not h and pr.get('num_floors'): h = pr['num_floors'] * 3.5 + 1
        for q, t in tags:
            if q.intersection(pg).area > .8 * max(q.area, pg.area):
                if num(t.get('height')): h = num(t['height']); s = 'o'
                elif num(t.get('building:levels')): h = num(t['building:levels']) * 3.5 + 1.5; s = 'o'
                nm = nm or t.get('name', ''); break
        if nm in HT: h = HT[nm]; s = 'o'
        if not h: h = 12 if pg.area > 500 else 6; s = 'd'
        b = dict(h=r1(h), s=s, c=pr.get('class') or '', p=[[r1(a), r1(c)] for a, c in ring[:-1]])
        if nm: b['n'] = nm
        new.append((b, pg))
drop = {i for i, (b, p) in enumerate(new) for j, (o, q) in enumerate(new) if i != j and q.area > p.area and q.intersection(p).area > .8 * p.area and not b.get('n')}
for i, (b, p) in enumerate(new):
    if i not in drop: S['buildings'].append(b); print('  building', b.get('n', ''), b['h'], b['s'], round(p.area))
# ---- roads
WID = dict(primary=10, primary_link=6, secondary=9, secondary_link=5.5, tertiary=8, tertiary_link=5, residential=6.5, unclassified=6.5, living_street=5, service=3.6, busway=7.5, pedestrian=5, footway=1.8, cycleway=2.5, path=1.6, steps=1.8)
nc = 0
for r in S['roads']:      # roads that ran past the old edge now stop at it; the rest of them is added below
    if max(q[1] for q in r['p']) <= OZ or any(k in r for k in ('hy', 'vy')): continue
    g = LineString(r['p'])
    if g.intersection(add).length < 1: continue
    o = sorted([q for q in geoms(g.intersection(was)) if q.geom_type == 'LineString' and q.length > 1], key=lambda q: -q.length)
    if o: r['p'] = [[r1(a), r1(b)] for a, b in o[0].coords]; nc += 1
    else: r['p'] = r['p'][:2] if False else r['p']; print('  road left as it is', r['k'], r.get('n'), r['p'][0])
nr = 0
for e in load('roads'):
    t = e.get('tags', {}); hw = t.get('highway')
    if hw not in WID or 'geometry' not in e or t.get('tunnel') in ('yes', 'building_passage') or t.get('indoor') or str(t.get('level', '')).startswith('-') or str(t.get('layer', '')).startswith('-'): continue
    p = [xz(c) for c in e['geometry']]; g = LineString(p).intersection(add)
    if g.is_empty: continue
    w = WID[hw]
    if t.get('lanes', '').isdigit() and hw not in ('footway', 'cycleway', 'path', 'steps'): w = max(w, int(t['lanes']) * 3.3 + 1)
    r = dict(k=hw, w=w)
    if t.get('bridge'): r['br'] = 1; r['layer'] = int(t['layer']) if str(t.get('layer', '')).isdigit() else 1
    if t.get('name'): r['n'] = t['name']
    if t.get('oneway') == 'yes': r['ow'] = 1
    k = re.match(r'\s*(\d+)\s*$', str(t.get('maxspeed', '')))
    if k and 5 <= int(k.group(1)) <= 110: r['ms'] = int(k.group(1))
    out = []
    for o in geoms(g):
        if o.geom_type != 'LineString' or o.length < 1: continue
        if out and math.dist(out[-1][-1], o.coords[0]) < .5: out[-1] += list(o.coords)[1:]
        else: out.append(list(o.coords))
    for q in out:
        if LineString(q).length > 3: S['roads'].append(dict(r, p=[[r1(a), r1(b)] for a, b in q])); nr += 1
print('roads new', nr, 'shortened', nc)
have = {(q['k'], q['x'], q['z']) for q in S['roadnodes']}; nn = 0
for e in load('nodes'):
    if e['type'] != 'node' or not e.get('tags', {}).get('highway'): continue
    x, z = xz(e); t = e['tags']
    if not pa.contains(Point(x, z)): continue
    o = dict(k=t['highway'], x=r1(x), z=r1(z)); d = t.get('direction') or t.get('traffic_signals:direction')
    if d in ('forward', 'backward'): o['dir'] = d
    if t.get('name'): o['n'] = t['name']
    if t.get('crossing'): o['c'] = t['crossing']
    if (o['k'], o['x'], o['z']) not in have: S['roadnodes'].append(o); nn += 1
print('street nodes', nn)
json.dump(S, open(os.path.join(D, 'scene.base.json'), 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
