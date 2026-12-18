# Elimbah: the line north to Caboolture, Nambour and Gympie North. Written by tools/dev/northcfg.py from the map; the suburb borders are OpenStreetMap's.
TITLE = 'Elimbah'; FOLDER = 'northline/elimbah'; LIDAR = 'lidar.npy'; ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley', 'wacol', 'goodna', 'riverview', 'dinmore', 'booval', 'ipswich', 'boggo', 'coorparoo', 'cannonhill', 'hemmant', 'wynnum', 'lota', 'birkdale', 'cleveland', 'griffin', 'bracken', 'northlakes', 'decwest', 'burpengary', 'beachmere', 'godwin', 'bribie', 'woorim', 'whitepatch', 'yeronga', 'rocklea', 'sunnybank', 'runcorn', 'woodridge', 'loganlea', 'bethania', 'beenleigh', 'yatala', 'ormeau', 'pimpama', 'coomera', 'hopeisland', 'helensvale', 'gaven', 'nerang', 'merrimac', 'robina', 'varsity', 'newmarket', 'mitchelton', 'fernygrove', 'dakabin', 'narangba', 'burpengarywest', 'morayfield', 'caboolture']
GRID = (-9576.865342, -50134.25, -6226.865342, -44134.25); LID0 = (-9876.865342, -50134.25)
POLY = [(-9556.4, -48356.44), (-9346.96, -46267.78), (-9243.09, -44134.26), (-6239.45, -44134.26), (-6350.07, -46474.34), (-6555.36, -48501.56), (-6340.73, -50134.25), (-9392.44, -50134.25), (-9531.89, -49185.41)]
STATIONS = {'Elimbah': 'EB'}; SIGPFX = {'Elimbah': 'EH'}
BALLAST = 9; ISLES = 1
CROSSINGS = []
W1 = [9000013572763, 1258862937, 1258862935, 184438375, 184438374]
W2 = [9001258862936, 1328684298, 504124907, 504124908]
ROUTES = {
  'NA_DN': dict(after=W1, stops=[('Elimbah', '2')]),
  'NA_UP': dict(before=W2, stops=[('Elimbah', '1')]),
  'GY_DN': dict(after=W1, stops=[('Elimbah', '2')]),
  'GY_UP': dict(before=W2, stops=[('Elimbah', '1')])}
SUBURBS = [('elimbah', [(-9364, -46489), (-9316, -46125), (-9264, -45959), (-9244, -45817), (-7893, -45595), (-7785, -45605), (-7781, -45530), (-6500, -45361), (-6456, -45696), (-6252, -45667), (-6290, -46480), (-6495, -48501), (-6281, -50126), (-6302, -50180), (-6341, -50194), (-9392, -50194), (-9438, -50174), (-9591, -49194), (-9616, -48358), (-9443, -46626)]), ('caboolture', [(-6456, -45696), (-6500, -45361), (-7781, -45530), (-7785, -45605), (-7893, -45595), (-9244, -45817), (-9264, -45959), (-9316, -46125), (-9364, -46489), (-9443, -46626), (-9407, -46263), (-9295, -44104), (-9243, -44074), (-6210, -44082), (-6180, -44137), (-6252, -45667)])]
