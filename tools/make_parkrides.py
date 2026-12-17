"""The roller coasters of Dreamworld and Movie World for src/themeparks.js: the course of each track from the map (OpenStreetMap),
with heights worked out from the map's levels and the real height of the ride. Run: python tools/make_parkrides.py data/goldline/au/corridor.pickle"""
import pickle, json, math, sys
N, WY, RL = pickle.load(open(sys.argv[1], 'rb'))
gx = lambda q: ((q['lon'] - 153.027) * 98782.386, -(q['lat'] + 27.455) * 110750)
# name: (highest point in metres, colour of the rails, colour of the posts)
RIDES = {'Steel Taipan': (39, 0xe0762a, 0x3b4147), 'The Gold Coaster': (36, 0xe8b02a, 0xe9ebe9), 'Lost Mine Mayhem': (15, 0x8a5a34, 0x6b4a2e), "Kenny's Forest Flyer": (9, 0x2f7fc0, 0xe9ebe9), 'Jungle Rush': (12, 0x3f7a3a, 0x6b4a2e), 'Big Red Boat': (6, 0xd8402c, 0xe9ebe9),
         'DC Rivals Hypercoaster': (61, 0x6a3fa0, 0x2f9a5a), 'Superman Escape': (40, 0xc8342c, 0x2f5fb0), 'Green Lantern Coaster': (20, 0x3fae49, 0x2f7a3a), 'Road Runner Rollercoaster': (9, 0xf2a91d, 0x2f7fc0), 'Storm Coaster': (0, 0, 0)}
