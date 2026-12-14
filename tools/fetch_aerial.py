"""Downloads the State's aerial photos for every part of the map that has buildings, as 500 m squares of 2048 x 2048 points
(about 24 cm a point), into data/aerial/ (not published: only one roof colour per building is taken from them, by make_roofs.py).
Source: Queensland Government, State Remotely Sensed Image Library, 'LatestStateProgram_AllUsers' image service.
Licence: CC BY-NC (non-commercial use only), so this data may stay in the game only while the game is free.
Run again at any time: squares already on disk are skipped.   python -u tools/fetch_aerial.py"""
import io, json, os, sys, time, urllib.request
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); os.chdir(ROOT)
SIZE, PX, OUT = 500, 2048, 'data/aerial'
URL = 'https://spatial-img.information.qld.gov.au/arcgis/rest/services/Basemaps/LatestStateProgram_AllUsers/ImageServer/exportImage?bbox=%f,%f,%f,%f&bboxSR=4326&imageSR=4326&size=%d,%d&format=jpg&f=image'
LON0, LAT0, KX, KZ = 153.027, -27.455, 98782.386, 110750      # the map's metres: x east of LON0, z south of LAT0
PY = round(PX * KX / KZ)      # the service keeps a degree as wide as it is high: ask for a picture of that shape, then stretch it square (a square request shows a larger area, up to 30 m off at the edges)

def sections():
    yield 'scene', json.load(open('data/scene.json', encoding='utf8'))['buildings']
    for f in sorted(os.listdir('data/linesrc')):
        if f.endswith('.json'): yield f[:-5], json.load(open('data/linesrc/' + f, encoding='utf8'))['buildings']

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); want = set()
    for _, B in sections():
        for b in B:
            X = [q[0] for q in b['p']]; Z = [q[1] for q in b['p']]
            if not X: continue
            for i in range(int(min(X) // SIZE), int(max(X) // SIZE) + 1):
                for j in range(int(min(Z) // SIZE), int(max(Z) // SIZE) + 1): want.add((i, j))
    todo = sorted(t for t in want if not os.path.exists(f'{OUT}/{t[0]}_{t[1]}.jpg'))
    if len(sys.argv) > 2: todo = todo[int(sys.argv[1])::int(sys.argv[2])]      # 'python fetch_aerial.py 0 3', '1 3', '2 3' side by side: three downloads at a time
    print(len(want), 'squares,', len(todo), 'to download', flush=True)
    for n, (i, j) in enumerate(todo):
        x0, z0 = i * SIZE, j * SIZE; box = (LON0 + x0 / KX, LAT0 - (z0 + SIZE) / KZ, LON0 + (x0 + SIZE) / KX, LAT0 - z0 / KZ)
        for go in range(4):
            try:
                d = urllib.request.urlopen(urllib.request.Request(URL % (*box, PX, PY), headers={'User-Agent': 'Mozilla/5.0'}), timeout=90).read()
                if d[:2] != b'\xff\xd8': raise ValueError('not a picture: ' + d[:80].decode('utf8', 'replace'))
                Image.open(io.BytesIO(d)).convert('RGB').resize((PX, PX), Image.LANCZOS).save(f'{OUT}/{i}_{j}.jpg', quality=92); break
            except Exception as e:
                print('  again', i, j, str(e)[:100], flush=True); time.sleep(3 + go * 5)
        else: print('GAVE UP', i, j, flush=True)
        if n % 20 == 19: print(n + 1, 'of', len(todo), flush=True)
        time.sleep(0.25)
    print('done', flush=True)
