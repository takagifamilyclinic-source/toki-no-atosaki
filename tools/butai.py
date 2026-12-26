# 話の中で動く人影の部品（src/butai.js が置いて動かす）。新しい絵は使わず、今ある立ち絵から組む。
#   python tools/butai.py 出力先 [名前…] [--write]
# どれも同じ大きさのマスを横に並べた1枚。人のまんなかがマスのまんなか、足もとはマスの下から 4 点上
import math, os, sys
import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import motion as M
import yoru as Y
from gentou import dots, spr, seat

FOOT = 4


def grade(a, dark, mid, high, gam=1.0, keep=0.25):
    b = a.copy()
    b[..., :3] = Y.night(a[..., :3], dark=dark, mid=mid, high=high, gam=gam, keep=keep)
    return b


def rim(a, col, sides, k=0.8, w=2):
    # 光の当たるふち。sides＝光の来る向き（l 左 r 右 t 上）
    m = a[..., 3] > 0
    e = np.zeros_like(m)
    for s in sides:
        q = {"l": np.roll(m, w, 1), "r": np.roll(m, -w, 1), "t": np.roll(m, w, 0)}[s]
        e |= m & ~q
    b = a.copy()
    b[e, :3] = b[e, :3] * (1 - k) + np.array(col, np.float32) * k
    return b


def cell(a, cw, ch, dx=0, dy=0):
    # 1人をマスのまんなか・足もとへ置く
    out = np.zeros((ch, cw, 4), np.float32)
    # はなれ小島の点は消す
    n, lab, st, _ = cv2.connectedComponentsWithStats((a[..., 3] > 0).astype(np.uint8), connectivity=8)
    a = a.copy()
    for i in range(1, n):
        if st[i, 4] < 40:
            a[lab == i] = 0
    ys = np.nonzero(a[..., 3].max(1))[0]
    xs = np.nonzero(a[..., 3].max(0))[0]
    a = a[ys[0] : ys[-1] + 1, xs[0] : xs[-1] + 1]
    h, w = a.shape[:2]
    x = int((cw - w) / 2 + dx) // 2 * 2
    y = int(ch - FOOT - h + dy) // 2 * 2
    x0, y0 = max(0, -x), max(0, -y)
    a = a[y0 : y0 + ch - max(0, y), x0 : x0 + cw - max(0, x)]
    out[max(0, y) : max(0, y) + a.shape[0], max(0, x) : max(0, x) + a.shape[1]] = a
    return out


# ---------------------------------------------------------------- 塔の根もとのトウマ（後ろ姿）
HAIR = [(24, 26, 38), (40, 44, 58), (54, 60, 76)]


def ushiro():
    # 立ち姿（灯と腕を外した体）の顔を髪でうめて、後ろ姿にする
    b = M.touma_body()
    for y in range(6, 37):
        for x in range(b.shape[1]):
            r, g, bl, al = (int(v) for v in b[y, x])
            if al and (r > 96 and r > bl + 20 or (y > 17 and 9 < x < 33)):
                b[y, x, :3] = HAIR[2 if (x * 3 + y) % 11 == 0 else 1 if y < 31 else 0]
    hada = (120, 74, 58)
    for y in range(29, 37):  # えり足から首
        n = 3 + (y - 29) // 2
        for x in range(b.shape[1]):
            if b[y, x, 3]:
                b[y, x, :3] = hada if 11 + n <= x <= 32 - n else HAIR[0]
        b[y, : 9 + n, 3] = 0
        b[y, 35 - n :, 3] = 0
    for y in range(21, 28):  # 耳
        for x in (9, 10, 34, 35):
            if b[y, x, 3]:
                b[y, x, :3] = hada
    b[36:40, 14:32, :3] = M.SAO["coat"][2]
    return b


