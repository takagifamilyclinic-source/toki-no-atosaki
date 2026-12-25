# 横に長い背景を、元の2枚から、物の形どおりにつなぎ直す（ぼかして重ねない）。
#   python tools/tsugi.py 出力先 名前… [--write]
#   名前：iso_past hill_past port_past port_dusk cellar2_now port_now（港の4枚をまとめて） port_now_dawn（空の継ぎ目）
# 直す前の絵は art-raw/moto-tsugi/ に残してあり、いつもそこから作り直す
import os, sys, shutil
import numpy as np, cv2
from PIL import Image, ImageDraw

W, H = 1600, 900
D = 4  # ドット1つぶんの大きさ
rng = np.random.default_rng(7)
smooth = lambda u: np.clip(u, 0, 1) ** 2 * (3 - 2 * np.clip(u, 0, 1))


def fit(path):
    im = Image.open(path).convert("RGB")
    g = np.asarray(im.convert("L"), np.float32).mean(1)
    t, b = 0, len(g)
    while t < b - 1 and g[t] < 28:
        t += 1
    while b > t + 1 and g[b - 1] < 28:
        b -= 1
    im = im.crop((0, t, im.width, b))
    w, h = im.size
    if w / h > W / H:
        nw = round(h * W / H)
        im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = round(w * H / W)
        im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    return np.asarray(im.resize((W, H), Image.LANCZOS), np.float32)


def moto(name):
    "直す前の絵（無ければ、いまの絵を写してから読む）"
    p, a = f"art-raw/moto-tsugi/bg_{name}.jpg", f"assets/bg_{name}.jpg"
    if not os.path.exists(p):
        shutil.copy(a, p)
    return np.asarray(Image.open(p).convert("RGB"), np.float32).copy()


def pair(a, b, off, wid, gain=True):
    "左の絵と右の絵を、つないだ絵の大きさの紙に置く"
    L, R = fit(f"art-raw/{a}.jpg"), fit(f"art-raw/{b}.jpg")
    lap = W - off
    if gain:  # 前につないだ時と同じ色の合わせ方
        g = np.clip(L[:, -lap:].mean((0, 1)) / np.maximum(R[:, :lap].mean((0, 1)), 1), 0.85, 1.18)
        R = np.clip(R * (1 + (g - 1) * np.linspace(1, 0, W)[None, :, None] ** 2), 0, 255)
    l, r = np.zeros((H, wid, 3), np.float32), np.zeros((H, wid, 3), np.float32)
    l[:, :W], l[:, W:] = L, L[:, -1:]  # 絵の無い所は、はしの色でのばす（なじませる時に黒が混じらないように）
    r[:, off : off + W], r[:, :off] = R[:, : wid - off], R[:, :1]
    return l, r


