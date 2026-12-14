# The picture of Moreton Island on the map of the region (data/region.webp) and its hills (data/region.hgt): what is seen until the real island is loaded.
# tools/moreton_top.webp is the island photographed from straight above in the game itself (11:30, no clouds), already turned back into map colours. Run by tools/make_region.py at its end.
import struct, json, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
OX, OZ, HX, HZ = 35968, -30176, 10879, 22437
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def rim(X, Z): t = np.minimum(1, sm(200, 3200, np.minimum(HX - abs(X - OX), HZ - abs(Z - OZ))) / 0.8); return t * t * (3 - 2 * t)
def run():
    J = json.load(open('data/region.json', encoding='utf8')); x0, z0, x1, z1 = J['box'][:4]
    im = Image.open('data/region.webp').convert('RGB'); W, H = im.size; a = np.asarray(im).astype(float); X, Z = np.meshgrid(x0 + (np.arange(W) + .5) / W * (x1 - x0), z0 + (np.arange(H) + .5) / H * (z1 - z0))
    i0, i1, j0, j1 = [int(round(v)) for v in ((OX - HX - x0) / (x1 - x0) * W, (OX + HX - x0) / (x1 - x0) * W, (OZ - HZ - z0) / (z1 - z0) * H, (OZ + HZ - z0) / (z1 - z0) * H)]
    i0, j0 = max(0, i0), max(0, j0); i1, j1 = min(W, i1), min(H, j1)
    T = Image.open('tools/moreton_top.webp').convert('RGB'); TW, TH = T.size; s = np.s_[j0:j1, i0:i1]; box = ((X[s][0, 0] - OX + HX) / 2 / HX * TW, (Z[s][0, 0] - OZ + HZ) / 2 / HZ * TH, (X[s][0, -1] - OX + HX) / 2 / HX * TW, (Z[s][-1, 0] - OZ + HZ) / 2 / HZ * TH)
    t = np.asarray(T.resize((i1 - i0, j1 - j0), Image.LANCZOS, box=tuple(np.clip(box, 0, [TW, TH, TW, TH])))).astype(float); k = rim(X[s], Z[s])[..., None]; a[s] = a[s] * (1 - k) + t * k
    Image.fromarray(a.round().clip(0, 255).astype('u1')).save('data/region.webp', quality=86, method=6)
    b = open('data/region.hgt', 'rb').read(); nx, nz, c, _ = struct.unpack('<4i', b[:16]); G = np.frombuffer(b[16:], '<i2').reshape(nz, nx).astype(float).copy()
    F = json.load(open('moreton/assets/features.json', encoding='utf8')); h = np.asarray(Image.open('moreton/assets/height.png').convert('RGB')).astype(float); h = ((h[..., 0] * 256 + h[..., 1]) / 65535 * F['hrange'] + F['hmin']) * 1.7; hh, hw = h.shape
    for j in range(nz):
        for i in range(nx):
            x, z = x0 + i * c, z0 + j * c; k = float(rim(np.float64(x), np.float64(z)))
            if k < 0.5: continue
            u, v = (x - OX + HX) / 2 / HX * hw, (z - OZ + HZ) / 2 / HZ * hh; r = c / (2 * HX / hw) * 0.3; q = h[max(0, int(v - r)):int(v + r) + 1, max(0, int(u - r)):int(u + r) + 1]
            if q.size: m = q.mean(); G[j, i] = 10 * (m if m > 1.2 else -2.5)
    open('data/region.hgt', 'wb').write(b[:16] + G.round().clip(-32000, 32000).astype('<i2').tobytes())
if __name__ == '__main__': run()
