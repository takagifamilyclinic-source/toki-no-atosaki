# 背景の奥行きの「裂け目」さがし。src/relief.js と同じ計算を手もとでして、
# 手前の物のかげから出てきた所（後ろをうめた絵 bk_*.webp）の色が、となりの奥の面と大きくちがう所を洗い出す。
#   python tools/sakeme.py 出力先 [名前…]      （名前なし＝全部。出力先に、点の大きい順の切り出し sakeme_*.jpg と一覧 sakeme.txt）
import glob, os, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
FAR, NEAR, RW, TOP = 0.115, 0.08, 1280, 100
S = 2  # 何点おきに調べるか


def load(name):
    im = cv2.imdecode(np.fromfile(f"assets/bg_{name}.jpg", np.uint8), 1)
    bk = cv2.imdecode(np.fromfile(f"assets/bk_{name}.webp", np.uint8), 1)
    dp = cv2.imdecode(np.fromfile(f"assets/dp_{name}.webp", np.uint8), 0)
    w = im.shape[1] * 900 / im.shape[0]
    return im, bk, dp, w


def view(name, x0, e, data=None):
    """画面（S 点おき）の色・うしろの絵を使った所・奥行きのずれ"""
    im, bk, dp, w = data or load(name)
    h2 = dp.shape[0] // 2
    a, b = dp[:h2].astype(np.float32) / 255, dp[h2:].astype(np.float32) / 255
    sm = cv2.resize(dp[:h2], (320, 90), interpolation=cv2.INTER_LINEAR)
    g = float(np.clip(np.median(sm[69:72]) / 255, 0.1, 0.9))
    span = w - RW
    piv = RW * (0.25 + 0.5 * (np.clip(x0 / span, 0, 1) if span > 40 else 0.5))
    ys = np.arange(TOP, TOP + 720, S)
    sx = np.arange(0, RW, S).astype(np.float32)[None] + 0.5
    row = np.clip((ys * h2 / 900).astype(int), 0, h2 - 1)[:, None]

    def rel(m, X):
        q = m[row, np.clip((X * m.shape[1] / w).astype(int), 0, m.shape[1] - 1)] - g
        return np.where(q < 0, q / g * FAR, q / (1 - g) * NEAR)

    def at(r):
        X = x0 + piv + (sx - piv - e * r) / (1 + r)
        return np.where(X < 0, -X, np.where(X > w, 2 * w - X, X))

    n = 40
    st = (FAR + NEAR) / n
    shape = (len(ys), sx.shape[1])
    hi = np.full(shape, NEAR, np.float32)
    lo = hi - st
    done = np.zeros(shape, bool)
    for _ in range(n + 1):
        hit = rel(a, at(lo)) >= lo
        done |= hit
        if done.all():
            break
        hi = np.where(done, hi, lo)
        lo = np.where(done, lo, lo - st)
    for _ in range(5):
        m = 0.5 * (lo + hi)
        q = rel(a, at(m)) >= m
        lo, hi = np.where(q, m, lo), np.where(q, hi, m)
    X = at(lo)
    pick = lambda t, X: t[np.clip((ys * t.shape[0] / 900).astype(int), 0, t.shape[0] - 1)[:, None], np.clip((X * t.shape[1] / w).astype(int), 0, t.shape[1] - 1)]
    c = pick(im, np.clip(X, 1, w - 1))
    ura = rel(a, X) - lo > 0.008
    r = lo
    for _ in range(5):
        r = np.minimum(rel(b, at(r)), lo)
    Xb = np.clip(at(r), 1, w - 1)
    use = ura & (rel(a, Xb) - rel(b, Xb) > 0.004)
    c = np.where(use[..., None], pick(bk, Xb), np.where(ura[..., None], pick(im, Xb), c))
    return c, use, np.where(ura, r, lo)


def score(c, use, r):
    """裂け目ごとに、奥の側のとなりの色との差（大きいほど目立つ）"""
    out = np.zeros(use.shape, np.float32)
    f = c.astype(np.float32)
    H, W = use.shape
    for y in range(H):
        u = use[y]
        if not u.any():
            continue
        d = np.diff(np.concatenate([[0], u.astype(np.int8), [0]]))
        for s, t in zip(np.where(d == 1)[0], np.where(d == -1)[0]):
            if t - s < 2:
                continue
            L, R = (max(0, s - 9), s), (t, min(W, t + 9))
            rl = np.median(r[y, L[0]:L[1]]) if L[1] > L[0] else 9
            rr = np.median(r[y, R[0]:R[1]]) if R[1] > R[0] else 9
            q = L if rl <= rr else R
            if q[1] <= q[0]:
                continue
            far = np.median(f[y, q[0]:q[1]], 0)
            out[y, s:t] = np.abs(np.median(f[y, s:t], 0) - far).mean()
    return out


def one(name):
    data = load(name)
    w = data[3]
    span = max(0, w - RW)
    best = []
    for k in ((0, 0.5, 1) if span < 500 else (0, 0.25, 0.5, 0.75, 1)):
        for e in (-45, 45):
            c, use, r = view(name, span * k, e, data)
            q = score(c, use, r)
            # まとまり（縦横のかたまり）で数える
            m = cv2.boxFilter(np.clip(q - 26, 0, 60), -1, (41, 41), normalize=False, borderType=cv2.BORDER_CONSTANT)
            y, x = np.unravel_index(int(m.argmax()), m.shape)
            best.append((float(m[y, x]), k, e, int(x), int(y)))
    best.sort(reverse=True)
    v, k, e, x, y = best[0]
    c, use, r = view(name, span * k, e, data)
    x, y = np.clip(x, 100, c.shape[1] - 100), np.clip(y, 60, c.shape[0] - 60)
    cut = c[y - 60 : y + 60, x - 100 : x + 100].astype(np.uint8)
    mark = cut.copy()
    mark[use[y - 60 : y + 60, x - 100 : x + 100]] = (255, 0, 255)
    return name, v, k, e, x * S, y * S, cut, mark


if __name__ == "__main__":
    out = sys.argv[1]
    names = sys.argv[2:] or sorted(os.path.basename(f)[3:-5] for f in glob.glob("assets/dp_*.webp"))
    with ProcessPoolExecutor(max_workers=10) as ex:
        res = sorted(ex.map(one, names), key=lambda q: -q[1])
    with open(os.path.join(out, "sakeme.txt"), "w") as f:
        for n, v, k, e, x, y, *_ in res:
            f.write(f"{n:16s} {v:9.0f} 視点{k:.2f} ゆれ{e:+d} 画面({x},{y})\n")
    for p in range(0, min(len(res), 48), 12):
        o = np.full((6 * 246, 2 * 806, 3), 50, np.uint8)
        for i, (n, v, k, e, x, y, cut, mark) in enumerate(res[p : p + 12]):
            z = np.hstack([cv2.resize(cut, (400, 240), interpolation=cv2.INTER_NEAREST), cv2.resize(mark, (400, 240), interpolation=cv2.INTER_NEAREST)])
            cv2.putText(z, f"{n} {v:.0f} {k:.2f} {e:+d} ({x},{y})", (4, 14), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 255, 255), 1)
            yy, xx = i // 2 * 246, i % 2 * 806
            o[yy : yy + 240, xx : xx + 800] = z
        cv2.imwrite(os.path.join(out, f"sakeme_{p // 12}.jpg"), o, [cv2.IMWRITE_JPEG_QUALITY, 88])
    print(open(os.path.join(out, "sakeme.txt")).read())
