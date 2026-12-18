# The big map's picture (data/region.webp) shows forest wherever the D'Aguilar Range's tree map (woods/daguilar.png, tools/make_dgwoods.py) has forest,
# so that the hills the map knows nothing about are forest from afar too (the far tree tops are painted on forest-coloured ground only).
# Run after tools/make_region.py and tools/make_dgwoods.py:   python tools/paint_dgforest.py
import json, numpy as np, cv2
from PIL import Image
R = json.load(open('data/region.json', encoding='utf8'))['box']; x0, z0, c, _, w, h = json.load(open('woods/woods.json'))['daguilar']; M = cv2.imread('woods/daguilar.png', 0)
im = Image.open('data/region.webp').convert('RGB'); a = np.asarray(im).astype('f4'); H, W = a.shape[:2]; kx, kz = W / (R[2] - R[0]), H / (R[3] - R[1])
i0, j0, i1, j1 = int((x0 - R[0]) * kx), int((z0 - R[1]) * kz), int((x0 + w * c - R[0]) * kx) + 1, int((z0 + h * c - R[1]) * kz) + 1
f = cv2.blur(cv2.resize(cv2.resize(((M == 1) | (M == 11)).astype('f4'), None, fx=c * kx, fy=c * kz, interpolation=cv2.INTER_AREA), (i1 - i0, j1 - j0)), (3, 3))[:, :, None]; f = np.clip((f - 0.35) / 0.3, 0, 1)
p = a[j0:j1, i0:i1]; old = (p[..., 1] - p[..., 0] > 18) & (p[..., 0] < 112); col = p[old].mean(0) if old.sum() > 1000 else np.array([86., 116., 70.])
water = (p[..., 2] > p[..., 1] + 6)[:, :, None]; lum = 1 + (cv2.resize(np.random.default_rng(3).random(((j1 - j0) // 8 + 1, (i1 - i0) // 8 + 1)).astype('f4'), (i1 - i0, j1 - j0), interpolation=cv2.INTER_CUBIC)[:, :, None] - 0.5) * 0.07      # the same grain as the rest of the picture
a[j0:j1, i0:i1] = np.where(water, p, p * (1 - f) + col * lum * f)
Image.fromarray(a.clip(0, 255).astype('u1')).save('data/region.webp', quality=90); import os; print('forest colour', col.round(), 'changed', round(float(f.mean()) * 100), '% of the box;', os.path.getsize('data/region.webp') // 1000, 'KB')
Image.fromarray(a[j0:j1, i0:i1].clip(0, 255).astype('u1')).save('tools/dev/dgreg2.png')
