# 瀬戸の洞の背景を2枚作る。もとの絵は下に平らな帯が付いていて、人がその上に浮いて見えた。
#   python tools/seto.py 出力先 [--write]
#   seto_now  ＝水の引いた洞。絵を下ろして、砂と石段と岩の床に人を立たせる
#   seto_mizu ＝奥が水の下にある洞（井戸を残す前）。岸・水面・水の底の白い石の角を描く
# もとの絵の控え＝art-raw/moto-seto/bg_seto_now.jpg。かけたあとは python tools/depth.py seto_now seto_mizu
import os, shutil, sys
import cv2
import numpy as np
from PIL import Image

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
H, W = 900, 1600
SAGE = 125  # 絵を下ろす量
SOKO = 673  # もとの絵で、洞の床が終わる行（この下は平らな帯）
B = 4  # 点の大きさ


def moto():
    f = "art-raw/moto-seto/bg_seto_now.jpg"
    if not os.path.exists(f):
        os.makedirs(os.path.dirname(f), exist_ok=True)
        shutil.copy2("assets/bg_seto_now.jpg", f)
    return np.asarray(Image.open(f).convert("RGB")).astype(np.float32)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def kara():
    a = moto()
    o = np.zeros_like(a)
    o[:SAGE] = a[SAGE:0:-1]
    n = min(SOKO, H - SAGE)
    o[SAGE : SAGE + n] = a[:n]
    y0 = SAGE + n
    for y in range(y0, H):  # 床の続き。折り返して、手前ほど暗く
        k = (y - y0) / (H - y0)
        o[y] = o[2 * y0 - y - 1] * (1 - 0.72 * k) + np.array([5, 17, 26]) * 0.72 * k
    return o


KISHI = [(598, 603), (622, 616), (650, 634), (676, 656), (694, 682), (706, 708), (722, 738), (748, 772), (792, 808), (846, 850), (900, 900)]  # 岸の線


