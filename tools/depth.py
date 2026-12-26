# 背景の1枚絵から、奥行きの絵（dp_*.webp）と、手前の物の後ろをうめた絵（bk_*.webp）を作る。
# 使い方: python tools/depth.py 名前…（例 port_now home_now）／ python tools/depth.py --list（一覧 src/data/depths.js を書き直すだけ）
# 推定は PC の中だけで動く（通信なし）。モデル＝art-raw/depth-model/model.onnx
#   Depth Anything V2 Small（Apache-2.0）。無くなったら Hugging Face の onnx-community/depth-anything-v2-small から onnx/model.onnx を置く
# 推定の結果は art-raw/depth/ に控える。背景の絵を描き直したら、その .npy を消してからかけ直す
import glob, os, sys, time
import cv2
import numpy as np
from ume import ume
from scipy.ndimage import median_filter
from age import AGE  # 上へ詰めた絵（FIX の座標は、詰める前の絵で書いてある）
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
REACH = 112  # 後ろの絵を用意しておく幅（絵の高さ900で数えた点。relief.js のずれの最大より大きく）
THR = 0.05  # これより大きい段差を「手前の物のふち」とみなす
ker = lambda w, h: cv2.getStructuringElement(cv2.MORPH_RECT, (w, h))
session = None
if os.name == "nt":  # 長くかかるので、ほかの作業のじゃまをしない低い優先度で
    import ctypes; ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)
else: os.nice(10)
# 推定が苦手な所の手直し。[多角形（高さ900の絵の座標）, 奥行き]。奥行きの書き方は3つ
#   0〜1 の数＝その値の1枚の板にする（斜めに開いた扉など）／(x, y)＝その点と同じ奥行きにする（塔を船とひと続きに）
#   ["row", 下限]＝下限より手前の物を、高さごとに同じ奥行きへそろえる（枝・綱・柱が入り組んだ所）
FIX = {"home_now": [([(1296, 338), (1392, 316), (1392, 682), (1296, 646)], .47), ([(901, 0), (979, 0), (979, 792), (901, 792)], .9)]}
for _n in ("home_now_taken", "home_now_gone", "home_asa", "home_yoru", "kuchi_naka"): FIX[_n] = FIX["home_now"]
TOWER = [([(1243, 80), (1402, 80), (1402, 300), (1428, 365), (1243, 265)], (1200, 330))]
for _n in ("kare_now", "kare_now_ok", "kare_kodai"): FIX[_n] = TOWER
FIX["kare_kodai"] = TOWER + [([(1070, 322), (1092, 314), (1122, 440), (1156, 506), (1132, 506), (1086, 424)], (1170, 400)), ([(954, 162), (972, 152), (992, 156), (1064, 212), (1140, 268), (1132, 284), (1060, 258), (1000, 216), (958, 192)], (1040, 226)), ([(690, 404), (772, 404), (772, 452), (690, 452)], (740, 520))]  # 船首に巻いた綱を、船とひと続きに
FIX["shrine_dusk"] = [([(640, 100), (1600, 100), (1600, 730), (640, 730)], ["row", .2])]
FIX["hinowa"] = [([(860, 625), (1600, 625), (1600, 885), (860, 885)], ["row", .2]), ([(991, 535), (1600, 535), (1600, 745), (991, 745)], (1200, 650))]
FIX["shiro_now"] = [([(1226, 398), (1600, 398), (1600, 640), (1354, 640), (1294, 694), (1280, 694), (1280, 650), (1226, 640)], (1400, 500))]
FIX["shiro_now_ok"] = FIX["shiro_now"]
for _n in ("kane_dusk", "kane_oya", "kane_oya_ato", "kane_x_umi", "kane_x_asa", "kane_x_yoru"): FIX[_n] = [([(351, 397), (371, 397), (371, 426), (351, 426)], (330, 440))]  # 左の家の煙突を、屋根とひと続きに
# ずれの控えめ度（1＝ふつう）。帆柱や枝など、細い物が密な絵は粗が見えやすいので弱くする
GAIN = {"shimai_umi": .3, "toki_sail": .3, "mio_sail": .5, "dock_sail": .5, "shrine_dusk": .65, "hinowa": .55, "kare_kodai": .8, "uro_now": .7, "uro_oya": .7, "uro_oya_ato": .7, "tou_now": .8, "tou_oya": .8, "tou_oya_ato": .8}

