"""North and South Stradbroke Island: copies Astra's model into the game.   python tools/make_stradbroke.py <folder with stradbroke.js, tiles.js, data>
Writes stradbroke/ (the model itself, unchanged) and stradbroke/shore.png: how far every spot is from the shore (128 = the shore, higher = out in the water, 5 m a step), for the colour of the shallow water."""
import json, os, shutil, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt
S = sys.argv[1]; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'stradbroke'); os.makedirs(D, exist_ok=True)
for f in ('stradbroke.js', 'tiles.js'): shutil.copyfile(f'{S}/{f}', f'{D}/{f}')
shutil.copytree(f'{S}/data', f'{D}/data', dirs_exist_ok=True); shutil.copyfile(f'{S}/README.md', f'{D}/README.md')
X0, Z0, W, H, C = 35200, -8400, 17200, 62400, 16; im = Image.new('L', (W // C * 2, H // C * 2)); g = ImageDraw.Draw(im)
for f in json.load(open(f'{S}/outlines.geojson'))['features']:
    k = f['geometry']['coordinates']
    for p in (k if f['geometry']['type'] == 'MultiPolygon' else [k]):
        for i, r in enumerate(p): g.polygon([(((a - 153.027) * 98782.386 - X0) / C * 2, (-(b + 27.455) * 110750 - Z0) / C * 2) for a, b in r], fill=0 if i else 255)
a = np.asarray(im) > 127; d = (edt(~a) - edt(a)) * C / 2; d = d[::2, ::2]; Image.fromarray(np.clip(128 + d / 5, 0, 255).astype('uint8')).save(f'{D}/shore.png', optimize=True)
n = [os.path.join(p, f) for p, _, fs in os.walk(D) for f in fs]; print(len(n), 'files', round(sum(map(os.path.getsize, n)) / 1e6, 1), 'MB', 'shore', os.path.getsize(f'{D}/shore.png') // 1024, 'KB', d.shape)
