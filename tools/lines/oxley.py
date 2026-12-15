# The Ipswich line, second part: Oxley and Darra
TITLE = 'Oxley and Darra'; FOLDER = 'oxley'
ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer']
GRID = (-8126.865342, 9895.75, -4126.865342, 12895.75); LID0 = (-8126.865342, 9895.75)
POLY = [(-8124.4, 9885.8), (-8124.4, 12893.2), (-4129.4, 12893.2), (-4129.4, 9893.2), (-6874.4, 9893.2), (-6874.4, 9885.8)]
STATIONS = {'Oxley': 'OX', 'Darra': 'DA'}
SIGPFX = {'Oxley': 'OY', 'Darra': 'DR'}
BALLAST = 9
OUT = [9000031781548, 15774568, 1527724130, 1527724132, 423236528, 1218097891, 1530560688, 790205489, 790644662, 255495439, 1527724141, 255495438, 1527724145, 1527724146, 253618370]
# the Springfield branch leaves west of Darra
OUT_S = OUT[:-2] + [423236515, 253618365, 1543969469, 253618351]
IN_S = [9000044601672, 44601674, 1527724125, 1527724127, 1527724129, 1527724135, 11355452, 1527724137, 790205490, 180860343, 304041924, 1527724140, 304041925, 1527724144, 423236514, 44774917, 1543969478, 44774918]
IN = [9000044602561, 44602562, 1527724124, 1527724126, 1527724128, 1527724134, 1527724136, 44602560, 35358841, 1527724138, 1527724142, 478542618]
WO = [('Oxley', '1'), ('Darra', '1')]; WI = [('Darra', '4'), ('Oxley', '3')]
WI_S = [('Darra', '2'), ('Oxley', '2')]
ROUTES = {'MAIN_DN': dict(before=IN, stops=WI), **{k: dict(before=IN_S, stops=WI_S) for k in ('KM_DN', 'KR_DN', 'KS_DN', 'KN_DN', 'MS_DN')}, **{k: dict(after=OUT, stops=WO) for k in ('MAIN_UP', 'MX_UP')}, **{k: dict(after=OUT_S, stops=WO) for k in ('KR_UP', 'KS_UP')}, 'MS_UP': dict(copy='MAIN_UP', after=OUT_S, stops=WO)}
SUBURBS = [('oxley', [(-9000, 9800), (-4000, 9800), (-4000, 11500), (-9000, 11500)]), ('darra', [(-9000, 11500), (-4000, 11500), (-4000, 13000), (-9000, 13000)])]
