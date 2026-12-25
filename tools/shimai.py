# しまいの浜の背景2枚（bg_shimai・bg_shimai_umi）を組む。
# このゲームで実際に歩いた所の絵（灯台・港の家・鐘楼・倒れた塔・渚の岩…）を切り抜き、色を抜いてかじらせ、砂に埋める。
#   1) python tools/shimai.py fuda   切り抜いて白くした札 art-raw/isari/fuda_*.png と、置き方 art-raw/isari/shimai.json を書く
#   2) Blender -b --factory-startup -P tools/isari/place.py -- art-raw/isari shimai_suna 1600 900 48
#      名前は8通り：shimai_suna[_umi][_ura][_z]   _umi＝潮が戻った浜／_ura＝物を消したうしろ／_z＝奥行き
#   3) python tools/shimai.py kumu   assets/bg_shimai.jpg・bg_shimai_umi.jpg と、奥行きの控え art-raw/depth/shimai*.npy を書く
import json, os, sys
import cv2
import numpy as np
from PIL import Image

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, "tools")
OUT = "art-raw/isari/"
load = lambda p: np.asarray(Image.open(p).convert("RGB")).astype(np.float32)
lum = lambda a: a[..., :3] @ np.array([0.3, 0.59, 0.11], np.float32)
smooth = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
ker = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))


def poly(shape, *pts):
    m = np.zeros(shape[:2], np.uint8)
    for p in pts:
        cv2.fillPoly(m, [np.round(np.array(p)).astype(np.int32)], 1)
    return m > 0


def mura(h, w, scale, seed, octs=3):
    # むら（0〜1）。大きな粒から細かい粒まで重ねる
    rng = np.random.default_rng(seed)
    a, k, s = np.zeros((h, w), np.float32), 1.0, float(scale)
    for _ in range(octs):
        g = rng.random((int(h / s) + 4, int(w / s) + 4)).astype(np.float32)
        a += k * cv2.resize(g, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC)[: h, : w] if s >= 1 else 0
        k *= 0.5
        s = max(1.0, s / 2.1)
    lo, hi = np.percentile(a, 1), np.percentile(a, 99)
    return np.clip((a - lo) / (hi - lo), 0, 1)


def kajiru(m, depth, scale, seed, hole=0.0):
    # ふちを、所どころ深さ depth 点までかじる。hole＝面にあく穴の割合
    d = cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 5)
    m = m & (d > depth * np.clip((mura(*m.shape, scale, seed) - 0.42) / 0.58, 0, 1) ** 1.3)
    if hole:
        m &= ~(mura(*m.shape, scale * 1.4, seed + 7) > 1 - hole)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=4)
    for i in range(1, n):  # 浮いた小さなかけらは捨てる
        if st[i, cv2.CC_STAT_AREA] < 60:
            m[lab == i] = False
    return m


SHIRO = [(0.0, (22, 28, 48)), (0.16, (58, 70, 102)), (0.38, (112, 126, 160)), (0.62, (164, 177, 204)), (0.84, (212, 220, 236)), (1.0, (243, 247, 253))]


def shiro(rgb, m, lo, hi, gam=1.0, seed=1, yake=0.12, tsubu=0.05):
    # 色を抜く。線の黒は残し、面は骨のような白へ。lo〜hi＝元の明るさのうち、使う所
    y = np.clip((lum(rgb) - lo) / (hi - lo), 0, 1) ** gam
    h, w = y.shape
    y = y + yake * (mura(h, w, 26, seed) - 0.5) + tsubu * (mura(h, w, 3, seed + 3, 2) - 0.5)
    y = np.clip(y, 0, 1)
    out = np.stack([np.interp(y, [s[0] for s in SHIRO], [s[1][i] for s in SHIRO]) for i in range(3)], -1).astype(np.float32)
    return out


