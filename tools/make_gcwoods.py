# Where the trees of the Gold Coast stand outside the suburbs along the railway, for src/wildwood.js: forests, mangroves, gardens, parks and the beach front, never on a house, a road or water.
# Run after tools/make_goldcoast.py:  python tools/make_gcwoods.py   -> woods/gcnorth.png, woods/gcsouth.png and their lines in woods/woods.json
import json, glob, gzip, struct, math, re, numpy as np, cv2
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt
src = open('tools/make_goldcoast.py', encoding='utf8').read().split('# streets close together')[0]; G = {}; exec(compile(src, 'make_goldcoast', 'exec'), G)      # the same shapes as the picture of the coast
by, land, B0 = G['by'], G['land'], G['B']; B = (16000, 28000, 52400, 80250); C = 8; W, H = round((B[2] - B[0]) / C), round((B[3] - B[1]) / C); P = lambda c: [((x - B[0]) / C, (z - B[1]) / C) for x, z in c]
im = Image.new('L', (W, H), 8); g = ImageDraw.Draw(im); KIND = dict(homes=8, work=8, field=0, park=10, golf=10, scrub=5, wood=11, wet=3, rock=0, sand=0, water=0)
dry = np.zeros((H, W), 'uint8')
for k in ('homes', 'work', 'field', 'park', 'golf', 'scrub', 'wood', 'wet', 'rock', 'sand'):
    for a, q, _ in sorted(by[k], key=lambda t: -t[0]): g.polygon(P(q), fill=KIND[k])
M = np.array(im); wat = Image.new('L', (W, H), 0); g = ImageDraw.Draw(wat)
for a, q, _ in sorted(by['water'], key=lambda t: -t[0]): g.polygon(P(q), fill=1)
for q in by.get('water-', []): g.polygon(P(q), fill=0)
L = np.array(land.resize((round((B0[2] - B0[0]) / C), round((B0[3] - B0[1]) / C)), Image.BILINEAR))[:H, :W]; sea = L < 128; wat = np.array(wat) > 0
big = cv2.morphologyEx(sea.astype('uint8'), cv2.MORPH_OPEN, np.ones((75, 75), 'uint8')) > 0      # the open ocean
M[(M == 3) & (edt(~(sea | wat)) * C < 500) & (np.arange(H)[:, None] * C + B[1] < 56000)] = 4      # the wetlands by the Broadwater are mangroves
front = (edt(~big) * C < 190) & ((M == 8) | (M == 10)) & (np.arange(W)[None] * C + B[0] > 38000); M[front] = 9
no = ((sea | wat) & (M != 4)).astype('uint8')
# houses
raw = np.frombuffer(open('goldcoast/data/index.bin', 'rb').read(), '<i4').reshape(-1, 8); files = {}; n = 0

for u, v, num, nt, tall, off, ln, fine in raw:
    f = f'goldcoast/data/{u // 6}_{v // 6}.gcb'; b = files.get(f) or files.setdefault(f, open(f, 'rb').read()); d = gzip.decompress(b[off:off + ln]); k = struct.unpack_from('<I', d, 0)[0]; a = np.frombuffer(d, '<i2', k * 8, 4).reshape(-1, 8)
    for q in a:
        x, z = u * 800 + 400 + q[0] / 64, v * 800 + 400 + q[1] / 64; i, j = int((x - B[0]) / C), int((z - B[1]) / C)
        if 1 < i < W - 1 and 1 < j < H - 1:
            no[j, i] = 1; n += 1
            for s in (-1, 1):
                for t in (-1, 1): no[int((z + s * 4.5 - B[1]) / C), int((x + t * 5.5 - B[0]) / C)] = 1
    p = 4 + k * 16      # the large buildings: the square of ground each covers
    while p < len(d):
        kk, nv, ni, na = struct.unpack_from('<4I', d, p); p += 16; A = np.frombuffer(d, '<i2', 3 * nv, p).astype('i8'); xyz = [((np.cumsum(A[c * nv:(c + 1) * nv]) + 32768) % 65536 - 32768) / 32 for c in (0, 1, 2)]; pad = lambda s: (s + 3) & ~3
        p += pad(6 * nv) + pad(3 * nv) * 2 + pad(2 * ni); an = np.frombuffer(d, '<i4', na * 3, p).reshape(-1, 3); p += pad(12 * na); ct = struct.unpack_from('<I', d, p)[0]; p += 4 + 8 * ct
        for e in range(na):
            s0, s1 = an[e, 0], an[e + 1, 0] if e + 1 < na else nv
            if s1 <= s0: continue
            X, Z = xyz[0][s0:s1] + u * 800 + 400, xyz[2][s0:s1] + v * 800 + 400; c = cv2.convexHull(np.int32(np.stack([(X - B[0]) / C * 16, (Z - B[1]) / C * 16], 1))); cv2.fillPoly(no, [c], 1, shift=4); cv2.polylines(no, [c], True, 1, 1, shift=4)
