# 夕方の浜の絵を、今ある背景から組む（新しい絵は使わない）。
#   python tools/wakare.py 出力先 [--write]
#   wakare＝潮の引いた夕方／wakare_michi＝満ち潮（水が手前まで来た所。src/wakare.js が、動く水ぎわで切り抜いて重ねる）／wakare_yoru＝暗くなったあと
# 地は「浜ごと無くなったあと」の鐘の浜を左右に返した物。左に岬と灯台（丘の絵から）、右の沖に島（港の絵から）を置く
import os, sys
import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yoru as Y

W, H = 1600, 900
HZ = Y.KANE_H  # 水平線
HI = 690  # 日の沈む所（返したあとの x）
X, YY = np.meshgrid(np.arange(W), np.arange(H))
lum, smooth, poly = Y.lum, Y.smooth, Y.poly


def small(c, m, k, flip=False):
    # 切り抜きを k 倍に。2点ひと組のドットにそろえる
    if flip:
        c, m = c[:, ::-1], m[:, ::-1]
    w, h = int(c.shape[1] * k) // 2 * 2, int(c.shape[0] * k) // 2 * 2
    f = lambda v: cv2.resize(cv2.resize(np.ascontiguousarray(v).astype(np.float32), (w // 2, h // 2), interpolation=cv2.INTER_AREA), (w, h), interpolation=cv2.INTER_NEAREST)
    q = f(m)
    c = f(c * m[..., None]) / np.maximum(q, 0.02)[..., None]
    return c, q > 0.5


def put(a, c, m, x, y):
    # 左はし x・足もと y。a と同じ大きさの切り抜きの形も返す
    h, w = m.shape
    full = np.zeros((a.shape[0], W), bool)
    x0, x1, y0, y1 = max(0, x), min(W, x + w), max(0, y - h), min(a.shape[0], y)
    s = (slice(y0 - (y - h), y1 - (y - h)), slice(x0 - x, x1 - x))
    full[y0:y1, x0:x1] = m[s]
    col = np.zeros_like(a)
    col[y0:y1, x0:x1] = c[s]
    a[full] = col[full]
    return full


def misaki():
    # 岬：丘の絵の、灯台の左うしろの山。崖が右（海）を向くように返す
    d = Y.load("bg_hill_now")
    m = poly(d.shape, [(1114, 266), (1120, 258), (1170, 246), (1212, 226), (1232, 200), (1262, 184), (1310, 160), (1350, 164), (1420, 180), (1490, 200), (1540, 214), (1600, 222), (1600, 300), (1500, 300), (1240, 292), (1214, 276), (1190, 268)])
    # 空と海は青い。山は青くない所
    m &= ~((d[..., 2] > d[..., 1] * 1.02) & (YY_(d) < 262) & (d[..., 2] > 150))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=4)
    m = lab == 1 + int(np.argmax(st[1:, 4]))
    # 手前の丘が重なっている所は、すぐ上の山はだを写す（すそまで、ひと続きの山に）
    d = d.copy()
    for x in range(1230, 1600):
        y0 = int(np.interp(x, [1230, 1300, 1340, 1390, 1440, 1500, 1600], [290, 266, 254, 248, 254, 268, 300])) - 8
        for y in range(y0, 272):
            d[y, x] = d[y0 - 1 - (y - y0) % 34, x]
    m[200:272, 1236:1600] |= np.arange(200, 272)[:, None] > np.interp(np.arange(1236, 1600), [1236, 1262], [262, 200])[None, :]
    return d[150:268, 1100:1600], m[150:268, 1100:1600]


YY_ = lambda d: np.arange(d.shape[0])[:, None]


def todai():
    # 灯台：丘の絵から
    d = Y.load("bg_hill_now")
    m = poly(d.shape, [(1652, 50), (1664, 50), (1668, 66), (1690, 82), (1700, 94), (1700, 104), (1698, 138), (1724, 148), (1726, 176), (1732, 180), (1732, 196), (1718, 206), (1722, 300), (1730, 400), (1736, 500), (1736, 545), (1590, 545), (1586, 500), (1592, 400), (1598, 300), (1602, 206), (1588, 196), (1588, 180), (1592, 176), (1592, 150), (1620, 138), (1618, 104), (1618, 94), (1628, 82), (1650, 66)])
    b = (d[..., 2] > d[..., 0] + 8) & (d[..., 2] > 150)  # 手すりのすきまの空
    m &= ~(b & (YY_(d) < 182))
    return d[48:470, 1584:1740], m[48:470, 1584:1740]


def shima():
    # 沖の島と村：港の絵から（港から見えている、同じ島）
    d = Y.load("bg_port_now_pile")
    p = [(133, 278), (150, 268), (196, 262), (196, 242), (213, 235), (231, 236), (231, 208), (245, 198), (268, 196), (280, 208), (292, 207), (311, 213), (312, 176), (319, 159), (327, 176), (328, 223), (382, 223), (386, 212), (392, 200), (408, 192), (424, 200), (436, 218), (438, 250), (430, 264), (452, 283), (440, 289), (300, 290), (200, 286)]
    m = poly(d.shape, [(x + 1150, y + 120) for x, y in p])
    return d[270:412, 1280:1604], m[270:412, 1280:1604]


def kage(c, dark, mid, high, gam=1.0, keep=0.25):
    return Y.night(c, dark=dark, mid=mid, high=high, gam=gam, keep=keep)


def fuchi(m, dx, dy):
    # 片がわのふち（光の当たる側）
    s = np.zeros_like(m)
    h, w = m.shape
    s[max(0, -dy):h - max(0, dy), max(0, -dx):w - max(0, dx)] = m[max(0, dy):h - max(0, -dy), max(0, dx):w - max(0, -dx)]
    return m & ~s


def sora():
    # 夕焼けの空と、右のはしの崖。左の岩は消す
    keep, Y.shadow = Y.shadow, lambda *a, **k: None
    a = Y.kane("ato", False)[:HZ][:, ::-1].copy()
    Y.shadow = keep
    land = cv2.dilate(Y.kane_land(np.concatenate([a, np.zeros((H - HZ, W, 3), np.float32)], 0)[:, ::-1])[:HZ][:, ::-1].astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    # 水平線ぎわに残る低い陸の線と、日をはさんで対になっている小さい雲も消す
    y, x = YY[:HZ], X[:HZ]
    kumo = ((x > 440) & (x < 560) & (y > 380) & (y < 414)) | ((x > 1080) & (x < 1150) & (y > 380) & (y < 420))
    hikui = (y > 438) & (x > 740) & (x < 1420)
    a[430:HZ, 560:HI] = a[430:HZ, HI + 1 : 2 * HI - 559][:, ::-1]
    land |= kumo | hikui
    kesu = land & (x < 1400)
    ok = (~land).astype(np.float32)[..., None]
    num, den = np.zeros_like(a), np.zeros_like(ok)
    for sx in (40, 110, 260):
        b = cv2.GaussianBlur(a * ok, (0, 0), sigmaX=sx, sigmaY=1.2)
        q = cv2.GaussianBlur(ok, (0, 0), sigmaX=sx, sigmaY=1.2)[..., None]
        w = 1 / sx**2
        num += b * w
        den += q * w
    fill = num / np.maximum(den, 1e-6)
    # 横に長い雲の筋を、日の右どなりの空から写して足す
    det = a - cv2.GaussianBlur(a, (0, 0), 26)
    src = det[:, 700:930]
    n = src.shape[1]
    t = np.concatenate([src, src[:, ::-1]], 1)
    tile = np.concatenate([t] * (W // (2 * n) + 2), 1)[:, 137 : 137 + W]
    fill = np.clip(fill + tile * 0.8 * (1 - smooth((y - 368) / 14.0))[..., None], 0, 255)
    e = cv2.GaussianBlur(kesu.astype(np.float32), (3, 3), 0)[..., None]
    a = a * (1 - e) + fill * e
    # 水平線のすぐ上は、その上の空を折り返して写す
    k = smooth((x[0] - 742) / 30.0)[None, :, None] * (x[0] < 1484)[None, :, None]
    a[438:HZ] = a[438:HZ] * (1 - k) + a[421:438][::-1] * k
    return a, land & ~kesu


def tsukuru(yoru=False):
    top, gake = sora()
    land = gake.copy()
    glow = np.zeros((HZ, W), bool)
    if yoru:
        s = Y.stars(W, 446, low=(34, 48, 92))
        s = np.concatenate([s, np.repeat(s[-1:], HZ - 446, 0)], 0)
        k = smooth((np.arange(HZ) - 420) / 20.0)[:, None, None]
        s = s * (1 - k) + cv2.GaussianBlur(s, (0, 0), sigmaX=40, sigmaY=6) * k
        rock = kage(top, (6, 9, 22), (22, 30, 58), (50, 64, 104), keep=0.05)
        # 日の沈んだ所に、少しだけ残る明るみ
        q = np.exp(-((YY[:HZ] - HZ) / 64.0) ** 2) * np.exp(-((X[:HZ] - HI) / 430.0) ** 2)
        s = np.clip(s + q[..., None] * np.array([112, 62, 46]), 0, 255)
        top = np.where(gake[..., None], rock, s)
    # 島（いちばん遠い）
    c, m = small(*shima(), 0.74)
    pal = ((7, 10, 24), (26, 34, 64), (62, 74, 112)) if yoru else ((58, 34, 52), (128, 74, 76), (224, 146, 108))
    I = put(top, kage(c, *pal, keep=0.18), m, 1262, HZ)
    # 岬。遠いほうの山を、奥にもう1つ重ねて、陸が左へ続いて見えるように
    c, m = small(*misaki(), 1.05, True)
    pal = ((8, 11, 26), (22, 30, 58), (44, 56, 92)) if yoru else ((70, 42, 58), (126, 72, 76), (186, 112, 92))
    A = put(top, kage(c, *pal, gam=1.2, keep=0.12), m, -196, HZ)
    c, m = small(*misaki(), 1.5, True)
    pal2 = (9, 13, 30) if yoru else (64, 38, 50)
    pal = ((5, 8, 20), (17, 24, 48), (40, 52, 88)) if yoru else ((38, 24, 40), (92, 54, 62), (158, 94, 78))
    c = kage(c, *pal, gam=1.25, keep=0.16)
    if not yoru:
        c[fuchi(m, 2, -2)] = (222, 138, 92)
    B = put(top, c, m, -150, HZ)
    # 灯台。まだ、灯は入っていない
    c, m = small(*todai(), 0.29)
    pal = ((9, 12, 28), (46, 58, 96), (92, 108, 156)) if yoru else ((44, 28, 44), (122, 78, 84), (212, 146, 122))
    c = kage(c, *pal, keep=0.12)
    if not yoru:
        c[fuchi(m, 2, 0) | fuchi(m, 4, 0)] = (252, 186, 128)
    tx = 296
    C = put(top, c, m, tx - m.shape[1] // 2, int(np.nonzero(B[:, tx])[0][0]) + 14)
    # すそに草の影を重ねて、丘に立たせる
    rng = np.random.default_rng(5)
    by = int(np.nonzero(C.any(1))[0][-1])
    for i in range(-15, 16):
        n = int(rng.integers(2, 6)) * 2
        x0 = tx + i * 2
        top[by - n + 3 : by + 3, x0 : x0 + 2] = np.array(pal2, np.float32)
    land |= I | A | B | C
    if yoru:
        # 島の家の灯
        for x, y in ((1318, 424), (1340, 414), (1372, 420), (1392, 424)):
            top[y : y + 4, x : x + 4] = (255, 206, 124)
            Y.glow(top, x + 2, y + 2, 20, (255, 184, 88), 0.5)
    return top, land


def hama(top, yoru, KB):
    # 海と砂。KB＝水ぎわの高さ
    d = Y.load("bg_kane_dusk")
    sand = Y.bare(d)[:, ::-1].copy()
    a = np.concatenate([top, sand[HZ:]], 0)
    if yoru:
        g = Y.night(np.clip(sand, 0, 255), dark=(6, 9, 24), mid=(34, 46, 88), high=(104, 128, 186), gam=1.05, keep=0.12)
        a[HZ:] = g[HZ:]
        w = Y.water(top, W, KB - HZ + 12, dim=0.92, tone=(0.9, 1.0, 1.12), spark=0.05, sc=(120, 150, 200))
        foam, wet = (120, 146, 196), (0.72, 0.78, 0.9)
    else:
        w = Y.water(top, W, KB - HZ + 12, dim=0.84, tone=(0.86, 0.94, 1.12), spark=0.3, sx=HI, sc=(255, 214, 130))
        w = w * 0.84 + np.array([48, 52, 96], np.float32) * 0.16
        foam, wet = (255, 222, 178), (0.66, 0.64, 0.74)
    rng = np.random.default_rng(8)
    x1 = np.arange(W)
    edge = np.round((KB - 6 + 7 * np.sin(x1 * 0.011) + 4 * np.sin(x1 * 0.031 + 1)) / 2) * 2
    m = (YY >= HZ) & (YY < edge[None, :])
    full = np.concatenate([w, np.zeros((max(0, H - KB - 12), W, 3), np.float32)], 0)
    a[m] = full[(YY - HZ).clip(0, len(full) - 1), X][m]
    z = np.clip(1 - (YY - edge[None, :]) / 34.0, 0, 1) * (YY >= edge[None, :])
    a = a * (1 - z[..., None] * (1 - np.array(wet, np.float32)))
    for j, (off, dens) in enumerate(((0, 0.92), (-14, 0.42), (-34, 0.26))):
        e = edge + off + (np.round(3 * np.sin(x1 * 0.05 + j * 2) / 2) * 2)
        x = 0
        while x < W:
            n = int(rng.integers(8, 60)) // 2 * 2
            if rng.random() < dens:
                y0, h = int(e[min(W - 1, x)]), 4 if off == 0 else 2
                a[y0 - h : y0, x : x + n] = a[y0 - h : y0, x : x + n] * 0.25 + np.array(foam, np.float32) * 0.75
            x += n
    return a


if __name__ == "__main__":
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    yu, _ = tsukuru()
    low = hama(yu, False, Y.KANE_B)
    high = hama(yu, False, 760)
    # 満ち潮の絵も、沖のほうは同じ海のまま。手前の水だけが変わる
    k = smooth((YY - 556) / 44.0)[..., None]
    michi = low * (1 - k) + high * k
    top, _ = tsukuru(True)
    for n, a in (("wakare", low), ("wakare_michi", michi), ("wakare_yoru", hama(top, True, Y.KANE_B))):
        im = Image.fromarray(np.uint8(np.clip(a, 0, 255)))
        im.save(f"{out}/{n}.png")
        if "--write" in sys.argv:
            im.save(f"assets/bg_{n}.jpg", quality=90, subsampling=0)
        print(n)
