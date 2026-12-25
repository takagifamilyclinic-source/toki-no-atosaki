# 終章の夜・朝の背景を、今ある背景から作る（新しい絵は使わない）。
#   python tools/yoru.py 出力先 名前… [--write]    名前＝hill_yoru port_yoru home_yoru lhtop_yoru lhtop_akari kane_x_umi kane_x_yoru kane_x_asa port_x kuchi_naka
import os, sys
import cv2
import numpy as np
from PIL import Image

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
load = lambda n: np.asarray(Image.open(f"assets/{n}.jpg").convert("RGB")).astype(np.float32)
smooth = lambda u: np.clip(u, 0, 1) ** 2 * (3 - 2 * np.clip(u, 0, 1))
lum = lambda a: a @ np.array([0.3, 0.59, 0.11], np.float32)
_sky = None


def stars(w, h, top=(7, 11, 30), low=(24, 38, 78)):
    # 「はじまりの渚」の夜空から、海の灯と岩を消した星空。w は 1600 より広くてもよい（左右に写して続ける）
    global _sky
    if _sky is None:
        a = load("bg_nagisa_taiko_yoru")[:446].copy()
        X = np.arange(1600)
        k = (smooth((X - 372) / 40.0) * (1 - smooth((X - 588) / 40.0)))[None, :, None]
        a = a * (1 - k) + np.roll(a, -236, 1) * k  # 海の灯
        k = smooth((X - 1170) / 80.0)[None, :, None]
        a = a * (1 - k) + np.roll(a, 575, 1) * k  # 岩（左の星空を、ずらして置く）
        n = 170
        k = smooth(np.arange(n) / n)[None, :, None]
        b = a[:, :-n].copy()
        b[:, :n] = a[:, -n:] * (1 - k) + a[:, :n] * k
        _sky = b
    a = _sky
    n = 220  # つなぎ目は、この幅で溶かす
    while a.shape[1] < w:
        b = np.roll(_sky, 610 + a.shape[1] // 9, 1)
        k = smooth(np.arange(n) / n)[None, :, None]
        a = np.concatenate([a[:, :-n], np.maximum(a[:, -n:] * (1 - k), b[:, :n] * k) * 0.55 + (a[:, -n:] * (1 - k) + b[:, :n] * k) * 0.45, b[:, n:]], 1)
    a = a[:, :w]
    if h > a.shape[0]:
        a = np.concatenate([a, np.repeat(a[-1:], h - a.shape[0], 0)], 0)
    a = a[:h].copy()
    # 地の色だけ、上から下への色へ置きかえる（星と天の川の明るさは残す）
    y = np.linspace(0, 1, h)[:, None, None]
    base = cv2.GaussianBlur(a, (0, 0), 40)
    want = np.array(top, np.float32) * (1 - y) + np.array(low, np.float32) * y
    return np.clip(want + (a - base) * 1.15 + (base - base.mean((0, 1))) * 0.35, 0, 255)


def poly(shape, pts):
    m = np.zeros(shape[:2], np.uint8)
    cv2.fillPoly(m, [np.array(pts, np.int32)], 1)
    return m > 0


def sky_mask(a, low, pale=150):
    # 上のふちとつながった、青く明るい所
    b = cv2.medianBlur(a.astype(np.uint8), 5).astype(np.float32)
    ok = (b[..., 2] > pale) & (b[..., 2] - b[..., 0] > 4) & (np.abs(cv2.Laplacian(lum(b), cv2.CV_32F, ksize=3)) < 60)
    ok[low:] = False
    ok = cv2.morphologyEx(ok.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab = cv2.connectedComponents(ok, connectivity=4)
    keep = np.unique(lab[0][lab[0] > 0])
    m = np.isin(lab, keep) & (ok > 0)
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    g = cv2.dilate(m, np.ones((5, 5), np.uint8))  # 物の輪郭に残る、明るい点まで空にする（暗い点は残す）
    return (m > 0) | ((g > 0) & (lum(b) > 118) & (np.arange(a.shape[0])[:, None] < low))


def night(a, dark=(5, 8, 24), mid=(34, 48, 96), high=(120, 146, 206), gam=1.15, keep=0.3):
    # 明るさを3つの夜の色に置きかえ、もとの色みを少しだけ残す
    y = (lum(a) / 255) ** gam
    d, m, h = (np.array(c, np.float32) for c in (dark, mid, high))
    u = y[..., None]
    g = np.where(u < 0.5, d + (m - d) * (u / 0.5), m + (h - m) * ((u - 0.5) / 0.5))
    own = a - lum(a)[..., None]
    return np.clip(g + own * keep * (0.35 + 0.65 * u), 0, 255)


def glow(a, x, y, r, col, k, ry=None):
    # 灯のまわりの明るみ（足し算）。もとの絵の明るさで、当たりかたを変える
    H, W = a.shape[:2]
    ry = ry or r
    x0, x1, y0, y1 = max(0, int(x - r)), min(W, int(x + r) + 1), max(0, int(y - ry)), min(H, int(y + ry) + 1)
    if x0 >= x1 or y0 >= y1:
        return
    X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
    q = np.clip(1 - np.sqrt(((X - x) / r) ** 2 + ((Y - y) / ry) ** 2), 0, 1) ** 2
    a[y0:y1, x0:x1] = np.clip(a[y0:y1, x0:x1] + q[..., None] * np.array(col, np.float32) * k, 0, 255)


def lit(a, day, x, y, r, col, k, ry=None):
    # 灯に照らされた所：昼の絵の色を、灯の色でよみがえらせる
    H, W = a.shape[:2]
    ry = ry or r
    x0, x1, y0, y1 = max(0, int(x - r)), min(W, int(x + r) + 1), max(0, int(y - ry)), min(H, int(y + ry) + 1)
    X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
    q = (np.clip(1 - np.sqrt(((X - x) / r) ** 2 + ((Y - y) / ry) ** 2), 0, 1) ** 1.35)[..., None] * k
    d = day[y0:y1, x0:x1] * np.array(col, np.float32) / 255
    a[y0:y1, x0:x1] = np.clip(a[y0:y1, x0:x1] + d * q, 0, 255)


def pane(a, day, box, col=(255, 184, 88), thr=112, k=1.0):
    # 窓：枠の中の、昼に暗かったガラスだけを灯の色にする
    x0, y0, x1, y1 = box
    y = lum(day[y0:y1, x0:x1])
    m = (y < thr).astype(np.float32)
    m = cv2.GaussianBlur(m, (3, 3), 0)[..., None] * k
    g = np.linspace(1.08, 0.8, y1 - y0)[:, None, None]
    a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - m) + np.clip(np.array(col, np.float32) * g, 0, 255) * m


WARM = (255, 170, 84)


def hill_yoru(kuchi=True):
    d = load("bg_hill_now")
    H, W = d.shape[:2]
    m = sky_mask(d, 239)
    a = night(d, mid=(24, 36, 74), high=(96, 122, 184), gam=1.3, keep=0.24)
    s = stars(W, 446)
    s = cv2.resize(s, (W, 300), interpolation=cv2.INTER_AREA)[:H]
    # 海：水平線のそばだけ、ほんのり明るい
    X, Y = np.meshgrid(np.arange(W), np.arange(H))
    q = cv2.GaussianBlur(m.astype(np.float32), (3, 3), 0)[..., None]
    a[:300] = a[:300] * (1 - q[:300]) + s * q[:300]
    if not kuchi:
        return a
    # 地下の口：芯の火の赤い明かりが、石段をのぼってくる
    lit(a, d, 1846, 640, 250, (255, 110, 70), 0.75, 190)
    glow(a, 1846, 590, 150, (255, 88, 46), 0.62, 120)
    x0, x1, y0, y1 = 1806, 1886, 516, 654
    c = d[y0:y1, x0:x1]
    t = np.linspace(0, 1, y1 - y0)[:, None, None]
    u = np.abs(np.linspace(-1, 1, x1 - x0))[None, :, None]
    dark = np.clip(1.15 - 1.5 * t, 0, 1) * (1 - 0.55 * u)
    base = night(c, dark=(8, 5, 12), mid=(40, 18, 26), high=(120, 60, 60), gam=1.2, keep=0.3)
    red = c / 255 * np.array([255, 104, 58]) * (0.12 + 1.15 * t ** 1.7) + np.array([120, 26, 8]) * t ** 3 * 0.55
    hole = poly(d.shape, [(1810, 652), (1812, 540), (1818, 524), (1874, 524), (1880, 540), (1882, 652)])[y0:y1, x0:x1]
    hole = cv2.GaussianBlur(hole.astype(np.float32), (3, 3), 0)[..., None]
    v = np.clip((base * (1 - dark * 0.6) + red), 0, 255)
    a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - hole) + v * hole
    return a