def poly(wid, pts, d=D):
    "ドットの角が立つ形（d の升目で塗る）"
    im = Image.new("L", (wid // d + 1, H // d + 1), 0)
    ImageDraw.Draw(im).polygon([((x - d / 2) / d, (y - d / 2) / d) for x, y in pts], fill=255)
    m = np.asarray(im) > 0
    return np.repeat(np.repeat(m, d, 0), d, 1)[:H, :wid]


def giza(pts, k=6, step=10):
    "線をこまかく折って、自然の物のふちにする"
    out = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(1, int(np.hypot(x1 - x0, y1 - y0) / step))
        for i in range(n):
            t = i / n
            out.append((x0 + (x1 - x0) * t + rng.uniform(-k, k), y0 + (y1 - y0) * t + rng.uniform(-k, k) * 0.5))
    return out + [pts[-1]]


def over(a, src, m):
    a[m] = src[m]


def fuchi(a, m, pts, w=D, col=(22, 24, 28), k=0.72, kage=0, dark=0.6):
    "新しく切ったふち（pts の線のそば）にだけ、暗い線を入れる。kage＝内がわを、ふちへ向けて暗くする幅"
    near = np.zeros(m.shape, np.uint8)
    cv2.polylines(near, [np.int32(np.round(pts))], False, 255, 1)
    dist = cv2.distanceTransform(255 - near, cv2.DIST_L2, 5)
    if kage:
        q = np.clip(1 - dist / kage, 0, 1)[..., None] * m[..., None]
        a *= 1 - q * (1 - dark)
    inner = cv2.erode(m.astype(np.uint8), np.ones((2 * w + 1, 2 * w + 1))) > 0
    e = m & ~inner & (dist < w * 2.2)
    a[e] = a[e] * (1 - k) + np.array(col, np.float32) * k


def kasane(L, R, x0, x1, y0, y1, lo=None, hi=None, k=6, hane=8, dark=0.12):
    """2枚の絵の中身がいちばん似ている所を、上から下へたどって切る。
    右の絵を使う割合（0〜1）を返す。平らな所（空・水・砂）だけ、切り口をなじませる"""
    a, b = L[y0:y1, x0:x1], R[y0:y1, x0:x1]
    h, w = a.shape[:2]
    e = cv2.blur(np.abs(a - b).sum(-1), (5, 3)) + dark * (a + b).sum(-1) / 2
    X = np.arange(x0, x1)[None, :].repeat(h, 0)
    if lo is not None:
        e[X < np.asarray(lo)[:, None]] = 1e7
    if hi is not None:
        e[X > np.asarray(hi)[:, None]] = 1e7
    d = e.copy()
    for y in range(1, h):
        p = cv2.erode(d[y - 1][None], np.ones((1, 2 * k + 1)), borderType=cv2.BORDER_CONSTANT, borderValue=1e18)[0]
        d[y] += p
    cut = np.zeros(h, int)
    cut[-1] = d[-1].argmin()
    for y in range(h - 2, -1, -1):
        i, j = max(0, cut[y + 1] - k), min(w, cut[y + 1] + k + 1)
        cut[y] = i + d[y, i:j].argmin()
    q = np.zeros(L.shape[:2], np.float32)
    xx = np.arange(L.shape[1])[None, :]
    q[y0:y1] = xx >= (cut + x0)[:, None]
    if hane:
        g = (L + R).mean(-1) / 2
        sd = np.sqrt(np.maximum(cv2.GaussianBlur(g * g, (0, 0), 6) - cv2.GaussianBlur(g, (0, 0), 6) ** 2, 0))
        t = smooth((sd - 4) / 8)  # こまかい所は切ったまま、平らな所はなじませる
        soft = np.zeros_like(q)
        s = q[y0:y1]
        soft[y0:y1] = cv2.GaussianBlur(s, (0, 0), hane, borderType=cv2.BORDER_REPLICATE)
        q = q * t + soft * (1 - t)
    return q


def iro(L, R, x0, x1, y0, y1, far=420, sig=26, half=0.5):
    "つなぎ目の高さごとの色のちがいを、左右へなだらかに逃がす（L と R を書きかえる）"
    df = np.median(L[y0:y1, x0:x1] - R[y0:y1, x0:x1], axis=1)
    df = cv2.GaussianBlur(df[:, None], (0, 0), sig, borderType=cv2.BORDER_REPLICATE)[:, 0]
    X = np.arange(L.shape[1], dtype=np.float32)
    wr = np.where(X < x1, 1, smooth(1 - (X - x1) / far)) * (1 - half)
    wl = np.where(X > x0, 1, smooth(1 - (x0 - X) / far)) * half
    R[y0:y1] += df[:, None] * wr[None, :, None]
    L[y0:y1] -= df[:, None] * wl[None, :, None]


def mix(a, L, R, q, y0, y1, x0, x1):
    a[y0:y1, x0:x1] = L[y0:y1, x0:x1] * (1 - q[y0:y1, x0:x1, None]) + R[y0:y1, x0:x1] * q[y0:y1, x0:x1, None]


# ---------------------------------------------------------------- 磯
def iso_past():
    f = moto("iso_past")
    wid = f.shape[1]
    L, R = pair("bgx_iso1", "bgx_iso2", 890, wid, gain=False)
    a = f.copy()
    a[:, 1280:1800] = R[:, 1280:1800]
    a[:, :1280] = L[:, :1280]
    L0, R0 = L.copy(), R.copy()
    # 空は、雲の似た所で
    iro(L, R, 1290, 1420, 0, 150)
    q = kasane(L, R, 1290, 1470, 0, 150, hane=14)
    mix(a, L, R, q, 0, 150, 1100, 1900)
    # 岬：右はしを、がけにして海へ落とす
    kiri = [(1484, 94), (1496, 92), (1506, 98), (1510, 110), (1522, 116), (1528, 132), (1530, 148), (1544, 156), (1548, 176), (1552, 190), (1558, 214), (1566, 230), (1568, 254),
            (1576, 268), (1578, 296), (1584, 314), (1586, 344), (1592, 362), (1592, 396), (1597, 420), (1597, 470)]
    kiri = giza(kiri, 4, 12)
    land = poly(wid, [(1280, 900), (1280, 60)] + [(1484, 60)] + kiri + [(1597, 590), (1540, 600), (1533, 648), (1500, 676), (1484, 704), (1400, 704), (1280, 704)])
    # 空の所は切りぬく（左の絵の、丘より上）
    g = L.mean(-1)
    sky = (g > 104) & (L[..., 2] > L[..., 0] + 6)
    lab = cv2.connectedComponents(sky[:200].astype(np.uint8))[1]
    sora = np.zeros_like(land)
    sora[:200] = np.isin(lab, np.unique(lab[4, 1280:1500][sky[4, 1280:1500]]))
    land &= ~sora
    over(a, L0, land)
    fuchi(a, land, kiri, col=(20, 26, 30), kage=46, dark=0.55)
    # がけの足もとに、波の白
    x = {y: np.interp(y, [p[1] for p in kiri], [p[0] for p in kiri]) for y in range(290, 470)}
    w = 6.0
    for y in range(292, 460, D):
        w = float(np.clip(w + rng.uniform(-5, 5), 0, 18))
        n = int(w // D)
        for i in range(n):
            c = (188, 214, 210) if i < n - 1 or n < 2 else (128, 168, 166)
            xx = int((x[y] + 2) // D * D) + D * (i + 1)
            a[y : y + D, xx : xx + D] = a[y : y + D, xx : xx + D] * 0.25 + np.array(c, np.float32) * 0.75
    # 右の絵の柵と丸石を、手前に
    mae = poly(wid, [(1597, 456), (1599, 500), (1603, 540), (1602, 566), (1592, 572), (1576, 574), (1560, 580), (1546, 590), (1537, 604), (1533, 622), (1533, 648), (1540, 658), (1700, 700), (1700, 456)])
    over(a, R0, mae)
    # いちばん手前の平たい岩を、丸く終わらせる
    f1 = [(1560, 641), (1578, 641), (1590, 646), (1597, 656), (1596, 668), (1586, 680), (1566, 690), (1540, 698)]
    iwa = poly(wid, [(1476, 692), (1482, 678), (1506, 664), (1530, 650)] + f1 + [(1476, 700)])
    over(a, L0, iwa)
    fuchi(a, iwa, f1, col=(20, 24, 28), kage=16, dark=0.7)
    # 砂：左の砂 → 右の砂（右の絵の小舟のわきは使わない）
    iro(L, R, 1300, 1390, 704, 900)
    y = np.arange(704, 900)
    lo = np.where(y < 744, 1500, np.interp(y, [744, 768, 900], [1500, 1330, 1300]))
    hi = np.where(y < 744, 1560, np.interp(y, [744, 768, 900], [1560, 1400, 1376]))
    q = kasane(L, R, 1290, 1590, 704, 900, lo, hi, k=12, hane=10)
    mix(a, L, R, q, 704, 900, 1100, 1900)
    return a


# ---------------------------------------------------------------- 砦の丘
def hill_past():
    f = moto("hill_past")
    wid = f.shape[1]
    L, R = pair("bgx_hpast1", "bgx_hpast2", 1360, wid)
    L0, R0 = L.copy(), R.copy()
    a = R.copy()
    a[:, :1400] = L[:, :1400]
    # 空：左 → 右
    iro(L, R, 1370, 1590, 0, 100)
    q = kasane(L, R, 1366, 1520, 0, 330, hane=18)
    mix(a, L, R, q, 0, 330, 1100, 1900)
    # 丘と城：城は、左の2つの塔と同じ塔で終わらせ、丘は門の後ろで海へ落とす
    oka = L0.copy()
    kusa = L0[230:268, 1284:1364]  # 草の所
    for x in range(1480, 1760, 80):  # 天幕と道を、草でうめる（向きを変えて、くり返しに見えないように）
        for i, y in enumerate((196, 234, 272, 310)):
            oka[y : y + 38, x : x + 80] = kusa[:, ::-1] if (x // 80 + i) % 2 else kusa
    oka[200:232, 1480:W] = L0[200:232, 1480:W]
    oka[196:232, 1560:1606] = oka[236:272, 1560:1606]
    tou = L0[160:236, 1334:1428].copy()  # 塔2つ
    sora = lambda s: (s[..., 2] > s[..., 0] + 4) & (s.mean(-1) > 118)
    kiri = giza([(1604, 214), (1624, 216), (1640, 224), (1656, 230), (1668, 242), (1684, 250), (1696, 264), (1712, 274), (1724, 292), (1740, 300)], 3, 12)
    m = poly(wid, [(1280, 330), (1280, 60), (1532, 60), (1532, 214)] + kiri + [(1740, 330)])
    m[:240, :W] &= ~sora(cv2.medianBlur(np.uint8(np.clip(L0[:240, :W], 0, 255)), 5).astype(np.float32))
    m[:100, 1280:1760] = False
    m[214:300, 1440:1500] = True
    over(a, oka, m)
    fuchi(a, m, kiri, col=(44, 56, 50), k=0.6, kage=26, dark=0.72)
    x0 = 1510
    t = ~sora(cv2.medianBlur(np.uint8(np.clip(tou, 0, 255)), 5).astype(np.float32))
    t[60:] = False
    t = cv2.erode(t.astype(np.uint8), np.ones((1, 7))) > 0
    a[160:236, x0 : x0 + 94][t] = tou[t]
    # 門と柵と岩（右の絵）：柵は杭1本のはしから始める
    kaki = [(1395, 368), (1394, 420), (1394, 540), (1384, 552), (1377, 566), (1374, 584), (1376, 600), (1372, 612), (1378, 628), (1392, 640)]
    kakoi = poly(wid, [(1445, 270), (1445, 340), (1420, 330), (1395, 352)] + kaki + [(1420, 700), (1800, 700), (1800, 270)])
    g = R0.mean(-1)
    umi = (R0[..., 2] > R0[..., 0] - 2) & (g > 96)  # 柵のすきまの海は、置かない
    umi[380:] = False
    umi = cv2.morphologyEx(umi.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3))) > 0
    kakoi &= ~umi
    a[318:620, 1280:1450] = L0[318:620, 1280:1450]  # 柵の後ろは、左の絵の天幕
    over(a, R0, kakoi)
    fuchi(a, kakoi, kaki[:8], col=(26, 22, 20), k=0.75, kage=10, dark=0.75)
    # 地面
    iro(L, R, 1380, 1590, 640, 900)
    y = np.arange(600, 900)
    lo, hi = np.full(y.size, 1366), np.interp(y, [600, 640, 700, 900], [1380, 1400, 1560, 1590])
    q = kasane(L, R, 1362, 1592, 600, 900, lo, hi, k=8, hane=8)
    b = a.copy()
    mix(b, L, R, q, 600, 900, 1100, 1900)
    b[kakoi] = a[kakoi]
    a = b
    # 消しあとの四角（2か所）を、となりの地面でうめる
    for x0, x1, sx in ((1548, 1632, 1652), (178, 290, 300)):
        s = a[668:722, sx : sx + x1 - x0].copy()
        w = np.ones((54, x1 - x0), np.float32)
        w[:, :10] *= np.linspace(0, 1, 10)
        w[:, -10:] *= np.linspace(1, 0, 10)
        w[:8] *= np.linspace(0, 1, 8)[:, None]
        w[-8:] *= np.linspace(1, 0, 8)[:, None]
        a[668:722, x0:x1] = a[668:722, x0:x1] * (1 - w[..., None]) + s * w[..., None]
    return a


# ---------------------------------------------------------------- 昔の港
def port_past():
    f = moto("port_past")
    wid = f.shape[1]
    L, R = pair("bgx_ppast1", "bgx_ppast2", 1360, wid)
    a = R.copy()
    a[:, :1480] = L[:, :1480]
    # 右の絵の岸を、左の絵の向こう岸より手前の物として置く
    kiri = [(1446, 0), (1442, 14), (1434, 26), (1440, 36), (1430, 50), (1436, 62), (1426, 78), (1434, 92), (1428, 108), (1424, 124), (1432, 138), (1422, 152),
            (1428, 168), (1430, 182), (1416, 194), (1406, 208), (1396, 224), (1398, 240), (1388, 254), (1392, 270), (1380, 286), (1384, 304), (1372, 322),
            (1376, 340), (1384, 356), (1400, 368), (1420, 380)]
    kiri = giza(kiri, 5, 8)
    kishi = poly(wid, kiri + [(1420, 640), (1700, 640), (1700, 0)])
    over(a, R, kishi)
    fuchi(a, kishi, kiri, col=(24, 32, 30), k=0.45)
    # 左の絵の柵と岩：柵は杭のところで切り、大岩を丸く終わらせる
    f1 = [(1592, 352), (1592, 462)]
    f2 = [(1552, 459), (1566, 461), (1576, 469), (1586, 480), (1591, 496), (1595, 516), (1594, 534)]
    f3 = giza([(1594, 534), (1590, 552), (1594, 572), (1586, 590), (1584, 606), (1574, 620)], 8, 7)  # 草の所は、ぎざぎざに
    saku = poly(wid, [(1300, 330), (1592, 330)] + f1 + f2 + f3 + [(1556, 640), (1300, 640)])
    g = L.mean(-1)
    mizu = (L[..., 2] > L[..., 0] - 4) & (g > 58)
    mizu[400:] = False
    mizu = cv2.morphologyEx(mizu.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3))) > 0
    saku &= ~(mizu & (np.arange(wid)[None, :] > 1340))
    over(a, L, saku)
    fuchi(a, saku, f1, col=(22, 20, 20), k=0.8)
    fuchi(a, saku, f2, col=(30, 32, 32), k=0.75, kage=34, dark=0.62)
    fuchi(a, saku, f3, col=(34, 40, 30), k=0.35, kage=22, dark=0.7)
    # 砂：両方の絵にある、横にならんだ小さな点を消してから、つなぐ
    for v in (L, R):
        v[596:] = np.where((v[596:].min(-1) > 90)[..., None], cv2.morphologyEx(v[596:], cv2.MORPH_CLOSE, np.ones((13, 9))), v[596:])
    iro(L, R, 1480, 1590, 660, 900)
    q = kasane(L, R, 1470, 1596, 640, 900, hane=26)
    mix(a, L, R, q, 640, 900, 0, wid)
    a[596:640, 1600:] = R[596:640, 1600:]
    a[596:640, :1500] = L[596:640, :1500]
    # 岩の足もとの、砂に落ちる影
    kage = poly(wid, [(1500, 632), (1560, 630), (1584, 606), (1598, 610), (1602, 624), (1584, 640), (1540, 646), (1500, 642)]) & ~saku
    a[kage] *= 0.78
    return a


# ---------------------------------------------------------------- 夕方の港
def port_dusk():
    f = moto("port_dusk")
    wid = f.shape[1]
    L, R = pair("bgx_pdusk1", "bgx_pdusk2", 1300, wid)
    a = f.copy()  # 空は、いまの溶けかたのまま
    R0 = R.copy()
    # 地面：右の絵の舟の、左がわで切る
    iro(L, R, 1304, 1340, 452, 900, far=260, sig=40, half=0.6)
    y = np.arange(450, 900)
    lo = np.interp(y, [450, 640, 690, 900], [1306, 1304, 1303, 1303])
    hi = np.interp(y, [450, 480, 500, 590, 660, 690, 730, 800, 830, 900], [1350, 1345, 1339, 1339, 1352, 1312, 1328, 1356, 1380, 1400])
    q = kasane(L, R, 1300, 1420, 450, 900, lo, hi, k=8, hane=6)
    mix(a, L, R, q, 450, 900, 1040, 2000)
    a[450:, 1700:] = f[450:, 1700:]
    # 空にかかる舟の先と帆柱
    mono = R0.mean(-1) < 112
    mono = cv2.morphologyEx(mono.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5))) > 0
    mono[:316] = False
    mono[450:] = False
    mono[:, 1640:] = False
    mono[:, :1384] = False
    mono |= poly(wid, [(1390, 450), (1400, 440), (1412, 432), (1418, 422), (1438, 420), (1446, 430), (1450, 450)])
    over(a, R0, mono)
    return a


