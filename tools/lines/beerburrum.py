# Beerburrum: the line north to Caboolture, Nambour and Gympie North. Written by tools/dev/northcfg.py from the map; the suburb borders are OpenStreetMap's.
TITLE = 'Beerburrum'; FOLDER = 'northline/beerburrum'; LIDAR = 'lidar.npy'; ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley', 'wacol', 'goodna', 'riverview', 'dinmore', 'booval', 'ipswich', 'boggo', 'coorparoo', 'cannonhill', 'hemmant', 'wynnum', 'lota', 'birkdale', 'cleveland', 'griffin', 'bracken', 'northlakes', 'decwest', 'burpengary', 'beachmere', 'godwin', 'bribie', 'woorim', 'whitepatch', 'yeronga', 'rocklea', 'sunnybank', 'runcorn', 'woodridge', 'loganlea', 'bethania', 'beenleigh', 'yatala', 'ormeau', 'pimpama', 'coomera', 'hopeisland', 'helensvale', 'gaven', 'nerang', 'merrimac', 'robina', 'varsity', 'newmarket', 'mitchelton', 'fernygrove', 'dakabin', 'narangba', 'burpengarywest', 'morayfield', 'caboolture', 'elimbah']
GRID = (-9426.865342, -55634.25, -5126.865342, -50134.25); LID0 = (-9626.865342, -55634.25)
POLY = [(-8233.92, -54747.16), (-9110.02, -52055.87), (-9392.44, -50134.26), (-6340.73, -50134.26), (-6168.84, -51441.71), (-5383.28, -53698.9), (-5179.64, -54836.08), (-5218.83, -55427.34), (-5299.72, -55634.25), (-8455.8, -55634.25), (-8470.33, -55452.13)]
STATIONS = {'Beerburrum': 'BB'}; SIGPFX = {'Beerburrum': 'BB'}
BALLAST = 9; ISLES = 1
CROSSINGS = []
W1 = [9000184438374, 173871570, 173871574, 1258862939, 1259065552, 1259065553]
W2 = [9000504124908, 504124913, 504124914, 1258862940, 1259065553]
ROUTES = {
  'NA_DN': dict(after=W1, stops=[('Beerburrum', '2')]),
  'NA_UP': dict(before=W2, stops=[('Beerburrum', '1')]),
  'GY_DN': dict(after=W1, stops=[('Beerburrum', '2')]),
  'GY_UP': dict(before=W2, stops=[('Beerburrum', '1')])}
SUBURBS = [('elimbah', [(-5572, -52974), (-5963, -52739), (-6308, -53177), (-6368, -53386), (-6441, -53433), (-6487, -53430), (-7033, -53760), (-7034, -53819), (-7160, -53835), (-7292, -53895), (-7373, -53982), (-7414, -54138), (-7696, -54185), (-7802, -54141), (-8012, -54093), (-8198, -54232), (-8367, -54290), (-8444, -54296), (-9168, -52070), (-9452, -50143), (-9440, -50097), (-9392, -50074), (-6341, -50074), (-6303, -50087), (-6281, -50126), (-6110, -51428)]), ('beerburrum', [(-8444, -54296), (-8198, -54232), (-8012, -54093), (-7802, -54141), (-7696, -54185), (-7414, -54138), (-7373, -53982), (-7292, -53895), (-7160, -53835), (-7034, -53819), (-7033, -53760), (-6487, -53430), (-6441, -53433), (-6368, -53386), (-6308, -53177), (-5963, -52739), (-5572, -52974), (-5325, -53684), (-5120, -54833), (-5163, -55449), (-5246, -55662), (-5294, -55694), (-8473, -55692), (-8515, -55645), (-8529, -55439), (-8297, -54747)])]