out = []
for name, (top, rail, post) in RIDES.items():
    if not top: continue
    L = [(q['nodes'], int(q['tags'].get('layer', 0)), [gx(a) for a in q['geometry']]) for q in WY.values() if q['tags'].get('roller_coaster') == 'track' and q['tags'].get('name') == name]
    L.sort(key=lambda a: -len(a[0])); nd, la, p = L.pop(0); nd = list(nd); ls = [la] * len(p); p = list(p); go = True
    while go:
        go = False
        for i, (n2, l2, p2) in enumerate(L):
            m = len(p2) - 1
            if n2[0] == nd[-1]: nd += n2[1:]; ls += [l2] * m; p += p2[1:]
            elif n2[-1] == nd[-1]: nd += n2[::-1][1:]; ls += [l2] * m; p += p2[::-1][1:]
            elif n2[-1] == nd[0]: nd = n2[:-1] + nd; ls = [l2] * m + ls; p = p2[:-1] + p
            elif n2[0] == nd[0]: nd = n2[::-1][:-1] + nd; ls = [l2] * m + ls; p = p2[::-1][:-1] + p
            else: continue
            L.pop(i); go = True; break
    loop = nd[0] == nd[-1]; D = [0]
    for a, b in zip(p, p[1:]): D.append(D[-1] + math.dist(a, b))
    T = D[-1]; n = max(24, round(T / 4)); S = []; j = 0
    for i in range(n + 1):
        d = T * i / n
        while j < len(D) - 2 and D[j + 1] < d: j += 1
        f = (d - D[j]) / max(1e-6, D[j + 1] - D[j]); S.append([p[j][k] + (p[j + 1][k] - p[j][k]) * f for k in (0, 1)] + [ls[j]])
    if loop: S = S[:-1]
    m = len(S); get = (lambda i: i % m) if loop else (lambda i: max(0, min(m - 1, i)))
    # the hills: the map's levels smoothed, with the longest straight piece as the climb to the top and lower and lower waves after it
    turn = [abs((math.atan2(S[get(i + 2)][1] - S[i][1], S[get(i + 2)][0] - S[i][0]) - math.atan2(S[i][1] - S[get(i - 2)][1], S[i][0] - S[get(i - 2)][0]) + math.pi) % (2 * math.pi) - math.pi) for i in range(m)]
    run = max(range(m), key=lambda i: next((k for k in range(m // 3) if turn[get(i + k)] > 0.13), m // 3)); ln = next((k for k in range(m // 3) if turn[get(run + k)] > 0.13), m // 3)
    peak = run + ln; lay = max(1, max(q[2] for q in S)); H = []
    for i in range(m):
        k = (i - peak) % m if loop else i - peak; sm = sum(S[get(i + a)][2] for a in range(-3, 4)) / 7 / lay
        if loop and k > m - ln or not loop and -ln < k <= 0: w = 1 + ((k - m if loop else k) / ln)      # climbing
        else:
            f = (k if k >= 0 else m - ln + k) / max(1, m - ln); w = (1 - f) ** 0.8 * (0.5 + 0.5 * math.cos(k * 4 / max(38, top * 2.6) * 2 * math.pi * 0.75))
        H.append(max(0.06, w * 0.8 + sm * 0.2 if w > 0.05 else sm * 0.25))
    for _ in range(3): H = [(H[get(i - 1)] + 2 * H[i] + H[get(i + 1)]) / 4 for i in range(m)]
    q = max(H); H = [1.2 + h / q * (top - 1.2) for h in H]
    # where the track passes over itself the piece on the higher level stays at least 4.5 m above the other
    for _ in range(3):
        for i in range(m):
            for j in range(i + 6, m):
                if loop and m - (j - i) < 6 or math.dist(S[i][:2], S[j][:2]) > 3.2: continue
                a, b = (i, j) if (S[i][2], H[i]) >= (S[j][2], H[j]) else (j, i); gap = min(4.2, top * 0.45)
                if H[a] - H[b] >= gap: continue
                lo = max(1.2, min(H[b], top - gap)); hi = min(top, lo + gap)
                for o in range(-10, 11):      # the upper one lifted in a soft hump, the lower one pressed down in a soft dip
                    H[get(a + o)] = max(H[get(a + o)], hi - o * o * 0.12); H[get(b + o)] = min(H[get(b + o)], lo + o * o * 0.12 + (0 if o else 0))
    H = [max(1.2, min(top, (H[get(i - 1)] + 2 * H[i] + H[get(i + 1)]) / 4)) for i in range(m)]
    print(name, 'loop' if loop else 'open', round(T), 'm, top', round(max(H)), 'steepest', round(max(abs(H[get(i + 1)] - H[i]) for i in range(m - 1)) / (T / n), 1), 'left out', len(L))
    out.append([name, int(loop), rail, post, [round(v, 1) for s, h in zip(S, H) for v in (s[0], s[1], h)]])
SL = []; COL = [0xe0762a, 0x2f9fd0, 0xf2c21d, 0x7a4fb0, 0x3fae6a, 0xd8402c, 0xe9ebe9]; by = {}
for q in WY.values():      # the water slides of WhiteWater World, from the map's levels
    t = q['tags']
    if t.get('attraction') == 'water_slide' and q['geometry'] and math.dist(gx(q['geometry'][0]), (28400, 45480)) < 260: by.setdefault(t.get('name', '?'), []).append((list(q['nodes']), [int(t.get('layer', 0))] * len(q['geometry']), [gx(a) for a in q['geometry']]))
for k, (nm, L) in enumerate(sorted(by.items())):
    c = 0
    while L:
        nd, la, p = L.pop(0); go = True
        while go:
            go = False
            for i, (n2, l2, p2) in enumerate(L):
                if n2[0] == nd[-1]: nd += n2[1:]; la += l2[1:]; p = p + p2[1:]
                elif n2[-1] == nd[0]: nd = n2[:-1] + nd; la = l2[:-1] + la; p = p2[:-1] + p
                else: continue
                L.pop(i); go = True; break
        D = [0]
        for a, b in zip(p, p[1:]): D.append(D[-1] + math.dist(a, b))
        if D[-1] < 12: continue
        n = max(6, round(D[-1] / 2.2)); j = 0; P = []
        for i in range(n + 1):
            d = D[-1] * i / n
            while j < len(D) - 2 and D[j + 1] < d: j += 1
            f = (d - D[j]) / max(1e-6, D[j + 1] - D[j]); P.append([p[j][k_] + (p[j + 1][k_] - p[j][k_]) * f for k_ in (0, 1)] + [la[j] * 3.3 + 0.9])
        top = max(q[2] for q in P); H = [min(q[2], top * (1 - i / n) + 0.9) if top > 3 else q[2] for i, q in enumerate(P)]
        for _ in range(8): H = [H[0]] + [(H[i - 1] + 2 * H[i] + H[i + 1]) / 4 for i in range(1, n)] + [H[-1]]
        SL.append([COL[(k + c) % 7], [round(v, 1) for q, h in zip(P, H) for v in (q[0], q[1], h)]]); c += 1
print(len(SL), 'water slides')
open('src/parkrides.js', 'w').write('// The courses of the roller coasters at Dreamworld and Movie World, made by tools/make_parkrides.py from the map: [name, closed ring, rails, posts, [x, z, height, ...]]\nexport const RIDES = ' + json.dumps(out, separators=(',', ':')) + ';\n// the water slides of WhiteWater World: [colour, [x, z, height, ...]]\nexport const SLIDES = ' + json.dumps(SL, separators=(',', ':')) + ';\n')
