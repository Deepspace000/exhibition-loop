"""Joins the Brisbane height survey of Brighton into the Moreton Bay one for the Redcliffe sections: python tools/merge_survey.py   writes data/redcliffe/lidar_all.npy
Where neither survey has a height there is open water: the bed is put 1.2 m under it."""
import numpy as np, os
from scipy.ndimage import distance_transform_edt
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); X0, Z0 = -5196.865342, -31404.25; A = np.load(os.path.join(D, 'redcliffe', 'lidar.npy'))
for n, x, z in (('west.npy', 253.134658, -19904.25), ('lidar.npy', 2753.134658, -19904.25)):
    B = np.load(os.path.join(D, 'redb', n)); i, j = round((x - X0) / 1.25), round((z - Z0) / 1.25); T = A[j:j + B.shape[0], i:i + B.shape[1]]; B = B[:T.shape[0], :T.shape[1]]; m = np.isnan(T) & ~np.isnan(B); T[m] = B[m]; print(n, m.sum())
m = np.isnan(A); print('open water', round(m.mean(), 2)); d = distance_transform_edt(m); A[m] = np.maximum(-1.2, -.1 - d[m] * .06)
np.save(os.path.join(D, 'redcliffe', 'lidar_all.npy'), A)
