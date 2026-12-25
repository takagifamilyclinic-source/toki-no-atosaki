# イサリの体を、口の開き具合ごとに形にする（距離の式 → 面）。 python tools/isari/mesh.py 出力先 [細かさ]
# できた body_*.npz と teeth_*.npz を、tools/isari/render.py（Blender の中で動く）が読む。
import sys, os
import numpy as np
from skimage.measure import marching_cubes
from scipy.ndimage import zoom

OUT = sys.argv[1]
STEP = float(sys.argv[2]) if len(sys.argv) > 2 else 0.03
ANGLES = [4, 9, 14, 20, 26, 32, 38, 44]  # 口の開き（度）
HINGE = np.array([0.95, 0.0, -0.02], np.float32)

rng = np.random.default_rng(7)
LO = np.array([-2.0, -1.35, -2.3])
HI = np.array([3.0, 1.35, 1.95])
N = np.ceil((HI - LO) / STEP).astype(int)
xs, ys, zs = [np.linspace(LO[i], HI[i], N[i], dtype=np.float32) for i in range(3)]
X, Y, Z = np.meshgrid(xs, ys, zs, indexing="ij")


def ell(x, y, z, c, r):
    c, r = np.array(c, np.float32), np.array(r, np.float32)
    px, py, pz = (x - c[0]), (y - c[1]), (z - c[2])
    k0 = np.sqrt((px / r[0]) ** 2 + (py / r[1]) ** 2 + (pz / r[2]) ** 2) + 1e-6
    k1 = np.sqrt((px / r[0] ** 2) ** 2 + (py / r[1] ** 2) ** 2 + (pz / r[2] ** 2) ** 2) + 1e-6
    return k0 * (k0 - 1) / k1


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def caps(x, y, z, a, b, r):
    a, b = np.array(a, np.float32), np.array(b, np.float32)
    d = b - a
    t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d @ d), 0, 1)
    return np.sqrt((x - a[0] - t * d[0]) ** 2 + (y - a[1] - t * d[1]) ** 2 + (z - a[2] - t * d[2]) ** 2) - r


def noise(scale, seed):
    g = np.random.default_rng(seed)
    n = np.maximum(3, np.ceil((HI - LO) / scale).astype(int) + 2)
    base = g.standard_normal(n).astype(np.float32)
    f = [N[i] / n[i] for i in range(3)]
    out = zoom(base, f, order=2, mode="nearest", grid_mode=True)
    pad = [(0, max(0, N[i] - out.shape[i])) for i in range(3)]
    return np.pad(out, pad, mode="edge")[: N[0], : N[1], : N[2]]


BUMP = noise(0.55, 1) * 0.045 + noise(0.22, 2) * 0.016 + noise(0.1, 3) * 0.006


def turn(x, z, deg):
    # 蝶つがいを中心に、下あごの座標へ戻す
    a = np.radians(deg)
    dx, dz = x - HINGE[0], z - HINGE[2]
    c, q = np.float32(np.cos(a)), np.float32(np.sin(a))
    return HINGE[0] + dx * c + dz * q, HINGE[2] - dx * q + dz * c


def body(deg):
    ay = np.abs(Y)
    # 頭：丸く高い額と、短い上くちびる（深い海の魚）
    head = ell(X, Y, Z, (0.78, 0, 0.7), (1.22, 1.02, 0.94))
    head = smin(head, ell(X, Y, Z, (-0.1, 0, 0.44), (0.86, 0.88, 0.36)), 0.35)
    head = smin(head, ell(X, Y, Z, (-0.62, 0, 0.33), (0.42, 0.74, 0.19)), 0.2)
    head = smin(head, ell(X, ay, Z, (0.02, 0.56, 0.98), (0.4, 0.26, 0.24)), 0.24)  # 目の上の張り
    trunk = ell(X, Y, Z, (2.45, 0, 0.05), (1.8, 1.2, 1.4))
    head = smin(head, trunk, 0.5)
    # 下あご：深く、上より前へ出る
    jx, jz = turn(X, Z, deg)
    jaw = ell(jx, Y, jz, (-0.05, 0, -0.78), (1.3, 1.0, 0.52))
    jaw = smin(jaw, ell(jx, Y, jz, (-0.98, 0, -0.5), (0.42, 0.76, 0.34)), 0.26)
    jaw = smin(jaw, ell(jx, Y, jz, (0.95, 0, -0.85), (1.0, 1.05, 0.72)), 0.4)
    d = smin(head, jaw, 0.16)
    # ほお：口の角の皮
    d = smin(d, ell(X, ay, Z, (0.78, 0.82, -0.1), (0.46, 0.2, 0.56)), 0.28)
    # くり抜く：上の天井・下の舌の上・のど
    roof = ell(X, Y, Z, (-0.26, 0, 0.08), (0.96, 0.72, 0.2))
    floor = ell(jx, Y, jz, (-0.36, 0, -0.36), (1.04, 0.74, 0.27))
    mid = 0.5 * np.radians(deg)
    r = 0.32 + 0.4 * np.sin(np.radians(deg))
    throat = caps(X, Y, Z, (-0.3, 0, -0.12 - np.tan(mid) * 1.15), (2.3, 0, -0.1), np.float32(r))
    cave = smin(smin(roof, floor, 0.1), throat, 0.16)
    lip = np.minimum(np.abs(roof), np.abs(floor))
    skin = d + BUMP + 0.014 * np.sin(30 * lip) * np.exp(-lip * 4)  # 口のまわりの、くり返しのしわ
    out = smax(skin, -(cave + BUMP * 0.7), 0.05)
    # えらの切れこみ
    for i in range(3):
        g = np.abs((X - 1.72 - 0.21 * i) - 0.24 * (Z - 0.1) ** 2 + 0.1) - 0.02
        cut = np.maximum(g, np.abs(Z + 0.05) - 0.62)
        out = smax(out, -np.maximum(cut, -(ay - 0.78)), 0.05)
    # 目：くぼみと、重いまぶた
    out = smax(out, -(ell(X, ay, Z, (0.06, 0.95, 0.82), (0.25, 0.2, 0.19))), 0.05)
    out = smin(out, ell(X, ay, Z, (0.05, 0.93, 0.925), (0.29, 0.16, 0.12)), 0.05)  # 上のまぶたが、半分かぶる
    out = smin(out, ell(X, ay, Z, (0.08, 0.93, 0.665), (0.25, 0.13, 0.07)), 0.05)
    return out, cave


