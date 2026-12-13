"""One real roof colour for every building, read from the State's aerial photos (tools/fetch_aerial.py first).
Writes data/roofs.json: for the city file and each line file, one number per building in file order (0xRRGGBB, 0 = no clear reading).
The game uses a reading only where the map data records no roof colour. Run again after any map file is rebuilt.
  python -u tools/make_roofs.py                 all buildings
  python -u tools/make_roofs.py check 7 -6      also writes data/aerial/check_7_-6.jpg: the photo beside the colours read from it
How a colour is read: the points inside the outline (pulled in a little from the edge), without tree tops, the middle-to-bright part
(so the shaded side of a roof and dark solar panels do not count), then the middle value. All readings are darkened by a fifth and bright roofs held at a pale grey,
because the photo already has the sun in it and the game's sun lights the roof again (measured against the old hand-picked roof colours). Tall buildings lean in an aerial photo, so their outline does not show their roof: no reading."""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fetch_aerial import sections, SIZE, PX, OUT
K = PX / SIZE; cache = {}

def square(i, j):
    k = (i, j)
    if k not in cache:
        if len(cache) > 16: cache.pop(next(iter(cache)))
        f = f'{OUT}/{i}_{j}.jpg'; cache[k] = np.asarray(Image.open(f).convert('RGB')) if os.path.exists(f) else None
    return cache[k]

def crop(x0, z0, x1, z1):      # metres -> points of the photo, joined across squares
    c0, r0, c1, r1 = math.floor(x0 * K), math.floor(z0 * K), math.ceil(x1 * K), math.ceil(z1 * K)
    out = np.zeros((r1 - r0, c1 - c0, 3), np.uint8); ok = np.zeros((r1 - r0, c1 - c0), bool)
    for i in range(c0 // PX, (c1 - 1) // PX + 1):
        for j in range(r0 // PX, (r1 - 1) // PX + 1):
            t = square(i, j)
            if t is None: continue
            a0, a1, b0, b1 = max(c0, i * PX), min(c1, (i + 1) * PX), max(r0, j * PX), min(r1, (j + 1) * PX)
            out[b0 - r0:b1 - r0, a0 - c0:a1 - c0] = t[b0 - j * PX:b1 - j * PX, a0 - i * PX:a1 - i * PX]; ok[b0 - r0:b1 - r0, a0 - c0:a1 - c0] = True
    return out, ok, c0, r0

def colour(b):
    p = b.get('p') or []
    if len(p) < 3: return 0
    X = [q[0] for q in p]; Z = [q[1] for q in p]; area = abs(sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))) / 2
    if (b.get('h') or 6) * 0.27 > 0.3 * math.sqrt(max(area, 1)): return 0      # leans too far for its size
    out, ok, c0, r0 = crop(min(X) - 1, min(Z) - 1, max(X) + 1, max(Z) + 1)
    m = Image.new('L', (out.shape[1], out.shape[0]), 0); ImageDraw.Draw(m).polygon([(x * K - c0, z * K - r0) for x, z in p], fill=255)
    m = m.filter(ImageFilter.MinFilter(7 if area > 120 else 5 if area > 40 else 3)); px = out[(np.asarray(m) > 0) & ok].astype(np.float32)
    if len(px) < 20: return 0
    r, g, bl = px.T; keep = px[~((g > r + 10) & (g > bl + 18) | (px.max(axis=1) < 80) & (g >= r) & (g >= bl))]      # tree tops and lawn, and the dark under trees (a roof's own shade is bluish)
    if len(keep) < max(20, 0.3 * len(px)): return 0
    v = keep.max(axis=1); lo, hi = np.percentile(v, [50, 95]); c = np.median(keep[(v >= lo) & (v <= hi)], axis=0)
    c = c * min(0.8, 196 / max(float(c.max()), 1)); return (int(c[0]) << 16) | (int(c[1]) << 8) | int(c[2])

if __name__ == '__main__':
    os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); R = {}; got = n = 0; chk = [int(a) for a in sys.argv[2:4]] if len(sys.argv) > 3 and sys.argv[1] == 'check' else None; drawn = []
    for name, B in sections():
        C = [colour(b) for b in B]; n += len(B); got += sum(1 for c in C if c); print(name, len(B), 'buildings,', sum(1 for c in C if c), 'with a reading', flush=True)
        R[name] = {'n': len(B), 'k': sum(math.floor(b['p'][0][0]) + math.floor(b['p'][0][1]) for b in B if b.get('p')) % 1000000007, 'c': C}      # n and k: the game checks that the colours belong to this map file
        if chk: drawn += [(b['p'], c) for b, c in zip(B, C) if b.get('p') and chk[0] * SIZE - 50 < b['p'][0][0] < (chk[0] + 1) * SIZE + 50 and chk[1] * SIZE - 50 < b['p'][0][1] < (chk[1] + 1) * SIZE + 50]
    json.dump(R, open('data/roofs.json', 'w'), separators=(',', ':')); print('data/roofs.json:', got, 'of', n, 'buildings,', os.path.getsize('data/roofs.json') // 1024, 'KB')
    if chk:
        t = square(*chk); a = Image.fromarray(t); d = Image.new('RGB', a.size, (58, 72, 52)); D = ImageDraw.Draw(d)
        for p, c in drawn: D.polygon([((x - chk[0] * SIZE) * K, (z - chk[1] * SIZE) * K) for x, z in p], fill=((c >> 16) & 255, (c >> 8) & 255, c & 255) if c else (255, 0, 255), outline=(20, 20, 20))
        s = Image.new('RGB', (a.width * 2, a.height)); s.paste(a, (0, 0)); s.paste(d, (a.width, 0)); s = s.resize((2048, 1024), Image.LANCZOS); s.save(f'{OUT}/check_{chk[0]}_{chk[1]}.jpg', quality=88); print('check picture written (pink = no reading)')
