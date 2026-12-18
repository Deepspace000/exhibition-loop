# Where the game's own trees stand on the D'Aguilar Range (src/wildwood.js), so its forest is the same as everywhere else: woods/daguilar.png and its line in woods/woods.json.
# From the forest of the big map and from OpenStreetMap (cut by tools/dev/dgosm.py into a pickle): forest, scrub, creeks, houses with gardens; never on a road, a building or water. Over the whole box of the Range (daguilar/place.json), also beyond its outline, where the ground is the big map's.
#   python tools/make_dgwoods.py <daguilar.pickle>
import json, pickle, sys, math, glob, numpy as np, cv2
PK = sys.argv[1]; WY, RL = pickle.load(open(PK, 'rb')); J = json.load(open('daguilar/place.json', encoding='utf8')); B = J['box']; C = 8
X0, Z0 = math.floor(B[0] / C) * C, math.floor(B[1] / C) * C; W, H = math.ceil((B[2] - X0) / C), math.ceil((B[3] - Z0) / C)
xy = lambda g: np.array([((lo - 153.027) * 98782.386, -(la + 27.455) * 110750) for la, lo in g]); px = lambda q: np.int32(np.round((q - [X0, Z0]) / C * 16))
def fill(img, g, v):
    if len(g) > 2: cv2.fillPoly(img, [px(xy(g))], v, shift=4)
def line(img, g, v, wide):
    if len(g) > 1: cv2.polylines(img, [px(xy(g))], False, v, max(1, round(wide / C)), shift=4)
def rings(m):      # the outer and inner rings of a relation, its ways joined end to end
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
            if r[0] == r[-1]: out[role].append(r)      # a ring that leaves the cut is left out: closing it straight across would be wrong
    return out
KIND = lambda t: 1 if t.get('natural') == 'wood' or t.get('landuse') == 'forest' or t.get('leisure') == 'nature_reserve' or t.get('boundary') in ('national_park', 'protected_area') else 5 if t.get('natural') in ('scrub', 'heath') else 6 if t.get('landuse') == 'residential' or t.get('leisure') in ('park', 'garden') else 0
OPEN = lambda t: t.get('landuse') in ('farmland', 'meadow', 'grass', 'orchard', 'quarry', 'commercial', 'industrial', 'retail', 'cemetery', 'recreation_ground') or t.get('leisure') in ('pitch', 'golf_course', 'sports_centre', 'track') or t.get('natural') in ('grassland', 'bare_rock', 'sand')
WATER = lambda t: t.get('natural') == 'water' or t.get('landuse') == 'reservoir' or t.get('waterway') == 'riverbank'
M = np.zeros((H, W), 'uint8'); no = np.zeros((H, W), 'uint8'); bank = np.zeros((H, W), 'uint8')
# the forest of the big map (data/region.webp, dark green): the national park, whose outline reaches beyond the cut
from PIL import Image
R = json.load(open('data/region.json', encoding='utf8'))['box']; im = Image.open('data/region.webp'); rw, rh = im.size
crop = np.array(im.crop((int((X0 - R[0]) / (R[2] - R[0]) * rw), int((Z0 - R[1]) / (R[3] - R[1]) * rh), int((X0 + W * C - R[0]) / (R[2] - R[0]) * rw) + 1, int((Z0 + H * C - R[1]) / (R[3] - R[1]) * rh) + 1)).resize((W, H), Image.BILINEAR)).astype('i2')
M[(crop[..., 1] - crop[..., 0] > 18) & (crop[..., 0] < 112) & (crop[..., 2] < crop[..., 1])] = 11      # thick forest, as in the hills behind the Gold Coast
# high ground that no map says anything about is forest too (the slopes west of Mount Nebo): above 140 m, heights of the big map in tenths of a metre
import struct
hb = open('data/region.hgt', 'rb').read(); hx, hz = struct.unpack_from('<2i', hb, 0); HG = np.frombuffer(hb, '<i2', hx * hz, 16).reshape(hz, hx).astype('f4') / 10
gx, gz = (X0 + (np.arange(W) + 0.5) * C - R[0]) / 250, (Z0 + (np.arange(H) + 0.5) * C - R[1]) / 250; high = cv2.remap(HG, np.tile(gx.astype('f4'), (H, 1)), np.tile(gz.astype('f4')[:, None], (1, W)), cv2.INTER_LINEAR) > 140
M[high & (M == 0)] = 1
shapes = [(w['t'], [w['g']], []) for w in WY.values() if w['t'] and len(w['g']) > 2 and w['g'][0] == w['g'][-1]] + [(r['t'], q['outer'], q['inner']) for r in RL for q in [rings(r['m'])]]
area = lambda g: abs(cv2.contourArea(np.float32(xy(g)))) if len(g) > 2 else 0
shapes.sort(key=lambda s: -sum(area(g) for g in s[1]))      # the largest first, so that a clearing inside a forest stays a clearing
for t, outer, inner in shapes:
    k = KIND(t)
    if k:
        one = np.zeros((H, W), 'uint8')
        for g in outer: fill(one, g, 1)
        for g in inner: fill(one, g, 0)
        M[one > 0] = k
    elif OPEN(t) or WATER(t):
        one = np.zeros((H, W), 'uint8')
        for g in outer: fill(one, g, 1)
        for g in inner: fill(one, g, 0)
        M[one > 0] = 0
        if WATER(t): no[one > 0] = 1
