# 手前の物を消した跡を、まわりの絵柄を写してうめる（ぼかさない）。tools/depth.py が使う。
# やりかた＝「どれだけ横（少しだけ縦）にずらした絵を写すと、穴のまわりといちばんよく続くか」を、
#   小さくした絵で全部のずらし方について調べ、見つけたずらし方だけを、大きい絵で細かく合わせ直す。
#   写してよいのは、穴でない所だけ。奥行きが近い所を選ぶ（家のかべを空に写さない）。縦のずれは小さく（水平線がずれない）
import cv2
import numpy as np

BIG = 1e6


def solve(T, S, hole, near, back, cands, R, edge_w, frame=None):
    """cands のずらし方 (dy, dx) から、穴の点ごとにいちばん合うものを選ぶ。返り値＝選んだ番号・そのときの合わなさ"""
    h, w = hole.shape
    k = (2 * R + 1, 2 * R + 1)
    py = max(1, max(abs(int(c[0])) for c in cands))
    px = max(1, max(abs(int(c[1])) for c in cands))
    ok = cv2.erode((~hole).astype(np.uint8), np.ones(k, np.uint8), borderType=cv2.BORDER_CONSTANT, borderValue=1)
    pad = lambda a, kind: cv2.copyMakeBorder(a, py, py, px, px, kind, value=0)
    Sp, okp, nrp = pad(S, cv2.BORDER_REPLICATE), pad(ok, cv2.BORDER_CONSTANT), pad(near, cv2.BORDER_REPLICATE)
    dist = cv2.distanceTransform(hole.astype(np.uint8), cv2.DIST_L2, 3)
    conf = np.where(hole, np.maximum(0.1, edge_w ** -dist), 1.0).astype(np.float32)
    inv = 1.0 / np.maximum(1e-3, cv2.boxFilter(conf, -1, k, normalize=False, borderType=cv2.BORDER_CONSTANT))
    lut = np.array([[260.0 * max(0.0, v / 255 - 0.03) ** 2 + (14 if v > 25 else 0) for v in range(256)]], np.float32)
    mix = np.full((1, 3), 1 / 3, np.float32)
    best = np.full((h, w), BIG, np.float32)
    pick = np.zeros((h, w), np.int32)
    if frame:  # この四角の中だけを調べる
        y0, y1, x0, x1 = frame[0].start, frame[0].stop, frame[1].start, frame[1].stop
    else:
        ys, xs = np.where(cv2.dilate(hole.astype(np.uint8), np.ones(k, np.uint8)) > 0)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    box = (slice(y0, y1), slice(x0, x1))
    Tb, cb, ib, bb, tb, pb = T[box], conf[box], inv[box], back[box], best[box], pick[box]
    for i, (dy, dx) in enumerate(cands):
        at = (slice(py + dy + y0, py + dy + y1), slice(px + dx + x0, px + dx + x1))
        ov = okp[at]
        if not ov.any():
            continue
        d = cv2.transform(cv2.absdiff(Tb, Sp[at]), mix).astype(np.float32)
        c = cv2.boxFilter(d * cb, -1, k, normalize=False, borderType=cv2.BORDER_CONSTANT) * ib
        c += lut[0][cv2.absdiff(nrp[at], bb)]
        c += 0.55 * abs(dy) * (112 / h) + 1.6 * abs(dx) / h
        c[ov == 0] = BIG
        m = c < tb
        tb[m] = c[m]
        pb[m] = i
    return pick, best


def copy(T, S, hole, cands, pick, best):
    y, x = np.where(hole & (best < BIG))
    c = np.asarray(cands)[pick[y, x]]
    out = T.copy()
    out[y, x] = S[y + c[:, 0], x + c[:, 1]]
    return out


def rows(a, m, near, back):
    """はじめの仮の色：同じ高さの、左右のいちばん近い点（奥行きが後ろの面に近い所）からつなぐ。水平線・波打ちぎわがまっすぐ通る"""
    h, w = m.shape
    out = cv2.inpaint(a, m.astype(np.uint8), 3, cv2.INPAINT_TELEA).astype(np.float32)
    src = cv2.blur(a, (1, 1)).astype(np.float32)
    n, b = near.astype(np.int32), back.astype(np.int32)
    for y in range(h):
        xs = np.where(m[y])[0]
        ok = np.where(~m[y])[0]
        if not len(xs) or not len(ok):
            continue
        for run in np.split(xs, np.where(np.diff(xs) > 1)[0] + 1):
            want = np.median(b[y, run])
            l = ok[(ok < run[0]) & (n[y, ok] < want + 14)]
            r = ok[(ok > run[-1]) & (n[y, ok] < want + 14)]
            l, r = (l[-1] if len(l) else None), (r[0] if len(r) else None)
            if l is None and r is None:
                continue
            if l is None or r is None:
                out[y, run] = src[y, r if l is None else l]
            else:
                u = ((run - l) / (r - l))[:, None]
                out[y, run] = src[y, l] * (1 - u) + src[y, r] * u
    return np.clip(out, 0, 255).astype(np.uint8)


def common(cands, pick, best, hole, top):
    n = np.bincount(pick[hole & (best < BIG)], minlength=len(cands))
    order = np.argsort(-n)[:top]
    return [tuple(int(v) for v in cands[i]) for i in order if n[i] > 0]