def tooth(p, direc, length, rad, bend, g):
    # 石柱のような歯。根もとは肉の中に埋める
    n, m = 9, 14
    direc = direc / np.linalg.norm(direc)
    up = np.array([0, 1, 0.0]) if abs(direc[1]) < 0.8 else np.array([1, 0, 0.0])
    a = np.cross(direc, up); a /= np.linalg.norm(a)
    b = np.cross(direc, a)
    vs, fs = [], []
    sq = g.uniform(0.7, 1.0)
    ph = g.uniform(0, 6.28)
    for i in range(m):
        t = i / (m - 1)
        r = rad * (1 - t ** 2.1) ** 0.7 * (1 + 0.12 * np.sin(t * 9 + ph)) + 0.002
        c = p + direc * (length * t) + bend * (t * t) * length
        for j in range(n):
            q = 2 * np.pi * j / n
            k = 1 + g.uniform(-0.11, 0.11)
            vs.append(c + a * np.cos(q) * r * k + b * np.sin(q) * r * k * sq)
    for i in range(m - 1):
        for j in range(n):
            j2 = (j + 1) % n
            fs.append((i * n + j, i * n + j2, (i + 1) * n + j2)); fs.append((i * n + j, (i + 1) * n + j2, (i + 1) * n + j))
    return np.array(vs), np.array(fs)


def teeth(deg):
    g = np.random.default_rng(11)
    V, F, base = [], [], 0
    def add(v, f):
        nonlocal base
        V.append(v); F.append(f + base); base += len(v)
    # 上：下向き
    for i, th in enumerate(np.radians(np.linspace(-98, 98, 19))):
        th += g.uniform(-0.05, 0.05)
        p = np.array([-0.12 - 0.82 * np.cos(th), 0.74 * np.sin(th), 0.32])
        ln = g.uniform(0.34, 0.66) * (1.0 if i % 3 else 1.4) * (0.62 + 0.38 * np.cos(th * 0.8))
        v, f = tooth(p, np.array([-0.16 * np.cos(th) + g.uniform(-0.12, 0.12), 0.1 * np.sin(th) + g.uniform(-0.1, 0.1), -1]), ln, g.uniform(0.05, 0.085), np.array([g.uniform(0.0, 0.3), g.uniform(-0.12, 0.12), 0]), g)
        add(v, f)
    # 下：上向き。あごといっしょに回す
    a = np.radians(deg)
    for i, th in enumerate(np.radians(np.linspace(-100, 100, 21))):
        th += g.uniform(-0.05, 0.05)
        p = np.array([-0.24 - 1.0 * np.cos(th), 0.79 * np.sin(th), -0.56])
        ln = g.uniform(0.4, 0.72) * (1.0 if i % 4 else 1.5) * (0.6 + 0.4 * np.cos(th * 0.8))
        v, f = tooth(p, np.array([-0.2 * np.cos(th) + g.uniform(-0.12, 0.12), 0.12 * np.sin(th) + g.uniform(-0.1, 0.1), 1]), ln, g.uniform(0.055, 0.095), np.array([g.uniform(0.0, 0.35), g.uniform(-0.14, 0.14), 0]), g)
        dx, dz = v[:, 0] - HINGE[0], v[:, 2] - HINGE[2]
        v = np.stack([HINGE[0] + dx * np.cos(a) - dz * np.sin(a), v[:, 1], HINGE[2] + dx * np.sin(a) + dz * np.cos(a)], 1)
        add(v, f)
    return np.concatenate(V), np.concatenate(F)


import time
T0 = time.time()
os.makedirs(OUT, exist_ok=True)
only = [int(v) for v in sys.argv[3].split(",")] if len(sys.argv) > 3 else range(len(ANGLES))
for n in only:
    d, cave = body(ANGLES[n])
    v, f, _, _ = marching_cubes(d.astype(np.float32), 0.0, spacing=tuple((HI - LO) / (N - 1)))
    v = v + LO
    idx = np.clip(((v - LO) / (HI - LO) * (N - 1)).round().astype(int), 0, N - 1)
    inner = np.clip(1 - np.abs(cave[idx[:, 0], idx[:, 1], idx[:, 2]]) / 0.07, 0, 1)
    tv, tf = teeth(ANGLES[n])
    np.savez_compressed(f"{OUT}/f{n}.npz", v=v.astype(np.float32), f=f[:, ::-1].astype(np.int32), inner=inner.astype(np.float32), tv=tv.astype(np.float32), tf=tf.astype(np.int32), deg=ANGLES[n])
    print(n, ANGLES[n], v.shape, f.shape, "%.1f秒" % (time.time() - T0), flush=True)
