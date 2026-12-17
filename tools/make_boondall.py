"""The forest of the Boondall Wetlands between the built suburbs, the Gateway Motorway and the model of Nudgee Beach, for src/wildwood.js:   python tools/make_boondall.py
Writes woods/boondall.png (a dot for every 8 m) and its place in woods/woods.json. The numbers are those of tools/make_woods.py: 1 dry forest, 3 paperbark swamp, 4 mangroves."""
import json, os, cv2, numpy as np
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union, polygonize
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); C = 8; x0, z0, x1, z1 = 4200, -13440, 6200, -10400; w, h = (x1 - x0) // C, (z1 - z0) // C; B = box(x0, z0, x1, z1)
xy = lambda g: [((p['lon'] - 153.027) * 98782.386, -(p['lat'] + 27.455) * 110750) for p in g if p]; load = lambda f: json.load(open(f, encoding='utf8'))
def area(e):
    L = [xy(e['geometry'])] if 'geometry' in e else [xy(m['geometry']) for m in e.get('members', []) if m.get('geometry') and m.get('role') != 'inner']
    return unary_union([p.buffer(0) for p in polygonize(unary_union([LineString(g) for g in L if len(g) > 1]))]) if L else Polygon()
wood, wet, mang, water = [], [], [], []
for e in load('data/shorn/landuse.json')['elements']:
    t = e.get('tags', {}); k = t.get('natural') or t.get('landuse')
    if k not in ('wood', 'wetland', 'water', 'scrub') and t.get('leisure') != 'nature_reserve': continue
    a = area(e).intersection(B)
    if a.area > 400: (water if k == 'water' else mang if t.get('wetland') == 'mangrove' else wet if k == 'wetland' else wood).append(a)
wood, wet, mang, water = (unary_union([a.buffer(0.05) for a in l]).buffer(0) for l in (wood, wet, mang, water)); built = unary_union([Polygon(load(f'data/lines/{n}.json')['meta']['outline']).buffer(0) for n in ('banyo', 'sandgate')]); ring = unary_union([Polygon(r[0]).buffer(0) for r in load('nudgee/place.json')['mask']])
roads = []
for e in load('data/shorn/roads.json')['elements'] + load('data/region/roads.json')['elements']:
    k = e.get('tags', {}).get('highway'); p = xy(e.get('geometry') or [])
    if k and len(p) > 1 and LineString(p).intersects(B): roads.append(LineString(p).buffer({'motorway': 15, 'motorway_link': 8, 'trunk': 12, 'primary': 10, 'secondary': 9}.get(k, 3 if k in ('footway', 'path', 'cycleway', 'track') else 7)))
strip = Polygon([(4330, -13200), (4700, -12780), (4780, -12250), (4800, -11600), (5000, -11150), (5250, -10700), (5560, -10970), (5361, -11029), (5233, -11114), (5099, -11276), (5032, -11449), (4978, -11826), (4938, -12087), (4903, -12310), (4865, -12490), (4798, -12640), (4718, -12749), (4569, -12878)]).buffer(0)      # up to the motorway the aerial photo shows closed forest, also where the map has no outline
G = np.zeros((h, w), 'u1'); no = unary_union(roads + [built, ring])
def fill(a, v):
    for p in getattr(a, 'geoms', [a]):
        if p.geom_type != 'Polygon' or p.is_empty: continue
        M = np.zeros_like(G); q = lambda r: np.int32(np.rint((np.array(r.coords) - [x0, z0]) / C * 16)); cv2.fillPoly(M, [q(p.exterior)] + [q(i) for i in p.interiors], 1, shift=4); G[M > 0] = v
fill(wood, 1); fill(strip, 1); fill(wet, 3); fill(mang, 4); fill(water.difference(strip), 0); fill(no.intersection(B), 0); cv2.imwrite('woods/boondall.png', G, [cv2.IMWRITE_PNG_COMPRESSION, 9])
info = load('woods/woods.json'); info['boondall'] = [x0, z0, C, C, w, h]; json.dump(info, open('woods/woods.json', 'w'), separators=(',', ':')); print({i: round((G == i).sum() * C * C / 1e4) for i in range(5)}, 'ha'); cv2.imwrite('tools/dev/boondall_look.png', cv2.applyColorMap(G * 50, cv2.COLORMAP_TURBO))
