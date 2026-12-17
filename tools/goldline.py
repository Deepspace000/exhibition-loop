"""The line to Beenleigh and the Gold Coast: one list of its 18 map sections, and their downloads.
python tools/goldline.py fetch [name ...]    everything that is still missing, one section after the other"""
import os, sys, subprocess
X0, Z0 = -1876.865342, 615.75
# name: (xmin, zmin, xmax, zmax in steps of 5 m from X0, Z0), height surveys in order of choice
B, L, G = 'Brisbane_2019_Prj', 'Logan_2023_LGA', 'Gold_Coast_2014_LGA'
SEC = {
 'yeronga':    ((-1250,  5000,  3500,  8000), [B]),
 'rocklea':    ((-1250,  8000,  3000, 11000), [B]),
 'sunnybank':  ((  500, 11000,  7250, 14000), [B]),
 'runcorn':    (( 3500, 14000, 10250, 17000), [B, L]),
 'woodridge':  (( 6500, 17000, 11500, 20500), [L, B]),
 'loganlea':   (( 8500, 20500, 15500, 24000), [L]),
 'bethania':   ((12500, 24000, 18500, 27000), [L]),
 'beenleigh':  ((16000, 27000, 22750, 30000), [L, G]),
 'yatala':     ((19500, 30000, 26000, 34500), [G, L]),
 'ormeau':     ((22750, 34500, 29500, 38500), [G]),
 'pimpama':    ((26000, 38500, 31000, 42000), [G]),
 'coomera':    ((27500, 42000, 33000, 45750), [G]),
 'hopeisland': ((28500, 45750, 34500, 49000), [G]),
 'helensvale': ((29500, 49000, 35500, 53000), [G]),
 'gaven':      ((30500, 53000, 36000, 57000), [G]),
 'nerang':     ((31000, 57000, 36500, 61000), [G]),
 'merrimac':   ((32500, 61000, 38000, 65500), [G]),
 'robina':     ((33500, 65500, 39500, 68750), [G]),
 'varsity':    ((35500, 68750, 41000, 72000), [G]),
}
grid = lambda n: tuple(round(v + (X0 if k % 2 == 0 else Z0), 6) for k, v in enumerate(SEC[n][0]))
def lat(z): return -27.455 - z / 110750
def lon(x): return 153.027 + x / 98782.386
if __name__ == '__main__' and sys.argv[1:2] == ['fetch']:
    for n in sys.argv[2:] or SEC:
        x0, z0, x1, z1 = grid(n); D = f'data/goldline/{n}'; os.makedirs(D, exist_ok=True); bb = [f'{v:.5f}' for v in (lat(z1) - 3e-4, lon(x0) - 3e-4, lat(z0) + 3e-4, lon(x1) + 3e-4)]
        with open(f'{D}/log.txt', 'a') as log:
            r1 = 0 if os.environ.get('NOOSM') or os.path.exists(f'{D}/landuse.json') else subprocess.run([sys.executable, 'tools/fetch_doomben.py', *bb], env={**os.environ, 'FOLDER': f'goldline/{n}', 'MORE': '1', 'TRIES': '14'}, stdout=log, stderr=log).returncode
            for k, s in enumerate(SEC[n][1]):
                f = 'lidar.npy' if k == 0 else f'lidar{k + 1}.npy'
                if not os.path.exists(f'{D}/{f}'): subprocess.run([sys.executable, 'tools/fetch_line2.py', f'goldline/{n}', *bb, *map(str, (x0, z0, x1, z1))], env={**os.environ, 'SURVEY': s, 'NPY': f}, stdout=log, stderr=log)
        print(n, 'ok' if r1 == 0 else 'FAILED', sorted(os.listdir(D)), flush=True)
