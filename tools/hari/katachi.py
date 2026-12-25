# 8章の敵2体（ハリハミ・ハリヌシ）の体を形にする（距離の式 → 面）。
#   python tools/hari/katachi.py 出力先 hami|nushi [細かさ]
# できた *.npz を tools/hari/render.py（Blender の中で動く）が読み、dot.py がドット絵にする。
import os, sys
import numpy as np
from scipy.ndimage import zoom
from skimage.measure import marching_cubes

OUT, WHO = sys.argv[1], sys.argv[2]
STEP = float(sys.argv[3]) if len(sys.argv) > 3 else 0.026
BOX = {
    "hami": ((-2.1, -1.4, -0.08), (2.9, 1.4, 1.75)),
    "nushi": ((-3.1, -2.6, -0.1), (2.9, 2.6, 2.5)),
    "nami": ((-2.0, -1.5, 0.7), (2.9, 1.5, 4.4)),
}
rng = np.random.default_rng(8)


class Grid:
    def __init__(g, name, step):
        g.lo, g.hi = (np.array(v, np.float32) for v in BOX[name])
        g.n = np.ceil((g.hi - g.lo) / step).astype(int)
        ax = [np.linspace(g.lo[i], g.hi[i], g.n[i], dtype=np.float32) for i in range(3)]
        g.X, g.Y, g.Z = np.meshgrid(*ax, indexing="ij")

    def noise(g, scale, seed):
        r = np.random.default_rng(seed)
        m = np.maximum(3, np.ceil((g.hi - g.lo) / scale).astype(int) + 2)
        b = zoom(r.standard_normal(m).astype(np.float32), [g.n[i] / m[i] for i in range(3)], order=2, mode="nearest", grid_mode=True)
        b = np.pad(b, [(0, max(0, g.n[i] - b.shape[i])) for i in range(3)], mode="edge")
        return b[: g.n[0], : g.n[1], : g.n[2]]

    def mesh(g, d):
        v, f, _, _ = marching_cubes(d.astype(np.float32), 0.0, spacing=tuple((g.hi - g.lo) / (g.n - 1)))
        at = np.clip((v / (g.hi - g.lo) * (g.n - 1)).round().astype(int), 0, g.n - 1)
        return (v + g.lo).astype(np.float32), f[:, ::-1].astype(np.int32), tuple(at.T)


def ell(x, y, z, c, r):
    px, py, pz = x - c[0], y - c[1], z - c[2]
    k0 = np.sqrt((px / r[0]) ** 2 + (py / r[1]) ** 2 + (pz / r[2]) ** 2) + 1e-6
    k1 = np.sqrt((px / r[0] ** 2) ** 2 + (py / r[1] ** 2) ** 2 + (pz / r[2] ** 2) ** 2) + 1e-6
    return k0 * (k0 - 1) / k1


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def cone(x, y, z, a, b, ra, rb):
    # 太さの変わる棒
    a, b = np.array(a, np.float32), np.array(b, np.float32)
    d = b - a
    t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d @ d), 0, 1)
    return np.sqrt((x - a[0] - t * d[0]) ** 2 + (y - a[1] - t * d[1]) ** 2 + (z - a[2] - t * d[2]) ** 2) - (ra + (rb - ra) * t)


def tooth(p, direc, length, rad, bend, g):
    n, m = 8, 10
    direc = direc / np.linalg.norm(direc)
    up = np.array([0, 1, 0.0]) if abs(direc[1]) < 0.8 else np.array([1, 0, 0.0])
    a = np.cross(direc, up)
    a /= np.linalg.norm(a)
    b = np.cross(direc, a)
    vs, fs = [], []
    for i in range(m):
        t = i / (m - 1)
        r = rad * (1 - t**1.6) ** 0.8 + 0.002
        c = p + direc * (length * t) + bend * (t * t) * length
        for j in range(n):
            q = 2 * np.pi * j / n
            vs.append(c + a * np.cos(q) * r + b * np.sin(q) * r)
    for i in range(m - 1):
        for j in range(n):
            k = (j + 1) % n
            fs += [(i * n + j, i * n + k, (i + 1) * n + k), (i * n + j, (i + 1) * n + k, (i + 1) * n + j)]
    return np.array(vs), np.array(fs)


