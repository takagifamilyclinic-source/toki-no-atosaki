# 鐘の綱を握るツグミとハカリの立ち絵を、今ある絵から作る（綱そのものは src/kane.js が描く）。
#   python tools/tsuna.py 出力先 [--write]
import os, sys
import cv2
import numpy as np
from PIL import Image

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
K3 = np.ones((3, 3), np.uint8)
area = lambda s, p: cv2.fillPoly(np.zeros(s[:2], np.uint8), [np.array(p, np.int32)], 1) > 0


def fuchi(a, k, col=(12, 8, 14)):
    # 切り口に、ほかと同じ太さの輪かくを付ける
    m = a[..., 3] > 127
    e = m & ~(cv2.erode(m.astype(np.uint8), np.ones((k, k), np.uint8)) > 0)
    return m, e, col


def tsugumi():
    # 鈴を振り上げた3こま目から、鈴と鎖を取る。上げた手が綱を握る
    a = np.asarray(Image.open("assets/at_tsugumi.webp").convert("RGBA")).astype(np.float32)[0:450, 800:1200].copy()
    m = area(a.shape, [(248, 139), (274, 137), (280, 180), (280, 240), (250, 240), (230, 234), (217, 221), (222, 200), (232, 178), (244, 168)])
    m |= area(a.shape, [(197, 201), (232, 196), (232, 210), (197, 210)])
    a[m] = 0
    # こぶしの下のふち
    s = a[..., 3] > 127
    e = s & (cv2.dilate(m.astype(np.uint8), K3) > 0)
    a[e, :3] = (18, 10, 14)
    n, lab, st, _ = cv2.connectedComponentsWithStats((a[..., 3] > 20).astype(np.uint8), connectivity=8)
    a[lab != 1 + int(np.argmax(st[1:, 4]))] = 0
    return a[26:440, 54:278]


def hakari():
    # 手前の袖を写して、綱へ伸ばした腕にする。下ろしていた腕は消す
    a = np.asarray(Image.open("assets/npc_hakari.png").convert("RGBA")).astype(np.float32)
    H, W = a.shape[:2]
    P = 90  # 左に足す幅
    b = np.zeros((H, W + P, 4), np.float32)
    b[:, P:] = a
    arm = np.zeros_like(a)
    p = area(a.shape, [(92, 124), (106, 126), (114, 136), (121, 170), (129, 236), (127, 244), (118, 248), (117, 264), (108, 279), (92, 277), (89, 250), (86, 246), (86, 200), (86, 160), (88, 134)])
    arm[p] = a[p]
    arm = arm[:, ::-1]  # 左右に返す：肩は (W-1-98, 134)
    sx, sy = W - 1 - 98, 134
    M = cv2.getRotationMatrix2D((sx, sy), -122, 0.92)
    M[0, 2] += P + 40 - sx
    M[1, 2] += 142 - sy
    pre = arm.copy()
    pre[..., :3] *= pre[..., 3:] / 255
    r = cv2.warpAffine(pre, M, (W + P, H), flags=cv2.INTER_LINEAR)
    al = r[..., 3]
    r[..., :3] = r[..., :3] / np.maximum(al[..., None] / 255, 0.01)
    r[..., 3] = (al > 120) * 255
    # もとの左の袖と手
    q = area(b.shape, [(P + x, y) for x, y in [(29, 132), (22, 156), (14, 196), (5, 232), (8, 244), (8, 268), (24, 268), (25, 244), (31, 214), (33, 200), (31, 170), (32, 140)]])
    b[q] = 0
    s = b[..., 3] > 127
    e = s & (cv2.dilate(q.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
    b[e, :3] = (22, 16, 26)
    out = r.copy()
    k = b[..., 3] > 127
    out[k] = b[k]
    ys, xs = np.nonzero(out[..., 3] > 127)
    return out[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]


if __name__ == "__main__":
    out, write = sys.argv[1], "--write" in sys.argv
    os.makedirs(out, exist_ok=True)
    V = Image.new("RGBA", (1500, 1290), (90, 100, 110, 255))
    x = 10
    for n, f in (("npc_tsugumi_te", tsugumi), ("npc_hakari_te", hakari)):
        im = Image.fromarray(np.uint8(np.clip(f(), 0, 255)))
        print(n, im.size)
        if write:
            im.save(f"assets/{n}.png", optimize=True)
        V.alpha_composite(im.resize((im.width * 3, im.height * 3), Image.NEAREST), (x, 5))
        h = 102 if "tsugumi" in n else 132
        V.alpha_composite(im.resize((im.width * h // im.height, h), Image.LANCZOS), (1390, 100 if h == 102 else 300))
        x += im.width * 3 + 20
    V.convert("RGB").save(os.path.join(out, "tsuna.jpg"), quality=92)
