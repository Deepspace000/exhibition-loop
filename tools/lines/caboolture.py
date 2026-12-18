# Caboolture: the line north to Caboolture, Nambour and Gympie North. Written by tools/dev/northcfg.py from the map; the suburb borders are OpenStreetMap's.
TITLE = 'Caboolture'; FOLDER = 'northline/caboolture'; LIDAR = 'lidar.npy'; ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley', 'wacol', 'goodna', 'riverview', 'dinmore', 'booval', 'ipswich', 'boggo', 'coorparoo', 'cannonhill', 'hemmant', 'wynnum', 'lota', 'birkdale', 'cleveland', 'griffin', 'bracken', 'northlakes', 'decwest', 'burpengary', 'beachmere', 'godwin', 'bribie', 'woorim', 'whitepatch', 'yeronga', 'rocklea', 'sunnybank', 'runcorn', 'woodridge', 'loganlea', 'bethania', 'beenleigh', 'yatala', 'ormeau', 'pimpama', 'coomera', 'hopeisland', 'helensvale', 'gaven', 'nerang', 'merrimac', 'robina', 'varsity', 'newmarket', 'mitchelton', 'fernygrove', 'dakabin', 'narangba', 'burpengarywest', 'morayfield']
GRID = (-9276.865342, -44134.25, -5526.865342, -39634.25); LID0 = (-9626.865342, -44134.25)
POLY = [(-8585.27, -40530.45), (-8859.54, -39681.5), (-8860.91, -39634.26), (-5735.0, -39634.26), (-5575.42, -40104.83), (-5544.68, -40671.76), (-5660.14, -41268.63), (-6165.33, -42566.23), (-6239.45, -44134.25), (-9243.09, -44134.25), (-9145.39, -42127.49)]
STATIONS = {'Caboolture': 'CB'}; SIGPFX = {'Caboolture': 'CB'}
BALLAST = 9; ISLES = 1
CROSSINGS = [(-7459.0, -41749.5, 14), (-7665.1, -42441.4, 14), (-7664.5, -42428.3, 14), (-7455.4, -41751.3, 14), (-7660.5, -42429.8, 14), (-7661.2, -42443.4, 14)]
W1 = [9001547457671, 504124900, 13557373, 1206292506, 842084230, 1041315714, 615774071, 1055380328, 1547457673]
W2 = [9001547457670, 13556911, 504124901, 1206292505, 1041315714, 615774071, 1055380328, 1547457673]
W3 = [9001547457671, 504124900, 13557373, 1206292506, 1041315715, 1547457672, 13572392, 1547457667, 13572525, 1547457677, 13572532, 13572754, 13572763]
W4 = [9001547457670, 13556911, 504124901, 1206292505, 1041315714, 1041315710, 1204172105, 1547457673, 504124903, 1547457676, 504124904, 1547457668, 504124911, 504124910, 1258862936]
ROUTES = {
  'MAIN_DN': dict(after=W1, stops=[('Caboolture', '3')]),
  'MS_DN': dict(after=W1, stops=[('Caboolture', '3')]),
  'MAIN_UP': dict(before=W2, stops=[('Caboolture', '3')]),
  'MX_UP': dict(before=W2, stops=[('Caboolture', '3')]),
  'MS_UP': dict(before=W2, stops=[('Caboolture', '3')]),
  'NA_DN': dict(after=W3, stops=[('Caboolture', '1')]),
  'NA_UP': dict(before=W4, stops=[('Caboolture', '2')]),
  'GY_DN': dict(after=W3, stops=[('Caboolture', '1')]),
  'GY_UP': dict(before=W4, stops=[('Caboolture', '2')])}
SUBURBS = [('caboolturesouth', [(-7602, -39602), (-7422, -39574), (-5803, -39574), (-5813, -39710), (-5838, -39715), (-5875, -39670), (-5892, -39696), (-5847, -39797), (-5769, -39904), (-5824, -39976), (-5773, -40086), (-5763, -40159), (-5825, -40276), (-5917, -40351), (-6145, -40467), (-6428, -40553), (-6618, -40703), (-6647, -40754), (-6723, -40779), (-7013, -40813), (-7090, -40807), (-7334, -40536), (-7676, -40393), (-7835, -40292), (-7969, -40332), (-8144, -40467), (-8413, -40720), (-8508, -40781), (-8743, -40799), (-8649, -40530), (-8917, -39700), (-8921, -39630), (-8904, -39592), (-8861, -39574), (-7606, -39574)]), ('morayfield', [(-5655, -39869), (-5769, -39904), (-5883, -39735), (-5882, -39672), (-5838, -39715), (-5813, -39710), (-5803, -39574), (-5718, -39577), (-5680, -39610), (-5591, -39871)]), ('caboolture', [(-8743, -40799), (-8508, -40781), (-8413, -40720), (-8144, -40467), (-7969, -40332), (-7835, -40292), (-7676, -40393), (-7334, -40536), (-7090, -40807), (-7013, -40813), (-6670, -40767), (-6500, -40595), (-6428, -40553), (-6145, -40467), (-5872, -40318), (-5800, -40241), (-5763, -40159), (-5818, -39953), (-5726, -39887), (-5591, -39871), (-5516, -40096), (-5486, -40683), (-5602, -41285), (-6106, -42579), (-6180, -44137), (-6202, -44181), (-6239, -44194), (-9243, -44194), (-9290, -44171), (-9303, -44131), (-9205, -42119)])]
