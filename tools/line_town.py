# Run inside make_line.py: parks, buildings, roads, bridges and shops of the new section.
# ================================================================ areas, trees
num_ = lambda v: float(re.match(r'[\d.]+', str(v)).group()) if re.match(r'[\d.]+', str(v)) else 0
KEEP = {('leisure', 'park'): 'park', ('landuse', 'grass'): 'grass', ('leisure', 'garden'): 'park', ('leisure', 'pitch'): 'pitch', ('natural', 'wood'): 'wood', ('natural', 'scrub'): 'scrub', ('natural', 'water'): 'water',
        ('leisure', 'swimming_pool'): 'pool', ('landuse', 'railway'): 'railway', ('landuse', 'construction'): 'construction', ('landuse', 'brownfield'): 'construction', ('landuse', 'greenfield'): 'grass', ('landuse', 'flowerbed'): 'grass',
        ('leisure', 'dog_park'): 'park', ('leisure', 'common'): 'park', ('natural', 'wetland'): 'scrub', ('landuse', 'recreation_ground'): 'park', ('landuse', 'cemetery'): 'grass'}
def rings(e, roles=('outer', '')):
    if e['type'] == 'way': return [[gx(q) for q in e['geometry']]] if 'geometry' in e else []
    seg = [[gx(q) for q in m['geometry'] if q] for m in e.get('members', []) if m.get('role') in roles and m.get('geometry')]; o = []
    while seg:
        cur = seg.pop(0); go = True
        while go and cur[0] != cur[-1]:
            go = False
            for i, s in enumerate(seg):
                if s[0] == cur[-1]: cur = cur + s[1:]
                elif s[-1] == cur[-1]: cur = cur + s[-2::-1]
                elif s[-1] == cur[0]: cur = s[:-1] + cur
                elif s[0] == cur[0]: cur = s[:0:-1] + cur
                else: continue
                seg.pop(i); go = True; break
        o.append(cur)
    return o
from shapely.geometry.polygon import orient
def slit(o):      # one outline for a lake with islands: from the bank to each island, round it and back
    c = [tuple(q) for q in orient(o).exterior.coords]; H = [[tuple(q) for q in h.coords] for h in orient(o).interiors if Polygon(h).area > 40]
    while H:
        d, i, j, h = min(((c[i][0] - h[j][0]) ** 2 + (c[i][1] - h[j][1]) ** 2, i, j, n) for n, h in enumerate(H) for i in range(len(c)) for j in range(len(h) - 1)); h = H.pop(h); c = c[:i + 1] + h[j:-1] + h[:j + 1] + c[i:]
    return c
WET = unary_union([Polygon(a['p']).buffer(0) for a in S['areas'] if a['k'] == 'water']).buffer(.3)      # water the city already has
NEARTRACK = unary_union([LineString([XY[n] for n in w['n']]) for w in allw if len(w['n']) > 1]).buffer(CFG.get('BALLAST', 0)); A = []; T = []; POI = []; ZONE = {'retail': [], 'industrial': [], 'commercial': []}; TRACKS = []
for e in load('landuse'):
    t = e.get('tags', {})
    if e['type'] == 'node':
        x, z = gx(e)
        if pn.contains(Point(x, z)):
            if t.get('natural') == 'tree': T.append([r1(x), r1(z)])
            elif t.get('name'): POI.append(dict(x=r1(x), z=r1(z), n=t['name'], k=t.get('shop') or t.get('amenity') or t.get('leisure') or ''))
        continue
    if t.get('leisure') == 'track':
        q = [Polygon(p).buffer(0) for p in rings(e) if len(p) > 3]; h = [p for p in rings(e, ('inner',)) if len(p) > 3]
        if q and pn.contains(q[0].centroid): TRACKS.append(dict(n=t.get('name', ''), s=t.get('surface', ''), sport=t.get('sport', ''), a=round(q[0].area), o=[[r1(a), r1(b)] for a, b in geoms(q[0])[0].exterior.coords], i=[[[r1(a), r1(b)] for a, b in p] for p in h]))
        continue
    lu = t.get('landuse')
    if lu in ZONE: ZONE[lu] += [Polygon(p).buffer(0) for p in rings(e) if len(p) > 3]
    k = next((KEEP[(a, t[a])] for a in ('natural', 'leisure', 'landuse') if (a, t.get(a)) in KEEP), None)
    if re.search(r'Race ?[Cc]ourse|Raceway', t.get('name', '')): k = 'turf'
    if not k: continue
    for p in rings(e):
        if len(p) < 4: continue
        q = Polygon(p).buffer(0).intersection(PG); q = q.difference(WET) if k == 'water' else q
        if k == 'railway' and CFG.get('BALLAST'): q = q.intersection(NEARTRACK).simplify(.4)      # station forecourts are mapped as railway land: stones only near the tracks, grass on the rest
        if k == 'water' and CFG.get('ISLES'): q = q.difference(unary_union([Polygon(h).buffer(0) for h in rings(e, ('inner',)) if len(h) > 3]))
        for o in geoms(q):
            if o.geom_type == 'Polygon' and o.area > 6: A.append(dict(k=k, n=t.get('name', ''), p=[[r1(a), r1(b)] for a, b in (slit(o) if k == 'water' else o.exterior.coords)]))
