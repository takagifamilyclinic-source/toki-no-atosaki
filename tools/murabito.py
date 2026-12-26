# 町の人をふやす：今ある立ち絵の、服と髪の色を替えた人と、座った姿・しゃがんだ姿・石を割る姿。
#   python tools/murabito.py 出力先 [名前…] [--write]
import os, sys
import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from toride import Kami, kasane, SEN

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
rd = lambda n: np.asarray(Image.open(f"assets/{n}.png").convert("RGBA")).astype(np.float32)


def shirabe(a):
    "色あい・こさ・明るさ・左からの割合・上からの割合"
    h = cv2.cvtColor(np.clip(a[..., :3], 0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
    Y, X = np.mgrid[0 : a.shape[0], 0 : a.shape[1]]
    return h[..., 0] * 2, h[..., 1] / 255, h[..., 2] / 255, X / a.shape[1], Y / a.shape[0], a[..., 3] > 100


def someru(a, m, moto):
    "形 m の所を、明るさの差は残して、色 moto の布にする"
    v = a[..., :3].max(-1)
    if m.sum() < 20:
        return a
    lo, mid, hi = np.percentile(v[m], [4, 60, 97])
    c = np.array(moto, np.float32)
    yama = [np.array([16, 11, 20], np.float32) + c * 0.16, c * 0.62, c, np.minimum(c * 1.22 + 14, 250)]
    t = np.array([lo, (lo + mid) / 2, mid, hi]) + np.arange(4) * 0.01
    new = np.stack([np.interp(v, t, [y[i] for y in yama]) for i in range(3)], -1)
    # ふちが急に変わらないように、形を1点だけぼかす
    k = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 0.6)[..., None]
    k = np.where(m[..., None], np.maximum(k, 0.85), 0)
    a[..., :3] = a[..., :3] * (1 - k) + new * k
    return a


# 服と髪の場所（絵ごと）。返す名は、替える色を渡す時の名
def basho(n, a):
    H, S, V, u, v, A = shirabe(a)
    if n == "tagane":
        fuku = A & (S < 0.3) & (V > 0.1) & (v > 0.2) & ~((u < 0.18) & (v > 0.5))
        fuku &= ~((v > 0.21) & (v < 0.6) & ((u > 0.8) | (u < 0.3)))  # むき出しの腕
        return {"ue": fuku & (v < 0.565), "shita": fuku & (v >= 0.565) & (v < 0.79), "kyahan": fuku & (v >= 0.79), "kami": A & (v < 0.13) & (V < 0.4)}
    if n == "ishigashira":
        kon = A & (V > 0.1) & (v > 0.15) & (((H > 150) & (H < 260)) | (S < 0.09)) & ~((v < 0.2) & (V > 0.5))
        mae = A & (H > 14) & (H < 60) & (S > 0.1) & (S < 0.42) & (V < 0.45) & (v > 0.4) & (v < 0.76)
        return {"ue": kon, "mae": mae, "kyahan": A & (v > 0.8) & (S > 0.12) & (V > 0.2), "kami": A & (v < 0.16) & (S < 0.16) & (V > 0.4)}
    if n == "osa":
        cha = A & (H > 20) & (H < 60) & (S > 0.12) & (S < 0.36) & (V > 0.25)
        return {"zukin": cha & (v < 0.24) & (S < 0.34) & (V < 0.62), "ue": cha & (v >= 0.24), "shita": A & (v > 0.55) & (S < 0.2) & (V > 0.17) & ~cha}
    if n == "touryou":
        return {"ue": A & (v > 0.13) & (v < 0.68) & (S < 0.19) & (V < 0.45) & (V > 0.1), "shita": A & (v > 0.44) & (S >= 0.19) & (S < 0.34) & (V > 0.17), "hara": A & (v > 0.28) & (v < 0.47) & (S < 0.2) & (V >= 0.45)}
    if n == "sumi":
        return {"ue": A & (v > 0.14) & (v < 0.41) & (S < 0.24) & (V > 0.1) & (V < 0.5), "shita": A & (v >= 0.41) & (S < 0.24) & (V > 0.1) & (V < 0.5), "kami": A & (v < 0.13) & (V < 0.62) & (H > 10) & (H < 45) & (S > 0.25)}
    if n == "nazuna":
        aka = A & ((H < 9) | (H > 345)) & (S > 0.36) & (v > 0.36) & (V > 0.25)
        return {"ue": aka, "mae": A & (H >= 5) & (H < 24) & (S > 0.22) & (S < 0.5) & (v > 0.5) & (v < 0.84) & (u > 0.42) & ~aka & (V < 0.72), "kami": A & (v < 0.4) & (V < 0.52) & (S > 0.2) & (H < 45)}
    if n == "fisher":
        ao = A & (H > 170) & (H < 260) & (S > 0.1) & (V > 0.24)
        return {"ue": ao & (v > 0.4) & (v < 0.68), "shita": ao & (v >= 0.68), "hachi": A & (v < 0.3) & (S < 0.3) & (V > 0.45) & ~((H < 30) & (S > 0.2))}
    if n == "granny":
        mura = A & (v > 0.3)
        return {"ue": mura & (H > 285) & (H < 345) & (S > 0.12) & (v < 0.62) & (V < 0.62), "mae": mura & (H > 240) & (H < 340) & (S < 0.14) & (V > 0.45) & (v > 0.5), "shita": mura & (H > 215) & (H < 275) & (S > 0.12) & (V > 0.17)}
    if n == "wakamono":
        fuku = A & (H > 30) & (H < 62) & (S > 0.2) & (V > 0.18) & (v > 0.26)
        return {"ue": fuku & (v < 0.585), "shita": fuku & (v >= 0.585), "kami": A & (v < 0.3) & (V < 0.34)}
    if n == "mizuko_te":
        hai = A & (v > 0.36) & (H > 200) & (H < 270) & (S > 0.05) & (V > 0.2)
        return {"ue": hai & (v < 0.72), "shita": hai & (v >= 0.72), "kami": A & (v < 0.4) & (H < 40) & (S > 0.3) & (V < 0.46)}
    if n == "soma":
        doko = np.zeros(a.shape[:2], np.uint8)  # 胴着のある所（腕と、胸の肌を外す）
        for p in ([(80, 96), (112, 66), (120, 72), (112, 110), (112, 196), (106, 246), (72, 244), (80, 200), (76, 150)], [(149, 86), (159, 74), (163, 65), (172, 68), (176, 84), (164, 100), (160, 128), (150, 150), (152, 160), (170, 160), (190, 176), (208, 178), (208, 250), (147, 250), (142, 200), (140, 150), (143, 112)]):
            cv2.fillPoly(doko, [np.array(p, np.int32)], 1)
        cha = A & (H > 8) & (H < 36) & (S > 0.26)
        return {
            "ue": cha & (doko > 0) & (V < 0.7) & (V > 0.2),
            "shita": A & (v > 0.5) & (v < 0.81) & (u > 0.38) & (S > 0.18) & (V > 0.17) & ~(doko > 0),
            "hachi": A & (v < 0.24) & ((H < 14) | (H > 345)) & (S > 0.5) & (V < 0.72) & ((v < 0.115) | (u > 0.655)),
            "kami": A & (v < 0.29) & (V < 0.34) & (S < 0.5),
        }
    if n == "ganji":
        me = (v > 0.138) & (v < 0.18) & (u > 0.46) & (u < 0.78)
        kami = A & (v < 0.31) & (S < 0.3) & (V > 0.3) & ~me & ~((v > 0.25) & (u < 0.42))
        return {"ue": A & (v > 0.24) & (v < 0.77) & (S < 0.26) & (V > 0.2) & (V < 0.66) & ~kami, "shita": A & (v >= 0.77) & (v < 0.87) & (S < 0.3) & (V > 0.17), "kami": kami}
    raise KeyError(n)


# 名前: (もとの絵, {場所: 色}, 左右を返すか)
HITO = {
    # 石の里
    "iwa1": ("tagane", {"ue": (126, 100, 72), "shita": (86, 80, 74), "kyahan": (120, 108, 88), "kami": (74, 48, 34)}),
    "iwa2": ("ishigashira", {"ue": (92, 100, 74), "mae": (108, 80, 56), "kami": (120, 114, 106)}),
    "iwa3": ("osa", {"zukin": (120, 104, 122), "ue": (156, 116, 92), "shita": (88, 72, 86)}),
    "iwa4": ("sumi", {"ue": (124, 82, 72), "shita": (84, 72, 70), "kami": (52, 40, 38)}),
    "iwa5": ("touryou", {"ue": (108, 94, 74), "shita": (72, 78, 88)}),
    "senzo": ("ganji", {"ue": (124, 96, 70), "shita": (78, 72, 70), "kami": (92, 66, 48)}),  # 150年前の、ガンジの家の人
    "iwa6": ("tagane", {"ue": (96, 110, 120), "shita": (112, 98, 78), "kyahan": (98, 92, 80)}),
    # 150年前の、石の里の人
    "mukashi1": ("tagane", {"ue": (150, 88, 62), "shita": (86, 80, 88), "kyahan": (134, 118, 92), "kami": (52, 42, 38)}),
    "mukashi2": ("sumi", {"ue": (156, 78, 66), "shita": (74, 78, 98), "kami": (70, 48, 40)}),
    "mukashi3": ("touryou", {"ue": (72, 104, 96), "shita": (112, 96, 72)}),
    "mukashi4": ("osa", {"zukin": (92, 104, 140), "ue": (166, 130, 88), "shita": (84, 74, 82)}),
    "mukashi5": ("tagane", {"ue": (86, 112, 142), "shita": (116, 98, 74), "kyahan": (112, 102, 86), "kami": (92, 62, 40)}),
    "mukashi6": ("ishigashira", {"ue": (142, 96, 60), "mae": (84, 84, 100), "kami": (74, 60, 50)}),
    "mukashiko": ("mizuko_te", {"ue": (178, 96, 72), "shita": (82, 84, 104), "kami": (62, 42, 36)}),
    # 150年前の森の、斧を持つ男たち
    "soma1": ("soma", {"ue": (92, 104, 108), "shita": (98, 84, 72), "hachi": (92, 116, 120), "kami": (112, 74, 46)}),
    "soma2": ("soma", {"ue": (104, 110, 78), "shita": (86, 82, 88), "hachi": (176, 160, 124), "kami": (70, 66, 66)}),
    # 逆潮の浜
    "shima1": ("fisher", {"ue": (104, 92, 84), "shita": (74, 72, 78), "hachi": (176, 160, 130)}),
    "shima2": ("granny", {"ue": (96, 104, 88), "mae": (140, 130, 112), "shita": (72, 64, 62)}),
    "shima3": ("nazuna", {"ue": (96, 92, 112), "mae": (124, 116, 100), "kami": (66, 60, 60)}),
    # 300年前の、鯱党の若い者
    "waka1": ("wakamono", {"ue": (104, 78, 60), "shita": (74, 66, 62)}),
    "waka2": ("wakamono", {"ue": (82, 92, 96), "shita": (96, 80, 62), "kami": (92, 56, 36)}),
    "waka3": ("wakamono", {"ue": (124, 104, 72), "shita": (70, 74, 82), "kami": (58, 50, 46)}),
    "waka4": ("wakamono", {"ue": (92, 96, 74), "shita": (84, 70, 58), "kami": (40, 36, 42)}),
    "waka5": ("wakamono", {"ue": (118, 74, 66), "shita": (80, 82, 78), "kami": (110, 72, 44)}),
    # 暮れ残りの人（色が古びている）
    "kure1": ("wakamono", {"ue": (122, 104, 110), "shita": (96, 84, 92), "kami": (62, 48, 50)}),
    "kure2": ("nazuna", {"ue": (128, 104, 122), "mae": (134, 120, 122), "kami": (72, 56, 60)}),
    "kure3": ("fisher", {"ue": (118, 106, 112), "shita": (92, 84, 96), "hachi": (170, 150, 140)}),
    "kure4": ("granny", {"ue": (128, 98, 96), "mae": (146, 130, 128), "shita": (82, 70, 80)}),
    "kure5": ("sumi", {"ue": (116, 92, 100), "shita": (88, 78, 86), "kami": (76, 56, 54)}),
    "kure6": ("wakamono", {"ue": (106, 100, 118), "shita": (102, 86, 82), "kami": (86, 60, 48)}),
    "kureko1": ("mizuko_te", {"ue": (138, 100, 104), "shita": (92, 80, 88), "kami": (66, 50, 52)}),
    "kureko2": ("mizuko_te", {"ue": (108, 100, 122), "shita": (98, 82, 78), "kami": (98, 68, 52)}),
    # 300年前の、鯱党の浜の女と年寄りと子
    "hama1": ("nazuna", {"ue": (112, 86, 64), "mae": (134, 118, 92), "kami": (62, 46, 40)}),
    "hama2": ("granny", {"ue": (92, 82, 70), "mae": (132, 120, 98), "shita": (74, 66, 58)}),
    "hama3": ("sumi", {"ue": (104, 94, 72), "shita": (78, 70, 60), "kami": (44, 36, 36)}),
    # 砦の子ら
    "toriko1": ("mizuko_te", {"ue": (164, 104, 78), "shita": (98, 82, 66)}),
    "toriko2": ("mizuko_te", {"ue": (112, 124, 92), "shita": (84, 76, 70), "kami": (48, 40, 44)}),
    "toriko3": ("mizuko_te", {"ue": (142, 124, 92), "shita": (106, 78, 62), "kami": (128, 84, 52)}),
}


def kigae(n):
    moto, iro = HITO[n][:2]
    a = rd(("walk_" if moto == "ganji" else "npc_") + moto).copy()
    H, S, V, u, v, A = shirabe(a)
    if moto == "soma":
        a[(V > 0.88) & (S < 0.1) & (u > 0.7) & (v > 0.38) & (v < 0.5)] = 0  # わきの下に残った白
    hada = A & (H > 8) & (H < 34) & (S > 0.3) & (V > 0.45)
    hada = cv2.blur(hada.astype(np.float32), (15, 15)) > 0.42  # まわりが肌の所（腕についた粉など）は、服と見なさない
    b = basho(moto, a)
    for k, c in iro.items():
        a = someru(a, b[k] & ~hada if k in ("ue", "shita") and moto in ("tagane", "wakamono", "touryou", "ishigashira") else b[k], c)
    return a


# ---------------------------------------------------------------- 座った姿
def hirogeru(a, w):
    "左右に w ずつ、紙を広げる"
    return np.pad(a, ((0, 0), (w, w), (0, 0)))


def orosu(a, koshi, sage):
    "腰（上から koshi 点）より上だけを、sage 点おろす"
    H = a.shape[0]
    up = a.copy()
    up[koshi:] = 0
    return np.roll(up, sage, 0) * (np.arange(H) >= sage)[:, None, None]


def ashi(H, W, cx, haba, y, momo, sune, kutsu, f, futo):
    """あぐらの足。cx＝まん中、haba＝ひざからひざ、y＝ももの高さ、f＝太さ、futo＝ふちの線の太さ（ドット）"""
    k = Kami(W, H)
    aka = lambda c, r=1.2: tuple(min(255, v * r) for v in c)
    for p, q, w, c in [
        ((cx - haba * 0.12, y - f * 0.4), (cx - haba * 0.4, y + f * 0.3), f * 1.05, momo),
        ((cx + haba * 0.12, y - f * 0.4), (cx + haba * 0.4, y + f * 0.3), f * 1.05, momo),
        ((cx + haba * 0.4, y + f * 0.55), (cx - haba * 0.08, y + f * 0.95), f * 0.66, sune),
        ((cx - haba * 0.4, y + f * 0.55), (cx + haba * 0.06, y + f * 1.05), f * 0.7, sune),
        ((cx + haba * 0.08, y + f * 1.06), (cx + haba * 0.24, y + f * 1.1), f * 0.62, kutsu),
    ]:
        m = k.sen(p, q, w)
        k.nuru(m, c)
        k.nuru(m & ~np.roll(m, 2 * futo, 0), aka(c))
        k.nuru(m & ~np.roll(m, -2 * futo, 0), tuple(v * 0.78 for v in c))
        waku = m
        for _ in range(futo):
            k.fuchi(waku)
            waku = cv2.dilate(waku.astype(np.uint8), np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], np.uint8)) > 0
    return k.dasu()


