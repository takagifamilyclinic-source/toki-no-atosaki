# 夜の日の円から月の模様を消して、芯が白く縁が赤い「日」に塗り直す
import sys
import numpy as np
from PIL import Image, ImageFilter

def sunify(src, dst, box, th=98, guard=None):
    im = Image.open(src).convert("RGB")
    a = np.asarray(im).astype(np.float32)
    H, W, _ = a.shape
    lum = a[..., 0] * 0.5 + a[..., 1] * 0.4 + a[..., 2] * 0.1
    x0, y0, x1, y1 = box
    sub = lum[y0:y1, x0:x1]
    warm = (a[y0:y1, x0:x1, 0] - a[y0:y1, x0:x1, 2]) > 40
    m = (sub > 120) & warm
    cols = np.where(m.sum(0) > 3)[0]
    rows = np.where(m.sum(1) > 3)[0]
    cx = x0 + (cols[0] + cols[-1]) / 2
    r = (cols[-1] - cols[0]) / 2
    cy = y0 + rows[0] + r
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / r
    # 円の中の色：芯は白、外へ向かって金、縁は赤み
    t = np.clip(d, 0, 1)
    stops = [(0.0, (255, 252, 236)), (0.45, (255, 236, 170)), (0.8, (255, 196, 92)), (1.0, (236, 120, 44))]
    g = np.zeros_like(a)
    for k in range(3):
        g[..., k] = np.interp(t, [s[0] for s in stops], [s[1][k] for s in stops])
    # 前に立つ人影（暗い所）は残す。円の外は塗らない。水平線より下も塗らない
    horizon = y0 + rows[-1]
    keep = np.clip((lum - th) / 34, 0, 1)
    if guard:  # 明るい色の服の人影がいる所だけ、残す基準をきびしくする
        gx0, gy0, gx1, gy1, gth = guard
        keep[gy0:gy1, gx0:gx1] = np.clip((lum[gy0:gy1, gx0:gx1] - gth) / 20, 0, 1)
    warm_all = np.clip((a[..., 0] - a[..., 2] - 20) / 30, 0, 1)
    inside = np.clip((1.0 - d) / 0.02, 0, 1)
    above = np.clip((horizon - yy) / 3 + 1, 0, 1)
    al = keep * warm_all * inside * above
    al = np.asarray(Image.fromarray((al * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
    out = a * (1 - al[..., None]) + g * al[..., None]
    # 円の外の光の輪。月のやわらかい暈でなく、縁から強く燃える光
    halo = np.clip(1 - (d - 1) / 0.75, 0, 1) ** 2.4 * (d >= 0.97) * above
    figure = np.clip((lum - 20) / 60, 0.25, 1)
    if guard:
        halo[gy0:gy1, gx0:gx1] *= np.clip((lum[gy0:gy1, gx0:gx1] - 42) / 20, 0, 1)
    for k, c in enumerate((255, 150, 60)):
        out[..., k] += c * 0.55 * halo * figure
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(dst, quality=90)
    print(src, "cx=%d cy=%d r=%d" % (cx, cy, r))

if __name__ == "__main__":
    b = [int(v) for v in sys.argv[3:7]]
    g = [int(v) for v in sys.argv[8:13]] or None
    sunify(sys.argv[1], sys.argv[2], b, int(sys.argv[7]), g)