HOSOI = 14  # これより細い面は「細い物」とみなす（518の高さで数えた点）。大昔の港は、船の鼻先のくぼみが広いので 22
def fix(name, d):
    h = d.shape[0]
    for pts, v in FIX.get(name, []):
        up = AGE.get(name, 0); pts = [(x, y - up) for x, y in pts]; v = (v[0], v[1] - up) if isinstance(v, tuple) else v
        m = np.zeros(d.shape, np.uint8); cv2.fillPoly(m, [np.round(np.array(pts) * h / 900).astype(np.int32)], 1); m = m > 0
        if isinstance(v, list):
            m &= d > v[1]; rows = np.array([np.median(d[y][m[y]]) if m[y].any() else np.nan for y in range(h)], np.float32)
            ok = ~np.isnan(rows); rows = np.interp(np.arange(h), np.where(ok)[0], rows[ok]).astype(np.float32)
            rows = np.maximum.accumulate(cv2.GaussianBlur(rows[:, None], (1, 0), 0, sigmaY=14)[:, 0]); d = np.where(m, rows[:, None], d).astype(np.float32)
        else: d = np.where(m, d[int(v[1] * h / 900), int(v[0] * h / 900)] if isinstance(v, tuple) else v, d).astype(np.float32)
    return d

def estimate(name, im):
    global session
    f = f"art-raw/depth/{name}.npy"
    if os.path.exists(f): return np.load(f)
    if session is None:
        import onnxruntime as ort
        o = ort.SessionOptions(); o.intra_op_num_threads = max(2, (os.cpu_count() or 8) // 4)
        session = ort.InferenceSession("art-raw/depth-model/model.onnx", o, providers=["CPUExecutionProvider"])
    h, w = im.shape[:2]; W = int(round(w * 518 / h / 14)) * 14
    x = cv2.resize(im[..., ::-1], (W, 518), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    x = (x - np.array([.485, .456, .406], np.float32)) / np.array([.229, .224, .225], np.float32)
    d = session.run(None, {session.get_inputs()[0].name: x.transpose(2, 0, 1)[None].astype(np.float32)})[0].squeeze()
    lo, hi = np.percentile(d, .5), np.percentile(d, 99.5); d = np.clip((d - lo) / (hi - lo), 0, 1).astype(np.float32)
    os.makedirs("art-raw/depth", exist_ok=True); np.save(f, d); return d

def sharpen(d):
    # ふちの中間の値を、手前か奥のどちらかへ寄せる。そのあと手前の物を輪かくの線ごと少し太らせる
    for _ in range(9):
        lo, hi = cv2.erode(d, ker(7, 5)), cv2.dilate(d, ker(7, 5)); edge = (hi - lo) > THR
        d = np.where(edge, np.where(d - lo > (hi - lo) * .42, hi, lo), d).astype(np.float32)
        d = np.where(edge, cv2.medianBlur(d, 3), d)
    big = cv2.dilate(d, ker(5, 3)); return np.where(big - d > THR, big, d).astype(np.float32)

def muki(W, H):
    # 絵の各 x について、物の左のふち・右のふちに、後ろがどれだけ広く見えうるか（relief.js の「ずれ0の柱」からの離れの最大）
    w = max(1281.0, W * 900 / H)
    X = (np.arange(W) + .5) * w / W; t = np.linspace(0, 1, 41)[:, None]; span = w - 1280
    x0 = span * t; D = X[None] - x0 - 1280 * (.25 + .5 * t); see = (X[None] >= x0 - 20) & (X[None] <= x0 + 1300)
    return np.where(see, D, 0).max(0).clip(1), (-np.where(see, D, 0).min(0)).clip(1)

def kakure(d, L):
    # 手前の物の後ろに、何が続いているか。奥行きの段差（ふち）ごとに、そのすぐ外の面が L 点ぶん後ろへ続いているとみなし、点ごとに近いほうのふちを選ぶ。
    # いちばん奥の面を使うと、灯台のわきの草地が、さらに後ろの海の色と位置で描かれて、すき間に見える
    # 返り値＝その面の奥行き、色を写す元の x（左のふち・右のふち）、右のふちの割合、ふちからの離れ（ふちが無い所は 999）
    H, W = d.shape; idx = np.arange(W)
    z = np.zeros((2, H, W), np.float32); sx = np.zeros((2, H, W), np.int32); k = np.full((2, H, W), 999, np.int32)
    for s, a in enumerate((d, d[:, ::-1])):  # 0＝左のふちから右へ、1＝裏返して右のふちから左へ
        for y in range(H):
            r = a[y]; g = 2  # ふちの前後2点をくらべる（ふちが1点ぼけていても拾う）
            up = np.where(r[g:] - r[:-g] > THR * .8)[0]
            if not len(up): continue
            up = up[np.concatenate([np.diff(up) > 1, [True]])]  # 続いている所は、いちばん手前の物に近い点
            for e in up:  # e＝奥の面の、ふちのすぐ外
                v = r[e]; hi = min(W, e + 1 + L); on = r[e + 1:hi] > v + THR * .5; on[0] = True
                n = len(on) if on.all() else int(np.argmin(on))
                if n < 2: continue
                q = r[max(0, e - 63):e + 1][::-1]; ok = np.abs(q - v) < .07; m = len(ok) if ok.all() else int(np.argmin(ok))
                if (HOSOI > 14 or m < HOSOI and not ok.all()) and r[max(0, e - (HOSOI if HOSOI > 14 else m + 6)):e + 1].min() < v - THR * .5: continue  # 細い物（船の鼻先・杭・枝）は後ろへのばさない。そのさらに奥の面が続く
                c = np.arange(n)
                if m > 7: o = 2; m -= o; u = c % (2 * m); u = np.where(u >= m, 2 * m - 1 - u, u)  # ふちの線は写さない
                else: o = m // 2; u = c * 0  # 細いすき間は、まん中の色だけ
                x = e + 1 + c; w = c < k[s, y, x]
                k[s, y, x[w]] = c[w]; z[s, y, x[w]] = v; sx[s, y, x[w]] = (e - o - u)[w]
    for s in (0, 1): z[s] = np.where(k[s] < 999, median_filter(z[s], size=(7, 1)), z[s])  # 1〜3行だけ奥行きがとんだ所は、上下にそろえる
    z[1], k[1] = z[1][:, ::-1].copy(), k[1][:, ::-1].copy(); sx[1] = W - 1 - sx[1][:, ::-1].copy()
    R, Q = muki(W, H); far = 999; two = (k[0] < far) & (k[1] < far)
    p = np.where(two, k[1] * R > k[0] * Q, k[0] < far); p = 1 - p.astype(int)  # 左のふちの面と、右のふちの面の、見えうるほう
    u = np.where(two, np.clip((k[0] - (k[0] + k[1]) * R / (R + Q)) / 10 + .5, 0, 1), p)  # 1に近いほど、右のふちの面
    return np.take_along_axis(z, p[None], 0)[0], sx, u, np.where(p > 0, k[1], k[0])

def nobasu(im, fill, m, d, L):
    # うめた絵の色が、すぐとなりの奥の面と合わない所だけ、となりの絵柄を折り返してのばす（草地に水の色が入る、灯のそばが黒くなる、などを防ぐ）
    H, W = m.shape; src = im.astype(np.float32); f = fill.astype(np.float32); Y = np.arange(H)[:, None]
    _, sx, u, k1 = kakure(d, L); u = u[..., None].astype(np.float32)
    M = src[Y, sx[0]] * (1 - u) + src[Y, sx[1]] * u
    m5 = cv2.medianBlur(M.round().astype(np.uint8), 5).astype(np.float32)  # 1〜2行だけ色がとんだ所は、まわりにそろえる
    M = np.where(np.abs(M - m5).max(-1, keepdims=True) > 24, m5, M).astype(np.float32); has = np.clip((L - k1) / 16, 0, 1).astype(np.float32) * (k1 < 900)
    blur = lambda z, a, b: cv2.GaussianBlur(z * has[..., None], a, b) / (cv2.GaussianBlur(has, a, b)[..., None] + 1e-3)
    M = blur(M, (1, 3), 0); w = np.clip((np.abs(blur(M, (0, 0), 4) - blur(f, (0, 0), 4)).mean(-1) - 9) / 10, 0, 1)
    w = np.clip(cv2.GaussianBlur(cv2.dilate(w, ker(9, 9)), (0, 0), 3) * 1.4, 0, 1) * (has > 0) * np.minimum(1, has * 2)
    out = (f * (1 - w[..., None]) + M * w[..., None]).round().clip(0, 255).astype(np.uint8)
    m5 = cv2.medianBlur(out, 5); tobi = (np.abs(out.astype(int) - m5).max(-1) > 40) & (m > 0)  # ぽつんと残った点を消す
    return np.where(tobi[..., None], m5, out)

def umi(im, fill, m, sora, soko):
    # 後ろが空と海だけの絵。大きな船の後ろをまわりから写すと、船の切れはしが空や海にうかぶので、同じ高さのきれいな所の色からならして作る
    H, W = m.shape; a = im.astype(np.float32); y0, y1 = int(sora * H / 900), int(soko * H / 900); out = fill.copy()
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); ok = (cv2.dilate(m, ker(9, 7)) == 0) & (hsv[..., 0] > 92) & (hsv[..., 0] < 118) & (hsv[..., 1] > 40)
    g = np.random.default_rng(5).normal(0, 1, (H, W)).astype(np.float32); g = cv2.GaussianBlur(g, (0, 0), sigmaX=7, sigmaY=.6); g /= g.std()
    for r0, r1, sx, sy, nz in ((0, y0, 60, 7, 0), (y0, y1, 90, 1.6, 3.2)):
        b, w = a[r0:r1] * ok[r0:r1, :, None], ok[r0:r1].astype(np.float32)
        f = lambda z: cv2.GaussianBlur(z, (0, 0), sigmaX=sx, sigmaY=sy) + 1e-4 * cv2.GaussianBlur(z, (0, 0), sigmaX=sx * 6, sigmaY=sy * 3)
        c = f(b) / np.maximum(1e-6, f(w))[..., None] + nz * g[r0:r1, :, None]
        k = cv2.GaussianBlur(cv2.dilate(m[r0:r1], ker(5, 5)).astype(np.float32), (0, 0), 1.5)[..., None]
        out[r0:r1] = (a[r0:r1] * (1 - k) + c * k).round().clip(0, 255).astype(np.uint8)
    return out

UMI = {"kare_kodai": (415, 716)}  # 水平線、海の下のはし

def make(name):
    global HOSOI; HOSOI = 22 if name == "kare_kodai" else 14
    t = time.time(); im = cv2.imdecode(np.fromfile(f"assets/bg_{name}.jpg", np.uint8), 1)
    d = estimate(name, im).copy(); h, w = d.shape
    d = fix(name, sharpen(fix(name, d))); r = int(REACH * max(.3, GAIN.get(name, 1)) * h / 900)  # ずれが小さい絵は、すぐ後ろの面だけを使う
    # 後ろの奥行き＝左右 REACH のあいだで、いちばん奥の値
    low = cv2.erode(d, ker(2 * r + 1, 3)); hole = cv2.dilate((d - low > THR).astype(np.uint8), ker(7, 5))
    back = cv2.inpaint((np.where(hole > 0, low, d) * 255).astype(np.uint8), hole, 3, cv2.INPAINT_TELEA).astype(np.float32) / 255
    back = np.where(hole > 0, np.minimum(np.minimum(back, low + THR), d), d)
    z, _, _, k = kakure(d, int(76 * h / 450)); z = cv2.medianBlur((z * 255).round().astype(np.uint8), 5).astype(np.float32) / 255
    back = np.where(k < 900, np.minimum(z, d), back).astype(np.float32); hole = hole | (k < 900)
    # 後ろの色＝半分の大きさで、手前の物を消し、まわりの絵柄を写してうめる（ume.py）。物の内側の色が混ざらないよう、内側へ広めに消す
    deep = (cv2.dilate(d, ker(3, 3)) - cv2.erode(d, ker(6 * r + 1, 3)) > THR).astype(np.uint8)
    wide = (cv2.dilate(hole, ker(2 * r + 1, 1)) & deep) | hole
    H = 450; W = int(im.shape[1] * H / im.shape[0]); m = cv2.resize(wide, (W, H), interpolation=cv2.INTER_NEAREST)
    im2, d2, b2 = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA), cv2.resize(d, (W, H), interpolation=cv2.INTER_NEAREST), cv2.resize(back, (W, H), interpolation=cv2.INTER_AREA)
    fill = nobasu(im2, ume(im2, m, d2, b2), m, d2, 76)
    if name in UMI: fill = umi(im2, fill, m, *UMI[name])
    if os.path.exists(f"art-raw/depth/{name}_ura.npy"):  # うしろを計算で描いてある絵（tools/shimai.py）は、それを使う
        back = np.minimum(np.load(f"art-raw/depth/{name}_ura.npy"), d); fill = cv2.resize(cv2.imdecode(np.fromfile(f"art-raw/depth/{name}_ura.png", np.uint8), 1), (W, H), interpolation=cv2.INTER_AREA)
    g = np.median(d[int(h * .767):int(h * .8)]); k = GAIN.get(name, 1)
    d, back = g + (d - g) * k, g + (back - g) * k
    two = (np.vstack([d, back]) * 255).round().clip(0, 255).astype(np.uint8)  # 上半分＝見えている面、下半分＝その後ろ
    a = cv2.imencode(".webp", two, [cv2.IMWRITE_WEBP_QUALITY, 101])[1]; a.tofile(f"assets/dp_{name}.webp")
    b = cv2.imencode(".webp", fill, [cv2.IMWRITE_WEBP_QUALITY, 60])[1]; b.tofile(f"assets/bk_{name}.webp")
    print(name, "奥行き", len(a) // 1024, "KB・後ろの絵", len(b) // 1024, "KB", round(time.time() - t, 1), "秒", flush=True)

def listing():
    n = sorted(os.path.basename(f)[3:-5] for f in glob.glob("assets/dp_*.webp") if os.path.exists("assets/bk_" + os.path.basename(f)[3:]))
    with open("src/data/depths.js", "w", encoding="utf-8", newline="") as f:
        f.write("// 奥行きの絵（dp_*.webp と bk_*.webp）がある背景。tools/depth.py が書き出す\nexport const DEPTHS = [\n" + "".join(f'  "{x}",\n' for x in n) + "];\n")
    print("一覧", len(n), "枚")

for a in sys.argv[1:]:
    if a == "--list": listing()
    else: make(a)
