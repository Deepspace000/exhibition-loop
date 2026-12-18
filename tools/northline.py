"""The line north of Petrie to Caboolture, Nambour and Gympie North: one list of its map sections, and their downloads.
python tools/northline.py fetch [name ...]"""
import os, sys, subprocess
X0, Z0 = -1876.865342, 615.75
# name: (xmin, zmin, xmax, zmax in steps of 5 m from X0, Z0), height surveys in order of choice
MB, SC, NO, GY = 'Moreton_Bay_2023_LGA', 'Sunshine_Coast_2022_LGA', 'Noosa_2022_LGA', 'Gympie_2023_LGA'
BOX = (-27.29, 152.55, -26.12, 153.08); FOLDER = 'northline'      # for tools/cut_osm.py
SEC = {
 'dakabin'         : ((-5500, -26750, 250, -22000), [MB]),      # Dakabin
 'narangba'        : ((-7250, -31250, -2000, -26750), [MB]),      # Narangba
 'burpengarywest'  : ((-7250, -35750, -2750, -31250), [MB]),      # Burpengary
 'morayfield'      : ((-7250, -40250, -2750, -35750), [MB]),      # Morayfield
 'caboolture'      : ((-7750, -44750, -3250, -40250), [MB]),      # Caboolture
 'elimbah'         : ((-8000, -50750, -4000, -44750), [MB, SC]),      # Elimbah
 'beerburrum'      : ((-7750, -56250, -3000, -50750), [SC, MB]),      # Beerburrum
 'glasshousesouth' : ((-7000, -60750, -3000, -56250), [SC, MB]),      # 
 'glasshouse'      : ((-7500, -65250, -3000, -60750), [SC]),      # Glass House Mountains
 'beerwah'         : ((-6750, -69750, -3000, -65250), [SC]),      # Beerwah
 'landsborough'    : ((-6750, -74250, -2250, -69750), [SC]),      # Landsborough
 'mooloolah'       : ((-6750, -78750, -2250, -74250), [SC]),      # Mooloolah
 'eudlo'           : ((-7000, -83250, -2500, -78750), [SC]),      # Eudlo
 'palmwoods'       : ((-6750, -87750, -2500, -83250), [SC]),      # Palmwoods
 'nambour'         : ((-7000, -93500, -2500, -87750), [SC]),      # Woombye, Nambour
 'kulangoor'       : ((-7000, -98000, -2500, -93500), [SC]),      # 
 'yandina'         : ((-7000, -102500, -2500, -98000), [SC]),      # Yandina
 'northarm'        : ((-7500, -107000, -3250, -102500), [SC, NO]),      # 
 'eumundi'         : ((-8250, -111500, -2750, -107000), [SC, NO]),      # Eumundi
 'cooroy'          : ((-11500, -116500, -4500, -111500), [NO, SC]),      # Cooroy
 'pomona'          : ((-17500, -122000, -8000, -116500), [NO]),      # Pomona
 'cooran'          : ((-25750, -127250, -13750, -122000), [NO, GY]),      # Traveston, Cooran
 'traveston'       : ((-27750, -131750, -22250, -127250), [GY, NO]),      # 
 'kybong'          : ((-31500, -136250, -24250, -131750), [GY]),      # 
 'woondum'         : ((-32750, -140750, -27750, -136250), [GY]),      # 
'gympienorth'      : ((-34750, -145250, -29250, -140750), [GY]),      # Gympie North
}
grid = lambda n: tuple(round(v + (X0 if k % 2 == 0 else Z0), 6) for k, v in enumerate(SEC[n][0]))
def lat(z): return -27.455 - z / 110750
def lon(x): return 153.027 + x / 98782.386
if __name__ == '__main__' and sys.argv[1:2] == ['fetch']:
    for n in sys.argv[2:] or SEC:
        x0, z0, x1, z1 = grid(n); D = f'data/northline/{n}'; os.makedirs(D, exist_ok=True); bb = [f'{v:.5f}' for v in (lat(z1) - 3e-4, lon(x0) - 3e-4, lat(z0) + 3e-4, lon(x1) + 3e-4)]
        with open(f'{D}/log.txt', 'a') as log:
            r1 = 0 if os.environ.get('NOOSM') or os.path.exists(f'{D}/landuse.json') else subprocess.run([sys.executable, 'tools/fetch_doomben.py', *bb], env={**os.environ, 'FOLDER': f'northline/{n}', 'MORE': '1', 'TRIES': '14'}, stdout=log, stderr=log).returncode
            for k, s in enumerate(SEC[n][1]):
                f = 'lidar.npy' if k == 0 else f'lidar{k + 1}.npy'
                if not os.path.exists(f'{D}/{f}'): subprocess.run([sys.executable, 'tools/fetch_line2.py', f'northline/{n}', *bb, *map(str, (x0, z0, x1, z1))], env={**os.environ, 'SURVEY': s, 'NPY': f}, stdout=log, stderr=log)
        print(n, 'ok' if r1 == 0 else 'FAILED', sorted(os.listdir(D)), flush=True)
