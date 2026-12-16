"""Makes the small files the game loads, data/lines/<id>.json, from the full ones that tools/make_line.py writes to data/linesrc.
Left out: the routes of every section but the last (the last one holds them all), and the second ground (the ground before cuttings), which is stored as its differences only.
python tools/pack_lines.py"""
import os, re, json, base64, numpy as np
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); J = open(os.path.join(D, 'src', 'lines.js'), encoding='utf8', newline='').read()
ids = re.findall(r"'([a-z0-9]+)'", re.search(r'LINES = \[(.*?)\]', J).group(1)); total = 0
for i, n in enumerate(ids):
    L = json.load(open(f'{D}/data/linesrc/{n}.json', encoding='utf8')); e = f'{D}/data/even/{n}.json'
    if os.path.exists(e):      # the streets made even by tools/even_roads.py
        E = json.load(open(e)); ok = (E['nx'], E['nz'], E['roads']) == (L['meta']['nx'], L['meta']['nz'], len(L['roads']))
        if not ok: raise SystemExit(n + ': run tools/even_roads.py again')
        L['meta']['hs'] = E['hs']; L['height'], L['height0'] = E['height'], E['height0']
        for k, v in E['put'].items():
            r = L['roads'][int(k)]; r['p'] = v['p']; r.pop('vy', None); r.pop('ye', None); r.update({'vy': v['vy']} if v['vy'] else {})
    else: print(n, 'streets not made even yet')
    g = lambda k: np.frombuffer(base64.b64decode(L[k]), '<i2'); h, h0 = g('height'), g('height0'); w = np.nonzero(h != h0)[0]
    L['h0'] = [base64.b64encode(w.astype('<u4').tobytes()).decode(), base64.b64encode(h0[w].astype('<i2').tobytes()).decode()]; del L['height0']
    if i < len(ids) - 1: del L['routes']
    f = f'{D}/data/lines/{n}.json'; json.dump(L, open(f, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False); s = os.path.getsize(f); total += s; print(n, s // 1024, 'KB')
J = re.sub(r'LINE_SIZE = [\d.e]+', f'LINE_SIZE = {total / 1e6:.1f}e6', J); open(os.path.join(D, 'src', 'lines.js'), 'w', encoding='utf8', newline='').write(J); print('total', round(total / 1e6, 1), 'MB')