def tou_cel(b, sink=0, lean=0, step=0, arms=(), pick=None, bow=0.0, oku=False):
    # 83点の体を、マス（120×120点）のまんなかへ。arms＝[(肩, 手)]、pick＝つるはし（手の所と角度）
    ch, cw, ox, foot = 120, 124, 40, 112
    H, W = b.shape[:2]
    im = np.zeros((ch, cw, 4), np.uint8)
    oy = foot - H
    for y in range(H - 1, 67, -1):
        s, p = b[y], (y - 67) / (H - 67)
        if y + oy >= foot:
            continue
        L, R = s.copy(), s.copy()
        L[23:] = 0
        R[:23] = 0
        for q, d in ((L, -step * 0.5 * p), (R, step * p)):
            m = q[:, 3] > 0
            im[y + oy, np.clip(np.nonzero(m)[0] + ox + int(round(d)), 0, cw - 1)] = q[m]
    up = np.zeros_like(im)

    def karada():
        for y in range(68, -1, -1):
            m = b[y, :, 3] > 0
            x = np.nonzero(m)[0] + ox + int(round(lean * (68 - y) / 68))
            yy = y + oy + sink
            if yy < ch:
                up[yy, np.clip(x, 0, cw - 1)] = b[y, m]

    if not oku:
        karada()
    S = lambda p: (p[0] + ox + lean * (68 - p[1]) / 68, p[1] + oy + sink)
    for a, e, h in arms:  # 肩・肘・手
        A, E, G = S(a), S(e), S(h)
        M.touma_cap(up, A, E, 3.2, M.SAO["coat"][1:])
        M.touma_cap(up, E, G, 2.8, M.SAO["coat"][1:])
        M.touma_cap(up, A, E, 3.2, M.SAO["coat"][1:], False)
        M.touma_cap(up, (G[0] - 0.3, G[1]), (G[0] + 0.3, G[1]), 2.1, M.SAO["hand"])
    if pick:
        (gx, gy), ang = pick
        X, Yy = S((gx, gy))
        c, n = math.cos(math.radians(ang)), -math.sin(math.radians(ang))
        P = lambda k, off=0: (X + c * k - n * off, Yy + n * k + c * off)
        M.touma_cap(up, P(-10), P(27), 1.0, M.SAO["wood"])
        pts = [P(23.5, -12), P(26.4, -6), P(27.4, 0), P(26.4, 6), P(23.5, 12)]
        for u, v in zip(pts, pts[1:]):
            M.touma_cap(up, u, v, 1.1, M.SAO["iron"])
    if oku:
        karada()
    if bow:  # おじぎ：腰から上を前（左）へ倒す。腰から下の上着は立ったまま
        for y in range(54, 69):
            m = b[y, :, 3] > 0
            im[y + oy, np.nonzero(m)[0] + ox] = b[y, m]
        T = cv2.getRotationMatrix2D((ox + W / 2, oy + 60), bow, 1.0)
        up = cv2.warpAffine(up, T, (cw, ch), flags=cv2.INTER_NEAREST)
    m = up[..., 3] > 0
    im[m] = up[m]
    return im.astype(np.float32)


def touma():
    b = ushiro()
    sag = [((16, 43), (11, 52), (13, 61)), ((33, 43), (38, 52), (36, 61))]  # 下ろした腕
    hiza = ((16, 43), (12, 51), (16, 58))
    f = [
        tou_cel(b, 11, 4, 2, [hiza, ((33, 43), (42, 41), (50, 31))]),  # 0〜2 しゃがんで、石をなぞる
        tou_cel(b, 11, 4, 2, [hiza, ((33, 43), (42, 44), (52, 39))]),
        tou_cel(b, 11, 4, 2, [hiza, ((33, 43), (41, 48), (50, 48))]),
        tou_cel(b, 0, 0, 0, sag),  # 3 立つ
        tou_cel(b, 0, -1, 5, sag),  # 4・5 歩く（左へ）
        tou_cel(b, 0, -1, -5, sag),
        tou_cel(b, 0, -3, 2, [((16, 43), (7, 32), (14, 14)), ((33, 43), (40, 30), (24, 10))], ((19, 11), 118), 0.0, True),  # 6 振りあげる
        tou_cel(b, 1, 1, 3, [((16, 43), (25, 44), (33, 40)), ((33, 43), (41, 42), (38, 37))], ((36, 38), 48)),  # 7 下ろす途中
        tou_cel(b, 3, 4, 5, [((16, 43), (26, 49), (35, 50)), ((33, 43), (42, 46), (41, 50))], ((38, 50), -8)),  # 8 当たる
        tou_cel(b, 0, 0, 0, sag, None, 38),  # 9 頭を下げる
        tou_cel(b, 0, 0, 0, sag, None, 20),  # 10 頭を下げる途中
    ]
    k = 104 / 83.0
    out = []
    for a in f:
        a = dots(a, a.shape[1] * k, a.shape[0] * k, 0.3)
        a = grade(a, (7, 9, 20), (26, 36, 62), (74, 98, 142), 1.05, 0.28)
        out.append(rim(a, (92, 128, 190), "lt", 0.62))
    ch, cw = out[0].shape[:2]
    print("touma", cw, ch, len(out))
    return np.concatenate(out, 1)


