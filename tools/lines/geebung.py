# The line north to Petrie, first part: Sunshine, Geebung, Zillmere
TITLE = 'Sunshine to Zillmere'; FOLDER = 'petrie'; ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate']
GRID = (-996.865342, -12204.25, 3403.134658, -7204.25); LID0 = (-6246.865342, -21604.25)
POLY = [(2990, -7350), (3230, -7900), (2930, -8480), (2930, -8780), (3230, -9000), (3180, -10300), (2990, -11400), (2250, -11350), (1700, -11750), (1300, -12050), (-450, -10900), (-150, -10350), (350, -9700), (900, -9150), (1350, -8700), (1800, -8150), (2400, -7600)]
STATIONS = {'Sunshine': 'SU', 'Geebung': 'GE', 'Zillmere': 'ZI'}
SIGPFX = {'Sunshine': 'SH', 'Geebung': 'GB', 'Zillmere': 'ZE'}
ISLANDS = [('Sunshine', ('2', (207406093,)), ('3', (24417929,)), (2932, -8741), (2825, -8840)), ('Geebung', ('1', (423265262,)), ('2', (207406093,)), (2052, -9519), (1925, -9611)),
           ('Zillmere', ('1', (1535697778,)), ('2', (1535697774,)), (995, -10590), (940, -10725))]
SIDES = [('Geebung', '3', (24417929,), (2048, -9510), (1916, -9601), 4.2, (1970, -9530))]
NOPLAT = {38227155, 219734035, 1102342986}
CROSSINGS = [(2799, -8861, 17)]      # middle of the road, and how far from it signals stay
BALLAST = 9      # metres of track stones beside the rails
K = 9000000000000
ROUTES = {
    'MAIN_DN': dict(after=[K + 24417929, 207406097, 1258857529, 1535697775, 423265248, 25504088, 1258857532], stops=[('Sunshine', '3'), ('Geebung', '3'), ('Zillmere', '3')]),
    'MAIN_UP': dict(before=[K + 423265262, 207406090, 207406098, 1535697778, 1535697773, 25504096, 1553202118], stops=[('Sunshine', '1'), ('Geebung', '1'), ('Zillmere', '1')]),
    # the middle track: expresses to the city in the morning; in the afternoon stopping trains cross onto it at the points north of Geebung, and the expresses pass them
    'MX_UP': dict(before=[K + 207406093, 207406102, 1258857530, 1535697774, 207406104, 207406361, 1258857531], stops=[('Sunshine', '2'), ('Geebung', '2'), ('Zillmere', '2')]),
    'KM_DN': dict(copy='MAIN_DN', after=[K + 24417929, 207406101, K + 207406093, 207406102, 1258857530, 1535697774, 207406104, 207406361, 1258857531], stops=[('Sunshine', '3'), ('Geebung', '3'), ('Zillmere', '2')], set=dict(line='Kippa-Ring')),
}
SUBURBS = [('zillmere', [(-600, -12300), (3300, -12300), (3300, -10000), (1500, -9950), (500, -9900), (-600, -10300)]), ('geebung', [(-600, -10300), (500, -9900), (1500, -9950), (3400, -10000), (3400, -9000), (2400, -8900), (2300, -8200), (300, -8200)]),
           ('wavell', [(300, -8200), (2300, -8200), (2500, -7200), (300, -7200)]), ('virginia', [(2300, -8200), (2400, -8900), (3400, -9000), (3400, -7200), (2500, -7200)])]