def ume(im, hole, near, back):
    hole = hole > 0
    if not hole.any():
        return im.copy()
    near, back = [np.clip(a * 255, 0, 255).astype(np.uint8) for a in (near, back)]
    pyr = [(im, hole, near, back)]
    for _ in range(2):
        a, m, n, b = pyr[-1]
        h, w = m.shape[0] // 2, m.shape[1] // 2
        k = cv2.resize((~m).astype(np.float32), (w, h), interpolation=cv2.INTER_AREA)
        s = cv2.resize(a.astype(np.float32) * (~m)[..., None], (w, h), interpolation=cv2.INTER_AREA) / np.maximum(k, 1e-3)[..., None]
        pyr.append((np.clip(s, 0, 255).astype(np.uint8), k < 0.6, cv2.resize(n, (w, h), interpolation=cv2.INTER_NEAREST), cv2.resize(b, (w, h), interpolation=cv2.INTER_AREA)))
    # いちばん小さい絵：全部のずらし方
    a, m, n, b = pyr[2]
    h, w = m.shape
    if (~m).mean() < 0.12 or not m.any():
        return cv2.inpaint(im, hole.astype(np.uint8), 4, cv2.INPAINT_TELEA)
    T = rows(a, m, n, b)
    reach = min(w - 8, int(1.7 * h))
    allc = [(dy, dx) for dy in range(-5, 6) for dx in range(-reach, reach + 1) if abs(dx) > 1 or abs(dy) > 1]
    for it in range(4):
        pick, best = solve(T, a, m, n, b, allc, 3, 1.35 if it < 2 else 1.15)
        if it == 0 and (m & (best >= BIG)).any():  # 横に写せる所が無い点（画面の上いっぱいの葉など）は、縦にも広く探す
            more = [(dy, dx) for dy in list(range(-14, -5)) + list(range(6, 15)) for dx in range(-reach, reach + 1, 2)]
            p2, b2 = solve(T, a, m, n, b, more, 3, 1.35)
            lost = m & (best >= BIG) & (b2 < BIG)
            pick, best, allc = np.where(lost, p2 + len(allc), pick), np.where(lost, b2, best), allc + more
        T = copy(T, a, m, allc, pick, best)
        last = allc
        allc = common(allc, pick, best, m, 1200 if it == 0 else 600 if it == 1 else 300)
    # 大きい絵：横に区切り、その区画で選ばれたずらし方と、そのとなり（±1）だけを調べる
    offs = np.asarray(last)[pick]
    known = m & (best < BIG)
    for lv in (1, 0):
        a, m, n, b = pyr[lv]
        h, w = m.shape
        T = np.where(m[..., None], cv2.resize(T, (w, h), interpolation=cv2.INTER_LINEAR), a)
        up = lambda v: np.repeat(np.repeat(v, 2, 0), 2, 1)
        offs, known = up(offs)[:h, :w] * 2, up(known)[:h, :w]
        fy, fx = h - offs.shape[0], w - offs.shape[1]
        if fy or fx:
            offs = np.pad(offs, ((0, fy), (0, fx), (0, 0)), mode="edge")
            known = np.pad(known, ((0, fy), (0, fx)), mode="edge")
        for it in range(2 if lv else 1):
            out, no, nk = T.copy(), offs.copy(), np.zeros((h, w), bool)
            ch, cw = h // 3 + 1, max(60, w // 10)
            for ty in range(0, h, ch):
                for tx in range(0, w, cw):
                    tile = (slice(ty, min(h, ty + ch)), slice(tx, min(w, tx + cw)))
                    if not m[tile].any():
                        continue
                    wide = (slice(max(0, ty - ch // 2), min(h, ty + ch + ch // 2)), slice(max(0, tx - cw // 2), min(w, tx + cw + cw // 2)))
                    use = offs[wide][m[wide] & known[wide]]
                    if not len(use):
                        use = offs[m & known]
                    v, cnt = np.unique(use, axis=0, return_counts=True)
                    v = v[np.argsort(-cnt)[:40]]
                    more = {(int(p) + ey, int(q) + ex): 1 for p, q in v for ey in (-1, 0, 1) for ex in (-1, 0, 1)}
                    cs = list(more)
                    r = 3
                    fr = (slice(max(0, ty - 2 * r), min(h, ty + ch + 2 * r)), slice(max(0, tx - 2 * r), min(w, tx + cw + 2 * r)))
                    pk, bs = solve(T, a, m, n, b, cs, r, 1.12, fr)
                    if lv == 0:  # しあげ：細かいちらつきを、まわりの多いほうへそろえる
                        flat = cv2.medianBlur(pk[fr].astype(np.uint16), 5).astype(np.int32)
                        yy, xx = np.mgrid[fr[0].start:fr[0].stop, fr[1].start:fr[1].stop]
                        c = np.asarray(cs)[flat]
                        sy, sx = yy + c[..., 0], xx + c[..., 1]
                        good = (sy >= 0) & (sy < h) & (sx >= 0) & (sx < w)
                        good &= ~m[np.clip(sy, 0, h - 1), np.clip(sx, 0, w - 1)]
                        pk[fr] = np.where(good, flat, pk[fr])
                    c = np.asarray(cs)[pk[tile]]
                    yy, xx = np.mgrid[tile[0].start:tile[0].stop, tile[1].start:tile[1].stop]
                    do = m[tile] & (bs[tile] < BIG)
                    sy, sx = np.clip(yy + c[..., 0], 0, h - 1), np.clip(xx + c[..., 1], 0, w - 1)
                    out[tile] = np.where(do[..., None], a[sy, sx], out[tile])
                    no[tile], nk[tile] = c, do
            T, offs, known = out, no, nk
    left = m & ~known
    return cv2.inpaint(T, left.astype(np.uint8), 3, cv2.INPAINT_TELEA) if left.any() else T
