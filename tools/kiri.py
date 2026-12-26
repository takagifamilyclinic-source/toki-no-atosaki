# 霧の晩（心残り「誰も歌えない3番」）の絵。
#   python tools/kiri.py 出力先 [--write]
# bg_hanare＝離れ岩（300年前の磯の岩と、海の絵から組む。夜の霧で、岬と灯台は影だけ）
# mu_nibune＝霧の中を抜ける荷舟（影）2枚、mu_tebune＝手こぎの舟、mu_yabure＝舳先の裂けた舟、obj_bangi のへこみ
import os, sys
import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from toride import Kami, kasane, SEN

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
jpg = lambda n: np.asarray(Image.open(f"assets/bg_{n}.jpg").convert("RGB")).astype(np.float32)
W, H = 1600, 900
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
sm = lambda v: np.clip(v, 0, 1) ** 2 * (3 - 2 * np.clip(v, 0, 1))
YORU = np.array([0.4, 0.47, 0.7], np.float32)


def taka(pts, shape=(H, W), k=1.0933):
    "見本（1500幅）の点の並びから、形を作る"
    m = np.zeros(shape, np.uint8)
    cv2.fillPoly(m, [np.round(np.array(pts, np.float32) * k).astype(np.int32)], 1)
    return m > 0


def kiri_iro():
    "夜の霧の色。水ぎわがいちばん明るい"
    ue, naka, shita = (np.array(c, np.float32) for c in ((26, 34, 58), (84, 99, 128), (50, 62, 92)))
    a = sm(Y / 470)[..., None]
    b = sm((Y - 470) / 330)[..., None]
    c = np.where((Y < 470)[..., None], ue * (1 - a) + naka * a, naka * (1 - b) + shita * b)
    # 横に長いむら
    r = np.random.default_rng(5)
    n = cv2.resize(r.random((12, 9)).astype(np.float32), (W // 4, H // 4), interpolation=cv2.INTER_CUBIC)
    n = np.repeat(np.repeat(np.round(n * 9) / 9, 4, 0), 4, 1)
    return c * (0.93 + 0.14 * n[..., None])


def hanare():
    iso = jpg("iso_past")[:, :1640]
    umi = jpg("sea_past")
    kiri = kiri_iro()
    # 海（なぎ）。手前の波の線は、岩に当たるので間をあける
    a = umi[:, ::-1].copy() * YORU * 0.98
    b = a[480:700, 640:1040].copy()  # 沖の岩の、水に映った影を消す
    k = sm(np.minimum(np.arange(400), 399 - np.arange(400)) / 50)[None, :, None] * sm((700 - np.arange(480, 700)) / 40)[:, None, None]
    a[480:700, 130:530] = a[480:700, 130:530] * (1 - k) + b * k
    a[:480] = a[482]
    # 遠いほど霧に沈む
    f = np.interp(Y, [470, 520, 600, 680, 760, 900], [1.0, 0.95, 0.74, 0.44, 0.24, 0.14])[..., None]
    a = a * (1 - f) + kiri * f
    # 岬と灯台の影（左の奥）
    gake = iso[90:392, 600:1590][:, ::-1]
    gm = np.zeros(gake.shape[:2], np.float32)
    sora = np.array([128, 150, 156], np.float32)
    d = gake.max(-1)
    m = (d < 118).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    m = lab == 1 + int(np.argmax(st[1:, 4]))
    m = np.maximum.accumulate(m, 0)  # 上のふちから下は、ぜんぶ岬
    w, h = int(990 * 0.72), int(302 * 0.62)
    gm = cv2.resize(m.astype(np.float32), (w, h), interpolation=cv2.INTER_AREA) > 0.5
    gc = cv2.resize(gake, (w, h), interpolation=cv2.INTER_AREA) * YORU * 0.6
    x0, y0 = -26, 498 - h
    ue = np.argmax(gm, 0)  # 列ごとの、岬の上のふち
    gm = gm * sm((w - 1 - np.arange(w)) / 210)[None]  # 岬の先は、霧に消える

    def oku(im, mk, x, y, koi):
        hh, ww = mk.shape
        xs, xe = max(0, x), min(W, x + ww)
        s = (slice(y, y + hh), slice(xs, xe))
        t = (slice(0, hh), slice(xs - x, xe - x))
        k = (mk[t] * koi)[..., None]
        a[s] = a[s] * (1 - k) + im[t] * k

    hill = jpg("hill_yoru")
    tw = hill[52:505, 1578:1738]
    # 塔の形：左右のふちは、まっすぐな線で切る（下へ少し広がる）
    th, tww = tw.shape[:2]
    ty, tx = np.mgrid[0:th, 0:tww]
    haba = np.where(ty < 16, 3, np.where(ty < 40, 6 + 20 * np.sqrt(np.clip((ty - 16) / 24, 0, 1)), 22))
    haba = np.where(ty < 50, haba, np.where(ty < 96, 38, np.where(ty < 128, 66, 40 + (ty - 128) * 0.074)))
    tm = abs(tx - 80) < haba
    k = 0.36
    s = (int(tww * k), int(th * k))
    tm = cv2.resize(tm.astype(np.float32), s, interpolation=cv2.INTER_AREA) > 0.5
    tc = cv2.resize(tw, s, interpolation=cv2.INTER_AREA) * 0.62
    tx0 = 214
    oku(tc, tm, tx0, y0 + int(ue[tx0 - x0 + s[0] // 2]) - s[1] + 10, 0.42)
    oku(gc, gm, x0, y0, 0.4)
    # 水ぎわをぼかす
    k = np.exp(-(((Y - 500) / 26) ** 2))[..., None] * 0.8
    a = a * (1 - k) + kiri * k
    # 岩：磯の平らな岩。左右をかえて、海のまん中に置く
    pts = [(590, 574), (625, 559), (662, 546), (658, 520), (690, 495), (760, 488), (800, 505), (850, 505), (900, 490), (950, 488), (985, 505), (1012, 521), (1050, 536), (1120, 530), (1190, 521), (1250, 513), (1300, 516), (1330, 531), (1400, 528), (1440, 532), (1470, 560), (1478, 590), (1448, 606), (1400, 634), (1360, 638), (1318, 616), (1300, 613), (1200, 613), (1100, 623), (990, 624), (880, 625), (760, 613), (650, 600), (590, 582)]
    m = taka(pts, iso.shape[:2])
    DY, DX = 46, 60
    im = np.zeros((H, W, 3), np.float32)
    mk = np.zeros((H, W), bool)
    ys, xs = np.nonzero(m)
    fx = 1640 - 1 - xs + DX  # 左右を返す
    ok = (fx >= 0) & (fx < W)
    im[ys[ok] + DY, fx[ok]] = iso[ys[ok], xs[ok]]
    mk[ys[ok] + DY, fx[ok]] = True
    # 手前へ、岩を厚くする：下のふちから、岩の面を写して暗くしていく
    soko = np.where(mk.any(0), H - 1 - np.argmax(mk[::-1], 0), 0)
    r = np.random.default_rng(3)
    ato = np.repeat(r.random(W // 8 + 1), 8)[:W]
    ato = cv2.GaussianBlur(ato.astype(np.float32)[None], (1, 1), 0)[0]
    for x in np.nonzero(soko)[0]:
        b = soko[x]
        hashi = min(x - np.nonzero(soko)[0][0], np.nonzero(soko)[0][-1] - x)
        n = int(62 * sm(hashi / 90) + 8 * ato[x])
        for i in range(n):
            y = b + i
            if y >= H:
                break
            q, x2 = b - 5 - (i * 7 // 5) % 24, x + (0 if i < 5 else 61 * (1 + i // 17))
            if x2 >= W or not mk[q, x2] or q > soko[x2]:
                x2 = x
            im[y, x] = im[q, x2] * (0.86 if i < 26 else 0.62 - 0.2 * (i - 26) / 40)
            mk[y, x] = True
    iwa = im * YORU * 1.02 + (6, 8, 16)
    f = np.interp(Y, [560, 640, 760], [0.4, 0.2, 0.06])[..., None]
    iwa = iwa * (1 - f) + kiri * f
    # 岩の落とす、水の暗がりと、白い波の線
    kage = cv2.GaussianBlur(np.roll(mk, 16, 0).astype(np.float32), (0, 0), 9)[..., None] * 0.5
    a = a * (1 - kage)
    a[mk] = iwa[mk]
    # 岩の下のふちに寄せる、白い波。長さも厚みも、まちまちの切れぎれ
    suso = np.where(mk.any(0), H - 1 - np.argmax(mk[::-1], 0), 0)
    xs = np.nonzero(suso)[0]
    for dy, hosa, k, aki in ((-2, 5, 0.62, 16), (6, 3, 0.4, 34), (13, 3, 0.24, 52)):
        x = xs[0] - 8
        while x < xs[-1] + 10:
            n = int(12 + r.random() * 46)
            for v in range(x, min(x + n, W - 1)):
                b = suso[np.clip(v, xs[0], xs[-1])]
                u = (v - x) / n
                th = max(2, int(round(hosa * np.sin(np.pi * np.clip(u, 0.08, 0.92)) / 2)) * 2)
                y = int(round((b + dy + 2.4 * np.sin(v / 17 + dy)) / 2)) * 2
                a[y : y + th, v] = a[y : y + th, v] * (1 - k) + np.array([168, 188, 212]) * k
            x += n + int(4 + r.random() * aki)
    # 全体に、うすい霧の帯
    for y, rr, k in ((560, 40, 0.16), (640, 34, 0.1)):
        q = np.exp(-(((Y - y - 12 * np.sin(X / 210)) / rr) ** 2))[..., None] * k
        a = a * (1 - q) + kiri * q
    return np.clip(a, 0, 255)


KAGE, UE, HIKARI = (22, 28, 48), (40, 50, 78), (74, 90, 124)


def fune(k, x0, x1, y, fukasa, sori=16):
    "横から見た舟の形"
    u = np.clip((k.X - x0) / (x1 - x0), 0, 1)
    ue = y - sori * np.abs(2 * u - 1) ** 2.6
    m = (k.X >= x0) & (k.X <= x1) & (k.Y > ue) & (k.Y < y + fukasa * (1 - np.abs(2 * u - 1) ** 5) ** 0.6)
    k.nuru(m, KAGE)
    k.nuru(m & (k.Y < ue + 5), HIKARI)
    k.nuru(m & (k.Y >= ue + 5) & (k.Y < ue + 9), UE)
    return m


def norite(o, na, x, y, h, koshi=1.0, flip=False, te=None):
    "舟の上の人。立ち絵を、霧ごしの影の色にして置く。koshi＝上からどこまで見せるか、te＝上げた手の先"
    im = Image.open(f"assets/{na}.png").convert("RGBA")
    im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    a = a[:, ::-1] if flip else a
    v = a[..., :3].mean(-1, keepdims=True) / 255
    c = np.array(KAGE, np.float32) * 0.94 + v * np.array([30, 38, 56], np.float32)
    n = int(h * koshi)
    y0, x0 = y - h, x - im.width // 2
    m = a[:n, :, 3] > 110
    s = o[y0 : y0 + n, x0 : x0 + im.width]
    if te:
        k = Kami(o.shape[1], o.shape[0])
        for w, col in ((9, KAGE), (5, UE)):
            k.nuru(k.sen((x + (-1 if te[0] < x else 1) * h * 0.16, y - h * 0.56), te, w), col)
        k.nuru(np.hypot(k.X - te[0], k.Y - te[1]) < 5.4, UE)
        kasane(o, k.dasu())
    s[m] = np.concatenate([c[:n][m], np.full((int(m.sum()), 1), 255, np.float32)], -1)
    return o


def nibune(te):
    "荷舟（左へ進む）。舳先の男は、te＝手を上げた"
    k = Kami(400, 170)
    o = norite(np.zeros((170, 400, 4), np.float32), "npc_wakamono", 322, 128, 96, 0.9, True)
    norite(o, "npc_fisher", 76, 126, 94, 0.94, True, te=(50, 30) if te else None)
    k.nuru(k.sen((300, 74), (374, 160), 5), UE)
    for x, w, h in ((150, 44, 34), (190, 40, 44), (232, 46, 32), (206, 38, 62)):  # 荷
        m = (abs(k.X - x) < w / 2) & (k.Y > 122 - h) & (k.Y < 124)
        k.nuru(m, KAGE)
        k.nuru(m & (k.Y < 122 - h + 4), HIKARI)
        k.fuchi(m)
    fune(k, 20, 384, 118, 36, 20)
    return kasane(o, k.dasu())


def tebune(n):
    "手こぎの舟（左へ進む）。n＝こぐ人の数"
    k = Kami(300, 130)
    o = np.zeros((130, 300, 4), np.float32)
    for i in range(n):
        x = 96 + i * 64
        norite(o, ("npc_wakamono", "npc_fisher")[i], x, 124, 92, 0.72)
        k.nuru(k.sen((x + 12, 76), (x + 44, 126), 5), UE)
    if n == 2:
        norite(o, "npc_ninai", 238, 112, 92, 0.86)
    fune(k, 24, 276, 90, 28, 16)
    return kasane(o, k.dasu())


def yabure():
    "引かれてくる舟。舳先が裂けている"
    k = Kami(300, 130)
    o = np.zeros((130, 300, 4), np.float32)
    for x, na in ((152, "npc_fisher"), (206, "npc_wakamono")):
        norite(o, na, x, 128, 84, 0.72, True)
    fune(k, 24, 276, 90, 28, 16)
    kasane(o, k.dasu())
    q = Kami(300, 130)
    kiri = np.zeros((65, 150), np.uint8)
    cv2.fillPoly(kiri, [np.array([(8, 34), (22, 34), (31, 46), (36, 39), (42, 52), (34, 56), (30, 50), (24, 58), (8, 60)], np.int32)], 1)
    o[np.repeat(np.repeat(kiri, 2, 0), 2, 1) > 0] = 0
    for a, b in (((62, 88), (40, 76)), ((70, 98), (46, 104)), ((84, 104), (62, 112))):
        t = q.sen(a, b, 5)
        q.nuru(t, HIKARI)
    return kasane(o, q.dasu())


def bangi():
    "吊り板のまん中を、すり鉢のようにへこませる"
    moto = "art-raw/moto-kiri/obj_bangi.png"
    if not os.path.exists(moto):
        os.makedirs(os.path.dirname(moto), exist_ok=True)
        Image.open("assets/obj_bangi.png").save(moto)
    a = np.asarray(Image.open(moto).convert("RGBA")).astype(np.float32).copy()
    hh, ww = a.shape[:2]
    y, x = np.mgrid[0:hh, 0:ww]
    y, x = y // 3 * 3, x // 3 * 3
    r = np.hypot((x - 258) / 44, (y - 224) / 36)
    for th, k in ((1, 0.84), (0.78, 0.66), (0.5, 0.5)):
        a[r < th, :3] = a[r < th, :3] / (1 if th == 1 else {0.78: 0.84, 0.5: 0.66}[th]) * k
    q = (r < 1) & (r > 0.8) & (y > 232)
    a[q, :3] = np.minimum(a[q, :3] * 1.5, (232, 190, 140))
    return a


if __name__ == "__main__":
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    kaku = "--write" in sys.argv
    b = Image.fromarray(hanare().astype(np.uint8))
    b.save(f"{out}/bg_hanare.png")
    if kaku:
        b.save("assets/bg_hanare.jpg", quality=90, subsampling=0, optimize=True)
    for n, f in {"nibune1": lambda: nibune(False), "nibune2": lambda: nibune(True), "tebune1": lambda: tebune(1), "tebune2": lambda: tebune(2), "yabure": yabure}.items():
        im = Image.fromarray(np.clip(f(), 0, 255).astype(np.uint8), "RGBA")
        im.save(f"{out}/mu_{n}.png")
        if kaku:
            im.save(f"assets/mu_{n}.webp", quality=92, alpha_quality=100, method=6)
    im = Image.fromarray(np.clip(bangi(), 0, 255).astype(np.uint8), "RGBA")
    im.save(f"{out}/obj_bangi.png")
    if kaku:
        im.save("assets/obj_bangi.png")