def port_yoru(name="bg_port_now_pile", lights=True):
    d = load(name)
    H, W = d.shape[:2]
    m = sky_mask(d, 380)
    # 坂の上の、うすい色の家と木は、空にしない
    far = poly(d.shape, [(552, 152), (554, 146), (572, 146), (572, 184), (618, 146), (640, 160), (716, 158), (722, 176), (722, 300), (548, 300), (548, 190), (553, 186)])
    far |= poly(d.shape, [(700, 160), (704, 140), (711, 134), (716, 158), (728, 164), (748, 172), (764, 186), (764, 300), (716, 300)])
    m[far] = False
    a = night(d, mid=(26, 38, 78), high=(104, 130, 192), gam=1.25, keep=0.26)
    s = cv2.resize(stars(W, 446), (W, 420), interpolation=cv2.INTER_AREA)
    q = cv2.GaussianBlur(m.astype(np.float32), (3, 3), 0)[..., None]
    a[:420] = a[:420] * (1 - q[:420]) + s * q[:420]
    a[far & (np.arange(H)[:, None] < 262)] *= 0.62
    if lights:
        for b in PORT_PANES:
            pane(a, d, b)
            cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
            lit(a, d, cx, cy + 14, 120, WARM, 0.42)
            glow(a, cx, cy, 78, WARM, 0.36)
        # 店先・番小屋・街灯
        lit(a, d, 160, 540, 300, WARM, 0.95, 210)
        glow(a, 160, 520, 210, WARM, 0.34, 150)
        lit(a, d, 2790, 560, 330, WARM, 1.0, 230)
        glow(a, 2795, 522, 120, WARM, 0.7)
        b = a.copy()
        lit(a, d, 3042, 420, 300, WARM, 0.9, 330)
        away = poly(d.shape, [(2700, 0), (3080, 0), (3080, 466), (3000, 446), (2952, 424), (2922, 380), (2900, 356), (2700, 330)])
        post = poly(d.shape, [(3010, 340), (3030, 318), (3044, 310), (3058, 318), (3074, 340), (3074, 366), (3066, 420), (3056, 470), (3030, 470), (3026, 420), (3012, 390)])
        away &= ~(post & ((lum(d) < 112) | poly(d.shape, [(3026, 346), (3062, 346), (3056, 392), (3032, 392)])))
        q = cv2.GaussianBlur(away.astype(np.float32), (3, 3), 0)[..., None]
        a[:] = a * (1 - q) + b * q
        glow(a, 3044, 366, 130, WARM, 0.62)
        # 沖の村にも、灯がいくつか
        for x, y in ((1366, 372), (1424, 344), (1436, 344), (1482, 366), (1506, 368), (1196, 356)):
            a[y: y + 5, x: x + 5] = (255, 206, 124)
            glow(a, x + 2, y + 2, 22, WARM, 0.5)
            if x < 2000:
                a[404 + (y - 340) // 2: 446, x: x + 4] = np.clip(a[404 + (y - 340) // 2: 446, x: x + 4] + np.array([90, 58, 22]) * np.linspace(0.8, 0.1, 446 - (404 + (y - 340) // 2))[:, None, None], 0, 255)
        for x, y in ((2916, 354), (2972, 378)):
            a[y: y + 5, x: x + 4] = (255, 206, 124)
            glow(a, x + 2, y + 2, 20, WARM, 0.5)
    return a


def even(d, sig=90, k=0.75, keep=70):
    # 部屋に差しこむ昼の光をならす（明るい所を暗く、暗い所を少しだけ明るく）
    y = cv2.GaussianBlur(lum(d), (0, 0), sig)
    g = (y.mean() / np.maximum(y, 12)) ** k
    return np.clip(d * np.clip(g, 0.2, 1.9)[..., None], 0, 255)


def lantern(a, x, y, s=2):
    # 手さげの灯（2点ひと組のドット）。足もと (x, y)
    T = ["....kk....", "...k..k...", "..k....k..", "..kkkkkk..", ".kbbbbbbk.", "..kwwwwk..", ".kwyyyywk.", ".kwyffywk.", ".kwyffywk.", ".kwyyyywk.", ".kwwyywwk.", "..kwwwwk..", ".kbbbbbbk.", ".kkkkkkkk."]
    C = {"k": (30, 22, 24), "b": (150, 104, 52), "w": (255, 214, 130), "y": (255, 238, 178), "f": (255, 255, 240)}
    for j, row in enumerate(T):
        for i, c in enumerate(row):
            if c in C:
                yy, xx = int(y) + (j - len(T)) * s * 2 // 2, int(x) + (i - 5) * s
                a[yy: yy + s, xx: xx + s] = C[c]


def home_yoru():
    d = load("bg_home_now")
    H, W = d.shape[:2]
    e = even(d, 110, 0.85)
    a = night(e, dark=(6, 7, 17), mid=(30, 34, 60), high=(92, 102, 140), gam=1.2, keep=0.5)
    out = poly(d.shape, [(0, 276), (104, 296), (104, 534), (0, 552)]) | poly(d.shape, [(1196, 314), (1300, 314), (1300, 672), (1264, 690), (1196, 690)])
    out &= lum(d) > 128
    out = cv2.morphologyEx(out.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) > 0
    o = night(d, dark=(4, 6, 16), mid=(10, 16, 38), high=(38, 54, 98), gam=1.6, keep=0.1)
    s = stars(W, 446)
    X, Y = np.meshgrid(np.arange(W), np.arange(H))
    o[:446] = np.where((Y[:446] < 440)[..., None], s, o[:446])
    o[440:560] = np.where((Y[440:560] < 548)[..., None], np.array([13, 22, 50]) + (cv2.GaussianBlur(np.random.default_rng(2).normal(0, 1, (120, W)).astype(np.float32), (31, 1), 0) * 60)[..., None].clip(-6, 14), o[440:560])
    q = cv2.GaussianBlur(out.astype(np.float32), (3, 3), 0)[..., None]
    a = a * (1 - q) + o * q
    # 床に落ちていた昼の光を消す
    f = poly(d.shape, [(1180, 690), (1420, 690), (1560, 790), (1560, 900), (1240, 900)])
    f = cv2.GaussianBlur(f.astype(np.float32), (0, 0), 16)[..., None]
    y = lum(a)[..., None]
    a = a * (1 - f) + np.minimum(a, a * (30 / np.maximum(y, 30))) * f
    # 卓の灯
    lit(a, e, 720, 560, 640, (255, 178, 96), 1.0, 420)
    lit(a, e, 720, 590, 300, (255, 196, 120), 0.55, 220)
    lantern(a, 742, 604)
    glow(a, 742, 586, 110, WARM, 0.62)
    return a


def lhtop(light):
    d = load("bg_lhtop_now")
    H, W = d.shape[:2]
    e = even(d, 120, 0.8)
    a = night(e, dark=(5, 8, 18), mid=(24, 38, 62), high=(88, 112, 148), gam=1.15, keep=0.5)
    # 窓の外
    ap = poly(d.shape, [(132, 548), (130, 330), (142, 250), (176, 186), (232, 148), (300, 138), (368, 150), (424, 190), (456, 254), (466, 330), (466, 524)])
    b = cv2.medianBlur(d.astype(np.uint8), 5).astype(np.float32)
    far = ap & (lum(b) > 142) & (b[..., 2] > b[..., 0] - 26)
    far[528:] = False
    o = night(d, dark=(4, 7, 18), mid=(16, 26, 52), high=(66, 90, 142), gam=1.35, keep=0.25)
    s = stars(1600, 446)
    Y = np.arange(H)[:, None]
    sea = np.array([18, 32, 70], np.float32) + (cv2.GaussianBlur(np.random.default_rng(5).normal(0, 1, (H, W)).astype(np.float32), (25, 1), 0) * 90).clip(-8, 26)[..., None]
    back = np.concatenate([s, np.repeat(s[-1:], H - 446, 0)], 0)
    back = np.where((Y > 436)[..., None], sea, back)
    q = cv2.GaussianBlur(ap.astype(np.float32), (3, 3), 0)[..., None]
    a = a * (1 - q) + o * q
    q = cv2.GaussianBlur(far.astype(np.float32), (3, 3), 0)[..., None]
    a = a * (1 - q) + back * q
    # 床と壁に落ちていた昼の光を消す
    if light:
        lit(a, e, 800, -80, 1600, (255, 204, 122), 1.55, 1500)
        lit(a, e, 800, 60, 760, (255, 224, 150), 0.95, 560)
        lit(a, e, 800, 800, 760, (255, 190, 110), 0.5, 260)
        glow(a, 796, 24, 420, (255, 190, 96), 0.75, 260)
        glow(a, 796, 20, 150, (255, 240, 200), 1.0, 110)
        # 窓の外：灯が沖へのびる
        X, YY = np.meshgrid(np.arange(W), np.arange(H))
        beam = np.clip(1 - np.abs(YY - (236 + (470 - X) * 0.2)) / (14 + (470 - X) * 0.09), 0, 1) * ap * (X < 470)
        a = np.clip(a + (beam * (0.2 + 0.8 * far))[..., None] * np.array([120, 98, 56]), 0, 255)
    else:
        lit(a, e, 985, 540, 560, (255, 178, 96), 0.95, 420)
        lit(a, e, 960, 560, 260, (255, 196, 120), 0.5, 200)
        lantern(a, 1000, 548)
        glow(a, 1000, 530, 100, WARM, 0.6)
    return a


PORT_PANES = [(52, 224, 100, 288), (184, 212, 240, 276), (396, 200, 434, 240), (396, 288, 436, 344), (748, 324, 792, 366), (816, 324, 866, 384), (994, 324, 1038, 380), (544, 486, 574, 520)]


def water(ref, w, h, seed=3, k=1.0, dim=0.74, tone=(0.92, 0.98, 1.08), spark=0.0, sx=None, sc=(255, 226, 170)):
    # 水面：空の写り（ref＝水平線から上の絵。いちばん下の行が水平線）を、横に長い点の並びでくずして写す。2点ひと組
    rng = np.random.default_rng(seed)
    H2, W2 = h // 2, w // 2
    R = cv2.resize(ref, (W2, ref.shape[0] // 2), interpolation=cv2.INTER_AREA)
    out = np.zeros((H2, W2, 3), np.float32)
    for y in range(H2):
        u = y / max(1, H2 - 1)
        x = -int(rng.integers(0, 20))
        while x < W2:
            n = int(rng.integers(3, 9) + rng.random() ** 2 * (10 + 52 * u))
            dy = rng.normal(0, 1.5 + 16 * u)
            dx = int(rng.normal(0, 1 + 7 * u))
            sy = int(np.clip(R.shape[0] - 1 - (1 + y * k + dy), 0, R.shape[0] - 1))
            a, b = max(0, x), min(W2, x + n)
            if b > a:
                xs = np.clip(np.arange(a, b) + dx, 0, W2 - 1)
                v = R[sy, xs] * (dim - 0.16 * u) * (1 + rng.normal(0, 0.045 + 0.05 * u))
                if spark and rng.random() < spark * (1 - 0.6 * u):
                    d = 1 if sx is None else np.exp(-(((a + b) / 2 - sx / 2) / (24 + 90 * u)) ** 2)
                    v = v * (1 - 0.75 * d) + np.array(sc, np.float32) * 0.75 * d
                out[y, a:b] = v
            x += n
    out *= np.array(tone, np.float32)
    return np.clip(cv2.resize(out, (w, h), interpolation=cv2.INTER_NEAREST), 0, 255)


KANE_H, KANE_B = 455, 608  # 水平線と、浜の手前のふち
KANE_TOWER = [(1108, 0), (1052, 62), (1058, 74), (1080, 108), (1083, 250), (1050, 250), (1050, 258), (1074, 280), (1052, 535), (1003, 562), (1003, 586), (998, 648), (1186, 648), (1206, 662), (1266, 668), (1266, 654), (1222, 648), (1368, 648), (1360, 586), (1358, 562), (1318, 535), (1292, 276), (1299, 272), (1299, 250), (1285, 250), (1288, 108), (1310, 74), (1317, 62), (1262, 0)]
KANE_BELL = [(1160, 92), (1204, 92), (1224, 200), (1236, 206), (1236, 222), (1130, 222), (1130, 206), (1142, 200)]


def kane_mask(d):
    H = d.shape[0]
    m = poly(d.shape, KANE_TOWER)
    R, G, B = d[..., 0], d[..., 1], d[..., 2]
    y = lum(d)
    # 鐘のうしろに見える空
    hole = poly(d.shape, [(1128, 86), (1238, 86), (1238, 250), (1128, 250)]) & (B > R * 0.98) & (B > G * 1.12) & (y > 42)
    hole = cv2.morphologyEx(hole.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
    # ふちに残る、夕空の点
    rim = m & ~(cv2.erode(m.astype(np.uint8), np.ones((13, 13), np.uint8)) > 0)
    rim[540:] = False
    sky = rim & (((R > 1.45 * B) & (y > 98)) | ((B > R * 1.05) & (y > 44)))
    return m & ~hole & ~sky


def kane_land(back):
    # 水平線の向こうの岩と遺跡：列ごとに、空より暗くなった所から下
    y = lum(cv2.medianBlur(np.uint8(np.clip(back, 0, 255)), 5).astype(np.float32))
    row = np.median(y[:, 600:900], 1)
    dark = y < (row * 0.74)[:, None]
    H, W = y.shape
    out = np.zeros((H, W), bool)
    for x in range(W):
        c = dark[262:KANE_H, x].astype(int)
        run = np.convolve(c, np.ones(8, int), "valid")
        k = np.where(run >= 8)[0]
        if len(k):
            out[262 + k[0]: KANE_H + 2, x] = True
    # 遺跡の窓は、空のまま
    return out


def hut():
    # 番小屋を切り抜いて、左右を写し、少し小さくする
    d = load("bg_port_now_pile")
    P = [(2728, 332), (2742, 332), (2746, 344), (2895, 354), (2905, 368), (2926, 398), (2978, 458), (2978, 472), (2966, 478), (2962, 482), (2962, 600), (2977, 602), (2977, 618), (2970, 622), (2968, 648), (2950, 654), (2916, 668), (2904, 668), (2902, 642), (2872, 642), (2842, 662), (2816, 660), (2814, 648), (2778, 652), (2696, 646), (2696, 632), (2704, 628), (2668, 640), (2662, 640), (2662, 566), (2668, 560), (2668, 474), (2650, 476), (2645, 468), (2645, 461), (2700, 394), (2728, 354)]
    m = poly(d.shape, P)[330:670, 2640:2984]
    c = d[330:670, 2640:2984]
    return c[:, ::-1], m[:, ::-1]


def tree():
    # 丘の曲がった木。葉を、花の色に塗りかえる
    d = load("bg_hill_now")
    P = [(478, 300), (485, 288), (540, 243), (640, 243), (724, 288), (726, 348), (700, 372), (662, 398), (564, 408), (532, 440), (524, 468), (516, 482), (498, 488), (460, 482), (436, 470), (470, 446), (484, 418), (500, 390), (500, 360), (478, 330)]
    m = poly(d.shape, P) & ((d[..., 2] - d[..., 0]) < 16)
    c = d.copy()
    leaf = (d[..., 1] >= d[..., 0] * 1.04) & (np.arange(d.shape[0])[:, None] < 400)
    y = lum(d)
    t = np.clip((y - 40) / 90, 0, 1)
    g = np.stack([np.interp(t, [0, 0.4, 0.75, 1], v) for v in ((150, 214, 250, 255), (82, 138, 196, 238), (112, 168, 212, 240))], -1).astype(np.float32)
    c = np.where((leaf & m)[..., None], g, c)
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)) > 0
    return c[240:492, 430:730], m[240:492, 430:730]


def paste(a, c, m, x, y, k, grade=None, shade=0.0, sh=(-150, 120)):
    # 切り抜いた物を、左はし x・足もと y・倍率 k で置く。shade＝日と反対へのびる影の濃さ
    w, h = int(c.shape[1] * k) // 2 * 2, int(c.shape[0] * k) // 2 * 2
    c = cv2.resize(cv2.resize(c.astype(np.float32), (w // 2, h // 2), interpolation=cv2.INTER_AREA), (w, h), interpolation=cv2.INTER_NEAREST)
    q = cv2.resize(m.astype(np.float32), (w // 2, h // 2), interpolation=cv2.INTER_AREA)
    q = cv2.resize((q > 0.5).astype(np.float32), (w, h), interpolation=cv2.INTER_NEAREST)
    if grade is not None:
        c = grade(c)
    H, W = a.shape[:2]
    if shade:
        src = np.float32([[0, 0], [w, 0], [0, h]])
        dst = np.float32([[x + sh[0], y + sh[1]], [x + w + sh[0], y + sh[1]], [x, y - 4]])
        s = cv2.warpAffine(q, cv2.getAffineTransform(src, dst), (W, H), flags=cv2.INTER_NEAREST)
        a *= 1 - (s * shade)[..., None] * np.array([1, 0.94, 0.8], np.float32)
    y0, x1 = y - h, min(W, x + w)
    t = q[:, : x1 - x][..., None]
    a[y0:y, x:x1] = a[y0:y, x:x1] * (1 - t) + c[:, : x1 - x] * t


def kane(kind, ie=True):
    # 鐘の浜。乾いた海の底に、海が戻った姿。umi＝夕方のまま／yoru＝夜明け前／asa＝朝
    d = load("bg_kane_dusk")
    H, W = d.shape[:2]
    X, Y = np.meshgrid(np.arange(W), np.arange(H))
    fore = kane_mask(d)
    if ie:
        fore |= poly(d.shape, [(816, 560), (842, 548), (862, 536), (886, 530), (900, 548), (924, 566), (922, 600), (884, 622), (824, 612)]) & (lum(d) < 104)  # 錨
    a = d.copy()
    # 塔の後ろの空と陸は、塔の左どなりで埋めてから写す
    back = d.copy()
    n = 1366 - 998
    k = (smooth((X - 990) / 24.0) * (1 - smooth((X - 1352) / 24.0)))[..., None]
    side = np.roll(d, 1366 - 990, 1)
    back = back * (1 - k) + side * k
    if kind == "asa":
        g = np.array([[96, 150, 206], [150, 190, 222], [206, 218, 222], [250, 226, 178], [255, 240, 196]], np.float32)
        t = np.array([0, 0.36, 0.66, 0.9, 1.0])
        yy = np.clip(np.arange(H) / KANE_H, 0, 1)
        sky = np.stack([np.interp(yy, t, g[:, c]) for c in range(3)], 1)[:, None, :]
        det = back - cv2.GaussianBlur(back, (0, 0), 26)
        det = np.where((Y < 190)[..., None], 0, det).clip(-26, 40)
        land = kane_land(back)
        new = np.clip(sky + det * 0.9, 0, 255)
        q = np.exp(-(((X - 920) / 420.0) ** 2 + ((Y - 455) / 150.0) ** 2))[..., None]
        new = new * (1 - 0.5 * q) + np.array([255, 246, 206]) * 0.5 * q
        hz = night(back, dark=(84, 98, 122), mid=(168, 164, 164), high=(236, 222, 196), gam=0.8, keep=0.15)
        new = np.where(land[..., None], hz, new)
        # 日
        new[(X - 920) ** 2 + (Y - 430) ** 2 < 32 ** 2] = (255, 252, 226)
        q = np.clip(1 - np.hypot(X - 920, Y - 430) / 150, 0, 1)[..., None] ** 2
        new = np.clip(new + q * np.array([70, 60, 30]), 0, 255)
        ground = night(d, dark=(58, 52, 62), mid=(172, 148, 122), high=(255, 238, 208), gam=0.78, keep=0.42)
        a = np.where((Y < KANE_H)[..., None], new, ground)
        tower = night(d, dark=(34, 28, 36), mid=(140, 116, 100), high=(246, 226, 190), gam=0.82, keep=0.85)
        w = water(a[: KANE_H], W, KANE_B - KANE_H + 12, dim=0.86, tone=(0.86, 0.98, 1.06), spark=0.34, sx=920, sc=(255, 250, 220))
        w = w * 0.78 + np.array([70, 140, 176], np.float32) * 0.22
        foam, wet = (250, 252, 250), (0.8, 0.84, 0.9)
    elif kind == "yoru":
        s = np.concatenate([stars(W, 446, low=(34, 48, 92)), np.zeros((H - 446, W, 3), np.float32)], 0)
        s[446:] = s[445:446]
        land = kane_land(back)
        rock = night(back, dark=(6, 9, 22), mid=(22, 30, 58), high=(50, 64, 104), keep=0.05)
        new = np.where(land[..., None], rock, s)
        # 水平線が、ほんの少しだけ、黒くない
        q = np.exp(-((Y - KANE_H) / 34.0) ** 2) * np.exp(-((X - 920) / 620.0) ** 2)
        new = np.where(land[..., None], new, np.clip(new + q[..., None] * np.array([40, 52, 72]), 0, 255))
        g = d.copy()
        y = cv2.GaussianBlur(lum(d), (0, 0), 2.2)
        sh = poly(d.shape, [(990, 640), (1300, 640), (1300, 668), (1010, 900), (500, 900), (560, 850), (760, 740)]) & (y < 74)
        sh = cv2.morphologyEx(sh.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
        q = cv2.GaussianBlur(cv2.dilate(sh, np.ones((5, 5), np.uint8)).astype(np.float32), (0, 0), 2)[..., None]
        for yy in range(640, H):
            on = sh[yy] > 0
            if on.sum() > 8:
                k = np.median(d[yy][~on][60:-60], 0) / np.maximum(np.median(d[yy][on], 0), 8)
                top = np.maximum(np.median(d[yy][~on][60:-60], 0) * 1.05, d[yy])
                g[yy] = np.minimum(d[yy] * (1 + (k - 1) * q[yy]), top)
        ground = night(np.clip(g, 0, 255), dark=(6, 9, 24), mid=(34, 46, 88), high=(104, 128, 186), gam=1.05, keep=0.12)
        a = np.where((Y < KANE_H)[..., None], new, ground)
        tower = night(d, dark=(4, 6, 18), mid=(30, 40, 76), high=(98, 120, 178), gam=1.05, keep=0.25)
        w = water(a[: KANE_H], W, KANE_B - KANE_H + 12, dim=0.92, tone=(0.9, 1.0, 1.12), spark=0.05, sc=(120, 150, 200))
        foam, wet = (120, 146, 196), (0.72, 0.78, 0.9)
    else:
        a = d.copy()
        tower = d
        w = water(back[: KANE_H], W, KANE_B - KANE_H + 12, dim=0.84, tone=(0.86, 0.94, 1.12), spark=0.3, sx=920, sc=(255, 214, 130))
        w = w * 0.84 + np.array([48, 52, 96], np.float32) * 0.16
        foam, wet = (255, 222, 178), (0.66, 0.64, 0.74)
    # 水ぎわ：ゆるく波うつ線。その手前は、ぬれて暗い砂
    rng = np.random.default_rng(8)
    edge = KANE_B - 6 + 7 * np.sin(np.arange(W) * 0.011) + 4 * np.sin(np.arange(W) * 0.031 + 1)
    edge = np.round(edge / 2) * 2
    m = (Y >= KANE_H) & (Y < edge[None, :])
    a[m] = np.concatenate([w, np.zeros((H - KANE_B - 12, W, 3), np.float32)], 0)[(Y - KANE_H).clip(0, H - 1), X][m]
    z = np.clip(1 - (Y - edge[None, :]) / 34.0, 0, 1) * (Y >= edge[None, :])
    a = a * (1 - z[..., None] * (1 - np.array(wet, np.float32)))
    for j, (off, dens) in enumerate(((0, 0.92), (-14, 0.42), (-34, 0.26))):
        e = edge + off + (np.round(3 * np.sin(np.arange(W) * 0.05 + j * 2) / 2) * 2)
        x = 0
        while x < W:
            n = int(rng.integers(8, 60)) // 2 * 2
            if rng.random() < dens:
                y0 = int(e[min(W - 1, x)])
                h = 4 if off == 0 else 2
                a[y0 - h: y0, x: x + n] = a[y0 - h: y0, x: x + n] * 0.25 + np.array(foam, np.float32) * 0.75
            x += n
    if kind != "umi":
        # いちばん端の家と、浜の木
        gr = None
        if kind == "yoru":
            gr = lambda c: night(c, dark=(5, 8, 22), mid=(32, 44, 84), high=(110, 134, 192), gam=1.1, keep=0.22)
        else:
            gr = lambda c: np.clip(c * np.array([1.12, 1.04, 0.9]) + np.array([10, 6, 0]), 0, 255)
        if ie:
            paste(a, *hut(), 150, 690, 0.86, gr, 0.34 if kind == "asa" else 0.0, (-150, 118))
        paste(a, *tree(), 1330, 676, 1.0, gr, 0.3 if kind == "asa" else 0.0, (40, 150))
    f = cv2.GaussianBlur(fore.astype(np.float32), (3, 3), 0)[..., None]
    return a * (1 - f) + tower * f


def port_x():
    # 夜の港。右のはしだけが、夕方の鐘の浜のまま（丸い膜の中）
    a = port_yoru()
    k = kane("umi")
    H, W = a.shape[:2]
    X, Y = np.meshgrid(np.arange(W), np.arange(H))
    ox = 1690  # 浜の絵の置き場所（鐘が x=2860 に来る）
    b = np.zeros_like(a)
    n = min(k.shape[1], W - ox)
    b[:, ox: ox + n] = k[:, :n]
    r = np.hypot(X - 3140, (Y - 470) * 1.0)
    q = smooth((584 - r) / 10.0)[..., None]
    # 膜の外にも、夕日の色が少しもれる
    h = np.clip(1 - (r - 580) / 260.0, 0, 1)[..., None] ** 2 * (r > 576)[..., None]
    a = a + load("bg_port_now_pile") * h * np.array([0.42, 0.2, 0.1])
    return a * (1 - q) + b * q


def kuchi_naka():
    # 口の中の家。戸口と窓の外が、白い壁（歯）になっている
    d = load("bg_home_now")
    H, W = d.shape[:2]
    a = d.copy()
    rng = np.random.default_rng(6)
    for pts, teeth in (([(1196, 314), (1300, 314), (1300, 672), (1264, 690), (1196, 690)], ((1168, 70), (1238, 62), (1300, 50))), ([(0, 276), (104, 296), (104, 534), (0, 552)], ((-26, 64), (38, 60), (98, 40)))):
        o = poly(d.shape, pts) & (lum(d) > 128)
        o = cv2.morphologyEx(o.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)) > 0
        X, Y = np.meshgrid(np.arange(W), np.arange(H))
        g = np.full((H, W, 3), (46, 20, 26), np.float32)
        for x0, w in teeth:
            u = (X - x0) / w
            top, low = min(p[1] for p in pts), max(p[1] for p in pts)
            v = (Y - top) / (low - top)
            half = 0.5 - 0.10 * np.abs(v - 0.55) ** 1.5
            m = np.abs(u - 0.5) < half * 0.97
            sh = 0.62 + 0.42 * np.sin(np.clip((u - 0.5 + half) / (2 * half), 0, 1) * np.pi) ** 0.8
            line = 1 - 0.07 * (np.sin(X * 0.9 + np.sin(Y * 0.02) * 2) > 0.7)
            g[m] = (np.array([246, 238, 216], np.float32) * (sh * line * (1 - 0.18 * v))[..., None])[m]
        g = dot2(np.clip(g, 0, 255))
        q = cv2.GaussianBlur(o.astype(np.float32), (3, 3), 0)[..., None]
        a = a * (1 - q) + g * q
    return a


def dot2(a):
    # 2点ひと組のドットにそろえる
    H, W = a.shape[:2]
    b = cv2.resize(a, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    return cv2.resize(b, (W, H), interpolation=cv2.INTER_NEAREST)


MAKE = {"hill_yoru": hill_yoru, "port_yoru": port_yoru, "home_yoru": home_yoru, "lhtop_yoru": lambda: lhtop(False), "lhtop_akari": lambda: lhtop(True), "kane_x_umi": lambda: kane("umi"), "kane_x_yoru": lambda: kane("yoru"), "kane_x_asa": lambda: kane("asa"), "port_x": port_x, "kuchi_naka": kuchi_naka}
if __name__ == "__main__":
    out, write = sys.argv[1], "--write" in sys.argv
    for n in [v for v in sys.argv[2:] if not v.startswith("--")]:
        a = np.clip(MAKE[n](), 0, 255).astype(np.uint8)
        im = Image.fromarray(a)
        im.save(os.path.join(out, "y_" + n + ".png"))
        if write:
            im.save(f"assets/bg_{n}.jpg", quality=86)
            print(n, im.size, os.path.getsize(f"assets/bg_{n}.jpg") // 1024, "KB")
