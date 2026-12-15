"""Photo vs render comparison sheets with a metric grid in bike coordinates.
usage: python3 compare.py <photo.jpg> <render.png> <out.jpg> [x0 x1 y0 y1]   (bike-local metres)
The photo and render must share the P90572599 framing (capture.js photo mode)."""
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops
L, R, T, B = -1.222, 1.287, 1.470, -0.304          # world box of the framing
OX = -0.72                                          # bike root x offset
photo, render, out = sys.argv[1:4]
x0, x1, y0, y1 = map(float, sys.argv[4:8]) if len(sys.argv) > 7 else (-0.45, 1.75, 0.0, 1.3)
P = Image.open(photo).convert('RGB'); Rn = Image.open(render).convert('RGB').resize(P.size)
W, H = P.size
px = lambda x: (x + OX - L) / (R - L) * W
py = lambda y: (T - y) / (T - B) * H
box = (int(px(x0)), int(py(y1)), int(px(x1)), int(py(y0)))
def grid(im):
    d = ImageDraw.Draw(im); step = 0.05
    k = int(x0 / step) - 1
    while k * step <= x1 + 1e-9:
        x = k * step; c = (255, 60, 60) if abs(x * 10 - round(x * 10)) < 1e-6 else (255, 160, 160)
        d.line([(px(x), py(y0)), (px(x), py(y1))], fill=c, width=1 if c[1] > 100 else 2)
        if c[1] < 100: d.text((px(x) + 3, py(y1) + 3), f'{x:.1f}', fill=(255, 40, 40))
        k += 1
    k = int(y0 / step)
    while k * step <= y1 + 1e-9:
        y = k * step; c = (40, 120, 255) if abs(y * 10 - round(y * 10)) < 1e-6 else (150, 190, 255)
        d.line([(px(x0), py(y)), (px(x1), py(y))], fill=c, width=1 if c[0] > 100 else 2)
        if c[0] < 100: d.text((px(x0) + 3, py(y) - 12), f'{y:.1f}', fill=(40, 90, 255))
        k += 1
    return im
edges = Rn.convert('L').filter(ImageFilter.FIND_EDGES).point(lambda v: 255 if v > 40 else 0)
ov = P.copy(); red = Image.new('RGB', P.size, (255, 0, 255)); ov.paste(red, mask=edges)
a, b, c = [grid(im).crop(box) for im in (P.copy(), Rn.copy(), ov)]
k = 900 / a.width
a, b, c = [im.resize((900, int(im.height * k))) for im in (a, b, c)]
w, h = a.size
sheet = Image.new('RGB', (w * 2 + 10, h * 2 + 10), (20, 20, 20))
sheet.paste(a, (0, 0)); sheet.paste(b, (w + 10, 0)); sheet.paste(c, (0, h + 10))
bl = Image.blend(a, b, 0.5); sheet.paste(bl, (w + 10, h + 10))
sheet.save(out, quality=90)
print(out, sheet.size)
