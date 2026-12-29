# 後ろの絵（bk_*.webp）と奥行きの絵（dp_*.webp）の、手直し。tools/depth.py が作ったあとに、1度だけかける（かけ直しても同じ）
# 使い方: .venv/bin/python tools/ushiro.py [名前…]（書かなければ全部）
#   ・家の戸口：外の景色に、壁の色のかたまりが残っていて、歩くと黒い点になって見えた → 見えている景色を、そのまま写す
#   ・灯台の地下の左はし：柱の後ろが、にじんだ色だった → となりの石組みを、折り返して写す
#   ・船着きの帆柱のわき：灰色のよごれが見えた → すぐとなりの絵柄を、折り返して写す
#   ・干上がった港の、難破船の後ろ：船の形がうすく残っていた → 同じ高さの、ひび割れた底と空を並べる
#   ・はじまりの渚の夜：星の映りこみは、いつも星の真下にのびる。海の遠近どおりに動かすと、歩いた時や寄った時に、ななめになった → 星の筋のまわりだけ、空と同じ遠さにする
import sys
import cv2
import numpy as np

A = "assets/"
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


def narabe(name, hako, tane, sora=None, chikai=100):
    """hako の中（手前の物の後ろ）を、同じ高さの、きれいな所の絵柄でうめ直す。奥行きも、そこの地面にそろえる（1600×900 の点）
    tane＝[[上, 下, 左, 右]…]：その高さでは、左〜右の絵を、折り返しながら並べる。sora＝[左, 上, 右, 下]：空ににじんだ所。左右の色を、なだらかにつなぐ
    chikai＝後ろの面が、これより手前なら（船の後ろに、また船がある所）、そのまま"""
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


SHIGOTO = {}
for n in ("home_now", "home_now_gone", "home_now_taken", "home_asa"):
    SHIGOTO[n] = lambda n=n: ushiro(n, (1100, 322, 1345, 680), soto=(1112, 321, 1402, 662))
for n in ("hillcellar_now", "hillcellar_oya", "hillcellar_yoru", "hillcellar_yu"):
    SHIGOTO[n] = lambda n=n: ushiro(n, (0, 150, 230, 640), 15, yokeru=(366, 404))
for n in ("nagisa_taiko_yoru", "nagisa_taiko_yami"):
    SHIGOTO[n] = lambda n=n: hoshi(n, 486, 450, 532, 600)
SHIGOTO["mio_now"] = lambda: tonari("mio_now", (60, 330, 320, 500), migi_dake=(186, 240))
SHIGOTO["port_dusk"] = lambda: narabe("port_dusk", (1300, 450, 1760, 640), [[450, 566, 1112, 1336], [566, 660, 1262, 1336]], sora=(1386, 414, 1474, 450))

if __name__ == "__main__":
    for n in sys.argv[1:] or SHIGOTO:
        SHIGOTO[n]()
