"""The real train timetable: python tools/make_timetable.py [SEQ_GTFS.zip]   writes data/timetable.json
Source: Translink GTFS, https://gtfsrt.api.translink.com.au/GTFS/SEQ_GTFS.zip, (c) State of Queensland (Department of Transport and Main Roads), CC BY 4.0. About two months ahead; run again now and then."""
import csv, io, re, sys, json, zipfile, collections, datetime, urllib.request, os
src = sys.argv[1] if len(sys.argv) > 1 else None
if not src: src = io.BytesIO(urllib.request.urlopen(urllib.request.Request('https://gtfsrt.api.translink.com.au/GTFS/SEQ_GTFS.zip', headers={'User-Agent': 'map-research/1.0'}), timeout=300).read())
z = zipfile.ZipFile(src); rd = lambda n: csv.DictReader(io.TextIOWrapper(z.open(n), 'utf-8-sig'))
NAME = {'Fairfield': 'FF', 'Yeronga': 'YR', 'Yeerongpilly': 'YP', 'Moorooka': 'MK', 'Rocklea': 'RK', 'Salisbury': 'SA', 'Coopers Plains': 'CO', 'Banoon': 'BO', 'Sunnybank': 'SK', 'Altandi': 'AT', 'Runcorn': 'RC', 'Fruitgrove': 'FT', 'Kuraby': 'KB', 'Trinder Park': 'TP', 'Woodridge': 'WR', 'Kingston': 'KG', 'Loganlea': 'LG', 'Bethania': 'BT', 'Edens Landing': 'EL', 'Holmview': 'HV', 'Beenleigh': 'BLE', 'Ormeau': 'OM', 'Pimpama': 'PI', 'Coomera': 'CA', 'Hope Island': 'HI', 'Helensvale': 'HL', 'Nerang': 'NE', 'Merrimac': 'MC', 'Robina': 'RA', 'Varsity Lakes': 'VL', 'Cleveland': 'CV', 'Ormiston': 'OR', 'Wellington Point': 'WP', 'Birkdale': 'BK', 'Thorneside': 'TH', 'Lota': 'LO', 'Manly': 'ML', 'Wynnum Central': 'WL', 'Wynnum': 'WY', 'Wynnum North': 'WN', 'Lindum': 'LI', 'Hemmant': 'HE', 'Murarrie': 'MR', 'Cannon Hill': 'CH', 'Morningside': 'MO', 'Norman Park': 'NP', 'Coorparoo': 'CP', 'Buranda': 'BN', 'Dutton Park': 'DP', 'Boggo Road': 'BG', 'Ipswich': 'IP', 'East Ipswich': 'EI', 'Booval': 'BV', 'Bundamba': 'BU', 'Ebbw Vale': 'EV', 'Dinmore': 'DI', 'Riverview': 'RV', 'Redbank': 'RB', 'Goodna': 'GO', 'Gailes': 'GA', 'Wacol': 'WC', 'Richlands': 'RL', 'Oxley': 'OX', 'Darra': 'DA', 'Chelmer': 'CM', 'Graceville': 'GV', 'Sherwood': 'SW', 'Corinda': 'CQ', 'Taringa': 'TA', 'Indooroopilly': 'ID', 'South Bank': 'SBK', 'South Brisbane': 'SBE', 'Roma Street': 'RS', 'Milton': 'MI', 'Auchenflower': 'AU', 'Toowong': 'TW', 'Central': 'C', 'Fortitude Valley': 'FV', 'Bowen Hills': 'BH', 'Albion': 'AL', 'Wooloowin': 'WO', 'Eagle Junction': 'EJ', 'Clayfield': 'CF', 'Hendra': 'HD', 'Ascot': 'AS', 'Doomben': 'DO', 'Windsor': 'WI', 'Wilston': 'WIL', 'Newmarket': 'NM', 'Alderley': 'ALD', 'Enoggera': 'EN', 'Gaythorne': 'GT', 'Mitchelton': 'MT', 'Oxford Park': 'OP', 'Grovely': 'GL', 'Keperra': 'KE', 'Ferny Grove': 'FG', 'Toombul': 'TO', 'Nundah': 'NU', 'International Airport': 'IN', 'Domestic Airport': 'DM', 'Northgate': 'NG', 'Virginia': 'VI', 'Sunshine': 'SU', 'Geebung': 'GE', 'Zillmere': 'ZI', 'Carseldine': 'CD', 'Bald Hills': 'BLH', 'Strathpine': 'ST', 'Bray Park': 'BR', 'Lawnton': 'LA', 'Petrie': 'PE', 'Kallangur': 'KA', 'Murrumba Downs': 'MU', 'Mango Hill': 'MH', 'Mango Hill East': 'ME', 'Rothwell': 'RO', 'Kippa-Ring': 'KI', 'Bindha': 'BD', 'Banyo': 'BY', 'Nudgee': 'ND', 'Boondall': 'BL', 'North Boondall': 'NB', 'Deagon': 'DG', 'Sandgate': 'SG', 'Shorncliffe': 'SC', 'Dakabin': 'DK', 'Narangba': 'NR', 'Burpengary': 'BP', 'Morayfield': 'MF', 'Caboolture': 'CB', 'Elimbah': 'EB', 'Beerburrum': 'BB', 'Glass House Mountains': 'GH', 'Beerwah': 'BW', 'Landsborough': 'LB', 'Mooloolah': 'MLH', 'Eudlo': 'ED', 'Palmwoods': 'PW', 'Woombye': 'WB', 'Nambour': 'NA', 'Yandina': 'YA', 'Eumundi': 'EM', 'Cooroy': 'CY', 'Pomona': 'PO', 'Cooran': 'CN', 'Traveston': 'TV', 'Gympie North': 'GN'}
LINE = dict(CA=1, IP=1, NA=1, RW=1, GY=1, SP=2, RP=2, DB=3, SH=4, CL=4, BD=5, VL=5, FG=6, BN=6)
feed = next(rd('feed_info.txt')); D = lambda s: datetime.date(int(s[:4]), int(s[4:6]), int(s[6:])); d0, d1 = D(feed['feed_start_date']), D(feed['feed_end_date']); nd = (d1 - d0).days + 1
routes = {r['route_id']: r['route_short_name'] for r in rd('routes.txt') if r['route_type'] == '2'}; trips = {t['trip_id']: t for t in rd('trips.txt') if t['route_id'] in routes}
stop = {s['stop_id']: re.match(r'(.+?) station(?:, platform (\w+))?', s['stop_name']) for s in rd('stops.txt')}; stop = {k: (NAME[m[1].strip()], m[2] or '') for k, m in stop.items() if m and m[1].strip() in NAME}
days = {}
for c in rd('calendar.txt'):
    a, b = D(c['start_date']), D(c['end_date']); wk = [c[k] == '1' for k in ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')]; days[c['service_id']] = {i for i in range(nd) if a <= d0 + datetime.timedelta(i) <= b and wk[(d0 + datetime.timedelta(i)).weekday()]}
for c in rd('calendar_dates.txt'):
    i = (D(c['date']) - d0).days; s = days.setdefault(c['service_id'], set())
    if 0 <= i < nd: s.add(i) if c['exception_type'] == '1' else s.discard(i)
st = collections.defaultdict(list); w = csv.reader(io.TextIOWrapper(z.open('stop_times.txt'), 'utf-8-sig')); h = next(w); ti, di, si, qi = [h.index(c) for c in ('trip_id', 'departure_time', 'stop_id', 'stop_sequence')]
for r in w:
    if r[ti] in trips and r[si] in stop: a, b, c = r[di].split(':'); st[r[ti]].append((int(r[qi]), int(a) * 60 + int(b), *stop[r[si]]))
out = {}; skipped = collections.Counter()
for t, L in st.items():
    L.sort(); P = [x[2] for x in L]; plat = {x[2]: x[3] for x in L}; code = routes[trips[t]['route_id']]
    if 'C' not in P and 'SBK' not in P and 'VL' not in P and 'BLE' not in P and 'DO' not in P and 'DM' not in P and 'SC' not in P: skipped['not here'] += 1; continue
    O = ['IP', 'EI', 'BV', 'BU', 'EV', 'DI', 'RV', 'RB', 'GO', 'GA', 'WC', 'RL', 'DA', 'OX', 'CQ', 'SW', 'GV', 'CM', 'ID', 'TA', 'TW', 'AU', 'MI', 'CV', 'OR', 'WP', 'BK', 'TH', 'LO', 'ML', 'WL', 'WY', 'WN', 'LI', 'HE', 'MR', 'CH', 'MO', 'NP', 'CP', 'BN', 'VL', 'RA', 'MC', 'NE', 'HL', 'HI', 'CA', 'PI', 'OM', 'BLS', 'BLE', 'HV', 'EL', 'BT', 'LG', 'KG', 'WR', 'TP', 'KB', 'FT', 'RC', 'AT', 'SK', 'BO', 'CO', 'SA', 'RK', 'MK', 'YP', 'YR', 'FF', 'DP', 'BG', 'SBK', 'SBE', 'RS', 'C', 'FV', 'BH', 'WI', 'WIL', 'NM', 'ALD', 'EN', 'GT', 'MT', 'OP', 'GL', 'KE', 'FG', 'AL', 'WO', 'EJ', 'CF', 'HD', 'AS', 'DO', 'TO', 'NU', 'IN', 'DM', 'NG', 'VI', 'SU', 'GE', 'ZI', 'CD', 'BLH', 'ST', 'BR', 'LA', 'PE', 'DK', 'NR', 'BP', 'MF', 'CB', 'EB', 'BB', 'GH', 'BW', 'LB', 'MLH', 'ED', 'PW', 'WB', 'NA', 'YA', 'EM', 'CY', 'PO', 'CN', 'TV', 'GN', 'KA', 'MU', 'MH', 'ME', 'RO', 'KI', 'BD', 'BY', 'ND', 'BL', 'NB', 'DG', 'SG', 'SC']; n = [O.index(p) for p in P if p in O]
    if len(n) < 2: skipped['one stop'] += 1; continue
    down = n[-1] > n[0]; side = 'SBE' in P or 'SBK' in P
    if 'DM' in P or 'IN' in P: R = 'AIR_DN' if down else 'AIR_UP'
    elif 'SC' in P: R = 'SH_DN' if down else 'SH_UP'
    elif 'C' not in P: R = 'DB_DN' if down else 'DB_UP'
    elif 'DO' in P: R = 'DB_DN' if down else 'DB_UP'
    elif 'WI' in P: R = ('F2' if plat.get('FG') == '2' else 'FG') + ('_DN' if down else '_UP')      # by the platform at Ferny Grove
    elif (P[-1] == 'NG' and 'Northgate' in trips[t]['trip_headsign'] if down else P[0] == 'NG' and L[0][0] <= 1): R = 'SUB_DN' if down else 'SUB_UP'      # ends at Northgate: on into the siding and back
    elif side and max(n) <= O.index('BH'): R = 'SUB_DN' if down else 'SUB_UP'      # ends or starts at Bowen Hills: runs empty to and from the siding at Northgate
    elif 'PE' in P and (plat['PE'] == ('3' if down else '5')): one = plat.get('KI') == '1'; R = ('KN_DN' if one else 'KM_DN') if down and plat.get('ST') == '2' else ('KS' if one else 'KR') + ('_DN' if down else '_UP')      # Kippa-Ring trains; KM: the ones on the middle track from Geebung, which the expresses pass
    elif not down and 'PE' in P and 345 <= L[P.index('PE')][1] < 600 and any((d0 + datetime.timedelta(i)).weekday() < 5 for i in days.get(trips[t]['service_id'], ())): R = 'MX_UP'      # morning expresses: the middle track
    else: R = 'MAIN_DN' if down else 'MAIN_UP'
    if R in ('MAIN_DN', 'MAIN_UP', 'MX_UP') and any(q in P for q in O[O.index('EB'):O.index('GN') + 1]):      # north of Caboolture: the trains of Nambour (NA) and Gympie North (GY); the few of them from Springfield follow the others west of Darra
        R = ('GY' if any(q in P for q in O[O.index('YA'):O.index('GN') + 1]) else 'NA') + ('_DN' if down else '_UP'); L = [q for q in L if q[2] != 'RL']; P = [x[2] for x in L]
    if R in ('MAIN_DN', 'MAIN_UP', 'MX_UP') and 'RL' in P: R = 'MS_DN' if down else 'MS_UP'      # to and from Springfield
    if R[:2] in ('KR', 'KS', 'KM', 'KN'): L = [q for q in L if q[2] not in ('WC', 'IP', 'EI', 'BV', 'BU', 'EV', 'DI', 'RV', 'RB', 'GO', 'GA')]      # the few between Kippa-Ring and Ipswich follow the others here
    if 'BN' in P:      # the Cleveland line: two routes one after the other, changing at South Bank; CL1 and CL2 by the platform at Cleveland
        if R[:3] in ('SH_', 'AIR', 'SUB'): k = 'CL' + (plat.get('CV') or '1') + R[-3:]; R = k + '/' + R if down else R + '/' + k
        else: L = [q for q in L if q[2] not in O[O.index('CV'):O.index('DP')]]      # a few to Doomben and Ferny Grove: they leave the map at Boggo Road
    G = O[:0] + [p for p in O if O.index('VL') <= O.index(p) <= O.index('FF')]
    if any(p in G for p in P):      # the line to Beenleigh and the Gold Coast: a second route from South Bank on, like Cleveland. G: Gold Coast (by the platform at Varsity Lakes), B: Beenleigh (M: by the middle track from Coopers Plains to Kuraby)
        far_ = 'VL' in P; k = ('G' + (plat.get('VL') or '2') if far_ else 'BM' if '2' in {plat.get(q) for q in ('CO', 'BO', 'SK', 'AT', 'RC', 'FT', 'KB')} else 'BL') + R[-3:]
        if not far_ and 'BLE' in P: L = L + [(0, L[-1][1] + 4, 'BLS', '')] if not down else [(0, L[0][1] - 4, 'BLS', '')] + L
        if not side: R = k      # track work nearer the city: these trains run from and to a station on the way (Banoon)
        elif R[:3] in ('SH_', 'AIR', 'SUB', 'FG_', 'F2_', 'DB_'): R = k + '/' + R if down else R + '/' + k
        else: L = [q for q in L if q[2] not in G]
    to = re.sub(r' station.*', '', trips[t]['trip_headsign']).replace('Domestic Airport', 'Brisbane Airport').replace('International Airport', 'Brisbane Airport'); no = LINE.get(code[2:]) or LINE.get(code[:2]) or 1
    if to == 'Bowen Hills' and down is False: to = 'Roma Street'
    run = [(p, m) for _, m, p, _ in L if p in O]
    far = 4 if 'NG' in P else 16
    if R.endswith('SUB_DN'): run.append(('NGS', run[-1][1] + far))
    if R.startswith('SUB_UP'): run.insert(0, ('NGS', run[0][1] - far))
    k = (R, no, to, code[2:], tuple(run)); out.setdefault(k, set()).update(days.get(trips[t]['service_id'], ()))
wd = lambda i: (d0 + datetime.timedelta(i)).weekday(); run_ = {i for k, v in out.items() if re.search(r'G\d_', k[0]) and '/' in k[0] for i in v}; some = {i for k, v in out.items() if re.search(r'G\d_', k[0]) for i in v}; like_ = {}
for i in range(nd):      # days on which the real line to the Gold Coast is shut for track work (buses instead): the game runs the trains of the nearest ordinary day of the same kind
    if i in some: continue
    c_ = [j for j in run_ if (wd(j) if wd(j) > 4 else 0) == (wd(i) if wd(i) > 4 else 0)] or [j for j in run_ if wd(j) > 4]
    if c_: like_[i] = min(c_, key=lambda j: abs(j - i))
for k in list(out): out[k] = {i for i in out[k] if i not in like_} | {i for i, j in like_.items() if j in out[k]}
print('days with the trains of another day:', {str(d0 + datetime.timedelta(i)): str(d0 + datetime.timedelta(j)) for i, j in like_.items()})
sets, dest, T = {}, {}, []
for (R, no, to, c, L), s in sorted(out.items(), key=lambda q: (q[0][0], q[0][4][0][1])):
    if not s: continue
    b = format(sum(1 << i for i in s), 'x'); m0 = L[0][1]; T.append([R, dest.setdefault(f'T{no} {to}', len(dest)), sets.setdefault(b, len(sets)), m0, ' '.join(f'{p}{m - m0}' for p, m in L)])
json.dump({'from': d0.isoformat(), 'days': nd, 'dest': list(dest), 'sets': list(sets), 'trips': T}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'timetable.json'), 'w'), separators=(',', ':'))
print(d0, nd, 'days', len(T), 'trips', len(sets), 'sets', dict(collections.Counter(t[0] for t in T)), dict(skipped), list(dest)[:40])
for i in range(0, 9): print(d0 + datetime.timedelta(i), (d0 + datetime.timedelta(i)).strftime('%a'), dict(collections.Counter(t[0] for t in T if int(list(sets)[t[2]], 16) >> i & 1)))
