"""Where did a geometry change move the silhouette IoU? Compares two masks (same P90572599 framing) against
the photo in 5 cm cells and prints the cells that got worse / better (bike-local metres, cell top-left).
usage: python3 tools/mask_diff.py photo.jpg mask-before.png mask-after.png"""
import sys
from PIL import Image
import numpy as np
L, R, T, B, OX = -1.222, 1.287, 1.470, -0.304, -0.72
a = np.array(Image.open(sys.argv[2]).convert('L')) < 128
b = np.array(Image.open(sys.argv[3]).convert('L')) < 128
ph = Image.open(sys.argv[1]).convert('L').resize((a.shape[1], a.shape[0]))
p = np.array(ph) < 238; H, W = a.shape; p[int((T - 0.004) / (T - B) * H):, :] = False
iou = lambda m: (p & m).sum() / (p | m).sum()
print(f'IoU before {iou(a):.4f}  after {iou(b):.4f}')
s, res = int(W / (R - L) * 0.05), []
for gx in range(0, W, s):
    for gy in range(0, H, s):
        sl = (slice(gy, gy + s), slice(gx, gx + s))
        d = (int((p[sl] & b[sl]).sum()) - int((p[sl] | b[sl]).sum())) - (int((p[sl] & a[sl]).sum()) - int((p[sl] | a[sl]).sum()))
        if d: res.append((d, round(gx / W * (R - L) + L - OX, 2), round(T - gy / H * (T - B), 2)))
res.sort(); print('worse ', res[:8]); print('better', res[-5:][::-1])
