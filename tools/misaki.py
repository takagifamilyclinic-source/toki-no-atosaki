# 港の絵4枚の、左の岬（赤い屋根の村）が縦に薄れて切れていた所を、岬の先として終わらせる。
#   python tools/misaki.py 出力先 [--write]
import sys, os
import numpy as np, cv2
from PIL import Image, ImageDraw

W0, H0 = 1612, 900
load = lambda p: np.asarray(Image.open(p).convert("RGB")).astype(float)
L = np.asarray(Image.open("art-raw/bgx_port1.jpg").convert("RGB").resize((W0, H0), Image.LANCZOS)).astype(float)
now = load("art-raw/bg_port_now_mae.jpg")


def fit(src, a, b):
    out = src.copy()
    for c in range(3):
        k, d = np.polyfit(a[..., c].ravel(), b[..., c].ravel(), 1)
        out[..., c] = src[..., c] * k + d
    return np.clip(out, 0, 255)


L = fit(L, L[170:470, 1280:1430], now[170:470, 1280:1430])
X0, X1, Y0, Y1 = 1440, 1720, 160, 470
smooth = lambda u: np.clip(u, 0, 1) ** 2 * (3 - 2 * np.clip(u, 0, 1))
# 岬の層（色と、ある・なし）。L の座標で組む
P, M = np.zeros((H0, 1800, 3)), np.zeros((H0, 1800), bool)
# 1. 遠い山：稜線を右へ下ろし、右の絵の低い山へつなぐ
ridge = {}
for x in range(1290, 1740):
    # 左の絵の稜線（x<=1540）→ 1690 で水平線へ
    xx = min(x, 1458)  # この先は、糸杉と木がかぶる
    lum = L[240:376, xx - 2: xx + 3].mean((1, 2))
    drop = [lum[i - 6: i].mean() - lum[i + 1: i + 7].mean() for i in range(6, 128 if xx < 1380 else 60)]
    ridge[x] = 246 + int(np.argmax(drop))
for x in range(1294, 1456):  # 1列だけの読みちがいを、となりでならす
    ridge[x] = int(np.median([ridge[i] for i in range(x - 4, x + 5)]))
for x in range(1458, 1740):  # 1486 から先は、いまの絵と同じ高さの平らな峰
    ridge[x] = int(np.interp(x, [1457, 1486], [ridge[1457], 279]))
base = np.array([ridge[x] for x in range(1430, 1740)], float)
u = smooth((np.arange(1430, 1740) - 1505) / 168.0)
top = np.round((base * (1 - u) + 374 * u) / 2) * 2
for i, x in enumerate(range(1430, 1740)):
    y0 = int(top[i])
    sx = int(1322 + abs((x - 1440) % 100 - 50)) // 2 * 2  # 山の肌は、同じ山の、木のかからない所から
    for y in range(y0, 376):
        sy = int(ridge[sx] + 8 + min(22, (y - y0) * 0.5)) // 2 * 2
        P[y, x] = L[sy, sx]
        M[y, x] = True
# 2. 村：木・家・地面（1542 まで）
sil = Image.new("L", (1800, H0), 0)
d = ImageDraw.Draw(sil)
d.polygon([(1380, 410), (1380, 330), (1388, 322), (1410, 316), (1436, 326), (1440, 330), (1452, 326), (1464, 328), (1464, 300), (1472, 278), (1476, 278), (1486, 312), (1486, 326), (1494, 316), (1504, 312), (1514, 326), (1518, 338), (1526, 332), (1541, 344), (1541, 436), (1474, 436), (1474, 410)], fill=255)
sil = np.asarray(sil) > 0
hillc = np.median(P[330:372, 1450:1540].reshape(-1, 3), 0)
lab = L[:, : W0]
warm = (np.abs(lab - hillc).sum(-1) > 26)
v = np.zeros((H0, 1800), bool)
v[:, :W0] = warm & sil[:, :W0]
v[392:, :] &= True
sea = np.zeros((H0, 1800), bool)
sea[:, :W0] = (lab[..., 2] - lab[..., 0] > 34) & (np.arange(H0)[:, None] > 398)
v &= ~sea
v = cv2.morphologyEx(v.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5))) > 0
P[:, :W0][v[:, :W0]] = L[v[:, :W0]]
M |= v
# 3. 岬の先：左はしの地面を、左右に写して置く
def flip_in(x0, x1, y0, y1, to, dy, rule):
    s = L[y0:y1, x0:x1][:, ::-1]
    m = rule(s)
    h, w = m.shape
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5))) > 0
    t = M[y0 + dy: y1 + dy, to: to + w]
    P[y0 + dy: y1 + dy, to: to + w][m] = s[m]
    t |= m
