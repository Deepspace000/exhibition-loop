"""The map data of the line's sections, cut out of the one-file map of Australia (Geofabrik, OpenStreetMap, ODbL) instead of asking the map servers piece by piece.
python tools/cut_osm.py <australia.osm.pbf> [section ...]      writes the same files as fetch_doomben.py and the first half of fetch_line2.py; needs the osmium package"""
import json, os, pickle, re, sys, time
import osmium, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import importlib; LN = os.environ.get('LINE', 'goldline'); L_ = importlib.import_module(LN); SEC, grid, lat, lon = L_.SEC, L_.grid, L_.lat, L_.lon      # LINE=fernyline: the list of sections of another line
F = sys.argv[1]; PK = os.path.join(os.path.dirname(F), 'corridor.pickle' if LN == 'goldline' else LN + '.pickle'); BOX = getattr(L_, 'BOX', (-28.25, 152.90, -27.40, 153.56)); t0 = time.time()
if not os.path.exists(PK):
    P, N, WY, RL = {}, [], {}, []
    for n in osmium.FileProcessor(F, osmium.osm.NODE):
        y, x = n.location.lat_without_check(), n.location.lon_without_check()
        if BOX[0] < y < BOX[2] and BOX[1] < x < BOX[3]:
            P[n.id] = (y, x)
            if len(n.tags): N.append(dict(type='node', id=n.id, lat=y, lon=x, tags=dict(n.tags)))
    print('points', len(P), round(time.time() - t0), 's', flush=True)
    for w in osmium.FileProcessor(F, osmium.osm.WAY):
        nd = [n.ref for n in w.nodes]
        if any(n in P for n in nd): nd = [n for n in nd if n in P]; WY[w.id] = dict(type='way', id=w.id, nodes=nd, geometry=[dict(lat=P[n][0], lon=P[n][1]) for n in nd], tags=dict(w.tags))
    print('ways', len(WY), round(time.time() - t0), 's', flush=True)
    for r in osmium.FileProcessor(F, osmium.osm.RELATION):
        m = [(q.type, q.ref, q.role) for q in r.members]
        if not any(t == 'w' and i in WY for t, i, _ in m): continue
        M = []
        for t, i, o in m:
            q = dict(type=dict(w='way', n='node', r='relation')[t], ref=i, role=o)
            if t == 'w' and i in WY: q['geometry'] = WY[i]['geometry']
            if t == 'n' and i in P: q.update(lat=P[i][0], lon=P[i][1])
            M.append(q)
        RL.append(dict(type='relation', id=r.id, members=M, tags=dict(r.tags)))
    pickle.dump((N, WY, RL), open(PK, 'wb')); print('relations', len(RL), round(time.time() - t0), 's', flush=True)
N, WY, RL = pickle.load(open(PK, 'rb')); W = [w for w in WY.values() if w['tags'] and len(w['nodes']) > 1]; RL = [r for r in RL if set(r['tags']) & {'building', 'landuse', 'leisure', 'natural', 'waterway', 'shop', 'amenity', 'office', 'craft', 'historic', 'tourism', 'public_transport'}]
def ext(gs): a = [p['lat'] for g in gs for p in g]; b = [p['lon'] for g in gs for p in g]; return (min(a), min(b), max(a), max(b))
wb = np.array([ext([w['geometry']]) for w in W]); rb = np.array([ext([m['geometry'] for m in r['members'] if m.get('geometry')]) for r in RL]); nb = np.array([(n['lat'], n['lon']) for n in N])
def cut(g, S_, W_, N_, E_):      # does a line touch the box
    for p, q in zip(g, g[1:]):
        if max(p['lat'], q['lat']) < S_ or min(p['lat'], q['lat']) > N_ or max(p['lon'], q['lon']) < W_ or min(p['lon'], q['lon']) > E_: continue
        a, b = 0., 1.; dy, dx = q['lat'] - p['lat'], q['lon'] - p['lon']; ok = True
        for d, s, e in ((dy, S_ - p['lat'], N_ - p['lat']), (dx, W_ - p['lon'], E_ - p['lon'])):
            if abs(d) < 1e-12: ok = ok and s <= 0 <= e; continue
            u, v = sorted((s / d, e / d)); a, b = max(a, u), min(b, v)
        if ok and a <= b: return True
    return False
for n in sys.argv[2:] or SEC:
    x0, z0, x1, z1 = grid(n); s, w, e_, o = lat(z1) - 3e-4, lon(x0) - 3e-4, lat(z0) + 3e-4, lon(x1) + 3e-4; D = os.path.join('data', getattr(L_, 'FOLDER', 'goldline'), n); os.makedirs(D, exist_ok=True); hit = lambda b: (b[:, 2] >= s) & (b[:, 0] <= e_) & (b[:, 3] >= w) & (b[:, 1] <= o)
    ws = [W[i] for i in np.nonzero(hit(wb))[0] if cut(W[i]['geometry'], s, w, e_, o)]; rs = [RL[i] for i in np.nonzero(hit(rb))[0] if any(m.get('geometry') and cut(m['geometry'], s, w, e_, o) for m in RL[i]['members'])]; ns = [N[i] for i in np.nonzero((nb[:, 0] >= s) & (nb[:, 0] <= e_) & (nb[:, 1] >= w) & (nb[:, 1] <= o))[0]]
    has = lambda *k: (lambda q: any(a in q['tags'] for a in k)); rail = lambda q: q['tags'].get('railway', 'tram') != 'tram'; pt = lambda q: q['tags'].get('public_transport', '')
    out = dict(rail=[q for q in ws if rail(q) or pt(q) == 'platform'] + [q for q in ns if rail(q) or re.search('platform|station|stop_position', pt(q))] + [q for q in rs if pt(q) == 'stop_area'],
        buildings=[q for q in ws if has('building', 'building:part')(q)] + [q for q in rs if has('building')(q)], roads=[q for q in ws if has('highway')(q)],
        landuse=[q for q in ws if has('landuse', 'leisure', 'natural', 'waterway', 'water')(q)] + [q for q in rs if has('landuse', 'leisure', 'natural', 'waterway')(q)] + [q for q in ns if has('leisure')(q) or q['tags'].get('natural') == 'tree'],
        parking=[q for q in ws + rs if q['tags'].get('amenity') == 'parking'],
        nodes=[q for q in ns if re.fullmatch('traffic_signals|crossing|stop|give_way|bus_stop', q['tags'].get('highway', ''))])
    shop = lambda q: has('shop', 'office', 'craft', 'historic', 'tourism')(q) or 'amenity' in q['tags'] and not re.search('parking|bench|waste|bicycle|toilets|drinking|post_box|shelter', q['tags']['amenity']) or re.search('fitness_centre|sports_centre|track|stadium', q['tags'].get('leisure', ''))
    def mid(q):
        if q['type'] == 'node': return q
        b = ext([q['geometry']] if q['type'] == 'way' else [m['geometry'] for m in q['members'] if m.get('geometry')]); return dict(type=q['type'], id=q['id'], center=dict(lat=(b[0] + b[2]) / 2, lon=(b[1] + b[3]) / 2), tags=q['tags'])
    out['shops'] = [mid(q) for q in ns + ws + rs if shop(q)]
    for k, v in out.items():
        if not os.path.exists(f'{D}/{k}.json'): json.dump(dict(bbox=[s, w, e_, o], source='OpenStreetMap, Geofabrik extract, ODbL', elements=v), open(f'{D}/{k}.json', 'w'), separators=(',', ':'))
    print(n, {k: len(v) for k, v in out.items()}, flush=True)