# ---------------------------------------------------------------- 火口の向こう岸（遠いので、人は17ドットの影）
def kako():
    warm = dict(dark=(5, 5, 9), mid=(26, 20, 24), high=(108, 74, 54), gam=1.1, keep=0.3)

    def p(n, h, flip=False, cut=None):
        a = spr(n)
        if flip:
            a = a[:, ::-1]
        a = dots(a, a.shape[1] * h / a.shape[0], h, 0.2)
        return grade(a, **warm)

    def bow(a, ang):
        # 右へ向かって頭を下げる（腰から上だけを倒す）
        h, w = a.shape[:2]
        k = int(h * 0.62) // 2 * 2
        pad = 20
        q = np.zeros((h + 8, w + pad * 2, 4), np.float32)
        q[8:, pad : pad + w] = a
        T = cv2.getRotationMatrix2D((pad + w / 2, 8 + k), -ang, 1.0)
        u = q.copy()
        u[8 + k + 2 :] = 0
        u = cv2.warpAffine(u, T, (q.shape[1], q.shape[0]), flags=cv2.INTER_NEAREST)
        u = np.repeat(np.repeat(u[::2, ::2], 2, 0), 2, 1)
        q[: 8 + k] = 0
        return np.where(u[..., 3:] > 0, u, q)

    t = p("npc_father_hiku", 36)
    t[:, : int(t.shape[1] * 0.2)] = 0  # 前へ出した手は消す
    hh = int(t.shape[0] * 0.42)
    t[:hh, :, :3] = np.minimum(t[:hh, :, :3], (34, 26, 28))  # 遠くて、顔は見えない
    se = p("npc_seri", 34)
    y = int(se.shape[0] * 0.58) // 2 * 2
    x = int(se.shape[1] * 0.66) // 2 * 2
    se[y : y + 4, x : x + 8] = (150, 128, 100, 255)  # 帳面
    ho = p("npc_homura", 26)
    tosi = np.zeros((40, 40, 4), np.float32)
    q = p("npc_osa", 31, True)
    tosi[-q.shape[0] :, 6 : 6 + q.shape[1]] = q
    una = np.zeros_like(tosi)  # うなずく：頭だけ1ドット下がって前へ
    k = 40 - q.shape[0] + 12
    una[k:] = tosi[k:]
    una[2:k, :-2] = np.where(tosi[: k - 2, 2:, 3:] > 0, tosi[: k - 2, 2:], una[2:k, :-2])
    for v in (tosi, una):
        v[18:, 2:4] = (16, 12, 14, 255)
    a = [p("walk_ganji", 34), p("npc_misago", 36), ho, se, t, bow(t, 24), bow(t, 52), tosi, una]
    print("kako 56 48", len(a))
    return np.concatenate([rim(cell(v, 56, 48), (196, 122, 62), "t", 0.55) for v in a], 1)


# ---------------------------------------------------------------- はじまりの渚で座る人（海に背を向けて、こちら向き）
WARA = [(74, 58, 38), (124, 100, 62), (168, 142, 92)]


