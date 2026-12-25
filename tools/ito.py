# しまいの浜の父（両手に糸を巻いて、はだし）と、声のする貝を、今ある絵から作る。
#   python tools/ito.py 出力先 [--write]
import os, sys
import numpy as np
from PIL import Image

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
OUT = sys.argv[1]


def chichi():
    # いつもの父の絵は、ランプと上着のすきまに白が残っていた。笑った顔の絵（抜けている）の形に合わせる
    a = np.asarray(Image.open("assets/npc_father.png").convert("RGBA")).copy()
    w = np.asarray(Image.open("assets/npc_father_w.png").convert("RGBA"))
    white = (a[..., 3] > 0) & (a[..., :3].min(-1) > 226)
    white &= (w[..., 3] < 90) | (w[..., :3].min(-1) < 226)
    Y, X = np.mgrid[: a.shape[0], : a.shape[1]]
    gap = white & (Y > 150)
    a[gap, 3] = 0
    a[white & ~gap & (w[..., 3] < 90), 3] = 0
    return a


def ito(a, maku=True):
    b = a.copy()
    Y, X = np.mgrid[: b.shape[0], : b.shape[1]]
    b[(Y >= 173) & (X < 34)] = 0  # ランプを置いてきた
    b[(Y >= 170) & (X < 7)] = 0
    # はだし：靴の色を、足の色に
    kutsu = (Y >= 236) & (b[..., 3] > 0)
    b[kutsu, :3] = (196, 118, 78)
    b[kutsu & (Y >= 242), :3] = (128, 70, 52)
    b[(Y >= 230) & (Y < 236) & (b[..., 3] > 0), :3] = (30, 32, 52)
    # 両手に巻いた白い糸
    te = [(8, 26, 158, 173), (121, 135, 178, 196)]
    for x0, x1, y0, y1 in te if maku else []:
        for i, y in enumerate(range(y0, y1, 4)):
            for x in range(x0, x1):
                yy = y + (x - x0) // 6
                if yy < b.shape[0] and b[yy, x, 3] > 200:
                    b[yy : yy + 2, x, :3] = (246, 250, 255) if (x + i) % 9 else (190, 206, 232)
    # 手の輪かく（ランプを消した所）
    solid = b[..., 3] > 120
    ring = solid.copy()
    for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2)):
        ring |= np.roll(solid, (dy, dx), (0, 1))
    ring &= ~solid & (Y > 154) & (Y < 200) & ((X < 34) | (X > 116))
    b[ring] = (24, 20, 36, 255)
    # 手首に、からまった青い紐
    for x in range(13, 30):
        y = 152 + (x - 13) // 5
        if b[y, x, 3] > 200:
            b[y : y + 2, x, :3] = (92, 164, 240)
    return b


def kai(flip=False):
    # 巻貝。4倍で描いて縮める。色の無い浜で、口の中だけ、ほんのり赤い
    import cv2

    k, W, H = 6, 27, 20
    c = np.zeros((H * k, W * k, 3), np.float32)
    m = np.zeros((H * k, W * k), np.uint8)
    whorl = [(9.6, 12.2, 7.6, 6.4), (14.6, 10.0, 5.4, 4.9), (18.2, 8.2, 3.8, 3.6), (20.9, 6.8, 2.6, 2.6), (22.9, 5.7, 1.7, 1.7), (24.3, 4.9, 1.0, 1.0)]
    for i, (x, y, rx, ry) in reversed(list(enumerate(whorl))):
        t = np.zeros_like(m)
        cv2.ellipse(t, (int(x * k), int(y * k)), (int(rx * k), int(ry * k)), -28, 0, 360, 1, -1)
        yy, xx = np.mgrid[: H * k, : W * k]
        u = ((xx / k - x) * -0.45 + (yy / k - y) * 0.9) / ry
        base = np.array((250, 244, 232), np.float32) * (1 - np.clip(0.30 * (u + 0.25), 0, 0.42))[..., None]
        band = np.sin((xx * 0.88 - yy * 0.47) / k * 2.3) > 0.6
        base = np.where(band[..., None], base * np.array((0.84, 0.74, 0.72), np.float32), base)
        c[t > 0] = base[t > 0]
        m |= t
        e = cv2.dilate(t, np.ones((3, 3), np.uint8)) - cv2.erode(t, np.ones((5, 5), np.uint8))
        c[(e > 0) & (t > 0)] *= 0.72
    cv2.ellipse(c, (int(6.6 * k), int(14.0 * k)), (int(4.6 * k), int(2.7 * k)), -32, 0, 360, (206, 146, 138), -1)
    cv2.ellipse(c, (int(6.9 * k), int(14.5 * k)), (int(3.2 * k), int(1.6 * k)), -32, 0, 360, (126, 74, 84), -1)
    c = cv2.resize(c, (W, H), interpolation=cv2.INTER_AREA)
    m = cv2.resize(m.astype(np.float32), (W, H), interpolation=cv2.INTER_AREA) > 0.45
    pad = np.zeros((H + 2, W + 2), bool)
    pad[1:-1, 1:-1] = m
    out = np.zeros((H + 2, W + 2, 4), np.uint8)
    out[1:-1, 1:-1, :3] = np.clip(c, 0, 255)
    ring = pad.copy()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ring |= np.roll(pad, (dy, dx), (0, 1))
    out[ring & ~pad] = (52, 48, 70, 255)
    out[pad, 3] = 255
    out = out.repeat(4, 0).repeat(4, 1)
    return out[:, ::-1] if flip else out


a = chichi()
hiku = ito(a)
hiku[-18:] = a[-18:]  # 引きずられる時は、まだ靴をはいている
todo = {"npc_father": a, "npc_father_ito": ito(a), "npc_father_te": ito(a, False), "npc_father_hiku": hiku, "obj_kai": kai(), "obj_kai2": kai(True)}
os.makedirs(OUT, exist_ok=True)
for n, v in todo.items():
    Image.fromarray(v).save(f"{OUT}/{n}.png")
    if "--write" in sys.argv:
        Image.fromarray(v).save(f"assets/{n}.png", optimize=True)
W = 40 + sum(v.shape[1] * 3 + 20 for v in todo.values())
o = Image.new("RGB", (W, 780), (120, 130, 150))
x = 20
for v in todo.values():
    i = Image.fromarray(v).resize((v.shape[1] * 3, v.shape[0] * 3), 0)
    o.paste(i, (x, 10), i)
    x += i.width + 20
o.save(f"{OUT}/see.jpg", quality=92)