def fuda(name, rgb, m, box):
    # 札として書き出す。ふちの外は、内がわの色をのばしておく（黒いふちが出ないように）
    x0, y0, x1, y1 = box
    c, a = rgb[y0:y1, x0:x1].copy(), m[y0:y1, x0:x1].copy()
    known = a.copy()
    for _ in range(8):
        k = known.astype(np.float32)
        s = cv2.blur(c * k[..., None], (3, 3))
        q = cv2.blur(k, (3, 3))
        new = (~known) & (q > 0)
        c[new] = s[new] / q[new][:, None]
        known |= new
    im = np.dstack([np.clip(c, 0, 255), a * 255]).astype(np.uint8)
    pad = np.zeros((im.shape[0] + 8, im.shape[1] + 8, 4), np.uint8)
    pad[4:-4, 4:-4] = im
    Image.fromarray(pad).save(f"{OUT}fuda_{name}.png")
    return pad.shape[1], pad.shape[0]


# ---------------- 切り抜き ----------------
def todai():
    a = load("art-raw/bgx_hill2.jpg")
    m = poly(a.shape, [(355, 43), (368, 43), (369, 59), (380, 62), (397, 82), (394, 86), (393, 118), (398, 122), (418, 126), (418, 151), (424, 153), (423, 165), (411, 180), (413, 226), (422, 330), (424, 380), (430, 436), (299, 436), (303, 380), (306, 316), (313, 226), (316, 180), (303, 165), (301, 152), (304, 150), (304, 126), (328, 122), (331, 118), (331, 86), (327, 82), (345, 62), (354, 59)])
    R, G, B = a[..., 0], a[..., 1], a[..., 2]
    y = lum(a)
    pale = (B > R + 4) & (y > 118)  # 手すりのすきまと、灯の部屋の向こうの空
    rail = poly(a.shape, [(300, 124), (330, 124), (330, 150), (300, 150)], [(397, 124), (420, 124), (420, 151), (397, 151)])
    room = poly(a.shape, [(332, 84), (393, 84), (393, 117), (332, 117)])
    m &= ~(rail & ((B > R - 2) & (y > 150)))
    m &= ~(room & (pale | ((y > 92) & (B > R - 6))))
    m &= ~poly(a.shape, [(352, 40), (372, 40), (371, 57), (366, 60), (359, 52), (353, 55)])  # 折れた先
    m &= ~poly(a.shape, [(378, 60), (402, 82), (398, 88), (386, 83), (380, 74), (374, 70)])  # 欠けた屋根
    m = kajiru(m, 5, 15, 11)
    c = shiro(a, m, 26, 214, 0.92, 2, 0.16)
    # 白い壁に、はがれた所と、縦の筋
    h, w = m.shape
    X, Y = np.meshgrid(np.arange(w), np.arange(h))
    wall = Y > 170
    hage = (mura(h, w, 22, 31) > 0.7) & wall
    c = np.where(hage[..., None], c * np.array([0.80, 0.83, 0.88], np.float32), c)
    return fuda("todai", c, m, (292, 36, 438, 440))


def ie(name, parts, box, cut=(), seed=5):
    a = load("art-raw/bgx_port1.jpg")
    m = poly(a.shape, *parts)
    fuchi = cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 5) < 9  # 空の残りを消すのは、ふちだけ（青い戸は残す）
    m &= ~((a[..., 2] > a[..., 0] + 6) & (lum(a) > 128) & fuchi & (np.arange(a.shape[0])[:, None] < 280))
    if cut:
        m &= ~poly(a.shape, *cut)
    m = kajiru(m, 9, 20, seed)
    c = shiro(a, m, 24, 232, 0.86, seed)
    return fuda(name, c, m, box)


