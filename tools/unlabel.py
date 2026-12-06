# 絵の地面に入ってしまった白い字（「25%」など）を、すぐ下の地面で塗りつぶす。
# 使い方: python tools/unlabel.py 入力.jpg 出力.jpg [上のy 下のy]   （y は 768 高の絵での目安。既定 578〜616）
import sys
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
y0, y1 = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (578, 616)
a = np.asarray(Image.open(src).convert("RGB")).copy()
H, W = a.shape[:2]
y0, y1 = y0 * H // 768, y1 * H // 768
ys, xs = np.nonzero(a[y0:y1].astype(int).min(axis=2) > 170)
groups = []
for x in sorted(set(xs.tolist())):
    if groups and x - groups[-1][1] < 30:
        groups[-1][1] = x
    else:
        groups.append([x, x])
groups = [g for g in groups if g[1] - g[0] >= 20]  # 花などの小さな白い点は残す
if groups:
    sel = np.isin(xs, [x for g in groups for x in range(g[0], g[1] + 1)])
    ya, yb = ys[sel].min() + y0 - 4, ys[sel].max() + y0 + 5
    h = yb - ya
    for xa, xb in groups:
        xa, xb = max(0, xa - 6), min(W, xb + 7)
        a[ya:yb, xa:xb] = a[yb + 3 : yb + 3 + h, xa:xb]
print(dst, "消した字:", len(groups), groups)
Image.fromarray(a).save(dst, quality=95)
