#!/usr/bin/env python3
"""会話の窓に出す顔を作る（AIは使わない）。
もとの人物シート（art-raw）は、小さな点の絵を引きのばした物なので、1点ずつ取り出して、目・眉・口を点で描き足す。
点が粗い絵（nibai）は、輪郭をなめらかにしながら2倍に細かくしてから描く。左を向いた絵（hanten）は、裏返して右を向かせる。
使い方: .venv/bin/python tools/kao.py 確認.png [名前…]   … 表情を並べて見る
        .venv/bin/python tools/kao.py kaku [名前…]      … assets/kao_<名>.webp と src/data/kao.js を書き出す（名前を書くと、その人の絵だけ）
部品の書き方: (左の列, 上の行, [1行ずつの文字])。「.」は何も描かない。色は IRO
"""
import math, sys, importlib.util
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent


def moto(name, w=480):
    """引きのばされた絵を、もとの点の絵に戻す。w＝よこの点の数"""
    a = np.asarray(Image.open(ROOT / "art-raw" / name).convert("RGB"))
    H, W, _ = a.shape
    P = W / w  # 1点の大きさ
    h = round(H / P)
    o = np.zeros((h, w, 3), np.uint8)
    for j in range(h):
        y = int((j + 0.5) * P)
        for i in range(w):
            x = int((i + 0.5) * P)
            o[j, i] = np.median(a[max(0, y - 1):y + 2, max(0, x - 1):x + 2].reshape(-1, 3), axis=0)
    return o


def nuku(c):
    """緑の地と、白いふちを抜く。外から続いている所だけ（白目や白い線は残す）"""
    h, w, _ = c.shape
    v = c.astype(int)
    midori = (v[..., 1] > 130) & (v[..., 1] - np.maximum(v[..., 0], v[..., 2]) > 26)
    shiro = v.min(2) > 118
    soto = np.zeros((h, w), bool)
    q = [(y, x) for y in range(h) for x in range(w) if midori[y, x] and (y in (0, h - 1) or x in (0, w - 1))]
    for y, x in q:
        soto[y, x] = True
    while q:
        y, x = q.pop()
        for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= yy < h and 0 <= xx < w and not soto[yy, xx] and (midori[yy, xx] or shiro[yy, xx]):
                soto[yy, xx] = True
                q.append((yy, xx))
    # ふちに残った、灰色のにじみを直す：外に接していて、色みの無い明るい点は、すぐ内がわの線の色にする
    o = c.copy()
    for y in range(h):
        for x in range(w):
            if soto[y, x]:
                continue
            tonari = [(yy, xx) for yy in range(max(0, y - 1), min(h, y + 2)) for xx in range(max(0, x - 1), min(w, x + 2)) if (yy, xx) != (y, x)]
            if any(soto[p] for p in tonari):
                r, g, b = v[y, x]
                if (r * 3 + g * 6 + b) / 10 > 48 and max(r, g, b) - min(r, g, b) < 60:
                    o[y, x] = (35, 21, 39)
    return np.dstack([o, np.where(soto, 0, 255).astype(np.uint8)])