if CFG.get('SEA'):      # the bay: the coast line has the water on its right hand
    from shapely.ops import polygonize, linemerge
    cl_ = [LineString([gx(q) for q in e['geometry']]) for e in load('landuse') if e['type'] == 'way' and e.get('tags', {}).get('natural') == 'coastline' and len(e.get('geometry', [])) > 1]
    for f_ in polygonize(unary_union([PG.exterior] + cl_)):
        votes = 0
        if not pn.contains(f_.representative_point()): continue
        for l in cl_:
            for a, b in zip(l.coords, l.coords[1:]):
                d_ = math.dist(a, b)
                if d_ > 2: m_ = Point((a[0] + b[0]) / 2 - (b[1] - a[1]) / d_, (a[1] + b[1]) / 2 + (b[0] - a[0]) / d_); votes += d_ if f_.contains(m_) else 0; m_ = Point((a[0] + b[0]) / 2 + (b[1] - a[1]) / d_, (a[1] + b[1]) / 2 - (b[0] - a[0]) / d_); votes -= d_ if f_.contains(m_) else 0
        if votes > 0 and f_.area > 500: A.append(dict(k='water', n=CFG.get('SEANAME', 'Bramble Bay'), sea=1, p=[[r1(a), r1(b)] for a, b in f_.exterior.coords])); print('sea', round(f_.area / 1e6, 2), 'square km')
if os.path.exists(os.path.join(SRC, 'parking.json')):      # open car parks, and the bays beside the street
    for e in load('parking'):
        if e.get('tags', {}).get('parking') in ('multi-storey', 'underground'): continue
        for p in rings(e):
            q = Polygon(p).buffer(0) if len(p) > 3 else None
            if q is None or q.is_empty or not pn.contains(q.centroid) or q.area < 60: continue
            for o in geoms(q.simplify(.3)):
                if o.geom_type == 'Polygon' and o.area > 60: A.append(dict(k='parking', n=e['tags'].get('name', ''), p=[[r1(a), r1(b)] for a, b in o.exterior.coords]))
SHORE = dict(pier=[], rock=[], groyne=[], beach=[], mud=[], wreck=[], air=[]); PIERS = []
if CFG.get('SHORE') and os.path.exists(os.path.join(SRC, 'extra.json')):      # jetties, marina arms, stone walls, beaches and the airfield, drawn by src/peninsula.js
    for e in load('extra'):
        t = e.get('tags', {}); k = {'pier': 'pier', 'breakwater': 'rock', 'groyne': 'groyne'}.get(t.get('man_made')) or ('beach' if t.get('natural') in ('beach', 'sand') else 'mud' if t.get('natural') == 'mud' or t.get('wetland') == 'tidalflat' else 'wreck' if t.get('historic') == 'wreck' else 'air' if t.get('aeroway') in ('runway', 'taxiway') else None)
        for p in rings(e) if k else []:
            if len(p) < 2 or not pn.contains(LineString(p).centroid): continue
            c_ = len(p) > 3 and math.dist(p[0], p[-1]) < .5; SHORE[k].append(dict(n=t.get('name', ''), c=1 if c_ else 0, p=[[r1(a), r1(b)] for a, b in (p[:-1] if c_ else p)], **({'w': num_(t.get('width'))} if t.get('width') else {}), **({'fl': 1} if t.get('floating') == 'yes' else {})))
            if k == 'pier': PIERS.append((Polygon(p) if c_ else LineString(p)).buffer(1.2))
    print('shore', {k: len(v) for k, v in SHORE.items()})
PIERS = prep(unary_union(PIERS)) if PIERS else None; out['shore'] = SHORE
out['areas'] = A; out['trees'] = T; out['pois'] = POI; out['tracks'] = TRACKS
print('areas', dict(collections.Counter(a['k'] for a in A)), 'trees', len(T), 'tracks', [(t['n'], t['a'], t['s'], t['sport'], len(t['i'])) for t in TRACKS]); ZONE = {k: prep(unary_union(v)) for k, v in ZONE.items()}

