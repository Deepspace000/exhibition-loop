# Coomera: the line to Beenleigh and the Gold Coast. Written by tools/dev/goldcfg.py from the map; the suburb borders are OpenStreetMap's.
TITLE = 'Coomera'; FOLDER = 'goldline/coomera'; LIDAR = 'lidar.npy'; ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley', 'wacol', 'goodna', 'riverview', 'dinmore', 'booval', 'ipswich', 'boggo', 'coorparoo', 'cannonhill', 'hemmant', 'wynnum', 'lota', 'birkdale', 'cleveland', 'griffin', 'bracken', 'northlakes', 'decwest', 'burpengary', 'beachmere', 'godwin', 'bribie', 'woorim', 'whitepatch', 'yeronga', 'rocklea', 'sunnybank', 'runcorn', 'woodridge', 'loganlea', 'bethania', 'beenleigh', 'yatala', 'ormeau', 'pimpama']
GRID = (26173.134658, 42615.75, 31123.134658, 46365.75); LID0 = (25623.134658, 42615.75)
POLY = [(26670.97, 43894.34), (27419.23, 44889.83), (28227.14, 45746.38), (28364.74, 46363.15), (31120.13, 46363.15), (31120.13, 44909.34), (30959.02, 44493.48), (30538.57, 43816.83), (29449.93, 42613.15), (29120.14, 42613.15), (29120.14, 42613.16), (26230.71, 42613.16), (26337.49, 43080.34)]
STATIONS = {'Coomera': 'CA'}; SIGPFX = {'Coomera': 'CA'}
BALLAST = 9; ISLES = 1
W1 = [9000178708368, 123324126, 45520613, 45520617, 45520630, 45520621, 123324116, 123324118, 123324090, 123324109, 123324100, 123324121, 123324127, 123324123]
W2 = [9000045520619, 45520612, 45520589, 45520597, 45520632, 151174284, 45520626, 1072849618, 1072849617, 1072849620, 1072849619, 1072849622, 1072849621, 1072849624, 1072849626]
ROUTES = {
  'G1_UP': dict(after=W1, stops=[('Coomera', '1')]),
  'G2_UP': dict(after=W1, stops=[('Coomera', '1')]),
  'G1_DN': dict(before=W2, stops=[('Coomera', '2')]),
  'G2_DN': dict(before=W2, stops=[('Coomera', '2')])}
SUBURBS = [('pimpama', [(26180, 42580), (27179, 42772), (27359, 42797), (27306, 42553), (26231, 42553)]), ('hopeisland', [(31082, 44646), (30992, 44821), (30895, 45208), (30683, 45684), (30465, 46361), (30425, 46423), (31126, 46423), (31176, 46386), (31180, 44904)]), ('coomera', [(30425, 46423), (30465, 46361), (30683, 45684), (30895, 45208), (30992, 44821), (31082, 44646), (31010, 44462), (30586, 43781), (29472, 42557), (27306, 42553), (27483, 43290), (27730, 44040), (27867, 44648), (28119, 45292), (28208, 45567), (28267, 45831), (28338, 46417)]), ('uppercoomera', [(27359, 42797), (26180, 42580), (26172, 42603), (26280, 43098), (26618, 43922), (27371, 44926), (28172, 45776), (28306, 46376), (28338, 46417), (28267, 45831), (28208, 45567), (28119, 45292), (27867, 44648), (27713, 43976), (27483, 43290)])]
