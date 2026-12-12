"""Ground heights without buildings or trees (1 m laser survey, Brisbane 2019) from the Queensland Government image service, for the whole model.
Writes data/streets/lidar.npy (not published): one height every 1.25 m. (c) State of Queensland, CC BY 4.0."""
import json, os, urllib.request, urllib.parse, io, numpy as np
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); M = json.load(open(os.path.join(D, 'scene.json'), encoding='utf-8'))['meta']
U = 'https://spatial-img.information.qld.gov.au/arcgis/rest/services/Elevation/DEM_TimeSeries_AllUsers/ImageServer/exportImage?'
la = lambda z: -27.455 - z / 110750; lo = lambda x: 153.027 + x / 98782.386; K = 4; st = M['cell'] / K
nx, nz = (M['nx'] - 1) * K + 1, (M['nz'] - 1) * K + 1; step = 1000
d = st / 110750; mx = int((nx - 1) * st / 98782.386 / d) + 3; raw = np.zeros((nz, mx), 'f4'); lon0, lat0 = lo(M['xmin']), la(M['zmin'])      # the service only does square pixels in degrees
for z0 in range(0, nz, step):
    for x0 in range(0, mx, step):
        w, h = min(step, mx - x0), min(step, nz - z0); X = lon0 + (x0 - .5) * d; Z = lat0 - (z0 - .5) * d
        q = dict(bbox=f'{X},{Z - h * d},{X + w * d},{Z}', bboxSR=4326, imageSR=4326, size=f'{w},{h}', format='tiff', pixelType='F32', interpolation='RSP_BilinearInterpolation', f='image', mosaicRule=json.dumps(dict(mosaicMethod='esriMosaicAttribute', sortField='year', sortValue='2019', where="name = 'Brisbane_2019_Prj'")))
        b = urllib.request.urlopen(urllib.request.Request(U + urllib.parse.urlencode(q), headers={'User-Agent': 'terrain-model/1.0'}), timeout=120).read()
        a = np.array(Image.open(io.BytesIO(b))); raw[z0:z0 + h, x0:x0 + w] = a; print(x0, z0, a.shape, a.min(), a.max(), flush=True)
raw = np.where((raw < -50) | (raw > 400), np.nan, raw); u = np.arange(nx) * st / 98782.386 / d; i = np.minimum(u.astype(int), mx - 2); f = (u - i).astype('f4'); out = raw[:, i] * (1 - f) + raw[:, i + 1] * f
np.save(os.path.join(D, 'streets', 'lidar.npy'), out)
