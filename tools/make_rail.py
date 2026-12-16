# Makes the small railway file of each line whose suburbs are kept in packs (data/rail/<line>.json): tracks, platforms, signals, the ground heights and the water.
# The houses, streets and trees come from the packs (tools/bake_packs.py).   python tools/make_rail.py
import json, os, re
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); os.makedirs('data/rail', exist_ok=True)
names = re.findall(r"'(\w+)'", re.search(r'PACKED = \[(.*?)\]', open('src/lines.js', encoding='utf8').read()).group(1))
for n in names:
    q = json.load(open(f'data/lines/{n}.json', encoding='utf8')); q['slim'] = 1
    for k in ('buildings', 'roads', 'trees', 'pois', 'roadnodes', 'footbridges'): q[k] = []
    q['areas'] = [a for a in q['areas'] if a['k'] in ('railway', 'water')]; q['streets'] = {'lanes': {}, 'turn': {}, 'bus': {}, 'power': {}, 'shops': [], 'signals': []}; q['base'] = {}
    f = f'data/rail/{n}.json'; old = json.load(open(f, encoding='utf8')) if os.path.exists(f) else {}
    if 'dh' in old: q['dh'] = old['dh']
    json.dump(q, open(f, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False); print(n, os.path.getsize(f) // 1000, 'KB')
