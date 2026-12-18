# Bribie Island: the island model's land mask gives way where the main map has sea (the southern end, Red Beach), so that no bush of the model stands in the water.
# Run after tools/make_moreton.py bribie. The grid of the main map (0 outside it, 1 sea, 2 land, for the rows from 3200 down) is read out of the running game: data/ferny/bribie_coresea.txt
#   python tools/make_bribiecut.py data/ferny/bribie_coresea.txt
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
J0 = 3200; D = 'bribie/assets/'
s = open(sys.argv[1]).read().strip().strip('"'); mk = np.asarray(Image.open(D + 'mask.png')).copy(); H, W = mk.shape[:2]
g = np.frombuffer(s.encode(), np.uint8).reshape(H - J0, W) - 48
sea = ndi.binary_dilation(g == 1, iterations=1) & (g != 2); part = mk[J0:]; cut = sea & (part[..., 0] > 0); print('land given back to the sea:', int(cut.sum()), 'squares')
part[cut, 0] = 0; part[cut, 1] = 0; part[cut, 2] = np.minimum(part[cut, 2], 120)
Image.fromarray(mk).save(D + 'mask.png', optimize=True)
m = ndi.binary_dilation(mk[..., 0] > 40, iterations=6)      # the small land map, as tools/make_moreton.py makes it
m[J0:][g == 1] = False
Image.fromarray((m[:H // 8 * 8, :W // 8 * 8].reshape(H // 8, 8, W // 8, 8).max((1, 3)) * 255).astype(np.uint8)).save(D + 'land.png', optimize=True)