def tou():
    # 倒れた白い塔（鎮まった塔）。海藻と水たまりは、とうに無い
    a = load("art-raw/chinto_now.jpg")
    R, G, B = a[..., 0], a[..., 1], a[..., 2]
    y = lum(a)
    mo = ((G > R + 2) & (G > B + 16)) | ((R > B + 34) & (y < 150)) | ((B > R + 14) & (y > 60) & (np.arange(a.shape[0])[:, None] < 545))
    mo |= (B < 0.74 * G) & (y < 152)
    mo = cv2.dilate(mo.astype(np.uint8), ker(5)) > 0
    k = (~mo).astype(np.float32)
    base = cv2.GaussianBlur(y * k, (0, 0), 13) / (cv2.GaussianBlur(k, (0, 0), 13) + 1e-3)
    own = cv2.GaussianBlur(y, (0, 0), 7)
    a = np.where(mo[..., None], np.clip(base + 0.26 * (y - own), 0, 255)[..., None], a)
    m = poly(a.shape, [(476, 458), (1134, 458), (1152, 476), (1164, 482), (1172, 466), (1178, 458), (1344, 458), (1344, 704), (1290, 704), (1262, 690), (1240, 640), (1218, 610), (1206, 570), (1196, 570), (1184, 596), (1170, 612), (1168, 640), (1150, 660), (1158, 672), (1156, 700), (476, 704)])
    dark = (lum(a) < 46) & poly(a.shape, [(1150, 480), (1262, 480), (1262, 704), (1150, 704)])
    m &= ~cv2.morphologyEx(dark.astype(np.uint8), cv2.MORPH_OPEN, ker(5)).astype(bool)
    m &= ~poly(a.shape, [(476, 440), (560, 440), (552, 474), (528, 492), (540, 520), (516, 548), (524, 590), (500, 640), (508, 704), (476, 704)])  # 左の折れ口
    m = kajiru(m, 10, 24, 21)
    c = shiro(a, m, 44, 222, 0.95, 9, 0.10)
    return fuda("tou", c[:, ::-1], m[:, ::-1], (0, 446, 872, 706))


def iwa():
    # はじまりの渚の岩。すり減って、角が無い
    a = load("art-raw/nagisa_taiko.jpg")
    m = poly(a.shape, [(1160, 164), (1175, 164), (1194, 180), (1198, 202), (1206, 233), (1220, 266), (1226, 292), (1227, 330), (1226, 362), (1240, 378), (1246, 404), (1248, 440), (1052, 440), (1064, 424), (1068, 412), (1065, 396), (1065, 366), (1074, 324), (1076, 297), (1090, 282), (1093, 260), (1098, 226), (1104, 200), (1108, 188), (1131, 180)])
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, ker(57)) > 0
    y = lum(a)
    # 継ぎ目に見える線をうすめる：周りより暗い細い線だけ、周りの明るさへ寄せる
    wide = cv2.morphologyEx(y, cv2.MORPH_CLOSE, ker(13))
    wide = cv2.GaussianBlur(wide, (0, 0), 2.2)
    y2 = np.where(wide - y > 10, wide - (wide - y) * 0.30, y)
    y2 = cv2.bilateralFilter(y2.astype(np.float32), 9, 26, 5)
    # 丸い塊に見せる、大きな陰
    d = cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 5)
    X, Y = np.meshgrid(np.arange(a.shape[1]), np.arange(a.shape[0]))
    side = smooth((X - 1150) / 92.0) * 12 + (1 - smooth(d / 15.0)) * 14 * (X > 1150)
    c = shiro(np.repeat((y2 - side)[..., None], 3, -1), m, 26, 226, 0.9, 14, 0.09, 0.03)
    m = kajiru(m, 5, 34, 41)
    return fuda("iwa", c, m, (1046, 158, 1252, 442))


