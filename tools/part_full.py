# Which sections have to be worked out for a few squares of 800 m: the ones that reach into them or stand right beside them. Used by tools/bake_new.py and the tools it starts,
# because the whole map worked out at once no longer fits in the memory of one page (?full= in src/lines.js).
import json, math, os, re
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
def names(): return re.findall(r"'(\w+)'", re.search(r'PACKED = \[(.*?)\]', open(ROOT + '/src/lines.js', encoding='utf8').read()).group(1))
def squares(n):
    q = json.load(open(f'{ROOT}/data/lines/{n}.json', encoding='utf8')); L = [p for k in ('buildings', 'roads', 'areas') for o in q[k] for p in o['p']] + list(q['trees'])
    for o in q['roads']:
        for a, b in zip(o['p'], o['p'][1:]): m = int(math.dist(a, b) // 200); L += [[a[0] + (b[0] - a[0]) * i / (m + 1), a[1] + (b[1] - a[1]) * i / (m + 1)] for i in range(1, m + 1)]
    return {(math.floor(p[0] / 800), math.floor(p[1] / 800)) for p in L}
FILE = os.environ.get('LINESQ', ''); SQ = {n: {tuple(q) for q in L} for n, L in json.load(open(FILE)).items()} if FILE else {}      # section: its squares
def beside(S): R = {(i + a, j + b) for i, j in S for a in (-1, 0, 1) for b in (-1, 0, 1)}; return [n for n in SQ if SQ[n] & R]      # in the order of the map
def query(S): return '&full=' + ','.join(beside(S)) if SQ else ''
def of(text): return {tuple(map(int, k.split(','))) for k in text}
