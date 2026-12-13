# The Doomben line: Albion, Wooloowin, Eagle Junction, Clayfield, Hendra, Ascot, Doomben
TITLE = 'Doomben line'; FOLDER = 'doom'
XM = 1876.865341861314; ZM = -2104.25      # corner of the city section
GRID = (873.134658, -4904.25, 5273.134658, -1604.25)
POLY = [(975, ZM), (985, -2450), (1040, -2960), (1180, -3300), (1215, -3700), (1290, -4130), (1480, -4330), (1790, -4500), (2250, -4600), (2560, -4690), (2790, -4790), (2960, -4650), (3060, -4470), (3330, -4330),
        (3640, -4240), (3800, -4080), (4080, -4010), (4100, -3700), (4125, -3790), (4560, -3840), (4760, -3830), (4790, -3410), (5200, -3350), (5170, -2490), (4560, -2370), (3960, -2300), (3930, -1690), (3480, -1650), (3440, -2280),
        (3000, -2330), (2600, -2380), (2262, -2375), (2236, -1712), (2110, -1690), (XM, -1690), (XM, ZM)]
STATIONS = {'Albion': 'AL', 'Wooloowin': 'WO', 'Eagle Junction': 'EJ', 'Clayfield': 'CF', 'Hendra': 'HD', 'Ascot': 'AS', 'Doomben': 'DO'}
SIGPFX = {'Albion': 'AB', 'Wooloowin': 'WL', 'Eagle Junction': 'EJ', 'Clayfield': 'CY', 'Hendra': 'HN', 'Ascot': 'AT', 'Doomben': 'DN'}
NOPLAT = {1556290400}      # a short piece behind Ascot platform 2
# Roma Street: trains from Ipswich and Springfield take the Mains (platforms 3 and 4 at Bowen Hills), trains over the Merivale Bridge the Suburbans (1 and 2)
SWAP = [('SUB_DN', 'MAIN_DN', (-1300, 1212)), ('SUB_UP', 'MAIN_UP', (-1302, 1217))]
SUBD = [207260190, 1535746605, 1535746601, 1535746603, 1036352738, 1535746599]
SUBU = [207260197, 1535746604, 1535746600, 1535746602, 4328902, 1535746598]
BRANCH = [1036771782, 4328992, 1546836382, 423039687, 4329009, 423265316, 423039688, 4329043, 1546836384, 423039689, 28574608, 1546836380, 207408409, 207408419, 1546836379, 1546836383, 22787962, 1546836381, 207408414, 1204051215, 1094661383, 423265311]
CITY = [('Albion', '2'), ('Wooloowin', '2'), ('Eagle Junction', '2')]; CITYU = [('Albion', '1'), ('Wooloowin', '1'), ('Eagle Junction', '1')]; DOOM = [(s, '1') for s in ('Clayfield', 'Hendra', 'Ascot', 'Doomben')]
ROUTES = {
    'SUB_DN': dict(after=SUBD + [1417681422, 1417681421, 423039684, 1535697797, 1535697795], stops=CITY),
    'SUB_UP': dict(before=SUBU + [1417681423, 1036771783, 1535697796, 1535697794], stops=CITYU),
    'MAIN_DN': dict(after=[207260195, 1258857519, 1258857521, 1552294307, 1552294310, 423039678, 1552294312, 1417681424, 34684890], stops=[('Eagle Junction', '4')]),
    'MAIN_UP': dict(before=[207260193, 1258857520, 1553076466, 1258857522, 1552294309, 1552294311, 423039685, 1552294313, 1553076465, 34684888], stops=[('Eagle Junction', '3')]),
    'DB_DN': dict(copy='SUB_DN', after=SUBD + [1417681422, 207441561] + BRANCH, stops=CITY + DOOM, set=dict(line='Doomben')),
    'DB_UP': dict(copy='SUB_UP', before=SUBU + [207408253] + BRANCH[1:], stops=CITYU + DOOM, set=dict(line='Doomben')),
}
# suburbs, for the style of the houses (first match)
SUBURBS = [('race', [(3540, -3290), (4480, -3450), (5210, -3360), (5210, -2640), (4420, -2640), (3700, -2660), (3560, -2880)]),
           ('albion', [(900, -2100), (900, -3290), (2060, -3290), (2330, -3090), (2330, -1600), (XM, -1600), (XM, -2100)]),
           ('wooloowin', [(900, -3290), (900, -4800), (1990, -4800), (1990, -3290)]),
           ('hendra', [(3330, -4400), (3200, -3900), (3540, -3640), (3540, -3290), (5300, -3290), (5300, -4400)]),
           ('clayfield', [(1990, -4900), (3330, -4900), (3330, -4000), (3530, -3640), (3530, -3000), (2330, -3090), (1990, -3290)]),
           ('ascot', [(2330, -3090), (3530, -3000), (3560, -2640), (5300, -2640), (5300, -1600), (2330, -1600)])]
