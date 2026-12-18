# Dakabin: the line north to Caboolture, Nambour and Gympie North. Written by tools/dev/northcfg.py from the map; the suburb borders are OpenStreetMap's.
TITLE = 'Dakabin'; FOLDER = 'northline/dakabin'; LIDAR = 'lidar.npy'; ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley', 'wacol', 'goodna', 'riverview', 'dinmore', 'booval', 'ipswich', 'boggo', 'coorparoo', 'cannonhill', 'hemmant', 'wynnum', 'lota', 'birkdale', 'cleveland', 'griffin', 'bracken', 'northlakes', 'decwest', 'burpengary', 'beachmere', 'godwin', 'bribie', 'woorim', 'whitepatch', 'yeronga', 'rocklea', 'sunnybank', 'runcorn', 'woodridge', 'loganlea', 'bethania', 'beenleigh', 'yatala', 'ormeau', 'pimpama', 'coomera', 'hopeisland', 'helensvale', 'gaven', 'nerang', 'merrimac', 'robina', 'varsity', 'newmarket', 'mitchelton', 'fernygrove']
GRID = (-7376.865342, -26134.25, -3676.865342, -21384.25); LID0 = (-7376.865342, -26134.25)
POLY = [(-6593.27, -23512.32), (-6507.01, -22805.09), (-6642.85, -21929.16), (-6528.44, -21384.25), (-5354.73, -21384.25), (-5350.0, -21400.0), (-4700.0, -21400.0), (-4700.0, -21900.0), (-4000.0, -22350.0), (-3700.0, -22418.18), (-3700.0, -25537.07), (-3734.33, -25669.27), (-3975.39, -26134.25), (-7373.87, -26134.25), (-7373.87, -26093.26), (-6473.29, -24351.06)]
STATIONS = {'Dakabin': 'DK'}; SIGPFX = {'Dakabin': 'DK'}
BALLAST = 9; ISLES = 1
CROSSINGS = []
BACK = [1457936596]
W1 = [9001457936597, 577680136, 1457936594, 1457936592, 10672700, 10672701]
W2 = [9001457936596, 988476679, 1457936595, 1457936593, 577680134, 577680133]
ROUTES = {
  'MAIN_DN': dict(after=W1, stops=[('Dakabin', '2')]),
  'MS_DN': dict(after=W1, stops=[('Dakabin', '2')]),
  'MAIN_UP': dict(before=W2, stops=[('Dakabin', '1')]),
  'MX_UP': dict(before=W2, stops=[('Dakabin', '1')]),
  'MS_UP': dict(before=W2, stops=[('Dakabin', '1')]),
  'NA_DN': dict(copy='MAIN_DN', after=W1, stops=[('Dakabin', '2')]),
  'NA_UP': dict(copy='MAIN_UP', before=W2, stops=[('Dakabin', '1')]),
  'GY_DN': dict(copy='MAIN_DN', after=W1, stops=[('Dakabin', '2')]),
  'GY_UP': dict(copy='MAIN_UP', before=W2, stops=[('Dakabin', '1')])}
SUBURBS = [('kallangur', [(-5017, -22660), (-5154, -22070), (-5163, -21896), (-5142, -21726), (-5062, -21559), (-4920, -21340), (-4683, -21343), (-4640, -21394), (-4640, -21867), (-3976, -22294), (-3681, -22361), (-3642, -22401), (-3640, -24559), (-4540, -24701), (-4605, -24379), (-4973, -24439), (-4974, -24328), (-5002, -24259), (-4999, -24187), (-5113, -23578), (-5120, -23451), (-5103, -23149), (-5042, -23061), (-5018, -22948)]), ('petrie', [(-4920, -21340), (-5112, -21647), (-5142, -21726), (-5163, -21896), (-5154, -22070), (-5021, -22645), (-5207, -22743), (-5338, -22772), (-5390, -22837), (-5443, -22953), (-5509, -22949), (-6571, -22429), (-6502, -22187), (-6387, -21950), (-6649, -21824), (-6670, -21766), (-6587, -21372), (-6562, -21334), (-5355, -21324), (-5314, -21340)]), ('kurwongbah', [(-5021, -22645), (-5018, -22948), (-5042, -23061), (-5103, -23149), (-5120, -23451), (-5113, -23578), (-4999, -24187), (-5002, -24259), (-4974, -24328), (-4996, -24578), (-5170, -25138), (-5162, -25163), (-5181, -25164), (-5288, -25393), (-5426, -25543), (-5579, -25792), (-5723, -26194), (-7407, -26184), (-7433, -26146), (-7427, -26066), (-6535, -24341), (-6653, -23516), (-6568, -22806), (-6703, -21933), (-6670, -21766), (-6649, -21824), (-6387, -21950), (-6502, -22187), (-6571, -22429), (-5494, -22954), (-5443, -22953), (-5390, -22837), (-5338, -22772), (-5207, -22743), (-5046, -22649)]), ('dakabin', [(-5579, -25792), (-5426, -25543), (-5288, -25393), (-5181, -25164), (-5162, -25163), (-5170, -25138), (-4996, -24578), (-4973, -24439), (-4605, -24379), (-4540, -24701), (-3640, -24559), (-3641, -25547), (-3681, -25697), (-3942, -26184), (-5723, -26194)])]
