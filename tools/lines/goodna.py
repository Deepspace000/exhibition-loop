# The Ipswich line: Gailes and Goodna
TITLE = 'Gailes and Goodna'; FOLDER = 'goodna'
ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley', 'wacol']
GRID = (-14126.865342, 14895.75, -9626.865342, 17895.75); LID0 = (-14126.865342, 14895.75)
POLY = [(-14124.4, 14903.2), (-14124.4, 17893.2), (-9629.4, 17893.2), (-9629.4, 15893.2), (-11124.4, 15893.2), (-11124.4, 14903.2)]
STATIONS = {'Gailes': 'GA', 'Goodna': 'GO'}
SIGPFX = {'Gailes': 'GL', 'Goodna': 'GD'}
BALLAST = 9
NOPLAT = {61047377, 61047397}      # single lines on the map: drawn beside the tracks instead
SIDES = [('Gailes', '1', (1543976120, 1543976138), (-10625, 16216), (-10688, 16360), 5, (-10640, 16300)), ('Gailes', '2', (1543976119,), (-10629, 16214), (-10690, 16358), 5, (-10680, 16290))]
OUT = [9000423236505, 1543976120, 1543976138, 23212684, 1543976152, 23212851, 23310110, 53633291, 1543976136, 423236498, 30683985, 1543976153, 30684474, 1543976156, 1543976131, 172646268, 1543976112]
IN = [9000201874778, 1543976119, 1543976150, 1543976123, 201874779, 478542615, 201874780, 423236499, 1543976147, 64145946, 478542616, 478542613, 1543976130, 1543976134, 1543976146]
ROUTES = {'MAIN_DN': dict(before=IN, stops=[('Goodna', '2'), ('Gailes', '2')]), **{k: dict(after=OUT, stops=[('Gailes', '1'), ('Goodna', '1')]) for k in ('MAIN_UP', 'MX_UP')}}
SUBURBS = [('gailes', [(-11800, 14800), (-9500, 14800), (-9500, 18000), (-11800, 18000)]), ('goodna', [(-14300, 14800), (-11800, 14800), (-11800, 18000), (-14300, 18000)])]
