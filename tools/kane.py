# 鐘撞きの女（20年前・いま）の絵を、今ある絵（売り子）から作る。AIの絵が届いたら差しかえる。
#   python tools/kane.py 出力先 [--write]
import os, sys
import cv2
import numpy as np
from PIL import Image

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
lum = lambda a: a @ np.array([0.3, 0.59, 0.11], np.float32)
BODY = [(105, 6), (120, 4), (150, 6), (168, 30), (173, 52), (166, 74), (160, 90), (150, 102), (152, 112), (160, 122), (166, 118), (166, 106), (172, 101), (184, 101), (191, 108), (189, 122), (185, 142), (176, 154), (158, 157), (154, 158), (162, 178), (170, 205), (173, 246), (177, 250), (177, 264), (166, 276), (150, 281), (166, 284), (168, 290), (150, 292), (134, 284), (108, 282), (108, 296), (88, 294), (87, 280), (64, 268), (62, 250), (70, 214), (82, 208), (78, 196), (74, 176), (68, 160), (72, 132), (82, 112), (78, 106), (74, 98), (90, 88), (66, 58), (70, 48), (86, 20)]


def ramp(y, cols, stops=(0, 0.3, 0.62, 1.0)):
    return np.stack([np.interp(y, stops, [c[i] for c in cols]) for i in range(3)], -1).astype(np.float32)


# 綱を握って上げている腕（ひじから先）
UDE = [(161, 124), (166, 125), (165, 112), (167, 102), (178, 99), (190, 103), (195, 112), (192, 122), (187, 124), (185, 138), (180, 150), (172, 153), (166, 149), (163, 141), (161, 131)]
# 桃色の肩掛け（8章の文に合わせる）
KATA = [(104, 98), (96, 106), (84, 110), (75, 122), (70, 140), (78, 146), (92, 141), (106, 143), (120, 149), (134, 153), (146, 147), (156, 139), (164, 128), (158, 116), (147, 109), (142, 108), (135, 127), (124, 113), (112, 100)]