def rokkotsu():
    # 船の肋。白い所にある濃い線だけを拾う
    a = load("art-raw/kare_now.jpg")
    y = lum(a)
    y = cv2.medianBlur(y.astype(np.uint8), 3).astype(np.float32)
    L = [(262, 300), (300, 288), (318, 262), (346, 256), (372, 232), (410, 226), (452, 206), (480, 206), (478, 226), (470, 330), (474, 448), (420, 448), (398, 440), (262, 424)]
    R = [(650, 200), (672, 200), (712, 280), (722, 232), (742, 232), (764, 262), (788, 268), (806, 296), (822, 350), (818, 372), (744, 372), (716, 380), (708, 440), (676, 440), (668, 396), (690, 380), (686, 300)]
    # 濃い所から始めて、つながる中くらいの濃さまで広げる（遠くにかすむ肋は拾わない）
    koi, usui = y < 142, (y < np.where(np.arange(a.shape[0]) < 348, 204, 164)[:, None]) & poly(a.shape, L, R)
    n, lab = cv2.connectedComponents(usui.astype(np.uint8), connectivity=4)
    m = np.isin(lab, np.unique(lab[koi & usui])) & usui
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, ker(5)) > 0
    m &= ~poly(a.shape, [(374, 384), (418, 384), (420, 450), (366, 450), (376, 424), (380, 404)], [(318, 420), (346, 420), (352, 450), (318, 450)], [(454, 300), (500, 300), (500, 450), (452, 450), (444, 416), (440, 396)])  # 氷のかけらと、奥の小屋
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, ker(5)) > 0
    n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=8)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] < 500:
            m[lab == i] = False
    c = shiro(a, m, 30, 176, 0.72, 17, 0.12)
    # 右の組を左へ寄せて、1そうの船に見えるように
    c2, m2 = np.zeros_like(c), np.zeros_like(m)
    c2[:, 250:500], m2[:, 250:500] = c[:, 250:500], m[:, 250:500]
    dx, dy = 112, 26
    for x0, x1 in ((640, 830),):
        q = m[: -dy or None, x0:x1]
        c2[dy:, x0 - dx : x1 - dx][q] = c[: -dy or None, x0:x1][q]
        m2[dy:, x0 - dx : x1 - dx] |= q
    # まんなかに、折れた肋を2本（左の3本めを写して、短く切る）
    for sx, ex, top in ((338, 488, 330), (300, 520, 352)):
        q = m[:, sx - 34 : sx + 24].copy()
        q[:top] = False
        q &= poly(q.shape, [(0, top + 16), (24, top), (44, top + 10), (58, top + 4), (58, 768), (0, 768)])
        z = c2[:, ex - 34 : ex + 24]
        z[q] = c[:, sx - 34 : sx + 24][q]
        m2[:, ex - 34 : ex + 24] |= q
    return fuda("rokkotsu", c2, m2, (252, 196, 724, 450))


def kane():
    import yoru
    a = load("assets/bg_kane_dusk.jpg")
    m = yoru.kane_mask(a).copy()
    m[566:] = False
    y = lum(a)
    # 鐘の下に残った夕空と、ふちの細かい切れはし
    m &= ~(poly(a.shape, [(1106, 226), (1262, 226), (1262, 250), (1106, 250)]) & ((y > 74) & ~poly(a.shape, [(1178, 200), (1198, 200), (1198, 252), (1178, 252)])))
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, ker(5)) > 0
    m &= ~poly(a.shape, [(1230, -5), (1262, 0), (1320, 66), (1312, 78), (1290, 70), (1284, 92), (1270, 60), (1244, 40)])  # 欠けた屋根
    c = shiro(a, m, 8, 128, 0.74, 23, 0.10)
    m = kajiru(m, 8, 22, 27)
    return fuda("kane", c, m, (1040, 0, 1330, 570))


def yurikago():
    a = load("art-raw/hinowa.jpg")
    R, B = a[..., 0], a[..., 2]
    m = ((R > B + 26) | (lum(a) < 92)) & ~((lum(a) > 168) & (R < B + 78)) & poly(a.shape, [(104, 604), (124, 600), (132, 610), (172, 614), (186, 606), (200, 612), (201, 648), (205, 654), (196, 668), (166, 674), (162, 662), (170, 652), (140, 650), (126, 660), (94, 660), (96, 652), (106, 648), (102, 622)])
    c = shiro(a, m, 40, 214, 1.05, 29, 0.10)
    return fuda("yurikago", c, m, (90, 596, 208, 676))


