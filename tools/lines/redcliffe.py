# The Kippa-Ring line, last part: the terminal, and the north of the Redcliffe peninsula out to Scarborough Point
TITLE = 'Kippa-Ring, Redcliffe, Newport and Scarborough'; FOLDER = 'redcliffe'; LIDAR = 'lidar_all.npy'; ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell']
GRID = (4373.134658, -29774.25, 9623.134658, -24874.25); LID0 = (-5196.865342, -31404.25)
POLY = [(4400, -27200), (4850, -27200), (4850, -28300), (6600, -28300), (6950, -29200), (7400, -29750), (8900, -29750), (9350, -28600), (9600, -27000), (9600, -24900), (4400, -24900)]
SHORE = 1; DECKH = {'Houghton Highway': 6.2, 'Ted Smout Memorial Bridge': 9.4}
BALLAST = 9      # metres of track stones beside the rails
SEA = 1; SEANAME = 'Moreton Bay'
STATIONS = {'Kippa-Ring': 'KI'}
SIGPFX = {'Kippa-Ring': 'KP'}
NOPLAT = {445652612, 961009304}
ISLANDS = [('Kippa-Ring', ('1', (1038120494, 1204087579)), ('2', (1038120493, 1204087578, 1038120497)), (5312, -25391), (5459, -25433))]
SIGNALS = {k: [(195, 1)] for k in ('KR_DN', 'KM_DN', 'KS_DN', 'KN_DN')}      # in front of the points: a train for platform 1 waits here for one leaving platform 2
K = 9000000000000
ONE = [K + 442912761, 446015694, 1038120496, 1038120495, 1038120494, 1204087579]
TWO = [K + 442912761, 1038120497, 1038120493, 1204087578]
# the two platforms take turns: KS and KN are the same trains to platform 1
ROUTES = {
    'KR_DN': dict(after=TWO, stops=[('Kippa-Ring', '2')]), 'KM_DN': dict(after=TWO, stops=[('Kippa-Ring', '2')]),
    'KS_DN': dict(copy='KR_DN', after=ONE, stops=[('Kippa-Ring', '1')]), 'KN_DN': dict(copy='KM_DN', after=ONE, stops=[('Kippa-Ring', '1')]),
    'KR_UP': dict(before=[K + 446015711, 1038120496, 1038120495, 446015695, 1038120493, 1204087578], stops=[('Kippa-Ring', '2')]),
    'KS_UP': dict(copy='KR_UP', before=[K + 446015711, 1038120496, 1038120495, 1038120494, 1204087579], stops=[('Kippa-Ring', '1')]),
}
SUBURBS = [('newport', [(4400, -26250), (7150, -26450), (7150, -28400), (4400, -28400)]), ('kipparing', [(4300, -24500), (7200, -24500), (7150, -26450), (4400, -26250)]), ('scarborough', [(7150, -26450), (10000, -26450), (10000, -30000), (6800, -30000)]), ('redcliffe', [(7200, -24500), (10000, -24500), (10000, -26450), (7150, -26450)])]