# ================================================================ buildings
tg_ = []
for e in load('buildings'):
    for p in rings(e)[:1]:
        if len(p) > 3: tg_.append((np.mean(p[:-1], 0), e.get('tags', {})))
NOB = None
if CFG.get('AERO'):      # the bridges to the planes and the control tower are built by src/airport.js
    ae_ = load('aero'); NOB = prep(unary_union([LineString([gx(q) for q in e['geometry']]).buffer(6, cap_style=2) if e['tags']['aeroway'] == 'jet_bridge' else Polygon([gx(q) for q in e['geometry']]).buffer(6) for e in ae_ if e.get('tags', {}).get('aeroway') in ('jet_bridge', 'tower')]))
bt = cKDTree(np.array([q[0] for q in tg_])); num = lambda v: float(re.match(r'[\d.]+', str(v)).group()) if v and re.match(r'[\d.]+', str(v)) else 0
railshape = unary_union([LineString([XY[n] for n in w['n']]) for w in allw if len(w['n']) > 1]).buffer(2.4); B = []; seen = set(); drop = collections.Counter(); SUB = [(k, Polygon(p)) for k, p in CFG['SUBURBS']]; PLP = [Polygon(p).buffer(0) for p in PL.values()]
for f_ in json.load(open(os.path.join(SRC, 'overture_buildings.geojson'), encoding='utf8'))['features']:
    pr = f_['properties']
    if pr.get('is_underground'): continue
    g = f_['geometry']
    for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
        ring = [xz(q[1], q[0]) for q in poly[0]]; q = Polygon(ring).buffer(0)
        if q.is_empty or q.geom_type != 'Polygon': continue
        cx, cz = q.centroid.x, q.centroid.y
        if not pn.contains(q): drop['outside'] += 1; continue
        cl = pr.get('class') or ''; ar = q.area; d, i = bt.query(np.mean(ring[:-1], 0)); t = tg_[i][1] if d < 2.5 else {}; ob = t.get('building', ''); cl = cl or (ob if ob not in ('yes', '') else '')
        nm = ((pr.get('names') or {}).get('primary')) or t.get('name') or ''
        if ar < 14 or cl in ('shed', 'garage', 'carport', 'garages') and ar < 34: drop['tiny'] += 1; continue
        if NOB and NOB.contains(Point(cx, cz)): drop['airport'] += 1; continue
        if cl == 'train_station' or q.intersects(railshape) or any(q.intersection(p).area > 3 for p in PLP): drop['railway'] += 1; continue      # the stations are modelled by hand
        key = (round(cx), round(cz), round(ar / 5))
        if key in seen: continue
        seen.add(key); pt = Point(cx, cz); zn = next((k for k in ('retail', 'industrial', 'commercial') if ZONE[k].contains(pt)), '')
        if not cl and zn: cl = {'retail': 'retail', 'industrial': 'industrial' if ar > 160 else '', 'commercial': 'commercial' if ar > 120 else ''}[zn]
        h = pr.get('height') or 0; src = 'h'
        if t.get('height'): h = num(t['height']); src = 'o'
        elif t.get('building:levels'): h = num(t['building:levels']) * 3.1 + 1.5; src = 'o'
        elif pr.get('num_floors'): h = pr['num_floors'] * 3.1 + 1.5; src = 'f'
        if not h: h = {'apartments': 9.8, 'retail': 5.5, 'industrial': 7.5, 'commercial': 8, 'school': 8, 'office': 12, 'church': 10}.get(cl, 5.6); src = 'd'
        if cl == 'apartments' and src in 'hd': h = max(h, 8.8)
        b = dict(h=r1(h), s=src, c=cl, p=[[r1(a), r1(z)] for a, z in ring[:-1]])
        if nm: b['n'] = nm
        if pr.get('roof_shape') or t.get('roof:shape'): b['rs'] = pr.get('roof_shape') or t['roof:shape']
        if CFG.get('ISLES') and (cl in ('roof', 'shelter', 'transportation') or not cl and not b.get('rs') and any(p.distance(q) < 12 for p in PLP)):      # roofs and plain buildings of a station are flat, not houses
            b['rs'] = 'flat'; b['s'] = 'o'; b['h'] = min(b['h'], 4.6)
            if cl == 'transportation': b['c'] = 'roof'
            elif not cl: b['c'] = 'commercial'
        if len(poly) > 1: b['holes'] = [[[r1(a), r1(z)] for a, z in [xz(v[1], v[0]) for v in hole][:-1]] for hole in poly[1:]]
        s = next((k for k, p in SUB if p.contains(pt)), '')
        if s: b['sub'] = s
        B.append(b)
