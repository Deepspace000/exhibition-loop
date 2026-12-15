# Busway stations inside the built map: the outline of every platform, from data/busway/osm.json (tools/fetch_busway.py; raw, not published), written to data/busway.json.
#   python tools/make_busway.py
import json, math
ST = [('Cultural Centre', -800, 2075, 115), ('South Bank', -494, 2865, 45), ('Roma Street', -718, 1230, 60), ('Normanby', -1179, 441, 50), ('QUT Kelvin Grove', -869, -320, 50), ('Herston', -200, -575, 40), ('RBWH', 213, -861, 45)]
X = lambda lo: (lo - 153.027) * 98782.386; Z = lambda la: -(la + 27.455) * 110750
SC = json.load(open('data/scene.json', encoding='utf8')); out = []; E = json.load(open('data/busway/osm.json', encoding='utf8'))['elements']
for n, x, z, r in ST:
    P = []
    for e in E:
        t = e.get('tags', {})
        if not (t.get('public_transport') == 'platform' or t.get('highway') == 'platform') or t.get('railway') or t.get('train') == 'yes': continue
        rings = [e['geometry']] if e['type'] == 'way' else [m['geometry'] for m in e.get('members', []) if m.get('geometry') and len(m['geometry']) > 1]
        for g in rings:
            p = [[round(X(q['lon']), 2), round(Z(q['lat']), 2)] for q in g]; line = p[0] != p[-1] or len(p) < 4
            if not line: p = p[:-1]
            else:      # a platform drawn as a line: a strip 3.6 m wide
                L, R = [], []
                for i, q in enumerate(p):
                    a_, b_ = p[max(0, i - 1)], p[min(len(p) - 1, i + 1)]; l = math.hypot(b_[0] - a_[0], b_[1] - a_[1]) or 1; nx, nz = -(b_[1] - a_[1]) / l * 1.8, (b_[0] - a_[0]) / l * 1.8
                    L.append([round(q[0] + nx, 2), round(q[1] + nz, 2)]); R.append([round(q[0] - nx, 2), round(q[1] - nz, 2)])
                p = L + R[::-1]
            cx = sum(q[0] for q in p) / len(p); cz = sum(q[1] for q in p) / len(p)
            if math.hypot(cx - x, cz - z) < r: P.append({'ref': str(t.get('ref') or (t.get('name') or '').split('latform')[-1].strip() or len(P) + 1)[:3], 'p': p, 'lv': t.get('layer') or t.get('level') or '', 'line': line, 'c': [cx, cz]})
    P = [q for q in P if not q['line']] + [q for q in P if q['line'] and all(math.hypot(q['c'][0] - o['c'][0], q['c'][1] - o['c'][1]) > 9 for o in P if not o['line'])]
    P = [{k: v for k, v in q.items() if k in ('ref', 'p', 'lv')} for q in P]
    if not P: P = [{'ref': b['n'].split('latform')[-1].strip()[:3], 'p': [[round(v, 2) for v in q] for q in b['p']], 'lv': ''} for b in SC['buildings'] if (b.get('n') or '').startswith(n) and 'latform' in b['n']]      # not in the fetched data: the outline the city map has
    out.append({'n': n, 'at': [x, z], 'p': P}); print(n, [(q['ref'], len(q['p']), q['lv']) for q in P])
json.dump(out, open('data/busway.json', 'w', encoding='utf8'), separators=(',', ':'))
