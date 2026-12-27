# 敵の絵の傷を直す：はぐれた切れはし・緑のにじみ・取り残した白・うすい桃色の点。元の絵は art-raw/moto-foe/ に残す
# 使い方: .venv/bin/python tools/foe_kizu.py （直したあと tools/webp.py を走らせる）
import os, shutil
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, KEEP = os.path.join(ROOT, "assets"), os.path.join(ROOT, "art-raw", "moto-foe")
os.makedirs(KEEP, exist_ok=True)
def yomu(n):
    p, k = os.path.join(SRC, f"foe_{n}.png"), os.path.join(KEEP, f"foe_{n}.png")
    if not os.path.exists(k): shutil.copy2(p, k)
    return np.array(Image.open(k).convert("RGBA"))
def kaku(n, a): Image.fromarray(a).save(os.path.join(SRC, f"foe_{n}.png")); print("直した", n, a.shape[1], "x", a.shape[0])
def parts(a):
    lab, k = nd.label(a[..., 3] > 40, structure=np.ones((3, 3)))
    return lab, nd.sum(a[..., 3] > 40, lab, range(1, k + 1))
def hagure(a, less, keep=lambda x, y, s: False):
    # いちばん大きい体から離れた、小さな切れはしを消す
    lab, sz = parts(a); big = int(np.argmax(sz)) + 1
    for i, s in enumerate(sz, 1):
        if i == big or s >= less: continue
        y, x = nd.center_of_mass(lab == i)
        if not keep(x, y, s): a[lab == i] = 0
    a[(a[..., 3] <= 40) & (nd.binary_dilation(lab == big, iterations=3) == 0) & (lab == 0)] = 0
    return a
def midori(a):
    # 緑のにじみを、灰色へもどす
    r, g, b = (a[..., i].astype(int) for i in range(3)); m = np.maximum(r, b)
    a[..., 1] = np.where(g > m, m, g).astype(np.uint8); return a

a = yomu("shiohami"); a = hagure(a, 200); a = midori(a)
ys, xs = np.where(a[..., 3] > 8); kaku("shiohami", a[max(0, ys.min() - 3):, :])
a = yomu("tsubute"); kaku("tsubute", hagure(midori(a), 400))
for n in ("kuzurenushi", "nekui", "izuminushi"): kaku(n, midori(yomu(n)))
# ウロヌシ：根のまわりに残った、うす緑のもやと白いふち。もやの色を種から広げて取り、となりの白も取る
a = yomu("uronushi"); r, g, b = (a[..., i].astype(int) for i in range(3)); L = np.minimum(np.minimum(r, g), b)
iro = (a[..., 3] > 0) & (g - r > 12) & (L > 110)
lab, k = nd.label(iro, structure=np.ones((3, 3))); ne = {lab[y, x] for y, x in ((470, 30), (490, 20), (480, 76), (476, 484), (480, 530), (436, 470), (548, 430))} - {0}
moya = nd.binary_dilation(np.isin(lab, list(ne)), iterations=1)
soto = np.zeros_like(moya); soto[425:, :62] = True; soto[425:505, 505:] = True; soto[455:500, 58:104] = True; soto[455:500, 460:512] = True; soto[400:446, 450:] = True; soto[536:, 330:470] = True
for _ in range(7): moya |= nd.binary_dilation(moya, iterations=1) & (L > 168) & soto
a[(moya & soto) | (nd.binary_dilation(moya & soto, iterations=1) & (L > 150))] = 0
yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]; q = (xx > 54) & (xx < 112) & (yy > 494) & (yy < 516) & (L > 104)   # もやの切り口を、まっすぐにしない
a[q, 3] = (a[q, 3] * np.clip((yy - 499 - 4 * np.sin(xx * 0.21) - 3 * np.sin(xx * 0.53)) / 13, 0, 1)[q]).astype(np.uint8)
kaku("uronushi", hagure(midori(a), 60))
a = yomu("kagenui"); r, g, b = (a[..., i].astype(int) for i in range(3)); m = (a[..., 3] > 0) & (g > r + 4) & (g > b - 8)
v = a[..., :3].mean(2); a[m, :3] = np.stack([v * 0.62 + 6, v * 0.45 + 2, v * 0.85 + 14], -1)[m].clip(0, 255).astype(np.uint8); kaku("kagenui", hagure(a, 12))
a = yomu("yobihami"); m = Image.new("L", (a.shape[1], a.shape[0]), 0)
ImageDraw.Draw(m).polygon([(80, 50), (93, 50), (93, 68), (89, 72), (89, 112), (102, 127), (91, 141), (80, 121)], fill=1); a[(np.array(m) > 0) & (a[..., :3].min(2) > 212)] = 0
kaku("yobihami", hagure(a, 12))
for n in ("hainushi", "hieiwa"):
    a = yomu(n); r, g, b = (a[..., i].astype(int) for i in range(3)); a[(r > g + 9) & (b > g + 6) & (r > 105) & (b > 100)] = 0
    kaku(n, hagure(a, 26))
a = yomu("yugehami"); r, g, b = (a[..., i].astype(int) for i in range(3)); m = (r > g + 5) & (b > g + 3); a[m, 0] = a[m, 1]; a[m, 2] = np.minimum(255, g[m] + 6); kaku("yugehami", a)