WIDE = dict(motorway=14, trunk=12, primary=11, secondary=10, tertiary=9, unclassified=8, residential=8, service=5, track=4, path=2, footway=2, bridleway=3, cycleway=3)
for w in WY.values():
    t, g = w['t'], w['g']
    if t.get('highway'): line(no, g, 1, WIDE.get(t['highway'], 6) + 3)
    elif t.get('building'): fill(no, g, 1); line(no, g, 1, 5)
    elif t.get('waterway') in ('river', 'stream', 'creek'): line(bank, g, 1, 50 if t['waterway'] == 'river' else 36); line(no, g, 1, 6 if t['waterway'] == 'river' else 2)
    elif t.get('railway') or t.get('power') == 'line': line(no, g, 1, 10)
M[(bank > 0) & (M == 0)] = 1      # trees along the creeks of the valleys
M[no > 0] = 0
inside = np.zeros((H, W), 'uint8')
for r in J['mask']: cv2.fillPoly(inside, [px(np.array(r))], 1, shift=4)
# outside the outline of the Range the forest goes on, on the ground of the big map: but not where another place has its own trees
other = np.zeros((H, W), 'uint8')
for f in glob.glob('data/lines/*.json'):
    q = json.load(open(f, encoding='utf8')).get('meta', {}).get('poly')
    if q: cv2.fillPoly(other, [px(np.array(q))], 1, shift=4)
for d in ('coottha', 'bardon'):
    for r in json.load(open(d + '/place.json', encoding='utf8'))['mask']: cv2.fillPoly(other, [px(np.array(r))], 1, shift=4)
other = cv2.dilate(other, np.ones((5, 5), 'uint8')); M[(other > 0) & (inside == 0)] = 0; M[(inside == 0) & (M == 6)] = 0
cv2.imwrite('woods/daguilar.png', M, [cv2.IMWRITE_PNG_COMPRESSION, 9]); info = json.load(open('woods/woods.json')); info['daguilar'] = [X0, Z0, C, C, W, H]; json.dump(info, open('woods/woods.json', 'w'), separators=(',', ':'))
import os; print(W, H, {int(i): round(int((M == i).sum()) * C * C / 1e4) for i in np.unique(M)}, 'ha', os.path.getsize('woods/daguilar.png') // 1024, 'KB')
cv2.imwrite('tools/dev/dgw.png', cv2.resize(np.take(np.array([[200, 215, 215], [30, 110, 30], [0] * 3, [0] * 3, [0] * 3, [90, 160, 120], [120, 200, 170], [20, 70, 20]], 'uint8'), np.where(M == 11, 7, np.minimum(M, 6)), 0), None, fx=0.4, fy=0.4, interpolation=cv2.INTER_AREA))
