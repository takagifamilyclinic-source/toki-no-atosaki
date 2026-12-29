# 後ろの絵（bk_*.webp）と奥行きの絵（dp_*.webp）の、手直し。tools/depth.py が作ったあとに、1度だけかける（かけ直す時は、もとの絵に戻してから）
# 使い方: .venv/bin/python tools/ushiro.py [名前…]（書かなければ全部）
#   ・家の戸口：外の景色に、壁の色のかたまりが残っていて、歩くと黒い点になって見えた → 見えている景色を、そのまま写す
#   ・灯台の地下の左はし：柱の後ろが、にじんだ色だった → となりの石組みを、折り返して写す
#   ・船着きの帆柱のわき：灰色のよごれが見えた → すぐとなりの絵柄を、折り返して写す
#   ・干上がった港の、難破船の後ろ：船の形がうすく残っていた → 同じ高さの、ひび割れた底と空を並べる
#   ・はじまりの渚の夜：星の映りこみは、いつも星の真下にのびる。海の遠近どおりに動かすと、歩いた時や寄った時に、ななめになった → 星の筋のまわりだけ、空と同じ遠さにする
#   ・丘の灯台の後ろ：丘のつづきに、海の色の細い線と、切れこみがあった → 丘が灯台の後ろへ下りていく形に、丘の草を写す
#   ・木のほら・洞・港の沖など：手前の幹や柱が、後ろの絵の中に浮いて残っていた（島） → 島だけを、まわりの遠い景色でうめ直す
#   ・橋のアーチ・鐘の浜の家：うめた色が、わきの景色とつながらず、黒い棒や四角い切れはしに見えた → 輪郭の線に合わせて、後ろの景色を左右に折り返して続ける。アーチの向こうには、丸い出口を描く
#   ・全部の背景：手前の物に隠れた所の外へ、うめた時の色が数点はみ出していて、すきまのふちに点々や細い線が出ていた → 見えている絵の色に替える（最後に nijimi）
#   ・鐘の浜の煙突・干上がった港の杭：つながっている屋根や桟橋より遠い扱いで、寄ると浮いたり折れたりして見えた → 近さをそろえる
import glob
import os
import sys
import cv2
import numpy as np

A = os.environ.get("BASHO", "assets/")
yomu = lambda f, k: cv2.imdecode(np.fromfile(A + f, np.uint8), k)
kaku = lambda f, im, q: cv2.imencode(".webp", im, [cv2.IMWRITE_WEBP_QUALITY, q])[1].tofile(A + f)


def ushiro(name, hako, hashira=0, soto=None, yokeru=None):
    """hako＝[左, 上, 右, 下]（1600×900 の点）の中で、手前に何も無い所は、見えている絵をそのまま写す。hashira＝絵の左のはしの、柱の幅。その後ろは、右どなりの壁の色を、横へのばす（yokeru＝[上, 下] の間は、手すりの先があるので、上下の色でつなぐ）。soto＝明るい外しか無いはずの所 [左, 上, 右, 下]（暗い点は、まわりの色でうめる）"""
    bg, bk, dp = yomu(f"bg_{name}.jpg", 1), yomu(f"bk_{name}.webp", 1), yomu(f"dp_{name}.webp", 0)
    H, W = bk.shape[:2]
    k = bg.shape[1] / 1600
    small = cv2.resize(bg, (W, H), interpolation=cv2.INTER_AREA)
    h = dp.shape[0] // 2
    ue, sita = (cv2.resize(d, (W, H), interpolation=cv2.INTER_NEAREST).astype(int) for d in (dp[:h], dp[h:]))
    m = (ue - sita < 10).astype(np.uint8)  # 手前に何も無い所
    m = cv2.erode(m, np.ones((3, 3), np.uint8))
    x0, y0, x1, y1 = (int(round(v * k * W / bg.shape[1])) for v in hako)
    w = np.zeros((H, W), np.float32)
    w[y0:y1, x0:x1] = m[y0:y1, x0:x1]
    w = np.minimum(cv2.GaussianBlur(w, (0, 0), 0.8), w)[..., None]
    out = bk * (1 - w) + small * w
    if hashira:
        n = int(round(hashira * W / 1600))
        kabe = small[:, n + 2 : n + 7].astype(np.float32).mean(1)
        if yokeru:
            a, b = (int(round(v * H / 900)) for v in yokeru)
            t = np.linspace(0, 1, b - a)[:, None]
            kabe[a:b] = kabe[a - 3 : a].mean(0) * (1 - t) + kabe[b : b + 3].mean(0) * t
        g = np.clip((n + 3 - np.arange(n + 3)) / 4, 0, 1)[None, :, None]  # 右のはしで、なだらかにつなぐ
        out[y0:y1, : n + 3] = out[y0:y1, : n + 3] * (1 - g) + kabe[y0:y1, None] * g
    out = out.round().clip(0, 255).astype(np.uint8)
    if soto:
        a, b, c, d = (int(round(v * W / 1600)) for v in soto)
        # 上のふち（鴨居の下）に残った暗い線は、すぐ下の空の色に
        for y in range(b, b + 8):
            q = out[y, a:c].max(-1) < 226
            out[y, a:c][q] = out[b + 9, a:c][q]
        kurai = np.zeros((H, W), np.uint8)
        kurai[b:d, a:c] = out[b:d, a:c].max(-1) < 196
        out = cv2.inpaint(out, cv2.dilate(kurai, np.ones((5, 5), np.uint8)), 5, cv2.INPAINT_TELEA)
    kaku(f"bk_{name}.webp", out, 82)
    print(name, "変えた点", int((np.abs(out.astype(int) - bk).max(-1) > 24).sum()))


