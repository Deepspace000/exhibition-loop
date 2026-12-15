# The South East Busway under the plaza beside South Bank station: its levels dipped 5 m just inside each mouth (a 50 % slope) and came up again.
# Here the road runs in an even line from one mouth to the other. Run again after the city's road levels are remade.
import json, math
p = 'data/scene.json'; S = json.load(open(p, encoding='utf8')); n = 0
for r in S['roads']:
    if r.get('n') == 'South East Busway' and r.get('tn') and abs(r['p'][0][0] + 844) < 3 and abs(r['p'][0][1] - 2262) < 3:
        d = [0]
        for a, b in zip(r['p'], r['p'][1:]): d.append(d[-1] + math.dist(a, b))
        y0, y1 = r['vy'][0], r['vy'][-1]; r['vy'] = [round(y0 + (y1 - y0) * t / d[-1], 2) for t in d]; n += 1; print(r['vy'])
if n: json.dump(S, open(p, 'w', encoding='utf8', newline='\n'), separators=(',', ':'), ensure_ascii=False)
print('roads changed', n)
