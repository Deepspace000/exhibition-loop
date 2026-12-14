# The Kippa-Ring line from Petrie, first part: Kallangur, Murrumba Downs, the Bruce Highway and Westfield North Lakes
TITLE = 'Kallangur and Murrumba Downs'; FOLDER = 'redcliffe'; LIDAR = 'lidar_all.npy'; ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie']
GRID = (-4726.865342, -24174.25, -126.865342, -21374.25); LID0 = (-5196.865342, -31404.25)
POLY = [(-4700, -21400), (-4700, -21900), (-4000, -22350), (-2900, -22600), (-1900, -22950), (-1700, -23500), (-1500, -24100), (-350, -24150), (-350, -23050), (-150, -22350), (-600, -22150), (-1500, -21850), (-2500, -21400), (-3250, -21400)]
SHORE = 1; DECKH = {'Houghton Highway': 6.2, 'Ted Smout Memorial Bridge': 9.4}
BALLAST = 9      # metres of track stones beside the rails
STATIONS = {'Kallangur': 'KA', 'Murrumba Downs': 'MU'}
SIGPFX = {'Kallangur': 'KL', 'Murrumba Downs': 'MD'}
K = 9000000000000
DN = [K + 251493811, 305113247, 305113244, 1543996856, 442888613, 442888612, 442888610, 442888609, 1055380320, 305113245, 305113249, 305116014, 305116015, 327347804, 1543996854]
UP = [K + 1543996861, 217721233, 446015692, 446015714, 1543996860, 446015691, 446015701, 446015696, 446015715, 1055380321, 446015693, 446015699, 446015687, 446015682, 446015704, 1543996862]
S2 = [('Kallangur', '2'), ('Murrumba Downs', '2')]
ROUTES = {'KR_DN': dict(after=DN, stops=S2), 'KM_DN': dict(after=DN, stops=S2), 'KR_UP': dict(before=UP, stops=[('Kallangur', '1'), ('Murrumba Downs', '1')])}
SUBURBS = [('kallangur', [(-5000, -21000), (-1850, -21000), (-1850, -22500), (-1900, -23300), (-5000, -23300)]), ('murrumba', [(-1850, -21000), (100, -21000), (100, -23000), (-1300, -22850), (-1850, -22500)]), ('northlakes', [(-1900, -22600), (-1300, -22850), (100, -23000), (100, -24500), (-1900, -24500)])]