big = [(Polygon(b['p']).buffer(0), b['h']) for b in B]; tr = STRtree([q[0] for q in big]); hid = set()
for i, (q, h) in enumerate(big):
    for j in tr.query(q.centroid):
        if j != i and j not in hid and big[j][0].area > q.area * 1.15 and big[j][0].contains(q.centroid) and big[j][1] >= h - .3: hid.add(i); break
B = [b for i, b in enumerate(B) if i not in hid]
if CFG.get('ASTRA'):      # suburbs whose buildings are a finished model: the outlines of the model stand in for the map's own, marked 'as' (nothing is drawn for them)
    as_ = json.load(open(os.path.join(SRC, CFG['ASTRA']), encoding='utf8')); pm_ = prep(unary_union([Polygon(q_).buffer(0) for q_ in as_['mask']])); B = [b for b in B if not pm_.contains(Polygon(b['p']).buffer(0).centroid)]
    wet_ = prep(unary_union([WET] + [Polygon(a_['p']).buffer(0) for a_ in A if a_['k'] == 'water']).buffer(1.5))      # no tree of the model stands in the game's river
    out['trees'] = [t for t in out['trees'] if not pm_.contains(Point(t[:2]))] + [t for t in as_['tree'] if (pn.contains(Point(t[:2])) or t[0] > CFG.get('XM', 1e9)) and not wet_.contains(Point(t[:2]))]; out['model'] = as_['mask']
    for f_ in as_['foot']:
        q = Polygon(f_['p']).buffer(0)
        if q.is_empty or f_['c'] == 'train_station' or not pn.contains(q.centroid): continue
        h = 6.5 if f_['home'] else f_['l'] * 3.1 + 1.5 if f_['l'] else {'apartments': 11, 'retail': 6, 'commercial': 9, 'school': 8, 'garage': 3, 'garages': 3, 'shed': 3, 'carport': 3, 'roof': 4, 'church': 12, 'hospital': 20}.get(f_['c'], 6)
        B.append(dict(h=r1(h), s='o', c=f_['c'], p=f_['p'], sub=next((n_ for n_, pl_ in CFG.get('SUBURBS', []) if Polygon(pl_).contains(q.centroid)), 'toowong'), **{'as': 1}, **({'n': f_['n']} if f_['n'] else {})))
out['buildings'] = B
print('buildings', len(B), dict(collections.Counter(b.get('sub', '-') for b in B)), 'left out', dict(drop), 'hidden', len(hid))

# ================================================================ roads
WID = dict(motorway=11, motorway_link=6, trunk=11, trunk_link=6, primary=10, primary_link=6, secondary=9, secondary_link=5.5, tertiary=8, tertiary_link=5, residential=6.5, unclassified=6.5, living_street=5, service=3.6, busway=7.5, pedestrian=5, footway=1.8, cycleway=2.4, path=1.5, track=2.5, steps=1.6)
FOOT = {'footway', 'cycleway', 'path', 'steps', 'pedestrian'}; R = []; FB = []; lanes, turn, bus, power = {}, {}, {}, {}; K0 = len(S['roads']); RTAG = []
II = lambda v: int(v) if v and v.isdigit() else None
RWY = Polygon()      # service roads stop at the edge of a runway
if CFG.get('AERO') and os.path.exists('data/airfield.json'): RWY = unary_union([LineString([r_['a'], r_['b']]).buffer(r_['w'] / 2 + 8, cap_style=2) for r_ in json.load(open('data/airfield.json'))['runways']])
COVER = unary_union([LineString([gx(q) for q in e['geometry']]) for e in load('rail') if e.get('type') == 'way' and 'geometry' in e and e.get('tags', {}).get('railway') == 'rail' and e['tags'].get('tunnel')]) if CFG.get('COVERED') else None
for e in load('roads'):
    t = e.get('tags', {}); hw = t.get('highway')
    if hw not in WID or 'geometry' not in e or t.get('tunnel') or t.get('indoor') or t.get('area') == 'yes' or (t.get('layer') or '0').startswith('-'): continue
    if hw in FOOT and t.get('footway') in ('sidewalk', 'crossing') and not t.get('bridge'): continue      # the kerbs draw their own footpaths
    for seg in geoms(LineString([gx(q) for q in e['geometry']]).intersection(PG).difference(RWY)):
        if seg.geom_type != 'LineString' or seg.length < 3: continue
        if PIERS and hw in FOOT and PIERS.contains(seg.interpolate(.5, normalized=True)) and PIERS.contains(seg.interpolate(.8, normalized=True)): continue      # the way along a jetty: the jetty itself is built
        w = WID[hw]
        if t.get('lanes', '').isdigit() and hw not in FOOT: w = max(w, int(t['lanes']) * 3.3 + 1)
        r = dict(k=hw, w=w, p=[[r1(a), r1(b)] for a, b in seg.coords])
        if t.get('name'): r['n'] = t['name']
        if t.get('oneway') == 'yes': r['ow'] = 1
        m = re.match(r'\s*(\d+)', str(t.get('maxspeed', '')))
        if m and 5 <= int(m.group(1)) <= 110: r['ms'] = int(m.group(1))
        if t.get('bridge'): r['br'] = 1; r['layer'] = 1
        elif COVER is not None and seg.intersects(COVER):      # a street over covered track is a bridge; paths and stairs down to such a station are left out
            if hw in FOOT: continue
            r['br'] = 1; r['layer'] = 1
        if r.get('br') and hw in FOOT: FB.append((r, t)); continue
        R.append(r); RTAG.append(t)
