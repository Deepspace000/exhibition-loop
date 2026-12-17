# Hope Island: the line to Beenleigh and the Gold Coast. Written by tools/dev/goldcfg.py from the map; the suburb borders are OpenStreetMap's.
TITLE = 'Hope Island'; FOLDER = 'goldline/hopeisland'; LIDAR = 'lidar.npy'; ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley', 'wacol', 'goodna', 'riverview', 'dinmore', 'booval', 'ipswich', 'boggo', 'coorparoo', 'cannonhill', 'hemmant', 'wynnum', 'lota', 'birkdale', 'cleveland', 'griffin', 'bracken', 'northlakes', 'decwest', 'burpengary', 'beachmere', 'godwin', 'bribie', 'woorim', 'whitepatch', 'yeronga', 'rocklea', 'sunnybank', 'runcorn', 'woodridge', 'loganlea', 'bethania', 'beenleigh', 'yatala', 'ormeau', 'pimpama', 'coomera']
GRID = (28323.134658, 46365.75, 32423.134658, 49615.75); LID0 = (26623.134658, 46365.75)
POLY = [(29266.21, 49613.15), (32388.57, 49613.15), (32255.23, 48973.2), (31719.49, 47613.03), (31455.15, 46363.15), (31120.14, 46363.15), (31120.14, 46363.16), (28364.74, 46363.16), (28807.01, 48345.65)]
STATIONS = {'Hope Island': 'HI'}; SIGPFX = {'Hope Island': 'HI'}
BALLAST = 9; ISLES = 1
W1 = [9000123324123, 10298530, 10298588, 10298590, 10298591, 10298608, 10298684]
W2 = [9001072849626, 1072849623, 1072849625, 1072849628, 1072849627, 1072849630, 1072849629]
ROUTES = {
  'G1_UP': dict(after=W1, stops=[('Hope Island', '1')]),
  'G2_UP': dict(after=W1, stops=[('Hope Island', '1')]),
  'G1_DN': dict(before=W2, stops=[('Hope Island', '2')]),
  'G2_DN': dict(before=W2, stops=[('Hope Island', '2')])}
SUBURBS = [('helensvale', [(32342, 49664), (32380, 49276), (32313, 48956), (31777, 47596), (31665, 47065), (31481, 47023), (31425, 47038), (31313, 47132), (31223, 47291), (31161, 47357), (30869, 47418), (30727, 47420), (30278, 47302), (30208, 47242), (30215, 47171), (30259, 47112), (30400, 47048), (30335, 46928), (30417, 46732), (30366, 46645), (30320, 46670), (30158, 46682), (29531, 46621), (29226, 46625), (28397, 46721), (28748, 48359), (29232, 49662)]), ('hopeisland', [(30484, 46303), (30429, 46399), (30366, 46645), (30417, 46732), (30334, 46908), (30400, 47048), (30289, 47093), (30229, 47148), (30204, 47218), (30233, 47276), (30387, 47336), (30663, 47408), (30869, 47418), (31161, 47357), (31223, 47291), (31313, 47132), (31425, 47038), (31481, 47023), (31665, 47065), (31514, 46351), (31483, 46310)]), ('coomera', [(28397, 46721), (29226, 46625), (29531, 46621), (30158, 46682), (30320, 46670), (30366, 46645), (30386, 46607), (30429, 46399), (30484, 46303), (28353, 46304), (28325, 46318)])]
