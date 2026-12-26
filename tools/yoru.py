# 終章の夜・朝の背景を、今ある背景から作る（新しい絵は使わない）。
#   python tools/yoru.py 出力先 名前… [--write]    名前＝hill_yoru port_yoru home_yoru lhtop_yoru lhtop_akari kane_dusk kane_oya kane_oya_ato kane_x_umi kane_x_yoru kane_x_asa port_x kuchi_naka
import os, sys
import cv2
import numpy as np
from PIL import Image

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
# 作りかえた絵は、もとの絵を art-raw/moto に残してある。あれば、そちらから作る（何度作り直しても荒れない）
moto = lambda n: f"art-raw/moto/{n}.jpg" if os.path.exists(f"art-raw/moto/{n}.jpg") else f"assets/{n}.jpg"
load = lambda n: np.asarray(Image.open(moto(n)).convert("RGB")).astype(np.float32)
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
    from awase import ie  # 皿4枚・椅子2つ・紐と刀の無い壁

    d = ie("yoru")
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


KANE_IKARI = [(853, 573), (870, 556), (895, 558), (898, 582), (888, 588), (902, 595), (920, 591), (923, 607), (908, 639), (890, 642), (874, 631), (853, 639), (832, 640), (816, 594), (826, 595), (835, 620), (850, 626), (871, 594), (856, 582)]  # 錨
# 鐘と綱は、背景から外して別の絵にする（ゲームの中で揺らす。src/kane.js）
KANE_HOLE = [(1131, 142), (1143, 142), (1147, 130), (1157, 118), (1210, 118), (1221, 131), (1224, 142), (1236, 142), (1236, 249), (1131, 249)]
KANE_BELL = [(1168, 118), (1198, 118), (1206, 126), (1213, 137), (1216, 150), (1219, 168), (1224, 184), (1232, 196), (1236, 206), (1233, 214), (1222, 221), (1208, 225), (1196, 227), (1172, 227), (1158, 225), (1145, 221), (1134, 213), (1131, 204), (1136, 194), (1145, 182), (1149, 166), (1152, 150), (1155, 136), (1162, 126)]


def kane_tsuna(d):
    # 綱：行ごとに、明るい所の左はしと右はしを拾い、暗いふちまで入れる
    H, W = d.shape[:2]
    core = ((d[..., 0] - d[..., 2]) > 22) & (lum(d) > 78)
    m = np.zeros((H, W), bool)
    mid = 1190.0
    for y in range(222, 634):
        xs = np.where(core[y, 1180:1204])[0] + 1180
        xs = xs[np.abs(xs - mid) < 9]
        if len(xs):
            mid = mid * 0.7 + xs.mean() * 0.3
            lo, hi = min(xs.min(), mid - 3), max(xs.max(), mid + 3)
        else:
            lo, hi = mid - 4, mid + 4
        m[y, int(round(lo)) - 3 : int(round(hi)) + 4] = True
    return m


def kane_hazusu(d, fore, gt, name=None):
    # 塔から鐘と綱を外す。もどり値＝(前にある物の範囲, 塔の絵)。name があれば、外した鐘と綱を assets/<name>.png へ
    hole = poly(d.shape, KANE_HOLE)
    tsuna = kane_tsuna(d)
    R, G, B, y = d[..., 0], d[..., 1], d[..., 2], lum(d)
    sky = (B > R * 0.98) & (B > G * 1.12) & (y > 42)
    bell = poly(d.shape, KANE_BELL) & ~sky
    bell = cv2.morphologyEx(bell.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)) > 0
    if name:
        c = np.clip(gt(d.copy()), 0, 255)
        o = np.zeros((420, 140, 4), np.uint8)
        for (x0, y0, w, h), at, m in (((1128, 112, 112, 118), 0, bell), ((1180, 222, 24, 412), 114, tsuna)):
            o[:h, at : at + w, :3] = c[y0 : y0 + h, x0 : x0 + w]
            o[:h, at : at + w, 3] = m[y0 : y0 + h, x0 : x0 + w] * 255
        Image.fromarray(o).save(f"assets/{name}.png", optimize=True)
    body = cv2.inpaint(np.uint8(np.clip(d, 0, 255)), np.uint8(tsuna & ~hole), 3, cv2.INPAINT_TELEA).astype(np.float32)
    return fore & ~hole, gt(body)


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


def soroe(c, m, pts, k=0.62):
    # 切り抜いた家の下のふちを、足もとの線（折れ線 pts）にそろえる。はみ出した所は削り、足りない所は、すぐ上の色を暗くして足す。
    # でこぼこのまま影を落とすと、家と影が離れて見える
    c, m = c.copy(), m.copy()
    for x in range(pts[0][0], pts[-1][0] + 1):
        y = int(round(np.interp(x, [p[0] for p in pts], [p[1] for p in pts])))
        on = np.where(m[:, x])[0]
        if not len(on):
            continue
        lo = on.max()
        m[y + 1 :, x] = False
        if lo < y:
            c[lo + 1 : y + 1, x] = c[max(0, lo - 4) : lo + 1, x].mean(0) * k
            m[lo + 1 : y + 1, x] = True
    return c, m


