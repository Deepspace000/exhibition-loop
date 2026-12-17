# Pimpama: the line to Beenleigh and the Gold Coast. Written by tools/dev/goldcfg.py from the map; the suburb borders are OpenStreetMap's.
TITLE = 'Pimpama'; FOLDER = 'goldline/pimpama'; LIDAR = 'lidar.npy'; ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley', 'wacol', 'goodna', 'riverview', 'dinmore', 'booval', 'ipswich', 'boggo', 'coorparoo', 'cannonhill', 'hemmant', 'wynnum', 'lota', 'birkdale', 'cleveland', 'griffin', 'bracken', 'northlakes', 'decwest', 'burpengary', 'beachmere', 'godwin', 'bribie', 'woorim', 'whitepatch', 'yeronga', 'rocklea', 'sunnybank', 'runcorn', 'woodridge', 'loganlea', 'bethania', 'beenleigh', 'yatala', 'ormeau']
GRID = (24123.134658, 39115.75, 29123.134658, 42615.75); LID0 = (24123.134658, 39115.75)
POLY = [(24855.61, 39943.71), (26153.08, 42273.51), (26230.71, 42613.15), (29120.13, 42613.15), (29120.13, 41836.73), (28840.51, 40933.22), (27826.91, 39113.15), (27620.14, 39113.15), (27620.14, 39113.16), (24126.13, 39113.16), (24126.13, 39174.77), (24236.2, 39254.9)]
STATIONS = {'Pimpama': 'PI'}; SIGPFX = {'Pimpama': 'PI'}
BALLAST = 9; ISLES = 1
W1 = [9000123324082, 123324105, 178708367, 178708368]
W2 = [9000009930501, 9930504, 9930527, 45520619]
ROUTES = {
  'G1_UP': dict(after=W1, stops=[('Pimpama', '1')]),
  'G2_UP': dict(after=W1, stops=[('Pimpama', '1')]),
  'G1_DN': dict(before=W2, stops=[('Pimpama', '2')]),
  'G2_DN': dict(before=W2, stops=[('Pimpama', '2')])}
SUBURBS = [('pimpama', [(25633, 41076), (25585, 41377), (25621, 41442), (25824, 41477), (25788, 41680), (25991, 41719), (25938, 42011), (26096, 42295), (26161, 42577), (26685, 42673), (27332, 42673), (27232, 42214), (27299, 42060), (29180, 42403), (29179, 41825), (28896, 40910), (27879, 39084), (27850, 39058), (24126, 39053), (24084, 39071), (24066, 39113), (24079, 39212), (24196, 39300), (24806, 39979), (25396, 41038)]), ('coomera', [(29180, 42403), (27299, 42060), (27232, 42214), (27332, 42673), (29138, 42671), (29179, 42625)]), ('willowvale', [(25991, 41719), (25788, 41680), (25824, 41477), (25621, 41442), (25938, 42011)]), ('willowvale', [(25585, 41377), (25633, 41076), (25396, 41038)])]