def nuku2(c, shiroi=3, tane=()):
    """nuku の、町の人用。白いふちは、緑から shiroi 点より奥へは抜かない（白い髪や、うすい色の肌を守る）。tane＝囲まれて残った白い所"""
    h, w, _ = c.shape
    v = c.astype(int)
    sa = v[..., 1] - np.maximum(v[..., 0], v[..., 2])
    soto = (v[..., 1] > 130) & (sa > 26) & ((sa > 90) | (v[..., 1] > 200))
    shiro = v.min(2) > 118
    kami = soto.copy()
    for i in range(shiroi + (8 if shiroi > 1 else 0)):  # 緑のまわりから、1点ずつ。まっ白な所だけは、もう少し奥まで
        n = np.zeros_like(kami)
        n[1:] |= kami[:-1]
        n[:-1] |= kami[1:]
        n[:, 1:] |= kami[:, :-1]
        n[:, :-1] |= kami[:, 1:]
        kami |= n & ((shiro | (sa > 12)) if i < shiroi else v.min(2) > 212)
    q = [(x + i, y + j) for x, y in tane for i in range(-2, 3) for j in range(-2, 3)]
    while q:
        x, y = q.pop()
        if 0 <= x < w and 0 <= y < h and not kami[y, x] and v[y, x].min() > 205:
            kami[y, x] = True
            q += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    o = c.copy()
    for y in range(h):
        for x in range(w):
            if kami[y, x]:
                continue
            tonari = kami[max(0, y - 1) : y + 2, max(0, x - 1) : x + 2].any()
            r, g, b = v[y, x]
            if tonari and (r * 3 + g * 6 + b) / 10 > 48 and max(r, g, b) - min(r, g, b) < 60:
                o[y, x] = (35, 21, 39)
            elif sa[y, x] > 6 and kami[max(0, y - 2) : y + 3, max(0, x - 2) : x + 3].any():
                o[y, x, 1] = max(r, b)  # 地の緑が、うつっている点
    return np.dstack([o, np.where(kami, 0, 255).astype(np.uint8)])


def kuzu(a, n=14):
    """はなれて残った、小さな点を消す"""
    h, w, _ = a.shape
    mita = a[..., 3] == 0
    for sy in range(h):
        for sx in range(w):
            if mita[sy, sx]:
                continue
            q, L = [(sy, sx)], []
            mita[sy, sx] = True
            while q:
                y, x = q.pop()
                L.append((y, x))
                for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                    if 0 <= yy < h and 0 <= xx < w and not mita[yy, xx]:
                        mita[yy, xx] = True
                        q.append((yy, xx))
            if len(L) < n:
                for p in L:
                    a[p] = 0


def nibai(a, thr=40):
    """点の絵を、ななめの線をなめらかにしながら2倍に細かくする（Scale2x。近い色は同じとみなす）"""
    v = a.astype(int)
    v[a[..., 3] == 0] = (0, 900, 0, 0)
    p = np.pad(v, ((1, 1), (1, 1), (0, 0)), mode="edge")
    E, B, H, D, F = p[1:-1, 1:-1], p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]
    onaji = lambda x, y: np.abs(x - y).sum(2) < thr
    ok = ~onaji(B, H) & ~onaji(D, F)
    o = np.zeros((a.shape[0] * 2, a.shape[1] * 2, 4), int)
    for yy, xx, c1, c2 in ((0, 0, D, B), (0, 1, B, F), (1, 0, D, H), (1, 1, H, F)):
        t = E.copy()
        m = ok & onaji(c1, c2)
        t[m] = c2[m]
        o[yy::2, xx::2] = t
    o[o[..., 3] == 0] = 0
    return np.clip(o, 0, 255).astype(np.uint8)