def teeth(rows, seed):
    # rows：(中心x, 前後の半径, 左右の半径, 高さの式, 向き±1, 本数, 長さの幅, 太さの幅)
    g = np.random.default_rng(seed)
    V, F, base = [], [], 0
    for cx, ax, ay, zf, up, num, (l0, l1), (r0, r1) in rows:
        for i, th in enumerate(np.radians(np.linspace(-104, 104, num))):
            th += g.uniform(-0.04, 0.04)
            x = cx - ax * np.cos(th)
            p = np.array([x, ay * np.sin(th), zf(x)])
            ln = g.uniform(l0, l1) * (1.35 if i % 3 == 1 else 1.0)
            v, f = tooth(p, np.array([-0.18 * np.cos(th) + g.uniform(-0.1, 0.1), 0.12 * np.sin(th), up]), ln, g.uniform(r0, r1), np.array([g.uniform(0, 0.25), g.uniform(-0.1, 0.1), 0]), g)
            V.append(v)
            F.append(f + base)
            base += len(v)
    return np.concatenate(V).astype(np.float32), np.concatenate(F).astype(np.int32)


def normals(v, f):
    n = np.zeros_like(v)
    w = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3):
        np.add.at(n, f[:, k], w)
    if (n * (v - v.mean(0))).sum() < 0:
        n = -n
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)


def scatter(v, n, ok, gap, num, seed):
    # 面の上に、すき間をあけて点を選ぶ
    g = np.random.default_rng(seed)
    out = []
    for i in g.permutation(np.where(ok)[0]):
        if all(np.linalg.norm(v[i] - v[j]) > gap for j in out):
            out.append(i)
        if len(out) >= num:
            break
    return v[out], n[out]


