# The Airport line, second part: the viaduct past Skygate, the Gateway Motorway, both terminals, both runways
TITLE = 'Brisbane Airport'; FOLDER = 'air'; ON = ['doomben', 'toombul']; CELL = 10; AERO = 1      # the airfield is flat, so its ground is kept in 10 m squares
GRID = (5893.134658, -11204.25, 11003.134658, -4104.25); LID0 = (2253.134658, -11204.25)
POLY = [(5900, -4180), (6500, -4150), (7250, -4450), (8250, -4850), (9150, -5130), (9750, -5650), (10350, -7000), (10990, -8700), (10960, -9250), (10400, -9480), (9900, -9300), (9480, -9500), (9850, -11000), (9420, -11190), (8900, -11000),
        (8420, -10000), (7500, -8180), (7120, -7300), (6650, -6250), (6250, -5450), (5900, -5020)]
STATIONS = {'International Airport': 'IN', 'Domestic Airport': 'DM'}
SIGPFX = {'International Airport': 'IT', 'Domestic Airport': 'DT'}
LIFT = {k: 9 for k in (173871562, 1273311881, 1273311880, 1273311878, 1273311879, 1273311876, 1273311877, 22668200, 189026774)}
LIFT.update({k: 7.5 for k in (48493641, 1056382903, 1056382904, 1056382905, 1056382906, 1204051212, 1204051213, 1273311872, 1273311873, 1273311874, 1273311875)})
K = 9000000000000
ONE = [K + 173871562, 1273311881, 1273311880, 1273311878, 1273311879]
ROUTES = {
    'AIR_DN': dict(after=ONE + [1273311877, 22668200, 1273311875, 1056382906, 48493641, 1273311873, 1204051212], stops=[('International Airport', '2'), ('Domestic Airport', '2')]),
    'AIR_UP': dict(before=ONE + [1273311876, 189026774, 1056382904, 1056382905, 1056382906, 48493641, 1273311873, 1204051212], stops=[('International Airport', '1'), ('Domestic Airport', '2')]),
}
SUBURBS = [('skygate', [(5800, -4000), (7400, -4000), (7400, -5150), (5800, -5150)]), ('airport', [(5800, -5150), (11200, -4000), (11200, -11300), (5800, -11300)])]
