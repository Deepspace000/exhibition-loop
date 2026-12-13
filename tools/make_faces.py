"""Paints the sheet of 20 faces: 10 men, 10 women.  python tools/make_faces.py  writes data/faces.webp and prints each skin colour for src/people.js
The people are invented (made with an image generator, art/faces/m.jpg and f.jpg, 4 x 4 each; lm.json = face points from MediaPipe); face 0 is painted separately (face0.js)."""
import numpy as np, cv2, base64, json, re, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art', 'faces'))
MEN, WOMEN = [0, 4, 9, 1, 3, 6, 7, 11, 15], [1, 13, 9, 5, 2, 4, 8, 10, 12, 15]
W, H = 192, 240; X0, X1, Y0, Y1 = -.085, .085, 1.5175, 1.73; gx, gy = np.meshgrid(X0 + (np.arange(W) + .5) / W * (X1 - X0), Y1 - (np.arange(H) + .5) / H * (Y1 - Y0)); LUM = np.array([.3, .59, .11])
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 0) ** (1 / 2.4) - .055)
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
LM = json.load(open('lm.json')); S = {s: cv2.imread(s + '.jpg')[:, :, ::-1] for s in 'mf'}
OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]
def paint(s, i):
    im = S[s]; h, w = im.shape[0] // 4, im.shape[1] // 4; c = cv2.resize(im[i // 4 * h:i // 4 * h + h, i % 4 * w:i % 4 * w + w], None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC); f = blur(lin(c.astype(np.float32) / 255), .8); L = np.array(LM[f'{s}{i}'])
    a, b = L[468], L[473]; m = (a + b) / 2; d = (b - a) / 2; u = d / np.hypot(*d); v = np.array([-u[1], u[0]]); r = .0302 / np.hypot(*d); q = lambda p: np.stack([(p - m) @ u * r, (p - m) @ v * r], -1)       # level, eyes at the modelled eyes
    Q = q(L); nose, mouth, chin = Q[2, 1], (Q[13, 1] + Q[14, 1]) / 2, Q[152, 1]; low = Q[17, 1]
    ky = [1.73, 1.6555, 1.6085, 1.5842, 1.5842 - (low - mouth) * 1.0, 1.541]; kp = [1.6555 - 1.73, 0, nose, mouth, low, chin]; Y = np.interp(-gy, -np.array(ky), kp)
    ax = np.interp(-gy, [-1.66, -1.60, -1.55], [1., .99, .97]); X = gx / ax * 1.0
    P = m[None, None] + (X[:, :, None] * u + Y[:, :, None] * v) / r; f = cv2.remap(f.astype(np.float32), P[:, :, 0].astype(np.float32), P[:, :, 1].astype(np.float32), cv2.INTER_AREA if False else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(float)
    O = Q[OVAL]; oy = np.interp(O[:, 1], kp, ky); poly = np.stack([(O[:, 0] - X0) / (X1 - X0) * W, (Y1 - oy) / (Y1 - Y0) * H], 1); ins = np.zeros((H, W), np.uint8); cv2.fillPoly(ins, [np.round(poly).astype(np.int32)], 1)
    edge = np.clip((cv2.distanceTransform(ins, cv2.DIST_L2, 5) - 5) / 14, 0, 1); e = (gx / .0585) ** 2 + ((gy - 1.618) / .086) ** 2; mask = np.maximum(np.clip((1.02 - e) / .42, 0, 1), np.clip(1.6 - ((np.abs(gx) - .034) / .0235) ** 2 - ((gy - 1.669) / .016) ** 2, 0, 1)) * edge * np.clip((1.700 - gy) / .012, 0, 1); mask = mask * mask * (3 - 2 * mask)
    lum = f @ LUM; feat = np.ones((H, W))
    for cx, cy, rx, ry in ((-.0302, 1.657, .021, .012), (.0302, 1.657, .021, .012), (0, 1.583, .028, .013), (-.033, 1.674, .024, .008), (.033, 1.674, .024, .008), (0, 1.608, .017, .006)): feat *= np.clip(((gx - cx) / rx) ** 2 + ((gy - cy) / ry) ** 2 - .6, 0, 1)
    k = (np.abs(gx) < .048) & (np.abs(gx) > .012) & (gy > 1.60) & (gy < 1.642); skin = np.median(f[k], 0); z = (mask > .5) * feat + 1e-6; lo = blur(lum * z, 8) / np.maximum(blur(z, 8), 1e-3); f = f * np.power(np.median(lum[z > .5]) / np.maximum(lo, .01), .45)[:, :, None]       # takes out some of the light and shade, the model has its own
    R = f / skin; R = np.clip(R, .03, 12); R = 1 + (R - 1) * 1.06; out = skin * (1 + (R - 1) * mask[:, :, None]); t = min(max(skin), .70); g = t / max(skin); return np.clip(out * g, .002, 1), skin * g
def first():
    b = base64.b64decode(re.search(r"base64,([^']+)'", open('face0.js').read())[1]); a = cv2.imdecode(np.frombuffer(b, np.uint8), 1)[:, :, ::-1].astype(float) / 255; sk = lin(np.array([0xdd, 0xae, 0x90]) / 255); return cv2.resize(a * a * 1.6 * sk, (W, H), interpolation=cv2.INTER_AREA), sk
sheet = np.zeros((4 * H, 5 * W, 3)); cols = []
for n, (a, sk) in enumerate([first()] + [paint('m', i) for i in MEN] + [paint('f', i) for i in WOMEN]): sheet[n // 5 * H:n // 5 * H + H, n % 5 * W:n % 5 * W + W] = a; cols.append('0x%02x%02x%02x' % tuple(np.round(np.clip(srgb(sk), 0, 1) * 255).astype(int)))
o = (srgb(np.clip(sheet, 0, 1)) * 255 + .5).astype(np.uint8)[:, :, ::-1]; cv2.imwrite('../../data/faces.webp', o, [cv2.IMWRITE_WEBP_QUALITY, 92]); cv2.imwrite('prev.png', o); print(', '.join(cols), os.path.getsize('../../data/faces.webp'))
