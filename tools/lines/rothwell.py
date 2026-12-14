# The Kippa-Ring line, third part: Rothwell and the top of Hays Inlet
TITLE = 'Rothwell'; FOLDER = 'redcliffe'; LIDAR = 'lidar_all.npy'; ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill']
GRID = (1473.134658, -27324.25, 4423.134658, -24874.25); LID0 = (-5196.865342, -31404.25)
POLY = [(1550, -26100), (1500, -26900), (2400, -27300), (3400, -27000), (4400, -27200), (4400, -24900), (4100, -25050), (3400, -25100), (2300, -24950), (1700, -24900), (1620, -25450)]
SHORE = 1; DECKH = {'Houghton Highway': 6.2, 'Ted Smout Memorial Bridge': 9.4}
BALLAST = 9      # metres of track stones beside the rails
STATIONS = {'Rothwell': 'RO'}
SIGPFX = {'Rothwell': 'RW'}
K = 9000000000000
DN = [K + 444130228, 1055380326, 442912761]
UP = [K + 446015712, 1055380327, 446015711]
ROUTES = {'KR_DN': dict(after=DN, stops=[('Rothwell', '2')]), 'KM_DN': dict(after=DN, stops=[('Rothwell', '2')]), 'KR_UP': dict(before=UP, stops=[('Rothwell', '1')])}
SUBURBS = [('rothwell', [(1000, -24500), (4500, -24500), (4500, -27600), (1000, -27600)])]
