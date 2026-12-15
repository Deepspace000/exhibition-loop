# The Ipswich line: Redbank and Riverview
TITLE = 'Redbank and Riverview'; FOLDER = 'riverview'
ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley', 'wacol', 'goodna']
GRID = (-18126.865342, 14395.75, -14126.865342, 17395.75); LID0 = (-18126.865342, 14395.75)
POLY = [(-18124.4, 14403.2), (-18124.4, 17393.2), (-14124.4, 17393.2), (-14124.4, 14403.2)]
STATIONS = {'Redbank': 'RB', 'Riverview': 'RV'}
SIGPFX = {'Redbank': 'RK', 'Riverview': 'RW'}
BALLAST = 9
NOPLAT = {218189525, 218189526}
SIDES = [('Redbank', '1', (11361712,), (-15201, 15990), (-15353, 16022), 5, (-15270, 16030)), ('Redbank', '2', (478542608,), (-15203, 15981), (-15354, 16013), 5, (-15280, 15980))]
OUT = [9001543976112, 478542611, 1543976127, 1543976128, 11361712, 30200158, 1543976139, 1543976122, 30200178, 1163572028, 1543976115, 30199972, 1543976126, 423065975, 30199973, 1543976117]
IN = [9001543976146, 478542612, 1543976110, 1543976121, 478542608, 1543976135, 1543976143, 1543976132, 478542607, 1543976114, 478542614, 1543976149, 1543976124, 478542610, 1543976116, 1543976154]
ROUTES = {'MAIN_DN': dict(before=IN, stops=[('Riverview', '2'), ('Redbank', '2')]), **{k: dict(after=OUT, stops=[('Redbank', '1'), ('Riverview', '1')]) for k in ('MAIN_UP', 'MX_UP')}}
SUBURBS = [('redbank', [(-16400, 14300), (-14000, 14300), (-14000, 17500), (-16400, 17500)]), ('riverview', [(-18300, 14300), (-16400, 14300), (-16400, 17500), (-18300, 17500)])]
