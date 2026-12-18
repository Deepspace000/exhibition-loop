# Finer heights for the whole plain map: data/regionfine.hgz, one point every 62.5 m (the plain map itself has one every 250 m).
# It holds only what is ADDED to the 250 m heights (nothing at the 250 m points themselves, nothing on flat coast land, in the sea,
# or where a built place has its own ground: the lines' sections, the D'Aguilar Range, Mount Coot-tha, Bardon, the Gold Coast's built part, the islands).
# Heights: Mapzen terrain tiles (zoom 12), kept in data/region/dem.   python tools/make_regionfine.py
import json, math, os, struct, gzip, glob, urllib.request, numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
K = 4; D = 'data/region/dem/'; os.makedirs(D, exist_ok=True)
def hgt(f): b = open(f, 'rb').read(); nx, nz, c, _ = struct.unpack_from('<4i', b, 0); return np.frombuffer(b, '<i2', nx * nz, 16).reshape(nz, nx) / 10, c
S, C = hgt('data/region.hgt'); N, _ = hgt('data/regionnorth.hgt'); B = json.load(open('data/region.json', encoding='utf8'))['box']; BN = json.load(open('data/regionnorth.json', encoding='utf8'))['box']
H = np.vstack([N, S]); sea = H < 0; r = len(N); fix = sea[r] & ~sea[r - 1] & ~sea[r + 1]; H[r] = np.where(fix, (H[r - 1] + H[r + 1]) / 2, H[r]); sea[r] &= ~fix      # (the first row of the southern half was all sea: src/region.js mends it the same way)
H = np.where(sea, 0.12, H); nz, nx = H.shape; x0, z0 = B[0], BN[1]; F = C / K; fx, fz = (nx - 1) * K + 1, (nz - 1) * K + 1
# ---- the tiles
zl = 12; R = 2 ** zl * 256
X = x0 + np.arange(fx) * F; Z = z0 + np.arange(fz) * F; lon = X / 98782.386 + 153.027; lat = -Z / 110750 - 27.455
px = (lon + 180) / 360 * R; py = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * R
tx0, tx1, ty0, ty1 = int(px.min()) >> 8, int(px.max() + 1) >> 8, int(py.min()) >> 8, int(py.max() + 1) >> 8
def get(k):
    f = f'{D}{zl}_{k[0]}_{k[1]}.png'
    if not os.path.exists(f):
        b = urllib.request.urlopen(urllib.request.Request(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zl}/{k[0]}/{k[1]}.png', headers={'User-Agent': 'osm-region-fetch/1.0'}), timeout=90).read(); open(f, 'wb').write(b)
    a = np.asarray(Image.open(f).convert('RGB')).astype('f4'); return k, a[:, :, 0] * 256 + a[:, :, 1] + a[:, :, 2] / 256 - 32768
keys = [(x, y) for x in range(tx0, tx1 + 1) for y in range(ty0, ty1 + 1)]; print(len(keys), 'tiles')
M = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), 'f4')
with ThreadPoolExecutor(8) as ex:
    for k, a in ex.map(get, keys): M[(k[1] - ty0) * 256:(k[1] - ty0 + 1) * 256, (k[0] - tx0) * 256:(k[0] - tx0 + 1) * 256] = a
M = cv2.GaussianBlur(M, (0, 0), 0.8)      # (the tiles are a little noisy)
mapx = np.tile((px - tx0 * 256 - 0.5).astype('f4'), (fz, 1)); mapy = np.tile((py - ty0 * 256 - 0.5).astype('f4')[:, None], (1, fx)); Dm = cv2.remap(M, mapx, mapy, cv2.INTER_LINEAR)
# ---- what is added: the tile's height less the tile's own height at the 250 m points (so the 250 m points stay as they are)
def spread(a):      # the 250 m grid's values between its points (straight lines both ways)
    gx = np.arange(fx) / K; gz = np.arange(fz) / K; return cv2.remap(a.astype('f4'), np.tile(gx.astype('f4'), (fz, 1)), np.tile(gz.astype('f4')[:, None], (1, fx)), cv2.INTER_LINEAR)
