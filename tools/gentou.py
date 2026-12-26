# 終章の一枚絵の部品を、今ある絵から組む（新しい絵は使わない。src/gentou.js が動かして見せる）。
#   python tools/gentou.py 出力先 名前… [--write]
# 背景の点は「2点ひと組」なので、部品もそろえる（dots）。
import os, sys
import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yoru as Y

lum, smooth, poly, night = Y.lum, Y.smooth, Y.poly, Y.night
bg = lambda n: Y.load("bg_" + n)


def spr(n):
    return np.asarray(Image.open(f"assets/{n}.png").convert("RGBA")).astype(np.float32)


def dots(a, w, h, sharp=0.5):
    # w×h の大きさへ、2点ひと組のドットで縮める（a は RGB か RGBA。透けは型ぬきのまま）
    w2, h2 = max(1, int(w) // 2), max(1, int(h) // 2)
    if a.shape[2] == 4:
        k = a[..., 3:] / 255
        p = cv2.resize(a[..., :3] * k, (w2, h2), interpolation=cv2.INTER_AREA)
        q = cv2.resize(a[..., 3], (w2, h2), interpolation=cv2.INTER_AREA)[..., None]
        c = p / np.maximum(q / 255, 1e-3)
        c = np.concatenate([c, np.where(q > 118, 255, 0)], 2)
    else:
        c = cv2.resize(a, (w2, h2), interpolation=cv2.INTER_AREA)
    if sharp:
        b = cv2.GaussianBlur(c[..., :3], (0, 0), 1.0)
        c[..., :3] = np.clip(c[..., :3] + (c[..., :3] - b) * sharp, 0, 255)
    return cv2.resize(c, (w2 * 2, h2 * 2), interpolation=cv2.INTER_NEAREST)


def over(dst, src, x, y):
    # 透ける絵を重ねる（どちらも RGBA、または dst が RGB）
    h, w = src.shape[:2]
    H, W = dst.shape[:2]
    x, y = int(round(x / 2)) * 2, int(round(y / 2)) * 2
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x0 >= x1 or y0 >= y1:
        return
    s = src[y0 - y : y1 - y, x0 - x : x1 - x]
    d = dst[y0:y1, x0:x1]
    k = s[..., 3:] / 255
    if dst.shape[2] == 4:
        a = k + d[..., 3:] / 255 * (1 - k)
        d[..., :3] = (
            s[..., :3] * k + d[..., :3] * d[..., 3:] / 255 * (1 - k)
        ) / np.maximum(a, 1e-4)
        d[..., 3:] = a * 255
    else:
        d[:] = s[..., :3] * k + d * (1 - k)


def man(n, h, flip=False, grade=None, cut=None):
    # 人を高さ h で。cut＝上から何割を使うか（座っている・縁の向こうに立っている）
    a = spr(n)
    if flip:
        a = a[:, ::-1]
    if cut:
        a = a[: int(a.shape[0] * cut)]
        h = h * cut
    a = dots(a, a.shape[1] * h / a.shape[0], h)
    if grade:
        a[..., :3] = grade(a[..., :3])
    return a


def seat(n, h, col=(12, 13, 26), rim=None, side=0, flip=False):
    # 座っている人の影。頭から腰までと、組んだ足。rim＝光の当たるふちの色、side＝光の来る向き（-1 左 1 右 0 向こう側）
    a = spr(n)
    if flip:
        a = a[:, ::-1]
    top = a[: int(a.shape[0] * 0.66)]
    w, hh = int(top.shape[1] * h / a.shape[0]), int(h * 0.66)
    t = dots(top, w, hh, 0)
    pad = int(h * 0.12) // 2 * 2
    W2 = t.shape[1] + pad * 2
    H2 = t.shape[0] + int(h * 0.07) // 2 * 2
    m = np.zeros((H2, W2), np.float32)
    m[: t.shape[0], pad : pad + t.shape[1]] = t[..., 3]
    body = np.where(m[int(t.shape[0] * 0.62) : t.shape[0]].max(0) > 0)[0]
    cx, half = (body.min() + body.max()) / 2, (body.max() - body.min()) / 2 + pad * 0.62
    X, Yy = np.meshgrid(np.arange(W2) // 2 * 2, np.arange(H2) // 2 * 2)
    lap = ((X - cx) / half) ** 2 + ((Yy - (H2 - h * 0.075)) / (h * 0.1)) ** 2 < 1
    m = np.where(lap, 255, m)
    out = np.zeros((H2, W2, 4), np.float32)
    out[..., :3] = col
    out[..., 3] = m
    if rim is not None:
        k = m > 0
        if side == 0:
            e = k & ~np.roll(k, 2, 0)
            e |= k & ~np.roll(k, 2, 1) | k & ~np.roll(k, -2, 1)
        else:
            e = k & ~np.roll(k, -2 * side, 1)
            e |= k & ~np.roll(np.roll(k, -2 * side, 1), 2, 0)
        out[e, :3] = rim
    return out


def feather(a, l, t, r, b, k=1.0):
    # 四方のふちを、ぼかして消す（RGB → RGBA）
    H, W = a.shape[:2]
    X, Yy = np.meshgrid(np.arange(W), np.arange(H))
    m = np.ones((H, W), np.float32)
    for v, n in ((X, l), (Yy, t), (W - 1 - X, r), (H - 1 - Yy, b)):
        if n:
            m *= smooth(v / float(n))
    return np.concatenate([np.clip(a[..., :3], 0, 255), (m * 255 * k)[..., None]], 2)


# ---- アトサキ号（夜）。艫の灯と、舳先の白い糸の明かりで見える ----
RAIL = [
    (30, 334),
    (110, 345),
    (175, 360),
    (245, 378),
    (396, 378),
    (440, 361),
    (500, 346),
    (552, 328),
    (580, 306),
    (700, 306),
    (700, 520),
    (0, 520),
    (0, 334),
]


def fune(
    crew,
    dark=(9, 12, 30),
    mid=(44, 58, 104),
    high=(150, 172, 224),
    keep=0.5,
    bow=1.0,
    stern=1.0,
):
    ship = spr("obj_atosaki")
    H, W = ship.shape[:2]
    # 綱や手すりのふちに残る明るい点は、夜には白い線に見えるので沈める
    al = ship[..., 3] > 0
    rim = al & (cv2.dilate((~al).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
    c3 = ship[..., :3]
    pale = (lum(c3) > 104) & (c3.max(-1) - c3.min(-1) < 62)
    sail = cv2.dilate(cv2.erode((lum(c3) > 150).astype(np.uint8), np.ones((9, 9), np.uint8)), np.ones((21, 21), np.uint8)) > 0
    k = rim & pale & ~sail
    k[290:360, 0:44] = False
    ship[k, :3] = (58, 34, 30)
    TOP = 40
    c = np.zeros((H + TOP, W, 4), np.float32)
    # 艫の上の人は、手すりの向こう
    for n, x, foot, h, fl in crew:
        if foot < 300:
            m = man(n, h, fl)
            over(c, m, x - m.shape[1] / 2, TOP + foot - m.shape[0])
    over(c, ship, 0, TOP)
    for n, x, foot, h, fl in crew:
        if foot >= 300:
            m = man(n, h, fl)
            over(c, m, x - m.shape[1] / 2, TOP + foot - m.shape[0])
    front = ship * poly(ship.shape, RAIL)[..., None]
    over(c, front, 0, TOP)
    day = c[..., :3].copy()
    a = night(day, dark=dark, mid=mid, high=high, gam=0.95, keep=keep)
    lx, ly = 20, TOP + 298
    Y.lit(a, day, lx + 30, ly - 20, 330, (255, 176, 92), 1.05 * stern, 230)
    Y.lit(a, day, 650, TOP + 260, 250, (190, 220, 255), 0.55 * bow, 210)
    # 灯の硝子
    g = poly(a.shape, [(12, ly - 14), (29, ly - 14), (31, ly + 12), (10, ly + 12)]) & (
        lum(day) > 90
    )
    a[g] = np.array([255, 226, 150]) * min(1, stern) + a[g] * (1 - min(1, stern))
    return np.concatenate([np.clip(a, 0, 255), c[..., 3:]], 2)


CREW = [
    ("walk_sayo", 118, 262, 96, False),
    ("walk_migiwa", 172, 362, 96, False),
    ("walk_ganji", 282, 366, 98, False),
    ("walk_hayase", 336, 368, 98, False),
    ("walk_homura", 452, 356, 84, False),
    ("walk_tsugumi", 500, 350, 74, False),
    ("walk_nagi", 542, 344, 90, False),
]


# ---- 水平線に浮かぶ、昔の時代 ----
def m_oya():
    # 20年前。灯台の丘の下、地下の窓の赤い灯と、石のそばに座る若い男
    a = Y.hill_yoru()
    c = a[60:700, 1240:2380].copy()
    d = bg("hill_now")[60:700, 1240:2380]
    ox, oy = 1240, 60
    # 沖の海は、水平線のほうへ暗く沈める（船の海の水平線と、二重に見えないように）
    Yy = np.arange(c.shape[0])[:, None]
    sea = (c[..., 2] > c[..., 0] * 1.35) & (Yy > 172) & (Yy < 400) & (np.arange(c.shape[1])[None] > 474)
    k = (0.3 + 0.62 * smooth((Yy - 176) / 190.0))[..., None]
    c = np.where(sea[..., None], c * k + np.array([12, 18, 44]) * (1 - k), c)
    # 口を、ひとまわり大きな窓にする
    x0, y0, x1, y1 = 1786 - ox, 470 - oy, 1908 - ox, 652 - oy
    w = np.zeros((y1 - y0, x1 - x0, 3), np.float32)
    t = np.linspace(0, 1, y1 - y0)[:, None, None]
    u = np.linspace(-1, 1, x1 - x0)[None, :, None]
    w += np.array([255, 92, 44]) * (0.34 + 0.8 * t) * (1 - 0.45 * u**2)
    w += np.array([120, 90, 40]) * np.exp(
        -(((u + 0.35) / 0.3) ** 2) - ((t - 0.62) / 0.3) ** 2
    )
    arch = poly(
        w.shape,
        [
            (0, y1 - y0),
            (0, 34),
            (14, 12),
            (40, 0),
            (82, 0),
            (108, 12),
            (121, 34),
            (121, y1 - y0),
        ],
    )
    q = arch.astype(np.float32)[..., None]
    edge = cv2.dilate(np.pad(arch.astype(np.uint8), 12), np.ones((19, 19), np.uint8)) > 0
    f = c[y0 - 12 : y1 + 12, x0 - 12 : x1 + 12]
    f[edge] = f[edge] * 0.35 + np.array([74, 34, 40]) * 0.65
    c[y0:y1, x0:x1] = c[y0:y1, x0:x1] * (1 - q) + np.clip(w, 0, 255) * q
    # 石と、座っている男（火を見ている）
    st = poly(
        c.shape,
        [
            (x0 + 8, y1),
            (x0 + 10, y1 - 44),
            (x0 + 20, y1 - 58),
            (x0 + 42, y1 - 58),
            (x0 + 50, y1 - 42),
            (x0 + 52, y1),
        ],
    )
    c[st] = (40, 12, 16)
    s = seat("npc_father", 116, (26, 7, 14), (255, 170, 96), -1, True)
    over(c, s, x0 + 50, y1 - s.shape[0] + 2)
    Y.glow(c, (x0 + x1) / 2, y1 - 40, 260, (255, 84, 44), 0.5, 200)
    return feather(dots(c, 780, 438), 150, 190, 170, 70)


def m_sail():
    # 150年前。夜の澪標。会所の窓に灯が1つ、帳面を持つ検め役
    d = bg("mio_sail")
    H, W = d.shape[:2]
    a = night(
        d, dark=(5, 8, 24), mid=(30, 42, 84), high=(112, 136, 196), gam=1.25, keep=0.3
    )
    sky = Y.sky_mask(d, 200, 120)
    s = Y.stars(W, 446)
    q = cv2.GaussianBlur(sky.astype(np.float32), (3, 3), 0)[..., None]
    a[:446] = a[:446] * (1 - q[:446]) + s * q[:446]
    # 会所の玄関の灯
    Y.lit(a, d, 432, 600, 250, (255, 176, 92), 1.15, 200)
    box = (412, 612, 452, 676)
    a[box[1] : box[3], box[0] : box[2]] = (255, 196, 108)
    Y.glow(a, 432, 640, 170, (255, 168, 80), 0.6, 150)
    m = man("npc_aratame", 118)
    lit = m.copy()
    lit[..., :3] = np.clip(
        night(
            m[..., :3],
            dark=(6, 8, 22),
            mid=(46, 52, 88),
            high=(168, 164, 180),
            keep=0.6,
        )
        + m[..., :3] * np.array([0.5, 0.33, 0.16]),
        0,
        255,
    )
    over(a, lit, 500, 700 - m.shape[0])
    return feather(dots(a[190:716, 120:1130], 780, 406), 130, 70, 150, 60)


def masonry(w, h, seed=2, base=(150, 132, 112)):
    # 石垣（2点ひと組）
    rng = np.random.default_rng(seed)
    a = np.zeros((h // 2, w // 2, 3), np.float32) + 34
    y = 0
    while y < h // 2:
        n = int(rng.integers(6, 9))
        x = -int(rng.integers(0, 9))
        while x < w // 2:
            m = int(rng.integers(8, 17))
            c = np.array(base, np.float32) * (0.78 + 0.34 * rng.random()) * (1.08 - 0.42 * y / (h / 2))
            b = a[y : y + n - 1, max(0, x) : x + m - 1]
            if b.size:
                b[:] = c + rng.normal(0, 7, b.shape[:2])[..., None]
                b[0] = c * 1.22
                b[-1] = c * 0.66
                b[:, -1:] = c * 0.74
            x += m
        y += n
    return cv2.resize(np.clip(a, 0, 255), (w // 2 * 2, h // 2 * 2), interpolation=cv2.INTER_NEAREST)


def m_past():
    # 300年前。朝の入り江。石垣の湯気（湯気は動かして見せる）と、3本ふえた杭
    W, H = 780, 392
    d = bg("port_past")
    c = d[70:640, 1510:2644]
    y = lum(c)[..., None]
    c = np.clip((c - y) * 1.2 + y * np.array([1.2, 1.1, 1.0]) * 1.1 + np.array([30, 20, 10]) * (1 - y / 255), 0, 255)
    a = dots(c, W, H)
    X, Yy = np.meshgrid(np.arange(W), np.arange(H))
    # 山ぎわの朝の光
    a += (np.exp(-((Yy - 52) / 60.0) ** 2) * np.exp(-((X - 330) / 300.0) ** 2))[..., None] * np.array([104, 66, 16])
    # 杭：1本は古い。3本は、削ったばかりの色
    for x, top, h, col in ((150, 150, 92, (120, 92, 66)), (226, 164, 92, (206, 160, 104)), (298, 176, 94, (214, 168, 110)), (372, 190, 94, (208, 162, 106))):
        for i in range(0, 14, 2):
            k = 0.62 + 0.5 * np.sin((i + 2) / 16 * np.pi)
            a[top : top + h, x + i : x + i + 2] = np.array(col, np.float32) * k
        a[top : top + 4, x + 2 : x + 12] = np.array(col) * 1.16
        a[top + 20 : top + 26, x : x + 14] = (196, 182, 150)
        for yy in range(top + h, top + h + 46, 2):  # 水にうつる
            dx = int(3 * np.sin(yy * 0.6)) // 2 * 2
            a[yy : yy + 2, x + dx : x + 12 + dx] = a[yy : yy + 2, x + dx : x + 12 + dx] * 0.55 + np.array(col) * 0.28
        a[top + h - 2 : top + h, x - 6 : x + 20] = (196, 208, 206)
    # 石垣
    wx, wy = 440, 238
    m = masonry(W - wx, 96)
    a[wy : wy + 96, wx:] = m[:, : W - wx]
    a[wy + 96 : wy + 102, wx - 4 :] *= 0.5
    a[wy - 6 : wy, wx - 4 :] = (214, 192, 156)
    a[wy - 8 : wy - 6, wx - 4 :] = (240, 220, 180)
    grade = lambda v: np.clip(v * np.array([1.08, 0.98, 0.86]) + np.array([12, 6, 0]), 0, 255)
    for n, x, h, fl in (("npc_guard", 690, 104, True), ("npc_ko", 612, 80, True)):
        v = man(n, h, fl, grade)
        over(a, v, x - v.shape[1] / 2, wy - 6 - v.shape[0])
    v = man("npc_kajika", 92, True, grade)
    over(a, v, 470, wy - 6 - v.shape[0])
    # 鍋と火（湯気の元は x=560 y=192）
    pot = poly(a.shape, [(540, 204), (580, 204), (584, 214), (576, 230), (544, 230), (536, 214)])
    a[pot] = (46, 40, 46)
    a[204:208, 538:582] = (108, 98, 100)
    a[226:232, 546:574] = (255, 150, 60)
    a[228:232, 552:568] = (255, 220, 130)
    return feather(a, 130, 50, 130, 70)


def m_kodai():
    # 3000年前。塔船の船尾で、綱をたぐる年寄り
    d = bg("kare_kodai")
    H, W = d.shape[:2]
    a = night(d, dark=(6, 10, 30), mid=(34, 52, 100), high=(150, 172, 214), gam=1.12, keep=0.4)
    X, Yy = np.meshgrid(np.arange(W), np.arange(H))
    # 空は、上ほど暗く
    sky = (Yy < 414) & (d[..., 2] > 150) & (d[..., 2] - d[..., 0] > 24)
    sky = cv2.GaussianBlur(cv2.morphologyEx(sky.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)).astype(np.float32), (3, 3), 0)[..., None]
    a = a * (1 - sky * (1 - (0.42 + 0.58 * np.clip(Yy / 414.0, 0, 1)[..., None] ** 1.3)))
    # 右の丸い日は、夜には月に見えるので消す
    q = smooth((74 - np.hypot(X - 1507, Yy - 350)) / 26.0)[..., None]
    a = a * (1 - q) + a[:, 1572:1590].mean(1)[:, None, :] * q
    # 桟橋のある所は、海に
    pier = poly(d.shape, [(1344, 716), (1424, 418), (1590, 418), (1590, 716), (1560, 760), (1330, 760)])
    pier |= (Yy > 690) & ~poly(d.shape, [(1080, 560), (1440, 560), (1360, 720), (1160, 730), (1080, 690)])
    fill = np.zeros_like(a) + a[640:700, 180:200].mean((0, 1))
    n = cv2.GaussianBlur(np.random.default_rng(4).normal(0, 1, (H, W)).astype(np.float32), (41, 1), 0) * 60
    fill += np.clip(n, -10, 20)[..., None]
    q = cv2.GaussianBlur(pier.astype(np.float32), (5, 5), 0)[..., None]
    a = a * (1 - q) + fill * q
    Y.lit(a, d, 1291, 200, 150, (255, 176, 92), 0.7)
    Y.glow(a, 1291, 194, 100, (255, 176, 84), 0.7)
    # 綱をたぐるオモリ（腰から下は、船べりの向こう）
    m = man("npc_omori", 124, False, lambda c: np.clip(night(c, dark=(12, 16, 38), mid=(84, 100, 140), high=(226, 230, 236), keep=0.45), 0, 255), 0.7)
    over(a, m, 1374, 384 - m.shape[0])
    pts = np.array([[1424 + 26 * np.sin(t * 1.4), 350 + 350 * t ** 1.25] for t in np.linspace(0, 1, 40)], np.int32)
    cv2.polylines(a, [pts], False, (176, 170, 152), 3)
    return feather(dots(a[90:720, 560:1590], 740, 452), 170, 120, 120, 80)


def m_taiko():
    # 1万年前。暗い渚の火。海に背を向けて座る人たち（海から見る）
    W, H = 820, 380
    a = np.zeros((H, W, 3), np.float32)
    s = Y.stars(1600, 446)
    a[:] = cv2.resize(s[120:446, 300:1100], (W, H), interpolation=cv2.INTER_AREA)
    X, Yy = np.meshgrid(np.arange(W), np.arange(H))
    # 陸：低い丘
    top = (
        232
        - 26 * np.sin(np.arange(W) * 0.008 + 0.6)
        - 10 * np.sin(np.arange(W) * 0.031)
        - 5 * np.sin(np.arange(W) * 0.09)
    )
    land = Yy > top[None, :]
    a[land] = (7, 9, 20)
    # 白い岩
    d = bg("nagisa_taiko_yoru")
    r = d[180:600, 1200:1600]
    rm = poly(
        r.shape,
        [
            (116, 20),
            (170, 14),
            (222, 24),
            (232, 130),
            (270, 250),
            (276, 370),
            (300, 400),
            (60, 400),
            (52, 340),
            (84, 240),
            (100, 120),
        ],
    )
    rk = np.concatenate([r, (rm * 255.0)[..., None]], 2)
    rk = dots(rk, 210, 220)
    over(a, rk, 560, 300 - 220)
    # 砂
    sand = Yy > 296 + 4 * np.sin(np.arange(W) * 0.02)[None, :]
    a[sand] = (30, 27, 34)
    rng = np.random.default_rng(3)
    n = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (25, 1), 0) * 26
    a[sand] += np.clip(n, -6, 9)[sand][:, None]
    # 火のまわりの明かり
    fx, fy = 380, 306
    lum0 = a.copy()
    Y.glow(a, fx, fy - 20, 330, (255, 140, 60), 0.46, 210)
    q = np.clip(1 - np.hypot((X - fx) / 380, (Yy - fy) / 170), 0, 1)[..., None]
    a += lum0 * q * np.array([3.2, 1.9, 0.9])
    # 火
    for w, h, col in (
        (44, 74, (255, 96, 30)),
        (32, 56, (255, 160, 50)),
        (18, 36, (255, 232, 150)),
    ):
        m = (
            np.abs((X - fx) // 2 * 2) / (w / 2)
            < np.sqrt(np.clip((Yy - (fy + 6 - h)) / h, 0, 1))
            * np.clip((fy + 8 - Yy) / (h * 0.35), 0, 1)
        ) & (Yy < fy + 6)
        a[m] = col
    # 座っている人（背中と、火に照らされた肩のふち）
    for n, x, h, side, fl in (
        ("npc_watariko", 262, 92, 1, False),
        ("npc_yadori", 196, 118, 1, True),
        ("npc_murako", 322, 88, 1, False),
        ("npc_wataribaba", 470, 112, -1, True),
        ("npc_hiwa", 536, 94, -1, False),
        ("npc_toyo", 128, 116, 1, False),
        ("npc_wakamono", 420, 104, -1, False),
    ):
        s = seat(n, h, (10, 8, 14), (255, 150, 74), side, fl)
        over(a, s, x - s.shape[1] / 2, 330 - s.shape[0] + (4 if h < 100 else 8))
    return feather(dots(a, W, H, 0), 170, 90, 170, 44)


def m_misago():
    # こちらを向いて立っている、ミサゴ（火を背に）
    a = man(
        "npc_misago",
        126,
        False,
        lambda c: np.clip(
            night(c, dark=(8, 8, 18), mid=(70, 60, 66), high=(220, 190, 160), keep=0.6),
            0,
            255,
        ),
    )
    k = a[..., 3] > 0
    e = (k & ~np.roll(k, 2, 1)) | (k & ~np.roll(k, 2, 0))
    a[e, :3] = (255, 164, 84)
    return a


# ---- 火の中に見える日々 ----
def limb(a, pts, w, col, ink=(22, 20, 36), px=3, hand=None):
    # 腕（太い線）を、px ひと組のドットで描き足す。hand＝先に付ける手の色
    H, W = a.shape[:2]
    m = np.zeros((H, W), np.uint8)
    cv2.polylines(m, [np.array(pts, np.int32)], False, 1, w)
    o = cv2.dilate(m, np.ones((px * 2 + 1, px * 2 + 1), np.uint8))
    h = np.zeros((H, W), np.uint8)
    if hand is not None:
        cv2.circle(h, tuple(int(v) for v in pts[-1]), int(w * 0.52), 1, -1)
    ho = cv2.dilate(h, np.ones((px * 2 + 1, px * 2 + 1), np.uint8))

    def q(k):
        s_ = k[px // 2 :: px, px // 2 :: px]
        return np.kron(s_, np.ones((px, px), np.uint8))[:H, :W] > 0

    def fill(k, c):
        k = q(k)
        k = k[:H, :W]
        v = np.zeros((H, W), bool)
        v[: k.shape[0], : k.shape[1]] = k
        a[v, :3] = c
        a[v, 3] = 255

    fill(o, ink)
    fill(ho, ink)
    fill(m, col)
    sh = np.roll(m, w // 3, 0) & m
    fill(sh, tuple(np.array(col) * 0.74))
    if hand is not None:
        fill(h, hand)


COAT = (46, 66, 118)
SKIN = (232, 152, 98)
HOME = (480, 330, 1330, 808)  # 卓のある所
TABLE = [(571, 654), (612, 602), (843, 602), (868, 654), (866, 668), (857, 668), (857, 742), (584, 742), (584, 668), (571, 666)]


def onigiri(a, x, y, s=15):
    # 握り飯（足もと x, y）。2点ひと組
    X, Yy = np.meshgrid(np.arange(a.shape[1]) // 2 * 2, np.arange(a.shape[0]) // 2 * 2)
    v = (y - Yy) / s
    m = (v >= 0) & (v < 1) & (np.abs(X - x) < s * 0.62 * (1.02 - v * 0.74) + 2)
    e = m & ~(cv2.erode(m.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
    a[m, :3] = (246, 242, 230)
    a[m & (X - x > s * 0.16), :3] = (214, 208, 200)
    a[e, :3] = (120, 104, 98)


def tabletop(d, plates):
    # 卓の皿を片づけて、置きなおす。plates＝[(まんなか x, y)]
    a = d.copy()
    top = poly(d.shape, [(578, 650), (614, 606), (840, 606), (862, 650)])
    y = lum(d)
    dish = cv2.dilate(((y > 88) & top).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    rng = np.random.default_rng(5)
    keep = d[598:632, 688:764].copy()
    km = cv2.morphologyEx((lum(keep) > 92).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    km = cv2.dilate(km, np.ones((3, 3), np.uint8)) > 0
    for yy in range(602, 654, 2):
        ok = np.where(top[yy] & ~dish[yy])[0]
        if len(ok) < 24:
            ok = np.where(top[646] & ~dish[646])[0]
            line = d[646]
        else:
            line = d[yy]
        x = 574
        while x < 866:
            n = int(rng.integers(6, 22)) // 2 * 2
            s0 = int(rng.choice(ok[: max(1, len(ok) - n)]))
            seg = line[s0 : s0 + 2].mean(0) * (0.95 + 0.1 * rng.random())
            k = (dish | (y > 86))[yy, x : x + n] & top[yy, x : x + n]
            a[yy : yy + 2, x : x + n][:, k[: a[yy, x : x + n].shape[0]]] = seg
            x += n
    for x, yy in plates:
        h, w = km.shape
        r = a[yy - h // 2 : yy - h // 2 + h, x - w // 2 : x - w // 2 + w]
        r[km] = keep[km]
    return a


def hearth(a, k=1.0, col=(255, 206, 140)):
    # 部屋を、朝の金色の光で満たす
    H, W = a.shape[:2]
    X, Yy = np.meshgrid(np.arange(W), np.arange(H))
    q = np.clip(1 - np.hypot((X - W * 0.86) / (W * 0.95), (Yy - H * 0.35) / (H * 1.1)), 0, 1)[..., None]
    return np.clip(a * (1.0 + 0.85 * q * k) * np.array([1.12, 1.0, 0.84]) + q ** 2 * np.array(col) * 0.16 * k, 0, 255)


def home_view(d, people=(), box=HOME):
    # 家の中の一枚。people＝[(絵, x, 足もと y, 高さ, 左向き)]（卓の向こうに立つ）
    k = 1280 / (box[2] - box[0])
    a = dots(d[box[1] : box[3], box[0] : box[2]], 1280, 720)
    keep = a.copy()
    for n, x, foot, h, fl in people:
        m = man(n, h * k, fl)
        over(a, m, (x - box[0]) * k - m.shape[1] / 2, (foot - box[1]) * k - m.shape[0])
    t = poly(a.shape, [((x - box[0]) * k, (y - box[1]) * k) for x, y in TABLE])
    a[t] = keep[t]
    return a, k


def mi1():
    import hashira

    d = hashira.home("home_now")
    d = tabletop(d, [(652, 636), (726, 618), (796, 636)])
    for x, y in ((644, 636), (662, 638), (718, 618), (736, 620), (788, 636), (806, 638)):
        onigiri(d, x, y, 15)
    a, k = home_view(d, [("npc_father_w", 672, 668, 158, False), ("npc_mother", 792, 666, 150, True)])
    return hearth(a)


def mi5(n):
    import hashira

    d = hashira.home("home_now", [])
    d = tabletop(d, [(676, 632), (774, 632)] if n == 2 else [(724, 628)])
    a, k = home_view(d)
    # 日の傾いた、うす暗い部屋
    y = lum(a)[..., None]
    a = np.clip((a * 0.6 + y * 0.4) * np.array([1.16, 0.96, 0.86]) + 4, 0, 255)
    return a


def mi3():
    import hashira

    d = hashira.home("home_now", [(690, 920, 28)])
    box = (760, 392, 1400, 752)
    k = 2
    a = dots(d[box[1] : box[3], box[0] : box[2]], 1280, 720)
    at = lambda x, y: (int((x - box[0]) * k), int((y - box[1]) * k))
    m = man("npc_mother", 150 * k, True)
    x, y = at(1132, 760)
    over(a, m, x - m.shape[1] / 2, y - m.shape[0])
    m = man("npc_father", 158 * k, True)
    x, y = at(1020, 764)
    c = np.concatenate([a, np.full(a.shape[:2] + (1,), 255, np.float32)], 2)
    over(c, m, x - m.shape[1] / 2, y - m.shape[0])
    sx, sy = at(998, 684)
    hx, hy = at(960, 676)
    limb(c, [(sx, sy), ((sx + hx) // 2 + 4, sy + 6), (hx, hy)], 28, COAT, px=4, hand=SKIN)
    return hearth(c[..., :3], 0.55)


def te(f):
    # 手を振る父（f＝0・1 の2コマ）
    a = np.zeros((300, 210, 4), np.float32)
    b = spr("npc_father_w")
    arm = poly(b.shape, [(121, 138), (144, 138), (144, 200), (116, 200), (119, 170)])
    b[arm] = 0
    a[50:300, 20:164] = b
    top = (182, 92) if f == 0 else (158, 80)
    mid = (168, 132) if f == 0 else (158, 128)
    limb(a, [(139, 180), mid, top], 18, COAT, px=3, hand=SKIN)
    return a


def mi2():
    # 桟橋。沖に、日が2つ
    W, H = 1280, 720
    d = bg("nagisa_taiko")
    X, Yy = np.meshgrid(np.arange(W), np.arange(H))
    g = np.array([[120, 122, 158], [186, 150, 150], [240, 176, 126], [255, 214, 142], [255, 236, 178]], np.float32)
    t = np.clip(np.arange(H) / 330.0, 0, 1)
    sky = np.stack([np.interp(t, [0, 0.35, 0.65, 0.88, 1], g[:, c]) for c in range(3)], 1)[:, None, :].repeat(W, 1)
    cl = cv2.resize(d[40:440, 0:700], (W, 330), interpolation=cv2.INTER_AREA)
    det = lum(cl) - cv2.GaussianBlur(lum(cl), (0, 0), 40)
    sky[:330] = np.clip(sky[:330] + det[..., None].clip(-20, 50) * np.array([0.9, 0.7, 0.5]), 0, 255)
    a = sky
    for sx, sy, r_ in ((470, 236, 46), (930, 262, 38)):
        q = np.clip(1 - np.hypot(X - sx, Yy - sy) / 330, 0, 1)[..., None] ** 2
        a = np.clip(a + q * np.array([110, 84, 40]), 0, 255)
        a[(X - sx) ** 2 + (Yy - sy) ** 2 < r_**2] = (255, 250, 222)
    w1 = Y.water(a[:330], W, H - 330, seed=5, dim=0.8, tone=(0.84, 0.86, 1.0), spark=0.42, sx=470, sc=(255, 240, 196))
    w2 = Y.water(a[:330], W, H - 330, seed=9, dim=0.8, tone=(0.84, 0.86, 1.0), spark=0.42, sx=930, sc=(255, 236, 190))
    a[330:] = np.maximum(w1, w2)
    # 桟橋（板と杭）
    rng = np.random.default_rng(7)
    for yy in range(430, 720, 2):
        u = (yy - 430) / 290.0
        x0, x1 = int(560 - 250 * u) // 2 * 2, int(720 + 250 * u) // 2 * 2
        plank = int(np.log(1 + u * 9) * 9)
        c = np.array([150, 104, 70], np.float32) * (0.72 + 0.12 * ((plank * 7) % 5) / 4 + 0.16 * u)
        edge = int(np.log(1 + (u + 0.006) * 9) * 9) != plank
        a[yy : yy + 2, x0:x1] = c * (0.45 if edge else 1) + rng.normal(0, 3, (1, (x1 - x0), 1))
        a[yy : yy + 2, x0 : x0 + 4] *= 0.6
        a[yy : yy + 2, x1 - 4 : x1] *= 0.6
    for u in (0.03, 0.3, 0.72):
        for sgn in (-1, 1):
            x = 640 + sgn * (80 + 250 * u)
            yy = 430 + 290 * u
            w = int(12 + 20 * u) // 2 * 2
            h = int(40 + 70 * u) // 2 * 2
            x, yy = int(x - w / 2) // 2 * 2, int(yy) // 2 * 2
            for i in range(0, w, 2):
                a[yy - h : yy + 14, x + i : x + i + 2] = np.array([126, 84, 56]) * (0.5 + 0.6 * np.sin((i + 1) / w * np.pi))
            a[yy - h : yy - h + 4, x : x + w] = (212, 168, 118)
    return dots(a, W, H, 0)


# ---- 港の小さな鐘・大鍋（物の絵） ----
WOOD, WOOD_D, WOOD_L = (112, 80, 60), (52, 34, 34), (168, 124, 88)


def bar(a, x0, y0, x1, y1, col=WOOD, hi=WOOD_L, lo=WOOD_D):
    # 角材（2点ひと組・輪かくつき）
    a[y0:y1, x0:x1] = (24, 18, 26, 255)
    a[y0 + 2 : y1 - 2, x0 + 2 : x1 - 2, :3] = col
    if x1 - x0 > y1 - y0:
        a[y0 + 2 : y0 + 4, x0 + 2 : x1 - 2, :3] = hi
        a[y1 - 4 : y1 - 2, x0 + 2 : x1 - 2, :3] = lo
        for x in range(x0 + 8, x1 - 8, 18):
            a[(y0 + y1) // 4 * 2 : (y0 + y1) // 4 * 2 + 2, x : x + 8, :3] = lo
    else:
        a[y0 + 2 : y1 - 2, x0 + 2 : x0 + 4, :3] = hi
        a[y0 + 2 : y1 - 2, x1 - 4 : x1 - 2, :3] = lo
        for y in range(y0 + 8, y1 - 8, 16):
            a[y : y + 8, (x0 + x1) // 4 * 2 : (x0 + x1) // 4 * 2 + 2, :3] = lo


def obj_kane(rope=True, part=None):
    # part：waku＝枠だけ／tsuri＝鐘だけ／tsuna＝綱の1こま（分けて、src/kane.js が揺らす）
    W, H = 176, 208
    if part == "tsuna":
        a = np.zeros((8, 8, 4), np.float32)
        a[:] = (60, 40, 28, 255)
        for y0, col in ((0, (222, 188, 134)), (2, (168, 130, 84)), (4, (222, 188, 134)), (6, (168, 130, 84))):
            a[y0 : y0 + 2, 2:6, :3] = col
        return a
    a = np.zeros((H, W, 4), np.float32)
    d = bg("kane_dusk")
    c = d[88:226, 1126:1240]
    m = poly(c.shape, [(43, 7), (71, 7), (71, 32), (76, 34), (82, 40), (88, 50), (90, 60), (90, 72), (93, 82), (96, 92), (101, 100), (107, 108), (108, 118), (106, 126), (96, 132), (84, 136), (32, 136), (16, 132), (6, 124), (5, 112), (10, 104), (16, 96), (20, 88), (22, 74), (25, 62), (26, 50), (32, 42), (38, 36), (45, 32), (43, 32)])
    # 夕日の色を抜いて、昼の青銅の色へ
    y = lum(c)[..., None]
    g = np.clip(y * np.array([0.86, 1.2, 1.0]) * 1.25 + np.array([2, 8, 6]), 0, 255)
    b = dots(np.concatenate([g, (m * 255.0)[..., None]], 2), 82, 98)
    if part == "tsuri":
        q = np.zeros((104, 82, 4), np.float32)
        over(q, b, 0, 6)
        q[0:10, 37:45] = (36, 28, 32, 255)
        return q
    bar(a, 22, 40, 38, 206)
    bar(a, 138, 40, 154, 206)
    bar(a, 10, 194, 52, 208)
    bar(a, 126, 194, 168, 208)
    for i in range(0, 20, 2):  # 筋かい
        a[62 + i : 68 + i, 38 + i : 44 + i] = (*WOOD_D, 255)
        a[62 + i : 68 + i, 132 - i : 138 - i] = (*WOOD_D, 255)
    bar(a, 14, 44, 162, 60)
    # 小さな屋根
    for i in range(0, 34, 2):
        w = 12 + i * 5
        x0, x1 = max(0, W // 2 - w // 2) // 2 * 2, min(W, W // 2 + w // 2) // 2 * 2
        a[6 + i : 8 + i, x0:x1] = (24, 18, 26, 255)
        a[6 + i : 8 + i, x0 + 2 : x1 - 2, :3] = np.array((128, 72, 56), np.float32) * (1.12 if i % 8 < 2 else 0.86 if i % 8 > 5 else 1)
    a[40:44, 2:174] = (24, 18, 26, 255)
    if part == "waku":
        return a
    over(a, b, W // 2 - b.shape[1] // 2, 58)
    a[52:62, 84:92] = (36, 28, 32, 255)
    # 綱
    for y0 in range(152, 200 if rope else 152, 4):
        x = 86 + int(2 * np.sin(y0 * 0.08)) // 2 * 2
        a[y0 : y0 + 4, x - 2 : x + 6] = (60, 40, 28, 255)
        a[y0 : y0 + 2, x : x + 4] = (222, 188, 134, 255)
        a[y0 + 2 : y0 + 4, x : x + 4] = (168, 130, 84, 255)
    return a


def obj_nabe():
    # 炊き出しの大鍋（下に火）
    W, H = 176, 150
    a = np.zeros((H, W, 4), np.float32)
    X, Yy = np.meshgrid(np.arange(W) // 2 * 2, np.arange(H) // 2 * 2)
    # 石のかまど
    m = masonry(148, 44, 6, (132, 120, 112))
    k = (np.abs(X - 88) < 74) & (Yy > 104)
    st = np.zeros((H, W, 3), np.float32)
    st[106:150, 14:162] = m
    a[k, :3] = st[k]
    a[k, 3] = 255
    mouth = ((X - 88) / 34.0) ** 2 + ((Yy - 148) / 34.0) ** 2 < 1
    a[mouth] = (36, 16, 18, 255)
    for (w, h, col) in ((26, 28, (255, 104, 36)), (18, 20, (255, 176, 66)), (8, 12, (255, 238, 170))):
        f = (np.abs(X - 88 + 4 * np.sin(Yy * 0.3)) < w * np.clip((Yy - (148 - h)) / h, 0, 1) ** 0.7) & (Yy > 148 - h)
        a[f] = (*col, 255)
    # 鍋
    pot = (((X - 88) / 66.0) ** 2 + ((Yy - 62) / 48.0) ** 2 < 1) & (Yy > 52)
    e = pot & ~(cv2.erode(pot.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
    v = np.clip(1.15 - np.abs(X - 66) / 78.0, 0.25, 1.1)
    a[pot, :3] = (np.array((86, 84, 98), np.float32) * v[..., None])[pot]
    a[pot, 3] = 255
    a[e, :3] = (20, 18, 28)
    rim = (((X - 88) / 72.0) ** 2 + ((Yy - 52) / 13.0) ** 2) < 1
    a[rim] = (20, 18, 28, 255)
    inn = (((X - 88) / 66.0) ** 2 + ((Yy - 52) / 9.0) ** 2) < 1
    a[inn] = (246, 238, 214, 255)
    soup = (((X - 88) / 60.0) ** 2 + ((Yy - 54) / 6.0) ** 2) < 1
    a[soup] = (236, 222, 184, 255)
    rng = np.random.default_rng(2)
    for _ in range(16):
        x, y = 88 + int(rng.normal(0, 24)) // 2 * 2, 54 + int(rng.normal(0, 2)) // 2 * 2
        if (((x - 88) / 56.0) ** 2 + ((y - 54) / 5.0) ** 2) < 1:
            a[y : y + 2, x : x + 6] = ((150, 176, 96, 255), (222, 142, 72, 255), (255, 252, 240, 255))[int(rng.integers(3))]
    a[68:74, 18:28] = (20, 18, 28, 255)
    a[68:74, 148:158] = (20, 18, 28, 255)
    # しゃもじ
    for i in range(0, 44, 2):
        x, y = 120 + i // 2, 50 - i
        a[y : y + 2, x // 2 * 2 : x // 2 * 2 + 6] = (*WOOD_L, 255)
        a[y : y + 2, x // 2 * 2 + 4 : x // 2 * 2 + 6] = (*WOOD_D, 255)
    return a


def mi4():
    # 夕方の港。小さな鐘（女は src/gentou.js が動かす）
    d = bg("port_now_pile")
    box = (1650, 330, 2290, 690)
    a = d[box[1] : box[3], box[0] : box[2]]
    a = dots(a, 1280, 720)
    X, Yy = np.meshgrid(np.arange(1280), np.arange(720))
    y = lum(a)[..., None]
    a = np.clip((a * 0.62 + y * 0.38) * np.array([1.2, 0.78, 0.6]), 0, 255)
    q = np.exp(-(((X - 250) / 520.0) ** 2 + ((Yy - 120) / 170.0) ** 2))[..., None]
    a = np.clip(a + q * np.array([110, 60, 14]), 0, 255)
    k = obj_kane(False)  # 綱は、動かすので src/gentou.js が描く
    k = cv2.resize(k, (k.shape[1] * 2, k.shape[0] * 2), interpolation=cv2.INTER_NEAREST)
    k[..., :3] = np.clip(k[..., :3] * np.array([1.1, 0.78, 0.62]), 0, 255)
    sh = poly(a.shape, [(520, 640), (860, 640), (1130, 720), (760, 720)])
    a[sh] *= 0.72
    over(a, k, 520, 644 - k.shape[0])
    return a


def onna():
    # 鐘撞きの女（いま）。夕日の色。綱を持たない手
    import kane

    a = kane.make(True, rope=False)
    xs, ys = np.where(a[..., 3].max(0) > 0)[0], np.where(a[..., 3].max(1) > 0)[0]
    a = a[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1][:, ::-1]
    m = dots(a, a.shape[1] * 330 / a.shape[0], 330)
    m[..., :3] = np.clip(m[..., :3] * np.array((1.12, 0.82, 0.68)), 0, 255)
    return m


# ---- 帰りの船・夜明けの浜・灯台の夜 ----
CREW_K = [
    ("npc_father", 66, 274, 100, False),
    ("walk_nagi", 110, 272, 92, True),
    ("walk_sayo", 160, 248, 96, False),
    ("walk_tsugumi", 206, 360, 74, False),
    ("walk_ganji", 300, 366, 98, False),
    ("walk_hayase", 346, 368, 98, False),
    ("walk_homura", 452, 356, 84, False),
    ("walk_migiwa", 498, 352, 92, False),
]


def kaeri():
    # 帰りの船（艫のあたり）。2倍に大きくして見せる
    a = fune(CREW_K, stern=1.05, bow=0.0, dark=(8, 10, 26), keep=0.4)[110:420, 0:560]
    return cv2.resize(a, (a.shape[1] * 2, a.shape[0] * 2), interpolation=cv2.INTER_NEAREST)


def hoshi():
    # 星と天の川だけ（黒地。足し算で重ねる）
    a = Y.stars(1600, 446)
    b = np.clip(a - cv2.GaussianBlur(a, (0, 0), 46) * 1.02 - 1.5, 0, 255) * 1.12
    b = cv2.resize(b, (1280, 356), interpolation=cv2.INTER_AREA)
    q = smooth((356 - np.arange(356)) / 70.0)[:, None, None]
    return b * q


def kumo():
    # 朝の雲の明るいところだけ（白黒。色は src/gentou.js が付ける）
    y = lum(bg("nagisa_taiko")[16:446, 0:690])
    y = y - np.sort(cv2.GaussianBlur(y, (0, 0), 3), 1)[:, 230][:, None]  # 行ごとに、雲の無い所を黒に
    b = np.clip(y * 2.3, 0, 235)
    q = smooth((690 - np.arange(690)) / 150.0)[None, :]
    c = np.zeros((344, 1280), np.float32)
    a = cv2.resize(b * q, (860, 344), interpolation=cv2.INTER_AREA)
    c[:, :860] = a
    e = cv2.resize((b * q)[:, ::-1], (1000, 470), interpolation=cv2.INTER_AREA)[70:414]
    c[:, 280:] = np.maximum(c[:, 280:], e)
    b = c
    v = dots(np.repeat(b[..., None], 3, 2), 1280, 344, 0)
    q = smooth(np.arange(344) / 50.0)[:, None, None] * smooth((344 - np.arange(344)) / 26.0)[:, None, None]
    return v * q


HAMA_Y = 10  # 1600×900 の浜の絵を 0.8 倍にして、これだけ上へずらす


def hama(kind):
    # 夜明けの浜の、手前だけ（空と海は、透かしておく）。人が並ぶので、番小屋と錨は外す
    a = Y.kane(kind, False, hazusu=False)  # 鐘と綱は、絵の中に残す
    d = bg("kane_dusk")
    H, W = d.shape[:2]
    X, Yy = np.meshgrid(np.arange(W), np.arange(H))
    m = Y.kane_mask(d)
    for (c, k), x, y, z in ((Y.tree(), 1330, 676, 1.0),):
        w, h = int(c.shape[1] * z) // 2 * 2, int(c.shape[0] * z) // 2 * 2
        q = cv2.resize(k.astype(np.float32), (w, h), interpolation=cv2.INTER_AREA) > 0.5
        x1 = min(W, x + w)
        m[y - h : y, x:x1] |= q[:, : x1 - x]
    side = np.roll(d, 1366 - 990, 1)
    k = (smooth((X - 990) / 24.0) * (1 - smooth((X - 1352) / 24.0)))[..., None]
    m |= Y.kane_land(d * (1 - k) + side * k) & (Yy < Y.KANE_H + 2)
    edge = Y.KANE_B - 6 + 7 * np.sin(np.arange(W) * 0.011) + 4 * np.sin(np.arange(W) * 0.031 + 1)
    m |= Yy >= np.round(edge / 2)[None, :] * 2 - 2
    c = np.concatenate([a, (m * 255.0)[..., None]], 2)
    c = dots(c, 1280, 720, 0.35)
    out = np.zeros((720, 1280, 4), np.float32)
    out[: 720 - HAMA_Y] = c[HAMA_Y:]
    out[720 - HAMA_Y :] = c[-1:]
    return out


# 夜明けを見ている人たち（左から）。[絵, 立った時の高さ, 左右を写す]
SUWARU = [("npc_father", 124, False), ("walk_migiwa", 118, False), ("walk_ganji", 122, False), ("walk_hayase", 120, False), ("walk_sayo", 116, False), ("walk_nagi", 112, False), ("walk_homura", 102, False), ("walk_tsugumi", 88, False), ("npc_hakari", 118, True), ("npc_hiwa", 96, False), ("npc_wakamono", 112, True)]
CELL = (124, 96)


def suwaru():
    # 上の段＝影、下の段＝光の当たるふち（白。色は src/gentou.js が付ける）
    w, h = CELL
    out = np.zeros((h * 2, w * len(SUWARU), 4), np.float32)
    for i, (n, z, fl) in enumerate(SUWARU):
        b = seat(n, z, (12, 13, 26), (255, 255, 255), 0, fl)
        x, y = i * w + (w - b.shape[1]) // 4 * 2, h - b.shape[0]
        rim = b[..., 0] > 200
        k = b.copy()
        k[rim, :3] = (12, 13, 26)
        over(out, k, x, y)
        k = b.copy()
        k[~rim] = 0
        over(out, k, x, y + h)
    return out


def todai():
    # 夜の丘と灯台（最後の一枚。灯は src/gentou.js が描く）
    a = Y.hill_yoru(kuchi=False)
    m = Y.sky_mask(bg("hill_now"), 239)
    box = (440, 2040)
    top = 156
    s = Y.stars(1600, 446)
    s = cv2.resize(s, (1600, 239 + top), interpolation=cv2.INTER_AREA)
    q = cv2.GaussianBlur(m.astype(np.float32), (3, 3), 0)[:239, box[0] : box[1], None]
    c = np.concatenate([np.zeros((top, 1600, 3), np.float32), a[: 900 - top, box[0] : box[1]]], 0)
    c[:top] = s[:top]
    c[top : top + 239] = c[top : top + 239] * (1 - q) + s[top:] * q
    return dots(c, 1280, 720, 0.35)


def hiru():
    # 昼の丘と灯台（todai と同じ画角）
    d = bg("hill_now")
    m = Y.sky_mask(d, 239)
    box = (440, 2040)
    top = 156
    # 空は、左の何も無い所を引きのばして作る
    s = cv2.resize(d[0:236, 0:900], (1600, 239 + top), interpolation=cv2.INTER_CUBIC)
    q = cv2.GaussianBlur(m.astype(np.float32), (3, 3), 0)[:239, box[0] : box[1], None]
    c = np.concatenate([np.zeros((top, 1600, 3), np.float32), d[: 900 - top, box[0] : box[1]]], 0)
    c[:top] = s[:top]
    c[top : top + 239] = c[top : top + 239] * (1 - q) + s[top:] * q
    return dots(c, 1280, 720, 0.35)


# ---- 石に彫った字 ----
KANA = {
    "a": [[(16, 30), (80, 24)], [(45, 6), (41, 40), (45, 80)], [(68, 36), (60, 60), (38, 84), (20, 80), (20, 62), (40, 47), (66, 47), (86, 62), (82, 84), (62, 95)]],
    "sa": [[(16, 34), (82, 22)], [(42, 4), (54, 34), (70, 58)], [(28, 60), (22, 78), (40, 92), (70, 92)]],
    "me": [[(26, 20), (34, 50), (48, 76)], [(64, 10), (54, 46), (34, 78), (18, 78), (17, 58), (34, 41), (60, 36), (82, 52), (80, 78), (58, 94)]],
    "si": [[(34, 4), (32, 50), (36, 80), (56, 94), (78, 82), (84, 56)], [(84, 56), (70, 68)]],
    "ku": [[(66, 6), (28, 48), (68, 94)]],
    "ta": [[(12, 28), (60, 22)], [(36, 4), (28, 48), (12, 92)], [(54, 48), (88, 44)], [(50, 68), (54, 88), (72, 92), (92, 86)]],
    "ka": [[(12, 36), (50, 29), (60, 40), (52, 74), (40, 90), (30, 78)], [(36, 6), (30, 44), (12, 88)], [(72, 20), (86, 38), (94, 58)]],
}
# [字, 左はし, 上はし, 大きさ, 傾き]
JI = [("a", 214, 78, 158, -4), ("sa", 402, 90, 146, 3), ("me", 580, 74, 160, -3), ("si", 770, 84, 158, 2), ("ku", 330, 272, 146, 4), ("ta", 494, 282, 150, -5), ("ka", 676, 268, 156, 3)]
MARU = (934, 352, 56)


def curve(p, n=26):
    # 点のあいだを、なめらかに結ぶ
    p = np.array(p, np.float32)
    if len(p) < 3:
        t = np.linspace(0, 1, n)[:, None]
        return p[0] * (1 - t) + p[-1] * t
    q = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]])
    out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1 : i + 3]
        t = np.linspace(0, 1, n, endpoint=False)[:, None]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return np.concatenate(out + [q[-2:-1]])


def ji(part=None):
    W, H = 1280, 720
    w, h = W // 2, H // 2
    rng = np.random.default_rng(21)

    def noise(sx, sy, seed):
        n = np.random.default_rng(seed).normal(0, 1, (h, w)).astype(np.float32)
        n = cv2.GaussianBlur(n, (0, 0), sigmaX=sx, sigmaY=sy)
        return n / n.std()

    # 彫り跡：小さな穴を、線にそって並べる
    m = np.zeros((h, w), np.uint8)
    boxes = {}
    for i, (k, x, y, z, deg) in enumerate(JI):
        if part is not None and i != part:
            continue
        t = np.deg2rad(deg)
        for st in KANA[k]:
            c = curve(st)
            last = None
            for u, v in c:
                u, v = (u - 50) * z / 100, (v - 50) * z / 100
                px, py = x + z / 2 + u * np.cos(t) - v * np.sin(t), y + z / 2 + u * np.sin(t) + v * np.cos(t)
                if last is None or np.hypot(px - last[0], py - last[1]) > 6:
                    rr = 3.6 + rng.random() * 1.7
                    cv2.circle(m, (int(px / 2 + rng.normal(0, 0.5)), int(py / 2 + rng.normal(0, 0.5))), int(round(rr)), 1, -1)
                    last = (px, py)
    if part is None:
        cx, cy, rr = MARU
        for t in np.linspace(0, 2 * np.pi, 66):
            q = 1 + 0.05 * np.sin(t * 3 + 1)
            cv2.circle(m, (int((cx + rr * q * np.cos(t)) / 2 + rng.normal(0, 0.5)), int((cy + rr * q * np.sin(t)) / 2 + rng.normal(0, 0.5))), int(round(3.4 + rng.random() * 1.5)), 1, -1)
    if part is not None:
        a = np.zeros((h, w, 4), np.float32)
        e = cv2.dilate(m, np.ones((3, 3), np.uint8)) > 0
        a[e] = (255, 236, 190, 255)
        return cv2.resize(a, (W, H), interpolation=cv2.INTER_NEAREST)
    # 石の肌：割れた面を、明るさの違う平らな面で組む
    X, Yy = np.meshgrid(np.arange(w), np.arange(h))
    wx = X + 10 * noise(16, 12, 31) + 2.4 * noise(3, 3, 32)
    wy = (Yy + 8 * noise(16, 12, 33) + 2.0 * noise(3, 3, 34)) * 1.5
    pr = np.random.default_rng(17)
    P = np.stack([pr.uniform(-20, w + 20, 46), pr.uniform(-20, h * 1.5 + 20, 46)], 1)
    dd = np.stack([np.hypot(wx - px, wy - py) for px, py in P])
    od = np.sort(dd, 0)
    cell = dd.argmin(0)
    gx, gy, base = pr.normal(0, 0.008, 46), pr.normal(0, 0.01, 46), pr.normal(0, 0.24, 46)
    f = base[cell] + (wx - P[cell, 0]) * gx[cell] + (wy - P[cell, 1]) * gy[cell]
    f += 0.1 * noise(5, 3, 3) + 0.15 * noise(1.3, 0.9, 4) + 0.12 * noise(0.5, 0.5, 5)
    f += 0.5 * (0.7 - np.hypot((X - w * 0.46) / (w * 0.62), (Yy - h * 0.32) / (h * 0.66)))
    seam = od[1] - od[0]
    f = np.where(seam < 1.6, f - 0.62, np.where(seam < 3.6, f + 0.16, f))
    tone = np.array([(34, 40, 52), (50, 57, 68), (66, 74, 84), (82, 91, 99), (98, 107, 112), (116, 124, 124), (136, 142, 136), (158, 161, 148)], np.float32)
    lv = np.clip((f + 0.95) / 2.0 * 7.99, 0, 7.99)
    a = tone[lv.astype(int)]
    # ひびと、石の目
    for seed, pts in ((1, [(20, 250), (90, 262), (150, 300), (190, 360)]), (2, [(560, 0), (548, 60), (590, 130), (584, 220), (630, 300)]), (3, [(0, 60), (50, 66), (84, 40), (100, 0)])):
        c = curve(pts, 40)
        c = c + np.random.default_rng(seed).normal(0, 1.0, c.shape)
        k = np.zeros((h, w), np.uint8)
        cv2.polylines(k, [c.astype(np.int32)], False, 1, 2)
        a[np.roll(k, 1, 0) > 0] = np.clip(a[np.roll(k, 1, 0) > 0] * 1.22 + 6, 0, 255)
        a[k > 0] *= 0.42
    # 字の溝：上のふちは影、下のふちは光
    g = m > 0
    lo = np.roll(np.roll(g, 2, 0), 1, 1) & ~g
    a[lo] = np.clip(a[lo] * 1.36 + 20, 0, 255)
    inner = g & ~(np.roll(np.roll(g, 2, 0), 1, 1))
    a[g] = a[g] * 0.5
    a[inner] *= 0.58
    deep = cv2.erode(m, np.ones((5, 5), np.uint8)) > 0
    a[deep] *= 0.84
    # 藻と、ふじつぼ（潮の下になっていた面）
    moss = noise(9, 5, 11) + (Yy - h * 0.52) / (h * 0.16)
    k = (moss > 1.1) & (noise(1.2, 1.0, 12) > -0.7)
    q = np.clip((moss - 1.1) * 1.4, 0, 0.72)[..., None] * k[..., None]
    a = a * (1 - q) + (np.array([44, 86, 66], np.float32) * (0.72 + 0.16 * noise(1.0, 1.4, 13))[..., None]) * q
    for _ in range(74):
        x, y = int(rng.integers(6, w - 6)), int(h * (0.1 + 0.62 * rng.random() ** 0.6))
        if cv2.dilate(m, np.ones((9, 9), np.uint8))[y, x] or (120 < x < 520 and 34 < y < 210):
            continue
        r0 = int(rng.integers(2, 4))
        cv2.circle(a, (x, y + 1), r0 + 1, (40, 46, 52), -1)
        cv2.circle(a, (x, y), r0, (196, 194, 180), -1)
        cv2.circle(a, (x - 1, y - 1), max(1, r0 - 1), (226, 224, 210), -1)
        cv2.circle(a, (x, y), max(1, r0 // 2), (70, 74, 76), -1)
    v = np.clip(1.12 - 0.5 * np.hypot((X - w * 0.47) / (w * 0.72), (Yy - h * 0.34) / (h * 0.72)) ** 2, 0.4, 1.1)[..., None]
    a = np.clip(a * v * np.array([1.04, 1.0, 0.95]), 0, 255)
    return cv2.resize(a, (W, H), interpolation=cv2.INTER_NEAREST)


def ji_h():
    # 指でなぞる4つの字（重ねると光る）。横に4つ並べる
    out = np.zeros((190, 200 * 4, 4), np.float32)
    for i in range(4):
        _, x, y, z, _d = JI[i]
        out[:, i * 200 : (i + 1) * 200] = ji(i)[y - 14 : y + 176, x - 20 : x + 180]
    return out


# ---- 白い岩に、貝がらで引っかいた字（沖の沈塔） ----
KAKI = {
    "サ": [[(10, 32), (90, 30)], [(32, 8), (33, 56)], [(68, 6), (68, 48), (58, 76), (36, 96)]],
    "ヨ": [[(20, 14), (80, 12), (80, 92)], [(24, 50), (78, 48)], [(18, 88), (80, 86)]],
    "ふ": [[(42, 4), (60, 16)], [(52, 30), (42, 46), (60, 62), (56, 84), (34, 90)], [(22, 58), (10, 84)], [(76, 56), (92, 80)]],
    "ね": [[(28, 6), (28, 94)], [(8, 32), (38, 26), (28, 50), (8, 80), (40, 44), (68, 28), (88, 46), (84, 80), (62, 94), (52, 82), (66, 72), (96, 92)]],
    "は": [[(16, 8), (10, 50), (18, 94)], [(38, 30), (92, 26)], [(68, 6), (70, 76), (56, 92), (40, 84), (50, 70), (72, 72), (94, 90)]],
    "み": [[(22, 16), (56, 12), (40, 50), (16, 84), (8, 70), (28, 58), (92, 76)], [(78, 40), (74, 72), (56, 98)]],
    "ぎ": [[(14, 26), (78, 18)], [(12, 46), (82, 38)], [(38, 4), (52, 36), (70, 62)], [(26, 66), (24, 84), (44, 94), (70, 90)], [(84, 0), (90, 12)], [(97, -3), (103, 9)]],
    "に": [[(16, 8), (10, 50), (20, 92)], [(44, 24), (86, 22)], [(42, 62), (44, 84), (66, 88), (92, 84)]],
    "と": [[(32, 8), (44, 46)], [(82, 28), (40, 52), (22, 74), (40, 92), (84, 90)]],
    "り": [[(24, 10), (20, 42), (30, 58)], [(70, 6), (76, 46), (64, 76), (40, 98)]],
    "す": [[(6, 26), (94, 22)], [(56, 4), (58, 54), (44, 66), (34, 54), (46, 42), (58, 54), (56, 80), (36, 98)]],
    "さ": KANA["sa"],
    "か": KANA["ka"],
    "く": KANA["ku"],
    "し": KANA["si"][:1],
    "な": [[(12, 26), (52, 22)], [(36, 6), (30, 34), (12, 60)], [(66, 18), (88, 36)], [(62, 42), (64, 78), (48, 94), (34, 82), (48, 70), (68, 76), (88, 92)]],
    "が": [KANA["ka"][0], KANA["ka"][1], [(70, 28), (84, 46), (90, 64)], [(80, 2), (87, 14)], [(92, -2), (99, 10)]],
    "う": [[(36, 8), (62, 14)], [(18, 40), (56, 30), (78, 48), (68, 78), (40, 98)]],
    "ま": [[(16, 24), (82, 20)], [(20, 46), (78, 42)], [(50, 4), (50, 76), (34, 90), (18, 80), (30, 68), (56, 74), (84, 92)]],
    "い": [[(18, 20), (18, 60), (30, 82), (40, 68)], [(72, 22), (84, 46), (86, 64)]],
    "よ": [[(54, 32), (84, 28)], [(52, 6), (54, 76), (38, 92), (20, 82), (34, 68), (58, 74), (86, 92)]],
    "て": [[(10, 22), (88, 16), (56, 34), (42, 62), (54, 86), (78, 92)]],
    "る": [[(22, 14), (74, 12), (18, 62), (56, 42), (84, 58), (76, 88), (50, 96), (40, 82), (56, 76), (68, 88)]],
    "1": [[(36, 24), (52, 8), (52, 94)]],
    "ほ": [[(16, 8), (10, 50), (18, 94)], [(40, 16), (88, 14)], [(42, 42), (88, 38)], [(66, 16), (68, 78), (54, 94), (40, 84), (50, 72), (70, 76), (92, 92)]],
    "ら": [[(36, 6), (60, 16)], [(28, 30), (22, 66), (48, 50), (76, 58), (74, 86), (36, 98)]],
}
# [文, 左はし, 上はし, 字の大きさ, 送り]
IWA = [("サヨ　ふねは　みぎに　とりすぎ", 128, 84, 72, 76), ("さかなが　うまい　よく　ねてる", 150, 212, 70, 75), ("1かいしか　ほらないよ", 176, 340, 72, 78)]


def iwa_line(n):
    """n 行目の、引っかき跡の点の並び（半分の大きさの絵の上の座標）。"""
    txt, x, y, z, gap = IWA[n]
    rng = np.random.default_rng(80 + n)
    out = []
    for i, ch in enumerate(txt):
        if ch == "　":
            x -= gap * 0.42
            continue
        t = np.deg2rad(rng.normal(0, 3.2))
        s = z * (1 + rng.normal(0, 0.05))
        ox, oy = x + i * gap, y + rng.normal(0, 4) + i * (1.1 if n == 0 else -0.7)
        for st in KAKI[ch]:
            c = curve(st, 16)
            u, v = (c[:, 0] - 50) * s / 100, (c[:, 1] - 50) * s / 100
            p = np.stack([ox + z / 2 + u * np.cos(t) - v * np.sin(t), oy + z / 2 + u * np.sin(t) + v * np.cos(t)], 1)
            out.append(p / 2 + rng.normal(0, 0.16, p.shape))
    return out


def iwa():
    W, H = 1280, 720
    w, h = W // 2, H // 2

    def noise(sx, sy, seed):
        n = np.random.default_rng(seed).normal(0, 1, (h, w)).astype(np.float32)
        n = cv2.GaussianBlur(n, (0, 0), sigmaX=sx, sigmaY=sy)
        return n / n.std()

    m = np.zeros((h, w), np.uint8)
    thin = np.zeros((h, w), np.uint8)
    rng = np.random.default_rng(5)
    for n in range(3):
        for p in iwa_line(n):
            cv2.polylines(m, [np.round(p).astype(np.int32)], False, 1, 2)
            if len(p) > 20:  # 貝がらの欠けた角が、もう1本、細い筋をつける
                a = int(rng.integers(0, len(p) // 2))
                b = a + int(rng.integers(8, max(9, len(p) // 2)))
                cv2.polylines(thin, [np.round(p[a:b] + (2.4, 1.0)).astype(np.int32)], False, 1, 1)
    # 白い岩の肌。継ぎ目は無い。波に洗われた、なだらかな起伏
    X, Yy = np.meshgrid(np.arange(w), np.arange(h))
    # 高さをつくって、左上から光を当てる
    ht = 13 * noise(46, 22, 41) + 5.2 * noise(15, 8, 42) + 1.5 * noise(4.5, 2.6, 43) + 0.5 * noise(1.6, 1.1, 47) + 0.16 * noise(0.7, 0.6, 44)
    crease = np.abs(noise(34, 13, 48) + 0.22 * noise(5, 3, 49))
    ht -= 4.2 * np.exp(-((crease / 0.09) ** 2))
    dy, dx = np.gradient(ht)
    f = 0.36 + 0.62 * (dx * 0.62 + dy * 0.78) / 0.9
    f += 0.5 * (0.6 - np.hypot((X - w * 0.42) / (w * 0.7), (Yy - h * 0.28) / (h * 0.78)))
    tone = np.array([(88, 98, 112), (112, 122, 132), (136, 146, 151), (158, 167, 168), (178, 185, 182), (192, 197, 191), (204, 208, 199), (214, 216, 205)], np.float32)
    lv = np.clip((f + 1.0) / 2.0 * 7.99, 0, 7.99)
    a = tone[lv.astype(int)]
    # 小さな穴と、貝の食った跡
    pit = (noise(1.6, 1.1, 45) > 2.25) & (noise(26, 16, 46) > -0.2)
    a[np.roll(pit, 1, 0)] = np.clip(a[np.roll(pit, 1, 0)] * 1.12 + 6, 0, 255)
    a[pit] *= 0.72
    # 字：細い溝の影と、右下のふちの光
    g = m > 0
    lit = np.roll(np.roll(g, 1, 0), 1, 1) & ~g
    a[thin > 0] = a[thin > 0] * 0.78
    a[lit] = np.clip(a[lit] * 1.18 + 26, 0, 255)
    a[g] = a[g] * 0.3 + np.array([16, 24, 36], np.float32)
    # 海草と、ふじつぼ（潮の下になっていた岩）
    moss = noise(11, 7, 51) + (Yy - h * 0.6) / (h * 0.12) + np.clip((X - w * 0.9) / (w * 0.05), 0, 3)
    k = (moss > 1.0) & (noise(1.2, 1.6, 52) > -0.8)
    q = np.clip((moss - 1.0) * 1.2, 0, 0.8)[..., None] * k[..., None]
    a = a * (1 - q) + (np.array([52, 92, 78], np.float32) * (0.78 + 0.18 * noise(1.0, 2.2, 53))[..., None]) * q
    near = cv2.dilate(m, np.ones((11, 11), np.uint8))
    for _ in range(120):
        x, y = int(rng.integers(6, w - 6)), int(h * (0.06 + 0.66 * rng.random() ** 0.7))
        if near[y, x] or (80 < x < 540 and 36 < y < 232 and rng.random() < 0.93):
            continue
        r0 = int(rng.integers(2, 4))
        cv2.circle(a, (x, y + 1), r0 + 1, (62, 74, 86), -1)
        cv2.circle(a, (x, y), r0, (206, 204, 190), -1)
        cv2.circle(a, (x - 1, y - 1), max(1, r0 - 1), (236, 233, 220), -1)
        cv2.circle(a, (x, y), max(1, r0 // 2), (74, 82, 90), -1)
    v = np.clip(1.1 - 0.46 * np.hypot((X - w * 0.45) / (w * 0.74), (Yy - h * 0.32) / (h * 0.74)) ** 2, 0.42, 1.08)[..., None]
    a = np.clip(a * v * np.array([1.0, 1.0, 1.0]), 0, 255)
    return cv2.resize(a, (W, H), interpolation=cv2.INTER_NEAREST)


def owa():
    # 終わらない朝の卓（だれもいない）
    import hashira

    d = hashira.home("home_now")
    d = tabletop(d, [(652, 636), (726, 618), (796, 636)])
    for x, y in ((644, 636), (662, 638), (718, 618), (736, 620), (788, 636), (806, 638)):
        onigiri(d, x, y, 15)
    return hearth(home_view(d)[0])


# ---- 船「アシタ」。アトサキ号より、腹が少しふくらんでいる ----
FONT = {
    "ア": ["11111", "00001", "00110", "00100", "01000"],
    "シ": ["11001", "00001", "11001", "00010", "11100"],
    "タ": ["01111", "01001", "10101", "00010", "01100"],
}


def obj_ashita():
    a = spr("obj_atosaki")
    H, W = a.shape[:2]
    y = lum(a[..., :3])
    X, Yy = np.meshgrid(np.arange(W), np.arange(H))
    c = a[..., :3]
    green = (c[..., 1] > c[..., 0] * 1.12) & (c[..., 1] >= c[..., 2] * 0.86) & (Yy > 288)
    v = np.stack([y * 0.52 + 6, y * 0.95 + 10, y * 2.05 + 26], -1)
    c = np.where(green[..., None], v, c)
    # 木は、塗りたての明るい色
    wood = (c[..., 0] > c[..., 2] * 1.35) & ~green
    c = np.where(wood[..., None], np.clip(c * np.array([1.14, 1.16, 1.12]) + np.array([4, 6, 4]), 0, 255), c)
    a = np.concatenate([c, a[..., 3:]], 2)
    # 帆は、まっ白
    sail = (c.min(-1) > 150) & (Yy < 250)
    a[sail, :3] = np.clip(a[sail, :3] * 1.04 + 8, 0, 255)
    # 腹をふくらませる（水ぎわから下を、左右と下へ広げる）
    EX = 18
    out = np.zeros((H + EX, W + 24, 4), np.float32)
    top = 392
    for yy in range(0, H + EX, 2):
        if yy < top:
            sy, k = yy, 0.0
        else:
            u = (yy - top) / (H + EX - top)
            sy = top + (yy - top) * (H - top) / (H + EX - top)
            k = np.sin(np.pi * min(1, u * 0.92 + 0.04)) ** 0.9
        sy = int(sy) // 2 * 2
        z = 1 + 0.062 * k
        xs = (np.arange(0, W + 24, 2) - 12 - 318) / z + 318
        xi = (np.round(xs / 2) * 2).astype(int)
        ok = (xi >= 0) & (xi < W)
        row = np.zeros((len(xi), 4), np.float32)
        row[ok] = a[min(sy, H - 1), xi[ok]]
        out[yy : yy + 2] = np.repeat(row, 2, 0)[None]
    # 舳先に、彫った名
    x0, y0, p = 470, 420, 4
    for i, ch in enumerate("アシタ"):
        for r_, line in enumerate(FONT[ch]):
            for q, b in enumerate(line):
                if b == "1":
                    xx, yy = x0 + (i * 6 + q) * p, y0 + r_ * p - (i * 6 + q) * 1
                    yy = yy // 2 * 2
                    out[yy : yy + p, xx : xx + p, :3] = (250, 236, 196)
                    out[yy + p : yy + p + 2, xx : xx + p, :3] = out[yy + p : yy + p + 2, xx : xx + p, :3] * 0.5
    return out


MAKE = {
    "fune": lambda: dots(fune(CREW), 430, 346, 0.35),
    "oya": m_oya,
    "sail": m_sail,
    "past": m_past,
    "kodai": m_kodai,
    "taiko": m_taiko,
    "misago": m_misago,
    "mi1": mi1,
    "mi2": mi2,
    "mi3": mi3,
    "mi4": mi4,
    "onna": onna,
    "mi5a": lambda: mi5(2),
    "mi5b": lambda: mi5(1),
    "te0": lambda: te(0),
    "te1": lambda: te(1),
    "kaeri": kaeri,
    "hoshi": hoshi,
    "kumo": kumo,
    "hama_y": lambda: hama("yoru"),
    "hama_a": lambda: hama("asa"),
    "suwaru": suwaru,
    "todai": todai,
    "hiru": hiru,
    "ji": ji,
    "ji_h": ji_h,
    "iwa": iwa,
    "owa": owa,
}


OBJ = {"obj_kane": obj_kane, "obj_kane_waku": lambda: obj_kane(part="waku"), "obj_kane_tsuri": lambda: obj_kane(part="tsuri"), "obj_kane_tsuna": lambda: obj_kane(part="tsuna"), "obj_nabe": obj_nabe, "obj_ashita": obj_ashita}


def save(n, a, out, write):
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    im.save(os.path.join(out, "g_" + n + ".png"))
    if write and n in OBJ:
        im.save(f"assets/{n}.png", optimize=True)
        print(n, im.size)
    elif write:
        f = f"assets/gt_{n}.webp"
        im.save(f, quality=88, alpha_quality=90, method=6)
        print(n, im.size, os.path.getsize(f) // 1024, "KB")


if __name__ == "__main__":
    out, write = sys.argv[1], "--write" in sys.argv
    for n in [v for v in sys.argv[2:] if not v.startswith("--")]:
        save(n, (MAKE.get(n) or OBJ[n])(), out, write)
