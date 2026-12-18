# The Glass House Mountains as ground of their own: exact heights every 5 m, and where each peak is bare rock, scrub or forest.
# Heights: the State's survey (Queensland Government elevation service), kept in data/northline/peaks (not published).
#   python tools/make_glasspeaks.py   -> peaks/gh.json, peaks/<name>.bin, woods/gh_<name>.png and their lines in woods/woods.json
# peaks/<name>.bin (gzip): the heights in tenths of a metre (each row as steps from the one before), then for every point "hill" (part of the peak, not the flat land round it)
# and "cover" (255 forest ... 0 bare rock). The game draws them in src/glasspeaks.js; the trees stand where woods/gh_<name>.png says (src/wildwood.js).
import io, json, os, gzip, time, urllib.request, urllib.parse, numpy as np, cv2
from PIL import Image
ST = 5; RAW = 'data/northline/peaks/'; os.makedirs(RAW, exist_ok=True); os.makedirs('peaks', exist_ok=True); EDGE = -54750      # (EDGE: where the two pictures of the plain map meet)
# name, [x0, z0, x1, z1] (sides are multiples of 40 m), the tops [name, x, z]
PEAKS = [('beerwah', [-15370, -63100, -12770, -60500], [['Mount Beerwah', -14070, -61800]]),
         ('coonowrin', [-12500, -62700, -10500, -60700], [['Mount Coonowrin', -11500, -61700]]),
         ('ngungun', [-9940, -62360, -8220, -60640], [['Mount Ngungun', -9080, -61500]]),
         ('coochin', [-10280, -66080, -8480, -64280], [['Coochin Hills', -9380, -65180]]),
         ('tibrogargan', [-8600, -60000, -6920, -57640], [['Mount Tibrogargan', -7870, -58490]]),
         ('tibberoowuccum', [-10020, -58870, -8620, -57470], [['Mount Tibberoowuccum', -9320, -58170]]),
         ('tunbubudla', [-13700, -55790, -10500, -53270], [['Mount Tunbubudla', -11900, -54500]]),
         ('beerburrum', [-9700, -57110, -7020, -54750], [['Mount Beerburrum', -7700, -55290]]),
         ('wildhorse', [-3430, -58700, -2230, -57500], [['Wild Horse Mountain', -2830, -58100]])]
U = 'https://spatial-img.information.qld.gov.au/arcgis/rest/services/Elevation/DEM_TimeSeries_AllUsers/ImageServer/exportImage?'
def grab(x0, z0, nx, nz, st):      # the server wants dots that are square in degrees: asked so, then set to metres across
    d = st / 110750; mx = int(nx * st / 98782.386 / d) + 3; raw = np.zeros((nz, mx), 'f4'); step = 900; lon0 = 153.027 + x0 / 98782.386; lat0 = -27.455 - z0 / 110750
    for a in range(0, nz, step):
        for b in range(0, mx, step):
            w, h = min(step, mx - b), min(step, nz - a); X = lon0 + (b - .5) * d; Z = lat0 - (a - .5) * d
            q = dict(bbox=f'{X},{Z - h * d},{X + w * d},{Z}', bboxSR=4326, imageSR=4326, size=f'{w},{h}', format='tiff', pixelType='F32', interpolation='RSP_BilinearInterpolation', f='image')
            for k in range(5):
                try: t = urllib.request.urlopen(urllib.request.Request(U + urllib.parse.urlencode(q), headers={'User-Agent': 'terrain-model/1.0'}), timeout=180).read(); raw[a:a + h, b:b + w] = np.array(Image.open(io.BytesIO(t))); break
                except Exception as e: print(str(e)[:80], flush=True); time.sleep(6)
    u = np.arange(nx) * st / 98782.386 / d; i = np.minimum(u.astype(int), mx - 2); f = (u - i).astype('f4'); return raw[:, i] * (1 - f) + raw[:, i + 1] * f
ss = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
# the forest of the plain map (its dark green), as src/wildwood.js reads it
JS, JN = json.load(open('data/region.json', encoding='utf8'))['box'], json.load(open('data/regionnorth.json', encoding='utf8'))['box']
PIC = {k: np.asarray(Image.open(f).convert('RGB')).astype(int) for k, f in (('S', 'data/region.webp'), ('N', 'data/regionnorth.webp'))}
def base(x, z):
    out = np.zeros(x.shape, bool)
    for k, z0, z1 in (('N', JN[1], EDGE), ('S', EDGE, JS[3])):
        p = PIC[k]; h, w = p.shape[:2]; i = np.clip(((x - JS[0]) / (JS[2] - JS[0]) * w).astype(int), 0, w - 1); j = np.clip(((z - z0) / (z1 - z0) * h).astype(int), 0, h - 1); c = p[j, i]
        out |= (z >= z0) & (z < z1) & (c[..., 1] - c[..., 0] > 18) & (c[..., 0] < 112) & (c[..., 2] < c[..., 1])
    return out