# ---------------------------------------------------------------- 地下2階
def cellar2_now():
    f = moto("cellar2_now")
    wid = f.shape[1]
    L, R = pair("bgx_c2a", "bgx_c2b", 1400, wid)
    a = R.copy()
    a[:, :1500] = L[:, :1500]
    # 柱の右のかげは左の絵、その先は右の絵。右の絵の明るい階段は、かげの中に入れない
    y = np.arange(0, 330)
    q = kasane(L, R, 1506, 1590, 0, 330, np.full(330, 1534), np.full(330, 1580), k=5, hane=4)
    mix(a, L, R, q, 0, 330, 1400, 1700)
    # 柱：右のふちまで。貝は、はみ出した形のまま
    hashira = poly(wid, [(1300, 0), (1506, 0), (1506, 600), (1512, 606), (1520, 626), (1520, 640), (1528, 668), (1530, 690), (1520, 708), (1500, 720), (1300, 720)])
    over(a, L, hashira)
    n = np.clip(1 - (np.arange(1506, 1546) - 1506) / 40, 0, 1) ** 1.2  # 柱が、後ろの棚に落とす影
    m = ~hashira[330:716, 1506:1546]
    a[330:716, 1506:1546] *= np.where(m, 1 - 0.62 * n[None, :], 1)[..., None]
    # 床
    iro(L, R, 1420, 1590, 760, 900)
    y = np.arange(716, 900)
    lo = np.interp(y, [716, 740, 790, 900], [1420, 1410, 1404, 1404])
    hi = np.interp(y, [716, 740, 790, 900], [1520, 1450, 1590, 1590])
    q = kasane(L, R, 1402, 1592, 716, 900, lo, hi, k=10, hane=6, dark=0.5)
    mix(a, L, R, q, 716, 900, 1000, 2000)
    return a