def tonari(name, hako, migi_dake=None):
    """hako の中で、手前の物に隠れている所を、すぐ左右に見えている絵柄を折り返して、うめ直す（細い柱や帆のわき）。migi_dake＝[左, 右]：この間にある柱の後ろは、右どなりだけを写す"""
    bg, bk, dp = yomu(f"bg_{name}.jpg", 1), yomu(f"bk_{name}.webp", 1), yomu(f"dp_{name}.webp", 0)
    H, W = bk.shape[:2]
    small = cv2.resize(bg, (W, H), interpolation=cv2.INTER_AREA)
    h = dp.shape[0] // 2
    ue, sita = (cv2.resize(d, (W, H), interpolation=cv2.INTER_NEAREST).astype(int) for d in (dp[:h], dp[h:]))
    m = cv2.dilate((ue - sita >= 8).astype(np.uint8), np.ones((3, 5), np.uint8))
    x0, y0, x1, y1 = (int(round(v * H / 900)) for v in hako)
    e = small.astype(np.float32).copy()
    for y in range(y0, y1):
        r, x = m[y], x0
        while x < x1:
            if not r[x]:
                x += 1
                continue
            a = x
            while x < W - 1 and r[x]:
                x += 1
            n = x - a  # 隠れている所＝[a, x)
            i = np.arange(n)
            hidari = small[y, np.clip(a - 1 - i % max(1, min(a, 24)), 0, W - 1)].astype(np.float32)
            migi = small[y, np.clip(x + (n - 1 - i) % 24, 0, W - 1)].astype(np.float32)
            t = np.clip((i - n / 2) / 4 + 0.5, 0, 1)[:, None] if a > 0 else np.ones((n, 1))
            if migi_dake:  # 柱の左のはしから右は、ぜんぶ右どなり
                t = np.maximum(t, np.clip((a + i - migi_dake[0] * H / 900) / 2, 0, 1)[:, None] * (x <= migi_dake[1] * H / 900))
            e[y, a:x] = hidari * (1 - t) + migi * t
    w = np.zeros((H, W), np.float32)
    w[y0:y1, x0:x1] = 1
    w = cv2.GaussianBlur(w, (0, 0), 2)[..., None] * (w[..., None] > 0)
    f = cv2.GaussianBlur(e, (0, 0), sigmaX=0.01, sigmaY=0.8)  # 上下の行のちがいを、少しならす
    e = np.where(m[..., None] > 0, f, e)
    out = (bk * (1 - w) + e * w).round().clip(0, 255).astype(np.uint8)
    kaku(f"bk_{name}.webp", out, 82)
    print(name, "変えた点", int((np.abs(out.astype(int) - bk).max(-1) > 24).sum()))


