# Sand islands made the way Moreton Island was made (Mirko's Moreton Island Simulator, ../MORETON-ISLAND): its data tools are copied,
# with the map grid of another island, into ../SAND-ISLANDS/<island>/tools, and run there. That repo itself is never changed.
#   python tools/sandisle_setup.py straddie        then in ../SAND-ISLANDS/straddie:
#   python tools/fetch.py; python tools/stitch.py; python tools/fetch_qld.py; python tools/build_data.py        then here: python tools/make_moreton.py straddie
import math, os, re, shutil, sys
SRC = '../MORETON-ISLAND/tools/'
# z13 tile of the top left corner, grid size in z13 pixels (the island grid is 1.5 times finer); keep: points inside the islands that are land on this map
ISLES = {
    'straddie': dict(X0=7586, Y0=4744, W13=1152, H13=3968, keep=[(-27.53, 153.47), (-27.84, 153.42)]),      # North and South Stradbroke, Peel Island's east edge to the Seaway
    'bribie': dict(X0=7579, Y0=4728, W13=896, H13=2336, keep=[(-27.03, 153.15)], rel=13688995),      # its coastline in OSM runs on to Caloundra: the island's own outline (place=island) is used
}
INPOLY = '''def inpoly(pp, x, y):
    c = False
    for (x1, y1), (x2, y2) in zip(pp, pp[1:] + pp[:1]):
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1): c = not c
    return c
'''
REL = '''rel = next(e for e in osm if e['type'] == 'relation' and e['id'] == {rel})
segs = [[(g['lat'], g['lon']) for g in m['geometry']] for m in rel['members'] if m.get('role') == 'outer' and m.get('geometry')]
rings = []
while segs:
    r = segs.pop(0)
    while r[0] != r[-1]:
        for i, q in enumerate(segs):
            if q[0] == r[-1]: r += q[1:]; segs.pop(i); break
            if q[-1] == r[-1]: r += q[::-1][1:]; segs.pop(i); break
        else: break
    rings.append(r)
chains = [([0, 0], r) for r in rings]
'''
def lat(y): return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / 8192))))
def main(name):
    P = ISLES[name]; X0, Y0, W13, H13 = P['X0'], P['Y0'], P['W13'], P['H13']; GW, GH = W13 * 3 // 2, H13 * 3 // 2
    NP = math.ceil(GH / 1984); IW = round(W13 * 3.1 / 16) * 16; N = math.ceil(H13 * 3.1 / 2046)      # the services answer at most about 4 million cells at a time
    X1, Y1 = X0 + math.ceil(W13 / 256) - 1, Y0 + math.ceil(H13 / 256) - 1; LAT0 = round(lat(Y0 + H13 / 512), 3)
    D = f'../SAND-ISLANDS/{name}/'; os.makedirs(D + 'tools', exist_ok=True); os.makedirs(D + 'assets', exist_ok=True)
    def put(f, subs):
        s = open(SRC + f, encoding='utf8', newline='').read()
        for a, b in subs: assert s.count(a) == 1, (f, a); s = s.replace(a, b)
        open(D + 'tools/' + f, 'w', encoding='utf8', newline='').write(s)
    put('fetch.py', [('X0, X1, Y0, Y1 = 7584, 7588, 4734, 4744', f'X0, X1, Y0, Y1 = {X0}, {X1}, {Y0}, {Y1}')])
    put('fetch_qld.py', [('X0, Y0, Z = 7584, 4734, 13', f'X0, Y0, Z = {X0}, {Y0}, 13'), ('W13, H13 = 1280, 2640', f'W13, H13 = {W13}, {H13}'), ('GW, GH = 1920, 3960', f'GW, GH = {GW}, {GH}'),
        ('for i in range(2):', f'for i in range({NP}):'), ('* i / 2; yb = ymax - (ymax - ymin) * (i + 1) / 2', f'* i / {NP}; yb = ymax - (ymax - ymin) * (i + 1) / {NP}'), ('GW, GH // 2,', f'GW, GH // {NP},'),
        ('IW, N = 3968, 4; IH = 2046 * N', f'IW, N = {IW}, {N}; IH = 2046 * N')])
    put('build_data.py', [('X0, Y0, Z = 7584, 4734, 13', f'X0, Y0, Z = {X0}, {Y0}, 13'), ('W, H = 1920, 3960', f'W, H = {GW}, {GH}'), ('LAT0 = -27.19', f'LAT0 = {LAT0}'),
        ('crop((0, 0, 2560, 5280))', f'crop((0, 0, {W13 * 2}, {H13 * 2}))'), ('TW, TH = 1984, 4096', f'TW, TH = {round(GW * 1.0333 / 16) * 16}, {round(GH * 1.0343 / 16) * 16}'),
        # land is only the islands named in keep (closed outlines round one of these points): the mainland and the other islands stay the game's own
        ('    if ids[0] != ids[-1] and cy > H: continue           # Stradbroke', f'    if ids[0] != ids[-1] or not any(inpoly(pp, *ll2px(*k)) for k in {P["keep"]!r}): continue      # only the islands of this map'),
        ('mimg = Image.new(', (REL.format(rel=P['rel']) if P.get('rel') else '') + INPOLY + 'mimg = Image.new(')])
    for f in ('gen_textures.py',): shutil.copy(SRC + f, D + 'tools/' + f)
    # the Sentinel-2 picture (water colour) in one piece, as build_data.py wants it (Moreton's was put together by hand)
    open(D + 'tools/stitch.py', 'w').write(f"""from PIL import Image
o = Image.new('RGB', ({(X1 - X0 + 1) * 512}, {(Y1 - Y0 + 1) * 512}))
for x in range({X0 * 2}, {X1 * 2 + 2}):
    for y in range({Y0 * 2}, {Y1 * 2 + 2}): o.paste(Image.open(f'raw/s_{{x}}_{{y}}.jpg').convert('RGB'), ((x - {X0 * 2}) * 256, (y - {Y0 * 2}) * 256))
o.save('raw/sat.png')
""")
    print(name, 'grid', GW, 'x', GH, 'tiles', X0, X1, Y0, Y1, 'LAT0', LAT0)
if __name__ == '__main__': main(sys.argv[1])