def hami():
    g = Grid("hami", STEP)
    X, Y, Z = g.X, g.Y, g.Z
    ay = np.abs(Y)
    bump = g.noise(0.4, 1) * 0.026 + g.noise(0.16, 2) * 0.012
    d = ell(X, Y, Z, (0.35, 0, 0.8), (1.25, 0.76, 0.6))
    d = smin(d, ell(X, Y, Z, (-0.72, 0, 0.88), (0.86, 0.8, 0.6)), 0.3)
    d = smin(d, ell(X, Y, Z, (-1.24, 0, 0.92), (0.46, 0.66, 0.27)), 0.18)  # 上くちびる
    d = smin(d, ell(X, Y, Z, (-0.98, 0, 0.4), (0.86, 0.74, 0.27)), 0.14)  # 下あご
    d = smin(d, ell(X, Y, Z, (-1.56, 0, 0.44), (0.32, 0.54, 0.22)), 0.14)
    for x0, x1, k in ((-0.35, -0.55, 1.0), (0.98, 1.08, 1.0)):  # 4本の短い足
        d = smin(d, cone(X, ay, Z, (x0, 0.52, 0.62), (x1, 0.86, 0.16), 0.27, 0.17), 0.16)
        d = smin(d, ell(X, ay, Z, (x1 - 0.14, 0.9, 0.08), (0.3, 0.2, 0.11)), 0.1)
        for j in (-0.12, 0.02, 0.16):
            d = smin(d, ell(X, ay, Z, (x1 - 0.38, 0.9 + j, 0.05), (0.13, 0.06, 0.07)), 0.05)
    d = smin(d, cone(X, Y, Z, (1.3, 0, 0.76), (2.15, 0, 0.92), 0.36, 0.13), 0.25)
    fin = None
    for k in range(6):
        t = np.radians(-46 + 104 * k / 5)
        ln = 0.52 + 0.12 * (k % 2)
        q = cone(X, Y, Z, (2.08, 0, 0.92), (2.08 + ln * np.cos(t), 0, 0.92 + ln * np.sin(t)), 0.07, 0.03)
        fin = q if fin is None else smin(fin, q, 0.1)
    web = np.maximum(np.abs(Y) - 0.02, np.maximum(np.hypot(X - 2.08, Z - 0.92) - 0.44, 2.06 - X))
    d = smin(d, np.minimum(fin, web), 0.06)
    # 口：前へひらく、くさび形の切れこみ
    hx = -0.42
    mid = 0.64 - 0.06 * (X + 1.2)
    gap = 0.02 + 0.13 * np.clip((hx - X) / 1.2, 0, 1.2)
    cut = np.maximum(np.abs(Z - mid) - gap, X - hx)
    d = smax(d + bump, -cut, 0.045)
    tongue = ell(X, Y, Z, (-0.72, 0, 0.62), (0.78, 0.56, 0.22))
    d2 = np.minimum(d, tongue)
    d2 = smax(d2, -ell(X, ay, Z, (-1.12, 0.66, 1.12), (0.16, 0.14, 0.12)), 0.04)
    tilt = Z - 1.22 + 0.34 * (X + 1.1)  # 前さがりの、怒った眉
    d2 = smin(d2, ell(X, ay, 1.22 + tilt, (-1.06, 0.62, 1.22), (0.36, 0.2, 0.085)), 0.05)
    d2 = smin(d2, ell(X, ay, Z, (-1.1, 0.68, 0.99), (0.22, 0.12, 0.05)), 0.05)
    v, f, at = g.mesh(d2)
    inner = np.clip(1 - np.abs(tongue[at]) / 0.04, 0, 1) * (np.abs(d[at]) > 0.02)
    up = lambda x: 0.64 - 0.06 * (x + 1.2) + 0.02 + 0.11 * np.clip((hx - x) / 1.2, 0, 1.2)
    lo = lambda x: 0.64 - 0.06 * (x + 1.2) - 0.04 - 0.11 * np.clip((hx - x) / 1.2, 0, 1.2)
    tv, tf = teeth([(-0.86, 0.72, 0.66, lambda x: up(x) + 0.03, -1, 15, (0.15, 0.25), (0.035, 0.055)), (-0.94, 0.8, 0.62, lambda x: lo(x) - 0.03, 1, 15, (0.16, 0.27), (0.035, 0.055))], 3)
    n = normals(v, f)
    ok = (v[:, 2] > 0.95) & (v[:, 0] > -0.45) & (v[:, 0] < 1.55) & (n[:, 2] > 0.35) & (inner < 0.1)
    sp, sn = scatter(v, n, ok, 0.23, 26, 4)
    ok = (inner < 0.05) & (v[:, 2] > 0.3) & (n[:, 2] < 0.75) & (v[:, 0] > -0.7)
    bp, bn = scatter(v, n, ok, 0.13, 34, 6)
    np.savez_compressed(f"{OUT}/hami.npz", v=v, f=f, inner=inner.astype(np.float32), tv=tv, tf=tf, sp=sp, sn=sn, bp=bp, bn=bn)
    print("hami", v.shape, len(sp))