ground = lambda s: (s[..., 2] - s[..., 0]) < 22
flip_in(1284, 1350, 378, 410, 1541, 6, ground)      # 地面の先
flip_in(1474, 1500, 408, 436, 1541, 0, ground)      # 岩の先
flip_in(1392, 1442, 346, 368, 1540, 24, lambda s: (s[..., 1] > s[..., 2] - 6) & (s.mean(-1) < 175))  # 根もとの茂み
flip_in(1386, 1436, 314, 372, 1534, 20, lambda s: (s[..., 1] > s[..., 2]) & (np.abs(s - hillc).sum(-1) > 30))  # 丸い木を、家の右へ
out_dir, write = sys.argv[1], "--write" in sys.argv
for n in ("port_now", "port_now_pile", "port_oya", "port_now_dawn"):
    A = load(f"art-raw/bg_{n}_mae.jpg")
    B = A.copy()
    dawn = n.endswith("dawn")
    PP = P
    if dawn:
        # 朝の絵は、下ほど濃いもやがかかる。陸の点だけで、行ごとに色の移しかたを求める
        PP = P.copy()
        xs = np.arange(1296, 1428)
        rx = np.array([ridge[x] for x in xs])
        for y in range(230, 440):
            yy = int(np.clip(y, 322, 392))
            rows = np.arange(yy - 12, yy + 13)
            ok = rows[:, None] > rx[None, :] + 3
            g = now[yy - 12: yy + 13, 1296:1428].mean(-1)[ok]
            for c in range(3):
                k, e = np.polyfit(g, A[yy - 12: yy + 13, 1296:1428, c][ok], 1)
                own = P[y, :, c] - P[y].mean(-1)
                PP[y, :, c] = np.clip(P[y].mean(-1) * k + e + own * 0.4, 0, 255)
    # 空：薄れた木と山の跡を消す（まわりの空からなめらかに埋める）
    hole = np.zeros(A.shape[:2], np.uint8)
    hole[236:376, 1500:1640] = 255
    pic = np.uint8(np.clip(A, 0, 255))
    small = cv2.resize(pic, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
    hs = cv2.resize(hole, (small.shape[1], small.shape[0]), interpolation=cv2.INTER_NEAREST)
    # 下と左は山なので、空の色だけから埋める：上のふちと右のふちを使う
    ys, xs = np.where(hs > 0)
    f = small.astype(float)
    ty, rx = ys.min() - 1, xs.max() + 1
    for y, x in zip(ys, xs):
        a, b = y - ty, rx - x
        f[y, x] = (small[ty, x] / a + small[y, rx] / b) / (1 / a + 1 / b)
    f = cv2.resize(cv2.GaussianBlur(f, (5, 5), 0), (A.shape[1], A.shape[0]), interpolation=cv2.INTER_LINEAR)
    X, Y = np.meshgrid(np.arange(A.shape[1]), np.arange(H0))
    hill_top = np.full(A.shape[1], 9999.0)
    hill_top[1430:1740] = top
    above = (hole > 0) & (Y < hill_top[None, :])
    g = smooth((X - 1500) / 30.0)[..., None]
    B[above] = (f * g + B * (1 - g))[above]
    # 縁のなじませ
    # 海：薄れた家の写りこみは、そのまま
    m = np.zeros(A.shape[:2], bool)
    m[:, :1800] = M
    m &= (X >= 1492) & (Y >= 230)
    # 遠い山は、右の絵の山（1640 から先）へ溶かす
    q = 1 - smooth((X - 1600) / 60.0)
    q = np.where(Y > 377, 1.0, q) * smooth((X - 1492) / 36.0)  # 左は、いまの絵のまま
    q = q[..., None]
    full = np.zeros_like(A)
    full[:, :1800] = PP
    B[m] = (full * q + B * (1 - q))[m]
    im = Image.fromarray(np.uint8(np.clip(B, 0, 255)))
    im.save(os.path.join(out_dir, "m_" + n + ".png"))
    if write:
        im.save(f"assets/bg_{n}.jpg", quality=88)
        print(n, os.path.getsize(f"assets/bg_{n}.jpg") // 1024, "KB")