onseam = (lambda q: abs(q[1] - M['zmin']) < 3 or abs(q[0] - M['xmax']) < 3 and M['zmin'] < q[1] < M['edge']) if not PREV else (lambda q, l_=prep(core.exterior.buffer(3)): l_.contains(Point(q)))
SE = [(r, e) for r in S['roads'] for e in (r['p'][0], r['p'][-1]) if onseam(e)]; snap = 0
for r in R:      # roads that cross the seam meet the city's roads exactly
    for k in (0, -1):
        if onseam(r['p'][k]):
            c_ = [(math.dist(e, r['p'][k]), q, e) for q, e in SE if math.dist(e, r['p'][k]) < 9 and (q['k'] in FOOT) == (r['k'] in FOOT)]
            if c_: r['p'][k] = list(min(c_, key=lambda q: q[0])[2]); snap += 1
print('roads joined at the seam', snap)
RB = [LineString(q['p']) for q in R if q.get('br')]; late = [q for q in FB if any(LineString(q[0]['p']).hausdorff_distance(l) < 60 and LineString(q[0]['p']).distance(l) < 13 for l in RB)]; FB = [q for q in FB if not any(q[0] is l[0] for l in late)]
for r, t in late: R.append(r); RTAG.append(t)      # footpaths on road bridges
out['footbridges'] = [dict(k=r['k'], p=r['p'], n=r.get('n', '')) for r, t in FB]; print('footbridges to build by hand', [(q['k'], q['p'][0], q['p'][-1]) for q in out['footbridges']])
RS = [(LineString([XY[n] for n in w['n']]), w['n']) for w in allw if len(w['n']) > 1]
def raily(pt):
    l, n = min(RS, key=lambda q: q[0].distance(pt)); d = l.project(pt); s = 0
    for a, b in zip(n, n[1:]):
        L = math.dist(XY[a], XY[b])
        if s + L >= d - 1e-6: return Y[a] + (Y[b] - Y[a]) * min(1, (d - s) / (L or 1))
        s += L
    return Y[n[-1]]
def dense(p, step=8):
    o = [p[0]]
    for a, b in zip(p, p[1:]): n = max(1, math.ceil(math.dist(a, b) / step)); o += [[r1(a[0] + (b[0] - a[0]) * k / n), r1(a[1] + (b[1] - a[1]) * k / n)] for k in range(1, n + 1)]
    return o
LOW = [(LineString(q['p']), r_) for q, r_ in ((q, q) for q in R) if not q.get('br') and (q['k'] not in FOOT or q['k'] == 'cycleway')] if PREV else []; LOWT = STRtree([q[0] for q in LOW]) if LOW else None
def roadtop(line):      # places where a bridge crosses a road, as [distance along it, lowest height for the deck]
    o = []; L_ = line.length
    for j in (LOWT.query(line) if LOWT else ()):
        for p in geoms(line.intersection(LOW[j][0])):
            if p.geom_type == 'Point' and 8 < line.project(p) < L_ - 8: o.append((line.project(p), samp(H0, p.x, p.y) + (6.0 if LOW[j][1]['k'] not in ('cycleway', 'service', 'track') else 3.4)))
    return o
DECKS = []; RAMP = {}; end = collections.defaultdict(list); done = set()
for i, r in enumerate(R):
    if r.get('br') and r['k'] not in FOOT: end[tuple(r['p'][0])].append(i); end[tuple(r['p'][-1])].append(i)
