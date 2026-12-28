# 品物の絵を描く部品（AIの絵ではない）。形を大きく描き、丸みから明るさを出して、48×48 の点に落とす。
# 光は左上から。人物の絵と同じく、外がわに1点の黒いふち、部品の境に暗い線が入る。
import math

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

S = 48  # 1つの絵の、たてよこの点の数
K = 10  # 1点を、いくつに分けて描くか
N = S * K
YY, XX = (np.mgrid[0:N, 0:N] + 0.5) / K  # 点の単位の場所
FUCHI = (24, 18, 30)
L = np.array([-0.52, -0.62, 0.59])
L = L / np.linalg.norm(L)


def iro(*hs):
    return [tuple(int(h[i : i + 2], 16) for i in (0, 2, 4)) for h in hs]


# 材料の色。暗い → 明るい
MAT = {
    "hagane": iro("3a4256", "5c677c", "8a96aa", "b6c1cf", "dfe7ee", "ffffff"),
    "tetsu": iro("272a36", "3f4454", "5d6475", "838c9c", "adb6c2", "d8dee5"),
    "kuro": iro("16151c", "262630", "3a3b47", "555764", "7a7d8b"),
    "ki": iro("3a2218", "5b3824", "7f5332", "a37347", "c49a66", "dfc190"),
    "kuroki": iro("2a1a17", "432b22", "5f4030", "7d5940", "9c7857"),
    "shiroki": iro("6d5236", "937350", "b7966c", "d6ba8c", "efdcb2", "fbf0d2"),
    "nagareki": iro("4b4845", "6b6761", "8e897f", "b0aa9c", "cfc9b9", "e6e1d2"),
    "kawa": iro("2f1a14", "4e2c1e", "733f28", "985a36", "bb7c4e", "d9a374"),
    "asa": iro("6a553a", "917a54", "b59d72", "d2bd92", "e7d7b3", "f6ecd2"),
    "ho": iro("6b675f", "918c80", "b5b0a1", "d2cdbd", "e8e4d5", "f8f5ea"),
    "kin": iro("5a3312", "8a561c", "bd812b", "e3ae45", "f8d777", "fff3bd"),
    "dou": iro("43210f", "6d3a1a", "9a5a2a", "c38242", "e3ac68", "f8d9a2"),
    "seido": iro("2b2a1c", "4c4527", "746834", "9f9048", "c9bb6b", "ebe0a0"),
    "ai": iro("141b3a", "1f2d5c", "2d4684", "4168b0", "6b95d4", "a7c6ee"),
    "aka": iro("41101a", "6d1a22", "a02d2b", "cf4b38", "ea7a56", "f8b48c"),
    "murasaki": iro("23182e", "3a2849", "553c68", "755888", "9a7dac", "c4add0"),
    "midori": iro("142a1c", "20472a", "33693a", "50904b", "7db868", "b2dc96"),
    "kusa": iro("1c3320", "2f5530", "4a7a3e", "6f9f4f", "9bc36b", "cbe39b"),
    "aomidori": iro("0f2e34", "17494f", "23696c", "379089", "62b8a8", "a5dfce"),
    "mizu": iro("17325a", "25568c", "3d82bb", "67b0dc", "a2d8f0", "e4f8ff"),
    "tsuki": iro("38557c", "5c86ae", "8bb6d4", "b9dcec", "e0f5fa", "ffffff"),
    "shiro": iro("6f7688", "9aa2b2", "c0c7d2", "dce1e8", "f1f4f7", "ffffff"),
    "kai": iro("7a4a3c", "a5705a", "cc9c80", "e6c4a4", "f6e2c8", "fff8e8"),
    "sakana": iro("35424e", "52646f", "7b8d92", "a8b6b2", "d0d8cc", "f0f0e0"),
    "hoshi": iro("4a3120", "6f4c2e", "98703f", "c09a5c", "dcc08a", "f2e2b8"),
    "yaki": iro("2c1710", "4d2817", "7a4220", "a9652f", "d3934c", "efc283"),
    "kome": iro("8f8a88", "b9b4b0", "d9d5cf", "eeebe5", "fbfaf6", "ffffff"),
    "ame": iro("27507a", "4a80aa", "7db3cf", "b4dbe8", "e2f5f8", "ffffff"),
    "mitsu": iro("6b2f0c", "a05212", "d2801f", "f0ad3c", "fbd678", "fff4c4"),
    "ishi": iro("33333b", "50515a", "71737c", "969aa1", "bcc0c4", "dfe2e3"),
    "tsuchi": iro("3c2219", "613626", "8b5238", "b1744f", "d09c74", "e9c7a4"),
    "kami": iro("7d6a4c", "a38f69", "c5b288", "ddcda6", "efe4c6", "fbf5e0"),
    "honoo": iro("8e1d12", "cf3d17", "f27a1e", "fcb735", "fee883", "fffbdc"),
}


