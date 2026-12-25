# 立体の絵を、ドット絵にする。 python tools/hari/dot.py 入れ物 名前 [--write 絵の名]
import sys
import cv2
import numpy as np
from PIL import Image

S, WHO = sys.argv[1], sys.argv[2]
N = 3  # 1ドット＝もとの絵の3点


def load(p):
    return np.asarray(Image.open(p).convert("RGBA")).astype(np.float32)


def down(a, k):
    h, w = a.shape[0] // k, a.shape[1] // k
    return a[: h * k, : w * k].reshape(h, k, w, k, -1).mean((1, 3))


a, n = load(f"{S}/{WHO}.png"), load(f"{S}/{WHO}_n.png")
al = a[..., 3:] / 255
c = down(np.concatenate([a[..., :3] * al, al], -1), N)
al = c[..., 3]
m = al > 0.45
rgb = c[..., :3] / np.maximum(al, 0.05)[..., None]
# 明暗を立て、色を少し濃く
y = rgb @ np.array([0.3, 0.59, 0.11], np.float32)
soft = cv2.bilateralFilter(rgb.astype(np.float32), 5, 26, 2.2)
rgb = soft + (rgb - cv2.GaussianBlur(rgb, (0, 0), 1.6)) * 0.85
u = np.clip(rgb / 255, 0, 1)
u = u * 0.35 + (u * u * (3 - 2 * u)) * 0.65
rgb = u * 255
g = (rgb @ np.array([0.3, 0.59, 0.11], np.float32))[..., None]
rgb = np.clip(g + (rgb - g) * 1.22, 0, 255)
# 中の線：面の向きが急に変わる所を暗く
q = down(n[..., :3] * (n[..., 3:] / 255), N)
e = np.zeros(m.shape, np.float32)
for ax in (0, 1):
    d = np.abs(np.diff(q, axis=ax)).sum(-1)
    p = np.zeros(m.shape, np.float32)
    if ax == 0:
        p[1:] = d
    else:
        p[:, 1:] = d
    e = np.maximum(e, p)
line = np.clip((e - 105) / 130, 0, 1) * 0.5
rgb *= 1 - line[..., None]
# 色数をしぼる
lab = cv2.cvtColor((rgb / 255).astype(np.float32), cv2.COLOR_RGB2LAB)
pts = lab[m].reshape(-1, 3).astype(np.float32)
cv2.setRNGSeed(3)
_, idx, cen = cv2.kmeans(pts, 44, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 40, 0.3), 2, cv2.KMEANS_PP_CENTERS)
lab[m] = cen[idx[:, 0]]
rgb = np.clip(cv2.cvtColor(lab, cv2.COLOR_LAB2RGB) * 255, 0, 255)
num, lb, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=8)
for i in range(1, num):
    if st[i, 4] < 7:
        m[lb == i] = False
pad = 2
out = np.zeros((m.shape[0] + pad * 2, m.shape[1] + pad * 2, 4), np.uint8)
mm = np.pad(m, pad)
out[mm, 3] = 255
out[mm, :3] = rgb[m].astype(np.uint8)
ring = cv2.dilate(mm.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_CROSS, (3, 3))) > 0
out[ring & ~mm] = (20, 22, 38, 255)
ys, xs = np.where(out[..., 3] > 0)
if "--box" in sys.argv:  # 2枚の絵の枠をそろえる時
    x0, y0, x1, y1 = (int(v) for v in sys.argv[sys.argv.index("--box") + 1].split(","))
else:
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
print(WHO, "枠", f"{x0},{y0},{x1},{y1}", "ドット", x1 - x0, "x", y1 - y0)
out = out[y0:y1, x0:x1].repeat(N, 0).repeat(N, 1)
Image.fromarray(out).save(f"{S}/{WHO}_dot.png")
if "--write" in sys.argv:
    Image.fromarray(out).save(f"assets/{sys.argv[sys.argv.index('--write') + 1]}.png", optimize=True)
