# The Ipswich line: Bundamba and Booval
TITLE = 'Bundamba and Booval'; FOLDER = 'booval'
ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley', 'wacol', 'goodna', 'riverview', 'dinmore']
GRID = (-24126.865342, 15395.75, -21126.865342, 18395.75); LID0 = (-24126.865342, 15395.75)
POLY = [(-24124.4, 15403.2), (-24124.4, 18393.2), (-21124.4, 18393.2), (-21124.4, 15403.2)]
STATIONS = {'Bundamba': 'BU', 'Booval': 'BV'}
SIGPFX = {'Bundamba': 'BM', 'Booval': 'BO'}
BALLAST = 9
OUT = [9000423065972, 24726244, 1543976141, 423065966, 1543976133, 30035900, 24726047, 30035710, 1543976140]
IN = [9001002265848, 1002265849, 1543976113, 510366374, 30035979, 30035997, 30036002, 30035984]
NOPLAT = {618772973}      # a platform of the coal loop, not for passengers
ROUTES = {'MAIN_DN': dict(before=IN, stops=[('Booval', '2'), ('Bundamba', '2')]), **{k: dict(after=OUT, stops=[('Bundamba', '1'), ('Booval', '1')]) for k in ('MAIN_UP', 'MX_UP')}}
SUBURBS = [('bundamba', [(-22700, 15300), (-21000, 15300), (-21000, 18500), (-22700, 18500)]), ('booval', [(-24300, 15300), (-22700, 15300), (-22700, 18500), (-24300, 18500)])]
