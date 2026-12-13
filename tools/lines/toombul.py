# The Airport line, first part: Kalinga Park, Toombul, Nundah, the north-east edge of Hendra, the Airtrain viaduct to the edge of the airport, the Airport Link portal and the East-West Arterial
TITLE = 'Toombul and Nundah'; FOLDER = 'air'; ON = ['doomben']
GRID = (2253.134658, -6604.25, 5973.134658, -4104.25); LID0 = (2253.134658, -11204.25)      # LID0: corner of the ground survey file
POLY = [(2560, -4690), (2790, -4790), (2960, -4650), (3060, -4470), (3330, -4330), (3640, -4240), (3800, -4080), (4080, -4010), (4300, -4100), (5300, -4160), (5900, -4180), (5900, -5020), (5350, -5060), (5080, -5560), (4420, -5640),
        (4180, -6080), (4090, -6360), (3960, -6480), (3600, -6420), (3330, -6330), (3020, -6330), (2900, -5900), (2640, -5560), (2440, -5230), (2470, -4900)]
STATIONS = {'Toombul': 'TO', 'Nundah': 'NU'}
SIGPFX = {'Toombul': 'TL', 'Nundah': 'NU'}
# island platforms the map has no outline for: station, the two platforms with the track each one stands on, and the two ends
ISLANDS = [('Toombul', ('1', 'Suburban Line Up'), ('2', 'Suburban Line Down'), (3086, -5131), (3176, -5278)), ('Toombul', ('3', 'North Coast Line Up'), ('4', 'North Coast Line Down'), (3076, -5136), (3166, -5282)),
           ('Nundah', ('1', 'Suburban Line Up'), ('2', 'Suburban Line Down'), (3460, -5905), (3478, -6068)), ('Nundah', ('3', 'North Coast Line Up'), ('4', 'North Coast Line Down'), (3449, -5905), (3465, -6068))]
LIFT = {32025713: 8.5, 22728852: 8.5, 1273311883: 9, 1273311882: 9, 173871562: 9}      # the viaduct: rails this far above the ground
K = 9000000000000
AIRD = [K + 1535697795, 207441559, 1255492643, 32025713, 1273311883, 1273311882, 173871562]; AIRU = [K + 1535697794, 32025527, 1255492642, 22728852, 1273311883, 1273311882, 173871562]
ROUTES = {
    'SUB_DN': dict(after=[K + 1535697795, 9790001, 22790413, 22790411, 22790410, 1036780351, 1535697793, 1535697791, 1535697789], stops=[('Toombul', '2'), ('Nundah', '2')]),
    'SUB_UP': dict(before=[K + 1535697794, 34684885, 32025522, 32025518, 32025517, 601411695, 1535697792, 1535697790, 1535697788], stops=[('Toombul', '1'), ('Nundah', '1')]),
    'MAIN_DN': dict(after=[K + 34684890, 32025523, 32025520, 32025519, 1258857525, 1417681425, 1552294315, 1552294317], stops=[('Toombul', '4'), ('Nundah', '4')]),
    'MAIN_UP': dict(before=[K + 34684888, 32025526, 32025516, 32025521, 1258857526, 1553076464, 1552294314, 1552294316], stops=[('Toombul', '3'), ('Nundah', '3')]),
    'AIR_DN': dict(copy='SUB_DN', after=AIRD, stops=[], set=dict(line='Airport')),
    'AIR_UP': dict(copy='SUB_UP', before=AIRU, stops=[], set=dict(line='Airport')),
}
SUBURBS = [('skygate', [(4860, -4000), (6000, -4000), (6000, -5100), (4980, -5100)]), ('hendra', [(3560, -4860), (4860, -4860), (4860, -3900), (3560, -3900)]),
           ('kalinga', [(2300, -4600), (3040, -4960), (3040, -5160), (2900, -5900), (2300, -5900)]), ('clayfield', [(2500, -4950), (3560, -4950), (3560, -4200), (2500, -4400)]), ('nundah', [(2880, -4950), (5200, -4950), (5200, -6600), (2880, -6600)])]
