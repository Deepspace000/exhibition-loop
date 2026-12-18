# The bush of the country along the line north of Petrie, inside the built sections: where trees stand in the State's aerial photos (data/aerial, squares that have
# a building; elsewhere where the plain map is painted as forest) and the section has nothing (no house, road, track, park, water), the game's own forest stands
# (src/wildwood.js): 1 = forest, 6 = scattered trees. None in the middle of a town, which has its own street and garden trees. One small map per section, 8 m a cell, of the section's whole box:
# outside the built part it repeats the forest of the plain map.   python tools/make_northwoods.py   -> woods/nl_<section>.png and their lines in woods/woods.json
import json, sys, os, math, numpy as np, cv2
from PIL import Image
sys.path.insert(0, 'tools'); from northline import SEC; SEC = list(SEC)
Image.MAX_IMAGE_PIXELS = None; C, F = 8, 2
def forest(f, box):      # the plain map's forest: its dark green
    a = np.asarray(Image.open(f).convert('RGB')).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]; return ((g - r > 18) & (r < 112) & (b < g)).astype('float32'), box
def canopy(f):      # tree crowns in one aerial square of 500 m, 2 m a point: dark, not blue or red, and rough
    a = cv2.resize(cv2.imread(f), (2000, 2000), interpolation=cv2.INTER_AREA).astype('float32'); b, g, r = a[..., 0], a[..., 1], a[..., 2]; lum = 0.3 * r + 0.59 * g + 0.11 * b
    m = cv2.blur(lum, (8, 8)); sd = np.sqrt(np.maximum(0, cv2.blur(lum * lum, (8, 8)) - m * m)); k = lambda x: cv2.resize(x, (250, 250), interpolation=cv2.INTER_AREA); L, S, G, R, B = k(lum), k(sd), k(g), k(r), k(b)
    return cv2.morphologyEx(((L < 118) & (G >= R - 10) & (G >= B - 2) & (S > 8)).astype('uint8'), cv2.MORPH_CLOSE, np.ones((3, 3), 'uint8')) > 0
MAPS = [forest('data/regionnorth.webp', json.load(open('data/regionnorth.json'))['box']), forest('data/region.webp', json.load(open('data/region.json'))['box'])]
L = {n: json.load(open(f'data/lines/{n}.json', encoding='utf8')) for n in SEC}; OUT = L[SEC[-1]]['meta']['outline']; info = json.load(open('woods/woods.json')); total = 0
for n in SEC:
    m = L[n]['meta']; x0, z0, x1, z1 = m['xmin'], m['zmin'], m['xmax'], m['zmax']; W, H = round((x1 - x0) / F), round((z1 - z0) / F); P = lambda p: np.array([[(q[0] - x0) / F, (q[1] - z0) / F] for q in p]).round().astype(np.int32)
    wood = np.zeros((H, W), 'float32')
    for M, (a, b, c, d) in MAPS:
        h, w = M.shape; mx = ((x0 + (np.arange(W) + .5) * F - a) / (c - a) * w - .5).astype('float32'); mz = ((z0 + (np.arange(H) + .5) * F - b) / (d - b) * h - .5).astype('float32'); ok = (mz >= 0) & (mz <= h - 1)
        if ok.any(): wood[ok] = cv2.remap(M, np.tile(mx, (int(ok.sum()), 1)), np.tile(mz[ok][:, None], (1, W)), cv2.INTER_LINEAR)
    wood = wood > 0.5
    for i in range(math.floor(x0 / 500), math.ceil(x1 / 500)):
        for j in range(math.floor(z0 / 500), math.ceil(z1 / 500)):
            f = f'data/aerial/{i}_{j}.jpg'
            if not os.path.exists(f): continue
            t = canopy(f); a, b = round((i * 500 - x0) / F), round((j * 500 - z0) / F); u0, v0, u1, v1 = max(0, a), max(0, b), min(W, a + 250), min(H, b + 250)
            if u1 > u0 and v1 > v0: wood[v0:v1, u0:u1] = t[v0 - b:v1 - b, u0 - a:u1 - a]
    built = np.zeros((H, W), 'uint8'); cv2.fillPoly(built, [P(OUT)], 1); mine = np.zeros((H, W), 'uint8'); full = np.zeros((H, W), 'uint8'); town = np.zeros((H, W), 'float32')
    for k in SEC:
        q = L[k]; b = q['meta']
        if b['xmin'] > x1 + 60 or b['xmax'] < x0 - 60 or b['zmin'] > z1 + 60 or b['zmax'] < z0 - 60: continue
        cv2.fillPoly(mine, [P(q['meta']['poly'])], 1); hs = np.zeros((H, W), 'uint8')
        for o in q['buildings']: cv2.fillPoly(hs, [P(o['p'])], 1)
        full |= cv2.dilate(hs, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))); town = np.maximum(town, cv2.blur(hs.astype('float32'), (101, 101))); ar = np.zeros((H, W), 'uint8')
        for o in q['areas'] + q.get('platforms', []):
            if len(o['p']) > 2: cv2.fillPoly(ar, [P(o['p'])], 1)
        full |= cv2.dilate(ar, np.ones((3, 3), 'uint8'))
        for o in q['roads']: cv2.polylines(full, [P(o['p'])], False, 1, max(1, round((o.get('w', 6) + 11) / F)))
        for o in q['rails']: cv2.polylines(full, [P(o['p'])], False, 1, round(26 / F))
    ok = wood & np.where(mine > 0, (full == 0) & (town < 0.07), built == 0); k = C // F; part = ok[:H // k * k, :W // k * k].reshape(H // k, k, W // k, k).mean((1, 3)); part = cv2.blur(part.astype('float32'), (3, 3)) * 0.5 + part * 0.5; out = np.where(part >= 0.6, 1, np.where(part >= 0.3, 6, 0)).astype('uint8')
    Image.fromarray(out, 'L').save(f'woods/nl_{n}.png', optimize=True); info['nl_' + n] = [x0, z0, C, C, out.shape[1], out.shape[0]]; total += int((out > 0).sum()); print(n, out.shape, 'forest %.0f ha, scattered %.0f ha' % ((out == 1).sum() * C * C / 1e4, (out == 6).sum() * C * C / 1e4), 'of %.0f' % (out.size * C * C / 1e4), flush=True)
json.dump(info, open('woods/woods.json', 'w'), separators=(',', ':')); print('cells', total, 'trees about', round(total * 64 / 121 * 0.93))
