# Where the game's own trees stand at Mount Coot-tha and in Bardon (Nudgee: tools/make_nudgeewoods.py) (src/wildwood.js), in place of the trees of those models: woods/coottha.png, woods/bardon.png and their lines in woods/woods.json.
# From OpenStreetMap (cut by a helper into a pickle): only inside the place's outline (<place>/place.json); never on a road, a building or water.
#   python tools/make_placewoods.py <pickle> coottha|bardon
import json, pickle, sys, math, numpy as np, cv2, os
PK, NAME = sys.argv[1], sys.argv[2]; WY, RL = pickle.load(open(PK, 'rb')); J = json.load(open(NAME + '/place.json', encoding='utf8')); B = J['box']; C = 4
REST = dict(coottha=1, bardon=6, nudgee=0)[NAME]; WET = NAME == 'nudgee'      # (Nudgee: low wet land: mangroves and paperbark swamp, open salt flats where the map says nothing)      # what stands where the map says nothing: forest on the mountain, trees between the houses in the suburb
X0, Z0 = math.floor(B[0] / C) * C, math.floor(B[1] / C) * C; W, H = math.ceil((B[2] - X0) / C), math.ceil((B[3] - Z0) / C)
xy = lambda g: np.array([((lo - 153.027) * 98782.386, -(la + 27.455) * 110750) for la, lo in g]); px = lambda q: np.int32(np.round((q - [X0, Z0]) / C * 16))
def fill(img, g, v):
    if len(g) > 2: cv2.fillPoly(img, [px(xy(g))], v, shift=4)
def line(img, g, v, wide):
    if len(g) > 1: cv2.polylines(img, [px(xy(g))], False, v, max(1, round(wide / C)), shift=4)
def rings(m):
    out = {'outer': [], 'inner': []}
    for role in out:
        segs = [list(g) for g, o in m if (o or 'outer') == role and len(g) > 1]
        while segs:
            r = segs.pop(0)
            while r[0] != r[-1]:
                for k, s in enumerate(segs):
                    if s[0] == r[-1]: r += s[1:]; segs.pop(k); break
                    if s[-1] == r[-1]: r += s[-2::-1]; segs.pop(k); break
                else: break
            if r[0] == r[-1]: out[role].append(r)
    return out
def KIND(t):
    if t.get('wetland') == 'mangrove': return 4
    if t.get('natural') == 'wetland': return 3 if t.get('wetland') in ('swamp', 'wet_meadow', None) and t.get('wetland') == 'swamp' else 0
    if WET and (t.get('natural') == 'wood' or t.get('landuse') == 'forest'): return 3
    if WET and (t.get('leisure') == 'nature_reserve' or t.get('boundary')): return 0
    if t.get('natural') == 'wood' or t.get('landuse') == 'forest' or t.get('leisure') == 'nature_reserve' or t.get('boundary') in ('national_park', 'protected_area'): return 1
    if t.get('natural') in ('scrub', 'heath'): return 5
    if t.get('landuse') == 'residential' or t.get('leisure') == 'garden': return 6
    if t.get('leisure') in ('park', 'golf_course') or t.get('landuse') in ('cemetery', 'recreation_ground', 'village_green'): return 10
    return 0
OPEN = lambda t: t.get('landuse') in ('farmland', 'meadow', 'grass', 'orchard', 'quarry', 'commercial', 'industrial', 'retail', 'construction', 'railway') or t.get('leisure') in ('pitch', 'sports_centre', 'track', 'playground', 'swimming_pool') or t.get('natural') in ('grassland', 'bare_rock', 'sand') or t.get('amenity') in ('parking', 'school')
WATER = lambda t: t.get('natural') == 'water' or t.get('landuse') == 'reservoir' or t.get('waterway') == 'riverbank'
inside = np.zeros((H, W), 'uint8')
for r in J['mask']: cv2.fillPoly(inside, [px(np.array(r))], 1, shift=4)
M = np.full((H, W), REST, 'uint8'); no = np.zeros((H, W), 'uint8')
shapes = [(w['t'], [w['g']], []) for w in WY.values() if w['t'] and len(w['g']) > 2 and w['g'][0] == w['g'][-1]] + [(r['t'], q['outer'], q['inner']) for r in RL for q in [rings(r['m'])]]
area = lambda g: abs(cv2.contourArea(np.float32(xy(g)))) if len(g) > 2 else 0
shapes.sort(key=lambda s: -sum(area(g) for g in s[1]))      # the largest first, so that a clearing inside a forest stays a clearing
for t, outer, inner in shapes:
    k = KIND(t); v = k if k else 0 if (OPEN(t) or WATER(t) or t.get('natural') == 'wetland') else None
    if WET and not k and not (OPEN(t) or WATER(t) or t.get('natural') == 'wetland'): continue
    if v is None: continue
    one = np.zeros((H, W), 'uint8')
    for g in outer: fill(one, g, 1)
    for g in inner: fill(one, g, 0)
    M[one > 0] = v
    if WATER(t): no[one > 0] = 1
WIDE = dict(motorway=16, trunk=14, primary=13, secondary=12, tertiary=10, unclassified=9, residential=9, service=5, track=4, path=2, footway=2, bridleway=3, cycleway=3, steps=2)
for w in WY.values():
    t, g = w['t'], w['g']
    if t.get('highway'): line(no, g, 1, WIDE.get(t['highway'], 6) + 3)
    elif t.get('building'): fill(no, g, 1); line(no, g, 1, 7)
    elif t.get('waterway') in ('river', 'stream', 'creek'): line(no, g, 1, 6 if t['waterway'] == 'river' else 2)
    elif t.get('railway') or t.get('power') == 'line': line(no, g, 1, 10)
M[no > 0] = 0; M[cv2.erode(inside, np.ones((3, 3), 'uint8')) == 0] = 0
cv2.imwrite(f'woods/{NAME}.png', M, [cv2.IMWRITE_PNG_COMPRESSION, 9]); info = json.load(open('woods/woods.json')); info[NAME] = [X0, Z0, C, C, W, H]; json.dump(info, open('woods/woods.json', 'w'), separators=(',', ':'))
print(NAME, W, H, {int(i): round(int((M == i).sum()) * C * C / 1e4) for i in np.unique(M)}, 'ha', os.path.getsize(f'woods/{NAME}.png') // 1024, 'KB')
pal = np.zeros((12, 3), 'uint8'); pal[0] = [200, 215, 215]; pal[3] = [160, 120, 60]; pal[4] = [200, 90, 40]; pal[1] = [30, 110, 30]; pal[5] = [90, 160, 120]; pal[6] = [120, 200, 170]; pal[10] = [150, 220, 120]; pal[11] = [20, 70, 20]
cv2.imwrite(f'tools/dev/woods_{NAME}.png', cv2.resize(pal[M], None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA))
