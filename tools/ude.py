# 石を割る一拍の絵：ガンジの腕（at_ganji のコマから切り出す）と、槌・のみ（1点ずつ置いて描く）。 python tools/ude.py
# できる絵＝assets/gt_ude.webp・gt_tsuchi.webp・gt_nomi.webp（src/beat.js が使う）
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
INK = (22, 17, 27, 255)


def outline(im, w=1):
    a = im.split()[3].point(lambda v: 255 if v > 110 else 0)
    big = Image.new("L", (im.width + 2 * w, im.height + 2 * w))
    big.paste(a, (w, w))
    fat = big.filter(ImageFilter.MaxFilter(2 * w + 1))
    out = Image.new("RGBA", big.size, (0, 0, 0, 0))
    out.paste(Image.new("RGBA", big.size, INK), (0, 0), fat)
    out.paste(im, (w, w), a)
    return out


# 腕：3こま目（振り上げの途中。ひじから握りこぶしまで、いちばんよく見える）
CELL = 460
ARM = [(173, 204), (172, 196), (177, 189), (183, 180), (190, 176), (198, 173), (204, 175), (210, 179), (216, 183), (218, 187), (226, 187), (236, 189), (245, 191), (248, 192), (254, 190), (260, 190), (270, 190), (274, 196), (278, 200), (288, 201), (290, 206), (287, 212), (284, 216), (283, 220), (278, 226), (268, 228), (262, 229), (255, 226), (251, 222), (244, 225), (238, 225), (220, 224), (208, 221), (198, 216), (189, 211), (181, 206)]
src = Image.open("assets/at_ganji.webp").convert("RGBA").crop((2 * CELL, 0, 3 * CELL, 390))
mask = Image.new("L", (src.width * 4, src.height * 4))
ImageDraw.Draw(mask).polygon([(x * 4, y * 4) for x, y in ARM], fill=255)
mask = mask.resize(src.size, Image.LANCZOS).point(lambda v: 255 if v > 128 else 0)
arm = Image.new("RGBA", src.size, (0, 0, 0, 0))
arm.paste(src, (0, 0), mask)
# 切り口のふち1点は、濃い肌色の線にする（もとの絵の、白くにじんだ点が残らないように）
m = np.asarray(mask) > 0
inner = np.asarray(mask.filter(ImageFilter.MinFilter(5))) > 0
q = np.asarray(arm).copy()
rim = m & ~inner
q[rim, :3] = np.minimum(q[rim, :3] * 0.42 + np.array([16, 6, 8]), 110).astype(np.uint8)
q[m, 3] = 255
arm = Image.fromarray(q)
arm = arm.crop((168, 168, 294, 234)).transpose(Image.FLIP_LEFT_RIGHT)  # 右から左へのびる腕にする
arm = outline(arm)
arm.save("assets/gt_ude.webp", lossless=True)

STEEL = [(38, 43, 56), (66, 76, 92), (104, 118, 134), (150, 165, 178), (206, 218, 224)]
WOOD = [(48, 28, 20), (92, 58, 38), (134, 90, 56), (168, 118, 74)]
WARM = [(120, 52, 44), (196, 104, 74), (240, 168, 120)]
rng = np.random.default_rng(3)


def grid(w, h):
    return np.zeros((h, w, 4), np.uint8)


def put(g, x, y, c):
    if 0 <= x < g.shape[1] and 0 <= y < g.shape[0]:
        g[y, x] = (*c, 255)


# 槌：頭は左を向いた面で打つ。左の面だけ、芯の火の色を受ける
HW, HH, LEN = 27, 17, 58
g = grid(HW, LEN)
for y in range(LEN):  # 柄
    if y < 3 or y > LEN - 2:
        continue
    for i, c in enumerate((0, 2, 3, 2, 1, 0)):
        put(g, HW // 2 - 3 + i, y, WOOD[max(0, c - (1 if rng.random() < 0.1 else 0))])
for y in range(3, 3 + HH):  # 頭
    for x in range(HW):
        v = y - 3
        if (x in (0, HW - 1)) and v in (0, HH - 1):
            continue
        tone = 3 if v < 3 else 2 if v < 8 else 1 if v < 13 else 0
        if v == 1 and 2 < x < HW - 3:
            tone = 4
        if abs(x - HW // 2) < 4 and v in (2, 3):
            tone = 1
        if rng.random() < 0.07:
            tone = max(0, tone - 1)
        c = STEEL[tone]
        if x < 3:
            c = WARM[2 if x == 1 and v < 12 else 1 if v < 14 else 0]
        elif x < 6:
            c = tuple(int(a * 0.62 + b * 0.38) for a, b in zip(c, WARM[1]))
        elif x > HW - 4:
            c = STEEL[max(0, tone - 1)]
        put(g, x, y, c)
for i in range(6):  # 頭から抜けた柄の先
    for v in range(3):
        put(g, HW // 2 - 3 + i, v, WOOD[3 if v == 0 else 2])
outline(Image.fromarray(g)).save("assets/gt_tsuchi.webp", lossless=True)

# のみ：上が打たれる頭、下が刃先
NW, NL = 11, 62
g = grid(NW, NL)
mid = NW // 2
for y in range(NL):
    half = 5 if y < 2 else 4 if y < 4 else 3
    left = NL - 1 - y
    if left < 13:
        half = max(0, round(3 * left / 13))
    for x in range(mid - half, mid + half + 1):
        u = (x - mid + half) / max(1, 2 * half)
        tone = 1 if u < 0.16 else 3 if u < 0.42 else 4 if u < 0.6 and y % 9 else 2 if u < 0.84 else 0
        c = STEEL[tone]
        if u < 0.34:
            c = tuple(int(a * 0.55 + b * 0.45) for a, b in zip(c, WARM[1]))
        if left < 13 and u >= 0.5:
            c = STEEL[4 if left % 4 else 3]
        put(g, x, y, c)
outline(Image.fromarray(g)).save("assets/gt_nomi.webp", lossless=True)
for n in ("ude", "tsuchi", "nomi"):
    im = Image.open(f"assets/gt_{n}.webp")
    print(n, im.size, os.path.getsize(f"assets/gt_{n}.webp"))