def kiridasu(q):
    """1人ぶんを切り出して、地とふちを抜く"""
    f = q["moto"]
    if isinstance(f, str):
        f = (f, 480)
    x0, y0, x1, y1 = q["kiru"]
    if f[0].endswith(".png"):  # ゲームで使っている絵から取る。(名, 1点が何ピクセルか, 点(0,0)の左のはし, 上のはし)
        a = np.asarray(Image.open(ROOT / "assets" / f[0]).convert("RGBA"))
        d, ox, oy = f[1:]
        c = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
        for y in range(y0, y1):
            for x in range(x0, x1):
                cx, cy = int((x + 0.5) * d + ox), int((y + 0.5) * d + oy)
                if 1 <= cx < a.shape[1] - 1 and 1 <= cy < a.shape[0] - 1:
                    p = a[cy - 1 : cy + 2, cx - 1 : cx + 2].reshape(-1, 4)
                    if (p[:, 3] > 128).sum() > 4:
                        c[y - y0, x - x0, :3] = np.median(p[p[:, 3] > 128][:, :3], axis=0)
                        c[y - y0, x - x0, 3] = 255
    else:
        a = np.pad(moto(*f), ((40, 90), (60, 60), (0, 0)), mode="edge")  # シートの外は、緑の地をのばす
        if "shiroi" in q:
            c = nuku2(a[y0 + 30 : y1 + 50, x0 + 50 : x1 + 70], q["shiroi"], [(x - x0 + 10, y - y0 + 10) for x, y in q.get("tane", [])])[10:-10, 10:-10]
        else:
            c = nuku(a[y0 + 40 : y1 + 40, x0 + 60 : x1 + 60])
    for poly in q.get("nozoku", []):  # いらない物（背中の武器など）を消す
        im = Image.new("L", (c.shape[1], c.shape[0]))
        from PIL import ImageDraw

        ImageDraw.Draw(im).polygon([(x - x0, y - y0) for x, y in poly], fill=255)
        kesu = (np.asarray(im) > 0) & (c[..., 3] > 0)
        c[kesu] = 0
        if "shiroi" in q:  # 切り口に、まわりと同じ暗い線を引く
            n = np.zeros_like(kesu)
            n[1:] |= kesu[:-1]
            n[:-1] |= kesu[1:]
            n[:, 1:] |= kesu[:, :-1]
            n[:, :-1] |= kesu[:, 1:]
            c[n & (c[..., 3] > 0), :3] = (35, 21, 39)
    if "shiroi" in q:
        c = c.copy()
        kuzu(c)
    if q.get("hanten"):
        c = c[:, ::-1].copy()
    if q.get("nibai"):
        c = nibai(c)
    return c


IRO = {
    "K": (35, 21, 39), "k": (72, 42, 46), "H": (62, 50, 47), "h": (88, 72, 64),
    "W": (242, 236, 226), "w": (176, 186, 184), "d": (196, 128, 94), ",": (222, 160, 122),
    "m": (164, 98, 72), "M": (112, 48, 44), "R": (92, 28, 36), "T": (198, 96, 88), "t": (246, 240, 230),
}


def nuru(a, part, iro=IRO, hada=None):
    x0, y0, rows = part
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch == ".":
                continue
            c = hada[x0 + i] if ch == "S" else iro[ch]
            a[y0 + j, x0 + i, :3] = c
            a[y0 + j, x0 + i, 3] = 255
    return a


def hadairo(c, y0, y1):
    """よこの位置ごとの肌の色。y0〜y1 の行から取る。鼻の影や髪など、肌から遠い色は使わない"""
    m = c[y0:y1]
    v = m[..., :3].astype(int)
    l = (v @ np.array([3, 6, 1])) / 10
    s0 = np.median(v[(m[..., 3] > 0) & (l > 105)], axis=0)
    ok = (m[..., 3] > 0) & (np.abs(v - s0).sum(2) < 54)
    o = []
    for x in range(c.shape[1]):
        p = v[:, max(0, x - 1):x + 2][ok[:, max(0, x - 1):x + 2]]
        o.append(tuple(int(k) for k in (np.median(p, axis=0) if len(p) else s0)))
    return o


def umeru(dai, masu):
    """masu の所を、まわりの肌の色からなめらかにうめる（町の人用）。線・髪・鼻の影など、肌から遠い色は使わない"""
    v = dai[..., :3].astype(float)
    l = v @ np.array([0.3, 0.6, 0.1])
    chikaku = masu.copy()  # うめる所から4点まで
    for _ in range(4):
        n = np.pad(chikaku, 1)
        chikaku = n[1:-1, 1:-1] | n[:-2, 1:-1] | n[2:, 1:-1] | n[1:-1, :-2] | n[1:-1, 2:]
    k = chikaku & ~masu & (dai[..., 3] > 0) & (l > 100) & (v[..., 0] > v[..., 1]) & (v[..., 1] > v[..., 2] - 6)
    s0 = np.median(v[k & (l >= np.median(l[k]))], axis=0)  # 明るいほうの半分の、まん中の色＝この人の肌
    hada = k & (np.abs(v - s0).sum(2) < 96)
    o = np.pad(np.where(hada[..., None], v, s0), ((1, 1), (1, 1), (0, 0)))
    w = np.pad((hada | masu).astype(float), 1)[..., None]
    naka = w[:-2, 1:-1] + w[2:, 1:-1] + w[1:-1, :-2] + w[1:-1, 2:]
    for _ in range(500):  # まわりの4点の平均に、少しずつ近づける
        n = o[:-2, 1:-1] * w[:-2, 1:-1] + o[2:, 1:-1] * w[2:, 1:-1] + o[1:-1, :-2] * w[1:-1, :-2] + o[1:-1, 2:] * w[1:-1, 2:]
        ok = masu & (naka[..., 0] > 0)
        o[1:-1, 1:-1][ok] = (n / np.maximum(naka, 1))[ok]
    dai[masu, :3] = np.clip(np.round(o[1:-1, 1:-1][masu]), 0, 255)


