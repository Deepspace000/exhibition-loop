# The Ipswich line: Dinmore and Ebbw Vale
TITLE = 'Dinmore and Ebbw Vale'; FOLDER = 'dinmore'
ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley', 'wacol', 'goodna', 'riverview']
GRID = (-21126.865342, 14395.75, -18126.865342, 17895.75); LID0 = (-21126.865342, 14395.75)
POLY = [(-21124.4, 14403.2), (-21124.4, 17893.2), (-18124.4, 17893.2), (-18124.4, 14403.2)]
STATIONS = {'Dinmore': 'DI', 'Ebbw Vale': 'EV'}
SIGPFX = {'Dinmore': 'DN', 'Ebbw Vale': 'EB'}
BALLAST = 9
OUT = [9001543976117, 1543976125, 423065972]
IN = [9001543976154, 1543976155, 1002265848]
ROUTES = {'MAIN_DN': dict(before=IN, stops=[('Ebbw Vale', '2'), ('Dinmore', '2')]), **{k: dict(after=OUT, stops=[('Dinmore', '1'), ('Ebbw Vale', '1')]) for k in ('MAIN_UP', 'MX_UP')}}
SUBURBS = [('dinmore', [(-19700, 14300), (-18000, 14300), (-18000, 18000), (-19700, 18000)]), ('ebbwvale', [(-21300, 14300), (-19700, 14300), (-19700, 18000), (-21300, 18000)])]
