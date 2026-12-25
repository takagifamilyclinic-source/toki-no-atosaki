# 丘の絵（bg_hill_now）の、灯台の左にあったかすみを無くす。
# 左の絵の岬と斜面を、灯台の裏へ下りる形にして、そのままつなぐ。 python tools/oka.py 出力.png
import sys
import numpy as np
from PIL import Image, ImageDraw

W0, H0, OFF = 1612, 900, 1234
rng = np.random.default_rng(3)
load = lambda p: np.asarray(Image.open(p).convert("RGB").resize((W0, H0), Image.LANCZOS)).astype(float)
L, R = load("art-raw/bgx_hill1.jpg"), load("art-raw/bgx_hill2.jpg")
A = np.asarray(Image.open("art-raw/bg_hill_now_mae.jpg").convert("RGB")).astype(float)


def fit(src, ref_src, ref_dst):
    # いまの絵の色へ寄せる（色ごとの1次式）
    out = src.copy()
    for c in range(3):
        k, b = np.polyfit(ref_src[..., c].ravel(), ref_dst[..., c].ravel(), 1)
        out[..., c] = src[..., c] * k + b
        print("色", c, round(k, 3), round(b, 1))
    return np.clip(out, 0, 255)


L = fit(L, L[100:860:5, 200:1000:5], A[100:860:5, 200:1000:5])
R = fit(R, R[60:860:5, 420:1500:5], A[60:860:5, OFF + 420:OFF + 1500:5])
smooth = lambda u: np.clip(u, 0, 1) ** 2 * (3 - 2 * np.clip(u, 0, 1))
hill = lambda p: (np.maximum(p[..., 0], p[..., 1]) - p[..., 2]) > 6

# 岬の稜線：列ごとに、上から見て緑・茶が続きはじめる所
h = hill(L)
sky = np.full(W0, H0)
for x in range(1100, W0):
    run = 0
    for y in range(90, 420):
        run = run + 1 if h[y, x] else 0
        if run >= 6:
            sky[x] = y - 5
            break
# 灯台へ近づくほど、下へ。地面の近くは動かさない
X, Y = np.meshgrid(np.arange(W0), np.arange(H0))
s = smooth((X - 1300) / 300.0)
D = 104 * s
src = Y.astype(float)
for _ in range(12):
    src = Y - D * (1 - smooth((src - 330) / 190.0))
fade = lambda x0, x1: smooth((X - x0) / float(x1 - x0))[..., None]
yi = np.clip(np.round(src / 2) * 2, 0, H0 - 1).astype(int)
Lw = L[yi, X]
skyw = np.array([sky[x] + 104 * smooth((x - 1300) / 300.0) for x in range(W0)])

out = A.copy()
# 空と海：1234〜1330 で左から右へ溶かし、その先は右の絵だけ
xs = np.arange(OFF, W0)
k = smooth((xs - OFF) / 90.0)[None, :, None]
out[:, OFF:W0] = L[:, OFF:W0] * (1 - k) + R[:, : W0 - OFF] * k
q = fade(1080, OFF)
out[:, :OFF] = (out[:, :W0] * (1 - q) + L * q)[:, :OFF]
q = fade(1540, W0 - 2)  # 右はしは、いまの絵の色へもどす
out[:, 1540:W0] = (out[:, :W0] * (1 - q) + A[:, :W0] * q)[:, 1540:]
# 岬と斜面
m = (Y >= np.round(skyw[None, :] / 2) * 2) & (X >= OFF)
out[:, :W0][m] = Lw[m]
# 右の絵の地面：草のふちをそのまま使い、左はしは、いちばん色の近い道すじで切りかえる
Rr = np.zeros_like(L)
Rr[:, OFF:W0] = R[:, : W0 - OFF]
gR = np.zeros((H0, W0), bool)
gR[:, OFF:W0] = hill(R[:, : W0 - OFF])
gR[:440] = False
for x in range(OFF, W0):
    ys = np.where(gR[440:, x])[0]
    if len(ys):
        gR[440 + ys[0]:, x] = True
y0, xa, xb = 440, 1440, 1560
cost = np.abs(Lw[y0:, xa:xb] - Rr[y0:, xa:xb]).sum(-1)
acc = cost.copy()
back = np.zeros_like(acc, int)
for i in range(1, acc.shape[0]):
    p = np.pad(acc[i - 1], 2, constant_values=1e9)
    st = np.stack([p[j: j + acc.shape[1]] for j in range(5)])
    back[i] = st.argmin(0) - 2
    acc[i] += st.min(0)
j = int(acc[-1].argmin())
seam = np.zeros(acc.shape[0], int)
for i in range(acc.shape[0] - 1, -1, -1):
    seam[i] = j + xa
    j = int(np.clip(j + back[i][j], 0, acc.shape[1] - 1))
for i in range(acc.shape[0]):
    y = y0 + i
    e = seam[i] + rng.integers(-3, 4)
    q = (np.arange(W0) >= e) & gR[y]
    out[y, :W0][q] = Rr[y][q]
# 灯台：形で切り抜く
T = Image.new("L", (W0, H0), 0)
poly = [(425, 48), (432, 62), (448, 80), (466, 96), (466, 104), (462, 108), (462, 138), (476, 150), (492, 150), (492, 178), (488, 186), (488, 196), (480, 206), (484, 300), (494, 400), (498, 500), (505, 560), (350, 560), (352, 508), (357, 400), (362, 300), (368, 206), (358, 194), (354, 184), (354, 150), (366, 150), (384, 138), (384, 108), (382, 104), (382, 96), (398, 80), (414, 62), (420, 48)]
ImageDraw.Draw(T).polygon(poly, fill=255)
T = np.asarray(T) > 0
full = np.zeros((H0, A.shape[1]), bool)
full[:, OFF: OFF + W0] = T[:, : A.shape[1] - OFF]
out[full] = A[full]
out[:, W0:] = A[:, W0:]
im = Image.fromarray(np.uint8(np.clip(out, 0, 255)))
im.save(sys.argv[1])
print(im.size, "稜線", skyw[[1250, 1300, 1400, 1500, 1590]].round())