def tsukuru(q):
    """1人ぶん。返すのは (土台, {部品の名: 絵})"""
    if callable(q):
        q = q()
    c = kiridasu(q)
    if "naosu" in q:  # もとの絵そのものの直し
        q["naosu"](c)
    hada = hadairo(c, *q["hada"])
    dai = c.copy()
    if "kesu_me" in q:
        nuru(dai, q["kesu_me"], hada=hada)
    for k in q.get("kesu", []):
        if len(k) == 4:  # 四角（左, 上, 右, 下）を、肌でうめる
            nuru(dai, (k[0], k[1], ["S" * (k[2] - k[0])] * (k[3] - k[1])), hada=hada)
        else:
            nuru(dai, k, hada=hada)
    # 目のまわりに残った、うすい色の点（もとの目のにじみ）を肌にもどす
    ki = q.get("kiyome", [])
    for xa, ya, xb, yb in [ki] if isinstance(ki, tuple) else ki:
        for y in range(ya, yb):
            for x in range(xa, xb):
                r, g, b = (int(v) for v in dai[y, x, :3])
                if (r * 3 + g * 6 + b) / 10 > q.get("kiyome_l", 105):
                    dai[y, x, :3] = hada[x]
    soto = None
    if "shiroi" in q:  # 顔の輪郭と、その外には、部品を描かない。fuchi＝輪郭の線が太い人は、暗い点をもう何点ぶん守るか
        soto = c[..., 3] == 0
        kurai = (c[..., :3].astype(int) @ np.array([3, 6, 1])) < 400
        for i in range((2 if q.get("nibai") else 1) + q.get("fuchi", 0)):
            n = np.pad(soto, 1)
            n = n[1:-1, 1:-1] | n[:-2, 1:-1] | n[2:, 1:-1] | n[1:-1, :-2] | n[1:-1, 2:]
            soto = n if i < (2 if q.get("nibai") else 1) else soto | (n & kurai)
        dai[soto] = c[soto]
        masu = np.zeros_like(soto)
        for k in q.get("kesu", []):
            masu[max(0, k[1]) : k[3], max(0, k[0]) : k[2]] = True
        umeru(dai, masu & ~soto)
    parts = {}
    for n, ps in q["bu"].items():
        a = np.zeros_like(c)
        for p in ps:
            if callable(p):  # もとの目・眉から作る部品
                p(a, c, dai, hada, {**IRO, **q.get("iro", {})})
            elif p[0] == "moto":  # もとの絵の、その範囲をそのまま（土台とちがう点だけ）
                _, xa, ya, xb, yb = p
                m = np.abs(c[ya:yb, xa:xb, :3].astype(int) - dai[ya:yb, xa:xb, :3].astype(int)).sum(2) > 14
                a[ya:yb, xa:xb][m] = c[ya:yb, xa:xb][m]
            else:
                nuru(a, p, {**IRO, **q.get("iro", {})}, hada)
        if soto is not None:
            a[soto] = 0
        parts[n] = a
    q["boka"] = round(18 / q.get("ten", 2.6)) if q.get("bokasu") and (dai[:, -1, 3] > 0).any() else 0
    if q["boka"]:  # 肩が右のはしまで続いている人は、文字にかからないように、はしをうすくする
        n = q["boka"]
        for i in range(n):
            dai[:, -1 - i, 3] = (dai[:, -1 - i, 3] * ((i + 0.5) / n)).astype(np.uint8)
    return dai, parts


