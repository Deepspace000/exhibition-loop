# The Kippa-Ring line, second part: Mango Hill and Mango Hill East, with Anzac Avenue
TITLE = 'Mango Hill'; FOLDER = 'redcliffe'; LIDAR = 'lidar_all.npy'; ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur']
GRID = (-376.865342, -26124.25, 1723.134658, -22324.25); LID0 = (-5196.865342, -31404.25)
POLY = [(-350, -24150), (100, -24700), (600, -25500), (1200, -26000), (1550, -26100), (1620, -25450), (1700, -24900), (1500, -24300), (1000, -23600), (650, -22900), (500, -22350), (-150, -22350), (-350, -23050)]
SHORE = 1; DECKH = {'Houghton Highway': 6.2, 'Ted Smout Memorial Bridge': 9.4}
BALLAST = 9      # metres of track stones beside the rails
STATIONS = {'Mango Hill': 'MH', 'Mango Hill East': 'ME'}
SIGPFX = {'Mango Hill': 'MN', 'Mango Hill East': 'MT'}
K = 9000000000000
DN = [K + 1543996854, 928019476, 1055380323, 1543996850, 327347805, 1055380324, 442912762, 1543996857, 444130229, 444130228]
UP = [K + 1543996862, 928019477, 1055380322, 1543996863, 446015707, 1055380325, 446015697, 1543996858, 446015713, 446015712]
S2 = [('Mango Hill', '2'), ('Mango Hill East', '2')]
ROUTES = {'KR_DN': dict(after=DN, stops=S2), 'KM_DN': dict(after=DN, stops=S2), 'KR_UP': dict(before=UP, stops=[('Mango Hill', '1'), ('Mango Hill East', '1')])}
SUBURBS = [('mangohill', [(-500, -22000), (2500, -22000), (2500, -26500), (-500, -26500)])]
