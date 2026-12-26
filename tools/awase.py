# 文に書いてあるとおりの絵にそろえる（新しい絵は使わない。今ある絵の加工と、ここで描く形だけ）。
#   python tools/awase.py 出力先 名前… [--write]
# 直す前の絵は art-raw/moto-awase/ に写してあり、いつもそこから作り直す（何度かけても荒れない）
import os, shutil, sys
import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import yoru as Y
from hashira import plain

MOTO = "art-raw/moto-awase"
smooth, poly, lum, night = Y.smooth, Y.poly, Y.lum, Y.night
rd = lambda p: np.asarray(Image.open(p).convert("RGB")).astype(np.float32)


def moto(n):
    "直す前の絵。控えが無ければ、いまの絵を写してから読む"
    p = f"{MOTO}/bg_{n}.jpg"
    if not os.path.exists(p):
        os.makedirs(MOTO, exist_ok=True)
        shutil.copy2(f"assets/bg_{n}.jpg", p)
    return rd(p)


def blur(m, s):
    return cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)


def mix(a, b, m):
    "m（0〜1）の所だけ b にする"
    m = m[..., None] if m.ndim == 2 else m
    return a * (1 - m) + b * m


def dot2(m):
    "形を、2点ひと組のドットにそろえる"
    h, w = m.shape[:2]
    return cv2.resize(cv2.resize(m.astype(np.float32), (w // 2, h // 2), interpolation=cv2.INTER_AREA), (w, h), interpolation=cv2.INTER_NEAREST)


# ---------------------------------------------------------------- ナギの家
# 卓の皿は3枚（夜は、お客さまの分も入れて4枚）。父の消えた家は、椅子が2つ。柱の傷は src/butai.js が描く（場面で本数と深さが変わる）
SARA = [(638, 619, 704, 645), (696, 600, 762, 627), (758, 615, 826, 643)]  # 今ある3枚


def sara(a, n):
    # 皿を切り抜いておき、卓の板を敷き直してから、並べ直す
    q = []
    for x0, y0, x1, y1 in SARA:
        c = a[y0:y1, x0:x1].copy()
        X, Yy = np.meshgrid(np.arange(x1 - x0), np.arange(y1 - y0))
        m = ((X - (x1 - x0) / 2) / ((x1 - x0) / 2)) ** 2 + ((Yy - (y1 - y0) / 2) / ((y1 - y0) / 2)) ** 2 < 1.02
        k = m & ((lum(c) > 78) | (cv2.dilate((lum(c) > 100).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0))
        q.append((c, k.astype(np.float32), x0, y0))
    b = a.copy()
    ita = a[642:647, 598:838]
    n0 = np.concatenate([ita, ita[::-1]], 0)
    t = np.concatenate([n0] * 5, 0)[:41]
    y = np.linspace(0.93, 1.0, 41)[:, None, None]
    m = np.zeros(a.shape[:2], bool)
    for x0, y0, x1, y1 in SARA + [(600, 609, 640, 639)]:
        m[y0:y1, x0:x1] = True
    lay = a.copy()
    lay[606:647, 598:838] = t * y
    b = np.where(m[..., None], lay, a)
    if n == 3:
        put = [(q[0], 638, 619), (q[1], 696, 600), (q[2], 758, 615)]
    else:
        put = [(q[1], 655, 602), (q[1], 781, 602), (q[0], 594, 619), (q[2], 718, 618)]
    for (c, k, _, _), x, y0 in put:
        h, w = c.shape[:2]
        b[y0 : y0 + h, x : x + w] = mix(b[y0 : y0 + h, x : x + w], c, k)
    return b


def isu_kesu(a):
    # 左の椅子を消す。後ろの板壁は上から、すそと床は左から写す
    b = a.copy()
    b[642:665, 506:574] = a[619:642, 506:574]
    s = a[664:728, 482:510]
    t = np.concatenate([s, s[:, ::-1], s, s[:, ::-1]], 1)[:, :78]
    # 右へ行くほど、卓の陰で少し暗い
    b[664:728, 508:586] = t * np.linspace(1, 0.86, 78)[None, :, None]
    return b


def ie(n):
    # home_now＝朝（3人）／home_now_gone＝父が消えたあと／home_now_taken＝紐と刀を持ち出したあと／home_asa＝終わりの朝（3人。刀と紐は旅から戻っていない）／yoru＝夜の絵の元
    a = plain(rd("art-raw/bg_home_now_mae.jpg" if n in ("home_now", "home_now_gone") else "art-raw/bg_home_now_taken_mae.jpg"))
    a = sara(a, 4 if n == "yoru" else 3)
    return a if n in ("home_now", "home_asa") else isu_kesu(a)


# ---------------------------------------------------------------- 王城の水門
def kui(a, x, foot, h, light):
    # 横木を付けた杭（いまの澪標の水路に立つ物と同じ形）。light＝明るさ（奥ほど暗い）
    D = lambda v: max(2, int(round(v / 2)) * 2)
    w = D(h * 0.078)
    x, foot, h = int(x) // 2 * 2, int(foot) // 2 * 2, D(h)
    ink, col = np.array([38, 32, 36], np.float32), [np.array(c, np.float32) for c in ((82, 62, 56), (116, 90, 78), (134, 106, 90), (94, 72, 64))]
    dark = np.array([20, 26, 38], np.float32)
    f = lambda c: dark + (c - dark) * light

    def box(x0, y0, x1, y1, shade=1.0):
        x0, x1 = x0 // 2 * 2, x1 // 2 * 2
        a[y0 - 2 : y1 + 2, x0 - 2 : x1 + 2] = f(ink)
        n = max(1, (x1 - x0) // 2)
        for i in range(n):
            c = col[min(3, int(4 * (i + 0.5) / n))] if n > 1 else col[1]
            a[y0:y1, x0 + 2 * i : x0 + 2 * i + 2] = f(c * shade)

    top = foot - h
    box(x - w // 2, top + 4, x - w // 2 + w, foot)
    y = top + D(h * 0.17)
    box(x - D(h * 0.09), y, x + D(h * 0.09), y + D(h * 0.045), 1.06)
    box(x - w // 2 - 2, top, x - w // 2 + w + 2, top + D(h * 0.06), 0.86)
    # 木目
    rng = np.random.default_rng(int(x + h))
    for _ in range(int(h / 9)):
        yy, xx = int(rng.uniform(top + h * 0.26, foot - 6)) // 2 * 2, x - w // 2 + 2 * int(rng.integers(max(1, w // 2)))
        a[yy : yy + 2 * int(rng.integers(1, 4)), xx : xx + 2] *= 0.8
    # 水ぎわの白い筋と、水に映る影
    r = min(h // 3, 40)
    for i in range(0, r, 2):
        k = 0.4 * (1 - i / r) * light
        dx = 2 if (i // 4) % 2 else 0
        a[foot + 2 + i : foot + 4 + i, x - w // 2 + dx : x - w // 2 + w + dx] = a[foot + 2 + i : foot + 4 + i, x - w // 2 + dx : x - w // 2 + w + dx] * (1 - k) + f(ink) * k
    e = D(w * 1.1)
    a[foot : foot + 2, x - e : x + e] = a[foot : foot + 2, x - e : x + e] * (1 - 0.6 * light) + np.array([150, 190, 176]) * 0.6 * light


def arch(shape, low=530):
    # 門の内がわ（石の輪の中）
    X, Yy = np.meshgrid(np.arange(shape[1]), np.arange(shape[0]))
    up = ((X - 800) / 88.0) ** 2 + ((Yy - 372) / 74.0) ** 2 < 1
    return ((up & (Yy <= 372)) | ((np.abs(X - 800) < 87) & (Yy > 372))) & (Yy < low)


def ashi(a, x, y, n, h, seed, sig=13, dark=1.0, ho=1):
    # 葦のひと株。この絵の橋のわきに生えている葦と同じ色で、細い葉を2点ひと組で描く
    rng = np.random.default_rng(seed)
    C = [(38, 60, 58), (46, 74, 64), (62, 96, 76), (92, 120, 86), (126, 146, 104)]
    ne = np.sort(rng.uniform(-9, 3, n))  # 根もとの高さは、少しずつちがう
    for j in range(n):
        x0 = x + float(np.clip(rng.normal(0, sig), -2.2 * sig, 2.2 * sig))
        hh = h * rng.uniform(0.42, 1.0) * (1 - 0.32 * min(1, abs(x0 - x) / (2 * sig)))
        lean = (x0 - x) / (3.2 * sig) * 0.35 + rng.uniform(-0.12, 0.12)
        k = int(np.clip(rng.normal(1.2 + 2.4 * j / n, 0.8), 0, 4))
        col = np.array(C[k], np.float32) * dark
        for i in range(0, int(hh), 2):
            u = i / hh
            xx, yy = int(x0 + lean * hh * u * u * 1.4) // 2 * 2, int(y + ne[j] - i) // 2 * 2
            a[yy : yy + 2, xx : xx + 2] = col * (0.78 + 0.3 * u)
            if u < 0.55 and k > 0:
                a[yy : yy + 2, xx + 2 : xx + 4] = np.array(C[k - 1], np.float32) * dark * 0.86
    for _ in range(ho):  # 穂
        x0, hh = int(x + rng.uniform(-sig, sig)) // 2 * 2, h * rng.uniform(1.0, 1.22)
        for i in range(0, int(hh), 2):
            yy = int(y - i) // 2 * 2
            if i > hh - 20:
                a[yy : yy + 2, x0 - 2 : x0 + 4] = np.array([96, 70, 66], np.float32) * dark * (1.12 if i % 4 else 0.94)
            else:
                a[yy : yy + 2, x0 : x0 + 2] = np.array([54, 72, 64], np.float32) * dark


def shiro(ok):
    d = moto("shiro_now")
    a = d.copy()
    X, Yy = np.meshgrid(np.arange(1600), np.arange(900))
    if ok:
        # 門は上がったまま。水路に、横木の付いた杭が奥の暗がりまで続く
        for x, foot, h, light in ((797, 506, 32, 0.42), (802, 512, 46, 0.52), (811, 521, 66, 0.64), (825, 536, 94, 0.8), (846, 558, 132, 0.94), (878, 594, 184, 1.0)):
            kui(a, x, foot, h, light)
        return a
    # 閉まったまま。格子が下まで下りて、下半分は泥と葦
    ar = arch(a.shape)
    tile = d[331:377, 700:900].copy()  # 格子の2こま。両はしの石は、となりのこまで置きかえる（縦の棒は24点おき）
    tile[:, 0:28] = tile[:, 24:52]
    tile[:, 0:24] = tile[:, 24:48]
    tile[:, 172:200] = tile[:, 148:176]
    for y in range(377, 520, 46):
        h = min(46, 520 - y)
        a[y : y + h, 700:900] = np.where(ar[y : y + h, 700:900, None], tile[:h] * (1 - 0.0012 * (y - 376)), a[y : y + h, 700:900])
    for x0, x1, s in ((712, 722, 1), (878, 888, -1)):  # 石の輪の影
        k = np.linspace(0.5, 1, 10)[:: s]
        a[377:520, x0:x1] *= k[None, :, None]
    rng = np.random.default_rng(5)
    n = cv2.GaussianBlur(rng.normal(0, 1, (1, 1600)).astype(np.float32), (0, 0), 11)[0]
    n = n / np.abs(n[600:1000]).max()
    top = 452 - 14 * np.abs((np.arange(1600) - 806) / 88.0) ** 1.6 + 9 * n
    top = (top // 2 * 2).astype(int)
    u = (X - 800) / 132.0
    low = 531 + 26 * np.sqrt(np.clip(1 - u * u, 0, 1)) + 5 * n[None, :]
    doro = (Yy >= top[None, :]) & ar
    mae = (Yy >= 514 + 14 * np.clip(np.abs(X - 800) - 84, 0, 60) / 48.0) & (Yy < (low // 2 * 2)) & (np.abs(u) < 1) & ((np.abs(X - 800) < 88) | (Yy > 526))
    m = doro | mae
    # 泥の肌は、300年前の河口の泥から写す
    t = rd("assets/bg_mio_past.jpg")[660:800, 300:620]
    t = t - blur(t, 30) + np.array([84, 84, 68], np.float32)
    t = np.concatenate([t, t[:, ::-1]], 1)[:140, :400]
    lay = a.copy()
    lay[430:570, 600:1000] = t
    kage = 0.62 + 0.42 * smooth((Yy - top[None, :]) / 62.0)
    kage = np.where(Yy > 512, 1.06, kage)
    kage = cv2.GaussianBlur(kage.astype(np.float32), (0, 0), 5)
    a = np.where(m[..., None], np.clip(lay * kage[..., None], 0, 255), a)
    e = m & ~np.roll(m, 2, 0)
    a[e] = a[e] * 1.22 + 6
    s = m & ~np.roll(m, -4, 0) & (Yy > 520)
    a[s] = a[s] * 0.56
    w = ~m & np.roll(m, 2, 0) & (Yy > 526)  # 水ぎわの白い筋（とぎれとぎれ）
    a[w & (((X // 2 * 2) * 7 % 46) < 26)] = np.array([142, 184, 168])
    for i, (x, y, k, h, sg) in enumerate(((726, 470, 26, 58, 9), (874, 468, 26, 62, 9), (752, 488, 24, 44, 9), (850, 494, 26, 52, 10), (706, 540, 34, 62, 11), (736, 534, 26, 46, 9), (894, 544, 36, 66, 11), (862, 540, 26, 42, 9), (800, 512, 12, 26, 7))):
        ashi(a, x, y, k, h, 40 + i, sg, 0.8 if y < 500 else 1.0, 1 if h > 50 else 0)
    return a


# ---------------------------------------------------------------- 火口の湖
HIBI = [(1135, 614), (1129, 630), (1137, 642), (1122, 656), (1128, 670), (1108, 684), (1116, 700), (1098, 716), (1102, 728)]


def kako_now():
    # 台の角から岸へ、ひびが1本
    a = moto("kako_now")
    m = np.zeros(a.shape[:2], np.uint8)
    for i, (p, q) in enumerate(zip(HIBI, HIBI[1:])):
        cv2.line(m, p, q, 255, max(2, 7 - i // 2 * 1))
    for p, q in (((1122, 656), (1104, 660)), ((1108, 684), (1086, 690)), ((1116, 700), (1132, 712))):
        cv2.line(m, p, q, 255, 2)
    k = dot2(m > 0)
    a = mix(a, np.full_like(a, (6, 9, 12)), k * 0.9)
    e = np.clip(np.roll(k, 2, 1) - k, 0, 1)
    a = np.clip(a + e[..., None] * np.array([34, 40, 42]), 0, 255)
    return a


def hito_kesu(a):
    # 向こう岸に描きこんであった、たいまつ4本と人影（人と火は src/butai.js が動かして描く）。岩の照りは残す
    m = np.zeros(a.shape[:2], np.uint8)
    for x, y0, y1, w in ((948, 322, 368, 9), (988, 324, 370, 9), (1041, 326, 376, 9), (1101, 338, 386, 10)):
        cv2.rectangle(m, (x - w, y0), (x + w, y1), 255, -1)
    cv2.rectangle(m, (1000, 342), (1094, 384), 255, -1)
    for x, y in ((948, 392), (988, 398), (1040, 402), (1100, 402)):  # 水に映る火
        cv2.rectangle(m, (x - 8, y - 11), (x + 8, y + 12), 255, -1)
    small = cv2.resize(np.clip(a, 0, 255).astype(np.uint8), (800, 450), interpolation=cv2.INTER_AREA)
    b = cv2.inpaint(small, cv2.resize(m, (800, 450), interpolation=cv2.INTER_NEAREST), 5, cv2.INPAINT_TELEA)
    # うめた所にも、まわりと同じ粗さを足す
    g = small.astype(np.float32) - cv2.GaussianBlur(small.astype(np.float32), (0, 0), 3)
    g = np.clip(np.roll(g, (-26, 74), (0, 1)) * 0.8, -9, 9)  # 明るい点（火）までは写さない
    b = cv2.resize(np.clip(b + g, 0, 255), (1600, 900), interpolation=cv2.INTER_NEAREST)
    return mix(a, b, cv2.GaussianBlur((m > 0).astype(np.float32), (0, 0), 2.2))


def kako_oya():
    return hito_kesu(moto("kako_oya"))


def kako_ato():
    # 火の抜けた夜の湖：いまの湖（同じ画角）を夜の色にし、空は20年前の星空。湯気も底の光も無い。水が引いて、台座の手前の角が岸に出ている
    d, o = moto("kako_now"), moto("kako_oya")
    a = night(d, dark=(9, 11, 22), mid=(56, 66, 94), high=(128, 150, 186), gam=0.86, keep=0.34)
    X, Yy = np.meshgrid(np.arange(1600), np.arange(900))
    # 空：明るい所（いまの曇り空）を、もとの夜空に
    sky = (lum(cv2.GaussianBlur(d, (0, 0), 1.2)) > 84) & (Yy < 190) & (d[..., 2] >= d[..., 0] - 3)
    n, lab = cv2.connectedComponents(sky.astype(np.uint8), connectivity=4)
    sky = np.isin(lab, np.unique(lab[0][lab[0] > 0]))
    sky = cv2.morphologyEx(sky.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    sky = cv2.dilate(sky, np.ones((3, 3), np.uint8)).astype(np.float32)
    # もとの夜空は、山の線が少しちがう。空の色だけを横へのばして使う
    row = np.median(o[:, 560:940], axis=1)
    row = cv2.GaussianBlur(row[:, None], (1, 0), 0, sigmaY=6)[:, 0]
    base = np.repeat(row[:, None], 1600, 1)
    star = np.clip(o - cv2.GaussianBlur(o, (0, 0), 5), 0, 255) * (lum(o) > 60)[..., None]
    st = np.zeros_like(o)
    st[:120, 420:1180] = star[:120, 420:1180]
    st = np.maximum(st, np.roll(st, (18, -260), (0, 1)) * 0.7)
    a = mix(a, base + st, cv2.GaussianBlur(sky, (3, 3), 0))
    # 台座：火は無いが、石の色で水から出ている。手前の岸が、台の角までせり上がる
    k = poly(a.shape, [(1022, 545), (1137, 500), (1246, 546), (1246, 562), (1136, 624), (1022, 560)]).astype(np.float32)
    ishi = night(d * np.array([1.2, 1.06, 1.04]), dark=(12, 13, 24), mid=(74, 78, 98), high=(160, 164, 180), gam=0.8, keep=0.2)
    line = 646 - 40 * np.exp(-(((X - 1132) / 70.0) ** 2)) + 3 * np.sin(X / 13.0) + 2 * np.sin(X / 31.0 + 1)
    line = (line // 2 * 2).astype(int)
    g = (Yy > line) & (Yy < 664) & (X > 1000) & (X < 1270) & (k < 0.5)
    src = np.roll(a, (-58, 0), (0, 1))
    a = np.where(g[..., None], src, a)
    a = mix(a, ishi, cv2.GaussianBlur(k, (3, 3), 0) * np.clip((Yy - 505) / 46.0, 0.3, 1))
    e = g & ~np.roll(g, 2, 0) & (Yy < line + 4)
    a[e] = a[e] * 0.62
    return a


# ---------------------------------------------------------------- 磐座の塔（寝かせたあと）
def iro_utsusu(d, o, box):
    # 同じ所どうし（box）で、昼→夜の色の移り方を測り、そのとおりに変える
    a = np.zeros_like(d)
    for c in range(3):
        s, t = np.sort(d[box][..., c].ravel()), np.sort(o[box][..., c].ravel())
        q = np.linspace(0, len(s) - 1, 64).astype(int)
        a[..., c] = np.interp(d[..., c], s[q], t[q])
    return a


# いまのいただきの、空と陸の境い目／奥の石の輪の上のふち
HORI = [(300, 270), (330, 277), (380, 284), (440, 288), (480, 292), (690, 292), (720, 289), (760, 285), (800, 283), (860, 279), (900, 281), (950, 273), (1000, 277), (1050, 270)]
WA = [(300, 520), (340, 498), (354, 497), (363, 491), (388, 486), (419, 480), (441, 476), (470, 470), (480, 465), (500, 460), (528, 459), (540, 455), (565, 451), (607, 450), (622, 452), (630, 448), (643, 452), (653, 455), (657, 446), (697, 444), (766, 442), (776, 446), (789, 461), (791, 478), (812, 474), (832, 473), (834, 457), (847, 446), (854, 443), (907, 443), (912, 439), (920, 434), (934, 434), (941, 424), (950, 411), (956, 408), (973, 407), (978, 411), (1002, 417), (1020, 449), (1040, 453), (1060, 460)]
# 石碑の左のふち
HI_L = [(230, 1200), (252, 1096), (260, 1084), (271, 1071), (277, 1067), (289, 1060), (301, 1055), (317, 1050), (327, 1043), (354, 1043), (383, 1041), (406, 1041), (420, 1042), (427, 1044), (441, 1042), (448, 1040), (464, 1040), (500, 1041), (570, 1044)]


def tou_ato():
    # 塔の立っていた所だけを、いまのいただき（同じ画角）の景色に替える。ほかは塔の夜の絵のまま
    # （塔が倒れるあいだ、まわりが動いて見えないように）
    d, o = moto("tou_now"), moto("tou_oya")
    X, Yy = np.meshgrid(np.arange(1600), np.arange(900))
    chikaku = iro_utsusu(d, o, (slice(600, 860), slice(1040, 1580)))
    # 遠くの海と島。塔の左に見えている、夜の海と山の色に
    y = lum(d)
    v = [0, 70, 120, 150, 176, 198, 214, 236]
    C = [(8, 14, 30), (14, 24, 48), (22, 38, 72), (28, 48, 88), (34, 60, 112), (40, 74, 138), (46, 84, 152), (50, 90, 160)]
    tooku = np.stack([np.interp(y, v, [q[c] for q in C]) for c in range(3)], -1)
    kasumi = np.clip(1 - (Yy - 285) / 90.0, 0, 1)[..., None]  # 水平線に近いほど、空の色にとける
    tooku = tooku * (1 - 0.36 * kasumi) + np.array([44, 78, 146]) * 0.36 * kasumi
    wa = np.interp(X, *zip(*WA))
    a = mix(chikaku, tooku, smooth((wa - Yy + 1) / 3.0))
    # 空。塔の左と右の空の色を、高さごとにつなぐ
    L = cv2.GaussianBlur(np.median(o[:, 352:388], axis=1)[:, None].astype(np.float32), (1, 0), 0, sigmaY=6)
    R = cv2.GaussianBlur(np.median(o[:, 1046:1082], axis=1)[:, None].astype(np.float32), (1, 0), 0, sigmaY=6)
    R[238:] = R[238] + (L[238:] - L[238])  # 右は岩にかくれている所がある
    k = smooth((X - 380) / 680.0)[..., None]
    sora = L * (1 - k) + R * k
    tsubu = np.clip(o - cv2.GaussianBlur(o, (0, 0), 3), -6, 6)[:250, 10:350]  # 絵の具のむら（塔の左の空から）
    tsubu = np.concatenate([tsubu, tsubu[:, ::-1]] * 3, 1)[:, :1600]
    sora[:250, : tsubu.shape[1]] += tsubu * 0.8
    hori = np.interp(X, *zip(*HORI))
    a = mix(a, sora, smooth((hori - Yy + 1) / 2.5))
    # 塔の立っていた所
    l, r = np.interp(Yy, *zip(*TOU_L)), np.interp(Yy, *zip(*TOU_R))
    m = smooth((X - (l - 96)) / 84.0) * smooth(((r + 24) - X) / 18.0) * (Yy < 600)
    hidari = np.interp(Yy, *zip(*HI_L))
    m = np.maximum(m, smooth((X - 384) / 30.0) * (X < hidari) * smooth((500 - Yy) / 20.0) * ((Yy < 292) | (X > 900)) * np.where(Yy < 250, smooth((1130 - X) / 60.0), 1))
    m = np.maximum(m, smooth((X - 690) / 24.0) * smooth((902 - X) / 20.0) * smooth((Yy - 560) / 20.0) * smooth((704 - Yy) / 16.0))
    m = np.maximum(m, cv2.GaussianBlur(cv2.dilate((tou_hi(o) > 0.12).astype(np.float32), np.ones((9, 9))), (0, 0), 4) * (X < 1062))
    # 手前の石の上のふちより下は、火の照りの無い所だけ、もとの絵のまま
    return mix(o, a, np.clip(m, 0, 1))


TOU_L = [(0, 494), (50, 488), (100, 480), (150, 472), (200, 465), (250, 456), (300, 449), (350, 440), (400, 428), (450, 414), (500, 402), (560, 396), (592, 396)]
TOU_R = [(0, 958), (50, 961), (100, 966), (150, 970), (200, 974), (250, 978), (300, 984), (350, 988), (400, 996), (450, 1004), (500, 1010), (560, 1012), (592, 1012)]


def tou_hi(o):
    # 石のあいだの火の照り（橙）の強さ
    X, Yy = np.meshgrid(np.arange(1600), np.arange(900))
    w = smooth((o[..., 0] - o[..., 2] + 14) / 46.0)
    return w * smooth((X - 640) / 30.0) * smooth((1066 - X) / 12.0) * (Yy < 690)


def tou_iro(o):
    # 橙に照らされて茶色くなっている石を、左の石と同じ青灰に戻す
    X, Yy = np.meshgrid(np.arange(1600), np.arange(900))
    w = smooth((o[..., 0] - o[..., 2] + 27) / 20.0) * smooth((X - 560) / 40.0) * smooth((1066 - X) / 12.0) * (Yy < 690)
    return mix(o, lum(o)[..., None] * np.array([0.776, 1.02, 1.45]), w)


def tou_oya():
    # 塔が抱いている火は、青白い（文のとおり）。橙の照りを、同じ明るさの青白い光に
    o = moto("tou_oya")
    y = lum(o)
    v = np.clip(y / 200.0, 0, 1)
    pts = [0, 0.16, 0.34, 0.6, 1]
    C = [(6, 10, 22), (28, 40, 64), (58, 96, 150), (132, 190, 240), (236, 248, 255)]
    c = np.stack([np.interp(v, pts, [q[i] for q in C]) for i in range(3)], -1)
    return mix(tou_iro(o), c * 1.06, tou_hi(o))


def tou_kiri():
    # 塔だけを切り抜く（src/butai.js が、段ごとに分けて谷へ倒す）。左上の角は絵の (380, 0)。火はもう抜けている
    o = moto("tou_oya")
    y = lum(o)
    # 照らされていた石は、まわりと同じ暗さに。光っていた割れ目は、暗いすき間に
    kurai = np.interp(y, [0, 60, 100, 126, 160, 255], [0, 44, 56, 46, 18, 12])[..., None] * np.array([0.776, 1.02, 1.45])
    o = mix(tou_iro(o), kurai, tou_hi(o))
    a = np.zeros((600, 650, 4), np.float32)
    a[..., :3] = o[:600, 380:1030]
    Yy = np.arange(600)
    l = np.interp(Yy, *zip(*TOU_L)) - 380
    r = np.interp(Yy, *zip(*TOU_R)) - 380
    X = np.arange(650)[None, :]
    m = (X >= (l // 2 * 2)[:, None]) & (X < (r // 2 * 2)[:, None])
    # 手前の石の輪の、上のふちより下は切る
    wa = np.interp(np.arange(650) + 380, [380, 404, 430, 520, 600, 716, 744, 860, 882, 960, 1030], [535, 539, 545, 570, 581, 587, 595, 598, 586, 582, 576])
    m &= Yy[:, None] < wa[None, :]
    a[..., 3] = m * 255
    return a


# ---------------------------------------------------------------- 3000年前（日が2つ）
def kare_kodai():
    a = moto("kare_kodai")
    # 高いほうの日が、絵の上のはし（画面の外）にあった。空をならしてから、下へ移す
    x0, x1, y1, dy = 640, 1080, 210, 146
    base = a.copy()
    k = np.linspace(0, 1, x1 - x0)[None, :, None]
    L, R = np.median(a[:y1, x0 - 24 : x0], axis=1), np.median(a[:y1, x1 : x1 + 24], axis=1)
    f = lambda v: cv2.GaussianBlur(v[:, None], (1, 0), 0, sigmaY=5)[:, 0]
    base[:y1, x0:x1] = f(L)[:, None] * (1 - k) + f(R)[:, None] * k
    hi = np.clip(a - base, 0, 255)
    hi[y1:] = 0
    yard = poly(a.shape, [(960, 170), (974, 160), (990, 164), (1090, 236), (1090, 262), (1050, 250), (1000, 212), (964, 184)])  # 船の舳先は動かさない
    hi[yard] = 0
    q = np.zeros(a.shape[:2], np.float32)
    q[:y1, x0:x1] = 1
    q[yard] = 0
    q *= smooth((y1 - np.arange(900)) / 40.0)[:, None]
    grain = a - cv2.GaussianBlur(a, (0, 0), 3)
    b = mix(a, base + np.roll(grain, 420, 1) * 0.7, q)
    # 上で切れていた日の丸を、まん丸に描き直す
    cx, cy, r = 858, 176, 40
    X, Yy = np.meshgrid(np.arange(1600) // 2 * 2 + 1, np.arange(900) // 2 * 2 + 1)
    D = np.sqrt((X - cx) ** 2.0 + (Yy - cy) ** 2.0)
    w = np.clip(1 - D / 210, 0, 1) ** 2.1
    b = b + (np.array([255, 253, 240]) - b) * (0.62 * w)[..., None]
    b = np.where((D < r)[..., None], np.array([255, 253, 240], np.float32), b)
    ring = (D >= r) & (D < r + 6)
    b[ring] = b[ring] * 0.4 + np.array([255, 253, 238]) * 0.6
    # 舳先と手すりに乗っていた雪とつらら（暑い海なのに）を、木の色に戻す
    y, sat = lum(a), a.max(-1) - a.min(-1)
    W = (y > 118) & ((sat < 52) | (y > 205)) & (a[..., 2] >= a[..., 0] - 16)
    yuki = np.zeros(a.shape[:2], np.uint8)
    for pts, w in (([(964, 172), (975, 164), (1005, 183), (1023, 200), (1047, 217), (1070, 232), (1100, 253), (1138, 277)], 17), ([(1148, 258), (1176, 254), (1202, 255), (1240, 261), (1266, 268), (1292, 278), (1312, 286), (1332, 294), (1346, 303), (1354, 311), (1367, 321), (1382, 330), (1388, 337)], 13), ([(1384, 336), (1426, 357)], 12), ([(1420, 356), (1430, 376), (1448, 394)], 14), ([(1392, 344), (1396, 358)], 8), ([(1408, 350), (1412, 366)], 8)):
        for p, q in zip(pts, pts[1:]):
            cv2.line(yuki, p, q, 1, w)
    tsu = poly(a.shape, [(1056, 226), (1070, 232), (1064, 250), (1054, 250)]) | poly(a.shape, [(1095, 252), (1135, 276), (1126, 284), (1096, 270)])
    yuki = ((yuki > 0) | tsu) & W
    sora = (a[..., 2] - a[..., 0] > 26) & (y > 140)
    yuki = (cv2.dilate(yuki.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0) & ~sora & (y > 84)
    # つらら：まわりが木なら暗い木、まわりが空なら空
    for yy, xx in zip(*np.nonzero(yuki & tsu)):
        q = a[yy, xx - 12]
        b[yy, xx] = b[yy, xx - 12] if q[2] - q[0] > 26 and q[2] > 170 else np.array([92, 74, 60]) * (0.92 + 0.16 * ((xx // 2 * 7 + yy // 2 * 3) % 5) / 4)
    # 雪の帯：上から、明るい木肌 → ふつうの木肌
    rng = np.random.default_rng(11)
    me = cv2.GaussianBlur(rng.normal(0, 1, (450, 800)).astype(np.float32), (0, 0), sigmaX=3.2, sigmaY=0.6)
    me = cv2.resize(me / me.std(), (1600, 900), interpolation=cv2.INTER_NEAREST)
    ob = yuki & ~tsu
    for xx in range(0, 1600, 2):
        ys = np.nonzero(ob[:, xx] | ob[:, xx + 1])[0]
        if not len(ys):
            continue
        y0 = ys[0]
        for yy in ys:
            v = (yy - y0) // 2 * 2
            c = np.array([164, 142, 116] if v < 4 else [142, 119, 95] if v < 8 else [114, 93, 74], np.float32) * (1 + 0.07 * me[yy, xx])
            for q in (xx, xx + 1):
                if ob[yy, q]:
                    b[yy, q] = c
    # 舳先の付け根に残る白い点
    # 舳先の先の丸太は、雪の無い木として描き直す
    ue = np.interp(np.arange(1600), [962, 966, 974, 984, 1005, 1023, 1047, 1058], [178, 168, 164, 168, 182, 198, 215, 223])
    si = np.interp(np.arange(1600), [962, 966, 1000, 1020, 1058], [180, 186, 209, 223, 249])
    for xx in range(962, 1058, 2):
        t0, t1 = int(ue[xx]) // 2 * 2, int(si[xx]) // 2 * 2
        for yy in range(t0, t1, 2):
            v = (yy - t0) / max(2, t1 - t0)
            edge = yy < t0 + 2 or yy >= t1 - 2 or xx < 964
            c = np.array([70, 56, 46] if edge else [168, 146, 120] if v < 0.24 else [142, 119, 95] if v < 0.5 else [112, 91, 73] if v < 0.76 else [88, 70, 56], np.float32)
            b[yy : yy + 2, xx : xx + 2] = c * (1 + 0.07 * me[yy, xx])
        # 下に垂れていたつらら
        sky = b[t1 + 30, xx].copy()
        for yy in range(t1, t1 + 12, 2):
            if b[yy, xx, 0] > b[yy, xx, 2] - 20 or lum(b[yy, xx]) > lum(sky) + 6:
                if xx < 1052:
                    b[yy : yy + 2, xx : xx + 2] = sky
    # 舳先の付け根：丸太の下は、柱より左なら空、右なら木
    for yy in range(238, 262, 2):
        for xx in range(1044, 1068, 2):
            c = b[yy, xx]
            if yy < si[xx]:
                continue
            if xx < 1054:
                b[yy : yy + 2, xx : xx + 2] = b[yy, 1034]
            elif lum(c) > 120 or c[2] > c[0]:
                b[yy : yy + 2, xx : xx + 2] = np.array([88, 70, 56]) * (1 + 0.07 * me[yy, xx])
    return b


def hinowa():
    # まんなかの塔の頂（沈まない日）が、画面の上に切れていた。塔の胴を抜いて低くし、日を画面の中へ下ろす
    a = moto("hinowa")
    cx, cy, neck, base, up = 1053, 17, 66, 186, 60
    n = base - neck  # 下ろす高さ
    x0, x1 = 940, 1166
    # 日の上半分は、もとの絵の外にあった。下と左の光の先を写して、まん丸にする
    ue = np.zeros((up, x1 - x0, 3), np.float32)
    for yy in range(up):
        for xx in range(x0, x1):
            dx, dy = xx - cx, yy - up - cy
            sx, sy = (dx, -dy) if abs(dy) <= abs(dx) * 1.1 else (-abs(dy), abs(dx))
            ue[yy, xx - x0] = a[min(899, cy + sy), min(1599, max(0, cx + sx))]
    f = lambda q: cv2.GaussianBlur(np.median(q, axis=1)[:, None], (1, 0), 0, sigmaY=8)[:, 0]
    L, R = f(a[:320, x0 - 50 : x0 - 10]), f(a[:320, x1 + 10 : x1 + 50])
    k = np.linspace(0, 1, x1 - x0)[None, :, None]
    sora = L[:, None] * (1 - k) + R[:, None] * k
    head = np.concatenate([ue - sora[:1], a[:neck, x0:x1] - sora[:neck]], 0)  # 空との差（日・光の輪・塔の頭）
    X, Yy = np.meshgrid(np.arange(x0, x1), np.arange(-up, neck))
    r = np.sqrt((X - cx) ** 2.0 + (Yy - cy) ** 2.0)
    w = np.maximum(smooth((74 - r) / 26.0), ((np.abs(X - cx) < 24) & (Yy > 36)).astype(np.float32))
    b = a.copy()
    grain = a[:base, x0 - 230 : x1 - 230] - cv2.GaussianBlur(a[:base, x0 - 230 : x1 - 230], (0, 0), 4)
    b[:base, x0:x1] = sora[:base] + grain
    b[n - up : base, x0:x1] = np.clip(sora[n - up : base] + head * w[..., None] + grain[n - up : base] * (w < 0.5)[..., None], 0, 255)
    # 頭の下は、もとの段の線
    b[base - 2 : base + 6, 1020:1086] = a[156:164, 1020:1086]
    # 光の輪
    X, Yy = np.meshgrid(np.arange(1600) // 2 * 2 + 1, np.arange(900) // 2 * 2 + 1)
    D = np.sqrt((X - cx) ** 2.0 + (Yy - cy - n) ** 2.0)
    g = np.clip(1 - D / 150, 0, 1) ** 2.2 * smooth((D - 20) / 30.0)
    return b + (np.array([255, 246, 206]) - b) * (0.42 * g)[..., None]


# ---------------------------------------------------------------- 大樹のうろ（青白い火）
def uro_oya():
    # 火の色を青白く。まわりの照りは、火の無い絵（同じ画角）との明るさの差を、青白い光として当て直す
    d, o = moto("uro_oya"), rd("assets/bg_uro_oya_ato.jpg")
    X, Yy = np.meshgrid(np.arange(1600), np.arange(900))
    Ld, Lo = lum(d), lum(o)
    more = np.clip(blur(Ld, 2) - blur(Lo, 2), 0, 255)
    # 物そのものの色：橙の光を割り戻して、うすく残す
    own = d / np.maximum(Ld[..., None], 6)
    own = own / np.array([1.62, 0.92, 0.42])
    own = np.clip(own / np.maximum(own.mean(-1, keepdims=True), 1e-3), 0.7, 1.35)
    hikari = np.array([0.70, 0.95, 1.22], np.float32)
    a = Ld[..., None] * hikari * (0.45 + 0.55 * own)
    a = mix(o * 0.35 + a * 0.65, a, smooth((more - 6) / 34.0))
    # 左（外の夜と、外からの青い照り）は、火の無い絵へ、明るさの差だけを足す
    hidari = o * 0.94 + np.clip(Ld - Lo, 0, 255)[..., None] * hikari * 0.92
    a = mix(a, hidari, smooth((560 - X - 0.28 * np.clip(Yy - 560, 0, 300)) / 190.0))
    # 火そのもの：明るさで、藍 → 青 → 水色 → 白
    hi = poly(d.shape, [(700, 230), (900, 230), (900, 520), (910, 640), (860, 700), (740, 700), (700, 640)])
    v = np.clip((d[..., 0] * 0.55 + d[..., 1] * 0.75 + d[..., 2] * 0.25) / 390.0, 0, 1)
    pts = np.array([0, 0.3, 0.52, 0.72, 0.9, 1])
    C = np.array([(10, 16, 34), (34, 78, 150), (70, 150, 226), (150, 214, 250), (222, 246, 255), (250, 255, 255)], np.float32)
    c = np.stack([np.interp(v, pts, C[:, i]) for i in range(3)], -1)
    f = hi & (d[..., 0] > 150) & (d[..., 0] - d[..., 2] > 60) | (hi & (Ld > 190))
    f = cv2.morphologyEx(f.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)).astype(np.float32)
    return mix(a, c, f)


# ---------------------------------------------------------------- はじまりの渚（日が落ちてすぐ。沖の灯は、まだ無い）
def iwa(a, hikari):
    # 夜の白い岩：昼の色のまま光って見えていたので、夜の青い暗さに。沖の灯がある時は、灯に向いた左のふちだけ光る
    X, Yy = np.meshgrid(np.arange(1600), np.arange(900))
    o = [(1306, 250), (1316, 230), (1328, 220), (1350, 212), (1384, 192), (1402, 192), (1424, 210), (1433, 250), (1441, 296), (1458, 330), (1463, 360), (1463, 436), (1478, 440), (1486, 480), (1488, 530), (1500, 545), (1515, 524), (1532, 525), (1574, 568), (1562, 582), (1500, 592), (1420, 598), (1380, 598), (1255, 588), (1203, 577), (1213, 560), (1248, 543), (1257, 500), (1272, 488), (1265, 450), (1275, 400), (1277, 353), (1293, 336), (1300, 290)]
    m = poly(a.shape, o) | poly(a.shape, [(1080, 575), (1100, 556), (1140, 536), (1166, 536), (1186, 562), (1182, 580)])
    y, sat = lum(a), a.max(-1) - a.min(-1)
    m &= (y > 34) & ~((Yy < 480) & (y < 46) & (a[..., 2] > a[..., 0] + 14))
    # 水に映った岩（白く残っている所だけ）
    shiroi = (y > 70) & (sat < 64) & (a[..., 0] > a[..., 2] - 12)
    utsuri = shiroi & (((Yy > 622) & (Yy < 664) & (X > 1236) & (X < 1520)) | ((Yy > 712) & (Yy < 792) & (X > 1250) & (X < 1392)))
    utsuri = cv2.morphologyEx(utsuri.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 7), np.uint8))
    k = np.full(a.shape[:2], 0.40 if hikari else 0.34, np.float32)
    if hikari:
        # 左の空が見えている所からの近さ
        d = np.full(a.shape[:2], 99.0, np.float32)
        for yy in range(190, 600):
            xs = np.nonzero(m[yy, 1240:1500])[0]
            if len(xs):
                d[yy, 1240:1500] = np.arange(260) - xs[0]
        k += 0.62 * np.exp(-np.clip(d, 0, 99) / 11.0)
    iro = np.array([0.82, 1.0, 1.24])
    c = (18 + np.clip(y - 34, 0, 255) * 0.92)[..., None] * k[..., None] * iro
    a = mix(a, c, cv2.GaussianBlur(m.astype(np.float32), (0, 0), 0.6))
    return mix(a, np.minimum(y, 170)[..., None] * np.array([0.27, 0.36, 0.50]), cv2.GaussianBlur(utsuri.astype(np.float32), (0, 0), 0.7))


def nagisa_yami():
    a = iwa(moto("nagisa_taiko_yoru"), False)
    X, Yy = np.meshgrid(np.arange(1600), np.arange(900))
    # 空：灯と、その光の輪・海へ下りる糸を消す。まわりの平らな空の色を敷き、星は右の空から写す
    row = np.median(np.concatenate([a[:446, 236:316], a[:446, 650:740]], 1), axis=1)
    row = cv2.GaussianBlur(row[:, None], (1, 0), 0, sigmaY=5)[:, 0]
    src = a[:446, 640:1040]
    star = np.clip(src - cv2.GaussianBlur(src, (0, 0), 5), 0, 255)
    star *= (star.max(-1) > 26)[..., None]
    lay = row[:, None] + star
    b = a.copy()
    k = np.sqrt(((X - 482) / 196.0) ** 2 + ((Yy - 330) / 200.0) ** 2)
    k = np.where((Yy > 330) & (Yy < 446), np.abs(X - 482) / 196.0, k)
    m = smooth((1 - k) * 2.6)[:446, 282:682]
    b[:446, 282:682] = mix(b[:446, 282:682], lay, m)
    # 海：照り返しの無い、右の海を写す
    m = smooth((1 - np.abs(X - 482) / 250.0) * 2.4)
    m = np.where((Yy >= 446) & (Yy < 500), m, 0) * smooth((502 - Yy) / 8.0)
    b = mix(b, np.roll(b, -420, 1), m)
    # 水たまりの照り返し：青白く光る所だけを、水の色へ（砂の色はそのまま）
    y = lum(b)
    w = smooth((1 - np.abs(X - 482) / 330.0) * 1.7)
    mizu = smooth((b[..., 2] - b[..., 0] - 2) / 14.0) * w * (Yy >= 496)
    k = np.where(y > 44, (44 + (y - 44) * 0.16) / np.maximum(y, 1), 1)
    b = b * (1 - mizu * (1 - k))[..., None]
    # 灯が無いぶん、全体を1段暗く
    return b * np.array([0.80, 0.83, 0.92])


def saka_asa():
    "逆潮の浜の夜明け。沖の雲が切れて、海から出た低い日が、石垣の畑に当たる"
    a = rd("assets/bg_saka_now_dan.jpg")
    H, W = a.shape[:2]
    Yy, X = np.mgrid[0:H, 0:W].astype(np.float32)
    SX, SY = 206, 396  # 日
    mine = [(0, 420), (240, 420), (340, 382), (480, 352), (600, 297), (700, 286), (760, 256), (880, 186), (958, 92), (1000, 70), (1040, 88), (1110, 70), (1230, 180), (1290, 172), (1340, 185), (1400, 180), (1480, 150), (1530, 112), (1600, 108)]
    sora = blur(poly((H, W), mine + [(1600, 0), (0, 0)]).astype(np.float32), 2)
    umi = blur(poly((H, W), [(0, 420), (236, 422), (430, 440), (640, 466), (800, 488), (866, 512), (760, 552), (560, 594), (330, 634), (180, 672), (0, 700)]).astype(np.float32), 1)
    riku = np.clip(1 - sora - umi, 0, 1)
    l = lum(a)
    hi = np.clip((l - blur(l, 7)) / 26, -0.6, 1.6)
    # 空：上は青みのある朝の灰色、沖は雲の切れ目の金色
    kumo = np.clip((blur(l, 2) - blur(l, 34)) / 16, -1, 1.4)
    ao = np.array((138, 164, 196), np.float32)
    s = a * 0.62 + ao * (0.50 + 0.10 * kumo[..., None])
    near = np.exp(-(((X - SX) / 640) ** 2) - ((Yy - 402) / 165) ** 2)
    s = mix(s, np.array((252, 196, 128), np.float32) + kumo[..., None] * np.array((10, 20, 30), np.float32), np.clip(near * 0.95 + 0.16 * near * kumo, 0, 0.97))
    kire = np.exp(-(((X - SX) / 330) ** 2) - ((Yy - 398) / 42) ** 2)  # 雲の切れ目
    s = mix(s, np.array((255, 228, 166), np.float32), np.clip(kire * 1.05, 0, 0.96))
    r = np.hypot(X - SX, Yy - SY)
    s = mix(s, np.array((255, 240, 196), np.float32), np.clip(np.exp(-((r / 74) ** 2)), 0, 0.9))
    s = mix(s, np.array((255, 251, 232), np.float32), dot2(r < 25))
    # 海：日の下に光の道
    u = a * np.array((1.06, 1.08, 1.12), np.float32)
    u = mix(u, np.array((246, 190, 128), np.float32), np.exp(-(((X - SX) / 420) ** 2) - ((Yy - 420) / 70) ** 2) * 0.62)
    g = np.random.default_rng(11)
    ha = np.zeros((H // 2, W // 2), np.float32)
    for y in range(211, 340):
        d = (y - 211) / 129
        for _ in range(int(16 - 9 * d)):
            x = SX / 2 + g.normal(0, 13 + 46 * d)
            n = int(3 + g.random() * (6 + 12 * d))
            if 0 < x < W // 2 - n - 1:
                ha[y, int(x) : int(x) + n] = max(0.35, 0.95 - 0.55 * d) * (0.6 + 0.4 * g.random())
    ha = cv2.resize(ha, (W, H), interpolation=cv2.INTER_NEAREST)
    u = mix(u, np.array((255, 232, 176), np.float32), np.clip(ha, 0, 1) * 0.86)
    # 陸：左の沖からの、低くて暖かい光。畑と石垣と家の壁がいちばん明るい
    hata = np.clip((X - 690) / 260, 0, 1) * np.clip((Yy - 196) / 70, 0, 1) * np.clip((560 - Yy) / 90, 0, 1)
    moya = np.clip((blur(l, 7) - 84) / 42, 0, 1) * np.clip((330 - Yy) / 40, 0, 1)  # 山すそのもや。明るくしすぎない
    hata = hata * (1 - moya)
    hama = np.clip((Yy - 470) / 90, 0, 1)
    yama = np.clip((330 - Yy) / 90, 0, 1) * np.clip((1250 - X) / 60, 0, 1)
    k = 1.10 + hata * (0.72 + 0.62 * hi) + hama * (0.20 + 0.34 * hi) * (1 - hata) + yama * (0.30 + 0.5 * np.clip((1040 - X) / 200, -0.6, 0.6))
    iro = mix(np.ones((H, W, 3), np.float32) * np.array((1.04, 1.03, 1.03), np.float32), np.ones((H, W, 3), np.float32) * np.array((1.20, 1.06, 0.80), np.float32), np.clip(hata + 0.5 * hama, 0, 1))
    t = a * np.clip(k, 0.6, 3.2)[..., None] * iro + np.array((26, 17, 4), np.float32) * hata[..., None]
    t = mix(t, a * 0.5 + np.array((124, 112, 100), np.float32), moya * 0.82)
    t = mix(t, np.array((244, 196, 140), np.float32), np.clip(near * 0.42, 0, 0.42) * np.clip((760 - X) / 200, 0, 1))
    o = s * sora[..., None] + u * umi[..., None] + t * riku[..., None]
    # 雲の切れ目からの、うすい光の筋
    ang = np.degrees(np.arctan2(SY - Yy, X - SX))
    for c, w, v in ((9, 2.4, 0.20), (17, 3.2, 0.17), (27, 2.6, 0.13), (38, 3.6, 0.09)):
        m = np.exp(-(((ang - c) / w) ** 2)) * np.clip((X - SX - 40) / 200, 0, 1) * np.clip(1 - (X - SX) / 1250, 0, 1)
        o += np.array((255, 214, 150), np.float32) * (m * v * (1 - umi))[..., None] * 0.62
    return o


MAKE = {
    "saka_now_asa": saka_asa,
    "home_now": lambda: ie("home_now"),
    "home_now_gone": lambda: ie("home_now_gone"),
    "home_now_taken": lambda: ie("home_now_taken"),
    "home_asa": lambda: ie("home_asa"),
    "shiro_now": lambda: shiro(False),
    "shiro_now_ok": lambda: shiro(True),
    "kako_now": kako_now,
    "kako_oya": kako_oya,
    "kako_oya_ato": kako_ato,
    "tou_oya": tou_oya,
    "tou_oya_ato": tou_ato,
    "bu_tou": tou_kiri,
    "kare_kodai": kare_kodai,
    "hinowa": hinowa,
    "uro_oya": uro_oya,
    "nagisa_taiko_yoru": lambda: iwa(moto("nagisa_taiko_yoru"), True),
    "nagisa_taiko_yami": nagisa_yami,
}

if __name__ == "__main__":
    out, write = sys.argv[1], "--write" in sys.argv
    names = [v for v in sys.argv[2:] if not v.startswith("--")] or list(MAKE)
    for n in names:
        im = Image.fromarray(np.clip(MAKE[n](), 0, 255).astype(np.uint8))
        im.save(os.path.join(out, "a_" + n + ".png"), compress_level=1)
        if write and n.startswith("bu_"):  # 透ける部品
            im.save(f"assets/{n}.webp", quality=90, method=6)
            print(n, im.size, os.path.getsize(f"assets/{n}.webp") // 1024, "KB")
        elif write:
            im.save(f"assets/bg_{n}.jpg", quality=90)
            print(n, im.size, os.path.getsize(f"assets/bg_{n}.jpg") // 1024, "KB")
