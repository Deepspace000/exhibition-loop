# Makes the streets of the city section even (data/scene.json), run once: python tools/flat_city.py . Then rebuild every line section in order (tools/make_line.py) and pack them.
import json, base64, os, numpy as np
from flat_roads import flat, keepmask
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'scene.json'); S = json.load(open(p, encoding='utf8')); m = S['meta']
if m.get('even'): raise SystemExit('already done')
H = np.frombuffer(base64.b64decode(S['height']), '<i2').astype(float).reshape(m['nz'], m['nx']) / 10; B = H.copy()
K = keepmask(H, m['xmin'], m['zmin'], m['cell'], S['rails'], S['roads']); n = flat(H, m['xmin'], m['zmin'], m['cell'], S['roads'], K, most=1.0, rails=S['rails'])
d = np.abs(H - B); print('points', n, 'ground moved (m) 50/90/99/most', np.percentile(d[d > .05], [50, 90, 99, 100]).round(2)); H0 = np.frombuffer(base64.b64decode(S['height0']), '<i2').astype(float).reshape(H.shape) / 10 + np.round(H * 10) / 10 - B; S['height0'] = base64.b64encode(np.round(H0 * 10).astype('<i2').tobytes()).decode(); S['height'] = base64.b64encode(np.round(H * 10).astype('<i2').tobytes()).decode(); m['even'] = 1
json.dump(S, open(p, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
