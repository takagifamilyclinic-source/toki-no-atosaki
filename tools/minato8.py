# 港の、文に合わせて足す絵：板を打った窓と店先・灯の入った窓・3つの鍋・釜・置いた灯・釣りをするホムラ・握り飯を持つハヤセ・横座りのハカリ。
#   python tools/minato8.py 出力先 [名前…] [--write]
import os, sys
import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from toride import Kami, kasane
from murabito import rd

KI = [(150, 108, 66), (132, 94, 58), (164, 122, 78), (120, 86, 56)]


def nabe(naka="kara", hi=False):
    "大鍋。naka＝kara（空）・futa（木のふた）、hi＝かまどに火"
    a = rd("obj_nabe").copy()
    H, W = a.shape[:2]
    X, Y = np.meshgrid(np.arange(W) // 2 * 2, np.arange(H) // 2 * 2)
    a[(Y < 36)] = 0  # しゃもじ
    m = ((X - 88) / 72.0) ** 2 + ((Y - 52) / 13.0) ** 2 < 1
    a[(Y < 52) & ~m] = 0
    a[m & (a[..., 0] > a[..., 2] + 30) & (a[..., 0] < 200) & (Y < 50)] = (20, 18, 28, 255)  # しゃもじの残り
    if naka == "kara":
        n = ((X - 88) / 66.0) ** 2 + ((Y - 52) / 9.0) ** 2 < 1
        a[n] = (44, 42, 52, 255)
        a[n & (((X - 88) / 58.0) ** 2 + ((Y - 57) / 7.0) ** 2 < 1)] = (62, 60, 72, 255)
        a[n & (Y > 56) & (np.abs(X - 70) < 16)] = (226, 216, 184, 255)  # 底に残った、ひとすくい
    if not hi:
        mu = ((X - 88) / 34.0) ** 2 + ((Y - 148) / 34.0) ** 2 < 1
        a[mu] = (34, 26, 30, 255)
        r = np.random.default_rng(5)
        a[mu & (Y > 140)] = (96, 88, 88, 255)  # 灰
        for _ in range(9):
            x = 62 + int(r.random() * 26) * 2
            a[144:146, x : x + 4] = (58, 50, 52, 255)
    if naka == "futa":
        k = Kami(W, H)
        f = ((k.X - 88) / 70) ** 2 + ((k.Y - 49) / 13) ** 2 < 1
        g = ((k.X - 88) / 70) ** 2 + ((k.Y - 44) / 12) ** 2 < 1
        k.nuru(f, (112, 78, 48))
        k.nuru(g, (186, 142, 92))
        for x in (46, 74, 102, 130):
            k.nuru(g & (abs(k.X - x) < 1.2), (140, 100, 62))
        k.nuru(g & (k.Y < 36), (208, 166, 114))
        t = (abs(k.X - 88) < 38) & (abs(k.Y - 36) < 5)
        k.nuru(t, (148, 104, 62))
        k.nuru(t & (k.Y < 34), (196, 150, 98))
        k.fuchi(f | g | t, (20, 18, 28))
        kasane(a, k.dasu())
    return a


def kantera():
    "地面に置いた、手さげの灯"
    k = Kami(44, 64)
    for p, q in [((12, 22), (14, 8)), ((14, 8), (30, 8)), ((30, 8), (32, 22))]:
        k.nuru(k.sen(p, q, 3), (70, 58, 52))
    m = (abs(k.X - 22) < 12) & (k.Y > 22) & (k.Y < 60)
    k.nuru(m, (92, 74, 62))
    g = (abs(k.X - 22) < 8) & (k.Y > 28) & (k.Y < 52)
    k.nuru(g, (255, 178, 84))
    k.nuru(g & (np.hypot(k.X - 22, (k.Y - 42) * 0.7) < 6), (255, 238, 176))
    k.nuru((abs(k.X - 22) < 15) & (abs(k.Y - 23) < 3), (64, 52, 48))
    k.nuru((abs(k.X - 22) < 15) & (abs(k.Y - 58) < 3), (64, 52, 48))
    k.fuchi(k.a[..., 3] > 0)
    return k.dasu()


def homura_tsuri():
    "岸に座って、竿を右へ出しているホムラ（糸と浮きは butai.js）"
    P = 200
    a = np.asarray(Image.open("assets/mu_homura_z.webp").convert("RGBA")).astype(np.float32)
    a = np.pad(a, ((0, 0), (P, P), (0, 0)))
    H, W = a.shape[:2]
    k = Kami(W, H)
    te, saki = (P + 262, 326), (P + 452, 170)
    ne = (P + 226, 356)
    for u0, u1, w in [(0, 0.45, 9), (0.45, 0.78, 6), (0.78, 1, 4)]:
        p, q = [tuple(ne[i] + (saki[i] - ne[i]) * u for i in (0, 1)) for u in (u0, u1)]
        k.nuru(k.sen(p, q, w), (190, 150, 86))
    m = k.a[..., 3] > 0
    k.nuru(m & ~np.roll(m, 1, 0), (224, 190, 122))
    k.fuchi(m, (58, 40, 34))
    t = k.sen((te[0] - 5, te[1] + 5), (te[0] + 6, te[1] - 2), 24)
    k.nuru(t, (232, 180, 140))
    k.nuru(t & ~np.roll(t, -4, 0), (196, 140, 104))
    k.fuchi(t, (32, 22, 40))
    return kasane(a, k.dasu())


def hayase_o():
    "両手に、握り飯を1つずつ"
    P = 24
    a = np.pad(rd("walk_hayase"), ((0, 0), (P, P), (0, 0)))
    H, W = a.shape[:2]
    k = Kami(W, H)
    for cx, cy, r in [(P + 27, 186, 18), (P + 133, 180, 16)]:
        u = (k.Y - (cy - r)) / (2 * r)
        m = (u > 0) & (u < 0.92) & (abs(k.X - cx) < 5 + r * 0.95 * np.clip(u, 0, 1) ** 0.75)
        k.nuru(m, (250, 248, 240))
        k.nuru(m & (k.X > cx + r * 0.4), (214, 212, 214))
        k.nuru(m & (abs(k.X - cx) < r * 0.42) & (u > 0.55), (46, 54, 52))
        k.fuchi(m, (40, 26, 40))
    return kasane(a, k.dasu())


def hakari_z():
    "横座りのハカリ（左向き）。ひざを左へ流し、手は、ひざとわきに置く"
    P = 60
    s = rd("npc_hakari")
    a = np.pad(s, ((0, 0), (P, P), (0, 0)))
    H, W = a.shape[:2]
    dy, koshi = 134, 226
    o = np.zeros_like(a)
    k = Kami(W, H)
    moto, aka, kage = (122, 139, 150), (142, 159, 169), (84, 99, 114)
    c = P + 62
    kutsu = k.sen((c + 74, H - 12), (c + 88, H - 11), 17)
    k.nuru(kutsu, (78, 66, 66))
    k.fuchi(kutsu, (14, 14, 22))
    m = k.sen((c + 16, H - 52), (c - 58, H - 36), 58) | k.sen((c - 58, H - 30), (c + 62, H - 20), 34) | k.sen((c + 14, H - 58), (c + 34, H - 30), 52)
    m &= k.Y < H - 5
    k.nuru(m, moto)
    k.nuru(m & ~np.roll(m, 4, 0), aka)
    k.nuru(m & ~np.roll(m, -6, 0), kage)
    for p, q, w in [((c + 6, H - 44), (c - 50, H - 26), 4), ((c + 26, H - 40), (c + 2, H - 16), 5), ((c + 40, H - 34), (c + 34, H - 14), 4)]:
        k.nuru(k.sen(p, q, w) & m, kage)
    k.fuchi(m, (14, 14, 22))
    kasane(o, k.dasu())
    ue = np.zeros_like(a)
    ue[dy : dy + koshi] = a[:koshi]
    y, x = np.mgrid[0:H, 0:W]
    te = np.zeros((H, W), bool)  # そでと手だけは、腰より下まで
    te[koshi:282, P + 84 :] = True
    te[koshi:282, : P + 22] = True
    sode = te & (a[..., 3] > 100) & (((x > P + 84) & (y < 250)) | (a[..., 0] > a[..., 2] + 18))
    sode = cv2.dilate(sode.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    sode &= te & (a[..., 3] > 100)
    b = np.zeros_like(a)
    b[sode] = a[sode]
    ue2 = np.zeros_like(a)
    ue2[dy:] = b[: H - dy]
    kasane(ue, ue2)
    return kasane(o, ue)


# ---------------------------------------------------------------- 8章の港（bg_port_oya の上に、同じ位置で重ねる。左上から 1180×620）
W8, H8 = 1180, 640
MADO = [(54, 214, 104, 291), (178, 214, 234, 291), (402, 204, 433, 243), (394, 289, 437, 350), (547, 500, 577, 528), (755, 332, 780, 364), (834, 327, 874, 380), (1002, 336, 1035, 383), (761, 482, 792, 521), (1118, 338, 1142, 384)]


def ita_uchi(k, x0, y0, x1, y1, r):
    "窓に、横の板を何枚か、少しずつ傾けて打つ"
    n = max(2, round((y1 - y0) / 17))
    t = (y1 - y0) / n
    for i in range(n):
        y = y0 + t * (i + 0.5)
        d = (r.random() - 0.5) * 7
        ha = 7 + r.random() * 6
        p, q = (x0 - ha, y - d), (x1 + ha, y + d)
        u = (k.X - p[0]) / (q[0] - p[0])
        yy = p[1] + (q[1] - p[1]) * u
        m = (u >= 0) & (u <= 1) & (abs(k.Y - yy) < t * 0.46)
        c = np.array(KI[int(r.integers(4))], np.float32)
        k.nuru(m, tuple(c))
        k.nuru(m & (k.Y < yy - t * 0.46 + 3), tuple(np.minimum(c * 1.25, 255)))
        k.nuru(m & (k.Y > yy + t * 0.46 - 3), tuple(c * 0.7))
        k.nuru(m & (abs(k.Y - yy - 1) < 1.1) & (np.sin(k.X * 0.21 + i * 2.3) > 0.35), tuple(c * 0.82))
        k.fuchi(m, (48, 32, 30))
        for x in (p[0] + 6, q[0] - 6):
            k.nuru((np.hypot(k.X - x, k.Y - yy) < 2), (40, 36, 42))


def ita_mado():
    k = Kami(W8, H8)
    r = np.random.default_rng(8)
    for q in MADO:
        ita_uchi(k, *q, r)
    k.a[(k.Y > 499) & (k.X > 700) & (k.X < 830)] = 0  # 井戸の屋根にかくれる所
    return k.dasu()


def ita_mise():
    "よろず屋の店先を、縦の板でふさぐ。横に桟を2本"
    k = Kami(W8, H8)
    r = np.random.default_rng(3)
    x, y0, y1 = 32, 464, 566
    while x < 276:
        w = 20 + int(r.integers(0, 5)) * 2
        m = (k.X > x) & (k.X < min(x + w, 276)) & (k.Y > y0) & (k.Y < y1 - r.integers(0, 3) * 2)
        c = np.array(KI[int(r.integers(4))], np.float32) * 0.86
        k.nuru(m, tuple(c))
        k.nuru(m & (k.X < x + 4), tuple(np.minimum(c * 1.18, 255)))
        k.nuru(m & (abs(k.X - x - w * 0.55 - 2 * np.sin(k.Y * 0.09)) < 1.1), tuple(c * 0.78))
        k.nuru(m & (k.X > x + w - 3), (52, 36, 32))
        k.nuru(m & (k.Y < y0 + 14), tuple(c * 0.55))  # 日よけの影
        x += w
    for y in (492, 540):
        m = (k.X > 28) & (k.X < 280) & (abs(k.Y - y) < 7)
        k.nuru(m, (142, 100, 62))
        k.nuru(m & (k.Y < y - 4), (176, 130, 82))
        k.nuru(m & (k.Y > y + 4), (98, 68, 46))
        k.fuchi(m, (48, 32, 30))
        for x in range(44, 280, 42):
            k.nuru(np.hypot(k.X - x, k.Y - y) < 2.2, (40, 36, 42))
    return k.dasu()


def akari():
    "窓の硝子と、開いた窓の中だけを、灯の色にする（枠や鉢は、そのまま前に残す）"
    b = np.asarray(Image.open("assets/bg_port_oya.jpg").convert("RGB")).astype(np.float32)[:H8, :W8]
    o = np.zeros((H8, W8, 4), np.float32)
    v = b.max(-1)
    for x0, y0, x1, y1 in MADO:
        s = (slice(y0 - 2, y1 + 2), slice(x0 - 2, x1 + 2))
        c = b[s]
        kurai = (v[s] < 92) | ((c[..., 2] > c[..., 0] + 4) & (v[s] < 130))
        kurai &= ~((c[..., 1] > c[..., 0] + 14) & (c[..., 1] > c[..., 2] + 14))  # 鉢の葉
        kurai = cv2.morphologyEx(kurai.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
        Y, X = np.mgrid[0 : kurai.shape[0], 0 : kurai.shape[1]]
        u = np.clip(Y / kurai.shape[0], 0, 1)[..., None]
        iro = np.array([255, 236, 158], np.float32) * (1 - u) + np.array([255, 186, 88], np.float32) * u
        w = o[s]
        w[..., :3] = iro
        w[..., 3] = np.where(kurai, 255, 0)
    return o


def father_ne():
    "寝床で眠っている父。bg_home_asa の (60, 560)〜(470, 740) に重ねる"
    X0, Y0, X1, Y1 = 60, 560, 470, 740
    b = np.asarray(Image.open("assets/bg_home_asa.jpg").convert("RGB")).astype(np.float32)
    o = np.zeros((900, 1600, 4), np.float32)
    # 頭：横に寝かせて、目を閉じる
    f = rd("npc_father").copy()
    hada = f[70, 90, :3].copy()
    for x0, x1 in ((71, 81), (103, 112)):
        f[62:78, x0:x1, :3] = hada
        f[71:74, x0 - 2 : x1 + 2, :3] = (92, 48, 44)
    f[86:97, 80:102, :3] = f[84, 88, :3]
    f[92:94, 84:96, :3] = (150, 78, 62)
    atama = np.zeros(f.shape[:2], bool)
    atama[4:108, 26:126] = True
    ao = (f[..., 2] > f[..., 0] + 14) & (np.arange(f.shape[0])[:, None] > 88)
    f[~atama | ao] = 0
    h = Image.fromarray(np.clip(f[4:108, 26:126], 0, 255).astype(np.uint8), "RGBA").rotate(90, expand=True).resize((56, 54), Image.NEAREST)
    h = np.asarray(h).astype(np.float32)
    h[..., :3] = h[..., :3] * np.array([0.8, 0.78, 0.76])  # 部屋の暗さに合わせる
    y0, x0 = 606, 116
    m = h[..., 3] > 100
    kage = np.zeros((900, 1600), np.float32)
    kage[y0 + 8 : y0 + 8 + 54, x0 - 4 : x0 - 4 + 56][m] = 0.42
    kage = cv2.GaussianBlur(kage, (0, 0), 5)
    kage[:, 200:] = 0
    kage[:612] = 0
    k = kage > 0.03
    o[k, :3], o[k, 3] = 14, kage[k] * 255
    o[y0 : y0 + 54, x0 : x0 + 56][m] = h[m]
    # 毛布のふくらみ：もとの毛布の柄を、上へのばす
    for x in range(166, 424):
        u = (x - 166) / 258
        yama = np.interp(u, [0, 0.05, 0.14, 0.34, 0.5, 0.68, 0.84, 0.94, 1], [8, 22, 31, 27, 24, 19, 22, 11, 0])
        ue, sita = 621 - yama, 690
        moto_ue = 622
        for y in range(int(ue), sita):
            v = (y - ue) / (sita - ue)
            p = moto_ue + v * (sita - moto_ue)
            c = b[int(p), x] * (1.2 - 0.42 * np.clip((v - 0.12) / 0.5, 0, 1) + 0.22 * np.clip((v - 0.62) / 0.38, 0, 1))
            if y < ue + 2:
                c = np.array([30, 25, 28], np.float32)
            o[y, x] = (*np.minimum(c, 255), 255)
    return o[Y0:Y1, X0:X1]


TSUKURU = {"father_ne": father_ne, "nabe_kara": nabe, "nabe_futa": lambda: nabe("futa"), "kama": lambda: nabe("futa", True), "kantera": kantera, "homura_tsuri": homura_tsuri, "hayase_o": hayase_o, "hakari_z": hakari_z, "ita_mado": ita_mado, "ita_mise": ita_mise, "akari8": akari}

if __name__ == "__main__":
    out = sys.argv[1]
    names = [x for x in sys.argv[2:] if not x.startswith("--")]
    os.makedirs(out, exist_ok=True)
    for n, f in TSUKURU.items():
        if names and n not in names:
            continue
        im = Image.fromarray(np.clip(f(), 0, 255).astype(np.uint8), "RGBA")
        im.save(f"{out}/mu_{n}.png")
        if "--write" in sys.argv:
            im.save(f"assets/mu_{n}.webp", quality=92, alpha_quality=100, method=6)
