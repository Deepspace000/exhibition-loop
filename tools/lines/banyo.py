# The Shorncliffe line, first part: Northgate, Virginia, Bindha, Banyo, Nudgee, and Sandgate Road from Nundah to Zillmere Road
TITLE = 'Northgate to Nudgee'; FOLDER = 'shorn'; ON = ['doomben', 'toombul', 'airport']
GRID = (2803.134658, -10804.25, 6353.134658, -6054.25); LID0 = (1753.134658, -16304.25)
POLY = [(3020, -6330), (3330, -6330), (3600, -6420), (3960, -6480), (4090, -6360), (4180, -6080), (4500, -6420), (4900, -6950), (5150, -7600), (5350, -8150), (5650, -8400), (6200, -8350), (6330, -8900), (6100, -9250), (6250, -9700),
        (6120, -10150), (5850, -10450), (5250, -10700), (5000, -10300), (4300, -10300), (3180, -10300), (3230, -9000), (2930, -8780), (2930, -8480), (3230, -7900), (2990, -7350)]
STATIONS = {'Northgate': 'NG', 'Virginia': 'VI', 'Bindha': 'BD', 'Banyo': 'BY', 'Nudgee': 'ND'}
SIGPFX = {'Northgate': 'NG', 'Virginia': 'VG', 'Bindha': 'BA', 'Banyo': 'BO', 'Nudgee': 'NE'}
ISLANDS = [('Northgate', ('1', 'Suburban Line Up'), ('2', 'Suburban Line Down'), (4157, -6778), (4186, -6926)), ('Northgate', ('3', 'North Coast Line Up'), ('4', 'North Coast Line Down'), (4143, -6778), (4172, -6926)),
           ('Bindha', ('1', 'Shorncliffe Branch Up'), ('2', 'Shorncliffe Branch Down'), (4477, -7922), (4545, -8062))]
K = 9000000000000; BACK = {32025533}
NGD = [1535697785, K + 1535697785, 1331578277, 423040223]; NGU = [1535697786, K + 1535697786, 32025533]
ROUTES = {
    # trains that end at Northgate run on into the siding beyond the station and come back to the other platform
    'SUB_DN': dict(after=NGD + [207260721, 32025533, 37898496], stops=[('Northgate', '2')], hold=('Northgate siding', 'NGS',285,260)),
    'SUB_UP': dict(before=NGU + [37898496], stops=[('Northgate', '1')], hold=('Northgate siding', 'NGS',285,171)),
    'SH_DN': dict(copy='SUB_DN', after=NGD + [1331578275, 1331558348, 1331558346, 1331558344, 36984558, 36984561], stops=[('Northgate', '2'), ('Bindha', '2'), ('Banyo', '2'), ('Nudgee', '2')], set=dict(line='Shorncliffe')),
    'SH_UP': dict(copy='SUB_UP', before=NGU + [1331578274, 1331578273, 1331558347, 1331558345, 1331558343, 23182498, 13582042], stops=[('Northgate', '1'), ('Bindha', '1'), ('Banyo', '1'), ('Nudgee', '1')], set=dict(line='Shorncliffe')),
    'MAIN_DN': dict(after=[K + 1552294317, 1552294318, 423040221, 1535697780, 1258857527, 187778164, 24417929], stops=[('Northgate', '4'), ('Virginia', '3')]),
    'MX_UP': dict(copy='MAIN_UP', before=[K + 1552294316, 423040222, 1258857528, 1041315722, 207667714, 1055380317, 24418421, 207406092, 207406093], stops=[('Northgate', '3'), ('Virginia', '2')], set=dict(line='Centre')),      # morning expresses on the middle track
    'MAIN_UP': dict(before=[K + 1552294316, 423040222, 1258857528, 1041315722, 207667714, 1055380317, 207406091, 1055380315, 38227153, 423265262], stops=[('Northgate', '3'), ('Virginia', '1')]),
}
SUBURBS = [('nudgee', [(5180, -9350), (5700, -9000), (6400, -9100), (6400, -10900), (4900, -10900), (4900, -9900)]), ('banyo', [(3800, -8250), (4600, -7900), (5100, -7500), (6400, -8200), (6400, -9100), (5700, -9000), (5180, -9350), (4900, -9900), (4300, -10300), (3800, -10300)]),
           ('virginia', [(2800, -7650), (3800, -7650), (3800, -10400), (2800, -10400)]), ('nundah', [(2800, -6900), (3700, -6900), (3700, -6000), (2800, -6000)]), ('northgate', [(2800, -8300), (5400, -8300), (5400, -6000), (2800, -6000)])]
