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

# Small badge for every slide: שירות התעסוקה logo on a white rounded card (2x for sharp display at ~32px)
from PIL import ImageDraw
H = 64
ta = out.copy(); ta.thumbnail((10_000, H - 12), Image.LANCZOS)
W = ta.width + 24
strip = Image.new('RGBA', (W, H), (0, 0, 0, 0))
ImageDraw.Draw(strip).rounded_rectangle((0, 0, W - 1, H - 1), radius=14, fill=(255, 255, 255, 240))
strip.alpha_composite(ta, (12, (H - ta.height) // 2))
strip.save(os.path.join(D, 'brand-strip.png'), optimize=True)
print('strip', strip.size)