print(n, 'houses')
# roads
rb = open('data/regionroads.bin', 'rb').read(); nr, npt, nb, _ = struct.unpack_from('<4i', rb, 0); pt = np.frombuffer(rb, '<i2', npt * 2, 16 + nr * 16).reshape(-1, 2).astype('i8'); a = 0; far = np.zeros_like(no)
for i in range(nr):
    o = 16 + i * 16; w = rb[o + 1] / 5; c = struct.unpack_from('<H', rb, o + 6)[0]; x, z = struct.unpack_from('<2i', rb, o + 8); q = np.stack([x + np.cumsum(pt[a:a + c, 0]), z + np.cumsum(pt[a:a + c, 1])], 1) / 4; a += c
    if q[:, 0].max() < B[0] or q[:, 0].min() > B[2] or q[:, 1].max() < B[1] or q[:, 1].min() > B[3]: continue
    cv2.polylines(no, [np.int32((q - [B[0], B[1]]) / C * 16)], False, 1, max(1, math.ceil((w - 1) / C)), shift=4); cv2.polylines(far, [np.int32((q - [B[0], B[1]]) / C * 16)], False, 1, 1, shift=4)
M[(M == 8) & (edt(far == 0) * C > 110)] = 0      # gardens only where there are streets
# the built suburbs have their own trees
for f in glob.glob('data/lines/*.json') + glob.glob('data/dream*.json'):
    m = (json.load(open(f, encoding='utf8')) or {}); p = m.get('meta', {}).get('poly') if isinstance(m, dict) else None
    if p and max(q[1] for q in p) > B[1]: cv2.fillPoly(no, [np.int32((np.array(p) - [B[0], B[1]]) / C * 16)], 1, shift=4)
M[no > 0] = 0; O = 'woods/'; info = json.load(open(O + 'woods.json'))
for name, a, b in (('gcnorth', 0, H // 2), ('gcsouth', H // 2, H)): cv2.imwrite(O + name + '.png', M[a:b], [cv2.IMWRITE_PNG_COMPRESSION, 9]); info[name] = [B[0], B[1] + a * C, C, C, W, b - a]
json.dump(info, open(O + 'woods.json', 'w'), separators=(',', ':')); print({int(i): round(int((M == i).sum()) * C * C / 1e4) for i in np.unique(M)}, 'ha')
cv2.imwrite('tools/dev/gcw.png', cv2.resize(np.take(np.array([[90, 110, 110], [30, 90, 30], [0, 0, 0], [70, 120, 60], [40, 160, 60], [90, 160, 120], [0] * 3, [0] * 3, [120, 200, 170], [60, 220, 250], [90, 230, 120], [30, 90, 30]], 'uint8'), M, 0)[::1][2000:5500, 1800:3750], (780, 1400), interpolation=cv2.INTER_AREA))
