# South of South Bank: Boggo Road, Dutton Park and Buranda, with West End, Highgate Hill, Woolloongabba and Dutton Park. Here the Cleveland line leaves the line to Beenleigh and the Gold Coast
TITLE = 'Boggo Road, Dutton Park and Buranda'; FOLDER = 'boggo'
ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley', 'wacol', 'goodna', 'riverview', 'dinmore', 'booval', 'ipswich']
GRID = (-1876.865342, 2095.75, 1873.134658, 5615.75); LID0 = (-1876.865342, 2095.75)
POLY = [(-1876.7, 5613.2), (1870.6, 5613.2), (1870.6, 2104.8), (812.6, 2104.8), (812.6, 2350.0), (790.6, 2500.1), (740.5, 2700.2), (690.5, 2850.3), (590.4, 2990.4), (450.2, 3070.5), (280.0, 3110.6), (99.9, 3090.6), (-60.1, 3060.6), (-149.9, 3048.6), (-199.8, 3080.5), (-261.8, 3098.5), (-289.9, 3112.6), (-396.3, 3112.6), (-420.3, 3082.5), (-552.4, 3052.5), (-568.5, 3010.3), (-1098.3, 2104.8), (-1876.7, 2104.8), (-1876.7, 2116.4), (-1876.7, 2118.8), (-1876.7, 4013.3)]
STATIONS = {'Boggo Road': 'BG', 'Dutton Park': 'DP', 'Buranda': 'BN'}
SIGPFX = {'Boggo Road': 'BR', 'Dutton Park': 'DP', 'Buranda': 'BU'}
BALLAST = 9
COVERED = 1      # the tracks go under Vulture Street
UP = [9000423062911, 144057086, 144055924, 144054632, 144054358, 423038614, 144056665]; DN = [9000144057139, 144057085, 144055792, 144054629]
UP_S = UP + [1534808564, 1026863365, 1534808535, 1195607439, 138203123]; UP_C = UP + [1534808557, 285035257, 145076101, 929170852, 929170853, 423270245, 145076141, 207166133, 207166131]
DN_S = DN + [1204066446, 141185549, 423062900, 138214726, 1590569283, 1230248239]; DN_C = DN + [144054081, 423038613, 144056527, 145076102, 929170850, 929170851, 423270244, 145076103, 10590178, 10590146]
US, UC = [('Boggo Road', '8'), ('Dutton Park', '1')], [('Boggo Road', '8'), ('Buranda', '1')]; DS, DC = [('Dutton Park', '2'), ('Boggo Road', '6')], [('Buranda', '2'), ('Boggo Road', '7')]
# the Cleveland routes begin (and end) at Roma Street: trains change over to them at South Bank (src/sim.js)
ROUTES = {**{k: dict(after=UP_S, stops=US) for k in ('SUB_UP', 'FG_UP', 'DB_UP', 'AIR_UP', 'SH_UP')}, **{k: dict(before=DN_S, stops=DS) for k in ('SUB_DN', 'FG_DN', 'DB_DN', 'AIR_DN', 'SH_DN')},
  **{k: dict(copy='SUB_UP', at=(-854, 1105), after=UP_C, stops=UC) for k in ('CL1_UP', 'CL2_UP')}, **{k: dict(copy='SUB_DN', at=(-854, 1105), before=DN_C, stops=DC) for k in ('CL1_DN', 'CL2_DN')}}
SUBURBS = [('southbrisbane', [(-1900, 2000), (-300, 2000), (300, 3000), (300, 3500), (-600, 3700), (-1900, 3000)]), ('highgatehill', [(-1900, 3000), (-600, 3700), (-200, 3700), (150, 4150), (-300, 5700), (-1900, 5700)]), ('duttonpark', [(150, 4150), (800, 4500), (700, 5700), (-300, 5700)]), ('woolloongabba', [(300, 2000), (1900, 2000), (1900, 4600), (800, 4500), (150, 4150), (-200, 3700), (300, 3500)]), ('buranda', [(800, 4500), (1900, 4600), (1900, 5700), (700, 5700)])]
