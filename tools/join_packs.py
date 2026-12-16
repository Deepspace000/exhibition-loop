# Joins the files of nine neighbouring map squares (data/packraw, made by tools/bake_packs.py and tools/bake_life.py) into one file each in data/packs: the game ships about a hundred files in place of seventeen hundred.
# data/packs/index.json: at = { square: [where its pack starts in the file, its length, where its life starts, its length] }.   python tools/join_packs.py
import glob, gzip, json, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); raw, out, N = 'data/packraw', 'data/packs', 3
idx = json.load(open(raw + '/index.json')); idx['at'] = {}; B = {}
for k in sorted(set(idx['squares']) | set(idx['life']), key=lambda k: [int(v) for v in k.split(',')]): i, j = map(int, k.split(',')); B.setdefault(f'{i // N}_{j // N}', []).append(k)
keep = {f'b{n}.bin' for n in B} | {f'{i}{n}.webp' for i in idx['sheets'] for n in ('', '-night')} | {'index.json', 'ground', 'rail'}; os.makedirs(out, exist_ok=True); big = 0
for n, L in B.items():
    d = b''
    for k in L:
        q = idx['at'][k] = []
        for f in (f"{raw}/{k.replace(',', '_')}.bin" if k in idx['squares'] else None, f"{raw}/life/{k.replace(',', '_')}.bin" if k in idx['life'] else None): z = open(f, 'rb').read() if f else b''; q += [len(d), len(z)]; d += z
    f = f'{out}/b{n}.bin'; big = max(big, len(d))
    if not os.path.exists(f) or open(f, 'rb').read() != d: open(f, 'wb').write(d)
for f in os.listdir(out):
    if f not in keep: os.path.isdir(f'{out}/{f}') or os.remove(f'{out}/{f}')      # files of an earlier bake
os.makedirs(out + '/rail', exist_ok=True)      # the railway files, squeezed
for f in glob.glob('data/rail/*.json'):
    z = gzip.compress(open(f, 'rb').read(), 9, mtime=0); g = f"{out}/rail/{os.path.basename(f)[:-5]}.bin"
    if not os.path.exists(g) or open(g, 'rb').read() != z: open(g, 'wb').write(z)
del idx['squares'], idx['life']; json.dump(idx, open(out + '/index.json', 'w'), separators=(',', ':')); n = [os.path.join(a, f) for a, _, F in os.walk(out) for f in F]; print(len(B), 'files of squares, the largest', round(big / 1e6, 1), 'MB; all together', len(n), 'files', round(sum(map(os.path.getsize, n)) / 1e6, 1), 'MB')
