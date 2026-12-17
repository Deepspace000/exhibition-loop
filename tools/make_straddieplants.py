"""Plants of North and South Stradbroke Island and the water of its lakes, from the land data of Astra's model.   python tools/make_straddieplants.py <its source folder>
Writes stradbroke/plants.bin (6 bytes a plant, by 800 m squares) and stradbroke/lakes.json (how far every spot is from the shore of each lake)."""
import base64, gzip, io, json, math, os, sys
import cv2, numpy as np, shapely as sh
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter, label
S = sys.argv[1]; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'stradbroke')
rat, off = np.array([98782.386 / 98837, 110750 / 110805]), np.array([42772.773138, 23811.25])      # from the model's own metres to ours
WIDE = dict(residential=6.4, secondary=8, tertiary=7, unclassified=5.6, secondary_link=6, service=4.5, track=3.4, runway=28, footway=1.8, path=1.3, steps=1.5)
# 0 scribbly gum, 1 wallum banksia, 2 coast banksia, 3 paperbark, 4 horsetail she-oak, 5 pandanus, 6 cypress pine, 7 cabbage palm, 8 grass tree, 9 spinifex, 10 reeds (grey sedge), 11 swamp sedge, 12 goat's foot vine
rng = np.random.default_rng(1770); out = {}; lakes = []; tally = np.zeros(13, int)
for k in (0, 1):
    z = np.load(f'{S}/design{k}.npz', allow_pickle=False); X, Z, d = (int(z[q]) for q in 'XZd'); wc, wet, pond, sand, dist = z['wc'], z['wet'], z['pond'].copy(), z['sand'], z['dist'].astype(float); y = z['elev'] / 64.; nj, ni = wc.shape
    if k: pond[round((16450 - Z) / d):round((17600 - Z) / d)] = False
    I = json.loads(gzip.open(f'{S}/layout{k}.gz').read()); no = np.zeros(wc.shape, 'uint8'); px = lambda p: np.int32(np.rint((np.asarray(p) - [X, Z]) / d * 16))
    for t, g in I['p']:
        for l in sh.get_parts(sh.from_wkb(bytes.fromhex(g) if isinstance(g, str) else g)):
            q = sh.get_coordinates(l)
            if len(q) > 1: cv2.polylines(no, [px(q)], False, 1, max(1, math.ceil((WIDE.get(t, 4) + 3) / d)), shift=4)
    for x, zz, w, l, a, *_ in I['b']: r = math.hypot(w, l) / 2 + 2; cv2.circle(no, tuple(int(v) for v in px([x, zz])), int(r / d * 16), 1, -1, shift=4)
    rock = (np.arange(ni)[None] * d + X > 7950) & (np.arange(nj)[:, None] * d + Z < -25800) & (dist < 26) & ~sand; pd = edt(~pond) * d; marsh = (wc == 90) | wet & (y < 6); gy, gx = np.gradient(y, d); slope = np.hypot(gx, gy)
    land = (dist > 4) & ~pond & (no == 0) & (slope < .9); tree = np.isin(wc, (10, 20)) | (wc == 80) & land; bush = land & ~sand & ~rock & (wc != 95) & (wc != 60)
    noise = lambda s, q: (lambda n: n / n.std())(gaussian_filter(np.random.default_rng(q + k * 50).standard_normal(wc.shape).astype('float32'), s / d)); n1, n2, n3 = noise(60, 1), noise(25, 2), noise(220, 3)
    town = cv2.dilate(no, np.ones((5, 5), 'uint8')) > 0
    P = {}        # plants for every 1000 square metres
    P[0] = np.where(bush & (pd > 25) & ~marsh & (dist > 60) & (n3 > -.3), .55, 0); P[1] = np.where(bush & ~marsh & (dist > 60) & (pd > 15) & (n1 > 0), .75, 0); P[2] = np.where(bush & (dist < 125) & (dist > 14) & ~marsh, 1.5, 0) + np.where(rock & land, .4, 0)
    P[3] = np.where(bush & (pd < 60) & (n2 > -.6), 5, 0) + np.where(land & marsh & (n1 > .1), 1.6, 0); P[4] = np.where(land & (dist > 26) & (dist < 100) & ~sand & ~rock & (wc != 95) & ~marsh & (n2 > .1), 4, 0)
    P[5] = np.where(land & (dist < 60) & (dist > 9) & ((np.arange(nj)[:, None] * d + Z < -24000) | (n1 > .9)) & (wc != 95) & ~marsh & (~sand | (dist > 35)) & (n2 > .2), 3.2, 0); P[6] = np.where(bush & (dist > 35) & (dist < 127) & ~marsh & (n1 < -.5), .9, 0); P[7] = np.where(land & marsh & (n2 > .6), 2.2, 0)
    P[8] = np.where(bush & ~marsh & (dist > 70) & (pd > 12) & (n2 > .25), 2.4, 0); P[9] = np.where(land & sand & (dist > 16) & (dist < 110) & (n2 > -.1), 26, 0); P[12] = np.where(land & sand & (dist > 13) & (dist < 45) & (n1 > .4), 7, 0); P[11] = np.where(land & marsh & (n1 < .2), 3.5, 0)
    gone = cv2.dilate(no, np.ones((3, 3), 'uint8')) > 0
    # reeds: in the shallows of the lakes, in long beds with open shore between them. They are counted from the smooth shore line below.
    sm = gaussian_filter((np.where(pond, edt(pond) - .5, .5 - edt(~pond)) * d).clip(-60, 250).astype('float32'), .8); P[10] = np.where((sm > 0) & (sm < 34) & (n1 > -.15), 230 * np.clip(1.1 - sm / 34, 0, 1), 0)
    for i, p in P.items():
        if i != 10: p = np.where(town & (i in (0, 1, 8, 6)) | gone & (i == 3), p * .25, p)
        c = rng.poisson(p * d * d / 1000); j, i2 = np.nonzero(c); r = c[j, i2]; j, i2 = np.repeat(j, r), np.repeat(i2, r); xy = np.stack([i2 + rng.random(len(j)) - .5, j + rng.random(len(j)) - .5], 1) * d + [X, Z]; w = xy * rat + off; tally[i] += len(w)
        for u, v, fx, fz, s in zip(*(np.floor(w / 800).astype(int).T), *((w / 800 % 1).T), rng.random(len(w))): out.setdefault((u, v), []).append((int(fx * 65535), int(fz * 65535), i, int(s * 255)))
    L, n = label(pond); size = np.bincount(L.ravel())
    for q in np.nonzero(size * d * d > 12000)[0]:
        if not q: continue
        j, i2 = np.nonzero(L == q); a, b, c, e = max(0, i2.min() - 8), min(ni, i2.max() + 9), max(0, j.min() - 8), min(nj, j.max() + 9); o = np.where(L[c:e, a:b] == q, sm[c:e, a:b], np.minimum(sm[c:e, a:b], 0)); im = cv2.resize(np.clip(128 + o * 1.5, 0, 255).astype('uint8'), None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC); reed = cv2.resize(np.clip(128 + n1[c:e, a:b] * 60, 0, 255).astype('uint8'), None, fx=2, fy=2)
        ok, png = cv2.imencode('.png', np.dstack([np.zeros_like(im), reed, im])); p0 = np.array([a - .5, c - .5]) * d + [X, Z]; p1 = np.array([b - .5, e - .5]) * d + [X, Z]; p0, p1 = p0 * rat + off, p1 * rat + off; mid = (p0 + p1) / 2
        brown = k == 0 and (c + e) / 2 * d + Z < -19300; C = []
        if abs(mid[0] - 40065) < 700 and abs(mid[1] - 3884) < 900: cs = cv2.findContours((im > 115).astype('uint8'), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]; cs = max(cs, key=len)[:, 0][::4]; C = [[round(float(v), 1) for v in p0 + (p1 - p0) * ((t + .5) / [im.shape[1], im.shape[0]])] for t in cs]; print('Brown Lake', mid, len(C), 'points')
        lakes.append(dict(b=[round(float(v), 1) for v in (*p0, *p1)], y=round(float(np.median(y[j, i2])), 2), k='brown' if brown else 'clear', i=base64.b64encode(png).decode(), **({'shore': C} if C else {})))
head, body, at = [], b'', 0
for (u, v), q in sorted(out.items()): q = np.array(sorted(q, key=lambda t: t[2]), 'uint16'); head.append([int(u), int(v), at, len(q)]); at += len(q); body += np.column_stack([q[:, 0], q[:, 1], q[:, 2] << 8 | q[:, 3]]).astype('<u2').tobytes()
H = json.dumps(head, separators=(',', ':')).encode(); H += b' ' * (-len(H) % 4); open(f'{D}/plants.bin', 'wb').write(gzip.compress(np.array([len(H)], '<u4').tobytes() + H + body, 9, mtime=0)); json.dump(lakes, open(f'{D}/lakes.json', 'w'), separators=(',', ':'))
print(dict(enumerate(tally.tolist())), tally.sum(), 'plants', os.path.getsize(f'{D}/plants.bin') // 1024, 'KB', len(lakes), 'lakes', os.path.getsize(f'{D}/lakes.json') // 1024, 'KB')