def ishi_iro(c, m, y0):
    # 足もとに残った草を、石の色に
    g = m & (c[..., 1] > c[..., 0] * 1.02) & (np.arange(c.shape[0])[:, None] >= y0)
    g = cv2.dilate(g.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    c = c.copy()
    c[g & m] = (lum(c)[..., None] * np.array([1.0, 0.93, 0.86], np.float32))[g & m]
    return c


def hut():
    # 番小屋を切り抜いて、左右を写し、少し小さくする
    d = load("bg_port_now_pile")
    P = [(2728, 332), (2742, 332), (2746, 344), (2895, 354), (2905, 368), (2926, 398), (2978, 458), (2978, 472), (2966, 478), (2962, 482), (2962, 600), (2977, 602), (2977, 618), (2970, 622), (2968, 648), (2950, 654), (2916, 668), (2904, 668), (2902, 642), (2872, 642), (2842, 662), (2816, 660), (2814, 648), (2778, 652), (2696, 646), (2696, 632), (2704, 628), (2668, 640), (2662, 640), (2662, 566), (2668, 560), (2668, 474), (2650, 476), (2645, 468), (2645, 461), (2700, 394), (2728, 354)]
    m = poly(d.shape, P)[330:670, 2640:2984]
    c = d[330:670, 2640:2984]
    c, m = c[:, ::-1].copy(), m[:, ::-1].copy()
    return soroe(ishi_iro(c, m, 268), m, [(8, 316), (15, 318), (72, 338), (82, 338), (140, 334), (168, 332), (322, 311)])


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


def ami():
    # 網を干した、平屋の家。右の下は井戸に隠れているので、壁の色でうめる（前に別の家が重なる所）
    d = load("bg_port_now_pile").copy()
    d[500:556, 686:722] = d[444:500, 686:722]
    d[548:612, 706:722] = d[430:494, 706:722]
    P = [(515, 330), (536, 264), (712, 262), (720, 330), (719, 606), (708, 620), (664, 620), (658, 602), (600, 602), (596, 612), (560, 612), (520, 608), (512, 560), (513, 528), (524, 520), (524, 336)]
    m = poly(d.shape, P)[256:624, 508:724]
    c, m = soroe(d[256:624, 508:724], m, [(8, 355), (207, 355)])
    return c, m, [(546, 499, 578, 529)], (508, 256)


def tsuma():
    # 切妻の家。足もとの荷車より上だけを使う（下は舟で隠す）
    d = load("bg_port_now_pile").copy()
    P = [(924, 330), (934, 306), (953, 292), (953, 232), (978, 232), (979, 262), (1016, 233), (1066, 266), (1066, 244), (1098, 244), (1098, 292), (1128, 318), (1126, 324), (1146, 330), (1144, 392), (1114, 396), (1114, 560), (930, 560), (930, 336)]
    m = poly(d.shape, P)[226:562, 920:1150]
    m &= ~((d[226:562, 920:1150, 2] > d[226:562, 920:1150, 0] * 1.06) & (np.arange(230)[None, :] > 206))  # 出窓のわきに残った空
    return d[226:562, 920:1150], m, [(1004, 334, 1032, 384), (1011, 280, 1025, 309), (1119, 340, 1142, 388)], (920, 226)


def iwa():
    # 浜の岩（丘の岩を借りる。草と花は、岩の色でうめる）
    d = load("bg_hill_now").copy()
    box_ = d[520:700, 1020:1200]
    P = [(1046, 642), (1050, 616), (1066, 598), (1088, 566), (1106, 546), (1126, 542), (1146, 552), (1160, 574), (1172, 600), (1174, 622), (1168, 636), (1120, 644), (1080, 646)]
    m = poly(d.shape, P)[520:700, 1020:1200]
    c = box_.copy()
    g = (c[..., 1] > c[..., 0] * 1.03) | (c[..., 2] > c[..., 0] * 1.02) | ((c[..., 0] > c[..., 2] * 1.7) & (lum(c) > 120))
    f = cv2.inpaint(np.uint8(c), np.uint8(cv2.dilate(np.uint8(g & m), np.ones((3, 3), np.uint8))), 5, cv2.INPAINT_TELEA).astype(np.float32)
    # 石らしく：色みを抜き、明暗を立て、ふちに暗い線を引く
    y = lum(cv2.bilateralFilter(f, 7, 40, 5))
    y = np.clip((y - y[m].mean()) * 1.75 + 104, 20, 235)
    top = np.clip(1 - (np.arange(180)[:, None] - 26) / 70.0, 0, 1)  # うしろからの日で、上のふちが明るい
    y = y * (0.8 + 0.4 * top)
    f = y[..., None] * np.array([1.0, 0.95, 0.94], np.float32)
    e = m & ~(cv2.erode(m.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
    f[e] = (34, 26, 34)
    return f[18:128], m[18:128]


def dusk(c, deep=0.0):
    # 日を背にした物の色
    k = 1 - 0.18 * deep
    return night(c, dark=(30, 18, 30), mid=(122 * k, 74 * k, 66 * k), high=(226 * k, 158 * k, 112 * k), gam=0.92, keep=0.5)


def mura(a, kind, only=None, extra=()):
    # 浜の家並みと、引き上げた舟。kind＝oya（20年前の夕方・灯が入っている）／yoru／asa
    lights = kind == "oya"
    if kind == "yoru":
        gr = lambda c: night(c, dark=(5, 8, 22), mid=(32, 44, 84), high=(110, 134, 192), gam=1.1, keep=0.22)
    elif kind == "asa":
        gr = lambda c: np.clip(c * np.array([1.12, 1.04, 0.9]) + np.array([10, 6, 0]), 0, 255)
    else:
        gr = dusk
    out, items = [], []

    def house(part, x, y, k, flip=False):
        c, m, win, o = part
        c = gr(c.copy())
        for x0, y0, x1, y1 in win:
            if lights:
                b = (x0 - o[0], y0 - o[1], x1 - o[0], y1 - o[1])
                pane(c, part[0], b, thr=104)
        w = int(c.shape[1] * k) // 2 * 2
        h = int(c.shape[0] * k) // 2 * 2
        if flip:
            c, m = c[:, ::-1], m[:, ::-1]
        items.append((c, m, x, y, k, "どっしり"))
        for x0, y0, x1, y1 in win:
            cx = ((x0 + x1) / 2 - o[0]) * k
            out.append((x + (w - cx if flip else cx), y - h + ((y0 + y1) / 2 - o[1]) * k, (x1 - x0) * k))

    if only:
        for n, x, y, k, flip in only:
            house({"ami": ami, "tsuma": tsuma}[n](), x, y, k, flip)
        shadow(a, items + list(extra), kind)
        for c, m, x, y, k, _ in items:
            paste(a, c, m, x, y, k)
        for x, y, r in out:
            glow(a, x, y, 60 + r * 1.4, WARM, 0.24)
        return
    house(ami(), 452, 648, 0.86)
    house(tsuma(), 606, 662, 0.84)
    tsunagi = (np.zeros((216, 60, 3), np.float32), np.ones((216, 60), bool), 580, 652, 1.0, "どっしり")  # 2軒のあいだは壁つづき（影だけ）
    c, m = hut()
    q = gr(c.copy())
    W = c.shape[1]
    if lights:
        pane(q, c, (W - 282, 173, W - 248, 220), thr=92)
        q[173:220, W - 267: W - 263] *= 0.45  # 窓のさん
        q[195:199, W - 282: W - 248] *= 0.45
        # 掛けた灯は、もとの絵の明るさのまま
        b = (slice(172, 222), slice(W - 180, W - 138))
        t = np.clip((lum(c[b]) - 120) / 50, 0, 1)[..., None]
        q[b] = q[b] * (1 - t) + np.clip(c[b] * np.array([1.12, 1.02, 0.8]), 0, 255) * t
    items.append((q, m, 150, 690, 0.86, "どっしり"))
    if lights:
        out.append((150 + (W - 265) * 0.86, 690 - 340 * 0.86 + 196 * 0.86, 30))
        out.append((150 + (W - 159) * 0.86, 690 - 340 * 0.86 + 196 * 0.86, 40))
    f = np.asarray(Image.open("assets/obj_fune.png").convert("RGBA")).astype(np.float32)
    fune = f[..., 3] > 128
    items.append((gr(f[..., :3].copy()), fune, 612, 702, 0.42, "ふち"))
    if kind != "yoru":
        kage = fune & ~poly(f.shape, [(368, 192), (481, 292), (481, 299), (368, 299)])  # 櫂の先は、影にしない
        shadow(a, items[:-1] + [(f[..., :3], kage, 612, 702, 0.42, "ふち"), tsunagi] + list(extra), kind)
    for c, m, x, y, k, _ in items:
        paste(a, c, m, x, y, k)
    if lights:
        for x, y, r in out:
            glow(a, x, y, 60 + r * 1.4, WARM, 0.24)
    return out


def shadow(a, items, kind, hi=920, LONG=None):
    # 影は、日の足もと (920, 455) から放射状に手前へ伸びる。地面の1点ごとに「日とのあいだに物があるか」を調べるので、
    # 影の形は物の形どおりになり、足もとからも離れない。LONG が小さいほど長い影。
    # 物＝(絵, 形, 左はし, 足もと, 倍率, 足もとの決め方)。[(x, y), …]＝足もとの線を絵の座標でじかに書く／どっしり＝中まで詰まった物（家・塔。軒の下や窓を抜かない）／ふち＝下のふちが、そのまま地面（舟・岩）／幹＝幹だけが地面（木）
    H, W = a.shape[:2]
    X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    LONG = LONG or (1150.0 if kind == "asa" else 900.0)
    s = np.zeros((H, W), np.float32)
    for c, m, x, y, k, how in items:
        w, h = int(c.shape[1] * k) // 2 * 2, int(c.shape[0] * k) // 2 * 2
        q = cv2.resize(m.astype(np.uint8), (w, h), interpolation=cv2.INTER_NEAREST) > 0
        if isinstance(how, list):
            px, py = np.float32(how).T
            t = np.arange(w) + x
            g = np.interp(t, px, py)
            g = np.where(t < px[0], py[0] + (t - px[0]) * (py[1] - py[0]) / (px[1] - px[0]), np.where(t > px[-1], py[-1] + (t - px[-1]) * (py[-1] - py[-2]) / (px[-1] - px[-2]), g)).astype(np.float32) - 2
        else:
            low = np.where(q.any(0), h - 1 - np.argmax(q[::-1], 0), -1)
            ok = np.where(low >= 0 if how == "ふち" else low > low.max() - 0.2 * h)[0]  # 軒や枝など、地面に着いていない列は、となりの足もとの高さを使う
            if how == "どっしり":
                q = np.maximum.accumulate(q, 0)
            g = (np.interp(np.arange(w), ok, low[ok].astype(np.float32)) + y - h - 2).astype(np.float32)
        gy = np.full((H, W), y, np.float32)
        for _ in range(5):
            r = np.maximum(Y - KANE_H, 1) / (gy - KANE_H)
            u = hi + (X - hi) / r - x
            gy = g[np.clip(np.round(u), 0, w - 1).astype(int)]
        high = LONG * (1 - 1 / np.maximum(r, 1e-3))  # この点に影を落とす所の、地面からの高さ
        v = np.round(gy - high - (y - h)).astype(int)
        u = np.round(u).astype(int)
        on = (r >= 1) & (u >= 0) & (u < w) & (v >= 0) & (v < h)
        on[on] = q[v[on], u[on]]
        s = np.maximum(s, on * (1 - 0.42 * np.clip(high / 560, 0, 1)))  # 遠くへ伸びるほど、うすい
    s = cv2.morphologyEx(cv2.morphologyEx(s, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    s = cv2.resize(cv2.resize(s, (W // 2, H // 2), interpolation=cv2.INTER_NEAREST), (W, H), interpolation=cv2.INTER_NEAREST)
    v = (0.36, 0.35, 0.24) if kind == "asa" else (0.52, 0.52, 0.28)
    a *= 1 - s[..., None] * np.array(v, np.float32)


def tou(d):
    # 塔（鐘も入れる）の形。影を落とすのに使う
    m = kane_mask(d) | (poly(d.shape, KANE_BELL) & (np.arange(d.shape[0])[:, None] > 0))
    return d[:650], m[:650], 0, 650, 1.0, "どっしり"


def ha(c, m, k=0.13):
    # 花が開く手前の木：葉の所を、細かい枝とつぼみの点に
    rng = np.random.default_rng(4)
    pink = (c[..., 0] > c[..., 1] * 1.16) & (c[..., 2] > c[..., 1] * 1.05)
    y = lum(c)
    h, w = m.shape
    s = cv2.resize((rng.random((h // 3 + 1, w // 3 + 1)) < k).astype(np.uint8), (w, h), interpolation=cv2.INTER_NEAREST) > 0
    twig = y < 146
    keep = m & (~pink | twig | s)
    c = dusk(np.where((pink & ~s)[..., None], np.array([92, 70, 70], np.float32), c))
    c = np.where((pink & s)[..., None], np.array([222, 140, 152], np.float32), c)
    return c, keep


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


def sand(d):
    # 塔の影の無い砂。もとの絵の影は塔の形と合っていないので、影の所を、同じ高さの影の無い砂から写して埋める
    H, W = d.shape[:2]
    y = lum(cv2.GaussianBlur(d, (0, 0), 1.2))
    row = np.median(np.concatenate([y[:, 60:470], y[:, 1390:1560]], 1), 1)[:, None]
    zone = poly(d.shape, [(940, 645), (1376, 645), (1376, 676), (1316, 694), (1070, 900), (470, 900), (550, 826), (770, 726)])
    dark = cv2.morphologyEx((zone & (y < row * 0.8)).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((13, 13), np.uint8))
    # 錨の影も、日と合わない向きに描いてあるので消す
    dark |= (poly(d.shape, [(842, 641), (872, 641), (862, 664), (846, 680), (806, 680), (806, 660)]) & (y < row * 0.92)).astype(np.uint8)
    todo = cv2.dilate(dark, np.ones((9, 9), np.uint8)) > 0
    todo[:645, 900:] = False
    todo[:641] = False
    thing = cv2.dilate((np.abs(y - row) > 24).astype(np.uint8), np.ones((11, 11), np.uint8)) > 0  # 貝や石は写さない
    ok = ~todo & ~thing
    ok[:652] = False
    g = d.copy()
    for off in (-520, -470, -570, -420, -620, 330, 290, 380, -690, -760, -360, 440, 500):
        x = np.arange(W) + off
        v = (x >= 0) & (x < W)
        x = np.clip(x, 0, W - 1)
        put = todo & ok[:, x] & v[None, :]
        g[put] = d[:, x][put]
        todo &= ~put
    # 塔のすぐ下の数行は、その下の砂を上へ写す
    for yy in range(658, 644, -1):
        n = todo[yy]
        g[yy, n] = g[2 * 659 - yy, n]
        todo[yy] = False
    if todo.any():
        g = cv2.inpaint(np.uint8(np.clip(g, 0, 255)), todo.astype(np.uint8), 4, cv2.INPAINT_TELEA).astype(np.float32) * todo[..., None] + g * ~todo[..., None]
    return g


def ikari():
    # 錨の形（影を落とすのに使う）
    m = np.zeros((640, 1600), bool)
    for q in (
        [(819, 595), (827, 595), (833, 618), (842, 628), (853, 626), (858, 630), (858, 638), (831, 639), (823, 626)],
        [(856, 636), (866, 638), (872, 606), (884, 596), (894, 578), (892, 560), (882, 556), (872, 560), (870, 580), (866, 600), (860, 620)],
        [(864, 632), (886, 630), (897, 620), (911, 600), (918, 593), (922, 597), (910, 618), (902, 638), (866, 639)],
    ):
        m |= poly(m.shape, q)
    # 腕や軸が細いので、上のふちから下は詰まっているものとして、足もとに切れ目なく落とす
    return np.zeros((640, 1600, 3), np.float32), np.maximum.accumulate(m, 0), 0, 640, 1.0, [(819, 639), (922, 640)]


def utsusu(g, x0, x1, y0, y1, dx):
    # 四角の中を、dx だけ横の砂で消す（ふちの4点はなじませる）
    f = lambda n: np.clip(np.minimum(np.arange(n) + 1, n - np.arange(n)) / 5.0, 0, 1)
    k = (f(y1 - y0)[:, None] * f(x1 - x0)[None, :])[..., None]
    g[y0:y1, x0:x1] = g[y0:y1, x0:x1] * (1 - k) + g[y0:y1, x0 + dx : x1 + dx].copy() * k


def bare(d):
    # 塔も錨も無い浜：足もとの石組みの所を、左の砂の列で埋める
    g = sand(d)
    H, W = d.shape[:2]
    X = np.arange(W)
    for x0, x1, off, w in ((980, 1384, 560, 10.0), (806, 932, 250, 26.0)):
        k = (smooth((X - x0) / w) * (1 - smooth((X - x1 + 26) / 26.0)))[None, :, None]
        s = np.roll(g, off, 1)
        y1 = 700 if off == 560 else 640
        q = (1 - smooth((np.arange(H) - y1) / 40.0))[:, None, None]
        if off == 560:  # 石より下の砂は、広くなじませる
            k2 = (smooth((X - 940) / 80.0) * (1 - smooth((X - x1 + 26) / 26.0)))[None, :, None]
            v = smooth((np.arange(H) - 650) / 12.0)[:, None, None]
            k = k * (1 - v) + k2 * v
        g = g * (1 - k * q) + s * k * q
    # 岸のふちの線は、左の600から右の619へ、80点かけて下げる
    for x in range(984, 1068):
        o = 19 * (1 - float(smooth(np.float32((x - 984) / 84.0))))
        g[:, x] = g[np.round(np.interp(np.arange(H), [590, 619 - o, 690], [590, 619, 690]) if o > 0.5 else np.arange(H)).astype(int).clip(0, H - 1) * ((np.arange(H) > 590) & (np.arange(H) < 690)) + np.arange(H) * ~((np.arange(H) > 590) & (np.arange(H) < 690)), x]
    # 写したために2つに見える石や流木と、切れはしを消す
    for q in ((811, 827, 600, 627, -17), (818, 856, 628, 660, 40), (900, 922, 626, 642, -28), (1124, 1162, 630, 660, -650), (1210, 1232, 628, 642, -30), (1288, 1358, 616, 664, -822)):
        utsusu(g, *q)
    return g


def kane(kind, ie=True, mado=False, hazusu=True):
    # 鐘の浜。乾いた海の底に、海が戻った姿。umi＝夕方のまま／yoru＝夜明け前／asa＝朝／oya＝20年前の夕方／ato＝浜ごと無くなったあと
    d = load("bg_kane_dusk")
    H, W = d.shape[:2]
    X, Y = np.meshgrid(np.arange(W), np.arange(H))
    fore = kane_mask(d)
    gt, kn = (lambda c: c), None
    if kind == "ato":
        ie = False
        fore[:] = False
    if ie or kind == "umi":
        fore |= poly(d.shape, KANE_IKARI) & (lum(d) < 108)
    a = d.copy()
    # 塔の後ろの空と陸は、塔の左どなりで埋めてから写す
    side = d[:, np.clip(1840 - np.arange(W), 0, W - 1)]
    cut = poly(d.shape, KANE_TOWER).astype(np.uint8)
    if kind == "ato":
        cut[232:276, 1286:1330] = 1  # 塔のわきで切れていた雲も消す
        cut[326:378, 996:1066] = 1
    k = cv2.GaussianBlur(cv2.dilate(cut, np.ones((15, 15), np.uint8)).astype(np.float32), (0, 0), 4)[..., None]
    k = np.where(cv2.dilate(cut, np.ones((7, 7), np.uint8))[..., None] > 0, 1, k)
    # 日のそばの低い島は、塔の後ろで尽きる
    turn = np.clip(2092 - np.arange(W), 0, W - 1)
    isle = d[:, turn]
    on = kane_land(d)[:, turn] & (X > 1040) & (X < 1176) & (Y > 416)
    # 左の大きな雲は、写さない
    q = (smooth((X - 1220) / 24.0) * (1 - smooth((X - 1420) / 24.0)) * smooth((Y - 196) / 14.0) * (1 - smooth((Y - 276) / 14.0)))[..., None]
    side = side * (1 - q) + np.roll(d, 610, 1) * q
    side = np.where(on[..., None], isle, side)
    back = d * (1 - k) + side * k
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
        ground = night(sand(d), dark=(58, 52, 62), mid=(172, 148, 122), high=(255, 238, 208), gam=0.78, keep=0.42)
        a = np.where((Y < KANE_H)[..., None], new, ground)
        gt, kn = (lambda c: night(c, dark=(34, 28, 36), mid=(140, 116, 100), high=(246, 226, 190), gam=0.82, keep=0.85)), "kn_asa"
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
        g = sand(d)
        ground = night(np.clip(g, 0, 255), dark=(6, 9, 24), mid=(34, 46, 88), high=(104, 128, 186), gam=1.05, keep=0.12)
        a = np.where((Y < KANE_H)[..., None], new, ground)
        gt, kn = (lambda c: night(c, dark=(4, 6, 18), mid=(30, 40, 76), high=(98, 120, 178), gam=1.05, keep=0.25)), "kn_yoru"
        w = water(a[: KANE_H], W, KANE_B - KANE_H + 12, dim=0.92, tone=(0.9, 1.0, 1.12), spark=0.05, sc=(120, 150, 200))
        foam, wet = (120, 146, 196), (0.72, 0.78, 0.9)
    else:
        a = bare(d) if kind == "ato" else sand(d)
        a[:KANE_H] = back[:KANE_H]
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
    # 影は、塔・木・岩・家をまとめて1度に落とす
    ki, rock = tree(), iwa()
    oto = [tou(d), ikari()] if kind != "ato" else []
    if kind in ("oya", "ato"):
        oto.append((*rock, 1254, 708, 1.06, "ふち"))
    if kind in ("oya", "ato", "umi"):
        if kind != "ato" and ie:
            ki = ha(*ki)
            mura(a, "oya", extra=oto + [(*ki, 1330, 676, 1.0, "幹")])
            paste(a, *ki, 1330, 676, 1.0)
        elif not mado:
            shadow(a, oto, "oya")
    else:
        # 家並みと、浜の木
        gr = None
        if kind == "yoru":
            gr = lambda c: night(c, dark=(5, 8, 22), mid=(32, 44, 84), high=(110, 134, 192), gam=1.1, keep=0.22)
        else:
            gr = lambda c: np.clip(c * np.array([1.12, 1.04, 0.9]) + np.array([10, 6, 0]), 0, 255)
        if ie:
            mura(a, kind, extra=oto + [(*ki, 1330, 676, 1.0, "幹")])
        elif kind == "asa":
            shadow(a, [tou(d), (*ki, 1330, 676, 1.0, "幹")], kind)
        paste(a, *ki, 1330, 676, 1.0, gr)
    if mado:
        mura(a, "oya", [("tsuma", 806, 662, 0.84, True)], oto)
    tower = gt(d)
    if hazusu and kind != "ato":
        fore, tower = kane_hazusu(d, fore, gt, kn)
    f = cv2.GaussianBlur(fore.astype(np.float32), (3, 3), 0)[..., None]
    a = a * (1 - f) + tower * f
    if kind in ("oya", "ato"):
        # みんなが隠れる岩は、塔より手前
        c, m = dusk(rock[0], 0.6), rock[1]
        # 岩そのものは別の絵（人が後ろへ回れるように。左はし1254・足もと708 に置く）
        w, h = int(c.shape[1] * 1.06) // 2 * 2, int(c.shape[0] * 1.06) // 2 * 2
        o = np.zeros((h, w, 3), np.float32)
        paste(o, c, m, 0, h, 1.06)
        q = np.zeros((h, w, 3), np.float32)
        paste(q, np.ones_like(c), m, 0, h, 1.06)
        Image.fromarray(np.dstack([np.clip(o, 0, 255), (q[..., 0] > 0.5) * 255]).astype(np.uint8)).save("assets/obj_iwa.png", optimize=True)
    return a


def kane_dusk():
    # 夕方のままの鐘の浜。もとの絵に、20年前と同じ家並みと、つぼみの木を足し、鐘と綱を外す。もとの絵は art-raw/moto に置いてある（git の 699a30b にもある）
    d = load("bg_kane_dusk")
    H, W = d.shape[:2]
    side = d[:, np.clip(1840 - np.arange(W), 0, W - 1)]
    a = np.where(poly(d.shape, KANE_HOLE)[..., None], side, sand(d))
    ki = ha(*tree())
    mura(a, "oya", extra=[tou(d), (*ki, 1330, 676, 1.0, "幹")])
    paste(a, *ki, 1330, 676, 1.0)
    fore, tower = kane_hazusu(d, kane_mask(d) | (poly(d.shape, KANE_IKARI) & (lum(d) < 108)), lambda c: c, "kn_dusk")
    f = cv2.GaussianBlur(fore.astype(np.float32), (3, 3), 0)[..., None]
    return a * (1 - f) + tower * f


def hokora():
    # 夕方のほこら：もとの絵は、鳥居の左足の影だけが日と逆へ伸び、ほこらの山には影が無かった。日の位置と物の形から計算し直す
    d = load("bg_shrine_dusk")
    H, W = d.shape[:2]
    y = lum(cv2.GaussianBlur(d, (0, 0), 1.2))
    row = np.median(np.concatenate([y[:, 560:800], y[:, 1230:1500]], 1), 1)[:, None]
    # 鳥居（横木2本と足2本。足は、台の石の底まで）
    torii = np.zeros((H, W), bool)
    for q in (
        [(908, 420), (922, 418), (960, 428), (1000, 433), (1100, 433), (1172, 431), (1166, 440), (1166, 452), (1150, 462), (1100, 466), (1000, 462), (960, 460), (930, 456), (916, 446)],
        [(933, 483), (1000, 487), (1060, 492), (1150, 494), (1156, 500), (1152, 511), (1060, 508), (1000, 502), (934, 496)],
        [(951, 458), (975, 458), (976, 640), (980, 650), (980, 662), (976, 667), (958, 669), (950, 667), (946, 658), (947, 649), (951, 640)],
        [(1103, 464), (1127, 464), (1136, 660), (1141, 668), (1144, 672), (1143, 684), (1138, 690), (1120, 690), (1111, 684), (1109, 669), (1111, 662)],
    ):
        torii |= poly(d.shape, q)
    # ほこらの山。下のふちは、岩と砂の境の暗い線どおり
    suso = [(1600, 628), (1575, 634), (1560, 646), (1556, 662), (1519, 662), (1512, 658), (1490, 660), (1470, 664), (1440, 667), (1395, 667), (1376, 668), (1368, 673), (1363, 678), (1360, 684), (1332, 684), (1326, 679), (1298, 679), (1290, 684), (1236, 684), (1226, 676),
            (1200, 668), (1160, 668), (1145, 666), (1100, 664), (1085, 660), (1050, 657), (1022, 656), (1015, 652), (1000, 650), (980, 648), (945, 646), (935, 643), (925, 640), (905, 640), (862, 638)]
    yama = poly(d.shape, [(858, 600), (880, 545), (912, 502), (940, 487), (1010, 484), (1062, 480), (1062, 330), (1032, 322), (1100, 262), (1150, 215), (1200, 168), (1300, 180), (1380, 230), (1460, 290), (1553, 345), (1556, 480), (1600, 486)] + suso)
    # もとの影を、同じ高さの影の無い砂で消す
    zone = poly(d.shape, [(936, 664), (986, 664), (1004, 700), (1100, 716), (1104, 686), (1150, 686), (1176, 740), (1250, 834), (1180, 834), (820, 784), (820, 742), (890, 716)]) | poly(d.shape, [(842, 641), (872, 641), (860, 680), (806, 680), (806, 660)])
    kage = cv2.dilate((zone & (y < row * 0.9)).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    todo = cv2.dilate((zone & (y < row * 0.84)).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    todo[:664, 900:] = False
    todo[:642] = False
    todo &= ~torii
    keshi = todo.copy()
    thing = cv2.dilate((np.abs(y - row) > 26).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    a = d.copy()
    for off in (-330, -290, -380, -250, -430, 280, 330, 240, 380, -480, 430):
        x = np.arange(W) + off
        v = (x >= 0) & (x < W)
        x = np.clip(x, 0, W - 1)
        put = todo & (~kage & ~thing)[:, x] & v[None, :]
        a[put] = d[:, x][put]
        todo &= ~put
    if todo.any():
        a = cv2.inpaint(np.uint8(np.clip(a, 0, 255)), todo.astype(np.uint8), 4, cv2.INPAINT_TELEA).astype(np.float32) * todo[..., None] + a * ~todo[..., None]
    # 写した砂の明るさを、まわりの砂にそろえる（ぼかした色の比を掛ける）
    soto = (~keshi & ~kage & ~thing & ~torii & ~yama & (np.arange(H)[:, None] > 664)).astype(np.float32)[..., None]
    naka = keshi.astype(np.float32)[..., None]
    G = lambda v: cv2.GaussianBlur(v, (0, 0), 20)
    wo, wi = G(soto[..., 0])[..., None], G(naka[..., 0])[..., None]
    k = (G(d * soto) / np.maximum(wo, 1e-4)) / np.maximum(G(a * naka) / np.maximum(wi, 1e-4), 1)
    a = np.where(keshi[..., None] & (wo > 0.02), a * np.clip(k, 0.82, 1.2), a)
    b = a.copy()
    # 影を落とす物と、その足もとの線。ほこらは岩の台地の上にあるので、台地が無いとしたら立っている高さで書く
    iwa = poly(d.shape, suso + [(862, 632), (880, 592), (905, 572), (935, 560), (980, 556), (1040, 562), (1100, 570), (1150, 584), (1200, 588), (1350, 590), (1400, 596), (1440, 566), (1500, 540), (1600, 536)])
    yane = poly(d.shape, [(1033, 318), (1062, 326), (1062, 600), (1380, 600), (1537, 480), (1540, 350), (1553, 345), (1500, 315), (1440, 265), (1400, 205), (1215, 160), (1212, 152), (1190, 152), (1186, 172), (1130, 235), (1080, 280)])
    ikari = poly(d.shape, [(812, 592), (826, 588), (834, 612), (842, 628), (856, 630), (858, 638), (838, 640), (826, 636), (818, 616)]) | poly(d.shape, [(856, 636), (866, 638), (876, 600), (894, 575), (894, 560), (884, 556), (872, 562), (872, 578), (862, 604)]) | poly(d.shape, [(866, 630), (884, 634), (898, 612), (908, 606), (906, 622), (898, 638), (868, 640)])
    M = lambda m, line: (d[:700], m[:700], 0, 700, 1.0, line)
    shadow(b, [M(torii, [(963, 668), (1127, 690)]), M(iwa, suso[::-1]), M(yane, [(1033, 582), (1380, 585), (1537, 470)]), M(ikari, [(812, 639), (908, 640)])], "yu", hi=899, LONG=707.0)
    # 小さな切れはしは消す
    m = (b.sum(2) < a.sum(2) * 0.93).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    chiri = np.isin(lab, [i for i in range(1, n) if st[i, 4] < 60])
    b[chiri] = a[chiri]
    # 影は地面にだけ落とす。影の中の白い石は、青くせずに暗くする
    mieru = (lum(d) > 150) & (np.arange(H)[:, None] > 660) & (d[..., 2] > 96)
    ishi = (cv2.dilate(mieru.astype(np.uint8), np.ones((17, 13), np.uint8)) > 0) & (d[..., 0] - d[..., 2] < 46) & (m > 0) & ~torii & ~yama
    ishi = cv2.morphologyEx(ishi.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) > 0
    b[ishi] = a[ishi] * np.array([0.6, 0.58, 0.62], np.float32)
    ue = torii | yama | ikari
    b[ue] = a[ue]
    return b


def port_x():
    # 夜の港。右のはしだけが、夕方の鐘の浜のまま（丸い膜の中）
    a = port_yoru()
    k = kane("umi", ie=False, mado=True, hazusu=False)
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


MAKE = {"hill_yoru": hill_yoru, "port_yoru": port_yoru, "home_yoru": home_yoru, "lhtop_yoru": lambda: lhtop(False), "lhtop_akari": lambda: lhtop(True), "kane_dusk": kane_dusk, "kane_x_umi": lambda: kane("umi"), "kane_x_yoru": lambda: kane("yoru"), "kane_x_asa": lambda: kane("asa"), "kane_oya": lambda: kane("oya"), "kane_oya_ato": lambda: kane("ato"), "port_x": port_x, "shrine_dusk": hokora, "kuchi_naka": kuchi_naka}
if __name__ == "__main__":
    out, write = sys.argv[1], "--write" in sys.argv
    for n in [v for v in sys.argv[2:] if not v.startswith("--")]:
        a = np.clip(MAKE[n](), 0, 255).astype(np.uint8)
        im = Image.fromarray(a)
        im.save(os.path.join(out, "y_" + n + ".png"))
        if write:
            im.save(f"assets/bg_{n}.jpg", quality=90 if n in ("kane_dusk", "shrine_dusk") else 86)
            print(n, im.size, os.path.getsize(f"assets/bg_{n}.jpg") // 1024, "KB")