def narabe(name, hako, tane, sora=None, chikai=100, hashira=None):
    """hako の中（手前の物の後ろ）を、同じ高さの、きれいな所の絵柄でうめ直す。奥行きも、そこの地面にそろえる（1600×900 の点）
    tane＝[[上, 下, 左, 右]…]：その高さでは、左〜右の絵を、折り返しながら並べる。sora＝[左, 上, 右, 下]：空ににじんだ所。左右の色を、なだらかにつなぐ
    chikai＝後ろの面が、これより手前なら（船の後ろに、また船がある所）、そのまま。hashira＝[左, 上, 右, 下]：1本の木なのに、まん中だけ奥へへこんでいる所。へこみをふさぐ（ふさがないと、木の中に、後ろの空が穴のように見える）"""
    bg, bk, dp = yomu(f"bg_{name}.jpg", 1), yomu(f"bk_{name}.webp", 1), yomu(f"dp_{name}.webp", 0)
    H, W = bk.shape[:2]
    k = H / 900
    small = cv2.resize(bg, (W, H), interpolation=cv2.INTER_AREA)
    h, w2 = dp.shape[0] // 2, dp.shape[1]
    x0, y0, x1, y1 = hako
    # 奥行き＝同じ高さの、きれいな所の地面
    kx, ky = w2 / (W / k), h / 900
    jimen = np.zeros(h)
    for a, b, l, r in tane:
        for y in range(int(a * ky), int(b * ky)):
            jimen[y] = np.median(dp[y, int(l * kx) : int(r * kx)])
    ue, sita = dp[:h].astype(int), dp[h:].astype(int)
    Y, X = np.mgrid[0:h, 0:w2]
    naka = (Y >= y0 * ky) & (Y < y1 * ky) & (X >= x0 * kx) & (X < x1 * kx) & (ue - sita >= 6)
    naosu = naka & ((sita < chikai) | (Y < (y0 + 16) * ky))
    out = dp.copy()
    out[h:][naosu] = np.minimum(np.broadcast_to(jimen[:, None], (h, w2)), ue)[naosu].round()
    if sora:
        a, b, c, d = sora
        out[h:][(Y >= b * ky) & (Y < y0 * ky) & (X >= a * kx) & (X < c * kx)] = int(np.median(dp[int(b * ky), int((a - 60) * kx) : int((a - 10) * kx)]))
    if hashira:
        a, b, c, d = hashira
        naka = (Y >= b * ky) & (Y < d * ky) & (X >= a * kx) & (X < c * kx) & (ue > 100)
        out[:h][naka] = np.maximum(cv2.morphologyEx(dp[:h], cv2.MORPH_CLOSE, np.ones((21, 21), np.uint8)), dp[:h])[naka]
    kaku(f"dp_{name}.webp", out, 101)
    # 色
    w = cv2.resize(cv2.dilate(naosu.astype(np.uint8), np.ones((3, 9), np.uint8)), (W, H), interpolation=cv2.INTER_NEAREST).astype(np.float32)
    w[: int(round(y0 * k))] = 0
    w = cv2.GaussianBlur(w, (0, 0), sigmaX=2.0, sigmaY=0.01) * (cv2.dilate(w, np.ones((1, 7), np.uint8)) > 0)
    e = bk.astype(np.float32).copy()
    for a, b, l, r in tane:
        a, b, l, r = (int(round(v * k)) for v in (a, b, l, r))
        n = r - l
        u = (np.arange(W) - r) % (2 * n)  # 右のはしで折り返す
        u = np.where(u < n, n - 1 - u, u - n) + l
        e[a:b] = small[a:b][:, u]
    iro = bk * (1 - w[..., None]) + e * w[..., None]
    if sora:
        a, b, c, d = (int(round(v * k)) for v in sora)
        t = ((np.arange(a, c) - a + 1) / (c - a + 1))[:, None]
        for y in range(b, d):
            iro[y, a:c] = iro[y, a - 4 : a].mean(0) * (1 - t) + iro[y, c : c + 4].mean(0) * t
    iro = iro.round().clip(0, 255).astype(np.uint8)
    kaku(f"bk_{name}.webp", iro, 82)
    print(name, "変えた点", int((np.abs(iro.astype(int) - bk).max(-1) > 24).sum()), "奥行き", int((out != dp).sum()))


def hoshi(name, x, y0, y1, y2, naka=26, soto=150):
    """x＝星の筋、y0＝水平線、y1＝映りこみの下のはし、y2＝もとの遠近へ戻る所（1600×900 の点）"""
    dp = yomu(f"dp_{name}.webp", 0)
    h, W = dp.shape[0] // 2, dp.shape[1]
    X = (np.arange(W) + 0.5) * 1600 / W
    Y = (np.arange(h) + 0.5) * 900 / h
    s = lambda v: np.clip(v, 0, 1) ** 2 * (3 - 2 * np.clip(v, 0, 1))
    yoko = 1 - s((np.abs(X - x) - naka) / (soto - naka))
    sora = float(np.median(dp[int((y0 - 30) * h / 900), int((x - 40) * W / 1600) : int((x + 40) * W / 1600)]))
    tate = np.where(Y < y0, 0, 1 - s((Y - y1) / (y2 - y1)))
    w = yoko[None] * tate[:, None]
    out = dp.copy()
    for o in (0, h):
        out[o : o + h] = (dp[o : o + h] * (1 - w) + sora * w).round()
    kaku(f"dp_{name}.webp", out, 101)
    print(name, "空の遠さ", sora, "変えた点", int((out != dp).sum()))


