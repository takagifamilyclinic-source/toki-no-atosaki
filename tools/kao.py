#!/usr/bin/env python3
"""会話の窓に出す顔を作る（AIは使わない）。
もとの人物シート（art-raw）は 480×268 の点の絵を引きのばした物なので、1点ずつ取り出して、目・眉・口を点で描き足す。
使い方: .venv/bin/python tools/kao.py 確認.png [名前…]   … 表情を並べて見る
        .venv/bin/python tools/kao.py kaku                … assets/kao_<名>.webp と src/data/kao.js を書き出す
部品の書き方: (左の列, 上の行, [1行ずつの文字])。「.」は何も描かない。色は IRO
"""
import sys, os, importlib.util
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
P = 1376 / 480  # 1点の大きさ


def moto(name):
    """引きのばされた絵を、もとの点の絵に戻す"""
    a = np.asarray(Image.open(ROOT / "art-raw" / name).convert("RGB"))
    H, W, _ = a.shape
    w, h = round(W / P), round(H / P)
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


def tsukuru(q):
    """1人ぶん。返すのは (土台, {部品の名: 絵})"""
    x0, y0, x1, y1 = q["kiru"]
    c = nuku(moto(q["moto"])[y0:y1, x0:x1])
    hada = [tuple(int(v) for v in np.median(c[q["hada"][0]:q["hada"][1], max(0, x - 1):x + 2, :3].reshape(-1, 3), axis=0)) for x in range(c.shape[1])]
    dai = nuru(c.copy(), q["kesu_me"], hada=hada)
    for k in q["kesu"]:
        nuru(dai, k, hada=hada)
    # 目のまわりに残った、うすい色の点（もとの目のにじみ）を肌にもどす
    xa, ya, xb, yb = q["kiyome"]
    for y in range(ya, yb):
        for x in range(xa, xb):
            r, g, b = (int(v) for v in dai[y, x, :3])
            if (r * 3 + g * 6 + b) / 10 > 105:
                dai[y, x, :3] = hada[x]
    parts = {}
    for n, ps in q["bu"].items():
        a = np.zeros_like(c)
        for p in ps:
            if p[0] == "moto":  # もとの絵の、その範囲をそのまま（土台とちがう点だけ）
                _, xa, ya, xb, yb = p
                m = np.abs(c[ya:yb, xa:xb, :3].astype(int) - dai[ya:yb, xa:xb, :3].astype(int)).sum(2) > 14
                a[ya:yb, xa:xb][m] = c[ya:yb, xa:xb][m]
            else:
                nuru(a, p, {**IRO, **q.get("iro", {})}, hada)
        parts[n] = a
    return dai, parts


def awase(dai, parts, names):
    a = dai.copy()
    for n in names:
        p = parts[n]
        m = p[..., 3] > 0
        a[m] = p[m]
    return a


def kaku(hy):
    """部品を1枚のシートに並べて書き出す（1点＝1ピクセルのまま。大きくするのは描く時）"""
    import json
    COLS = 8
    hyou = {}
    for n, q in hy.HITO.items():
        dai, parts = tsukuru(q)
        names = ["dai"] + list(parts)
        h, w, _ = dai.shape
        o = Image.new("RGBA", (w * COLS, h * ((len(names) + COLS - 1) // COLS)))
        for i, a in enumerate([dai] + list(parts.values())):
            o.paste(Image.fromarray(a), ((i % COLS) * w, (i // COLS) * h))
        o.save(ROOT / "assets" / f"kao_{n}.webp", lossless=True, quality=100, method=6)
        hyou[n] = {"w": w, "h": h, "yoru": q.get("yoru", 0), "bu": {k: i for i, k in enumerate(names)}}
        print(n, o.size, (ROOT / "assets" / f"kao_{n}.webp").stat().st_size, "バイト")
    js = "// tools/kao.py が書き出す。手で直さない（直すのは tools/kao_hyou.py）\n"
    js += f"export const COLS = {COLS};\n// w・h＝1人ぶんの点の数、yoru＝左右へずらす点の数、bu＝部品の並び順\nexport const HITO = {{\n"
    js += "".join(f"  {n}: {{ w: {v['w']}, h: {v['h']}, yoru: {v['yoru']}, bu: {json.dumps(v['bu'])} }},\n" for n, v in hyou.items())
    js += "};\n// 表情＝[目, 眉, 口, 話す時の口]\nexport const KAO = {\n"
    js += "".join(f"  {k}: {json.dumps(list(v))},\n" for k, v in hy.KAO.items()) + "};\n"
    (ROOT / "src" / "data" / "kao.js").write_text(js, encoding="utf-8")


if __name__ == "__main__":
    sp = importlib.util.spec_from_file_location("kao_hyou", ROOT / "tools" / "kao_hyou.py")
    hy = importlib.util.module_from_spec(sp)
    sp.loader.exec_module(hy)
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
