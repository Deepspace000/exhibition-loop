# The Ipswich line: East Ipswich and Ipswich
TITLE = 'East Ipswich and Ipswich'; FOLDER = 'ipswich'
ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley', 'wacol', 'goodna', 'riverview', 'dinmore', 'booval']
GRID = (-27626.865342, 15395.75, -24126.865342, 18895.75); LID0 = (-28126.865342, 15395.75)
POLY = [(-27624.4, 15403.2), (-27624.4, 18893.2), (-24124.4, 18893.2), (-24124.4, 15403.2)]
STATIONS = {'East Ipswich': 'EI', 'Ipswich': 'IP'}
SIGPFX = {'East Ipswich': 'EP', 'Ipswich': 'IH'}
BALLAST = 9
COVERED = 1
NOPLAT = {993081219}      # the museum's own platform
ISLANDS = [('Ipswich', ('1', (32784499, 32785463)), ('2', (1393208225, 30035149)), (-26240, 17502), (-26396, 17488)), ('Ipswich', ('3', (1393208224, 776715132)), ('4', (1561663240, 32785440)), (-26240, 17490), (-26396, 17476))]
SIDES = [('East Ipswich', '1', (423065963,), (-24708, 17184), (-24858, 17171), 5, (-24790, 17200)), ('East Ipswich', '2', (1543976111,), (-24706, 17180.5), (-24856, 17167.5), 5, (-24790, 17150))]
OUT = [9001543976140, 1543976148, 423065963, 1543976145, 1543976151, 1007021601, 172258640, 172258631, 32784510, 1393208225, 30035149, 1561663239]
IN = [9000030035984, 1543976118, 1543976111, 1543976109, 1007021603, 1007021602, 172258634, 172258630, 1561444395, 891188918, 1393208224, 776715132]
ROUTES = {'MAIN_DN': dict(before=IN, stops=[('Ipswich', '3'), ('East Ipswich', '2')]), **{k: dict(after=OUT, stops=[('East Ipswich', '1'), ('Ipswich', '2')]) for k in ('MAIN_UP', 'MX_UP')}}
SUBURBS = [('northipswich', [(-27800, 15300), (-25300, 15300), (-25300, 17150), (-26900, 17250), (-27800, 17250)]), ('eastipswich', [(-25300, 15300), (-24000, 15300), (-24000, 19000), (-25300, 19000)]), ('ipswich', [(-27800, 17250), (-26900, 17250), (-25300, 17150), (-25300, 19000), (-27800, 19000)])]