def wan():
    a = load("art-raw/uro_oya_ato.jpg")
    L = a[555:622, 1156:1204]
    b = np.concatenate([L, L[:, ::-1]], 1)
    h, w = b.shape[:2]
    m = poly(b.shape, [(4, 16), (14, 7), (34, 5), (62, 5), (82, 7), (92, 16), (90, 30), (80, 46), (62, 58), (34, 58), (16, 46), (6, 30)])
    X, Y = np.meshgrid(np.arange(w), np.arange(h))
    naka = ((X - 48) / 40.0) ** 2 + ((Y - 15) / 9.0) ** 2 < 1
    c = shiro(b * np.where(naka, 0.7, 1.25)[..., None], m, 12, 118, 0.6, 33, 0.08)
    return fuda("wan", c, m, (0, 0, w, h))


def hashira():
    # 背くらべの柱。刻みが残っている
    a = load("assets/bg_home_now.jpg")
    x0, x1, y0, y1 = 898, 950, 360, 640
    b = a[y0:y1, x0:x1].copy()
    m = poly(b.shape, [(3, 58), (12, 34), (20, 46), (27, 22), (36, 40), (45, 30), (49, 52), (49, 280), (3, 280)])
    m = kajiru(m, 4, 12, 37)
    c = shiro(b, m, 14, 104, 0.66, 39, 0.08)
    for y, x, n in ((98, 14, 24), (120, 12, 22), (138, 16, 24), (160, 13, 22), (176, 15, 20), (190, 14, 18), (203, 15, 16)):
        c[y : y + 4, x : x + n] = (40, 50, 80)
        c[y + 4 : y + 7, x + 1 : x + n] = (240, 245, 252)
    c[:, :5] *= 0.62
    c[:, 44:] *= 0.7
    return fuda("hashira", c, m, (0, 0, x1 - x0, y1 - y0))


