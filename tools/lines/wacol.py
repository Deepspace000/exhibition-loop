# The Ipswich line, third part: Wacol, and Richlands on the Springfield branch
TITLE = 'Wacol and Richlands'; FOLDER = 'wacol'
ON = ['doomben', 'toombul', 'airport', 'banyo', 'sandgate', 'geebung', 'carseldine', 'strathpine', 'petrie', 'kallangur', 'mangohill', 'rothwell', 'redcliffe', 'clontarf', 'deception', 'hays', 'brighton', 'bramble', 'milton', 'indro', 'chelmer', 'oxley']
GRID = (-11126.865342, 11895.75, -7626.865342, 15895.75); LID0 = (-11126.865342, 11895.75)
POLY = [(-11124.4, 11903.2), (-11124.4, 15893.2), (-7629.4, 15893.2), (-7629.4, 12893.2), (-8124.4, 12893.2), (-8124.4, 11903.2)]
STATIONS = {'Wacol': 'WC', 'Richlands': 'RL'}
SIGPFX = {'Wacol': 'WA', 'Richlands': 'RI'}
BALLAST = 9
NOPLAT = {61046764, 61046784}      # Wacol's platforms are single lines on the map: drawn beside the tracks instead
SIDES = [('Wacol', '1', (11360588, 28355855), (-10099, 14795), (-10174, 14927), 5, (-10090, 14850)), ('Wacol', '2', (1543976129,), (-10106, 14791), (-10186, 14932), 5, (-10180, 14850))]
OUT = [9000253618370, 1204639379, 44775030, 1543976137, 44775028, 11360588, 28355855, 1543976157, 423236505]
IN = [9000478542618, 478542617, 1543976144, 61047322, 61047321, 1543976129, 201874778]
OUT_S = [9000253618351, 1530560691, 253618352, 253618353, 253618354, 253618347, 1543969479, 253618357, 1543969473, 253618358, 1543969477, 1543969468]
IN_S = [9000044774918, 1530560690, 44774919, 44774914, 44774916, 44774915, 1543969475, 198576236, 1543969464, 23314102, 1543969465, 1543969470]
ROUTES = {'MAIN_DN': dict(before=IN, stops=[('Wacol', '2')]), **{k: dict(before=IN_S, stops=[('Richlands', '2')]) for k in ('KM_DN', 'KR_DN', 'KS_DN', 'KN_DN', 'MS_DN')}, **{k: dict(after=OUT, stops=[('Wacol', '1')]) for k in ('MAIN_UP', 'MX_UP')}, **{k: dict(after=OUT_S, stops=[('Richlands', '1')]) for k in ('KR_UP', 'KS_UP', 'MS_UP')}}
SUBURBS = [('richlands', [(-8900, 11800), (-7500, 11800), (-7500, 16000), (-8900, 16000)]), ('wacol', [(-11300, 11800), (-8900, 11800), (-8900, 16000), (-11300, 16000)])]
