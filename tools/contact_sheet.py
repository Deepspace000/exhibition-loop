"""python tools/contact_sheet.py <out_folder>: two overview sheets of itch/screenshots."""
import sys, glob, os
from PIL import Image, ImageDraw
fs = sorted(glob.glob('itch/screenshots/*.jpg')); W, H = 480, 270
for part in range(3):
    sub = fs[part * 16:(part + 1) * 16]
    if not sub: continue
    sheet = Image.new('RGB', (4 * W, (len(sub) + 3) // 4 * H)); d = ImageDraw.Draw(sheet)
    for i, f in enumerate(sub):
        x, y = i % 4 * W, i // 4 * H; sheet.paste(Image.open(f).resize((W, H)), (x, y)); d.text((x + 4, y + 3), os.path.basename(f)[:12], fill=(255, 255, 0))
    sheet.save(os.path.join(sys.argv[1], f'sheet{part}.jpg'), quality=84)
print(len(fs))