# ---- 形（大きく描いた、有る・無いの面）----
def nagomu(P, n=10, tojiru=True):
    """点の並びを、なめらかな線にする"""
    P = [np.array(p, float) for p in P]
    m = len(P)
    out = []
    for i in range(m if tojiru else m - 1):
        a, b, c, d = (P[(i + j) % m] if tojiru else P[min(max(i + j, 0), m - 1)] for j in (-1, 0, 1, 2))
        for k in range(n):
            t = k / n
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    if not tojiru:
        out.append(P[-1])
    return [tuple(p) for p in out]


def men(P, nameraka=False):
    im = Image.new("1", (N, N))
    if nameraka:
        P = nagomu(P)
    ImageDraw.Draw(im).polygon([(x * K, y * K) for x, y in P], fill=1)
    return np.array(im)


def maru(cx, cy, rx, ry=None, kaku=0):
    ry = ry or rx
    a = math.radians(kaku)
    u = (XX - cx) * math.cos(a) + (YY - cy) * math.sin(a)
    v = -(XX - cx) * math.sin(a) + (YY - cy) * math.cos(a)
    return (u / rx) ** 2 + (v / ry) ** 2 <= 1


def sen(P, w0, w1=None, nameraka=True):
    """太さの変わる線。w0＝始まりの太さ、w1＝終わりの太さ"""
    w1 = w0 if w1 is None else w1
    Q = nagomu(P, 24, False) if nameraka and len(P) > 2 else [tuple(np.array(P[i]) + (np.array(P[i + 1]) - np.array(P[i])) * k / 24) for i in range(len(P) - 1) for k in range(24)] + [P[-1]]
    im = Image.new("1", (N, N))
    g = ImageDraw.Draw(im)
    for i, (x, y) in enumerate(Q):
        r = (w0 + (w1 - w0) * i / (len(Q) - 1)) / 2 * K
        g.ellipse((x * K - r, y * K - r, x * K + r, y * K + r), fill=1)
        if i:
            g.line((Q[i - 1][0] * K, Q[i - 1][1] * K, x * K, y * K), fill=1, width=max(1, int(2 * r)))
    return np.array(im)


def wa(cx, cy, rx, ry, w, kaku=0):
    return maru(cx, cy, rx + w / 2, ry + w / 2, kaku) & ~maru(cx, cy, rx - w / 2, ry - w / 2, kaku)


class Muki:
    """かたむけた物を描くための、置き場所。u＝長い向き、v＝横（右手がわが＋）"""

    def __init__(s, x, y, kaku, bai=1.0):
        s.x, s.y, s.b = x, y, bai
        s.c, s.s = math.cos(math.radians(kaku)), math.sin(math.radians(kaku))

    def __call__(s, *P):
        return [(s.x + s.b * (u * s.c - v * s.s), s.y + s.b * (u * s.s + v * s.c)) for u, v in P]