def kanmuri():
    # 冠。4倍の大きさで描いて、縮める
    k = 4
    W, H = 92 * k, 58 * k
    im = np.zeros((H, W, 3), np.float32) + 128
    m = np.zeros((H, W), np.uint8)
    cx, cy, rx, ry = 46 * k, 36 * k, 37 * k, 11 * k
    q = np.linspace(0, 2 * np.pi, 181)

    def wa(hh, back):
        pts, low = [], []
        for t in (np.linspace(np.pi, 2 * np.pi, 91) if back else np.linspace(0, np.pi, 91)):
            u = (t % (np.pi / 3.5)) / (np.pi / 3.5)
            pts.append((cx + rx * 1.07 * np.cos(t), cy + ry * np.sin(t) - hh * k * (0.52 + 0.48 * abs(2 * u - 1) ** 1.6)))
            low.append((cx + rx * np.cos(t), cy + ry * np.sin(t)))
        return np.round(np.array(pts + low[::-1])).astype(np.int32)

    b, f = wa(23, True), wa(25, False)
    cv2.fillPoly(im, [b], (92, 92, 92))
    cv2.fillPoly(m, [b], 1)
    cv2.fillPoly(im, [f], (214, 214, 214))
    cv2.fillPoly(m, [f], 1)
    for t in np.linspace(0.28, np.pi - 0.28, 6):  # 石の抜けた跡
        cv2.ellipse(im, (int(cx + rx * 1.02 * np.cos(t)), int(cy + ry * np.sin(t) - 8 * k)), (int(2.6 * k), int(2.1 * k)), 0, 0, 360, (70, 70, 70), -1)
    e = np.array([(cx + rx * np.cos(t), cy + ry * np.sin(t) - 3 * k) for t in np.linspace(0, np.pi, 60)], np.int32)
    cv2.polylines(im, [e], False, (120, 120, 120), k)
    X = np.arange(W)[None, :, None] / W
    im = im * (1.12 - 0.5 * smooth((X - 0.45) / 0.55))
    im = cv2.resize(im, (W // k, H // k), interpolation=cv2.INTER_AREA)
    m = cv2.resize(m.astype(np.float32), (W // k, H // k), interpolation=cv2.INTER_AREA) > 0.5
    return fuda("kanmuri", shiro(im, m, 34, 236, 0.9, 43, 0.06), m, (0, 0, W // k, H // k))


def zori():
    k = 4
    W, H = 78 * k, 34 * k
    im = np.zeros((H, W, 3), np.float32) + 120
    m = np.zeros((H, W), np.uint8)
    for ox in (20, 55):  # 2つ、きちんとそろえて。鼻緒は奥
        p = np.array([(ox + (9.6 + 1.6 * np.sin(t)) * np.cos(t) - 5.0 * np.sin(t) * 0.5, 17 + 11.5 * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 60)]) * k
        cv2.fillPoly(im, [np.int32(p + [0, 3 * k])], (74, 74, 74))
        cv2.fillPoly(m, [np.int32(p + [0, 3 * k])], 1)
        cv2.fillPoly(im, [np.int32(p)], (206, 206, 206))
        cv2.fillPoly(m, [np.int32(p)], 1)
        for i in range(5):  # わらの目
            y = 10 + i * 4
            cv2.line(im, (int((ox - 7) * k), int(y * k)), (int((ox + 7) * k), int((y + 0.6) * k)), (168, 168, 168), k // 2 + 1)
        t0, a1, a2 = ((ox + 1.8) * k, 9.6 * k), ((ox - 8.2) * k, 18 * k), ((ox + 8.6) * k, 18 * k)
        for e in (a1, a2):
            cv2.line(im, tuple(map(int, t0)), tuple(map(int, e)), (58, 58, 58), int(2.4 * k))
    im = cv2.resize(im, (W // k, H // k), interpolation=cv2.INTER_AREA)
    m = cv2.resize(m.astype(np.float32), (W // k, H // k), interpolation=cv2.INTER_AREA) > 0.5
    return fuda("zori", shiro(im, m, 30, 226, 0.9, 47, 0.05), m, (0, 0, W // k, H // k))


H1 = [(0, 60), (28, 60), (28, 31), (66, 31), (66, 60), (277, 60), (312, 126), (286, 132), (290, 330), (0, 330)]
H2 = [(281, 188), (321, 108), (468, 105), (482, 197), (472, 206), (440, 210), (440, 350), (290, 350), (290, 200)]
H4 = [(632, 168), (747, 168), (747, 139), (773, 139), (773, 167), (785, 167), (808, 247), (800, 256), (800, 368), (612, 368), (612, 246)]
H5 = [(803, 258), (819, 243), (819, 196), (840, 196), (840, 226), (873, 202), (917, 236), (917, 208), (940, 208), (940, 254), (960, 270), (960, 370), (806, 370)]

# 置き方。x＝背景の横の位置、y＝砂に触れる高さ（絵の点。遠いほど450に近い）、k＝札の縮尺、ume＝砂に埋まる分（元の札の点）、
# kata＝かたむき（度。＋で右へ）、mori＝根もとの吹きだまりの高さ（画面の点）、ya＝暗さ（1＝そのまま）
OKU = [
    dict(n="kane", x=1258, y=512, k=0.38, ume=92, kata=-9, mori=20, ya=0.95),
    dict(n="ie_a", x=700, y=498, k=0.38, ume=84, kata=5, mori=14, ya=0.95),
    dict(n="ie_b", x=818, y=495, k=0.35, ume=78, kata=-7, mori=12, ya=0.9),
    dict(n="todai", x=572, y=503, k=0.86, ume=104, kata=9, mori=26, ya=1.0),
    dict(n="tou", x=128, y=574, k=0.54, ume=96, kata=-2.4, mori=20, ya=1.0),
    dict(n="rokkotsu", x=972, y=548, k=0.64, ume=42, kata=3, mori=10, ya=1.0),
    dict(n="iwa", x=430, y=624, k=0.86, ume=152, kata=9, mori=18, ya=0.97),
    dict(n="hashira", x=1140, y=616, k=0.6, ume=44, kata=5, mori=8, ya=0.96),
    dict(n="yurikago", x=592, y=634, k=0.74, ume=14, kata=-8, mori=5, ya=1.0),
    dict(n="kanmuri", x=742, y=628, k=0.72, ume=11, kata=-13, mori=4, ya=1.0),
    dict(n="zori", x=930, y=640, k=0.70, ume=3, kata=0, mori=1, ya=1.0),
    dict(n="wan", x=850, y=612, k=0.56, ume=16, kata=11, mori=4, ya=1.0),
]


def make():
    size = {}
    size["todai"] = todai()
    size["ie_a"] = ie("ie_a", [H1[:8] + [(290, 330), (150, 330), (150, 60)], H2], (150, 24, 488, 352), [[(196, 52), (232, 52), (226, 82), (240, 104), (212, 118), (190, 96), (200, 74)]], 5)
    size["ie_b"] = ie("ie_b", [H4, H5], (606, 134, 964, 372), [[(664, 160), (700, 160), (706, 186), (690, 204), (672, 192), (676, 176)]], 8)
    size["tou"] = tou()
    size["iwa"] = iwa()
    size["rokkotsu"] = rokkotsu()
    size["kane"] = kane()
    size["yurikago"] = yurikago()
    size["wan"] = wan()
    size["hashira"] = hashira()
    size["kanmuri"] = kanmuri()
    size["zori"] = zori()
    json.dump([dict(o, w=size[o["n"]][0], h=size[o["n"]][1]) for o in OKU], open(OUT + "shimai.json", "w"), ensure_ascii=False, indent=1)
    print({k: v for k, v in size.items()})


def ten(a, seed, y0, k=1.0):
    # 砂の粒。2点ひと組の明るい点・暗い点を、まばらに打つ
    H, W = a.shape[:2]
    rng = np.random.default_rng(seed)
    h, w = H // 2, W // 2
    r = rng.random((h, w)).astype(np.float32)
    v = np.where(r < 0.011, -30, np.where(r < 0.03, -13, np.where(r > 0.982, 15, 0))).astype(np.float32) * k
    v *= (np.arange(h)[:, None] * 2 > y0) * (0.35 + 0.65 * np.clip((np.arange(h)[:, None] * 2 - y0) / 220.0, 0, 1))
    return a + cv2.resize(v, (W, H), interpolation=cv2.INTER_NEAREST)[..., None]


def ashiato(a):
    # 父の足あと：踏んばって、引きずられて、また、踏んばった跡。左から、いま父の立つ所（x1330）まで
    H, W = a.shape[:2]
    d, u = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
    rng = np.random.default_rng(6)
    x, n = 720.0, 0
    while x < 1262:
        y = 742 - (x - 720) * 0.05 + rng.normal(0, 1.2)
        L = 26 + rng.uniform(0, 26) + n * 5
        for dy, dx in ((-6, 9), (6, 0)):
            qx, qy, ex, ey = x + dx, y + dy, x + dx + L, y + dy - L * 0.05
            for t in np.linspace(0, 1, 60):  # 引きずった溝：先へ行くほど深い
                cv2.ellipse(d, (int(qx + (ex - qx) * t), int(qy + (ey - qy) * t)), (2, 1), 0, 0, 360, 0.18 + 0.34 * float(t), -1)
            cv2.ellipse(d, (int(ex + 5), int(ey)), (9, 3), -4, 0, 360, 0.95, -1)  # 踏んばったかかと
            cv2.ellipse(u, (int(ex + 17), int(ey)), (4, 4), 0, 0, 360, 1.0, -1)  # 押されて盛りあがった砂
            cv2.line(u, (int(qx), int(qy + 4)), (int(ex), int(ey + 4)), 0.4, 1)
        x += L + 46 + rng.uniform(0, 26)
        n += 1
    d, u = cv2.GaussianBlur(d, (0, 0), 1.0), cv2.GaussianBlur(u, (0, 0), 1.3)
    return a * (1 - 0.42 * d[..., None]) + 30 * u[..., None] * (1 - d[..., None])


def hoshi(a, seed, n, y1):
    # もどってきた星
    rng = np.random.default_rng(seed)
    for _ in range(n):
        x, y = int(rng.uniform(0, 800)) * 2, int(rng.uniform(0, 1) ** 1.25 * y1 / 2) * 2
        b = rng.uniform(0.18, 1) ** 2.4
        c = np.array((226, 234, 255) if rng.random() < 0.8 else (255, 236, 206), np.float32)
        a[y : y + 2, x : x + 2] = a[y : y + 2, x : x + 2] * (1 - b) + c * b
        if b > 0.62:
            for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2)):
                q = a[max(0, y + dy) : y + dy + 2, max(0, x + dx) : x + dx + 2]
                q += (c - q) * 0.22 * b
    return a


def kumu():
    # 見える絵と、物を消した「うしろの絵」（_ura）を、同じ手順で仕上げる
    for name in ("shimai", "shimai_umi"):
        for ura in (False, True):
            shiage(name, name.endswith("umi"), ura)


def shiage(name, umi, ura):
        from dot import dot
        src = f"{OUT}shimai_suna{'_umi' if umi else ''}{'_ura' if ura else ''}"
        im = np.asarray(Image.open(src + ".png").convert("RGBA")).astype(np.float32)
        H, W = im.shape[:2]
        al = im[..., 3:] / 255
        c = im[..., :3]
        t = np.clip(np.arange(H) / 456.0, 0, 1)[:, None, None]
        if umi:
            sky = np.array((6, 9, 27)) * (1 - t) + np.array((30, 46, 92)) * t ** 2.2
            sky = hoshi(np.repeat(sky, W, 1).astype(np.float32), 12, 230, 400)
        else:
            sky = np.repeat(np.array((2, 3, 8)) * (1 - t) + np.array((8, 11, 21)) * t ** 2, W, 1).astype(np.float32)
            c = ten(ashiato(c), 3, 486)
        if umi:
            c = ten(c, 3, 806, 0.8)
        a = c * al + sky * (1 - al)
        q = dot(Image.fromarray(np.uint8(np.clip(a, 0, 255))), colors=88)
        if umi:  # 減色で星が消えないよう、空だけは描き直す
            b = np.asarray(q).astype(np.float32).copy()
            k = al[::2, ::2].repeat(2, 0).repeat(2, 1) < 0.02
            q = Image.fromarray(np.uint8(np.where(k, sky, b)))
        f = f"art-raw/depth/{name}_ura.png" if ura else f"assets/bg_{name}.jpg"
        q.save(f) if ura else q.save(f, quality=90, subsampling=0)
        # 奥行き。推定ではなく、置いた場所そのものから
        z = cv2.imread(src + "_z.png", cv2.IMREAD_UNCHANGED).astype(np.float32)
        z = z[..., :3].max(-1) / 65535 * (z[..., 3] > 32767)
        np.save(f"art-raw/depth/{name}{'_ura' if ura else ''}.npy", cv2.resize(z, (924, 518), interpolation=cv2.INTER_NEAREST).astype(np.float32))
        print(f, os.path.getsize(f) // 1024, "KB 奥行き", round(float(z.max()), 3), round(float(np.median(z[700:720])), 3))


if __name__ == "__main__":
    {"fuda": make, "kumu": kumu}[sys.argv[1]]()