def blocks(f, seed):  # 点の大きさにそろえた、横に長いゆらぎ
    r = np.random.default_rng(seed)
    n = cv2.GaussianBlur(r.normal(0, 1, (H // B, W // B)).astype(np.float32), (0, 0), sigmaX=f, sigmaY=0.6)
    n /= n.std()
    return cv2.resize(n, (W, H), interpolation=cv2.INTER_NEAREST)


def mizu():
    d = kara()
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    pts = np.array(KISHI, np.float32)
    # 岸の線を、少しゆらして点にそろえる
    ys = (np.arange(H) // B) * B
    edge = np.interp(ys, pts[:, 1], pts[:, 0], left=9999)
    wob = np.interp(ys, np.arange(0, H, 28), np.random.default_rng(4).normal(0, 5, len(np.arange(0, H, 28))))
    edge = np.where(ys < 603, 9999, np.round((edge + wob) / B) * B)
    umi = X >= edge[:, None]
    dist = X - edge[:, None]  # 岸から沖への離れ
    # 石段と欄干を、まわりの砂と岩で埋める
    dan = np.zeros((H, W), np.uint8)
    cv2.fillPoly(dan, [np.array([(470, 752), (476, 722), (500, 700), (560, 684), (620, 656), (690, 632), (760, 630), (980, 690), (980, 720), (980, 900), (300, 900), (300, 800), (440, 792), (486, 776)], np.int32)], 1)
    a = d.copy()
    # 砂：左の砂の色と粒を、横へのばして使う（奥ほど暗い）
    suna = d[750:796, 290:396]
    tile = np.concatenate([suna, suna[:, ::-1]], 1)
    tile = np.concatenate([tile, tile[::-1]], 0)
    gy = ((Y - 640) * 0.8).astype(int) % tile.shape[0]
    gx = (X + 61 * np.floor((Y - 640) * 0.8 / 46)).astype(int) % tile.shape[1]
    sand = tile[gy, gx]
    low = cv2.GaussianBlur(sand, (0, 0), 26)
    kage = 0.1 + 0.56 * smooth(500, 880, X - 0.5 * (Y - 740)) + 0.14 * smooth(740, 650, Y)
    col = np.array([146, 187, 163], np.float32) * (1 - np.clip(kage, 0, 0.8)[..., None] * np.array([1, 0.88, 0.8], np.float32))
    sand = col + (sand - low) * 0.9
    q = cv2.GaussianBlur((dan > 0).astype(np.float32), (0, 0), 7)[..., None]
    a = a * (1 - q) + sand * q
    # 奥の壁：光の届かない所へ、だんだん沈む
    yami = np.array([4, 14, 22], np.float32)
    k = smooth(470, 1010, X + 0.16 * (Y - 400))
    tx = (420 + np.abs((X - 880) % 920 - 460)).astype(int)  # 奥の岩肌（左の壁を裏返して、うっすらと）
    iwa = np.where((X > 880)[..., None], d[np.arange(H)[:, None], tx], a) * np.array([0.07, 0.12, 0.15], np.float32)
    kuro = yami + iwa * smooth(1700, 700, X)[..., None]
    wall = a * (1 - k)[..., None] + kuro * k[..., None]
    # 水
    far = np.clip((Y - 603) / (H - 603), 0, 1)
    asa = np.exp(-np.clip(dist, 0, None) / (26 + 46 * far))  # 岸の近くは浅い
    light = np.exp(-np.clip(dist, 0, None) / 330)
    base = np.array([5, 18, 28], np.float32) + np.array([22, 66, 74], np.float32) * light[..., None]
    ref_y = np.clip(603 - (Y - 603) * 1.5 + 5 * blocks(3, 5), 0, H - 1).astype(int)  # 壁の写り
    ref_x = np.clip(X + 6 * blocks(4, 6), 0, W - 1).astype(int)
    utsuri = wall[ref_y, ref_x]
    w = base * 0.72 + utsuri * 0.36
    w = w * (1 - 0.55 * asa)[..., None] + np.array([104, 142, 132], np.float32) * (0.55 * asa)[..., None]
    # 水面の筋（光の向き＝左から）
    n = blocks(7, 11)
    hi = np.clip((n - 1.15) / 0.8, 0, 1) * (0.16 + 0.84 * light) * (0.35 + 0.65 * far)
    w = w + hi[..., None] * np.array([92, 128, 120], np.float32)
    lo = np.clip((-n - 1.2) / 0.8, 0, 1)
    w = w * (1 - 0.3 * lo)[..., None]
    # 水の底の、白い石の角
    ishi = np.zeros((H, W), np.uint8)
    cv2.fillPoly(ishi, [np.array([(930, 716), (1190, 688), (1196, 724), (988, 748)], np.int32)], 255)  # 枠の上の石
    cv2.fillPoly(ishi, [np.array([(930, 716), (988, 748), (1022, 866), (962, 872)], np.int32)], 205)  # 柱の石
    cv2.line(ishi, (1062, 700), (1070, 742), 90, 5); cv2.line(ishi, (944, 790), (1004, 786), 70, 5)  # 石の継ぎ目
    r = np.random.default_rng(9)
    off = np.round(cv2.resize(cv2.GaussianBlur(r.normal(0, 1, (H // B, 1)).astype(np.float32), (1, 3), 0), (1, H), interpolation=cv2.INTER_NEAREST) * 7).astype(int)
    ishi = np.stack([np.roll(ishi[y], off[y, 0]) for y in range(H)]).astype(np.float32) / 255
    ishi = cv2.resize(cv2.resize(ishi, (W // B, H // B), interpolation=cv2.INTER_AREA), (W, H), interpolation=cv2.INTER_NEAREST)
    kie = np.exp(-np.hypot(X - 950, (Y - 726) * 1.5) / 130) * (0.85 + 0.25 * np.clip(n, -1, 1))
    w = w * (1 - 0.6 * ishi * kie)[..., None] + np.array([158, 192, 184], np.float32) * (0.6 * ishi * kie)[..., None]
    o = np.where(umi[..., None], w, wall)
    # 岸の白い線と、寄せた跡
    seg = blocks(5, 21)
    line = umi & (dist < B * (1.2 + 0.5 * seg)) & (Y > 608)
    o = np.where((line & (seg > -1.1))[..., None], o * 0.5 + np.array([176, 212, 202], np.float32) * 0.5, o)
    ura = umi & (dist > 26 + 18 * far + 5 * seg) & (dist < 26 + 18 * far + 5 * seg + B) & (seg > 0.1) & (Y > 640)
    o = np.where(ura[..., None], o * 0.6 + np.array([150, 194, 184], np.float32) * 0.4, o)
    nure = ~umi & (dist > -(16 + 22 * far)) & (Y > 640) & (X > 560)
    o = np.where(nure[..., None], o * np.array([0.66, 0.78, 0.82], np.float32), o)  # 濡れた砂
    k = np.clip((Y - 800) / 100, 0, 1)[..., None]  # いちばん手前は暗く
    return o * (1 - 0.6 * k) + yami * 0.6 * k


if __name__ == "__main__":
    out = sys.argv[1]
    for n, f in (("seto_now", kara), ("seto_mizu", mizu)):
        im = Image.fromarray(np.clip(f(), 0, 255).astype(np.uint8))
        im.save(os.path.join(out, "s_" + n + ".png"))
        if "--write" in sys.argv:
            im.save(f"assets/bg_{n}.jpg", quality=88, optimize=True)
            print(n, im.size, os.path.getsize(f"assets/bg_{n}.jpg") // 1024, "KB")