Hb = spread(H); add = Dm - spread(Dm[::K, ::K])
# ---- where it counts
w = np.clip((Hb - 2.5) / 9, 0, 1); w = w * w * (3 - 2 * w)
wet = cv2.dilate(sea.astype('u1'), np.ones((3, 3), 'u1')); w *= 1 - np.clip(spread(cv2.blur(wet.astype('f4'), (3, 3))) * 1.5, 0, 1)
keep = np.zeros((fz, fx), 'u1'); pxl = lambda P: np.round((np.asarray(P, 'f8') - [x0, z0]) / F * 16).astype(np.int32)
def poly(r): cv2.fillPoly(keep, [pxl(r)], 1, shift=4)
def box(a, b, c, d): keep[max(0, int((b - z0) / F)):max(0, int((d - z0) / F)) + 1, max(0, int((a - x0) / F)):max(0, int((c - x0) / F)) + 1] = 1
for d in ('daguilar', 'coottha', 'bardon'):
    for r in json.load(open(d + '/place.json', encoding='utf8'))['mask']: poly(r)
for f in glob.glob('data/lines/*.json'):
    P = json.load(open(f, encoding='utf8')).get('meta', {}).get('poly')
    if P: poly(P)
W = json.load(open('woods/woods.json'))
for n in ('north', 'south', 'bribie'): a, b, cx, cz, ww, hh = W[n]; box(a, b, a + cx * ww, b + cz * hh)      # North Stradbroke and Bribie Island: their own ground
box(30000, -40000, x0 + nx * C, 5000)      # Moreton Island
for n in ('gcnorth', 'gcsouth'):      # the Gold Coast's built part: gardens, beach front and parks on its tree map
    a, b, cx, cz, ww, hh = W[n]; m = cv2.imread(f'woods/{n}.png', 0); t = ((m >= 8) & (m <= 10)).astype('u1'); t = cv2.dilate(cv2.morphologyEx(t, cv2.MORPH_CLOSE, np.ones((41, 41), 'u1')), np.ones((25, 25), 'u1'))
    t = cv2.resize(t, (round(ww * cx / F), round(hh * cz / F)), interpolation=cv2.INTER_NEAREST); i, j = round((a - x0) / F), round((b - z0) / F); hh2, ww2 = min(t.shape[0], fz - j), min(t.shape[1], fx - i); keep[j:j + hh2, i:i + ww2] |= t[:hh2, :ww2]
kd = cv2.dilate(keep, np.ones((5, 5), 'u1')); w *= 1 - np.clip(cv2.GaussianBlur(kd.astype('f4'), (0, 0), 5) * 2, 0, 1)      # over some 600 m
add = add * w; out = np.maximum(Hb + add, np.where(w > 0, 1.0, -1e9)); add = np.where(w > 0, out - Hb, 0); add[::K, ::K] = 0
q = np.round(add * 10).clip(-32000, 32000).astype('<i2'); d = q.copy(); d[:, 1:] -= q[:, :-1]
b = struct.pack('<4i', fx, fz, K, 0) + d.tobytes(); open('data/regionfine.hgz', 'wb').write(gzip.compress(b, 9))
print('fine grid', fx, fz, 'step', F, '; added: mean abs', float(np.abs(add[w > 0]).mean()).__round__(2), 'm, max', float(np.abs(add).max()).__round__(1), 'm; share with detail', round(float((w > 0.5).mean()), 3), ';', os.path.getsize('data/regionfine.hgz') // 1000, 'KB')
os.makedirs('tools/dev', exist_ok=True); v = np.clip(add[2::4, 2::4] * 4 + 128, 0, 255).astype('u1'); cv2.imwrite('tools/dev/regionfine.png', v); cv2.imwrite('tools/dev/regionfine_keep.png', (w[::4, ::4] * 255).astype('u1'))