def make(old, rope=True, hide=False, oro=False):
    # oro：手を下ろす（鐘から離れた所で使う）
    # rope=False：綱なし・切り詰めない／hide：綱を描かないが、綱のある絵と同じ大きさに切る（鐘の浜で、背景の綱を握る）
    a = np.asarray(Image.open("assets/npc_uriko.png").convert("RGBA")).astype(np.float32)
    H, W = a.shape[:2]
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.array(BODY, np.int32)], 1)
    c = a[..., :3].copy()
    solid = (a[..., 3] > 120) & (m > 0)
    white = (c.min(-1) > 226)
    solid &= ~white
    # 天秤棒（首のうしろに残る分）と、左の籠の端
    R, G, B = c[..., 0], c[..., 1], c[..., 2]
    X, Y = np.meshgrid(np.arange(W), np.arange(H))
    y = lum(c) / 255
    pole = ((Y > 88) & (Y < 122) & (X < 100) & (R > G * 1.12)) | ((X > 142) & (X < 168) & (Y > 98) & (Y < 122) & (R > G * 1.12) & (y < 0.42))
    solid &= ~pole
    solid = cv2.morphologyEx(solid.astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)) > 0
    # 白い残りを、外がわから削る（2回）
    pale = (y > 0.62) & ((c.max(-1) - c.min(-1)) < 46)
    for _ in range(3):
        ring = solid & (cv2.dilate((~solid).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0)
        solid &= ~(ring & pale)
    n, lab, st, _ = cv2.connectedComponentsWithStats(solid.astype(np.uint8), connectivity=4)
    solid = lab == (1 + np.argmax(st[1:, cv2.CC_STAT_AREA]))
    # 色分け
    green = (G >= R * 1.0) & (G > B * 0.98) & (y > 0.13)
    teal = (B > R * 1.12) & (B >= G * 0.98) & (y > 0.1)
    area = lambda p: cv2.fillPoly(np.zeros((H, W), np.uint8), [np.array(p, np.int32)], 1) > 0
    scarf = area([(60, 58), (68, 46), (84, 18), (104, 2), (152, 2), (170, 30), (168, 38), (150, 24), (130, 23), (112, 32), (100, 46), (93, 64), (94, 82), (101, 92), (104, 102), (84, 106), (72, 104), (76, 92), (86, 86)]) & ~((R > G * 1.14) & (y < 0.5) & (X > 92))
    top = (green | teal) & ~scarf & (Y > 98) & (Y < 172)
    skirt = (teal | green) & (Y >= 172) & ((X < 100) | (Y > 236)) | (area([(60, 212), (80, 206), (82, 244), (62, 250)]) & (R > G))
    hair = (Y < 104) & ~scarf & (R < 152) & (y < 0.56) & ~area([(111, 55), (160, 50), (161, 88), (150, 100), (118, 98), (108, 84)])
    hair &= ~((X > 104) & (Y > 90))
    hair &= ~((X > 90) & (X < 110) & (Y > 62) & (Y < 86) & (R > 110))
    if old:
        SC = ((40, 38, 50), (96, 88, 104), (168, 158, 166), (214, 206, 206))
        TP = ((26, 24, 36), (62, 58, 76), (104, 98, 120), (150, 144, 164))
        SK = ((26, 20, 26), (66, 48, 50), (104, 78, 74), (142, 114, 104))
        HR = ((36, 34, 42), (96, 94, 102), (160, 158, 164), (208, 206, 210))
    else:
        SC = ((58, 50, 64), (140, 126, 132), (214, 204, 196), (250, 244, 232))
        TP = ((20, 24, 46), (40, 56, 104), (66, 92, 152), (112, 142, 196))
        SK = ((36, 16, 20), (92, 44, 40), (148, 78, 60), (190, 116, 86))
        HR = ((16, 14, 24), (34, 30, 44), (62, 56, 74), (96, 88, 108))
    for k, cols, g in ((scarf, SC, 1.5), (top, TP, 1.5), (skirt, SK, 1.75), (hair, HR, 2.3)):
        c[k] = ramp(np.clip(y * g, 0, 1), cols)[k]
    if old:
        k = (cv2.morphologyEx(top.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) > 0) & area(KATA) & solid & ~((R > G * 1.16) & (R > B * 1.2))
        c[k] = ramp(np.clip(y * 1.62, 0, 1), ((104, 48, 66), (186, 104, 122), (236, 158, 168), (255, 208, 208)))[k]
        low = k & ~np.roll(k, -1, 0) & (Y > 120)  # すそ（濃い筋と、ふさ）
        for yy, xx in zip(*np.nonzero(low)):
            c[yy - 1 : yy + 1, xx] = (138, 68, 88)
            if xx % 4 < 2 and solid[min(H - 1, yy + 5), xx]:
                c[yy + 1 : yy + 5, xx] = (222, 140, 152)
    # 手ぬぐいの、しぼりの点
    for x0, y0 in ((92, 30), (108, 20), (126, 14), (84, 48), (100, 44), (144, 18)):
        c[y0 : y0 + 4, x0 : x0 + 4] = np.array((74, 98, 158) if not old else (92, 92, 118), np.float32) * 0.6 + c[y0 : y0 + 4, x0 : x0 + 4] * 0.4
    if old:
        # 目じりと口もとの、しわ
        for x0, y0, w in ((100, 76, 6), (160, 78, 4), (120, 92, 4)):
            c[y0 : y0 + 2, x0 : x0 + w] = c[y0 : y0 + 2, x0 : x0 + w] * 0.72
    out = np.zeros((H, W, 4), np.float32)
    out[..., :3] = c
    out[..., 3] = solid * 255
    # 切り口に、ほかと同じ太さの輪かくを付ける
    k = solid
    e = k & ~(cv2.erode(k.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0)
    out[e & (lum(c) > 52), :3] = (30, 22, 34)
    if oro:
        k = area(UDE) & (out[..., 3] > 0)
        ude = np.zeros_like(out)
        ys, xs = np.nonzero(k)
        ude[np.minimum(H - 1, 299 - ys), xs - 4] = out[ys, xs]
        out[k] = 0
        cut = (out[..., 3] > 0) & (cv2.dilate(k.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0)
        out[cut, :3] = (30, 22, 34)
        k = ude[..., 3] > 0
        out[k] = ude[k]
        e = k & ~(cv2.erode((out[..., 3] > 0).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0)
        out[e, :3] = (30, 22, 34)
        hide = True
    if not rope:
        return out
    # 握った手から、鐘の綱
    rope = [(178, 122 + i * 4, i) for i in range(0, 26)]
    dk, md, lt = (62, 42, 28), (168, 132, 84), (224, 192, 138)
    ro = np.zeros_like(out)
    for x0, y0, i in rope:
        x1 = int(x0 + 3 * np.sin(i * 0.22)) // 2 * 2
        ro[y0 : y0 + 4, x1 - 4 : x1 + 6] = (*dk, 255)
        ro[y0 : y0 + 4, x1 - 2 : x1 + 4] = (*(lt if i % 2 else md), 255)
        ro[y0 : y0 + 2, x1 - 2 + (i % 2) * 2 : x1 + (i % 2) * 2] = (*lt, 255)
    for dx, n in ((-4, 8), (-2, 12), (0, 14), (2, 10)):
        ro[228 : 228 + n, 176 + dx : 178 + dx] = (*(md if dx % 4 else lt), 255)
    ro[224:228, 170:182] = (*dk, 255)
    ro[224:226, 172:180] = (*lt, 255)
    z = (out[..., 3] == 0) & (ro[..., 3] > 0)
    al = np.maximum(out[..., 3], ro[..., 3])
    if not hide:
        out[z] = ro[z]
    xs = np.where(al.max(0) > 0)[0]
    out = out[:, max(0, xs.min() - 2) : xs.max() + 3]
    ys = np.where(al.max(1) > 0)[0]
    return out[max(0, ys.min() - 2) : ys.max() + 1]


if __name__ == "__main__":
    out, write = sys.argv[1], "--write" in sys.argv
    W = Image.new("RGBA", (2130, 900), (70, 84, 110, 255))
    # npc_kane＝切れた綱を持つ（8章の浜）／_te＝綱を握る手だけ（綱は src/kane.js）／_oro・npc_kane2＝手を下ろす
    for i, (n, old, hide, oro) in enumerate((("npc_kane", False, False, False), ("npc_kane_te", False, True, False), ("npc_kane_oro", False, True, True), ("npc_kane2", True, True, True), ("npc_kane2_te", True, True, False))):
        im = Image.fromarray(np.clip(make(old, hide=hide, oro=oro), 0, 255).astype(np.uint8))
        if write:
            im.save(f"assets/{n}.png", optimize=True)
        print(n, im.size)
        W.alpha_composite(im.resize((im.width * 3, im.height * 3), Image.NEAREST), (20 + i * 420, 0))
    W.convert("RGB").save(os.path.join(out, "kane.jpg"), quality=92)
