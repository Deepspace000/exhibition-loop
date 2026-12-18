"""The rest of the downloads for a new line: building outlines with heights, shops, lanes, street furniture and the laser survey.
python tools/fetch_line2.py doom S W N E xmin zmin xmax zmax   (local metres for the survey, multiples of 5 from the main grid)"""
import json, os, sys, subprocess, urllib.request, urllib.parse, io, time, math, numpy as np
from PIL import Image
K = sys.argv[1]; S, W, N, E = sys.argv[2:6]; x0, z0, x1, z1 = map(float, sys.argv[6:10]); D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', K); B = f'{S},{W},{N},{E}'
def osm(q, name):
    if os.environ.get("NOOSM"): return      # cut out of one file by tools/cut_osm.py
    for k in range(6):
        for u in ('https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'):
            try:
                d = json.load(urllib.request.urlopen(urllib.request.Request(u, urllib.parse.urlencode({'data': q}).encode(), {'User-Agent': 'map-fetch/1.0'}), timeout=200)); json.dump(d, open(os.path.join(D, name), 'w', encoding='utf8'), ensure_ascii=False); print(name, len(d['elements']), flush=True); return
            except Exception as e: print(name, str(e)[:80], flush=True); time.sleep(12)
if not os.path.exists(os.path.join(D, 'nodes.json')): osm(f'[out:json][timeout:120];(node[highway~"^(traffic_signals|crossing|stop|give_way|bus_stop)$"]({B}););out body;', 'nodes.json')
if not os.path.exists(os.path.join(D, 'shops.json')): osm(f'[out:json][timeout:170];(nwr[shop]({B});nwr[amenity]["amenity"!~"parking|bench|waste|bicycle|toilets|drinking|post_box|shelter"]({B});nwr[office]({B});nwr[craft]({B});nwr[leisure~"fitness_centre|sports_centre|track|stadium"]({B});nwr[historic]({B});nwr[tourism]({B}););out center tags;', 'shops.json')
p = os.path.join(D, 'overture_buildings.geojson')
if not os.path.exists(p): print(subprocess.run([sys.executable, '-m', 'overturemaps', 'download', f'--bbox={W},{S},{E},{N}', '-f', 'geojson', '--type=building', '-o', p], capture_output=True, text=True).stderr[-300:], os.path.exists(p), flush=True)
SV = os.environ.get('SURVEY', 'Brisbane_2019_Prj'); NPY = os.environ.get('NPY', 'lidar.npy')      # north of the South Pine River: Moreton_Bay_2023_LGA
U = 'https://spatial-img.information.qld.gov.au/arcgis/rest/services/Elevation/DEM_TimeSeries_AllUsers/ImageServer/exportImage?'; la = lambda z: -27.455 - z / 110750; st = 1.25; step = 1000
nx, nz = round((x1 - x0) / st) + 1, round((z1 - z0) / st) + 1; d = st / 110750; mx = int((nx - 1) * st / 98782.386 / d) + 3; raw = np.zeros((nz, mx), 'f4'); lon0, lat0 = 153.027 + x0 / 98782.386, la(z0)
for a in range(0, nz, step):
    for b in range(0, mx, step):
        w, h = min(step, mx - b), min(step, nz - a); X = lon0 + (b - .5) * d; Z = lat0 - (a - .5) * d
        q = dict(bbox=f'{X},{Z - h * d},{X + w * d},{Z}', bboxSR=4326, imageSR=4326, size=f'{w},{h}', format='tiff', pixelType='F32', interpolation='RSP_BilinearInterpolation', f='image', mosaicRule=json.dumps(dict(mosaicMethod='esriMosaicAttribute', sortField='year', sortValue=SV.split('_')[-2], where=f"name = '{SV}'")))
        for k in range(5):
            try: t = urllib.request.urlopen(urllib.request.Request(U + urllib.parse.urlencode(q), headers={'User-Agent': 'terrain-model/1.0'}), timeout=120).read(); raw[a:a + h, b:b + w] = np.array(Image.open(io.BytesIO(t))); break
            except Exception as e: print(str(e)[:80], flush=True); time.sleep(6)
        print(b, a, raw[a:a + h, b:b + w].min(), raw[a:a + h, b:b + w].max(), flush=True)
raw = np.where((raw < -50) | (raw > float(os.environ.get('MAXH', 400))), np.nan, raw); u = np.arange(nx) * st / 98782.386 / d; i = np.minimum(u.astype(int), mx - 2); f = (u - i).astype('f4'); np.save(os.path.join(D, NPY), raw[:, i] * (1 - f) + raw[:, i + 1] * f); print('survey', nx, nz, 'done')
