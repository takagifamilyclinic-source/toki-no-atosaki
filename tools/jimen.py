# のっぺりした砂と土に、起伏・小石・すじを足す（手もとの加工だけ。もとの絵＝art-raw/*_hira.jpg）
#   .venv/bin/python tools/jimen.py
import numpy as np
from PIL import Image, ImageFilter

DOT = 4  # この絵の1ドット


def noise(rng, h, w, sy, sx):
    """粗いマス（sy×sx）の乱数を、なめらかにのばす"""
    g = rng.random((int(h / sy) + 3, int(w / sx) + 3)).astype(np.float32)
    y, x = np.arange(h) / sy, np.arange(w) / sx
    yi, xi = y.astype(int), x.astype(int)
    f = lambda t: t * t * (3 - 2 * t)
    fy, fx = f(y - yi)[:, None], f(x - xi)[None, :]
    a, b = g[yi][:, xi], g[yi][:, xi + 1]
    c, d = g[yi + 1][:, xi], g[yi + 1][:, xi + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def jimen(name, y0, base, tol, tones, stones, seed, ripple=0.0):
    im = Image.open(f"art-raw/{name}_hira.jpg").convert("RGB")
    a = np.asarray(im).astype(np.float32)
    H, W = a.shape[:2]
    # 平らな所だけ：色が地面に近く、まわりにも物が無い
    near = (np.abs(a - np.array(base, np.float32)).max(-1) < tol).astype(np.uint8) * 255
    near[:y0] = 0
    m = Image.fromarray(near).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MinFilter(13))
    m = np.asarray(m.filter(ImageFilter.GaussianBlur(5))).astype(np.float32) / 255
    h, w = (H - y0) // DOT, W // DOT
    rng = np.random.default_rng(seed)
    # 奥は細かく、手前は大きく：行ごとに、のばし方を変える
    v = np.linspace(0, 1, h)[:, None]
    far = 0.55 * noise(rng, h, w, 1.6, 13) + 0.45 * noise(rng, h, w, 1.1, 5)
    close = 0.55 * noise(rng, h, w, 3.4, 26) + 0.45 * noise(rng, h, w, 1.4, 8)
    n = far * (1 - v) + close * v
    big = noise(rng, h, w, 9, 60)  # 大きなむら。すじの多い所と、少ない所
    if ripple:
        yy = np.arange(h)[:, None] + 2.2 * noise(rng, h, w, 7, 22) * 2
        n = n + ripple * np.sin(yy * (1.9 - 0.8 * v)) * (big > 0.46)
    d = np.zeros((h, w, 3), np.float32)
    for lo, hi, col in tones:
        k = (n + (big - 0.5) * 0.34 > lo) & (n + (big - 0.5) * 0.34 <= hi)
        d[k] = col
    # 小石。上に光、下に影
    yose = noise(rng, h, w, 12, 34)  # 小石は、寄り集まる所と、無い所がある
    for _ in range(stones * 3):
        y = int(rng.integers(2, h - 3))
        x = int(rng.integers(3, w - 6))
        if rng.random() > max(0.02, (yose[y, x] - 0.5) * 1.5):
            continue
        r = 1 + int(rng.random() < 0.25 + 0.4 * y / h) + int(rng.random() < 0.12 * y / h)
        c = rng.choice([-34, -24, -14, 16])
        d[y, x : x + r + 1] = c + 16
        if r > 1:
            d[y + 1, max(0, x - 1) : x + r + 2] = c
        d[y + (2 if r > 1 else 1), x : x + r + 2] = -30
    d = np.kron(d, np.ones((DOT, DOT, 1), np.float32))
    o = a.copy()
    hh, ww = d.shape[:2]
    o[y0 : y0 + hh, :ww] += d * m[y0 : y0 + hh, :ww, None]
    # いちばん手前は、少し暗く
    fall = np.clip((np.arange(H) - (H - 110)) / 110, 0, 1)[:, None, None] * 0.10
    o = o * (1 - fall * m[..., None])
    Image.fromarray(np.clip(o, 0, 255).astype(np.uint8)).save(f"assets/{name}.jpg", quality=90)


# 昔の浜：風のすじと、波が残した細い線
jimen("bg_port_past", 560, (177, 156, 119), 22, [(-1, 0.30, (-20, -20, -17)), (0.30, 0.385, (-9, -9, -8)), (0.66, 0.74, (7, 7, 6)), (0.74, 9, (13, 12, 9))], 150, 11, 0.09)
# 夕暮れの丘：かわいた土
jimen("bg_hill_dusk", 700, (163, 131, 102), 24, [(-1, 0.30, (-24, -22, -17)), (0.30, 0.40, (-11, -10, -7)), (0.65, 0.73, (7, 5, 3)), (0.73, 9, (13, 9, 5))], 90, 5)
# 澪標の昔の砂地：しめった、ふみかためた砂
jimen("bg_mio_past", 640, (131, 117, 94), 20, [(-1, 0.30, (-15, -14, -12)), (0.30, 0.385, (-7, -7, -6)), (0.66, 0.74, (6, 6, 5)), (0.74, 9, (11, 10, 8))], 90, 23, 0.07)
# 磯の昔の浜：灰いろの砂に、砂利
jimen("bg_iso_past", 690, (106, 101, 90), 22, [(-1, 0.31, (-15, -14, -12)), (0.31, 0.40, (-7, -7, -6)), (0.65, 0.73, (6, 6, 6)), (0.73, 9, (12, 11, 10))], 170, 31)