info = json.load(open('woods/woods.json')); NL = {n: (v, np.asarray(Image.open(f'woods/{n}.png'))) for n, v in info.items() if n.startswith('nl_')}; out = []
for name, (x0, z0, x1, z1), tops in PEAKS:
    nx, nz = (x1 - x0) // ST + 1, (z1 - z0) // ST + 1; f = RAW + name + '.npy'
    if not os.path.exists(f): np.save(f, grab(x0, z0, nx, nz, ST))
    H = np.load(f).astype('f4'); bad = (H < -20) | (H > 700) | ~np.isfinite(H)
    if bad.any(): H = cv2.inpaint(np.where(bad, 0, H), bad.astype('u1'), 5, cv2.INPAINT_NS) if bad.mean() < .2 else np.where(bad, 0, H)
    gz, gx = np.gradient(H, ST); sl = np.degrees(np.arctan(np.hypot(gx, gz))); slw = cv2.GaussianBlur(sl, (0, 0), 8)
    low = cv2.GaussianBlur(cv2.erode(H, np.ones((81, 81), 'u1')), (0, 0), 25); rise = H - low
    hill = np.maximum(ss(9, 17, slw), ss(25, 45, rise)); hill = cv2.GaussianBlur(hill, (0, 0), 3)
    cover = cv2.GaussianBlur(1 - ss(30, 45, cv2.GaussianBlur(sl, (0, 0), 1)), (0, 0), 1)
    d = np.round(H * 10).astype('<i2'); d[:, 1:] -= d[:, :-1].copy()
    open(f'peaks/{name}.bin', 'wb').write(gzip.compress(d.tobytes() + np.round(hill * 255).astype('u1').tobytes() + np.round(cover * 255).astype('u1').tobytes(), 9, mtime=0))
    for t in tops: i, j = (t[1] - x0) // ST, (t[2] - z0) // ST; w = H[j - 30:j + 31, i - 30:i + 31]; a, b = np.unravel_index(w.argmax(), w.shape); t[1], t[2] = int(x0 + (i - 30 + b) * ST), int(z0 + (j - 30 + a) * ST); t.append(round(float(w.max()), 1))
    out.append(dict(id=name, box=[x0, z0, x1, z1], nx=int(nx), nz=int(nz), tops=tops))
    # ---- the trees: every 8 m. On the peak by how steep it is (1 forest, 6 scattered, 7 a few low ones, none on the rock); on the flat land round it what was there already
    C = 8; wx, wz = (x1 - x0) // C, (z1 - z0) // C; X, Z = np.meshgrid(x0 + (np.arange(wx) + .5) * C, z0 + (np.arange(wz) + .5) * C); at = lambda a: cv2.remap(a.astype('f4'), ((X - x0) / ST).astype('f4'), ((Z - z0) / ST).astype('f4'), cv2.INTER_LINEAR)
    s8, h8 = at(cv2.GaussianBlur(sl, (0, 0), 1.2)), at(hill); flat = np.where(base(X, Z), 1, 0).astype('u1')
    for n, ((ax, az, ca, cb, aw, ah), im) in NL.items():
        i, j = np.floor((X - ax) / ca).astype(int), np.floor((Z - az) / cb).astype(int); ok = (i >= 0) & (j >= 0) & (i < aw) & (j < ah); flat[ok] = im[j[ok], i[ok]]
    k = np.where(h8 > .5, np.where(s8 < 32, 1, np.where(s8 < 39, 6, np.where(s8 < 46, 7, 0))), flat).astype('u1')
    Image.fromarray(k, 'L').save(f'woods/gh_{name}.png', optimize=True); info['gh_' + name] = [x0, z0, C, C, int(wx), int(wz)]
    print(name, nx, nz, 'top %.0f m' % H.max(), 'rock ha %.1f' % (((cover < .5) & (hill > .5)).sum() * ST * ST / 1e4), 'steepest %.0f deg' % sl.max(), os.path.getsize(f'peaks/{name}.bin') // 1024, 'KB', flush=True)
json.dump(dict(step=ST, peaks=out), open('peaks/gh.json', 'w'), separators=(',', ':')); json.dump(info, open('woods/woods.json', 'w'), separators=(',', ':'))