def wara(a, y0, y1):
    # 着ている物を、編んだ草の色に（肌と髪はそのまま）
    b = a.copy()
    h = a.shape[0]
    y = Y.lum(a[..., :3])
    r, g, bl = a[..., 0], a[..., 1], a[..., 2]
    hada = (r > g + 24) & (g > bl + 8) & (r > 130)
    Yy = np.arange(h)[:, None]
    m = (a[..., 3] > 0) & (Yy >= y0 * h) & (Yy < y1 * h) & ~hada & (y > 40)
    v = np.clip(y / 190.0, 0, 1)
    c = np.stack([np.interp(v, [0, 0.5, 1], [q[i] for q in WARA]) for i in range(3)], -1)
    X = np.arange(a.shape[1])[None, :]
    c = c * (0.88 + 0.2 * (((X // 7 + Yy // 11) % 3) / 2))[..., None]
    b[m, :3] = c[m]
    return b


def suwaru(n, h, flip=False, cloth=None, cut=0.63, kesu=None, hiza=(168, 118, 86), robe=False):
    # 頭から腰までを使い、足は前で組む。h＝立った時の高さ
    a = spr(n)
    H, W = a.shape[:2]
    if kesu:
        for x0, y0, x1, y1 in kesu:
            a[int(y0 * H) : int(y1 * H), int(x0 * W) : int(x1 * W)] = 0
    if cloth:
        a = wara(a, *cloth)
    if flip:
        a = a[:, ::-1]
    top = a[: int(H * cut)]
    t = dots(top, W * h / H, h * cut, 0.3)
    pad = int(h * 0.1) // 2 * 2
    low = int(h * 0.1) // 2 * 2
    out = np.zeros((t.shape[0] + low, t.shape[1] + pad * 2, 4), np.float32)
    HH, WW = out.shape[:2]
    m = t[int(t.shape[0] * 0.7) :, :, 3].max(0) > 0
    xs = np.nonzero(m)[0]
    cx, half = pad + (xs.min() + xs.max()) / 2, max(h * 0.17, (xs.max() - xs.min()) / 2 + h * 0.05)
    yc = HH - h * 0.085
    im = np.zeros((HH // 2, WW // 2, 4), np.uint8)  # 2点ひと組で描く
    P = lambda x, y: (int(round(x / 2)), int(round(y / 2)))
    r = max(2, int(h * 0.034))
    suso, kage, hada = (*WARA[1], 255), (*[v * 0.6 for v in WARA[0]], 255), (*hiza, 255)
    hada2 = (*[v * 0.72 for v in hiza], 255)
    if robe:  # すその長い着物は、丸く広がる
        cv2.ellipse(im, P(cx, yc), (int(half / 2), int(h * 0.09 / 2)), 0, 0, 360, kage, -1)
        cv2.ellipse(im, P(cx, yc - 2), (int(half / 2) - 1, int(h * 0.09 / 2) - 1), 0, 0, 360, suso, -1)
        for q in (-0.55, -0.15, 0.3, 0.66):
            cv2.line(im, P(cx + q * half * 0.7, yc - h * 0.05), P(cx + q * half, yc + h * 0.06), kage, 1)
    else:
        for s_ in (-1, 1):  # もも（外へ開く）
            cv2.line(im, P(cx + s_ * half * 0.2, yc - h * 0.03), P(cx + s_ * half * 0.82, yc), kage, r + 2)
        for s_ in (-1, 1):  # すね（前で組む）
            cv2.line(im, P(cx + s_ * half * 0.84, yc + h * 0.012), P(cx - s_ * half * 0.22, yc + h * 0.058), kage, r + 1)
            cv2.line(im, P(cx + s_ * half * 0.84, yc + h * 0.012), P(cx - s_ * half * 0.22, yc + h * 0.058), hada2 if s_ < 0 else hada, r - 1)
        for s_ in (-1, 1):
            cv2.line(im, P(cx + s_ * half * 0.2, yc - h * 0.03), P(cx + s_ * half * 0.7, yc - h * 0.006), suso, r)
            cv2.circle(im, P(cx + s_ * half * 0.86, yc + 1), max(1, r // 2), hada, -1)
    im = np.repeat(np.repeat(im, 2, 0), 2, 1).astype(np.float32)
    q = im[..., 3] > 0
    out[: im.shape[0], : im.shape[1]][q] = im[q]
    k = t[..., 3] > 0
    out[: t.shape[0], pad : pad + t.shape[1]][k] = t[k]
    return out


def nagisa():
    # 1人につき2枚：闇の中／灯が背中に当たった時のふち
    W = [
        suwaru("npc_wataribaba", 118, kesu=[(0, 0.5, 0.2, 1)], robe=True),
        suwaru("npc_watariko", 92),
        suwaru("npc_wakamono", 126, cloth=(0.24, 1)),
        suwaru("npc_hiwa", 104, True, cloth=(0.26, 1), kesu=[(0, 0.55, 0.24, 0.72)]),
        suwaru("npc_ko", 84, cloth=(0.3, 1), kesu=[(0, 0.4, 0.3, 0.8)]),
        suwaru("npc_toyo", 118, True, cloth=(0.2, 1), cut=0.6),
        suwaru("npc_osa", 112, cloth=(0.24, 1), robe=True),
        suwaru("npc_soma", 128, True, cloth=(0.2, 1), kesu=[(0, 0.5, 0.26, 1)], cut=0.6),
    ]
    def tatsu(n, h, flip=False, cloth=None, kesu=()):
        q = spr(n)
        H, W_ = q.shape[:2]
        for x0, y0, x1, y1 in kesu:
            q[int(y0 * H) : int(y1 * H), int(x0 * W_) : int(x1 * W_)] = 0
        if cloth:
            q = wara(q, *cloth)
        if flip:
            q = q[:, ::-1]
        return dots(q, W_ * h / H, h, 0.3)

    T = [
        tatsu("npc_wataribaba", 118),
        tatsu("npc_watariko", 92),
        tatsu("npc_wakamono", 126, cloth=(0.24, 1)),
        tatsu("npc_hiwa", 104, True, cloth=(0.26, 1), kesu=[(0, 0.55, 0.24, 0.72)]),
        tatsu("npc_ko", 84, cloth=(0.3, 1), kesu=[(0, 0.4, 0.3, 0.8)]),
        tatsu("npc_toyo", 118, True, cloth=(0.2, 1)),
        tatsu("npc_osa", 112, cloth=(0.24, 1)),
        tatsu("npc_soma", 128, True, cloth=(0.2, 1), kesu=[(0, 0.5, 0.26, 1)]),
    ]
    st = [grade(cell(v, 112, 132), (8, 10, 18), (44, 46, 58), (108, 112, 130), 0.95, 0.36) for v in T]
    a, b = [], []
    for v in W:
        c = cell(v, 112, 132)
        a.append(grade(c, (8, 10, 18), (48, 48, 58), (120, 122, 136), 0.92, 0.42))
        d = grade(c, (6, 9, 18), (40, 46, 62), (104, 120, 146), 0.95, 0.36)
        b.append(rim(rim(d, (150, 204, 236), "lr", 0.5), (206, 240, 255), "t", 0.9))
    print("nagisa 112 132", len(a) + len(b) + len(st))
    return np.concatenate(a + b + st, 1)


# ---------------------------------------------------------------- うろの火を囲む5人と、口に集まった村の者
def uro():
    lit = dict(dark=(8, 12, 26), mid=(52, 74, 116), high=(150, 196, 236), gam=0.9, keep=0.46)
    yami = dict(dark=(9, 10, 18), mid=(40, 42, 58), high=(104, 110, 134), gam=1.0, keep=0.4)

    def p(n, h, flip=False, kesu=None):
        a = spr(n)
        H, W = a.shape[:2]
        for x0, y0, x1, y1 in kesu or []:
            a[int(y0 * H) : int(y1 * H), int(x0 * W) : int(x1 * W)] = 0
        if flip:
            a = a[:, ::-1]
        return dots(a, a.shape[1] * h / a.shape[0], h, 0.35)

    def wakai(a):
        # 20年前のガンジ：白い髪とひげを、焦げ茶に戻す
        y = Y.lum(a[..., :3])
        sat = a[..., :3].max(-1) - a[..., :3].min(-1)
        m = (a[..., 3] > 0) & (np.arange(a.shape[0])[:, None] < a.shape[0] * 0.33) & (sat < 34) & (y > 60)
        a[m, :3] = np.array([118, 86, 62], np.float32) * (y[m] / 190.0)[:, None]
        return a

    # 火（左右のまんなか）を向いて立つ。トウマは灯を火のほうへ提げる
    five = [
        (p("npc_misago", 122), "r"),  # 0
        (wakai(p("walk_ganji", 118)), "r"),  # 1
        (p("npc_homura", 88, True, [(0, 0, 0.3, 0.42)]), "l"),  # 2
        (p("npc_touma", 122), "l"),  # 3
        (p("npc_seri", 112, True), "l"),  # 4
    ]
    out = [rim(rim(grade(cell(a, 112, 132), **lit), (170, 222, 255), s, 0.85), (120, 170, 220), "t", 0.4) for a, s in five]
    out += [rim(grade(cell(a, 112, 132), **yami), (84, 116, 168), "l", 0.6) for a, _ in five]
    # 村の者（やせている）。外の青い夜を背に
    mura = [("npc_murako", 80, False, None), ("npc_wakamono", 112, False, None), ("npc_kagiban", 104, False, None), ("npc_toyo", 108, True, None), ("npc_ko", 72, True, None), ("npc_yadori", 110, False, None)]
    for n, h, f, k in mura:
        a = spr(n) if os.path.exists(f"assets/{n}.png") else None
        a = p(n, h, f, k)
        a = dots(a, a.shape[1] * 0.9, a.shape[0], 0)  # 少し細く
        out.append(rim(grade(cell(a, 112, 132), (6, 9, 18), (24, 34, 56), (70, 98, 138), 1.05, 0.26), (92, 140, 196), "l", 0.7))
    print("uro 112 132", len(out))
    return np.concatenate(out, 1)


MAKE = {"bu_touma": touma, "bu_kako": kako, "bu_nagisa": nagisa, "bu_uro": uro}

if __name__ == "__main__":
    out, write = sys.argv[1], "--write" in sys.argv
    names = [v for v in sys.argv[2:] if not v.startswith("--")] or list(MAKE)
    for n in names:
        im = Image.fromarray(np.clip(MAKE[n](), 0, 255).astype(np.uint8))
        im.save(os.path.join(out, "a_" + n + ".png"))
        if write:
            im.save(f"assets/{n}.webp", lossless=True, method=6)
            print(n, im.size, os.path.getsize(f"assets/{n}.webp") // 1024, "KB")