# ---------------------------------------------------------------- いまの港（4枚をまとめて）
def ishi_obi(a, y0, y1, xc, w0, w1, seed):
    "敷石の向きが変わる所に、見切りの石を縦に1列ならべる。色は、まわりの石から取る"
    r = np.random.default_rng(seed)
    y = y0
    while y < y1:
        k = (y - y0) / max(1, y1 - y0)
        h = int(round((11 + 15 * k) / 2)) * 2
        e = min(y1, y + h)
        w = int(round((w0 + (w1 - w0) * k) / 4)) * 4
        x = xc - w // 2
        near = np.concatenate([a[y:e, x - 70 : x - 6].reshape(-1, 3), a[y:e, x + w + 6 : x + w + 70].reshape(-1, 3)])
        g = near.mean(-1)
        men, me = np.median(near[g > np.percentile(g, 55)], 0), np.median(near[g < np.percentile(g, 7)], 0)
        men = men * r.uniform(0.95, 1.05)
        a[y:e, x : x + w] = men + r.normal(0, 2.2, ((e - y) // 2 + 1, w // 2, 1)).repeat(2, 0).repeat(2, 1)[: e - y]
        a[y : y + 2, x + 4 : x + w - 4] = men * 1.07
        a[e - 4 : e - 2, x + 4 : x + w - 4] = men * 0.86
        a[y:e, x + w - 6 : x + w - 4] = men * 0.88
        for _ in range(2):  # 小さな欠け
            cx, cy = x + 6 + 2 * r.integers(0, max(1, w // 2 - 8)), y + 2 + 2 * r.integers(0, max(1, (e - y) // 2 - 2))
            a[cy : cy + 2, cx : cx + 6] = men * 0.9
        a[e - 2 : e, x : x + w] = me * 1.05
        a[y:e, x : x + 2] = me
        a[y:e, x + w - 2 : x + w] = me
        y = e


def minato(name, migi):
    f = moto(name)
    wid = f.shape[1]
    L, R = pair("bgx_port1", migi, 1480, wid)
    L0, a = L.copy(), f.copy()
    X = np.arange(wid)[None, :]
    # 空：左の絵と右の絵を、雲の似た所で切る
    Ls, Rs = L.copy(), R.copy()
    iro(Ls, Rs, 1482, 1590, 0, 252, far=560, sig=50, half=0)
    y = np.arange(0, 252)
    q = kasane(Ls, Rs, 1484, 1598, 0, 252, np.full(252, 1488), np.interp(y, [0, 190, 251], [1594, 1594, 1500]), k=4, hane=20)
    sora = Ls * (1 - q[..., None]) + Rs * q[..., None]
    sora[252:376, 1484:] = Rs[252:376, 1484:] + (Rs[244:252, 1484:] - R[244:252, 1484:]).mean(0)[None]
    yama = np.interp(np.arange(wid), [1486, 1500, 1520, 1540, 1560, 1580, 1600, 1620, 1640, 1660, 1684], [279, 281, 287, 297, 310, 324, 338, 350, 360, 367, 376])
    yama = np.round(yama / D) * D
    ue = np.zeros((H, wid), bool)
    ue[:376] = np.arange(376)[:, None] < yama[None, :]
    ue &= (X >= 1486) & (X < 2000)
    ue[:270] |= (X[0] > 1100) & (X[0] < 1486)
    ue[:, 2000:] = False
    # 右の絵の低い山と家なみは残す：空だけを入れかえる
    akarui = (f.mean(-1) > 176) & (f[..., 2] > f[..., 0] + 8)
    akarui = cv2.erode(akarui.astype(np.uint8), np.ones((3, 3))) > 0
    ue &= akarui | (X < 1690)
    w = smooth((X - 1110) / 260) * smooth((1990 - X) / 260)
    a = np.where(ue[..., None], a * (1 - w[..., None]) + sora * w[..., None], a)
    # 山：右の斜面の、縦に切れていた色をそろえる。家と木は残す
    hx = np.arange(1322, 1372)
    mine = np.array([252 + int(np.argmax([L0[i - 6 : i, x].mean() - L0[i + 1 : i + 7, x].mean() for i in range(252, 330)])) for x in hx])
    iroy = np.median(np.concatenate([L0[m + 8 : m + 30, x] for m, x in zip(mine, hx)]), 0)
    mura = poly(wid, [(1440, 380), (1440, 330), (1464, 326), (1464, 300), (1472, 278), (1477, 278), (1486, 312), (1494, 316), (1504, 311), (1515, 325), (1520, 338), (1527, 332), (1546, 339),
                      (1560, 334), (1576, 338), (1584, 350), (1582, 362), (1592, 370), (1592, 380)], 2)
    mura &= np.abs(f - iroy).sum(-1) > 30
    mura = cv2.morphologyEx(mura.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5))) > 0
    for x in range(1500, 1688):
        t = float(smooth((x - 1500) / 190))
        c = x // 2 * 2
        sx = 1322 + abs((c - 1440) % 100 - 50) // 2 * 2
        m = mine[min(sx - 1322, len(mine) - 1)]
        for yy in range(int(yama[x]), 376):
            if mura[yy, x]:
                continue
            v = L0[int(m + 8 + min(22, (yy - yama[x]) * 0.5)) // 2 * 2, sx]
            haze = np.array([168, 192, 200], np.float32)
            a[yy, x] = v * (1 - 0.42 * t) + haze * 0.42 * t
    # 岬の先の地面：つぎ足した所の色を、となりに合わせる
    for y0 in range(384, 436, 4):
        r = np.clip(f[y0 : y0 + 4, 1530:1540].mean((0, 1)) / f[y0 : y0 + 4, 1542:1552].mean((0, 1)), 0.86, 1.14)
        s_ = a[y0 : y0 + 4, 1541:1604]
        a[y0 : y0 + 4, 1541:1604] = np.where(((s_[..., 2] - s_[..., 0]) < 24)[..., None], s_ * r, s_)
    # 水と舟：右の絵の舟を、まるごと入れる
    iro(L, R, 1484, 1510, 430, 632, far=300, sig=20)
    q = kasane(L, R, 1482, 1514, 430, 632, k=3, hane=12)
    n = L * (1 - q[..., None]) + R * q[..., None]
    v = (smooth((np.arange(H) - 432) / 26) * (np.arange(H) < 632))[:, None, None] * (smooth((X - 1300) / 60) * smooth((1960 - X) / 60))[..., None]
    a = a * (1 - v) + n * v
    # 敷石：左右を、石の目で切り、見切りの石を1列おく
    y = np.arange(628, 900)
    q = kasane(L, R, 1484, 1596, 628, 900, np.full(272, 1520), np.full(272, 1552), k=4, hane=0)
    n = L0 * (1 - q[..., None]) + R * q[..., None]
    v = (smooth((X - 1380) / 60) * smooth((1700 - X) / 60))[..., None]
    a[632:] = (a * (1 - v) + n * v)[632:]
    ishi_obi(a, 650, 712, 1536, 24, 28, 3)
    ishi_obi(a, 724, 886, 1536, 30, 42, 5)
    # たるは、左の絵の物を、舟の手前にはっきり置く
    taru = poly(wid, [(1521, 609), (1525, 604), (1532, 604), (1534, 608), (1541, 610), (1549, 605), (1553, 610), (1554, 648), (1549, 653), (1527, 653), (1521, 648)], 2)
    over(a, L0, taru)
    kage = poly(wid, [(1553, 640), (1564, 642), (1566, 648), (1556, 654), (1530, 656), (1526, 652), (1553, 652)], 2) & ~taru
    a[kage] *= 0.72
    return a


def asa_sora(a, hiru):
    """朝の空の右がわ（1900 から先）：横じまと、縦の色の段をなくす。
    高さごとの色は、左（日のそば）から右へなだらかに変え、雲の形は昼の絵から取る"""
    X, Y = np.meshgrid(np.arange(a.shape[1], dtype=np.float32), np.arange(H, dtype=np.float32))
    ao = (hiru.mean(-1) > 172) & (hiru[..., 2] > hiru[..., 0] + 6) & (Y < 372)
    ao = cv2.morphologyEx(ao.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7)))
    lab = cv2.connectedComponents(ao)[1]
    ao = (lab == lab[4, 2300]) & (X > 1700)
    ao = cv2.erode(ao.astype(np.uint8), np.ones((3, 3))) > 0

    def tate(x0, x1):  # 高さごとの空の色（なめらか）
        c = np.zeros((H, 3))
        ok = np.zeros(H)
        for y in range(372):
            v = a[y, x0:x1][ao[y, x0:x1]]
            if len(v) > 12:
                c[y], ok[y] = np.median(v, 0), 1
        g = lambda u: cv2.GaussianBlur(u[:, None], (0, 0), 16, borderType=cv2.BORDER_REPLICATE)[:, 0]
        last = int(np.max(np.where(ok > 0)))
        c[last + 1 :], ok[last + 1 :] = c[last], 1
        return np.stack([g(c[:, i] * ok) / np.maximum(g(ok), 1e-3) for i in range(3)], 1)

    hi, mi = tate(1822, 1860), tate(2060, 2240)
    t = smooth((X - 1850) / 590)[..., None]
    moto_ = hi[:, None] * (1 - t) + mi[:, None] * t
    # 雲：昼の絵の、まわりとの明るさの差
    w = ao.astype(np.float32)
    G = lambda u: cv2.GaussianBlur(u, (0, 0), 70)
    base = G(hiru * w[..., None]) / (G(w)[..., None] + 1e-3)
    kumo = (hiru - base).mean(-1)
    pink = np.array([1.15, 0.86, 0.8], np.float32)[None, None] * (1 - t) + np.array([1.0, 0.9, 0.86], np.float32)[None, None] * t
    n = moto_ + kumo[..., None] * pink * 0.95
    k = smooth((X - 1858) / 36) * ao
    k = cv2.GaussianBlur(k.astype(np.float32), (0, 0), 0.8) * ao
    return a * (1 - k[..., None]) + n * k[..., None]


def port_now():
    old = moto("port_now_pile")
    now, pile = minato("port_now", "bgx_port2_nobridge"), minato("port_now_pile", "bgx_port2")
    oya = moto("port_oya")
    same = np.abs(oya - old).mean(-1)
    x1 = 2000
    assert same[:, :x1].mean() < 1.5, same[:, :x1].mean()
    oya[:, :x1] = pile[:, :x1]
    return dict(port_now=now, port_now_pile=pile, port_oya=oya, port_now_dawn=asa(pile))


def asa(pile):
    "朝の絵：舟と水はそのまま。山の帯・たる・敷石・右の空だけを直す"
    a = moto("port_now_dawn")
    mae = a.copy()
    # 山：四角く濃い帯（1576〜1604）を、左右の色でならす
    for y in range(318, 378):
        l, r = a[y, 1566:1575].mean(0), a[y, 1606:1614].mean(0)
        if y < 338 or np.abs(l - r).sum() > 90:  # 右はもう空
            r = l
        t = np.linspace(0, 1, 32)[:, None]
        yama = a[y, 1574:1606].mean(-1) < a[max(0, y - 40), 1640].mean() - 22
        n = l * (1 - t) + r * t + (mae[y, 1534:1566] - mae[y, 1534:1566].mean(0)) * 0.35
        a[y, 1574:1606] = np.where(yama[:, None], n, a[y, 1574:1606])
    # 敷石：昼の絵の敷石を、朝の明るさに合わせて入れる
    y0, x0, x1 = 632, 1400, 1700
    n = a.copy()
    lf = lambda u, sx: cv2.GaussianBlur(u, (0, 0), sigmaX=sx, sigmaY=5, borderType=cv2.BORDER_REPLICATE)
    A, P = a[y0:, 1200:1900], pile[y0:, 1200:1900]
    la, lp = lf(A, 60), lf(P, 14)
    n[y0:, 1200:1900] = la + (P - lp).mean(-1, keepdims=True) * 0.78 * la / la.mean(-1, keepdims=True)
    h = H - y0
    q1 = kasane(a, n, 1400, 1500, y0, H, np.full(h, 1404), np.full(h, 1496), k=4, hane=0)
    q2 = kasane(n, a, 1580, 1690, y0, H, np.full(h, 1584), np.full(h, 1686), k=4, hane=0)
    q = (q1 * (1 - q2))[..., None]
    a = a * (1 - q) + n * q
    # 舟の下のふちに残っていた、板の切れはし
    a[622:638, 1562:1596] = mae[622:638, 1596:1630]
    # たる：昼の絵の物を、となりの舟と同じだけ暗くし、日の側（右上）を光らせる
    k = mae[575:628, 1600:1700].mean((0, 1)) / pile[575:628, 1600:1700].mean((0, 1))
    taru = poly(a.shape[1], [(1521, 609), (1525, 604), (1532, 604), (1534, 608), (1541, 610), (1549, 605), (1553, 610), (1554, 648), (1549, 653), (1527, 653), (1521, 648)], 2)
    b = np.clip((pile - 60) * 1.05 + 60, 0, 255) * k * np.array([1.08, 1.0, 0.95])
    fuchi_ = taru & ~np.roll(np.roll(taru, -2, 1), 2, 0)
    b[fuchi_] = b[fuchi_] * 0.72 + np.array([214, 150, 108]) * 0.28
    a[taru] = b[taru]
    kage = poly(a.shape[1], [(1553, 640), (1564, 642), (1566, 648), (1556, 654), (1530, 656), (1526, 652), (1553, 652)], 2) & ~taru
    a[kage] *= 0.72
    return asa_sora(a, pile)


TSUGI = dict(iso_past=iso_past, hill_past=hill_past, port_past=port_past, port_dusk=port_dusk, cellar2_now=cellar2_now, port_now=port_now)


if __name__ == "__main__":
    out, write = sys.argv[1], "--write" in sys.argv
    os.makedirs("art-raw/moto-tsugi", exist_ok=True)
    for n in [v for v in sys.argv[2:] if not v.startswith("--")]:
        r = TSUGI[n]()
        for name, a in (r if isinstance(r, dict) else {n: r}).items():
            im = Image.fromarray(np.uint8(np.clip(a, 0, 255) + 0.5))
            im.save(os.path.join(out, f"t_{name}.png"))
            if write:
                im.save(f"assets/bg_{name}.jpg", quality=88, optimize=True)
                print(name, im.size, os.path.getsize(f"assets/bg_{name}.jpg") // 1024, "KB")