for i, r in enumerate(R):      # road bridges: level with the ground at both ends, and high enough over the railway
    if not r.get('br') or r['k'] in FOOT or i in done: continue
    ch = [i]; done.add(i)
    for side in (0, -1):      # bridges made of several pieces, as [piece, turned round]
        while True:
            e = tuple(R[ch[side]]['p'][0 if side == 0 else -1]); q = [j for j in end[e] if j not in done]
            if len(q) != 1 or (tuple(R[q[0]]['p'][-1]) == e) != (side == 0): break
            done.add(q[0]); ch.insert(0, q[0]) if side == 0 else ch.append(q[0])
    for j in ch: R[j]['p'] = dense(R[j]['p'])
    allp = [q for n, j in enumerate(ch) for q in R[j]['p'][(1 if n else 0):]]; d = [0.]
    for a, b in zip(allp, allp[1:]): d.append(d[-1] + math.dist(a, b))
    L = d[-1]; DH_ = CFG.get('DECKH', {}).get(R[ch[0]].get('n', '')) if L > 800 else None; ya, yb = samp(H0, *allp[0]), samp(H0, *allp[-1]); line = LineString(allp); need = []
    for q, _ in RS:
        for p in geoms(line.intersection(q)):
            if p.geom_type == 'Point': need.append((line.project(p), raily(p) + 5.7))
    need += roadtop(line); lin = lambda s: ya + (yb - ya) * s / L
    sh = lambda s: max(0, math.sin(math.pi * min(1, max(0, s / L)))) ** .6
    near_ = lambda q: max(lid(q[0] + u * 2.5, q[1] + v * 2.5) for u in range(-2, 3) for v in range(-2, 3)); ya, yb = min(near_(allp[0]), ya + 3), min(near_(allp[-1]), yb + 3)
    bump = max([0] + [(yy - lin(s)) / max(.15, sh(s)) for s, yy in need]); top = min(bump, .022 * L); up_ = max([0] + [yy - lin(s) - top * sh(s) for s, yy in need]); ya += up_; yb += up_; bump = top      # a short bridge lies nearly flat and its approaches climb to it
    ht = [lin(s) + bump * sh(s) if not DH_ else max(min(ya, yb), min(DH_, ya + .028 * s, yb + .028 * (L - s))) for s in d]      # DECKH: a long bridge over the bay, level most of the way
    yy = dict(zip(map(tuple, allp), ht)); RAMP[tuple(allp[0])] = ya; RAMP[tuple(allp[-1])] = yb
    for j in ch: R[j]['vy'] = [r2(yy[tuple(q)]) for q in R[j]['p']]
    DECKS.append((line, d, ht)); print('  bridge', r.get('n', r['k']), 'length', round(L), 'ends', r1(ya), r1(yb), 'hump', r1(bump), 'approaches', r1(up_), 'crosses', len(need))
