# Where the game's own trees stand at Nudgee (src/wildwood.js), in place of the trees of that model: woods/nudgee.png and its line in woods/woods.json.
# The places are those of the model's own trees and of nudgee/more.bin, read out of the running game into a grid of 8 m (a helper page, tools/dev/ngdump.js): mangroves stay mangroves,
# the trees of the village and parks become trees between houses, the forest round the model becomes paperbark swamp. Roads and buildings of OpenStreetMap are kept clear.
#   python tools/make_nudgeewoods.py <dump.json> <nudgee.pickle>
import json, base64, pickle, sys, os, numpy as np, cv2
D = json.load(open(sys.argv[1])); WY, RL = pickle.load(open(sys.argv[2], 'rb')); X0, Z0, C, W, H = 4200, -14320, 8, D['W'], D['H']
G = np.frombuffer(base64.b64decode(D['b']), 'uint8').reshape(H, W); k2 = np.ones((2, 2), 'uint8')
M = np.zeros((H, W), 'uint8')
M[cv2.dilate((G == 1).astype('uint8'), k2) > 0] = 6
M[cv2.dilate((G >= 100).astype('uint8'), k2) > 0] = 3
M[cv2.dilate((G == 4).astype('uint8'), k2) > 0] = 4
xy = lambda g: np.array([((lo - 153.027) * 98782.386, -(la + 27.455) * 110750) for la, lo in g]); px = lambda q: np.int32(np.round((q - [X0, Z0]) / C * 16)); no = np.zeros((H, W), 'uint8')
for w in WY.values():
    t, g = w['t'], w['g']
    if t.get('highway') and len(g) > 1: cv2.polylines(no, [px(xy(g))], False, 1, 1, shift=4)
    elif t.get('building') and len(g) > 2: cv2.fillPoly(no, [px(xy(g))], 1, shift=4)
M[(no > 0) & (M != 4)] = 0
B = cv2.imread('woods/boondall.png', 0); bx, bz, bc = json.load(open('woods/woods.json'))['boondall'][:3]      # the forest next door has its own map: none of these there
jj, ii = np.mgrid[0:H, 0:W]; bi, bj = ((X0 + ii * C + 4 - bx) // bc).astype(int), ((Z0 + jj * C + 4 - bz) // bc).astype(int); ok = (bi >= 0) & (bj >= 0) & (bi < B.shape[1]) & (bj < B.shape[0])
M[ok & (B[np.clip(bj, 0, B.shape[0] - 1), np.clip(bi, 0, B.shape[1] - 1)] > 0)] = 0
cv2.imwrite('woods/nudgee.png', M, [cv2.IMWRITE_PNG_COMPRESSION, 9]); info = json.load(open('woods/woods.json')); info['nudgee'] = [X0, Z0, C, C, W, H]; json.dump(info, open('woods/woods.json', 'w'), separators=(',', ':'))
print(W, H, {int(i): round(int((M == i).sum()) * C * C / 1e4) for i in np.unique(M)}, 'ha', os.path.getsize('woods/nudgee.png') // 1024, 'KB')
