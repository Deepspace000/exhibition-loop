# Burpengary: the line north to Caboolture, Nambour and Gympie North. Written by tools/dev/northcfg.py from the map; the suburb borders are OpenStreetMap's.
TITLE = 'Burpengary'; FOLDER = 'northline/burpengarywest'; LIDAR = 'lidar.npy'; ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley', 'wacol', 'goodna', 'riverview', 'dinmore', 'booval', 'ipswich', 'boggo', 'coorparoo', 'cannonhill', 'hemmant', 'wynnum', 'lota', 'birkdale', 'cleveland', 'griffin', 'bracken', 'northlakes', 'decwest', 'burpengary', 'beachmere', 'godwin', 'bribie', 'woorim', 'whitepatch', 'yeronga', 'rocklea', 'sunnybank', 'runcorn', 'woodridge', 'loganlea', 'bethania', 'beenleigh', 'yatala', 'ormeau', 'pimpama', 'coomera', 'hopeisland', 'helensvale', 'gaven', 'nerang', 'merrimac', 'robina', 'varsity', 'newmarket', 'mitchelton', 'fernygrove', 'dakabin', 'narangba']
GRID = (-8826.865342, -35134.25, -5026.865342, -30634.25); LID0 = (-9126.865342, -35134.25)
POLY = [(-8409.59, -32327.57), (-8657.57, -31660.25), (-8797.16, -30634.26), (-5763.25, -30634.26), (-5450.88, -31764.02), (-5057.15, -35134.25), (-8051.52, -35134.25), (-8230.21, -34340.16)]
STATIONS = {'Burpengary': 'BP'}; SIGPFX = {'Burpengary': 'BG'}
BALLAST = 9; ISLES = 1
CROSSINGS = [(-6882.0, -32509.8, 14), (-6885.7, -32510.4, 14)]
W1 = [9001457934524, 32887015, 1457934522, 1457934520, 423241330, 32886946, 32960320, 25174283, 504124897]
W2 = [9001457934523, 10672911, 1457934521, 1457934519, 423241329, 25174290, 32960321, 32886954, 173871564]
ROUTES = {
  'MAIN_DN': dict(after=W1, stops=[('Burpengary', '2')]),
  'MS_DN': dict(after=W1, stops=[('Burpengary', '2')]),
  'MAIN_UP': dict(before=W2, stops=[('Burpengary', '1')]),
  'MX_UP': dict(before=W2, stops=[('Burpengary', '1')]),
  'MS_UP': dict(before=W2, stops=[('Burpengary', '1')]),
  'NA_DN': dict(after=W1, stops=[('Burpengary', '2')]),
  'NA_UP': dict(before=W2, stops=[('Burpengary', '1')]),
  'GY_DN': dict(after=W1, stops=[('Burpengary', '2')]),
  'GY_UP': dict(before=W2, stops=[('Burpengary', '1')])}
SUBURBS = [('narangba', [(-7204, -31362), (-7153, -31521), (-6987, -31843), (-7140, -31865), (-7302, -31781), (-7412, -31698), (-7658, -31731), (-7529, -31835), (-7725, -31907), (-7888, -32036), (-7954, -32040), (-8134, -32152), (-8360, -32241), (-8445, -32223), (-8540, -32150), (-8716, -31675), (-8851, -30607), (-8797, -30574), (-7338, -30574)]), ('morayfield', [(-8309, -33500), (-8255, -33847), (-8210, -34011), (-8090, -34815), (-6655, -34581), (-6608, -34763), (-6567, -35194), (-8052, -35194), (-8093, -35177), (-8290, -34345), (-8365, -33508)]), ('burpengary', [(-6608, -34763), (-6655, -34581), (-8090, -34815), (-8210, -34011), (-8255, -33847), (-8309, -33500), (-8365, -33508), (-8469, -32341), (-8540, -32150), (-8445, -32223), (-8360, -32241), (-8134, -32152), (-7954, -32040), (-7888, -32036), (-7725, -31907), (-7529, -31835), (-7658, -31731), (-7412, -31698), (-7302, -31781), (-7140, -31865), (-6987, -31843), (-7153, -31521), (-7195, -31404), (-7338, -30574), (-5751, -30575), (-5705, -30618), (-5392, -31753), (-4999, -35151), (-5057, -35194), (-6567, -35194)])]
