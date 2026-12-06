"""緑背景に並んだ絵 → 背景を透かして、1体ずつ PNG に切り出す。
使い方: python sheet.py 入力.jpg 出力フォルダ 名前1 名前2 ... [--h 高さ]
左から順に名前を付ける。名前を - にすると、その1体は捨てる。
"""
import sys
from collections import deque
from PIL import Image, ImageFilter

args = sys.argv[1:]
H = 420
if "--h" in args:
    i = args.index("--h")
    H = int(args[i + 1])
    del args[i : i + 2]
src, out, names = args[0], args[1], args[2:]
im = Image.open(src).convert("RGB")
w, h = im.size
px = im.load()


def greenish(p):
    r, g, b = p
    return g > 100 and g > r * 1.3 + 15 and g > b * 1.3 + 15


# 外周からつながった緑だけを背景とみなす（白ふちが中の緑を守る）
bg = Image.new("L", (w, h), 0)
bk = bg.load()
q = deque()
for x in range(w):
    q.append((x, 0))
    q.append((x, h - 1))
for y in range(h):
    q.append((0, y))
    q.append((w - 1, y))
while q:
    x, y = q.popleft()
    if x < 0 or y < 0 or x >= w or y >= h or bk[x, y]:
        continue
    if not greenish(px[x, y]):
        continue
    bk[x, y] = 255
    q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
# 囲まれた緑（腕と体のすき間など）は、はっきり緑の画素だけ消す
for y in range(h):
    for x in range(w):
        r, g, b = px[x, y]
        if not bk[x, y] and g > 150 and g > r * 1.8 and g > b * 1.8:
            bk[x, y] = 255
alpha = bg.point(lambda v: 255 - v).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
rgba = im.convert("RGBA")
rgba.putalpha(alpha)
# ふちに残った緑かぶりを抑える
p2 = rgba.load()
for y in range(h):
    for x in range(w):
        r, g, b, a = p2[x, y]
        if a and g > max(r, b) + 12:
            p2[x, y] = (r, max(r, b) + 12, b, a)
# つながった塊ごとに分ける（列で切ると、となりの提灯が重なったときに分かれない）
import numpy as np
from scipy import ndimage

a = np.array(alpha)
lab, n = ndimage.label(a > 40)
boxes = ndimage.find_objects(lab)
parts = []
for k, sl in enumerate(boxes, 1):
    area = int((lab[sl] == k).sum())
    parts.append({"k": [k], "area": area, "x0": sl[1].start, "x1": sl[1].stop, "y0": sl[0].start, "y1": sl[0].stop})
big = [q for q in parts if q["area"] > w * h * 0.002]
# 小さな切れはし（離れた光など）は、いちばん近い大きな塊にまとめる
for q in parts:
    if q in big or q["area"] < 30:
        continue
    cx = (q["x0"] + q["x1"]) / 2
    near = min(big, key=lambda g: max(g["x0"] - cx, cx - g["x1"], 0))
    if max(near["x0"] - cx, cx - near["x1"], 0) < w * 0.04:
        near["k"] += q["k"]
        for key, f in (("x0", min), ("y0", min), ("x1", max), ("y1", max)):
            near[key] = f(near[key], q[key])
big.sort(key=lambda g: g["x0"])
print("found", len(big), "sprites", [(g["x0"], g["x1"]) for g in big])
arr = np.array(rgba)
for g, name in zip(big, names):
    if name == "-":
        continue
    sub = arr[g["y0"] : g["y1"], g["x0"] : g["x1"]].copy()
    keep = np.isin(lab[g["y0"] : g["y1"], g["x0"] : g["x1"]], g["k"])
    keep = ndimage.binary_dilation(keep, iterations=2)
    sub[..., 3] = np.where(keep, sub[..., 3], 0)
    part = Image.fromarray(sub, "RGBA")
    hh = H if not name.endswith("~") else H
    part = part.resize((max(1, round(part.width * H / part.height)), H), Image.LANCZOS)
    part.save(out + "/" + name + ".png", optimize=True)
    print(name, part.size)