# ---- もとの目・眉・口の場所から、表情の部品を作る。手で描いた表（ナギ・サヨ）と同じ描き方を、計算でする
def nuri(a, x, y, c):
    if 0 <= y < a.shape[0] and 0 <= x < a.shape[1]:
        a[y, x, :3] = c
        a[y, x, 3] = 255


def me(kind, box, uchi, atsu=2, hitomi=None, maru=False, hoso=False):
    """目。box＝(左, 上, 右, 下)、uchi＝鼻がわ（"r" 右／"l" 左）、atsu＝まつげの太さ、hitomi＝見ひらいた時の瞳の(左, 右)、maru＝大きな目（見ひらいた時の瞳を丸くする）、hoso＝町の人の細い目（見ひらいた時に、左右の白目がつながって、めがねに見えないようにする）"""
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0

    def f(a, c, dai, hada, iro):
        for i in range(w):
            u = i / (w - 1)
            s = u if uchi == "r" else 1 - u  # 0＝目じり 1＝鼻がわ
            x = x0 + i
            yama = math.sin(math.pi * u)
            if kind == "tojiru":
                y = y0 + round(h * 0.6 + yama ** 0.7 * h * 0.18)
                nuri(a, x, y, iro["K"])
                if 0.08 < u < 0.92:
                    nuri(a, x, y - 1, iro["K"])
                continue
            if kind == "nikkori":
                y = y0 + round(h * 0.72 - yama ** 0.7 * h * 0.32)
                nuri(a, x, y, iro["K"])
                if 0.08 < u < 0.92:
                    nuri(a, x, y + 1, iro["K"])
                continue
            L = {
                "niramu": h * 0.06 + s * h * 0.34,
                "sageru": (1 - s) ** 1.2 * h * 0.36,
                "han": h * 0.5 - yama * 0.8,
                "fuseru": h * 0.42 - yama * 0.8,
            }[kind]
            L = round(L)
            for y in range(y0 + L, y1):
                if y < y0 + L + atsu:
                    nuri(a, x, y, iro["K"])
                elif np.abs(c[y, x, :3].astype(int) - dai[y, x, :3].astype(int)).sum() > 26:
                    nuri(a, x, y, c[y, x, :3])
            if kind == "fuseru" and 0.12 < u < 0.88:  # 上まぶたの、うすい線
                nuri(a, x, y0 - round(yama * 0.7), iro["d"])

    def hiraku(a, c, dai, hada, iro):
        cx, cy = (x0 + x1 - 1) / 2, (y0 + y1 - 1) / 2
        rx, ry = w / 2 + 0.2, h / 2 + 0.9
        if hoso:  # はばを、目じりがわへ寄せてせばめる
            n = max(3.4, min(rx - 0.7, 4.6))
            cx += (rx - 0.2 - n) * (-0.4 if uchi == "r" else 0.4)
            rx = n
        for y in range(y0 - 2, y1 + 2):
            for x in range(x0 - 1, x1 + 1):
                r = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
                if r <= 1:
                    ue = y - (cy - ry) < 2.2
                    nuri(a, x, y, iro["w"] if ue else iro["W"])
        for x in range(x0 - 1, x1 + 1):  # 上のまつげ
            r = 1 - ((x - cx) / (rx + 0.6)) ** 2
            if r > 0:
                y = round(cy - ry * math.sqrt(r))
                nuri(a, x, y, iro["K"])
        if maru:  # 瞳を丸くして、光を1つ入れる
            hx, hy = max(2.7, w * 0.32), max(3.6, h * 0.42)
            for y in range(y0 - 1, y1 + 2):
                for x in range(x0, x1):
                    r = (abs(x - cx) / hx) ** 2.4 + (abs(y - cy - 0.3) / hy) ** 2.4
                    if r <= 1:
                        nuri(a, x, y, iro["K"] if r > 0.6 or y < cy + 0.8 else iro["h"])
            nuri(a, math.floor(cx - hx * 0.3), round(cy - hy * 0.3), iro["W"])
            return
        if hoso:  # 瞳は白目のまん中に、たて長に。光を1つ入れる
            hx, hy = max(1.2, rx * 0.4), ry * 0.62
            for y in range(y0 - 1, y1 + 2):
                for x in range(x0, x1):
                    if abs(x - cx) <= hx and abs(y - cy - 0.2) <= hy:
                        nuri(a, x, y, iro["K"] if y < cy + 0.8 else iro["h"])
            nuri(a, math.ceil(cx - hx), math.ceil(cy + 0.2 - hy) + 1, iro["W"])
            return
        ha, hb = hitomi or (round(cx - w * 0.19), round(cx + w * 0.19))
        for y in range(round(cy - h * 0.24), round(cy + h * 0.34) + 1):
            for x in range(ha, hb + 1):
                nuri(a, x, y, iro["K"] if y < cy + h * 0.12 else iro["h"])

    return hiraku if kind == "hiraku" else f