def nuru(name, *kata):
    """決めた形の中（手前の物の後ろだけ）へ、同じ高さの、きれいな所の絵柄を写す。奥行きも、そこにそろえる
    kata＝(多角形, (左, 右))…：左〜右の、見えている絵を、折り返しながら並べる（1600×900 の点）。あとに書いた形が、上にのる
    (多角形, (左, 右), 上へ) と書くと、その分だけ上の絵を写す（水の上など）。奥行きは、そのまま
    (多角形, (左, 右), ("鏡", y)) と書くと、高さ y で上下に折り返した行の、左〜右のまん中の色で塗る（アーチの向こうの出口など）。奥行きは、そのまま"""
    bg, bk, dp = yomu(f"bg_{name}.jpg", 1), yomu(f"bk_{name}.webp", 1), yomu(f"dp_{name}.webp", 0)
    H, W = bk.shape[:2]
    k, h, w2 = H / 900, dp.shape[0] // 2, dp.shape[1]
    small = cv2.resize(bg, (W, H), interpolation=cv2.INTER_AREA)
    kx, ky = w2 / (W / k), h / 900
    ana = cv2.resize(cv2.dilate((dp[:h].astype(int) - dp[h:] > 3).astype(np.uint8), np.ones((3, 5), np.uint8)), (W, H), interpolation=cv2.INTER_NEAREST) > 0
    iro, oku = bk.astype(np.float32), dp[h:].copy()
    for ten, (l, r), *ue in kata:
        P = lambda a, b: np.array([[(round(x * a * 16), round(y * b * 16)) for x, y in ten]], np.int32)
        m = np.zeros((H, W), np.uint8)
        cv2.fillPoly(m, P(k, k), 1, shift=4)
        l1, r1 = int(round(l * k)), int(round(r * k))
        u = (np.arange(W) - r1) % (2 * (r1 - l1))  # 右のはしで折り返す
        u = np.where(u < r1 - l1, r1 - l1 - 1 - u, u - (r1 - l1)) + l1
        moto = np.arange(H)
        if ue:
            moto = 2 * int(round(ue[0][1] * k)) - moto if isinstance(ue[0], tuple) else moto - int(round(ue[0] * k))
            moto = np.clip(moto, 0, H - 1)
        e = small[moto][:, u]
        if ue and isinstance(ue[0], tuple):
            e = np.broadcast_to(np.median(small[moto][:, l1:r1], axis=1)[:, None], small.shape)
        iro = np.where(((m > 0) & ana)[..., None], e, iro)
        if ue:
            continue
        d = np.zeros((h, w2), np.uint8)
        cv2.fillPoly(d, P(kx, ky), 1, shift=4)
        men = np.median(dp[:h, int(l * kx) : int(r * kx)], axis=1)  # その高さの、写す元の遠さ
        men = cv2.medianBlur(men.round().astype(np.uint8)[:, None], 5)
        oku = np.where(d > 0, np.minimum(np.broadcast_to(men, (h, w2)), dp[:h]), oku)
    iro = iro.round().clip(0, 255).astype(np.uint8)
    kaku(f"bk_{name}.webp", iro, 82)
    kaku(f"dp_{name}.webp", np.vstack([dp[:h], oku]).astype(np.uint8), 101)
    print(name, "塗った点", int((iro != bk).any(-1).sum()), "奥行き", int((oku != dp[h:]).sum()))