def suwari(a, koshi, sage, momo, sune, kutsu=None, haba=None, f=34, futo=2, hiro=34):
    H, W = a.shape[:2]
    a = hirogeru(a, hiro)
    W2 = W + hiro * 2
    o = orosu(a, koshi, sage)
    y = H - f * 1.45 - futo * 2
    return kasane(o, ashi(H, W2, W2 / 2, haba or W * 1.05, y, momo, sune, kutsu or sune, f, futo))


HADA = (222, 168, 130)


def waka_s(n):
    "座りこんだ若い者：組んだ腕をほどいて、ひざに置く"
    P = 34
    a = hirogeru(kigae(n), P)
    H, W = a.shape[:2]
    ue = HITO[n][1]["ue"]
    kage, aka = tuple(v * 0.62 for v in ue), tuple(min(255, v * 1.22) for v in ue)
    Y, X = np.mgrid[0:H, 0:W]
    a[(Y > 150) & (Y < 214) & (X < P + 30)] = 0
    a[(Y > 140) & (Y < 214) & (X > P + 101)] = 0
    k = Kami(W, H)
    dou = (k.X > P + 29) & (k.X < P + 101) & (k.Y > 160) & (k.Y < 212)
    dou |= (k.X > P + 74) & (k.X < P + 101) & (k.Y > 138) & (k.Y < 212)
    k.nuru(dou, ue)
    for x0, d in ((44, 4), (62, -3), (84, 3)):
        k.nuru(dou & (abs(k.X - (P + x0 + d * (k.Y - 160) / 50)) < 1.6) & (k.Y > 170), kage)
    k.nuru(dou & (k.X > P + 92), kage)
    kasane(a, k.dasu())
    o = orosu(a, 246, 112)
    kasane(o, ashi(H, W, W / 2, 132, H - 34 * 1.45 - 4, HITO[n][1]["shita"], HADA, HADA, 34, 2))
    k = Kami(W, H)
    for m1, m2, m3 in [((P + 34, 250), (P + 14, 296), (P + 14, 346)), ((P + 98, 250), (P + 116, 296), (P + 114, 346))]:
        ma = k.sen(m2, m3, 17)
        k.nuru(ma, HADA)
        k.nuru(ma & ~np.roll(ma, 2, 1), (240, 194, 154))
        k.nuru(ma & ~np.roll(ma, -2, 1), (176, 124, 94))
        k.fuchi(ma)
        so = k.sen(m1, m2, 27)
        k.nuru(so, ue)
        k.nuru(so & ~np.roll(so, 3, 1), aka)
        k.nuru(so & ~np.roll(so, -3, 1), kage)
        k.fuchi(so)
        te = k.sen(m3, (m3[0] + 5, m3[1] + 4), 20)
        k.nuru(te, HADA)
        k.nuru(te & ~np.roll(te, 2, 0), (240, 194, 154))
        k.fuchi(te)
    return kasane(o, k.dasu())


def hiwa_s():
    # 服のすそで、ももがかくれる
    a = rd("npc_hiwa")
    a = hirogeru(a, 10)
    H, W = a.shape[:2]
    o = np.zeros_like(a)
    kasane(o, ashi(H, W, W / 2 - 2, 128, H - 60, (150, 164, 156), (238, 188, 146), (238, 188, 146), 34, 2))
    return kasane(o, orosu(a, 312, 72))


def kagiban_s():
    return suwari(rd("npc_kagiban"), 206, 58, (74, 66, 66), (96, 88, 88), (96, 68, 54), haba=104, f=26, futo=1, hiro=20)


def shagamu(a, koshi, chijimi, hiro=1.0):
    "長い衣の人がしゃがむ：腰から下を縮めて、すそを広げる"
    H, W = a.shape[:2]
    a = hirogeru(a, 30)
    W2 = W + 60
    sita = H - koshi
    n = int(sita * chijimi)
    s = cv2.resize(a[koshi:], (W2, n), interpolation=cv2.INTER_NEAREST)
    o = np.zeros_like(a)
    t = np.zeros_like(s)
    for y in range(n):  # 下ほど広がる
        k = 1 + (hiro - 1) * (y / n) ** 0.7
        xs = np.clip(((np.arange(W2) - W2 / 2) / k + W2 / 2).round().astype(int), 0, W2 - 1)
        t[y] = s[y, xs]
    o[H - n :] = t
    dy = sita - n
    up = np.zeros_like(a)
    up[dy : dy + koshi] = a[:koshi]
    return kasane(o, up)