def nushi():
    g = Grid("nushi", STEP * 1.15)
    X, Y, Z = g.X, g.Y, g.Z
    ay = np.abs(Y)
    bump = g.noise(0.6, 1) * 0.05 + g.noise(0.24, 2) * 0.022 + g.noise(0.12, 3) * 0.008
    d = ell(X, Y, Z, (0.85, 0, 1.05), (1.6, 1.12, 0.95))
    d = smin(d, ell(X, Y, Z, (-0.85, 0, 1.2), (1.18, 1.08, 0.92)), 0.4)
    d = smin(d, ell(X, Y, Z, (-1.62, 0, 1.12), (0.62, 0.92, 0.33)), 0.2)
    d = smin(d, ell(X, Y, Z, (-1.2, 0, 0.42), (1.14, 1.02, 0.36)), 0.18)
    d = smin(d, ell(X, Y, Z, (-2.06, 0, 0.5), (0.4, 0.72, 0.3)), 0.18)
    # かにの足：左右3本ずつ。根もと→ひざ→足さき
    legs = None
    for i, (a, b, c) in enumerate((((-0.1, 0.8, 0.8), (-0.55, 1.62, 1.35), (-0.95, 2.05, 0.02)), ((0.65, 0.9, 0.85), (0.7, 1.75, 1.42), (0.62, 2.25, 0.02)), ((1.35, 0.8, 0.85), (1.95, 1.55, 1.3), (2.3, 1.95, 0.02)))):
        q = smin(cone(X, ay, Z, a, b, 0.26, 0.19), cone(X, ay, Z, b, c, 0.2, 0.045), 0.06)
        q = smin(q, ell(X, ay, Z, b, (0.24, 0.22, 0.22)), 0.06)
        legs = q if legs is None else np.minimum(legs, q)
    # 前のはさみ
    q = cone(X, ay, Z, (-0.9, 1.0, 0.62), (-1.6, 1.62, 0.52), 0.24, 0.24)
    q = smin(q, ell(X, ay, Z, (-1.95, 1.66, 0.46), (0.44, 0.26, 0.34)), 0.1)
    q = smin(q, cone(X, ay, Z, (-2.2, 1.7, 0.6), (-2.72, 1.62, 0.44), 0.17, 0.04), 0.07)
    q = smin(q, cone(X, ay, Z, (-2.2, 1.7, 0.3), (-2.68, 1.62, 0.26), 0.13, 0.04), 0.07)
    q = smax(q, -(np.maximum(np.abs(Z - 0.41 - 0.05 * (X + 2.4)) - 0.035, X + 2.16)), 0.03)
    legs = np.minimum(legs, q)
    d = smin(d, legs, 0.1)
    hx = -0.55
    mid = 0.78 - 0.05 * (X + 1.6)
    gap = 0.03 + 0.2 * np.clip((hx - X) / 1.7, 0, 1.2)
    cut = np.maximum(np.maximum(np.abs(Z - mid) - gap, X - hx), ay - 1.3)
    d = smax(d + bump, -cut, 0.06)
    tongue = ell(X, Y, Z, (-1.0, 0, 0.74), (1.02, 0.76, 0.3))
    d2 = np.minimum(d, tongue)
    d2 = smax(d2, -ell(X, ay, Z, (-1.42, 0.9, 1.56), (0.22, 0.2, 0.15)), 0.05)
    tilt = Z - 1.7 + 0.3 * (X + 1.4)
    d2 = smin(d2, ell(X, ay, 1.7 + tilt, (-1.36, 0.88, 1.7), (0.5, 0.28, 0.12)), 0.08)
    d2 = smin(d2, ell(X, ay, Z, (-1.4, 0.92, 1.38), (0.32, 0.17, 0.07)), 0.06)
    v, f, at = g.mesh(d2)
    inner = np.clip(1 - np.abs(tongue[at]) / 0.05, 0, 1) * (np.abs(d[at]) > 0.025)
    up = lambda x: 0.78 - 0.05 * (x + 1.6) + 0.03 + 0.17 * np.clip((hx - x) / 1.7, 0, 1.2)
    lo = lambda x: 0.78 - 0.05 * (x + 1.6) - 0.05 - 0.17 * np.clip((hx - x) / 1.7, 0, 1.2)
    tv, tf = teeth([(-1.12, 1.02, 0.9, lambda x: up(x) + 0.05, -1, 19, (0.24, 0.42), (0.05, 0.08)), (-1.24, 1.08, 0.86, lambda x: lo(x) - 0.05, 1, 19, (0.26, 0.46), (0.05, 0.085))], 5)
    n = normals(v, f)
    ok = (inner < 0.05) & (v[:, 2] > 0.25) & (n[:, 2] > -0.3)
    bp, bn = scatter(v, n, ok, 0.15, 130, 6)
    np.savez_compressed(f"{OUT}/nushi.npz", v=v, f=f, inner=inner.astype(np.float32), tv=tv, tf=tf, bp=bp, bn=bn)
    print("nushi", v.shape, len(bp))