def ten_me(kind, x0, x1, y0, y1, uchi):
    """点だけの目（両親など）。x0〜x1・y0〜y1＝もとの黒い点（右と下のはしは入らない）"""
    cx = (x0 + x1 - 1) / 2

    def f(a, c, dai, hada, iro):
        K = iro["K"]
        n = 5  # まぶたの線の、片がわの長さ
        for x in range(math.ceil(cx - n), math.floor(cx + n) + 1):
            u = (x - cx) / n
            s = min(1, max(0, (u + 1) / 2 if uchi == "r" else (1 - u) / 2))
            if kind == "tojiru":
                y = y1 - 2 - round(abs(u) ** 2 * 2.2)
                nuri(a, x, y, K)
                nuri(a, x, y - 1, K) if abs(u) < 0.75 else None
            elif kind == "nikkori":
                y = y0 + 2 + round(abs(u) ** 2 * 3)
                nuri(a, x, y, K)
                nuri(a, x, y + 1, K) if abs(u) < 0.75 else None
            elif kind in ("han", "fuseru"):
                y = y0 + (3 if kind == "han" else 4) + round(abs(u) ** 2 * 1.2)
                nuri(a, x, y, K)
                if kind == "fuseru" and abs(u) < 0.8:
                    nuri(a, x, y0 - 1 + round(abs(u) ** 2 * 1.4), iro["d"])
            elif kind == "niramu":
                y = y0 - 1 + round(s * 3.4)
                nuri(a, x, y, K)
                nuri(a, x, y + 1, K)
            elif kind == "sageru":
                y = y0 - 1 + round((1 - s) ** 1.3 * 4)
                nuri(a, x, y, K)
                nuri(a, x, y + 1, K) if s > 0.35 else None
        if kind in ("han", "fuseru", "niramu", "sageru"):
            ue = {"han": 4, "fuseru": 5, "niramu": 2, "sageru": 1}[kind]
            for y in range(y0 + ue, y1 - (1 if kind == "fuseru" else 0)):
                for x in range(x0, x1):
                    nuri(a, x, y, K)
        if kind == "hiraku":
            rx, ry = (x1 - x0) / 2 + 2.6, (y1 - y0) / 2 + 1.6
            cy = (y0 + y1 - 1) / 2
            for y in range(y0 - 3, y1 + 3):
                for x in range(x0 - 4, x1 + 4):
                    r = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
                    if r <= 1:
                        nuri(a, x, y, iro["w"] if y < cy - ry + 2 else iro["W"])
            for x in range(x0 - 4, x1 + 4):
                r = 1 - ((x - cx) / (rx + 0.5)) ** 2
                if r > 0:
                    nuri(a, x, round(cy - ry * math.sqrt(r)) - 1, K)
            for y in range(round(cy) - 2, round(cy) + 3):
                for x in range(x0, x1):
                    nuri(a, x, y, K)

    return f


