# Makes the logo background transparent: python3 tools/logo.py  (needs Pillow)
# Source: site/assets/brand/taasuka-src.jpg (screenshot, gray #e6e6e6 bg, black bars top/bottom)
import os
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'assets', 'brand')
im = Image.open(os.path.join(D, 'taasuka-src.jpg')).convert('RGB')
w, h = im.size
im = im.crop((0, 26, w, h - 6))           # drop the black/white bars
BG, SOFT = (230, 230, 230), 70             # bg color; diff at which a pixel is fully opaque
px = im.load(); out = Image.new('RGBA', im.size); po = out.load()
for y in range(im.size[1]):
    for x in range(im.size[0]):
        p = px[x, y]
        d = max(abs(c - b) for c, b in zip(p, BG))
        a = 0 if d < 8 else min(1.0, (d - 8) / SOFT)
        if a == 0:
            po[x, y] = (0, 0, 0, 0); continue
        # un-mix the gray background from antialiased edges
        fg = tuple(max(0, min(255, round((c - (1 - a) * b) / a))) for c, b in zip(p, BG))
        po[x, y] = fg + (round(a * 255),)
out = out.crop(out.getbbox()); out.thumbnail((600, 600), Image.LANCZOS)
out.save(os.path.join(D, 'taasuka-logo.png'), optimize=True)
print(out.size)