def hakari_s():
    return shagamu(rd("npc_hakari"), 232, 0.44, 1.32)


def kashira_s():
    return suwari(rd("npc_ishigashira"), 236, 116, (56, 66, 78), (112, 102, 82), (120, 104, 78), haba=140, f=36)


def katamari(k, pts, col, r=(1.24, 0.72), futo=1):
    "角ばった形（石）。左上が明るく、右下が暗い"
    m = np.zeros((k.h // 2, k.w // 2), np.uint8)
    cv2.fillPoly(m, [np.round(np.array(pts, np.float32) / 2).astype(np.int32)], 1)
    m = m > 0
    k.nuru(m, col)
    k.fuchi(m)
    return m


def kashira_w(ageru, n=None):
    """石工の頭が、座って石にのみを当てる（ageru＝槌を上げた所）。左の手にのみ、右の手に槌。n＝服を替えた里の石工"""
    P = 90
    a = hirogeru(kigae(n) if n else rd("npc_ishigashira"), P)
    H, W = a.shape[:2]
    kon, kage, aka = (60, 72, 88), (40, 50, 64), (80, 94, 110)
    if n:
        kon = HITO[n][1]["ue"]
        kage, aka = tuple(v * 0.68 for v in kon), tuple(min(255, v * 1.28) for v in kon)
    hada, hada2, hada3 = (208, 154, 118), (232, 180, 142), (160, 106, 80)
    # 組んだ腕を消して、胴だけにする
    Y, X = np.mgrid[0:H, 0:W]
    a[(Y > 96) & (Y < 178) & ((X < P + 28) | (X > P + 112))] = 0
    a[(Y > 176) & (X > P + 84) & (Y < 240)] = 0  # 帯にさしたのみ
    k = Kami(W, H)
    dou = (k.X > P + 27) & (k.X < P + 113 - np.maximum(0, k.Y - 130) * 0.12) & (k.Y > 110) & (k.Y < 180)
    k.nuru(dou, kon)
    for x0, dx in ((44, -4), (62, -10), (88, 4), (102, 3)):
        k.nuru(dou & (abs(k.X - (P + x0 + dx * (k.Y - 110) / 70)) < 1.6), kage)
    k.nuru(dou & (k.X > P + 98), kage)
    eri = dou & (abs(k.X - (P + 56 - (k.Y - 110) * 0.55)) < 2)
    k.nuru(eri, (24, 28, 38))
    kasane(a, k.dasu())
    o = orosu(a, 236, 116)
    kasane(o, ashi(H, W, W / 2, 140, H - 36 * 1.45 - 4, (56, 66, 78), (112, 102, 82), (120, 104, 78), 36, 2))
    k = Kami(W, H)
    f = lambda x, y: (P + x, y + 116)
    # 石
    katamari(k, [(6, 330), (62, 318), (84, 336), (84, 416), (8, 416)], (158, 154, 144))
    ue = katamari(k, [(6, 330), (62, 318), (84, 336), (30, 350)], (202, 198, 186))
    m = np.zeros((H // 2, W // 2), np.uint8)
    cv2.fillPoly(m, [np.array([(15, 175), (42, 168), (42, 208), (15, 208)], np.int32)], 1)
    k.nuru((m > 0) & ~ue, (124, 120, 114))
    for p, q in (((14, 352), (20, 372)), ((22, 384), (24, 400)), ((44, 358), (52, 376)), ((60, 382), (74, 388)), ((40, 398), (54, 404))):
        k.nuru(k.sen(p, q, 2.4), (96, 92, 90))
    # のみ（左の手）
    nomi = k.sen(f(-6, 150), f(-22, 214), 7)
    k.nuru(nomi, (150, 156, 164))
    k.nuru(nomi & (k.Y < 116 + 172), (150, 112, 74))
    k.fuchi(nomi)

    def ude(kata, hiji, te, w, u):
        so = k.sen(f(*kata), f(*hiji), w)
        k.nuru(so, kon)
        k.nuru(so & ~np.roll(so, 3, 1), aka)
        k.nuru(so & ~np.roll(so, -4, 1), kage)
        k.fuchi(so)
        ma = k.sen(f(*hiji), f(*te), u)
        k.nuru(ma, hada)
        k.nuru(ma & ~np.roll(ma, 2, 0), hada2)
        k.nuru(ma & ~np.roll(ma, -2, 0), hada3)
        k.fuchi(ma)
        so2 = k.sen(f(*kata), (P + hiji[0] * 0.86 + te[0] * 0.14, 116 + hiji[1] * 0.86 + te[1] * 0.14), w)
        k.nuru(so2 & k.sen(f(*hiji), f(*hiji), w * 1.04), kon)
        te_ = k.sen(f(*te), f(*te), u * 1.16)
        k.nuru(te_, hada)
        k.nuru(te_ & ~np.roll(te_, 2, 0), hada2)
        k.fuchi(te_)

    ude((36, 98), (20, 140), (-10, 168), 30, 16)
    te = (36, 116) if ageru else (28, 152)
    atama = (2, 92) if ageru else (-8, 143)
    e = k.sen(f(*te), f(*atama), 7)
    k.nuru(e, (140, 102, 66))
    k.fuchi(e)
    d = np.array(atama, float) - np.array(te, float)
    d /= np.hypot(*d)
    n = np.array([-d[1], d[0]])
    c = np.array(f(*atama), float)
    katamari(k, [c + n * 17 - d * 8, c + n * 17 + d * 8, c - n * 17 + d * 8, c - n * 17 - d * 8], (108, 112, 122))
    ude((104, 96), (104, 148) if not ageru else (102, 142), te, 33, 17)
    return kasane(o, k.dasu())


def senzo_w(ageru):
    "150年前の、ガンジの家の人が、座って自分の家の石を彫る。石には、山に横線が2本の印"
    P, SG = 84, 58
    a = hirogeru(kigae("senzo")[:, ::-1].copy(), P)
    H, W = a.shape[:2]
    ue = HITO["senzo"][1]["ue"]
    kage, aka = tuple(v * 0.62 for v in ue), tuple(min(255, v * 1.24) for v in ue)
    hada, hada2, hada3 = (226, 158, 118), (244, 188, 150), (172, 104, 82)
    Y, X = np.mgrid[0:H, 0:W]
    a[(Y > 112) & (Y < 200) & (X < P + 24)] = 0
    a[(Y > 119) & (Y < 200) & (X > P + 112)] = 0
    k = Kami(W, H)
    dou = (k.X > P + 98) & (k.X < P + 122) & (k.Y > 114) & (k.Y < 206) | (k.X > P + 22) & (k.X < P + 34) & (k.Y > 160) & (k.Y < 200)
    k.nuru(dou, ue)
    k.nuru(dou & (k.X > P + 115), kage)
    for i in range(-6, 8):
        k.nuru(dou & (abs((k.X - P) - (k.Y - 114) * 0.8 - i * 22) < 1.5), kage)
        k.nuru(dou & (abs((k.X - P) + (k.Y - 114) * 0.8 - 100 - i * 22) < 1.5), kage)
    kasane(a, k.dasu())
    o = orosu(a, 214, SG)
    kasane(o, ashi(H, W, P + 72, 124, H - 27 * 1.45 - 4, HITO["senzo"][1]["shita"], HITO["senzo"][1]["shita"], (104, 74, 56), 27, 2))
    k = Kami(W, H)
    f = lambda x, y: (P + x, y + SG)
    katamari(k, [(4, 236), (48, 226), (68, 240), (68, 298), (4, 298)], (166, 158, 142))
    uem = katamari(k, [(4, 236), (48, 226), (68, 240), (24, 252)], (206, 200, 184))
    for p in ([(18, 280), (32, 264), (46, 280)], [(21, 285), (43, 285)], [(21, 291), (43, 291)]):
        for q, r in zip(p, p[1:]):
            k.nuru(k.sen(q, r, 2.6) & ~uem, (84, 78, 72))
    nomi = k.sen(f(-10, 140), f(-24, 182), 5)
    k.nuru(nomi, (150, 156, 164))
    k.nuru(nomi & (k.Y < SG + 156), (150, 112, 74))
    k.fuchi(nomi)

    def ude(kata, hiji, te, w, u):
        for p, q, h in ((kata, hiji, w), (hiji, te, u)):
            m = k.sen(f(*p), f(*q), h)
            k.nuru(m, hada)
            k.nuru(m & ~np.roll(m, 2, 0), hada2)
            k.nuru(m & ~np.roll(m, -2, 0), hada3)
            k.fuchi(m)
        m = k.sen(f(*kata), f(*hiji), w - 4) & (k.Y > SG + kata[1] + w * 0.35)  # ひじの所の線を消す
        k.nuru(m & k.sen(f(*hiji), f(*hiji), u), hada)
        so = (k.Y < SG + kata[1] + 6) & k.sen(f(*kata), f(*hiji), w * 1.2)  # 袖口
        k.nuru(so, ue)
        k.nuru(so & (k.Y > SG + kata[1] + 1), aka)
        k.fuchi(so)
        t = k.sen(f(*te), f(*te), u * 1.18)
        k.nuru(t, hada)
        k.nuru(t & ~np.roll(t, 2, 0), hada2)
        k.fuchi(t)

    ude((21, 112), (12, 138), (-12, 152), 21, 15)
    te = (32, 116) if ageru else (20, 142)
    atama = (2, 96) if ageru else (-12, 134)
    e = k.sen(f(*te), f(*atama), 5)
    k.nuru(e, (140, 102, 66))
    k.fuchi(e)
    d = np.array(atama, float) - np.array(te, float)
    d /= np.hypot(*d)
    n = np.array([-d[1], d[0]])
    c = np.array(f(*atama), float)
    katamari(k, [c + n * 13 - d * 7, c + n * 13 + d * 7, c - n * 13 + d * 7, c - n * 13 - d * 7], (108, 112, 122))
    ude((130, 112), (122, 152) if not ageru else (120, 148), te, 29, 17)
    return kasane(o, k.dasu())


# ---------------------------------------------------------------- 物
def kirinuku(bg, box, katachi, aka=1.0):
    "背景の絵から、形（多角形の並び）を切りぬく"
    b = np.asarray(Image.open(f"assets/bg_{bg}.jpg").convert("RGB")).astype(np.float32)
    x0, y0, x1, y1 = box
    m = np.zeros(b.shape[:2], np.uint8)
    for p in katachi:
        cv2.fillPoly(m, [np.array(p, np.int32)], 255)
    m = cv2.erode(m, np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], np.uint8))
    awa = (b.min(-1) > 118) & (b[..., 2] > b[..., 0] + 4)  # ふちに残った波の白
    m[awa] = 0
    o = np.dstack([np.clip(b * aka, 0, 255), m.astype(np.float32)])
    return o[y0:y1, x0:x1].copy()


YARI = [(0, 26), (30, 28), (68, 62), (92, 108), (122, 146), (118, 158), (106, 162), (60, 112), (24, 108), (0, 60)]


def mawasu(c, do):
    "絵を do 度まわして、まわりの空きを落とす"
    R = 420
    h, w = c.shape[:2]
    q = np.zeros((R, R, 4), np.float32)
    q[R // 2 - h // 2 : R // 2 - h // 2 + h, R // 2 - w // 2 : R // 2 - w // 2 + w] = c
    q = cv2.warpAffine(q, cv2.getRotationMatrix2D((R / 2, R / 2), do, 1.0), (R, R), flags=cv2.INTER_NEAREST)
    ys, xs = np.nonzero(q[..., 3] > 60)
    return q[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]


def yari_waki():
    "ホムラの絵を、槍と、槍を外した体に分ける"
    b = rd("npc_homura")
    t = np.zeros(b.shape[:2], np.uint8)
    cv2.fillPoly(t, [np.array(YARI)], 1)
    sp = b.copy()
    sp[t == 0] = 0
    b[t == 1] = 0
    ys, xs = np.nonzero(sp[..., 3] > 60)
    return b, sp[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]


def homura_s(yari=True):
    """塔船の船べりに腰かけた少年（左向き）。yari＝短い槍の先で、わきの火床の灰をかいている
    紙のまん中が体のまん中。腰かけている高さは、紙の下から92点"""
    b, sp = yari_waki()  # 420×255、右向き
    P, W, H = 122, 500, 420
    a = np.pad(b, ((0, 0), (P, W - 255 - P), (0, 0)))
    X, Y = np.meshgrid(np.arange(W), np.arange(H))
    o = np.zeros_like(a)
    # すね：左足は少し前へ、右足は少しうしろへ振っている
    for x0, x1, dx, dy in ((P + 98, P + 160, -8, 0), (P + 166, P + 240, 8, -12)):
        l = a.copy()
        l[(X < x0) | (X >= x1) | (Y < 306)] = 0
        l = np.roll(np.roll(l, dx, 1), dy, 0)
        if dy < 0:
            l[dy:] = 0
        kasane(o, l)
    # ひざ：手前へ出たももは、短く見える
    k = Kami(W, H)
    for cx, dy in ((P + 128, 0), (P + 199, -8)):
        ma = ((k.X - cx) / 25) ** 2 + ((k.Y - (322 + dy)) / 18) ** 2 <= 1
        k.nuru(ma, (240, 182, 142))
        k.nuru(ma & (k.Y > 330 + dy), (208, 140, 108))
        k.nuru(ma & (k.X < cx - 15), (214, 148, 114))
        k.fuchi(ma)
    kasane(o, k.dasu())
    # 腰から下の服は、ももの上に寝るので、半分の高さで横へ広がる
    KOSHI, SAGE, CHI = 246, 26, 0.72
    s = a.copy()
    s[(Y < KOSHI) | (Y > 306) | (X < P + 144) | (X > P + 214)] = 0
    n = int((306 - KOSHI) * CHI)
    t = cv2.resize(s[KOSHI:306], (W, n), interpolation=cv2.INTER_NEAREST)
    q = np.zeros_like(a)
    cx = P + 179
    for y in range(n):
        r = 1 + 0.42 * (y / n) ** 0.8
        xs = np.clip(((np.arange(W) - cx) / r + cx).round().astype(int), 0, W - 1)
        q[KOSHI + SAGE + y] = t[y, xs]
    kasane(o, q)
    ue = a.copy()  # 腰から上と、腕と灯
    ue[(Y >= KOSHI) & (X >= P + 144) & (X <= P + 213)] = 0
    ue[(Y >= 306) & (X > P + 150)] = 0
    ue[Y >= 318] = 0
    ue = np.roll(ue, SAGE, 0)
    ue[:SAGE] = 0
    te = (P + 96, 274 + SAGE)
    te_m = (np.hypot(X - te[0], Y - te[1]) < 22) & (ue[..., 3] > 60)
    if yari:  # 背の槍を下ろして、先で火床の灰をかく
        c = mawasu(sp, 47 - 5)
        y0, x0 = te[1] - c.shape[0] + 12, te[0] - c.shape[1] + 24
        kasane(ue, c, x0, y0)
        mae = a.copy()
        mae = np.roll(mae, SAGE, 0)
        ue[te_m] = mae[te_m]
    return kasane(o, ue)[:, ::-1]  # 左を向かせる


def homura_n():
    "槍を落としたあとの少年（立った姿）"
    return yari_waki()[0]


def yari():
    "桟橋に落ちた、短い槍"
    return mawasu(yari_waki()[1], 47)


def tsugumi_s(yuka=False):
    """腰かけたツグミ（右向き。鈴はさげたまま）。yuka＝石の床に、足を前へ出して座る
    紙の高さは立ち絵と同じ300点。腰かけている高さは、紙の下から80点。左向きで組んで、おわりに写す"""
    P = 24
    a = np.pad(rd("npc_tsugumi")[:, ::-1], ((0, 0), (P, P), (0, 0)))
    H, W = a.shape[:2]
    X, Y = np.meshgrid(np.arange(W), np.arange(H))
    KOSHI, SUSO = 152, 247
    n = 44 if not yuka else 40  # ひざの上に寝た服の高さ
    NOBI = 16 if not yuka else -20  # 服からのぞく、すねの長さの足し引き
    SAGE = SUSO - KOSHI - n - NOBI
    suzu = (X < P + 40) & (Y > 138)  # 手と、鈴の柄
    kusari = (X >= P + 34) & (X < P + 57) & (Y > 161) & (Y < 204)
    ude = (X > P + 113) & (Y > 146) & (Y < 212)  # わきに下ろした腕
    r_, g_, b_ = a[..., 0], a[..., 1], a[..., 2]
    fuku = (a[..., 3] > 60) & (b_ >= g_ - 8) & (r_ - g_ > 34) & (r_ > 96)  # 服の色
    hada = cv2.dilate(((a[..., 3] > 60) & (g_ - b_ > 14) & (r_ > 150)).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    ude &= ~fuku & hada
    kusari &= ~fuku
    zurasu = lambda z, d: np.roll(z, d, 0) * ((np.arange(H) >= d) if d >= 0 else (np.arange(H) < H + d))[:, None, None]
    o = np.zeros_like(a)
    # 足
    f = a.copy()
    f[(Y < (252 if not yuka else 266)) | suzu] = 0
    if not yuka:
        z = a[257].copy()
        z[: P + 40] = 0
        f[252 - NOBI - 8 : 252] = z  # すねを上へのばす
    kasane(o, f if not yuka else zurasu(f, -3))
    # ひざの上に寝た服。腕にかくれた所は、左の半分を写す
    s = a.copy()
    s[(Y < KOSHI) | (Y >= SUSO) | suzu | kusari] = 0
    cx = P + 94
    for y in range(KOSHI, SUSO):
        for x in range(P + 112, W):
            q = 2 * cx - x
            s[y, x] = a[y, q] if q >= (P + 58 if y < 206 else P + 44) else 0
    t = cv2.resize(s[KOSHI:SUSO], (W, n), interpolation=cv2.INTER_NEAREST)
    q = np.zeros_like(a)
    for y in range(n):
        r = 1.02 + 0.24 * (y / n) ** 0.7
        xs = np.clip(((np.arange(W) - cx) / r + cx).round().astype(int), 0, W - 1)
        q[KOSHI + SAGE + y] = t[y, xs]
    sita = KOSHI + SAGE + n  # すそ：影と、ふちの線
    m = q[..., 3] > 100
    q[sita - 7 : sita - 3][m[sita - 7 : sita - 3]] *= (0.78, 0.7, 0.76, 1)
    q[sita - 3 : sita][m[sita - 3 : sita]] = (52, 26, 40, 255)
    kasane(o, q)
    ue = a.copy()  # 腰から上と、鎖と、腕
    ue[((Y >= KOSHI) & ~(kusari | ude)) | suzu] = 0
    kasane(o, zurasu(ue, SAGE))
    # 鈴：地面に着かないように、柄を短く持つ
    MIJI = SAGE - (20 if not yuka else 12)
    e, r = a.copy(), a.copy()
    e[~(suzu & (Y < 226 - MIJI))] = 0
    r[~(suzu & (Y >= 226))] = 0
    kasane(o, zurasu(r, SAGE - MIJI))
    return kasane(o, zurasu(e, SAGE))[:, ::-1]


def hidoko():
    "船べりに置いた、小さな火床（灰と、残り火）"
    k = Kami(120, 76)
    hachi = cv2.fillPoly(np.zeros((38, 60), np.uint8), [np.array([(4, 9), (55, 9), (50, 26), (42, 34), (17, 34), (9, 26)], np.int32)], 1) > 0
    fuchi = ((k.X - 59) / 53) ** 2 + ((k.Y - 18) / 13) ** 2 <= 1
    hai = ((k.X - 59) / 45) ** 2 + ((k.Y - 19) / 9) ** 2 <= 1
    k.nuru(hachi, (112, 84, 66))
    k.nuru(hachi & (k.X < 34), (138, 106, 80))
    k.nuru(hachi & (k.X > 88), (78, 58, 52))
    k.nuru(hachi & (abs(k.Y - 40) < 1.4), (84, 62, 52))
    k.nuru(fuchi, (150, 118, 90))
    k.nuru(hai, (150, 146, 142))
    k.nuru(hai & (k.Y < 15), (104, 98, 98))
    rng = np.random.default_rng(3)
    for _ in range(26):
        x, y = rng.uniform(22, 98), rng.uniform(13, 25)
        k.nuru((np.hypot(k.X - x, k.Y - y) < 2.4) & hai, (188, 184, 178) if rng.random() < 0.6 else (120, 114, 112))
    for x, y in ((48, 20), (56, 17), (66, 21), (72, 18), (84, 20)):  # 残り火
        k.nuru((np.hypot(k.X - x, k.Y - y) < 2.6) & hai, (244, 128, 48))
    k.nuru((np.hypot(k.X - 62, k.Y - 19) < 2.2), (255, 208, 110))
    k.fuchi(hachi | fuchi)
    return k.dasu()[:40]  # 船べりの内側に置いてある。見えるのは、ふちと灰だけ


def tsutsumi():
    "小さな布の包み"
    k = Kami(104, 88)
    m = ((k.X - 52) / 42) ** 2 + ((k.Y - 56) / 26) ** 2 <= 1
    m |= (abs(k.X - 52) < 30) & (k.Y > 60) & (k.Y < 82)
    mimi = k.sen((50, 34), (28, 14), 13) | k.sen((54, 34), (78, 12), 13)
    musubi = np.hypot(k.X - 52, k.Y - 34) < 10
    k.nuru(mimi, (214, 196, 160))
    k.nuru(mimi & (k.Y > 24), (176, 154, 122))
    k.fuchi(mimi)
    k.nuru(m, (222, 206, 172))
    k.nuru(m & (k.Y > 66), (184, 162, 130))
    k.nuru(m & (k.X < 24), (236, 224, 196))
    for q in (((52, 40), (30, 62)), ((52, 40), (74, 64)), ((52, 40), (50, 70))):
        k.nuru(k.sen(*q, 2.4) & m, (160, 138, 108))
    k.fuchi(m)
    k.nuru(musubi, (232, 218, 186))
    k.nuru(musubi & (k.Y > 37), (184, 162, 130))
    k.fuchi(musubi)
    return k.dasu()


def kid_s():
    "絵本をかかえて、座りこんだ浜の子"
    P, SAGE = 34, 44
    a = hirogeru(rd("npc_kid"), P)
    H, W = a.shape[:2]
    Y, X = np.mgrid[0:H, 0:W]
    a[(Y > 164) & ((X < P + 30) | (X > P + 99))] = 0  # 手と、桶
    a[(Y > 176) & (X < P + 41)] = 0
    a[Y > 219] = 0
    o = np.roll(a, SAGE, 0) * (Y >= SAGE)[..., None]
    f = 30
    kasane(o, ashi(H, W, P + 68, 118, H - f * 1.45 - 4, (190, 140, 52), (244, 184, 152), (244, 184, 152), f, 2))
    k = Kami(W, H)
    hon = (abs(k.X - (P + 70)) < 27) & (abs(k.Y - 222) < 21)  # 絵本
    k.nuru(hon, (52, 84, 142))
    k.nuru(hon & (k.X < P + 48), (36, 60, 108))
    k.nuru(hon & (k.Y > 238), (232, 222, 196))
    k.nuru(hon & (k.X > P + 52) & (abs(k.Y - 219) < 13) & (k.X < P + 92), (118, 160, 196))
    k.nuru(np.hypot(k.X - (P + 76), k.Y - 216) < 7, (250, 214, 110))
    k.nuru(hon & (k.X > P + 52) & (k.X < P + 92) & (k.Y > 224) & (k.Y < 232), (44, 92, 128))
    k.fuchi(hon)
    HA, KA = (248, 190, 158), (206, 134, 108)
    for hiji, te in (((P + 20, 206), (P + 48, 230)), ((P + 104, 206), (P + 92, 232))):
        ma = k.sen(hiji, te, 15) | (np.hypot(k.X - te[0], k.Y - te[1]) < 9)
        k.nuru(ma, HA)
        k.nuru(ma & ~np.roll(ma, -2, 0), KA)
        k.fuchi(ma)
    kasane(o, k.dasu())
    # そでを、手前に重ねる
    s = np.roll(a, SAGE, 0) * (Y >= SAGE)[..., None]
    s[~((Y < 212) & ((X < P + 38) | (X > P + 94)))] = 0
    return kasane(o, s)


def kishi():
    "崩れた岸壁の石（夕方の色）"
    k = Kami(260, 132)
    ue = np.array([(18, 36), (62, 8), (236, 12), (206, 40)], np.float32)
    m = lambda p: cv2.fillPoly(np.zeros((66, 130), np.uint8), [np.round(np.array(p) / 2).astype(np.int32)], 1) > 0
    mae = [(18, 36), (206, 40), (202, 124), (24, 122)]
    yoko = [(206, 40), (236, 12), (238, 100), (202, 124)]
    k.nuru(m(mae), (104, 82, 84))
    k.nuru(m(yoko), (70, 54, 66))
    k.nuru(m(ue), (156, 118, 106))
    rng = np.random.default_rng(7)
    for _ in range(46):
        x, y = rng.uniform(26, 198), rng.uniform(46, 118)
        w = rng.uniform(6, 26)
        z = (abs(k.X - x) < w / 2) & (abs(k.Y - y) < 1.2) & m(mae)
        k.nuru(z, (84, 64, 72) if rng.random() < 0.6 else (124, 96, 92))
    for _ in range(16):
        x, y = rng.uniform(50, 210), rng.uniform(14, 34)
        z = (abs(k.X - x) < rng.uniform(4, 12)) & (abs(k.Y - y) < 1.2) & m(ue)
        k.nuru(z, (178, 138, 118))
    k.nuru(m(mae) & (k.Y < 44), (128, 98, 94))
    k.nuru(m(mae) & (k.Y > 108), (80, 60, 70))
    kake = (np.hypot(k.X - 20, k.Y - 40) < 15) | (np.hypot(k.X - 204, k.Y - 122) < 13)
    zen = (m(mae) | m(yoko) | m(ue)) & ~kake
    k.a[~zen] = 0
    k.nuru((np.hypot(k.X - 20, k.Y - 40) < 21) & zen & ~kake, (136, 104, 98))
    for p, q_ in (((92, 40), (104, 70)), ((104, 70), (96, 92)), ((160, 120), (152, 96))):
        k.nuru(k.sen(p, q_, 2.4) & zen, (54, 40, 54))
    k.fuchi(zen)
    a = k.dasu()
    a[..., :3] *= (0.74, 0.7, 0.72)  # まわりの石の暗さに合わせる
    return a


def saku():
    "砦の丘の柵（背景の絵から、そのままの形で切りぬく）。柵のうしろに立つ人を隠すのに使う"
    im = Image.open("assets/bg_hill_past.jpg").convert("RGB").crop((430, 452, 732, 606))
    a = np.dstack([np.asarray(im).astype(np.float32), np.zeros((154, 302), np.float32)])
    m = np.zeros((154, 302), np.uint8)
    # 杭ごとに：まん中のx、先のとがりのy、けずった所の下のy（4倍に拡大した絵で読んだ）
    for cx, y0, y1 in [(184, 102, 228), (266, 116, 236), (350, 70, 222), (428, 102, 236), (516, 68, 222), (600, 82, 210), (683, 112, 236), (768, 126, 236), (855, 96, 222), (940, 106, 232), (1020, 80, 226), (1100, 96, 228), (1181, 122, 250), (1266, 138, 256)]:
        x, ya, yb = cx / 4 + 400 - 430, y0 / 4 + 440 - 452, y1 / 4 + 440 - 452
        P = [(x - 2, ya), (x + 3, ya), (x + 5, ya + (yb - ya) * 0.4), (x + 9, ya + (yb - ya) * 0.72), (x + 10, 150), (x - 11, 150), (x - 10, ya + (yb - ya) * 0.72), (x - 5, ya + (yb - ya) * 0.4)]
        cv2.fillPoly(m, [np.round(np.array(P)).astype(np.int32)], 255)
    m[37:150, 7:296] = 255  # 杭と杭のあいだ（うしろにも杭がある）
    a[..., 3] = m
    return a


def iwabune(kara=False):
    "鯱党の、岩の絵の帆の舟。黒い石を積んでいる（昔の浜の絵から切りぬく）。kara＝石を下ろしたあと"
    fune = [(135, 585), (146, 585), (149, 596), (157, 608), (168, 614), (190, 622), (203, 627), (440, 627), (447, 612), (455, 606), (455, 584), (463, 584), (463, 648), (459, 662), (447, 676), (430, 682), (180, 682), (166, 673), (152, 652), (145, 636), (141, 616), (135, 603)]
    ho = [(213, 478), (333, 475), (334, 603), (305, 602), (290, 604), (268, 603), (240, 607), (237, 613), (217, 612), (220, 590), (222, 560), (219, 510), (214, 488)]
    o = kirinuku("saka_past", (130, 436, 468, 686), [fune, ho, [(274, 600), (282, 600), (282, 652), (274, 652)], [(206, 468), (210, 466), (342, 466), (342, 474), (336, 477), (212, 479), (206, 477)], [(272, 440), (282, 440), (282, 468), (272, 468)]], 1.3)
    k = Kami(338, 250)
    for x, y, r in [(178, 199, 17), (206, 201, 19), (238, 198, 18), (262, 201, 15), (192, 190, 15), (222, 187, 17), (248, 189, 14), (100, 203, 14), (120, 200, 15)]:
        m = ((k.X - x) / r) ** 2 + ((k.Y - y) / (r * 0.72)) ** 2 < 1
        k.nuru(m, (70, 68, 80))
        k.nuru(m & (k.Y < y - r * 0.2) & (k.X < x + r * 0.2), (104, 102, 114))
        k.fuchi(m)
    t = k.dasu()
    if kara:
        t[:] = 0
    t[216:] = 0  # ふなべりより下は、舟の中
    mae = o.copy()
    kasane(o, t)
    Y, X = np.mgrid[0:250, 0:338]
    m = (Y > 208 + np.abs(X - 170) * 0.0) & (mae[..., 3] > 0)
    o[m] = mae[m]
    return o


def kaeshi():
    "腹を返して伏せた舟。舷（ふなべり）に、新しい板を足している途中"
    b = np.asarray(Image.open("assets/bg_saka_past.jpg").convert("RGB")).astype(np.float32)
    W, H, cx, a = 320, 96, 160, 152
    o = np.zeros((H, W, 4), np.float32)
    soko = H - 8
    for x in range(W):
        d = abs(x - cx) / a
        if d >= 1:
            continue
        t = int(round(74 * (1 - d**3.2) ** 0.62))
        if t < 6:
            continue
        sx = int(180 + (x - 8) * 0.8)  # ふなばたの板の目をうつす
        y0, y1 = 682, 658
        ys = np.linspace(y0, y1, t)
        col = b[np.clip(ys, 0, 899).round().astype(int), sx]
        k = 1.62 - 0.62 * np.linspace(0, 1, t)
        o[soko - t : soko, x, :3] = np.clip(col * k[:, None], 0, 255)
        o[soko - t : soko, x, 3] = 255
    k = Kami(W, H)
    aru = o[::2, ::2, 3] > 0
    aru = aru[: H // 2, : W // 2]
    k.fuchi(aru)
    ryu = aru & (abs(k.Y - (soko - 70 * np.clip(1 - (abs(k.X - cx) / a) ** 3.2, 0, 1) ** 0.62)) < 3.4)
    k.nuru(ryu, (122, 104, 82))  # 竜骨
    ita = aru & (k.Y > soko - 17) & (k.X > 58) & (k.X < 236)  # 新しい板
    k.nuru(ita, (182, 142, 94))
    k.nuru(ita & (k.Y < soko - 13), (212, 176, 126))
    k.nuru(ita & (k.Y > soko - 4), (140, 104, 68))
    k.nuru(ita & (abs(k.X - 146) < 1.2), SEN)
    k.nuru((abs(k.Y - (soko - 18)) < 1.2) & (k.X > 56) & (k.X < 238), SEN)
    k.nuru(aru & (k.Y > soko - 18) & ((abs(k.X - 57) < 1.2) | (abs(k.X - 237) < 1.2)), SEN)
    for x in (68, 100, 134, 158, 192, 226):
        k.nuru(k.sen((x, soko - 8), (x, soko - 8), 3), (74, 54, 44))
    m = k.sen((226, soko + 2), (296, soko - 34), 9)  # 立てかけた、これから張る板
    k.nuru(m, (190, 150, 102))
    k.nuru(m & ~np.roll(m, 2, 0), (218, 184, 134))
    k.fuchi(m)
    return kasane(o, k.dasu())


def kobune_ura(tane, ita=False):
    "浜に伏せてある、直しを待つ小舟。tane＝板の目の違い"
    a = kaeshi() if ita else None
    b = np.asarray(Image.open("assets/bg_saka_past.jpg").convert("RGB")).astype(np.float32)
    W, H, cx, r = 250, 84, 125, 118
    if a is not None:
        return a
    o = np.zeros((H, W, 4), np.float32)
    soko = H - 6
    for x in range(W):
        d = abs(x - cx) / r
        if d >= 1:
            continue
        t = int(round(66 * (1 - d**3) ** 0.6))
        if t < 6:
            continue
        sx = int(176 + tane * 9 + (x - 7) * 0.86)
        ys = np.linspace(683, 657, t)
        k = 2.5 - 1.35 * np.linspace(0, 1, t)
        o[soko - t : soko, x, :3] = np.clip(b[np.clip(ys, 0, 899).round().astype(int), sx] * k[:, None] * (0.98, 0.95, 0.94) + 6, 0, 255)
        o[soko - t : soko, x, 3] = 255
    k = Kami(W, H)
    aru = (o[::2, ::2, 3] > 0)[: H // 2, : W // 2]
    k.fuchi(aru)
    yane = soko - 66 * np.clip(1 - (abs(k.X - cx) / r) ** 3, 0, 1) ** 0.6
    k.nuru(aru & (abs(k.Y - yane) < 3.2), (168, 150, 124))  # 竜骨
    for q in (0.36, 0.66):
        k.nuru(aru & (abs(k.Y - (yane + (soko - yane) * q)) < 1.2), SEN)  # 板の合わせ目
    rg = np.random.default_rng(tane)
    for _ in range(3):  # 傷んだ板
        x, y = 40 + rg.random() * 160, soko - 12 - rg.random() * 34
        k.nuru(k.sen((x, y), (x + 14 + rg.random() * 14, y - 2), 3.4) & aru, (30, 24, 26))
    return kasane(o, k.dasu())


def deshi_w(ageru):
    "舟大工の弟子（12、3の子）。しゃがんで、木づちで舟釘を打つ（左向き）。ageru＝つちを上げた所"
    P = 60
    a = rd("npc_machiko")
    H, S, V, u, v, A = shirabe(a)
    a = someru(a, A & (v > 0.36) & (v < 0.72) & (H > 14) & (H < 45) & (S > 0.12) & (S < 0.45) & (V > 0.2), (112, 126, 116))
    a = someru(a, A & (v > 0.655) & (v < 0.885) & (V < 0.5) & (S < 0.5), (96, 78, 62))
    a = a[:, ::-1]
    a = hirogeru(a, P)
    Hh, W = a.shape[:2]
    Y, X = np.mgrid[0:Hh, 0:W]
    ue, kage, aka = (112, 126, 116), (74, 86, 82), (146, 160, 146)
    a[(Y > 126) & (Y < 214) & (X < P + 52)] = 0  # 紙の舟と、持つ手
    a[(Y > 142) & (X < P + 86)] = 0
    a[Y > 214] = 0
    k = Kami(W, Hh)
    dou = (k.X > P + 50 - np.clip(k.Y - 122, 0, 26) * 0.36) & (k.X < P + 90) & (k.Y > 122) & (k.Y < 214) & ~((k.Y < 143) & (k.X > P + 54))
    k.nuru(dou, ue)
    k.nuru(dou & (k.X < P + 46), aka)
    k.nuru(dou & (k.X > P + 62) & (k.X < P + 78 - (k.Y - 142) * 0.1), (214, 222, 214))  # あわせの間の、白い下着
    k.nuru(dou & (abs(k.X - (P + 62)) < 1.2), SEN)
    k.nuru(dou & (abs(k.X - (P + 78 - (k.Y - 142) * 0.1)) < 1.2), SEN)
    k.fuchi(dou & (k.X < P + 58))
    kasane(a, k.dasu())
    o = np.roll(a, 46, 0) * (Y >= 46)[..., None]
    f = 30
    kasane(o, ashi(Hh, W, P + 74, 112, Hh - f * 1.45 - 4, (96, 78, 62), HADA, HADA, f, 2))
    k = Kami(W, Hh)
    kata, hiji, te = ((P + 56, 184), (P + 34, 200), (P + 14, 176)) if ageru else ((P + 56, 184), (P + 36, 214), (P + 8, 222))
    atama = (P - 8, 152) if ageru else (P - 24, 216)
    e = k.sen(te, atama, 7)
    k.nuru(e, (150, 112, 74))
    k.fuchi(e)
    d = np.array(atama, float) - np.array(te, float)
    d /= np.hypot(*d)
    n = np.array([-d[1], d[0]])
    c = np.array(atama, float)
    m = katamari(k, [c + n * 17 - d * 10, c + n * 17 + d * 10, c - n * 17 + d * 10, c - n * 17 - d * 10], (178, 138, 88))
    k.nuru(m & ~np.roll(m, 2, 0), (216, 180, 128))
    k.nuru(m & ~np.roll(m, -2, 0), (134, 98, 62))
    so = k.sen(kata, hiji, 24)
    k.nuru(so, ue)
    k.nuru(so & ~np.roll(so, 3, 0), aka)
    k.nuru(so & ~np.roll(so, -3, 0), kage)
    k.fuchi(so)
    ma = k.sen(hiji, te, 14) | (np.hypot(k.X - te[0], k.Y - te[1]) < 9)
    k.nuru(ma, HADA)
    k.nuru(ma & ~np.roll(ma, 2, 0), (240, 194, 154))
    k.nuru(ma & ~np.roll(ma, -2, 0), (176, 124, 94))
    k.fuchi(ma)
    return kasane(o, k.dasu())


def yumishi():
    "150年前の弓師。前掛けの年かさの男で、弦を張っていない弓を持っている"
    P = 30
    a = rd("npc_sakaba").copy()
    H, S, V, u, v, A = shirabe(a)
    hada = cv2.morphologyEx((A & (H < 30) & (S > 0.26) & (V > 0.6)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
    ume = lambda m: (cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)) > 0) & A & (V > 0.3)
    sode = (u < 0.3) | ((u > 0.79) & (v < 0.485)) | ((u > 0.88) & (v < 0.6))
    a = someru(a, ume(A & (v > 0.27) & (v < 0.6) & (S < 0.3) & (V > 0.34) & sode & ~hada) & sode & ~hada, (86, 108, 92))
    a = someru(a, ume(A & (v > 0.3) & (v < 0.86) & (u > 0.27) & ~sode & (S < 0.24) & (V > 0.44)) & ~sode & ~hada, (150, 112, 78))
    ke = A & (v < 0.27) & (S < 0.2) & (V > 0.42)
    a = someru(a, ke, (120, 104, 92))
    a = hirogeru(a, P)
    Hh, W = a.shape[:2]
    Y, X = np.mgrid[0:Hh, 0:W]
    k = Kami(W, Hh)
    # 右手の瓶を、弓にかえる（にぎった指は、もとの絵のまま手前に重ねる）
    te = a.copy()
    te[~(np.pad(hada, ((0, 0), (P, P))) & (X > P + 48) & (X < P + 84) & (Y > 132) & (Y < 182))] = 0
    bin_ = (np.hypot((k.X - (P + 78)) / 20, (k.Y - 160) / 31) < 1) | ((abs(k.X - (P + 78)) < 11) & (k.Y > 122) & (k.Y < 142))
    k.nuru(bin_, (150, 112, 78))
    k.nuru(bin_ & (k.Y < 128), (104, 94, 80))
    k.nuru(bin_ & (k.X > P + 90) & (k.Y > 130), (168, 128, 92))
    y = (k.Y - 160) / 122
    yumi = abs(k.X - (P + 68 + 15 * y**2 - 8 * np.clip(abs(y) - 0.8, 0, 1) * 5)) < 4.2 - 1.6 * abs(y)
    yumi &= abs(y) < 1
    k.nuru(yumi, (176, 116, 66))
    k.nuru(yumi & ~np.roll(yumi, 1, 1), (216, 158, 100))
    k.nuru(yumi & (abs(k.Y - 160) < 15), (92, 58, 52))
    k.nuru(yumi & (abs(y) > 0.95), (228, 214, 186))
    k.fuchi(yumi)
    return kasane(kasane(a, k.dasu()), te)


def yumi_kake():
    "軒に下げた、弦を張っていない弓。5張り"
    k = Kami(150, 96)
    sao = k.sen((4, 8), (146, 8), 6)
    k.nuru(sao, (112, 78, 52))
    k.nuru(sao & ~np.roll(sao, 1, 0), (150, 110, 74))
    k.fuchi(sao)
    for i, (x, l, c) in enumerate(((20, 76, (176, 116, 66)), (46, 70, (140, 90, 58)), (74, 80, (196, 142, 82)), (102, 68, (124, 80, 58)), (128, 74, (172, 120, 74)))):
        y = (k.Y - 12 - l / 2) / (l / 2)
        m = (abs(y) < 1) & (abs(k.X - (x + 7 * (1 - y**2) * (1 if i % 2 else -1))) < 3 - 0.8 * abs(y))
        k.nuru(m, c)
        k.nuru(m & ~np.roll(m, 1, 1), tuple(min(255, q * 1.26) for q in c))
        k.nuru(m & (abs(y) < 0.16), (82, 52, 50))
        k.fuchi(m)
        k.nuru(k.sen((x, 6), (x, 13), 2.2), (222, 206, 174))
    return k.dasu()


def tsuchi():
    "実を植えて、少し盛り上がった土"
    k = Kami(60, 24)
    r = np.random.default_rng(2)
    m = k.Y > 22 - 17 * np.clip(1 - ((k.X - 30) / 27) ** 2, 0, 1) ** 0.7
    m &= abs(k.X - 30) < 27
    k.nuru(m, (112, 82, 52))
    k.nuru(m & ~np.roll(m, 2, 0), (152, 116, 74))
    k.nuru(m & (k.Y > 19), (80, 58, 40))
    for _ in range(9):
        x, y = 8 + r.random() * 44, 10 + r.random() * 11
        k.nuru((np.hypot(k.X - x, k.Y - y) < 1.6) & m, (74, 54, 38) if r.random() < 0.6 else (176, 140, 92))
    k.fuchi(m)
    return k.dasu()


def kaname(n):
    "里の口に据えた、要（かなめ）の石。角が1つ欠けている。n＝のみの跡の数"
    k = Kami(120, 92)
    katamari(k, [(6, 22), (88, 22), (92, 34), (100, 38), (100, 86), (6, 86)], (178, 170, 152))
    katamari(k, [(100, 38), (114, 34), (114, 86), (100, 86)], (136, 128, 116))
    katamari(k, [(6, 22), (30, 8), (84, 8), (88, 22)], (214, 208, 190))
    katamari(k, [(84, 8), (95, 14), (105, 23), (114, 34), (100, 38), (92, 34), (88, 22)], (196, 180, 152))  # 欠けた角
    k.nuru(k.sen((94, 20), (101, 32), 2.4), (150, 136, 116))
    r = np.random.default_rng(7)
    for i in range(n):
        x, y = 12 + r.random() * 78, 28 + r.random() * 50
        a = -0.9 + r.random() * 0.4
        q = k.sen((x, y), (x + 7 * np.cos(a), y + 7 * np.sin(a)), 2)
        k.nuru(q & (k.Y > 26) & (k.X < 86), (116, 108, 98))
    return k.dasu()


def ishi(shirushi):
    "切った石を、裏返して置いてある。面に、家の印（shirushi＝線の並び）がのみで彫ってある"
    k = Kami(110, 66)
    katamari(k, [(6, 24), (78, 24), (78, 60), (6, 60)], (176, 168, 150))
    katamari(k, [(78, 24), (102, 12), (102, 46), (78, 60)], (132, 124, 112))
    katamari(k, [(6, 24), (32, 10), (102, 12), (78, 24)], (208, 202, 184))
    for p in shirushi:
        for a, b in zip(p, p[1:]):
            k.nuru(k.sen(a, b, 3.4), (84, 78, 72))
            k.nuru(k.sen((a[0] + 1.6, a[1] + 1.6), (b[0] + 1.6, b[1] + 1.6), 1.4), (206, 200, 182))
    return k.dasu()


SHIRUSHI = {
    "ishi1": [[(24, 48), (32, 40), (40, 48), (48, 40), (56, 48)], [(60, 32), (52, 44)]],  # 波にのみ
    "ishi2": [[(42 + 11 * np.cos(t), 42 + 11 * np.sin(t)) for t in np.linspace(0, 6.3, 13)], [(42, 34), (42, 50)], [(34, 42), (50, 42)]],  # 丸に十
    "ishi3": [[(20, 52), (31, 36), (42, 52), (53, 36), (64, 52)]],  # 二つ山
    "ishi7": [[(26, 44), (42, 30), (58, 44)], [(30, 49), (54, 49)], [(30, 55), (54, 55)]],  # 山に、横線が2本
}


def tsuru():
    "柄をすげかえた、つるはし。立てかけてある"
    k = Kami(70, 130)
    e = k.sen((44, 126), (28, 14), 7)
    k.nuru(e, (196, 154, 104))
    k.nuru(e & np.roll(e, -1, 1) & ~np.roll(e, 2, 1), (224, 188, 138))
    k.fuchi(e)
    t = (abs(np.hypot(k.X - 36, k.Y - 74) - 56) < 5.5 - np.abs(k.X - 28) * 0.12) & (k.Y < 40) & (k.X > 0) & (k.X < 62)
    k.nuru(t, (112, 116, 126))
    k.nuru(t & (np.hypot(k.X - 36, k.Y - 74) > 57), (162, 168, 178))
    k.fuchi(t)
    return k.dasu()


def ganji_t():
    "つるはしを背に担いだ、橋守の男（右向き）"
    P = 66
    b = np.pad(rd("walk_ganji"), ((0, 0), (P, P), (0, 0)))
    H, W = b.shape[:2]
    k = Kami(W, H)
    e = k.sen((P + 124, 214), (P + 10, 62), 10)  # 柄。体のうしろを斜めに通る
    k.nuru(e, (118, 80, 52))
    k.nuru(e & ~np.roll(e, 3, 0), (164, 118, 76))
    k.fuchi(e)
    A, M, B = np.array((P - 36.0, 104.0)), np.array((P + 2.0, 40.0)), np.array((P + 62.0, 22.0))  # 刃。まん中が太く、両はしがとがる
    t = np.zeros(k.X.shape, bool)
    hi = np.zeros(k.X.shape, bool)
    for u in np.linspace(0, 1, 90):
        q = A * (1 - u) ** 2 + 2 * M * u * (1 - u) + B * u * u
        r = 1.6 + 6.4 * (1 - abs(2 * u - 1) ** 1.6)
        t |= np.hypot(k.X - q[0], k.Y - q[1]) < r
        hi |= np.hypot(k.X - q[0] + r * 0.34, k.Y - q[1] + r * 0.42) < r * 0.5
    k.nuru(t, (108, 112, 124))
    k.nuru(hi & t, (178, 184, 194))
    k.fuchi(t)
    return kasane(k.dasu().astype(np.float32), b)


def kuro_ganji():
    "20年前のガンジ：髪とひげが、まだ黒い"
    a = rd("walk_ganji")
    h, s, v, x, y, on = shirabe(a)
    ke = on & (y < 0.302) & (s < 0.24) & (v > 0.24) & (x > 0.36) & (x < 0.82)
    ke &= ~((y > 0.27) & ((x < 0.46) | (x > 0.71)))
    return someru(a, ke, (66, 50, 44))


def kome():
    "米袋を肩にかついだハカリ（左向き）"
    P = 40
    a = np.pad(rd("npc_hakari"), ((0, 0), (P, P), (0, 0)))
    H, W = a.shape[:2]
    k = Kami(W, H)
    c = (206, 184, 136)
    m = k.sen((P + 66, 146), (P + 140, 112), 58)  # 肩から背へ、ななめに載る
    k.nuru(m, c)
    k.nuru(m & ~np.roll(m, 7, 0), (232, 214, 168))
    k.nuru(m & ~np.roll(m, -11, 0), (166, 140, 96))
    for p, q in [((P + 78, 116), (P + 92, 168)), ((P + 116, 96), (P + 132, 150))]:  # しばった縄
        n = k.sen(p, q, 5) & m
        k.nuru(n, (138, 104, 62))
    k.fuchi(m)
    kasane(a, k.dasu())
    k = Kami(W, H)  # 袋を押さえる腕
    so = k.sen((P + 92, 196), (P + 72, 172), 26)
    k.nuru(so, (92, 112, 128))
    k.nuru(so & ~np.roll(so, 4, 0), (120, 142, 158))
    k.fuchi(so)
    te = k.sen((P + 66, 160), (P + 62, 148), 17)
    k.nuru(te, (244, 206, 182))
    k.fuchi(te)
    return kasane(a, k.dasu())


# 20年前の灯台守・仲間・ミサゴが、床や石に座る
SUWARI = {
    "touma_s": ("npc_touma", 206, 32, (74, 56, 46), (66, 50, 42), (34, 36, 54), 104, 26, 1, 20),
    "father_s": ("npc_father", 206, 32, (34, 38, 58), (30, 33, 50), (24, 26, 42), 104, 26, 1, 20),
    "nagi_s": ("walk_nagi", 214, 60, (52, 56, 74), (46, 50, 66), (70, 50, 44), 142, 32, 2, 34),
    "sayo_s": ("walk_sayo", 214, 60, (236, 226, 202), (224, 212, 186), (112, 66, 50), 142, 32, 2, 34),
    "hayase_s": ("walk_hayase", 214, 60, (98, 68, 54), (88, 60, 48), (104, 68, 52), 150, 34, 2, 34),
    "ganji_s": ("walk_ganji", 226, 60, (104, 108, 96), (94, 98, 86), (106, 74, 58), 150, 34, 2, 34),
    "migiwa_s": ("walk_migiwa", 214, 60, (104, 74, 54), (94, 66, 50), (70, 50, 44), 146, 32, 2, 34),
    "misago_s": ("npc_misago", 268, 108, (122, 94, 64), (112, 84, 58), (94, 66, 50), 158, 38, 1, 24),
}


def suwaru_hito(n):
    na, koshi, sage, momo, sune, kutsu, haba, f, futo, hiro = SUWARI[n]
    a = rd(na)
    if na in ("npc_touma", "npc_father"):
        a[172:, :44] = 0  # 提げた灯は、床に置いた
    return suwari(a, koshi, sage, momo, sune, kutsu, haba=haba, f=f, futo=futo, hiro=hiro)


def homura_z():
    "床にあぐらをかいたホムラ（槍は無し）。衣のすそで、ももがかくれる"
    b = np.asarray(Image.open("assets/mu_homura_n.webp").convert("RGBA")).astype(np.float32)
    a = hirogeru(b, 40)
    H, W = a.shape[:2]
    o = np.zeros_like(a)
    kasane(o, ashi(H, W, W / 2 + 4, 196, H - 66, HADA, HADA, (126, 82, 58), 46, 2))
    return kasane(o, orosu(a, 316, 62))


def kamome():
    "羽を広げた鴎（右へ飛ぶ）"
    k = Kami(120, 90)
    shiro, hai, kuro = (240, 244, 248), (158, 176, 196), (52, 58, 76)
    for p, q, w, c in [((60, 52), (30, 14), 15, hai), ((30, 14), (12, 12), 8, kuro), ((58, 54), (86, 58), 19, shiro), ((40, 56), (22, 62), 9, shiro), ((62, 50), (52, 8), 14, shiro), ((52, 8), (40, 2), 7, kuro)]:
        m = k.sen(p, q, w)
        k.nuru(m, c)
        k.nuru(m & ~np.roll(m, -3, 0), tuple(v * 0.86 for v in c))
        k.fuchi(m)
    m = k.sen((92, 55), (92, 55), 17)
    k.nuru(m, shiro)
    k.fuchi(m)
    k.nuru(k.sen((101, 57), (110, 60), 5), (236, 168, 62))
    k.nuru(k.sen((95, 53), (95, 53), 4), kuro)
    return k.dasu()


def shichirin():
    "魚をのせた七輪"
    k = Kami(120, 90)
    tsuchi = (176, 138, 104)
    m = (k.Y > 34) & (k.Y < 86) & (abs(k.X - 60) < 40 - (k.Y - 34) * 0.2)
    k.nuru(m, tsuchi)
    k.nuru(m & (k.X < 36), tuple(v * 1.18 for v in tsuchi))
    k.nuru(m & (k.X > 80), tuple(v * 0.72 for v in tsuchi))
    k.nuru(m & (abs(k.Y - 44) < 3), (120, 90, 70))
    k.fuchi(m)
    mado = (abs(k.X - 60) < 13) & (abs(k.Y - 70) < 7)
    k.nuru(mado, (255, 150, 60))
    k.nuru(mado & (abs(k.X - 60) < 6), (255, 214, 120))
    k.nuru((abs(k.X - 60) < 46) & (abs(k.Y - 32) < 3), (60, 60, 72))  # 網
    s = k.sen((38, 24), (78, 24), 13)
    k.nuru(s, (122, 146, 168))
    k.nuru(s & (k.Y > 25), (214, 220, 224))
    k.nuru(k.sen((56, 21), (68, 21), 4), (70, 52, 44))  # 焦げ
    k.fuchi(s)
    o = k.sen((84, 24), (96, 16), 5) | k.sen((84, 24), (96, 32), 5)
    k.nuru(o, (92, 112, 134))
    k.fuchi(o)
    return k.dasu()


def kai(tate):
    "使いこまれた櫂。tate＝立てかけた姿、でなければ、波打ちぎわに寝た姿"
    W, H = (64, 250) if tate else (250, 64)
    k = Kami(W, H)
    p = lambda u, v=0: (20 + 24 * (1 - u) + v, 10 + 230 * u) if tate else (10 + 230 * u, 24 + 18 * u + v)
    ki, aka, kage = (150, 122, 92), (190, 162, 126), (104, 82, 62)
    e = k.sen(p(0.0), p(0.7), 8)
    hira = k.sen(p(0.7), p(0.98), 21)
    for m in (e, hira):
        k.nuru(m, ki)
        k.nuru(m & ~np.roll(m, 2, 0), aka)
        k.nuru(m & ~np.roll(m, -2, 0), kage)
        k.fuchi(m)
    k.nuru(k.sen(p(0.12), p(0.24), 5), kage)  # 握る所の、へこみ
    for i in range(7):  # 柄の刻み
        k.nuru(k.sen(p(0.32 + i * 0.035, -3), p(0.32 + i * 0.035, 3), 2), (62, 46, 38))
    a = k.dasu()
    ys = np.where((a[..., 3] > 0).any(1))[0]
    return a[ys[0] : ys[-1] + 1]  # 上下の余白を切る（影が離れないように）


def hayase_k():
    "一番杭の頭に腰かけたハヤセ"
    s = suwaru_hito("hayase_s")
    p = np.asarray(Image.open("assets/obj_kui1.png").convert("RGBA").crop((0, 0, 56, 66)).resize((112, 132), Image.NEAREST)).astype(np.float32)
    H, W = s.shape[:2]
    o = np.zeros((H + 108, W, 4), np.float32)
    x = (W - 112) // 2
    o[H - 24 :, x : x + 112] = p
    ue = np.zeros_like(o)
    ue[:H] = s
    return kasane(o, ue)


def asakane():
    "朝の鐘の浜を、丘から見おろした眺め（1枚絵）"
    b = Image.open("assets/bg_kane_x_asa.jpg").convert("RGBA")
    for n, x, h, hidari in [("npc_kane", 1164, 132, False), ("mu_ganji_w", 1050, 136, False)]:
        im = Image.open(f"assets/{n}.png" if n.startswith("npc") else f"{sys.argv[1]}/{n}.png").convert("RGBA")
        im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
        k = Image.new("RGBA", b.size)
        k.paste((30, 34, 60, 90), (x - 40, 664, x + 40, 676))
        b = Image.alpha_composite(b, k)
        b.alpha_composite(im, (x - im.width // 2, 672 - h))
    return np.asarray(b.crop((300, 268, 1420, 898)).resize((1600, 900), Image.LANCZOS)).astype(np.float32)


def tebune3():
    "若い水先がこぎ、舳先に小さい影が座っている舟（左へ進む・遠くの影）"
    from kiri import tebune, norite

    a = tebune(1)
    ko = norite(np.zeros_like(a), "walk_homura", 232, 108, 58, 0.8, True)
    return kasane(ko, a)


if __name__ == "__main__":
    out = sys.argv[1]
    names = [x for x in sys.argv[2:] if not x.startswith("--")]
    os.makedirs(out, exist_ok=True)
    TSUKURU = {n: (lambda n=n: kigae(n)) for n in HITO}
    TSUKURU |= {n + "_s": (lambda n=n: waka_s(n)) for n in ("waka1", "waka2", "waka3", "waka4", "waka5")}
    TSUKURU |= {"hiwa_s": hiwa_s, "kagiban_s": kagiban_s, "hakari_s": hakari_s, "ishigashira_s": kashira_s, "ishigashira_w1": lambda: kashira_w(True), "ishigashira_w2": lambda: kashira_w(False), "iwa2_w1": lambda: kashira_w(True, "iwa2"), "iwa2_w2": lambda: kashira_w(False, "iwa2")}
    TSUKURU |= {"mukashi6_w1": lambda: kashira_w(True, "mukashi6"), "mukashi6_w2": lambda: kashira_w(False, "mukashi6"), "senzo_w1": lambda: senzo_w(True), "senzo_w2": lambda: senzo_w(False)}
    TSUKURU |= {n: (lambda p=p: ishi(p)) for n, p in SHIRUSHI.items()}
    TSUKURU |= {"homura_s": homura_s, "homura_sn": lambda: homura_s(False)[:, ::-1], "homura_n": homura_n, "obj_yari": yari, "tsugumi_s": tsugumi_s, "tsugumi_z": lambda: tsugumi_s(True), "obj_kishi": kishi, "kid_s": kid_s, "obj_hidoko": hidoko, "obj_tsutsumi": tsutsumi}
    TSUKURU |= {"obj_tsuchi": tsuchi, "ganji_t": ganji_t, "yumishi": yumishi, "obj_yumi": yumi_kake, "deshi_w1": lambda: deshi_w(True)[:, ::-1], "deshi_w2": lambda: deshi_w(False)[:, ::-1]}  # 右どなりの舟へ向く
    TSUKURU |= {f"obj_ura{i}": (lambda i=i: kobune_ura(i)) for i in (1, 2, 3)}
    TSUKURU |= {"obj_saku": saku, "obj_iwabune2": lambda: iwabune(True)}
    TSUKURU |= {"obj_iwabune": iwabune, "obj_kaname": lambda: kaname(3), "obj_kaname2": lambda: kaname(26), "obj_tsuru": tsuru, "obj_kaeshi": kaeshi}
    TSUKURU |= {n: (lambda n=n: suwaru_hito(n)) for n in SUWARI} | {"ganji_w": kuro_ganji, "hakari_kome": kome, "obj_kaitate": lambda: kai(True), "obj_kainagare": lambda: kai(False), "homura_z": homura_z, "kamome": kamome, "obj_shichirin": shichirin, "tebune3": tebune3, "hayase_k": hayase_k}
    for n, f in TSUKURU.items():
        if names and n not in names:
            continue
        im = Image.fromarray(np.clip(f(), 0, 255).astype(np.uint8), "RGBA")
        na = "mu_" + n.removeprefix("obj_")
        im.save(f"{out}/{na}.png")
        if "--write" in sys.argv:
            im.save(f"assets/{na}.webp", quality=92, alpha_quality=100, method=6)
