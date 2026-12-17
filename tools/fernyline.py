"""The Ferny Grove line west of Wilston: one list of its 3 map sections, and their downloads.
python tools/fernyline.py fetch [name ...]"""
import os, sys, subprocess
X0, Z0 = -1876.865342, 615.75
# name: (xmin, zmin, xmax, zmax in steps of 5 m from X0, Z0), height surveys in order of choice
B, L, G = 'Brisbane_2019_Prj', 'Logan_2023_LGA', 'Gold_Coast_2014_LGA'
BOX = (-27.47, 152.88, -27.36, 153.08); FOLDER = 'ferny'      # for tools/cut_osm.py
SEC = {
 'newmarket':  ((-1500, -5500, 3250, -1250), [B]),
 'mitchelton': ((-4750, -7500, -1125, -2500), [B, 'Moreton_Bay_2023_LGA']),
 'fernygrove': ((-9000, -8000, -4750, -3000), [B, 'Moreton_Bay_2023_LGA']),
}
grid = lambda n: tuple(round(v + (X0 if k % 2 == 0 else Z0), 6) for k, v in enumerate(SEC[n][0]))
def lat(z): return -27.455 - z / 110750
def lon(x): return 153.027 + x / 98782.386
if __name__ == '__main__' and sys.argv[1:2] == ['fetch']:
    for n in sys.argv[2:] or SEC:
        x0, z0, x1, z1 = grid(n); D = f'data/ferny/{n}'; os.makedirs(D, exist_ok=True); bb = [f'{v:.5f}' for v in (lat(z1) - 3e-4, lon(x0) - 3e-4, lat(z0) + 3e-4, lon(x1) + 3e-4)]
        with open(f'{D}/log.txt', 'a') as log:
            r1 = 0 if os.environ.get('NOOSM') or os.path.exists(f'{D}/landuse.json') else subprocess.run([sys.executable, 'tools/fetch_doomben.py', *bb], env={**os.environ, 'FOLDER': f'ferny/{n}', 'MORE': '1', 'TRIES': '14'}, stdout=log, stderr=log).returncode
            for k, s in enumerate(SEC[n][1]):
                f = 'lidar.npy' if k == 0 else f'lidar{k + 1}.npy'
                if not os.path.exists(f'{D}/{f}'): subprocess.run([sys.executable, 'tools/fetch_line2.py', f'ferny/{n}', *bb, *map(str, (x0, z0, x1, z1))], env={**os.environ, 'SURVEY': s, 'NPY': f}, stdout=log, stderr=log)
        print(n, 'ok' if r1 == 0 else 'FAILED', sorted(os.listdir(D)), flush=True)
