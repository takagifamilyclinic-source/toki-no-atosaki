# 若い父と母、笑っている父の絵を、今ある父・母の絵から作る。
#   python tools/waka.py 出力先 [--write]
import os, sys
import cv2
import numpy as np
from PIL import Image

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
lum = lambda a: a @ np.array([0.3, 0.59, 0.11], np.float32)


def load(n):
    a = np.asarray(Image.open(f"assets/{n}.png").convert("RGBA")).astype(np.float32).copy()
    # 体のあいだに残った白（輪かくに囲まれた、まっ白な所）を抜く
    w = (a[..., :3].min(-1) > 236) & (a[..., 3] > 0)
    n_, lab, st, _ = cv2.connectedComponentsWithStats(w.astype(np.uint8), connectivity=4)
    clear = cv2.dilate((a[..., 3] < 40).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    for i in range(1, n_):
        k = lab == i
        if (k & clear).any():
            a[cv2.dilate(k.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & (a[..., :3].min(-1) > 150)] = 0
    return a


def ramp(y, cols):
    s = np.linspace(0, 1, len(cols))
    return np.stack([np.interp(y, s, [c[i] for c in cols]) for i in range(3)], -1).astype(np.float32)


def box(a, x0, y0, x1, y1, c):
    a[y0:y1, x0:x1, :3] = c


def skin(a, x0, y0, x1, y1, src):
    # となりの肌で、うめる
    c = a[src[1], src[0], :3].copy()
    r = a[y0:y1, x0:x1]
    r[..., :3] = c


INK = (26, 22, 40)


def smile(a):
    # 目を細めて、口のはしを上げる（点は3つひと組）
    s = (76, 82)
    skin(a, 70, 62, 79, 78, s)
    skin(a, 102, 62, 111, 78, s)
    for x0, y0 in ((69, 71), (72, 68), (75, 68), (78, 71)):
        box(a, x0, y0, x0 + 3, y0 + 3, INK)
    for x0, y0 in ((100, 71), (103, 68), (106, 68), (109, 71)):
        box(a, x0, y0, x0 + 3, y0 + 3, INK)
    skin(a, 80, 90, 99, 97, (88, 88))
    for x0, y0 in ((78, 88), (81, 91), (84, 94), (87, 94), (90, 94), (93, 94), (96, 91), (99, 88)):
        box(a, x0, y0, x0 + 3, y0 + 3, (124, 54, 50))
    return a


def father_w():
    return smile(load("npc_father"))


def touma():
    a = load("npc_father")
    H, W = a.shape[:2]
    X, Y = np.meshgrid(np.arange(W), np.arange(H))
    c = a[..., :3]
    R, G, B = c[..., 0], c[..., 1], c[..., 2]
    y = lum(c) / 255
    # 白髪を、黒くもどす
    g = (Y > 34) & (Y < 72) & (X < 60) & (np.abs(R - B) < 34) & (R < 210) & (y > 0.2)
    c[g] = ramp(np.clip(y * 1.1, 0, 1), [(38, 44, 56), (44, 51, 64), (52, 60, 74)])[g]
    # しわ・ほおの線・無精ひげの影
    skin(a, 78, 44, 106, 52, (92, 53))
    skin(a, 67, 84, 80, 98, (82, 86))
    skin(a, 101, 85, 113, 99, (98, 88))
    beard = (X > 50) & (X < 72) & (Y > 74) & (Y < 104) & (R > 150) & (G < 118) & (G > 70)
    c[beard] = (214, 134, 84)
    # 眉を細く
    for x0, x1 in ((64, 86), (99, 118)):
        r = a[60:63, x0:x1]
        r[..., :3] = np.where((r[..., 2:3] < 90), np.array([222, 142, 90], np.float32), r[..., :3])
    # 上着：洗いざらしの、うすい藍。ズボン：茶
    coat = (B > R * 1.15) & (B > 34) & (Y > 92) & (Y < 212) & ~((X < 32) & (Y > 168))
    c[coat] = ramp(np.clip(y * 2.35, 0, 1), [(18, 28, 44), (48, 86, 108), (88, 140, 158), (140, 190, 200)])[coat]
    leg = (Y > 206) & (y < 0.16) & (X > 34)
    inner = leg & (cv2.erode((a[..., 3] > 0).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0) & (Y < 236)
    c[inner] = (70, 54, 46)
    c[inner & ((X // 3) % 9 == 2)] = (58, 44, 40)
    a[..., :3] = c
    # 少し細身に
    b = cv2.resize(a, (int(W * 0.93), H), interpolation=cv2.INTER_NEAREST)
    return b


def seri():
    a = load("npc_mother")
    H, W = a.shape[:2]
    X, Y = np.meshgrid(np.arange(W), np.arange(H))
    c = a[..., :3]
    R, G, B = c[..., 0], c[..., 1], c[..., 2]
    y = lum(c) / 255
    skin(a, 54, 86, 66, 98, (70, 86))
    skin(a, 76, 88, 82, 94, (70, 86))
    red = (R > G * 1.6) & (R > B * 1.25) & (Y > 100) & (G < 66) & ~((X < 40) & (Y > 160)) & ~((X > 80) & (Y > 160) & (R > 150)) & ~((X > 42) & (X < 74) & (Y < 122))
    c[red] = ramp(np.clip(y * 2.6, 0, 1), [(24, 44, 48), (56, 104, 98), (104, 158, 138), (164, 204, 176)])[red]
    # 髪ひも（舫い紐の赤）
    for x0, y0, w, h in ((12, 72, 9, 6), (9, 69, 6, 6), (18, 78, 6, 6)):
        k = a[y0 : y0 + h, x0 : x0 + w]
        k[..., :3] = np.where(k[..., 3:] > 0, np.array([196, 60, 66], np.float32), k[..., :3])
    # ほおの赤み
    for x0 in (44, 92):
        r = a[82:88, x0 : x0 + 9]
        k = r[..., 0:1] > 200
        r[..., :3] = np.where(k, r[..., :3] * 0.6 + np.array([240, 140, 120]) * 0.4, r[..., :3])
    a[..., :3] = c
    return a


if __name__ == "__main__":
    out, write = sys.argv[1], "--write" in sys.argv
    W = Image.new("RGBA", (1500, 800), (70, 84, 110, 255))
    for i, (n, f) in enumerate((("npc_father_w", father_w), ("npc_touma", touma), ("npc_seri", seri))):
        im = Image.fromarray(np.clip(f(), 0, 255).astype(np.uint8))
        if write:
            im.save(f"assets/{n}.png", optimize=True)
        print(n, im.size)
        W.alpha_composite(im.resize((im.width * 3, im.height * 3), Image.NEAREST), (20 + i * 480, 10))
    W.convert("RGB").save(os.path.join(out, "waka.jpg"), quality=92)