def shima(name, *hako, haba=90, sa=14):
    """後ろの面の中に、手前の物（木の幹など）が、近いまま浮いて残っている「島」を見つけて、まわりの遠い景色でうめ直す
    hako＝見る所 [左, 上, 右, 下]…（書かなければ全部）。島が本当にある物（丘のつづきなど）のこともあるので、目で見て、良くなる所だけを書く"""
    bg, bk, dp = yomu(f"bg_{name}.jpg", 1), yomu(f"bk_{name}.webp", 1), yomu(f"dp_{name}.webp", 0)
    h, w2 = dp.shape[0] // 2, dp.shape[1]
    U, B = dp[:h], dp[h:]
    H, W = bk.shape[:2]
    op = cv2.morphologyEx(cv2.copyMakeBorder(B, 0, 0, haba, haba, cv2.BORDER_CONSTANT, value=0), cv2.MORPH_OPEN, np.ones((1, haba), np.uint8))[:, haba:-haba]
    m = cv2.morphologyEx(((B.astype(int) - op > sa) & (U.astype(int) - B > 3)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lb, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    m = np.isin(lb, [i for i in range(1, n) if st[i][4] >= 70])
    if hako:
        naka = np.zeros((h, w2), bool)
        for x0, y0, x1, y1 in hako:
            naka[int(y0 * h / 900) : int(y1 * h / 900), int(x0 * w2 * H / W / 900) : int(x1 * w2 * H / W / 900)] = True
        m &= naka
    oku = B.astype(np.float32).copy()
    for y in np.where(m.any(1))[0]:  # 奥行き＝島の左右の、遠いほうの面
        xs, ok = np.where(m[y])[0], np.where(~m[y])[0]
        for run in np.split(xs, np.where(np.diff(xs) > 1)[0] + 1):
            a, b = ok[ok < run[0]], ok[ok > run[-1]]
            v = [float(B[y, q]) for q in ([a[-1]] if len(a) else []) + ([b[0]] if len(b) else [])]
            if v:
                oku[y, run] = min(v)
    oku = np.minimum(np.where(m, cv2.medianBlur(oku.astype(np.uint8), 5), B), U).astype(np.uint8)
    g = lambda d: cv2.resize(d, (W, H), interpolation=cv2.INTER_NEAREST)
    small = cv2.resize(bg, (W, H), interpolation=cv2.INTER_AREA)
    ana = g(U).astype(int) - g(B) > 5
    mm = (cv2.dilate(g(m.astype(np.uint8)), np.ones((7, 9), np.uint8)) > 0) & (cv2.dilate(ana.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0)
    ume = umeru(np.where(ana[..., None], bk, small), mm, np.where(ana, g(oku), g(U)) / np.float32(255), g(oku) / np.float32(255))
    w = (cv2.GaussianBlur(mm.astype(np.float32), (0, 0), 1.0) * mm)[..., None]
    kaku(f"bk_{name}.webp", (bk * (1 - w) + ume * w).round().clip(0, 255).astype(np.uint8), 82)
    kaku(f"dp_{name}.webp", np.vstack([U, oku]), 101)
    print(name, "島", int(m.sum()))


def soroe(name, *kata, sikii=20):
    """つながっている物なのに、近さがちがう所（屋根より遠い煙突、足元だけ近い杭など）を、同じ近さにそろえる
    kata＝(多角形, 近さ)…：多角形の中の、sikii より近い所を、その近さにする。近さ0＝空（中を全部、いちばん遠くにする）
    (多角形, 近さ, True) と書くと、中を全部、その近さにする（細い縄など。まわりの空もいっしょに動くが、同じ色なので見えない）
    近さを [左, 上, 右, 下] と書くと、そこ（つながっている壁など）の、まん中の近さにする"""
    dp = yomu(f"dp_{name}.webp", 0)
    h, w2 = dp.shape[0] // 2, dp.shape[1]
    b = yomu(f"bg_{name}.jpg", 0).shape
    kx, ky = w2 * b[0] / b[1] / 900, h / 900  # 奥行きの絵は、横と縦で、縮め方がわずかにちがう
    U, B = dp[:h].copy(), dp[h:].copy()
    for ten, v, *zenbu in kata:
        if isinstance(v, list):
            v = int(np.median(dp[int(v[1] * ky) : int(v[3] * ky), int(v[0] * kx) : int(v[2] * kx)]))
        m = np.zeros((h, w2), np.uint8)
        cv2.fillPoly(m, np.array([[(round((x * kx - 0.5) * 16), round((y * ky - 0.5) * 16)) for x, y in ten]], np.int32), 1, shift=4)
        U[(m > 0) & ((U > sikii) | (v == 0) | bool(zenbu))] = v
    B = np.minimum(B, U)
    kaku(f"dp_{name}.webp", np.vstack([U, B]), 101)
    print(name, "そろえた点", int((U != dp[:h]).sum()))


def sorted_range(x0, soto, hanasu, n):
    a = int(np.floor(x0 + soto * hanasu))
    return np.arange(a, a + n) if soto > 0 else np.arange(a - n + 1, a + 1)


def fuchi(name, michi, soto, haba=12, oku=70, utsusu=40, hanasu=2, heikin=None):
    """手前の物の横のふちを、絵の輪郭に合わせて、その後ろへ、外の景色を左右に折り返して続ける（同じ高さどうしなので、水平線や水面がつながる）
    michi＝輪郭の線 [(x, y)…]（上から下へ。1600×900 の点）。soto＝1（外の景色は、線の右）・-1（左）
    haba＝近さを付け直す幅。oku＝後ろへ続ける長さ。utsusu＝折り返して写す、外の景色の幅。hanasu＝輪郭のにじみをよけて、写しはじめる所
    heikin＝高さ：写す幅がせまい所は、折り返すと点々の模様になるので、行ごとのまん中の色で塗る（この高さより上は、この高さの色）"""
    bg, bk, dp = yomu(f"bg_{name}.jpg", 1), yomu(f"bk_{name}.webp", 1), yomu(f"dp_{name}.webp", 0)
    H, W = bk.shape[:2]
    k, h, w2 = H / 900, dp.shape[0] // 2, dp.shape[1]
    t, ky = w2 * k / W, h / 900  # 奥行きの絵の、横と縦の倍（わずかにちがう）
    small = cv2.resize(bg, (W, H), interpolation=cv2.INTER_AREA)
    U, B = dp[:h].copy(), dp[h:].copy()
    xs, ys = np.array([p[0] for p in michi], float), np.array([p[1] for p in michi], float)
    gyou = np.arange(int(np.ceil(ys[0] * ky - 0.5)), int(np.floor(ys[-1] * ky - 0.5)) + 1)
    e = np.interp((gyou + 0.5) / ky, ys, xs) * t  # 行ごとの、輪郭の場所
    toru = lambda D, y, a: int(np.median(D[y, np.clip((e[y - gyou[0]] + a + np.arange(4) * np.sign(a)).astype(int), 0, w2 - 1)]))
    chikai = np.array([toru(dp[:h], y, -soto * (haba * t + 1)) for y in gyou])
    tooi = np.array([toru(dp[:h], y, soto * (haba * t + 1)) for y in gyou])
    nara = lambda a: cv2.medianBlur(np.pad(a, 3, mode="edge").astype(np.uint8)[:, None], 5)[3:-3, 0].astype(int)
    chikai, tooi = nara(chikai), nara(tooi)
    X = np.arange(w2) + 0.5
    mieru = np.zeros((h, w2), np.uint8)
    for y, x0, c, f in zip(gyou, e, chikai, tooi):
        d = (X - x0) * soto  # 線からの長さ（外が＋）
        U[y, (d < 0) & (d >= -haba * t)] = c
        U[y, (d >= 0) & (d < haba * t)] = f
        naka = (d < 0) & (d >= -oku * t)
        B[y, naka] = f
        # 線の外で、見えている景色の後ろに、前の絵が残っていることがある。見えている絵と同じにしておく（線の所ににじんで出るため）
        q = (d >= 0) & (d < utsusu * t) & (np.abs(U[y].astype(int) - f) <= 10)
        B[y, q], mieru[y, q] = U[y, q], 1
    B = np.minimum(B, U)
    # 色
    iro = np.where(cv2.resize(mieru, (W, H), interpolation=cv2.INTER_NEAREST)[..., None] > 0, small, bk)
    n = max(1, int(round(utsusu * k)))
    if heikin:
        a, b = int(np.ceil(ys[0] * k)), int(np.floor(ys[-1] * k))
        naka = lambda y: np.median(small[y, sorted_range(np.interp((y + 0.5) / k, ys, xs) * k, soto, hanasu * k, n)], axis=0)
        obi = np.array([naka(max(y, int(round(heikin * k)))) for y in range(a, b)], np.float32)
        obi = cv2.GaussianBlur(obi[:, None], (0, 0), sigmaX=0.01, sigmaY=1.2, borderType=cv2.BORDER_REPLICATE)[:, 0]
    for y in range(int(np.ceil(ys[0] * k)), int(np.floor(ys[-1] * k))):
        x0 = np.interp((y + 0.5) / k, ys, xs) * k
        d = (np.arange(W) + 0.5 - x0) * soto
        naka = np.where((d < 0) & (d >= -oku * k))[0]
        if heikin:
            iro[y, naka] = obi[y - a].round()
            continue
        i = np.floor(-d[naka]).clip(0).astype(int) % (2 * n)
        i = np.where(i < n, i, 2 * n - 1 - i)
        moto = np.floor(x0 + soto * (hanasu * k + i + 0.5)).astype(int)
        iro[y, naka] = small[y, np.clip(moto, 0, W - 1)]
    kaku(f"bk_{name}.webp", iro, 82)
    kaku(f"dp_{name}.webp", np.vstack([U, B]), 101)
    print(name, "ふち", len(gyou), "行　近さを変えた点", int((U != dp[:h]).sum()))


def nijimi(name, haba=3):
    """最後に、全部の絵にかける。手前の物に隠れた所のすぐ外に、うめた時の余りの色が残っていると、すきまのふちに、点々や細い線になってにじむ
    隠れた所の中の色に、見えている絵のほうが近ければ、見えている絵に替える（輪郭の線がはみ出している所は、うめた色のほうが近いので、そのまま）"""
    bg, bk, dp = yomu(f"bg_{name}.jpg", 1), yomu(f"bk_{name}.webp", 1), yomu(f"dp_{name}.webp", 0)
    H, W = bk.shape[:2]
    h = dp.shape[0] // 2
    small = cv2.resize(bg, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32)
    ana = cv2.resize((dp[:h].astype(int) - dp[h:] > 2).astype(np.uint8), (W, H), interpolation=cv2.INTER_NEAREST)
    n = cv2.boxFilter(ana.astype(np.float32), -1, (5, 5), normalize=False)[..., None]
    naka = cv2.boxFilter(bk.astype(np.float32) * ana[..., None], -1, (5, 5), normalize=False) / np.maximum(n, 1)  # 近くの、隠れた所の中の色
    fuchi = (cv2.dilate(ana, np.ones((2 * haba + 1, 2 * haba + 1), np.uint8)) > 0) & (ana == 0)
    a, b = np.abs(small - naka).sum(2), np.abs(bk - naka).sum(2)
    kae = fuchi & (n[..., 0] > 0) & (a < b)
    kae |= (ana == 0) & ~(fuchi & (n[..., 0] > 0))
    out = np.where(kae[..., None], small, bk).round().clip(0, 255).astype(np.uint8)
    kaku(f"bk_{name}.webp", out, 74)
    return int((kae & (np.abs(small - bk).max(2) > 40)).sum())


def umeru(*a):
    # ume.py を、ちがう遠さの所からは写さないように、きびしくして使う
    if not hasattr(umeru, "m"):
        umeru.m = {}
        moto = "(14 if v > 25 else 0)"
        src = open("tools/ume.py", encoding="utf-8").read()
        assert src.count(moto) == 1
        exec(compile(src.replace(moto, moto + " + (60 if v > 16 else 0)"), "ume", "exec"), umeru.m)
    return umeru.m["ume"](*a)


SHIGOTO = {}
for n in ("home_now", "home_now_gone", "home_now_taken", "home_asa"):
    SHIGOTO[n] = lambda n=n: ushiro(n, (1100, 322, 1345, 680), soto=(1112, 321, 1402, 662))
for n in ("hillcellar_now", "hillcellar_oya", "hillcellar_yoru", "hillcellar_yu"):
    SHIGOTO[n] = lambda n=n: ushiro(n, (0, 150, 230, 640), 15, yokeru=(366, 404))
for n in ("nagisa_taiko_yoru", "nagisa_taiko_yami"):
    SHIGOTO[n] = lambda n=n: hoshi(n, 486, 450, 532, 600)
SHIGOTO["mio_now"] = lambda: tonari("mio_now", (60, 330, 320, 500), migi_dake=(186, 240))
SHIGOTO["port_dusk"] = lambda: narabe("port_dusk", (1300, 450, 1760, 640), [[450, 566, 1112, 1336], [566, 660, 1262, 1336]], sora=(1386, 414, 1474, 450), hashira=(1386, 414, 1470, 474))

TSUZUKI = {}  # 上のあとに、つづけてかける物
OKA = [(1550, 212), (1600, 214), (1640, 219), (1652, 232), (1657, 262), (1666, 330), (1678, 430)]  # 灯台の後ろへ下りていく、丘の線
for n in ("hill_now", "hill_yoru"):
    TSUZUKI[n] = lambda n=n: nuru(n, ([(1590, 205), (1722, 205), (1722, 404), (1590, 404)], (1726, 1800)), (OKA + [(1550, 430)], (1440, 1556)))
for n in ("uro_oya", "uro_oya_ato", "uro_now"):
    TSUZUKI[n] = lambda n=n: shima(n, (0, 60, 330, 660))
for n in ("home_now", "home_now_gone", "home_now_taken", "home_asa", "home_yoru"):
    TSUZUKI[n] = lambda n=n: shima(n, (0, 296, 200, 420))
for n in ("hillcellar_oya", "hillcellar_yoru", "hillcellar_yu"):
    TSUZUKI[n] = lambda n=n: (shima(n, (0, 100, 330, 258)), nuru(n, ([(0, 160), (100, 160), (100, 255), (0, 255)], (92, 128)), ([(0, 255), (52, 255), (50, 305), (0, 305)], (50, 88))))
TSUZUKI["port_past"] = lambda: nuru("port_past", ([(1236, 308), (1330, 308), (1330, 364), (1236, 364)], (1190, 1350), 64))  # 水の上に残った、岸の草むらの切れはし
TSUZUKI["seto_now"] = lambda: shima("seto_now", (0, 100, 420, 560))
TSUZUKI["kare_now"] = lambda: shima("kare_now", (640, 380, 900, 620))
TSUZUKI["kane_x_asa"] = lambda: shima("kane_x_asa", (560, 300, 1000, 560))
TSUZUKI["iwa_sail"] = lambda: shima("iwa_sail", (0, 680, 180, 860))
for n in ("shin_now", "port_dusk", "port_oya", "port_now", "port_now_pile", "port_now_dawn", "cellar3_now"):
    TSUZUKI[n] = lambda n=n: shima(n)

# 橋のアーチの、内がわの右のふち（5枚とも同じ形）。上から、天井・向こうの出口（水色）・水
ARCH = [(2296, 317), (2308, 321), (2314, 325), (2320, 329), (2332, 340), (2340, 349), (2347, 356), (2352, 366), (2358, 374), (2364, 383), (2366.5, 392), (2368.5, 402)]
DEGUCHI = [(2368.5, 402), (2371, 410), (2374.5, 420), (2375.5, 435), (2378, 444), (2379, 470), (2380, 494), (2378, 513), (2376, 530), (2376.5, 555)]
MIZU = [(2376.5, 555), (2386.5, 566), (2386.5, 592)]
MUKOU = [(2371, 409), (2375, 397), (2380, 387), (2385, 379), (2390, 373), (2400, 364), (2410, 357), (2420, 353), (2432, 350), (2445, 349), (2480, 354), (2480, 418), (2371, 418)]


def arch(n):
    fuchi(n, ARCH, -1, oku=110, utsusu=44)
    fuchi(n, DEGUCHI, -1, oku=100, utsusu=6, heikin=420)
    fuchi(n, MIZU, -1, oku=90, utsusu=44)
    nuru(n, (MUKOU, (2370, 2375), ("鏡", 420)))


# 鐘の浜の、2けん目の家の右のふち（煙突・屋根・出窓・壁）
IE = [(757, 396), (757, 400), (758.5, 408), (758.5, 435), (782, 455), (782.5, 461), (785, 465), (790, 466.5), (796, 470), (796, 476), (792.5, 477), (792.5, 523), (771, 524), (771, 576)]


KABE = [712, 450, 750, 510]


def ie(n):
    soroe(n, ([(712, 400), (762, 400), (800, 462), (800, 520), (712, 520)], KABE), ([(735, 520), (772, 520), (772, 576), (735, 576)], KABE), ([(722, 378), (766, 378), (766, 396), (731, 396), (729, 400), (722, 400)], 0), ([(712, 378), (726, 378), (726, 410), (720, 406), (712, 401)], 0))
    fuchi(n, IE, 1, haba=11, oku=70, utsusu=44)


def ie_x(n="port_x"):  # 夜の港の絵の右がわにある、同じ家と、鐘の塔の左のふち
    fuchi(n, [(2661.5, 385), (2661.5, 428), (2670, 438), (2678, 450), (2684, 462), (2684, 471), (2681, 473), (2681, 556)], 1, haba=11, oku=70, utsusu=34)
    fuchi(n, [(2756, 364), (2753, 414), (2749, 443), (2744, 497), (2741.5, 526)], -1, haba=10, oku=70, utsusu=34)


for n in ("port_now_pile", "port_now_dawn", "port_oya", "port_yoru", "port_x"):
    TSUZUKI[n] = lambda n=n, f=TSUZUKI.get(n): (f and f(), arch(n))
for n in ("kane_dusk", "kane_x_asa", "kane_x_umi"):
    TSUZUKI[n] = lambda n=n, f=TSUZUKI.get(n): (f and f(), ie(n))
TSUZUKI["port_x"] = lambda f=TSUZUKI["port_x"]: (f(), ie_x())
KUI = [([(604, 300), (640, 300), (640, 386), (604, 386)], 122), ([(632, 324), (726, 343), (726, 372), (632, 354)], 121), ([(686, 352), (722, 356), (722, 397), (686, 397)], 121, True), ([(718, 312), (758, 312), (758, 422), (718, 422)], 121), ([(820, 384), (852, 384), (852, 466), (820, 466)], 126), ([(935, 424), (972, 424), (972, 502), (935, 502)], 145)]
KUI_SORA = ([(684, 352), (726, 356), (726, 402), (684, 402)], (770, 812))  # 横木から下がった縄の後ろ


def kui(n="port_dusk"):
    soroe(n, *KUI)
    nuru(n, KUI_SORA)


TSUZUKI["port_dusk"] = lambda f=TSUZUKI["port_dusk"]: (f(), kui())

# 港の、つみ石と石段の間の水。後ろに、石段や地面の切れはしが、うすく残っていた
ISHIDAN = ([(2206, 500), (2372, 500), (2372, 594), (2348, 626), (2206, 626)], (2262, 2306))
FUCHI = ([(2206, 623), (2348, 623), (2348, 632), (2206, 632)], (2262, 2306), 9)  # 石畳のふちの、明るい線
for n in ("port_now", "port_now_pile", "port_now_dawn", "port_oya", "port_yoru", "port_x"):
    TSUZUKI[n] = lambda n=n, f=TSUZUKI[n]: (f(), nuru(n, ISHIDAN, FUCHI))

if __name__ == "__main__":
    for n in sys.argv[1:] or sorted(os.path.basename(f)[3:-5] for f in glob.glob(A + "dp_*.webp")):
        for f in (SHIGOTO, TSUZUKI):
            if n in f and not (f is SHIGOTO and os.environ.get("TSUZUKI")):  # TSUZUKI=1 で、あとの分だけ
                f[n]()
        print(n, "にじみを直した点", nijimi(n))
