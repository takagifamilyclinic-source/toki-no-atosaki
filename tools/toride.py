# 砦（300年前）の人と物を、文のとおりにそろえる（今ある絵の加工と、ここで描く形だけ）。
#   python tools/toride.py 出力先 [--write]
#   npc_guard_abura＝油の壺を提げた兵／npc_guard_suki＝鋤を持った兵／npc_guard_suwari＝槍を立てて座る井戸の番
#   npc_mizuko＝桶を持って水を待つ子（_te＝手ぶら。obj_oke＝置いていった桶）／obj_ido_futa＝蓋をした井戸／obj_suzu＝ツグミがつるす鈴／obj_yagura＝夕方の港の岸壁の上の井戸／obj_donou1・2＝土嚢（積みはじめ・積み終わり）／obj_kui1＝一番杭
import os, sys
import cv2
import numpy as np
from PIL import Image

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
rd = lambda n: np.asarray(Image.open(f"assets/{n}.png").convert("RGBA")).astype(np.float32)
SEN = (26, 16, 28)  # 輪かくの線


def moyou(h, w, seed, sx=2.2, sy=0.6):
    r = cv2.GaussianBlur(np.random.default_rng(seed).normal(0, 1, (h // 2 + 1, w // 2 + 1)).astype(np.float32), (0, 0), sigmaX=sx, sigmaY=sy)
    return cv2.resize(r / r.std(), (w // 2 * 2 + 2, h // 2 * 2 + 2), interpolation=cv2.INTER_NEAREST)[:h, :w]


class Kami:
    "2点ひと組のドットで描く紙"

    def __init__(s, w, h):
        s.w, s.h = w, h
        s.a = np.zeros((h // 2, w // 2, 4), np.float32)
        s.Y, s.X = np.mgrid[0 : h // 2, 0 : w // 2] * 2 + 1.0

    def nuru(s, m, col):
        s.a[m, :3] = col
        s.a[m, 3] = 255

    def fuchi(s, m, col=SEN):
        # 形 m のまわりに、1ドットの線
        o = cv2.dilate(m.astype(np.uint8), np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], np.uint8)) > 0
        s.nuru(o & ~m, col)

    def sen(s, p, q, w):
        # 太さ w の棒の形
        (x0, y0), (x1, y1) = p, q
        L = max(1e-6, (x1 - x0) ** 2 + (y1 - y0) ** 2)
        t = np.clip(((s.X - x0) * (x1 - x0) + (s.Y - y0) * (y1 - y0)) / L, 0, 1)
        return np.hypot(s.X - x0 - t * (x1 - x0), s.Y - y0 - t * (y1 - y0)) <= w / 2

    def dasu(s):
        return np.repeat(np.repeat(s.a, 2, 0), 2, 1)


def kasane(a, b, x=0, y=0):
    "a の (x, y) に b を重ねる"
    h, w = b.shape[:2]
    H, W = a.shape[:2]
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    c = b[y0 - y : y1 - y, x0 - x : x1 - x]
    m = c[..., 3] > 100
    a[y0:y1, x0:x1][m] = c[m]
    return a


# ---------------------------------------------------------------- 兵
def karate():
    a = rd("npc_guard")
    a[:147, 150:] = 0  # 槍
    a[178:, 149:] = 0
    return a


def abura():
    a = karate()
    k = Kami(190, 300)
    himo = k.sen((165, 176), (155, 204), 3) | k.sen((166, 176), (177, 204), 3)
    k.nuru(himo, (188, 158, 106))
    k.fuchi(himo)
    cx = 166
    m = ((k.X - cx) / 20.5) ** 2 + ((k.Y - 226) / 19.5) ** 2 < 1
    m |= (abs(k.X - cx) < 9) & (k.Y > 200) & (k.Y < 212)
    m |= (abs(k.X - cx) < 12) & (k.Y > 198) & (k.Y < 204)
    k.nuru(m, (104, 70, 50))
    k.nuru(m & (k.X < cx - 5) & (k.Y > 206), (134, 94, 66))
    k.nuru(m & (((k.X - cx + 9) / 5.0) ** 2 + ((k.Y - 219) / 7.0) ** 2 < 1), (190, 152, 116))
    k.nuru(m & ((k.X > cx + 9) | (k.Y > 238)), (70, 46, 40))
    k.nuru(m & (k.Y > 211) & (k.Y < 216), (186, 146, 84))  # 肩の帯
    k.nuru(m & (k.Y > 211) & (k.Y < 216) & (k.X > cx + 8), (134, 100, 60))
    k.nuru(m & (k.Y < 204), (150, 112, 78))
    k.fuchi(m)
    sen = (abs(k.X - cx) < 6) & (k.Y > 191) & (k.Y < 199)  # 栓
    k.nuru(sen, (176, 138, 92))
    k.fuchi(sen)
    return kasane(a, k.dasu())


def suki():
    a = rd("npc_guard")
    b = karate()
    a[:92, 150:] = 0  # 穂先を外して、柄だけに
    b[92:147, 150:] = a[92:147, 150:]
    b[178:, 149:] = a[178:, 149:]
    k = Kami(190, 300)
    e = k.sen((156, 88), (181, 88), 7)
    k.nuru(e, (124, 82, 54))
    k.nuru(e & (k.Y < 88), (164, 116, 78))
    k.fuchi(e)
    kasane(b, k.dasu())
    k = Kami(190, 300)
    m = (abs(k.X - 159) < 15) & (k.Y > 250) & (k.Y < 288)
    m |= ((k.X - 159) / 15.0) ** 2 + ((k.Y - 287) / 10.0) ** 2 < 1
    k.nuru(m, (118, 126, 142))
    k.nuru(m & (k.X < 151), (178, 186, 200))
    k.nuru(m & (k.X > 167), (82, 88, 106))
    k.nuru(m & (k.Y > 284), (112, 92, 72))  # 土
    k.nuru(m & (abs(k.X - 159) < 4) & (k.Y < 262), (96, 62, 44))
    k.fuchi(m)
    return kasane(b, k.dasu())


def suwari():
    # 胴を下ろし、足を前で組む。槍は立てたまま
    a, b = rd("npc_guard"), karate()
    o = np.zeros_like(a)
    o[:147, 150:] = a[:147, 150:]
    o[178:, 149:] = a[178:, 149:]
    for y in range(145, 180):  # 手にかくれていた柄
        d = int(round((y - 138) * 0.07))
        o[y, 150 - d : 190 - d] = a[138, 150:190]
    dy, dx = 46, -2
    b[222:, 90:] = 0
    b[222:, :90][~(((np.arange(90)[None, :] - 45) / 41.5) ** 2 + ((np.arange(222, 300)[:, None] - 190) / 51.0) ** 2 < 1)] = 0
    tate = np.zeros_like(b)
    Yy, X = np.mgrid[0:300, 0:190]
    t = ((X - 46.5) / 42.5) ** 2 + ((Yy - 190) / 51.0) ** 2 < 1
    tate[t] = b[t]
    mv = lambda v: np.roll(np.roll(v, dy, 0), dx, 1) * (np.arange(300) >= dy)[:, None, None]
    kasane(o, mv(b))
    k = Kami(190, 300)
    momo, kutsu = (62, 72, 86), (92, 66, 56)
    for p, q, w, c, c2 in [((116, 266), (146, 272), 22, momo, (82, 94, 110)), ((84, 268), (66, 274), 20, momo, (82, 94, 110)), ((146, 278), (104, 288), 15, kutsu, (120, 88, 72)), ((68, 280), (112, 290), 15, kutsu, (120, 88, 72)), ((112, 289), (122, 289), 15, kutsu, (120, 88, 72))]:
        m = k.sen(p, q, w)
        k.nuru(m, c)
        u = m & ~np.roll(m, 2, 0)
        k.nuru(u, c2)
        k.fuchi(m)
    kasane(o, k.dasu())
    return kasane(o, mv(tate))


# ---------------------------------------------------------------- 水を待つ子
def mizuko(kata=""):
    a = rd("npc_kid")
    h = cv2.cvtColor(np.clip(a[..., :3], 0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
    H, S, V = h[..., 0] * 2, h[..., 1] / 255, h[..., 2] / 255
    Yy, X = np.mgrid[0 : a.shape[0], 0 : a.shape[1]]
    ramp = lambda C: np.stack([np.interp(V, np.linspace(0.1, 1, len(C)), [c[i] for c in C]) for i in range(3)], -1)
    fuku = (H > 31) & (H < 66) & (S > 0.30) & (V > 0.2) & (Yy > 108) & (X < 118)
    # 服のふちに残る、こい黄土色の線も
    mawari = cv2.dilate(fuku.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    fuku |= mawari & (H > 18) & (H < 66) & (S > 0.62) & (V > 0.2) & (V < 0.86) & (Yy > 112) & (X < 118)
    fuku &= ~((Yy > 212) & (X > 98))
    oke = (Yy > 196) & (X > 92) & (S < 0.42) & (V > 0.2) & (Yy < 262)
    kami = (Yy < 112) & (H < 40) & (S > 0.3) & (V < 0.72) & ~((Yy > 58) & (X > 34) & (X < 94) & (V > 0.62))
    kami |= (Yy < 56) & (S > 0.3) & (V >= 0.72)
    a[..., :3] = np.where(fuku[..., None], ramp([(28, 24, 34), (66, 66, 84), (104, 108, 126), (146, 148, 158)]), a[..., :3])
    a[..., :3] = np.where((oke & ~fuku)[..., None], ramp([(30, 20, 24), (82, 56, 42), (132, 96, 66), (178, 138, 96)]), a[..., :3])
    a[..., :3] = np.where(kami[..., None], a[..., :3] * np.array([0.52, 0.5, 0.56]), a[..., :3])
    te = (Yy > 206) & (X > 100) | (Yy > 199) & (X > 118)  # 手から下＝桶
    if kata == "桶だけ":
        a[~te] = 0
        return a[196:264, 92:141]
    if kata == "手ぶら":  # 桶と持ち手だけを消す（足の先は残す）
        a[(Yy < 263) & ((Yy > 198) & (X > 118) | (Yy > 210) & (X > 99) | (Yy > 240) & (X > 95))] = 0
        tsuru = (Yy > 194) & (Yy < 211) & (X > 100) & (X < 119) & (H > 34) & (H < 62) & (a[..., 3] > 0)  # 手の中の持ち手
        a[tsuru, :3] = (226, 160, 124)
    return a


# ---------------------------------------------------------------- 井戸
def futa():
    a = rd("obj_ido")
    o = a.copy()
    k = Kami(210, 300)
    X, Y = k.X, k.Y
    mae = 176 + 13 * np.sqrt(np.clip(1 - ((X - 105) / 62.0) ** 2, 0, 1))  # 手前のふち
    ue = (X > 45) & (X < 165) & (Y > 151) & (Y < mae)
    atsu = (X > 45) & (X < 165) & (Y >= mae) & (Y < mae + 9)
    g = moyou(300, 210, 5, 0.7, 3.0)[1::2, 1::2]
    u = (X - 105) / (0.82 + 0.18 * (Y - 151) / 36.0) + 105  # 板の目（奥へ少しすぼまる）
    ita = np.floor((u - 38) / 17.0)
    c = np.array([148, 114, 76])[None, None] * (1 + 0.05 * ((ita * 37 % 5) - 2))[..., None] * (1 + 0.05 * g)[..., None]
    k.a[ue, :3] = c[ue]
    k.a[atsu, :3] = c[atsu] * 0.62
    k.a[ue | atsu, 3] = 255
    k.nuru((ue | atsu) & ((u - 38) % 17.0 < 2), (66, 46, 34))
    for y0 in (159, 176):  # 2本の桟
        y1 = y0 + (3 if y0 < 170 else 7) * np.sqrt(np.clip(1 - ((X - 105) / 62.0) ** 2, 0, 1))
        s = (X > 49) & (X < 161) & (Y > y1) & (Y < y1 + 7)
        k.nuru(s, (120, 88, 58))
        k.nuru(s & (Y < y1 + 2.2), (178, 142, 98))
        k.nuru((X > 49) & (X < 161) & (Y >= y1 + 7) & (Y < y1 + 9), (60, 42, 32))
    m = ue | atsu
    k.nuru(m & ~np.roll(m, 1, 0), (188, 154, 108))
    k.fuchi(m, (34, 26, 26))
    p = k.dasu()[:, :209]
    # 柱より手前には出さない
    Yy, Xx = np.mgrid[0:300, 0:209]
    p[(Xx < 45) | (Xx > 164)] = 0
    kasane(o, p)
    # つるべの縄は、蓋の上でまるめてある。桶は蓋の上
    nawa = (Xx > 115) & (Xx < 123) & (Yy > 108) & (Yy < 166)
    o[nawa] = a[nawa]
    k = Kami(210, 300)
    for r, y in ((11, 172), (8, 168)):
        w = ((X - 112) / r) ** 2 + ((Y - y) / (r * 0.45)) ** 2 < 1
        k.nuru(w, (186, 156, 104))
        k.nuru(w & (Y > y + 1), (130, 102, 66))
        k.fuchi(w, (54, 40, 32))
    kasane(o, k.dasu()[:, :209])
    b = (Xx > 128) & (Xx < 164) & (a[..., 3] > 0) & ((Yy < 146) & (Yy > 128) | (((Xx - 146) / 17.5) ** 4 + ((Yy - 161) / 20.5) ** 4 < 1))
    oke = np.zeros_like(a)
    oke[b] = a[b]
    kasane(o, oke, -1, -4)
    return o


def rin():
    # ツグミがつるした、小さい古い鈴
    k = Kami(24, 34)
    h = k.sen((11, 0), (11, 12), 2)
    k.nuru(h, (176, 60, 56))
    m = ((k.X - 11) / 7.6) ** 2 + ((k.Y - 20) / 7.6) ** 2 < 1
    k.nuru(m, (196, 160, 74))
    k.nuru(m & (k.X < 9) & (k.Y < 20), (244, 220, 140))
    k.nuru(m & (k.X > 14), (138, 104, 48))
    k.nuru(m & (abs(k.Y - 23) < 1.2), (70, 48, 34))
    k.fuchi(m, (44, 30, 30))
    return k.dasu()


def yagura():
    # 夕方の港の岸壁の上に見える、井戸のやぐら。逆光なので、色は暗い
    k = Kami(92, 112)
    X, Y = k.X, k.Y
    ki, ki2, hi = (66, 38, 48), (46, 26, 40), (214, 116, 78)
    for x in (24, 68):  # 柱
        m = (abs(X - x) < 5) & (Y > 30) & (Y < 96)
        k.nuru(m, ki)
        k.nuru(m & (X > x + 1), ki2)
        k.nuru(m & (X < x - 2), hi)
    m = (X > 20) & (X < 72) & (abs(Y - 46) < 4)  # 梁
    k.nuru(m, ki)
    k.nuru(m & (Y < 44), hi)
    m = (Y > 8) & (Y < 32) & (abs(X - 46) < 20 + (Y - 8) * 0.98)  # 屋根
    k.nuru(m, (74, 42, 52))
    k.nuru(m & ((Y - 8) % 8 < 2), (44, 26, 40))
    k.nuru(m & ((X + (((Y - 8) // 8) % 2) * 6) % 12 < 2), (52, 30, 44))
    k.nuru(m & (Y < 11), hi)
    k.fuchi(m, (28, 16, 30))
    m = (X > 12) & (X < 80) & (Y > 88) & (Y < 110)  # 石の井げた
    k.nuru(m, (92, 56, 60))
    k.nuru(m & ((Y - 88) % 10 < 2), (52, 32, 44))
    k.nuru(m & ((X + (((Y - 88) // 10) % 2) * 8) % 16 < 2), (52, 32, 44))
    k.nuru(m & (Y < 91), (226, 130, 88))
    k.fuchi(m, (28, 16, 30))
    return k.dasu()


# ---------------------------------------------------------------- 土嚢
def donou(n):
    k = Kami(190, 96)
    # 下の段から積む。[左, 上, 幅]
    B = [(6, 70, 48), (50, 72, 46), (92, 70, 48), (136, 72, 46), (28, 52, 46), (70, 54, 48), (114, 52, 46), (50, 35, 46), (92, 36, 46), (70, 18, 46)]
    for i, (x, y, w) in enumerate(B[:n]):
        g = moyou(96, 190, 20 + i, 1.4, 0.8)[1::2, 1::2]
        cx, cy = x + w / 2, y + 11
        m = (np.abs((k.X - cx) / (w / 2.0)) ** 3.2 + np.abs((k.Y - cy) / 11.0) ** 2.6) < 1
        c = np.array([176, 154, 112]) * (1 + 0.04 * g)[..., None]
        k.a[m, :3] = c[m]
        k.a[m, 3] = 255
        k.nuru(m & (k.Y < cy - 6), (206, 186, 142))
        k.nuru(m & (k.Y > cy + 5), (126, 106, 76))
        k.nuru(m & (np.abs(k.X - (x + w - 7)) < 1.1), (110, 90, 64))  # しばった口
        k.nuru(m & (np.abs(k.X - cx + 5) < 1.1) & (np.abs(k.Y - cy) < 4), (150, 128, 92))
        k.fuchi(m, (48, 36, 32))
    return k.dasu()


# ---------------------------------------------------------------- 一番杭
def kui1():
    k = Kami(56, 170)
    X, Y = k.X, k.Y
    g = moyou(170, 56, 9, 0.6, 5.0)[1::2, 1::2]
    m = (np.abs(X - 28) < 13) & (Y > 14) & (Y < 158)
    u = (X - 28) / 13.0
    c = np.array([116, 86, 60]) * (1.12 - 0.42 * np.clip(u + 0.35, 0, 1.3) ** 1.2 + 0.07 * g)[..., None]
    k.a[m, :3] = c[m]
    k.a[m, 3] = 255
    k.nuru(m & (X < 20) & (Y > 22), (154, 120, 86))
    # 水につかった所は、黒くぬれている
    nure = m & (Y > 118 + 3 * np.sin(X))
    k.a[nure, :3] *= np.array([0.5, 0.56, 0.6])
    k.fuchi(m)
    # 木口（打った跡でつぶれている）
    t = ((X - 28) / 14.0) ** 2 + ((Y - 15) / 6.5) ** 2 < 1
    k.nuru(t, (186, 152, 108))
    k.nuru(t & (((X - 28) / 8.0) ** 2 + ((Y - 15) / 3.4) ** 2 < 1), (150, 116, 80))
    k.nuru(t & (((X - 28) / 3.0) ** 2 + ((Y - 15) / 1.6) ** 2 < 1), (110, 80, 56))
    k.fuchi(t)
    # 割れ止めの鉄の輪と、綱
    for y, h, a, b in ((26, 7, (120, 126, 138), (74, 78, 92)), (60, 5, (190, 162, 112), (134, 108, 72)), (66, 5, (178, 150, 102), (122, 98, 66))):
        w = (np.abs(X - 28) < 14) & (Y > y + 2 * np.sqrt(np.clip(1 - u * u, 0, 1))) & (Y < y + h + 2 * np.sqrt(np.clip(1 - u * u, 0, 1)))
        k.nuru(w, a)
        k.nuru(w & (X > 33), b)
        k.fuchi(w)
    # まわりの絵（くもり空の下）に合わせて、少しくすませる
    k.a[..., :3] = (k.a[..., :3] * 0.78 + k.a[..., :3].mean(-1, keepdims=True) * 0.22) * np.array([0.84, 0.85, 0.88])
    return k.dasu()


MAKE = {"npc_guard_abura": abura, "npc_guard_suki": suki, "npc_guard_suwari": suwari, "npc_mizuko": mizuko, "npc_mizuko_te": lambda: mizuko("手ぶら"), "obj_oke": lambda: mizuko("桶だけ"), "obj_ido_futa": futa, "obj_suzu": rin, "obj_yagura": yagura, "obj_donou1": lambda: donou(5), "obj_donou2": lambda: donou(10), "obj_kui1": kui1}

if __name__ == "__main__":
    out = sys.argv[1]
    for n, f in MAKE.items():
        im = Image.fromarray(np.clip(f(), 0, 255).astype(np.uint8), "RGBA")
        im.save(os.path.join(out, n + ".png"))
        if "--write" in sys.argv:
            im.save(f"assets/{n}.png", optimize=True)
            print(n, im.size, os.path.getsize(f"assets/{n}.png") // 1024, "KB")