# 背負った波の芯（x, z, 太さ）。根もとから、頭の上へ巻く
PATH = [(1.35, 0.95, 1.0), (1.62, 1.75, 0.86), (1.42, 2.55, 0.66), (0.86, 3.2, 0.47), (0.1, 3.56, 0.33), (-0.62, 3.56, 0.22), (-1.12, 3.26, 0.14), (-1.34, 2.88, 0.05)]


def nami(broken):
    g = Grid("nami", STEP * 1.1)
    X, Y, Z = g.X, g.Y, g.Z
    d = core = None
    for (ax, az, ar), (bx, bz, br) in zip(PATH, PATH[1:]):
        q = cone(X, np.zeros_like(Y), Z, (ax, 0, az), (bx, 0, bz), ar, br)
        w = cone(X, np.zeros_like(Y), Z, (ax, 0, az), (bx, 0, bz), 0, 0) / (0.5 * (ar + br))
        d = q if d is None else smin(d, q, 0.07)
        core = w if core is None else np.minimum(core, w)
    side = np.abs(Y + 0.12 * np.sin(X * 2.4)) - (1.12 - 0.1 * np.clip(Z - 1.2, 0, 3) - 0.05 * np.abs(X))
    side = side + 0.034 * np.sin(core * 17 + 1.6 * np.sin(Z * 2.1)) * np.clip(core * 2.4, 0, 1)
    d = smax(d, side, 0.1)
    # 流れの筋
    d = d + 0.026 * np.sin(Y * 15 + 2.4 * np.sin(Z * 1.6 + X)) + g.noise(0.5, 21) * 0.03
    # 波がしらの、つめのようなしぶき
    r = np.random.default_rng(12)
    for i in range(13):
        y = -0.86 + 1.72 * i / 12 + r.uniform(-0.05, 0.05)
        x, z = -0.72 + r.uniform(-0.16, 0.3), 3.42 + r.uniform(-0.05, 0.12)
        e = (x - r.uniform(0.34, 0.72), y + r.uniform(-0.12, 0.12), z - r.uniform(0.34, 0.86))
        m = (x - 0.3, y, z - 0.02)
        q = smin(cone(X, Y, Z, (x, y, z), m, 0.14, 0.1), cone(X, Y, Z, m, e, 0.1, 0.02), 0.06)
        d = smin(d, q, 0.05)
    # 割れ口：まわりを、ばらばらの向きの平らな面で落とす
    for i in range(15):
        a = r.uniform(-np.pi, np.pi)
        t = r.uniform(-0.28, 0.42)
        n = np.array([np.cos(a) * np.cos(t), np.sin(a) * np.cos(t), np.sin(t)])
        c = np.array([1.0, 0, 2.0])
        off = r.uniform(0.98, 1.24)
        if n[0] < -0.3 and n[2] > -0.1:
            continue  # 巻いた先は落とさない
        d = np.maximum(d, (X - c[0]) * n[0] + (Y - c[1]) * n[1] + (Z - c[2]) * n[2] - off)
    if broken:
        # ぎざぎざに折れて、根もとだけ残った姿
        saw = 2.98 + 0.34 * np.abs(((X * 1.7 + Y * 0.9) % 1.0) - 0.5) * 2 + 0.26 * np.abs(((Y * 2.1 - X * 0.6 + 0.3) % 1.0) - 0.5) * 2 - 0.16 * np.abs(X - 1.5)
        d = np.maximum(d, Z - saw)
        for a, off in ((0.7, 0.75), (-0.5, -0.2), (1.9, 0.35)):  # 走ったひび
            q = np.abs((X - 1.4) * np.cos(a) + (Z - 1.8) * np.sin(a) - off + 0.07 * np.sin(Y * 7 + Z * 5)) - 0.013
            d = np.maximum(d, -np.maximum(q, 0.5 - np.abs(Y) - 0.1 * np.sin(Z * 6)))
    v, f, _ = g.mesh(d)
    name = "nami_w" if broken else "nami"
    np.savez_compressed(f"{OUT}/{name}.npz", v=v, f=f)
    print(name, v.shape)


os.makedirs(OUT, exist_ok=True)
{"hami": hami, "nushi": nushi, "nami": lambda: nami(False), "nami_w": lambda: nami(True)}[WHO]()
