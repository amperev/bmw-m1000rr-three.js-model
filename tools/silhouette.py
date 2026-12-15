"""Silhouette diff: press photo (white background) vs model mask (capture.js mask), same framing.
red = photo only (model is missing material), blue = model only (model too big), grey = both.
usage: python3 silhouette.py photo.jpg mask-right.png out.png [x0 x1 y0 y1] ; prints per-region pixel counts"""
import sys
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
L, R, T, B, OX = -1.222, 1.287, 1.470, -0.304, -0.72
ph = Image.open(sys.argv[1]).convert('L'); mk = Image.open(sys.argv[2]).convert('L').resize(ph.size)
W, H = ph.size
p = np.array(ph.filter(ImageFilter.MedianFilter(3))) < 238          # photo silhouette (bike + shadow)
m = np.array(mk) < 128
# drop the floor shadow band of the photo: rows below the tyre contact line
gy = int((T - 0.004) / (T - B) * H); p[gy:, :] = False
out = np.zeros((H, W, 3), np.uint8) + 255
out[p & m] = (150, 150, 150); out[p & ~m] = (230, 30, 30); out[~p & m] = (30, 90, 230)
im = Image.fromarray(out); d = ImageDraw.Draw(im)
px = lambda x: (x + OX - L) / (R - L) * W
py = lambda y: (T - y) / (T - B) * H
for i in range(-9, 40):
    x = i * 0.05; d.line([(px(x), 0), (px(x), H)], fill=(255, 200, 200) if i % 2 else (255, 120, 120))
    if i % 2 == 0: d.text((px(x) + 2, 2), f'{x:.1f}', fill=(200, 0, 0))
for i in range(0, 28):
    y = i * 0.05; d.line([(0, py(y)), (W, py(y))], fill=(200, 210, 255) if i % 2 else (120, 150, 255))
    if i % 2 == 0: d.text((2, py(y) - 11), f'{y:.1f}', fill=(0, 0, 200))
if len(sys.argv) > 7:
    x0, x1, y0, y1 = map(float, sys.argv[4:8]); im = im.crop((int(px(x0)), int(py(y1)), int(px(x1)), int(py(y0))))
im.save(sys.argv[3])
iou = (p & m).sum() / max(1, (p | m).sum())
print(f'IoU {iou:.3f}  photo-only {int((p & ~m).sum())}px  model-only {int((~p & m).sum())}px')