for r in R:
    if r.get('br') and r['k'] in FOOT:
        r['p'] = dense(r['p']); l, d, ht = min(DECKS, key=lambda q: q[0].distance(Point(r['p'][len(r['p']) // 2]))); r['vy'] = [r2(np.interp(l.project(Point(q)), d, ht)) for q in r['p']]
# the roads that lead up to a bridge climb to its ends on banks
grd = collections.defaultdict(list); hi = dict(RAMP); q_ = [(-y_, p) for p, y_ in RAMP.items()]; heapq.heapify(q_)
for i, r in enumerate(R):
    if not r.get('br') and any(math.dist(v, e) < 140 for v in r['p'] for e in RAMP): r['p'] = dense(r['p'], 6); [grd[tuple(v)].append((i, n)) for n, v in enumerate(r['p'])]
while q_:
    y_, p = heapq.heappop(q_); y_ = -y_
    if y_ < hi[p] - 1e-6: continue
    for i, n in grd[p]:
        for m_ in (n - 1, n + 1):
            if 0 <= m_ < len(R[i]['p']):
                v = tuple(R[i]['p'][m_]); ny = y_ - .075 * math.dist(p, v)
                if ny > samp(H, *v) + .12 and ny > hi.get(v, -99): hi[v] = ny; heapq.heappush(q_, (-ny, v))
rr_ = unary_union([l for l, _ in RS]); nb = 0
for i, r in enumerate(R):
    if r.get('br') or not any(tuple(v) in hi for v in r['p']): continue
    r['vy'] = [r2(max(samp(H, *v), hi.get(tuple(v), -99))) for v in r['p']]; nb += 1
    for a, b, ya, yb in zip(r['p'], r['p'][1:], r['vy'], r['vy'][1:]):
        for k in range(4):
            x, z, yy = a[0] + (b[0] - a[0]) * k / 3, a[1] + (b[1] - a[1]) * k / 3, ya + (yb - ya) * k / 3; ci_, cj_ = int((x - X0) / CELL), int((z - Z0) / CELL); rad = r['w'] / 2 + 2.5
            for j in range(max(0, cj_ - 4), min(NZ, cj_ + 6)):
                for i_ in range(max(0, ci_ - 4), min(NX, ci_ + 6)):
                    gx_, gz_ = X0 + i_ * CELL, Z0 + j * CELL; dd = math.hypot(gx_ - x, gz_ - z); want_ = yy - .25 - max(0, dd - rad) * .55
                    if want_ > H[j, i_] and dd < rad + 12 and rr_.distance(Point(gx_, gz_)) > 7.5: H[j, i_] = want_
print('roads on approach banks', nb)
# road tunnels: down from each mouth at no more than seven in a hundred, kept clear of the ground above; a long one is only built for its first stretch
nt = 0; far_ = CFG.get('TUNNEL', 380); MOUTH = []
TN = [(LineString([gx(q) for q in e['geometry']]), e['tags']) for e in load('roads') if 'geometry' in e and e.get('tags', {}).get('tunnel') == 'yes' and e['tags'].get('highway') in ('motorway', 'motorway_link', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified')]
opened = collections.defaultdict(list)
for r in R:
    if not r.get('br') and r['k'] not in FOOT:
        for a, b in ((0, 1), (-1, -2)): q = LineString([r['p'][a], r['p'][b]]).interpolate(12); opened[(round(r['p'][a][0]), round(r['p'][a][1]))].append(min(samp(H, *r['p'][a]), samp(H, q.x, q.y)))
chain_ = {}
for l, t in TN:
    for e in (l.coords[0], l.coords[-1]): chain_.setdefault((round(e[0]), round(e[1])), opened.get((round(e[0]), round(e[1])), [None])[0])
dist_ = {k_: 0 if v_ is not None else 1e9 for k_, v_ in chain_.items()}; hgt_ = {k_: v_ for k_, v_ in chain_.items() if v_ is not None}
for _ in range(12):      # heights carried along the pieces of a tunnel
    for l, t in TN:
        a, b = [(round(e[0]), round(e[1])) for e in (l.coords[0], l.coords[-1])]
        for p_, q_2 in ((a, b), (b, a)):
            if dist_[p_] + l.length < dist_[q_2]: dist_[q_2] = dist_[p_] + l.length; hgt_[q_2] = hgt_[p_] - .055 * l.length
for l, t in TN:
    a, b = [(round(e[0]), round(e[1])) for e in (l.coords[0], l.coords[-1])]
    if min(dist_[a], dist_[b]) > far_ or not prep(PG.buffer(5)).contains(Point(l.interpolate(.5, normalized=True) if l.length < far_ else (l.coords[0] if dist_[a] < dist_[b] else l.coords[-1]))): continue
    c = list(l.coords); c = c if dist_[a] <= dist_[b] else c[::-1]; l2 = LineString(c); L_ = l2.length; keep = min(L_, max(40, far_ - min(dist_[a], dist_[b]))) if dist_[b if c[0] == l.coords[0] else a] > 0 else L_
    sv = sorted({0, keep, *[l2.project(Point(q)) for q in c if l2.project(Point(q)) < keep], *np.arange(12, keep, 12)}); ys = []; h0_, h1_ = (hgt_[a], hgt_[b]) if dist_[a] <= dist_[b] else (hgt_[b], hgt_[a]); both = keep == L_ and max(dist_[a], dist_[b]) == 0
    for s_ in sv:
        q = l2.interpolate(s_); y_ = h0_ + (h1_ - h0_) * s_ / L_
        if both: y_ = max(min(y_, samp(H, q.x, q.y) - 7), h0_ - .07 * s_, h1_ - .07 * (L_ - s_)); y_ = min(y_, h0_ + .07 * s_, h1_ + .07 * (L_ - s_))
        ys.append(y_)
    p_ = [[r1(l2.interpolate(s_).x), r1(l2.interpolate(s_).y)] for s_ in sv]
    if c[0] != l.coords[0]: p_, ys = p_[::-1], ys[::-1]
    r = dict(k=t['highway'], w=max(WID[t['highway']], int(t.get('lanes', '2')) * 3.3 + 1), p=p_, tn=1, layer=-1, vy=[r2(v) for v in ys], n=t.get('name', '')); r.update({'ow': 1} if t.get('oneway') == 'yes' or t['highway'].startswith('motorway') else {}); R.append(r); RTAG.append(t); nt += 1
print('road tunnels', nt)
for i, (r, t) in enumerate(zip(R, RTAG)):
    k = str(K0 + i)
    if r['k'] in FOOT: continue
    n, f, b, c_ = II(t.get('lanes')), II(t.get('lanes:forward')), II(t.get('lanes:backward')), II(t.get('lanes:both_ways')) or 0
    if n is None and f is None:
        if t.get('lane_markings') == 'no' or r['k'] in ('residential', 'service', 'living_street'): lanes[k] = [0, 0, 0]
    else:
        if r.get('ow'): f, b, c_ = n or f or 1, 0, 0
        elif f is None and b is None: f = (n + 1) // 2; b = n - f if n > 1 else 0
        elif f is None: f = n - b - c_ if n else b
        elif b is None: b = n - f - c_ if n else f
        if t.get('lane_markings') == 'no': f = b = c_ = 0
        lanes[k] = [f, max(b, 0), c_]; tt = {}
        for a, kk in (('turn:lanes', 'f' if r.get('ow') else None), ('turn:lanes:forward', 'f'), ('turn:lanes:backward', 'b')):
            if t.get(a) and kk: tt[kk] = t[a]
        if tt: turn[k] = tt
    if r['k'] in ('residential', 'tertiary', 'secondary', 'primary', 'unclassified', 'trunk') and not r.get('br'):      # these suburbs have poles and wires along one side of nearly every street
        L = LineString(r['p']).length; a, b = r['p'][0], r['p'][-1]; sd = 1 if sum(map(ord, r.get('n', 'x'))) % 2 else -1; sd = sd if (b[0] - a[0]) * .9 + (b[1] - a[1]) * .43 > 0 else -sd
        if L > 35: power[k] = [[0, round(L), sd, 1 if r['k'] in ('tertiary', 'secondary', 'primary', 'trunk') else 0]]
out['roads'] = R; print('roads', len(R), collections.Counter(r['k'] for r in R).most_common(8), 'lanes', len(lanes), 'power', len(power))
out['roadnodes'] = []
for e in load('nodes'):
    t = e.get('tags', {}); x, z = gx(e)
    if not pn.contains(Point(x, z)) or t.get('highway') not in ('traffic_signals', 'crossing', 'stop', 'give_way', 'bus_stop'): continue
    o = dict(k=t['highway'], x=r1(x), z=r1(z)); dr = t.get('direction') or t.get('traffic_signals:direction')
    if dr in ('forward', 'backward'): o['dir'] = dr
    if t.get('name'): o['n'] = t['name']
    if t.get('crossing'): o['c'] = t['crossing']
    out['roadnodes'].append(o)

# ================================================================ shops
m = re.search(r'^CAT=(\{.*?\})\s*$', open(os.path.join(HERE, 'make_streets.py'), encoding='utf8').read(), re.S | re.M); CAT = eval(m.group(1)); SH = []; seen = set()
NOT = set('mall place_of_worship school university college hospital library department_store attraction museum gallery information track stadium police fire_station kindergarten community_centre social_facility recycling childcare sports_centre artwork picnic_site viewpoint hotel motel apartment guest_house charging_station car_sharing pitch park playground fountain nursing_home clock grave_yard'.split())
for e in load('shops'):
    t = e.get('tags', {}); c_ = e.get('center') or e
    if 'lat' not in c_ or not t.get('name'): continue
    v = next((t[k] for k in ('shop', 'amenity', 'tourism', 'office', 'leisure', 'craft') if t.get(k)), None); x, z = gx(c_)
    if not v or v in NOT or not pn.contains(Point(x, z)): continue
    lv = t.get('level', '0').split(';')[0]
    if lv.lstrip('-').replace('.', '').isdigit() and float(lv) >= 1: continue
    n = t.get('brand') or t['name']; n = n if len(n) <= 26 else n.split(' - ')[0].split(' | ')[0]; q = (n, round(x / 20), round(z / 20))
    if q in seen: continue
    seen.add(q); SH.append([r1(x), r1(z), n[:30], CAT.get(v) or ('office' if t.get('office') else 'shop')])
if CFG.get('CORNER'):      # a shop that stands in a building the map calls a house, or nothing at all, makes it a shop: corner stores, and the rows of shops in the middle of a suburb
    tb_ = STRtree([Polygon(b['p']).buffer(0) for b in out['buildings']]); nc_ = 0
    for x, z, n, k in SH:
        j = [i for i in tb_.query(Point(x, z).buffer(14)) if tb_.geometries[i].area > 60]; j = min(j, key=lambda i: tb_.geometries[i].distance(Point(x, z)), default=None)
        if j is None or k == 'office' and tb_.geometries[j].area < 160: continue
        b = out['buildings'][j]
        if b.get('c', '') in ('', 'house', 'detached', 'residential', 'yes'): b['c'] = 'hotel' if k == 'hotel' else 'retail'; b['h'] = max(b['h'], 4.8); nc_ += 1
    print('houses made into shops', nc_)
out['streets'] = dict(lanes=lanes, turn=turn, bus=bus, power=power, shops=SH, signals=[]); print('shops', len(SH), dict(collections.Counter(q[3] for q in SH)))
