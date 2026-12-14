"""Heights of the buildings on the Redcliffe peninsula, for src/redheights.js.
  python tools/make_heights.py
Automatic readings come from tools/measure_heights.py (shadow lengths in the State's 2022 photos, data/aerial/heights_raw.json); every one listed in AUTO was looked at.
HAND was read from the shadow against a ruler, or from the number of floors. NEW replaces outlines that the map has wrong."""
import json, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
L = {k: json.load(open(f'data/lines/{n}.json', encoding='utf8'))['buildings'] for k, n in (('r', 'redcliffe'), ('c', 'clontarf'))}
AUTO = json.load(open('tools/lines/redcliffe_heights.json'))['auto']
HAND = dict(r11133=24, r482=15, r6157=12, r6267=21, r6303=13, r6304=26, r6309=26, r4869=14, r6116=18, r11844=16, r11845=16, r11854=13, r12302=10, r12904=24, r11464=12, r4517=10, r11760=9,
  c4393=16, c4444=32, c4374=13, c4378=10, c4412=10, c4400=17, c4456=20, c4428=14, c4427=22, c4448=19, c4446=13, c4447=13, c4520=10, c4504=21, c4505=21, c4471=16, c4928=14, c4934=17, c7287=9, c7238=11, c7234=10, c7233=15,
  c7032=7, c7025=7, c7071=7, c7288=7, c7011=19, c7311=17, c7369=12, c7438=10, c7671=9, c7589=10, c12975=14, c12951=18, c12933=14, c12917=14, c22=24, c20=16, c28=20)
at = lambda x, z, s, pts: [[round(x + a / s, 1), round(z + b / s, 1)] for a, b in pts]
NEW = [  # name, height, outline, and a point in the map outline it replaces
  ('Mirada Apartments', 27, at(8430, -24660, 4.1, [(878, 668), (1006, 742), (842, 1003), (742, 938), (840, 780)]), 'c4467'), ('', 24, at(8430, -24660, 4.1, [(772, 590), (874, 664), (836, 778), (740, 934), (640, 880), (700, 780), (690, 690)]), None),
  ('', 19, at(8430, -24660, 4.1, [(553, 345), (752, 462), (722, 520), (515, 385)]), 'c4517'), ('', 26, at(8430, -26020, 3.2, [(812, 612), (990, 612), (985, 682), (880, 662), (812, 662)]), 'r6269'), (None, 0, None, 'r6268'),
  ('', 16, at(8180, -29250, 2.2, [(1070, 1415), (1130, 1412), (1200, 1440), (1226, 1618), (1168, 1620), (1150, 1480), (1070, 1450)]), 'r11800')]
def inside(p, x, z):
    c = False
    for i in range(len(p)):
        a, b = p[i], p[i - 1]
        if (a[1] > z) != (b[1] > z) and x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]: c = not c
    return c
def spot(k):  # a point inside the outline, well away from its edges
    p = L[k[0]][int(k[1:])]['p']; X = [q[0] for q in p]; Z = [q[1] for q in p]; best = None
    for i in range(1, 20):
        for j in range(1, 20):
            x = min(X) + (max(X) - min(X)) * i / 20; z = min(Z) + (max(Z) - min(Z)) * j / 20
            if not inside(p, x, z): continue
            d = min(((x - (a[0] + (b[0] - a[0]) * t)) ** 2 + (z - (a[1] + (b[1] - a[1]) * t)) ** 2) for a, b in zip(p, p[1:] + p[:1]) for t in (0, .25, .5, .75))
            if best is None or d > best[0]: best = (d, x, z)
    return [round(best[1], 1), round(best[2], 1)]
H = {**AUTO, **HAND}; rows = [spot(k) + [h] for k, h in sorted(H.items(), key=lambda q: -q[1])]
new = [dict(n=n, h=h, p=p, old=spot(o) if o else None) for n, h, p, o in NEW]
open('src/redheights.js', 'w', encoding='utf8', newline='\n').write('// Written by tools/make_heights.py: measured heights of buildings on the Redcliffe peninsula, as [x, z, metres], and outlines that replace wrong ones on the map.\nexport const HEIGHTS = ' + json.dumps(rows, separators=(',', ':')) + ';\nexport const OUTLINES = ' + json.dumps(new, separators=(',', ':')) + ';\n')
print(len(rows), 'heights,', len(new), 'outlines')