# ---- 1つの絵 ----
class E:
    def __init__(s):
        s.B = []

    def oku(s, M, mat, marumi=None, hikari=0.0, sen=True, moyou=None, hira=None, muki=None, kage=None):
        """部品を1つ、上に重ねる。marumi＝ふちの丸みの深さ（点。None＝まんなかまで丸い）、hikari＝明るさを足す、
        sen＝下の部品との境に暗い線を入れる、moyou(x, y)→段のずれ、hira＝0〜1（丸みを付けず、この明るさでぬる）、
        muki＝(x, y) 面の向き（平らな面の明るさを、向きで決める）、kage＝下の部品に落とす影の点"""
        if M.any():
            s.B.append(dict(M=M, mat=MAT[mat] if isinstance(mat, str) else mat, marumi=marumi, hikari=hikari, sen=sen, moyou=moyou, hira=hira, muki=muki, kage=kage))
        return s

    def akarusa(s, b):
        M = b["M"]
        if b["hira"] is not None:
            return np.full((N, N), float(b["hira"]))
        if b["muki"] is not None:
            n = np.array([b["muki"][0], b["muki"][1], 1.0])
            return np.full((N, N), float(np.clip(n @ L / np.linalg.norm(n), 0, 1)) + b["hikari"])
        d = nd.distance_transform_edt(np.pad(M, 1))[1:-1, 1:-1] / K
        R = b["marumi"] or max(1.0, d.max())
        q = np.clip(d / R, 0, 1)
        h = np.sqrt(1 - (1 - q) ** 2) * R
        h = nd.gaussian_filter(np.where(M, h, 0), K * 0.45)
        gy, gx = np.gradient(h, 1 / K)
        z = np.sqrt(gx**2 + gy**2 + 1)
        return np.clip((-gx * L[0] - gy * L[1] + L[2]) / z, 0, 1) * 0.98 + b["hikari"]

    def ten(s):
        """48×48 の点にする"""
        # いちばん上の部品の番号
        ban = np.full((N, N), -1)
        for i, b in enumerate(s.B):
            ban[b["M"]] = i
        m = len(s.B)
        kazu = np.stack([(ban == i).reshape(S, K, S, K).sum((1, 3)) for i in range(-1, m)])  # 点ごとの、部品の広さ
        nashi = kazu[0] > K * K * 0.5
        kore = np.where(nashi, -1, kazu[1:].argmax(0))
        out = np.zeros((S, S, 4), np.uint8)
        dan = np.zeros((S, S), int)
        for i, b in enumerate(s.B):
            T = kore == i
            if not T.any():
                continue
            a = s.akarusa(b)
            w = ban == i
            c = np.where(w, a, 0).reshape(S, K, S, K).sum((1, 3)) / np.maximum(1, w.reshape(S, K, S, K).sum((1, 3)))
            r = len(b["mat"])
            d = np.floor(np.clip(c, 0, 0.999) * r).astype(int)
            if b["moyou"]:
                y, x = np.mgrid[0:S, 0:S]
                d = d + np.vectorize(b["moyou"])(x, y)
            dan[T] = np.clip(d, 0, r - 1)[T]
        # 部品の境：下になっているほうを暗く
        kura = np.zeros((S, S), int)
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            t = np.roll(kore, (dy, dx), (0, 1))
            for i, b in enumerate(s.B):
                if b["sen"]:
                    kura |= (t == i) & (kore < i) & (kore >= 0)
        for i, b in enumerate(s.B):
            for y, x in zip(*np.where(kore == i)):
                k = dan[y, x]
                c = b["mat"][0] if kura[y, x] else b["mat"][k]
                if kura[y, x]:
                    c = tuple(int(v * 0.72) for v in c)
                out[y, x] = (*c, 255)
        # 外がわの黒いふち
        ari = kore >= 0
        soto = nd.binary_dilation(ari, [[0, 1, 0], [1, 1, 1], [0, 1, 0]]) & ~ari
        out[soto] = (*FUCHI, 255)
        return out


def narabe(D, retsu):
    """絵を、横 retsu 枚ずつ並べた1枚にする"""
    n = len(D)
    g = -(-n // retsu)
    im = np.zeros((g * S, retsu * S, 4), np.uint8)
    for i, d in enumerate(D):
        y, x = divmod(i, retsu)
        im[y * S : y * S + S, x * S : x * S + S] = d
    return Image.fromarray(im)
