"""The ground survey for the suburbs round the two bays.   python tools/merge_bays.py redcliffe|deepbay|bribie   writes data/<folder>/lidar_bay.npy
redcliffe: the Moreton Bay survey, with the Brisbane one where that has no height. Where no survey has a height there is open water: the bed is put up to 1.2 m under it."""
import numpy as np, os, sys
from scipy.ndimage import distance_transform_edt
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); K = sys.argv[1]; A = np.load(os.path.join(D, K, 'lidar.npy')).astype('f4'); X0, Z0 = -5196.865342, -31404.25
def put(f, x, z):
    B = np.load(os.path.join(D, f), mmap_mode='r'); i, j = round((x - X0) / 1.25), round((z - Z0) / 1.25); a, b = max(0, -i), max(0, -j); B = B[b:b + A.shape[0] - max(0, j), a:a + A.shape[1] - max(0, i)]
    T = A[max(0, j):max(0, j) + B.shape[0], max(0, i):max(0, i) + B.shape[1]]; m = np.isnan(T) & ~np.isnan(B); T[m] = B[m]; print(f, m.sum())
if K == 'redcliffe': put('petrie/lidar.npy', -6246.865342, -21604.25); put('redb/west.npy', 253.134658, -19904.25); put('redb/lidar.npy', 2753.134658, -19904.25)
if K == 'deepbay': Z0 = -42604.25; A = np.vstack([A, np.full((160, A.shape[1]), np.nan, 'f4')]); put('redcliffe/lidar_bay.npy', -5196.865342, -31404.25)      # 200 m more to the south, from the survey next to it
m = np.isnan(A); print('open water', round(float(m.mean()), 2)); d = distance_transform_edt(m).astype('f4'); A[m] = np.maximum(-1.2, -.1 - d[m] * .06); np.save(os.path.join(D, K, 'lidar_bay.npy'), A)
