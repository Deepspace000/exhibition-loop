# The sea floor of Moreton Bay and the ocean beside it, for the wide map: data/bay.png. Survey: Queensland Government elevation service (QldDem, depths included), fetched by tools/fetch_bay.py.
# One dot is 50 m, from x 0..60000 and z -58000..38000. Red: height (land below 0.2, sea above: 0.2 + 0.8 * root of depth / 70 m), green: light and shade of the slopes, blue: how much it counts (rivers and creeks keep the map's own colour).
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
h = np.load('tools/dev/bay/dem.npy'); sea = h < 0
d = np.where(sea, -h, 0); v = np.where(sea, 0.2 + 0.8 * np.sqrt(np.clip(d, 0, 70) / 70), 0.2 - 0.2 * np.clip(h, 0, 4) / 4)
s = ndi.gaussian_filter(np.clip(h, -70, 0), 1.0); gz, gx = np.gradient(s, 50); k = 45      # slopes are drawn 45 times steeper, light from the north-west
n = 1 / np.sqrt(1 + (k * gx) ** 2 + (k * gz) ** 2); lit = (-k * gx * -0.45 + -k * gz * -0.45 + 0.77) * n; lit = np.clip(lit / 0.77, 0.62, 1.38)
away = ndi.distance_transform_edt(sea); lab, _ = ndi.label(away > 6); size = np.bincount(lab.ravel()); wide = (lab > 0) & (size[lab] > 4000); near = ndi.distance_transform_edt(~wide) < 8; open_ = ndi.gaussian_filter((near | ~sea).astype(float), 1.5)
# one last look that land far from the sea counts for nothing
coast = ndi.distance_transform_edt(~(near & sea)) < 12; w = open_ * ndi.gaussian_filter(coast.astype(float), 2)
Image.fromarray(np.dstack([np.round(v * 255), np.round(lit * 127.5 / 1.0 * 1.0).clip(0, 255), np.round(w * 255)]).astype(np.uint8)).save('data/bay.png', optimize=True)
import os; print(h.shape, round(os.path.getsize('data/bay.png') / 1e6, 2), 'MB, counted share', round(float((w > .5).mean()), 2))