def ma(kind, x0, x1, y, uchi, atsu=2, iro_="k", haba=1.0):
    """眉。x0〜x1（右のはしは入らない）、y＝もとの眉の中ほどの行、uchi＝鼻がわ、haba＝動く大きさ"""
    w = x1 - x0

    def f(a, c, dai, hada, iro):
        col = iro[iro_] if isinstance(iro_, str) else iro_
        for i in range(w):
            u = i / (w - 1)
            s = u if uchi == "r" else 1 - u
            yama = math.sin(math.pi * u)
            d = {
                "yuru": -1.0 - yama * 1.6,
                "komaru": 1.8 - s * 4.2,
                "ikaru": -1.6 + s * 4.0,
                "ageru": -3.0 - yama * 1.6,
            }[kind] * haba
            t = atsu if s > 0.14 else max(1, atsu - 1)
            top = round(y + d - (atsu - 1) / 2)
            for k in range(t):
                nuri(a, x0 + i, top + k, col)

    return f


def ku(cx, y, w):
    """口。cx＝まんなか、y＝口の線の行、w＝口のよこ幅。返すのは部品の表"""
    x = cx - w // 2
    n = w - 2
    b = w + 2  # 笑った口・さけぶ口は、少し広い
    m = b - 2
    k = max(2, n // 3)
    return {
        "ku_warau": [(x - 1, y - 1, ["M" + "." * m + "M", "." + "m" * 2 + "." * (m - 4) + "m" * 2 + ".", "..." + "m" * (b - 6) + "..."])],
        "ku_hanasu": [(cx - (n // 2 + 1), y - 1, ["M" * (n + 1) + ".", "M" + "R" * (n - 1) + "M.", "." + "M" + "T" * max(1, n - 3) + "M" + "."][:3])],
        "ku_warai_hanasu": [(x - 1, y - 2, ["M" * b, "M" + "t" * m + "M", "." + "M" + "R" * (m - 2) + "M" + ".", "." + "M" + "R" + "T" * (m - 4) + "R" + "M" + ".", "." * 2 + "M" * (b - 4) + "." * 2])],
        "ku_sakebu": [(x - 1, y - 3, [".." + "M" * (b - 4) + "..", "." + "M" + "t" * (m - 2) + "M" + ".", "M" + "R" * m + "M", "M" + "R" * m + "M", "M" + "R" * 2 + "T" * (m - 4) + "R" * 2 + "M", "." + "M" + "T" * (m - 2) + "M" + ".", ".." + "M" * (b - 4) + ".."])],
        "ku_he": [(x, y - 1, ["." + "m" * n + ".", "M" + "." * n + "M"])],
        "ku_he_hanasu": [(x, y - 1, ["." + "M" * n + ".", "M" + "R" * n + "M", "M" + "." + "M" * (n - 2) + "." + "M"])],
        "ku_kuishibaru": [(x - 1, y - 2, ["." + "M" * m + ".", "M" + ("ttM" * m)[:m] + "M", "M" * b, "M" + ("ttM" * m)[:m] + "M", "." + "M" * m + "."])],
        "ku_o": [(cx - 2, y - 2, [".MM.", "MRRM", "MRRM", "MRRM", ".MM."])],
    }


def awase(dai, parts, names):
    a = dai.copy()
    for n in names:
        p = parts[n]
        m = p[..., 3] > 0
        a[m] = p[m]
    return a


BUHIN = ["me_" + n for n in "futsu tojiru han nikkori hiraku fuseru niramu sageru".split()] + ["ma_" + n for n in "futsu yuru komaru ikaru ageru".split()] + ["ku_" + n for n in "futsu musubu warau hanasu warai_hanasu sakebu he he_hanasu kuishibaru o".split()]
COLS = 8


def hitori(n):
    """1人ぶんの部品を、1枚のシートに並べて書き出す（1点＝1ピクセルのまま。大きくするのは描く時）"""
    q = yomu().HITO[n]
    q = q() if callable(q) else q
    f = ROOT / "assets" / f"kao_{n}.webp"
    retsu = (len(BUHIN) + COLS) // COLS
    if DAKE and n not in DAKE and f.exists():  # 名を決めて書き出す時は、ほかの人は大きさだけ見る
        w, h = Image.open(f).size
        w, h = w // COLS, h // retsu
        a = np.asarray(Image.open(f).convert("RGBA"))[:h, w - 1, 3]
        return n, w, h, q.get("ten", 2.6), q.get("yoru", 0), f.stat().st_size, round(18 / q.get("ten", 2.6)) if q.get("bokasu") and a.any() else 0
    dai, parts = tsukuru(q)
    h, w, _ = dai.shape
    o = Image.new("RGBA", (w * COLS, h * retsu))
    for i, a in enumerate([dai] + [parts[b] for b in BUHIN]):
        o.paste(Image.fromarray(a), ((i % COLS) * w, (i // COLS) * h))
    o.save(f, lossless=True, quality=100, method=6)
    return n, w, h, q.get("ten", 2.6), q.get("yoru", 0), f.stat().st_size, q["boka"]


DAKE = []


def hajime(dake):
    DAKE[:] = dake


def kaku(hy):
    import json
    from concurrent.futures import ProcessPoolExecutor

    with ProcessPoolExecutor(12, initializer=hajime, initargs=(sys.argv[2:],)) as p:
        L = list(p.map(hitori, hy.HITO))
    print(len(L), "人", sum(v[5] for v in L), "バイト")
    js = "// tools/kao.py が書き出す。手で直さない（直すのは tools/kao_hyou.py）\n"
    js += f"export const COLS = {COLS};\n// 部品の並び順（どの人も同じ）\nexport const BU = {json.dumps(['dai'] + BUHIN)};\n"
    js += "// w・h＝1人ぶんの点の数、ten＝1点を画面の単位でいくつに描くか、yoru＝左右へずらす点の数、boka＝右のはしの、うすくした点の数\nexport const HITO = {\n"
    js += "".join(f"  {n}: {{ w: {w}, h: {h}, ten: {t}, yoru: {y}{f', boka: {b}' if b else ''} }},\n" for n, w, h, t, y, _, b in L)
    js += "};\n// 表情＝[目, 眉, 口, 話す時の口]。空の名＝ふつうの顔。台本のせりふの4つめに、この1字を書く\nexport const KAO = {\n"
    js += "".join(f"  {k or json.dumps('')}: {json.dumps(list(v))},\n" for k, v in hy.KAO.items()) + "};\n"
    (ROOT / "src" / "data" / "kao.js").write_text(js, encoding="utf-8")


def yomu():
    """顔の表（tools/kao_hyou.py）を読む"""
    if "kao_hyou" not in sys.modules:
        sys.modules.setdefault("kao", sys.modules[__name__])
        sp = importlib.util.spec_from_file_location("kao_hyou", ROOT / "tools" / "kao_hyou.py")
        sys.modules["kao_hyou"] = hy = importlib.util.module_from_spec(sp)
        sp.loader.exec_module(hy)
    return sys.modules["kao_hyou"]


if __name__ == "__main__":
    hy = yomu()
    if sys.argv[1] == "kaku":
        kaku(hy)
        sys.exit()
    out = sys.argv[1]
    who = sys.argv[2:] or list(hy.HITO)
    k = 4
    rows = []
    for n in who:
        dai, parts = tsukuru(hy.HITO[n])
        cells = []
        for e, (me, ma, ku, ku2) in hy.KAO.items():
            for kuchi in (ku, ku2):
                a = Image.fromarray(awase(dai, parts, [me, ma, kuchi]))
                a = a.resize((a.width * k, a.height * k), Image.NEAREST)
                b = Image.new("RGBA", a.size, (24, 34, 54, 255))
                b.alpha_composite(a)
                cells.append(b)
        w, h = cells[0].size
        o = Image.new("RGB", (w * 10, h * ((len(cells) + 9) // 10)))
        for i, b in enumerate(cells):
            o.paste(b.convert("RGB"), ((i % 10) * w, (i // 10) * h))
        rows.append(o)
    o = Image.new("RGB", (max(r.width for r in rows), sum(r.height for r in rows)))
    y = 0
    for r in rows:
        o.paste(r, (0, y))
        y += r.height
    o.save(out)
    print(out, o.size)
