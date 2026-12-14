# How wide the streets of the peninsula really are, measured on the aerial photos in data/aerial (not published): the grey strip across the road, at many places along each street.
# Writes data/redcliffe/street_widths.json {name|kind|oneway: [places, kerb to kerb]}.  Run:  python tools/measure_streets.py
import json, os, math, sys, collections, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; cache = {}
def im(i, j):
    if (i, j) not in cache:
        if len(cache) > 80: cache.pop(next(iter(cache)))
        f = f'data/aerial/{i}_{j}.jpg'; cache[i, j] = np.asarray(Image.open(f).convert('RGB')).astype(np.int16) if os.path.exists(f) else None
    return cache[i, j]
def px(x, z):
    u = x / 500; v = z / 500; i, j = math.floor(u), math.floor(v); a = im(i, j); return None if a is None else a[min(2047, int((v - j) * 2048)), min(2047, int((u - i) * 2048))]
out = collections.defaultdict(list); OFF = np.arange(-15, 15.01, 0.25)
for s in ('redcliffe', 'clontarf'):
    for r in json.load(open(f'data/lines/{s}.json', encoding='utf8'))['roads']:
        if r['k'] not in ('residential', 'tertiary', 'secondary', 'primary', 'unclassified') or r.get('br') or not r.get('n'): continue
        p = r['p']; d = 8.0; acc = 0
        for a, b in zip(p, p[1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            if L < 1: continue
            tx, tz = (b[0] - a[0]) / L, (b[1] - a[1]) / L
            while d < L - 4:
                x, z = a[0] + tx * d, a[1] + tz * d; row = []
                for o in OFF:
                    c = [px(x - tz * o + tx * e, z + tx * o + tz * e) for e in (-1, 0, 1)]; c = [q for q in c if q is not None]
                    if not c: row = None; break
                    q = np.median(c, axis=0); row.append(q.max() - q.min() < 24 and 55 < q.mean() < 160)
                if row:
                    m = len(OFF) // 2; ok = [i for i in range(m - 6, m + 7) if row[i]]
                    if len(ok) > 9:
                        l = h = m
                        while l > 1 and (row[l] or row[l - 1] or row[l - 2]): l -= 1
                        while h < len(OFF) - 2 and (row[h] or row[h + 1] or row[h + 2]): h += 1
                        out[f"{r['n']}|{r['k']}|{r.get('ow', 0)}|{r['w']}"].append((OFF[h] - OFF[l], -OFF[l], OFF[h]))
                d += 12
            d = max(4.0, d - L)
R = {k: [len(v), *[round(float(x), 1) for x in np.median(np.array(v), axis=0)]] for k, v in out.items() if len(v) >= 5}
json.dump(R, open('data/redcliffe/street_widths.json', 'w'), indent=0); w = [v[1] for k, v in R.items() if '|residential|0' in k]; print(len(R), 'residential', np.percentile(w, [5, 25, 50, 75, 95]))
for k, v in sorted(R.items(), key=lambda q: -q[1][0]):
    if '|residential|0' not in k and v[0] > 11: print(k, v)
# the widths the game uses: kerb to kerb less the two parking strips of 2 m; driveways and bare verges make the measurement a little wide, so take 92 %
T = {}
for k, v in R.items():
    n, kind, ow, w = k.split('|')
    if ow == '1' or kind not in ('residential', 'tertiary', 'secondary', 'unclassified') or v[0] < 8: continue
    lo, hi = {'secondary': (9, 12.5), 'tertiary': (7, 11)}.get(kind, (5.6, 9)); T[f'{n}|{kind}'] = round(min(hi, max(lo, v[1] * 0.92 - 4)), 1)
open('src/streetwidths.js', 'w', encoding='utf8', newline='\n').write('// Written by tools/measure_streets.py: widths of the streets of the Redcliffe peninsula between the parking strips, measured on aerial photos.\nexport const WIDTHS = ' + json.dumps(T, separators=(',', ':')) + ';\n'); print(len(T), 'streets')
