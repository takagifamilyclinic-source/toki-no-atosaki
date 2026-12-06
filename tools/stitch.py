# 背景をつくる。1枚なら 1600x900 に整えるだけ。2枚以上なら 120 重ねて、なめらかにつなぐ。
# 使い方: python tools/stitch.py 出力.jpg 入力1.jpg [入力2.jpg ...]
import sys
import numpy as np
from PIL import Image

W, H, LAP = 1600, 900, 120


def fit(path):
    im = Image.open(path).convert("RGB")
    r = W / H
    w, h = im.size
    if w / h > r:
        nw = round(h * r)
        im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = round(w / r)
        im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    return np.asarray(im.resize((W, H), Image.LANCZOS), dtype=np.float32)


out, paths = sys.argv[1], sys.argv[2:]
acc = fit(paths[0])
for p in paths[1:]:
    nxt = fit(p)
    # つなぎ目の色をそろえる（右はしの帯と、次の絵の左はしの帯の平均を合わせる）
    a = acc[:, -LAP:, :].mean(axis=(0, 1))
    b = nxt[:, :LAP, :].mean(axis=(0, 1))
    gain = np.clip(a / np.maximum(b, 1), 0.85, 1.18)
    ramp = np.linspace(1, 0, W)[None, :, None] ** 2  # 左ほど強く合わせ、右へ行くほど元の色
    nxt = np.clip(nxt * (1 + (gain - 1) * ramp), 0, 255)
    t = np.linspace(0, 1, LAP)[None, :, None]
    blend = acc[:, -LAP:, :] * (1 - t) + nxt[:, :LAP, :] * t
    acc = np.concatenate([acc[:, :-LAP, :], blend, nxt[:, LAP:, :]], axis=1)
Image.fromarray(acc.astype(np.uint8)).save(out, quality=84, optimize=True)
print(out, acc.shape[1], "x", acc.shape[0])
