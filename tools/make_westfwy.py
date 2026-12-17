"""The Western Freeway between the Mount Coot-tha roundabout and Taringa, with the mouth of the Legacy Way tunnel, from OpenStreetMap (raw file in data/raw or tools/dev).   python tools/make_westfwy.py <osm.json>
Writes data/westfwy.json: carriageways [name, kind, lanes, points] joined end to end, and the bridge for bicycles."""
import json, math, sys
d = {e['id']: e for e in json.load(open(sys.argv[1], encoding='utf8'))['elements'] if e['type'] == 'way'}; X0, X1 = -6000, -4360
xy = lambda p: (round((p['lon'] - 153.027) * 98782.386, 1), round(-(p['lat'] + 27.455) * 110750, 1)); W = []
for e in d.values():
    t = e['tags']; k = t.get('highway', ''); G = [xy(p) for p in e['geometry']]
    if not k.startswith(('motorway', 'trunk')) and not (k.startswith('secondary') and 'Coot-tha' in t.get('name', 'Coot-tha')): continue
    if t.get('railway') or t.get('tunnel') or t.get('layer') == '-1' or not all(X0 <= g[0] <= X1 and 2390 < g[1] < 3700 for g in G): continue
    W.append(dict(n=t.get('name', ''), k=k, ln=int(t.get('lanes', 1)), p=G, w=[int(t.get('lanes', 1))] * len(G)))
while True:      # join pieces of the same road end to end
    hit = None
    for a in W:
        nx = [b for b in W if b is not a and b['p'][0] == a['p'][-1]]; pv = [b for b in W if b['p'][-1] == a['p'][-1]]
        s = [b for b in nx if b['n'] == a['n'] and b['k'] == a['k']]
        if len(s) == 1 and not any(b is not a and b['n'] == a['n'] and b['k'] == a['k'] for b in pv): hit = (a, s[0]); break
    if not hit: break
    a, b = hit; a['p'] += b['p'][1:]; a['w'] += b['w'][1:]; a['ln'] = max(a['ln'], b['ln']); W = [q for q in W if q is not b]
pts = lambda i: [xy(p) for p in d[i]['geometry']]
for a in W:      # south of here the suburb packs have the road
    keep = [i for i, q in enumerate(a['p']) if q[1] <= 3650]
    if len(keep) < len(a['p']):
        e = (-5995.4, 3650) if a['p'][0][1] > 3650 else (-5981.9, 3650); P, w = [a['p'][i] for i in keep], [a['w'][i] for i in keep]
        a['p'], a['w'] = ([e] + P, w[:1] + w) if a['p'][0][1] > 3650 else (P + [e], w + w[-1:])
# the two tubes of Legacy Way, from its mouth here to where the map of the city has them
east = pts(500567933) + pts(500567932)[1:] + [q for q in pts(345310480)[1:] if q[0] < -1844] + [(-1843.3, 376.9)]
west = [(-1838.6, 396.2)] + [q for q in pts(345310477) if q[0] < -1839] + pts(500567935)[1:] + pts(500567934)[1:]
json.dump(dict(roads=W, tubes=[east, west], bike=pts(31952585), cams=[[-5278.3, 2833], [-5283, 2826]]), open('data/westfwy.json', 'w'), separators=(',', ':'))
for a in W: print(a['n'] or '-', a['k'], a['ln'], len(a['p']), a['p'][0], a['p'][-1])
