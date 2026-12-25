# 船の絵を、置く場所の地面に合わせて作り直す。
#   dai＝船渠の船台の列に沿わせた船（アトサキ号・アシタ号）と、その下の影
#   hi ＝干上がった港の泥に、竜骨を沈めて立つ船
# 使い方: .venv/bin/python tools/fune.py 出力先 [--write]
import os, sys
import cv2
import numpy as np
from PIL import Image
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))


def load(n):
    # もとの絵（控え）を読み、切りぬいた時に残った白いふちを取る。帆の白は黄みがあるので残る
    a = np.asarray(Image.open(f"art-raw/moto-fune/{n}.png").convert("RGBA"), np.float32).copy()
    a[a[..., 3] < 40] = 0
    for _ in range(3):
        out = cv2.dilate((a[..., 3] == 0).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        r, g, b = a[..., 0], a[..., 1], a[..., 2]
        hi, lo = a[..., :3].max(-1), a[..., :3].min(-1)
        k = out & (a[..., 3] > 0) & (hi > 104) & (hi - lo < 46) & (b > r - 14)
        a[k] = 0
    # 縄のあいだなどに取り残された、小さな白い点
    r, b = a[..., 0], a[..., 2]
    k = (a[..., 3] > 0) & (a[..., :3].min(-1) > 150) & (b > r - 12)
    num, lab, st, _ = cv2.connectedComponentsWithStats(k.astype(np.uint8), connectivity=8)
    for i in range(1, num):
        if st[i, 4] < 26:
            a[lab == i] = 0
    k = (a[..., 3] > 0) & (a[..., :3].min(-1) > 158)
    num, lab, st, _ = cv2.connectedComponentsWithStats(k.astype(np.uint8), connectivity=8)
    for i in range(1, num):
        if st[i, 4] < 13:
            a[lab == i] = 0
    return a


def dot(a):
    # 2点ひと組のドットにそろえる（透けは、あるか無いかだけ）
    h, w = a.shape[0] // 2 * 2, a.shape[1] // 2 * 2
    a = a[:h, :w].reshape(h // 2, 2, w // 2, 2, 4)
    k = a[..., 3:4]
    m = k.mean((1, 3))[..., 0]
    c = (a[..., :3] * k).sum((1, 3)) / np.maximum(k.sum((1, 3)), 1)
    return c, m


# 船台（丸太を渡した台）の列は、手前の (712, 605) から奥の (1038, 450) へ並んでいる（絵の座標）。竜骨は、その上に乗る
DAI = ((712, 605), (1038, 450))
KEEL = lambda x: DAI[0][1] + (x - DAI[0][0]) * (DAI[1][1] - DAI[0][1]) / (DAI[1][0] - DAI[0][0])
BOX = (600, 120, 1200, 720)  # 切り出す四角。まんなかの x=900 が、印の所


def dai(name, tomo, saki, top, bottom):
    # tomo・saki＝船尾と船首の x、top・bottom＝帆柱の先と竜骨の y（元の絵の座標）
    a = load(name)
    x0, x1 = 652, 1078
    k0, k1 = 0.76, 0.53  # 手前と奥の大きさ
    src = np.float32([[tomo, bottom], [saki, bottom], [tomo, top], [saki, top]])
    h = bottom - top
    y0, y1 = KEEL(x0) + 3, KEEL(x1) + 3
    dst = np.float32([[x0, y0], [x1, y1], [x0, y0 - h * k0], [x1, y1 - h * k1]]) - np.float32(BOX[:2])
    W, H = BOX[2] - BOX[0], BOX[3] - BOX[1]
    pre = a.copy()
    pre[..., :3] *= pre[..., 3:4] / 255
    w = cv2.warpPerspective(pre, cv2.getPerspectiveTransform(src, dst), (W, H), flags=cv2.INTER_AREA)
    w[..., :3] = w[..., :3] / np.maximum(w[..., 3:4] / 255, 1e-3)
    c, m = dot(w)
    # 地面の影：台の足もとの線（手前 690・奥 505）に沿った、細長いかげ
    X, Y = np.meshgrid(np.arange(W // 2) * 2 + BOX[0], np.arange(H // 2) * 2 + BOX[1])
    t = np.clip((X - x0) / (x1 - x0), 0, 1)
    base = 700 + (X - 700) * (505 - 690) / (1038 - 712) - 6
    half = 29 - 15 * t
    # 船首と船尾は、まるくすぼまる
    u = np.clip(np.abs((X - 874) / 206.0), 0, 1)
    tip = np.sqrt(np.clip(1 - u**5, 0, 1))
    ara = np.random.default_rng(5).random(X.shape)
    out = np.zeros((H // 2, W // 2, 4), np.float32)
    for w2, al in ((1.0, 62), (0.72, 104)):
        d = np.abs(Y - base) / np.maximum(half * tip * w2, 0.1)
        out[(d < 1.06 - 0.16 * ara) & (u < 1)] = (30, 18, 26, al)
    s = m > 110
    out[s, :3], out[s, 3] = c[s], 255
    # 竜骨のすぐ上は、暗く
    X2 = X.astype(np.float32)
    low = np.array([KEEL(v) for v in range(BOX[0], BOX[2], 2)], np.float32)[None, :] - Y
    g = np.clip(1 - low / 44.0, 0, 1)[..., None] * 0.42
    out[s, :3] = (out[..., :3] * (1 - g))[s]
    return np.repeat(np.repeat(out, 2, 0), 2, 1)


HBOX = (2300, 220, 2860, 700)  # 干上がった港の、船を置く四角（絵の座標）


def hi():
    # 干上がった港。竜骨が泥に沈み、船首が少し上がって止まっている。泥は、背景の泥をそのまま使う
    X0, Y0, X1, Y1 = HBOX
    bg = np.asarray(Image.open("assets/bg_port_dusk.jpg").convert("RGB"), np.float32)[Y0:Y1, X0:X1]
    a = load("obj_atosaki")
    a[..., :3] *= a[..., 3:4] / 255
    M = cv2.getRotationMatrix2D((290, 512), 2.4, 360 / 520)
    M[:, 2] += (2552 - X0 - 290, 620 - Y0 - 512)
    p = cv2.warpAffine(a, M, (X1 - X0, Y1 - Y0), flags=cv2.INTER_AREA)
    p[..., :3] = p[..., :3] / np.maximum(p[..., 3:4] / 255, 1e-3)
    c, m = dot(p)
    h, w = m.shape
    doro, _ = dot(np.dstack([bg, np.full(bg.shape[:2], 255, np.float32)]))
    X, Y = np.meshgrid(np.arange(w) * 2 + X0, np.arange(h) * 2 + Y0)
    # 夕日の色。船尾のほうが、枯れ船のかげで少し暗い
    c = c * np.array([0.93, 0.76, 0.77]) * (0.86 + 0.16 * np.clip((X - 2380) / 330.0, 0, 1))[..., None]
    rng = np.random.default_rng(8)
    # 泥の線。船尾は深く、船首は浅い。段のある、でこぼこ
    line = np.zeros(w)
    x, v = 0, 0.0
    while x < w:
        n = int(rng.integers(3, 11))
        v = float(rng.integers(-3, 3)) * 2
        line[x : x + n] = v
        x += n
    px = np.arange(w) * 2 + X0
    line += 612 - np.interp(px, [2380, 2430, 2560, 2660, 2724], [4, 6, 2, 0, -4])
    # 船べりへ寄った泥の山
    for cx, hh, ww in ((2402, 15, 20), (2447, 6, 26), (2497, 11, 15), (2572, 13, 24), (2634, 7, 17), (2688, 9, 21)):
        line -= hh * np.exp(-(((px - cx) / ww) ** 2))
    ship = (m > 110) & (Y < line[None, :])
    out = np.zeros((h, w, 4), np.float32)
    # 影：竜骨の下は濃く、手前へ少しのびて消える
    base = 612.0
    ara = rng.random((h, w)) * 0.34  # ふちをドットで散らす
    for rx, ry, al in ((204, 25, 60), (184, 16, 108), (164, 9, 165)):
        k = ((X - 2556) / rx) ** 2 + ((Y - base - 2) / ry) ** 2 < 1.12 - ara
        out[k] = (18, 7, 16, al)
    out[ship, :3], out[ship, 3] = c[ship], 255
    # 船べりは、下ほど泥で汚れて暗い
    g = np.clip(1 - (line[None, :] - Y) / 58.0, 0, 1)[..., None] ** 1.3 * 0.62
    out[ship, :3] = (out[..., :3] * (1 - g) + np.array([46, 26, 34]) * g)[ship]
    k = ship & (Y >= line[None, :] - 4)
    out[k, :3] = (24, 10, 20)
    # 船べりへ寄せられた泥：背景の泥を持ちあげて重ね、上のふちを明るく
    for x in range(w):
        if not (2384 < px[x] < 2712) or m[:, x].max() < 110:
            continue
        y0 = int((line[x] - Y0) // 2)
        n = int(max(2, (616 + 3 * np.sin(px[x] * 0.07) - line[x]) // 2 + rng.integers(0, 2)))
        for q in range(n):
            if 0 <= y0 + q < h:
                out[y0 + q, x, :3] = doro[min(h - 1, y0 + q + 14), x] * (1.12 if q == 0 else 0.96 - 0.05 * q)
                out[y0 + q, x, 3] = 255
    return np.repeat(np.repeat(out, 2, 0), 2, 1)


if __name__ == "__main__":
    out, write = sys.argv[1], "--write" in sys.argv
    for n in ("obj_atosaki", "obj_ashita"):
        im = Image.fromarray(np.uint8(load(n)), "RGBA")
        im.save(os.path.join(out, n + ".png"))
        if write:
            im.save(f"assets/{n}.png", optimize=True)
    for n, f in (("obj_atosaki_dai", lambda: dai("obj_atosaki", 55, 580, 28, 514)), ("obj_ashita_dai", lambda: dai("obj_ashita", 62, 590, 18, 519)), ("obj_atosaki_hi", hi)):
        im = Image.fromarray(np.uint8(np.clip(f(), 0, 255)), "RGBA")
        im.save(os.path.join(out, n + ".png"))
        if write:
            im.save(f"assets/{n}.png", optimize=True)
        print(n, im.size)
