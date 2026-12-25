# 背景の1枚絵から、奥行きの絵（dp_*.webp）と、手前の物の後ろをうめた絵（bk_*.webp）を作る。
# 使い方: python tools/depth.py 名前…（例 port_now home_now）／ python tools/depth.py --list（一覧 src/data/depths.js を書き直すだけ）
# 推定は PC の中だけで動く（通信なし）。モデル＝art-raw/depth-model/model.onnx
#   Depth Anything V2 Small（Apache-2.0）。無くなったら Hugging Face の onnx-community/depth-anything-v2-small から onnx/model.onnx を置く
# 推定の結果は art-raw/depth/ に控える。背景の絵を描き直したら、その .npy を消してからかけ直す
import glob, os, sys, time
import cv2
import numpy as np
from ume import ume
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
for _n in ("home_now_taken", "home_yoru", "kuchi_naka"): FIX[_n] = FIX["home_now"]
TOWER = [([(1243, 80), (1402, 80), (1402, 300), (1428, 365), (1243, 265)], (1200, 330))]
for _n in ("kare_now", "kare_now_ok", "kare_kodai"): FIX[_n] = TOWER
FIX["shrine_dusk"] = [([(640, 100), (1600, 100), (1600, 730), (640, 730)], ["row", .2])]
FIX["hinowa"] = [([(860, 625), (1600, 625), (1600, 885), (860, 885)], ["row", .2]), ([(991, 535), (1600, 535), (1600, 745), (991, 745)], (1200, 650))]
FIX["shiro_now"] = [([(1226, 398), (1600, 398), (1600, 640), (1354, 640), (1294, 694), (1280, 694), (1280, 650), (1226, 640)], (1400, 500))]
# ずれの控えめ度（1＝ふつう）。帆柱や枝など、細い物が密な絵は粗が見えやすいので弱くする
GAIN = {"shimai_umi": .3, "toki_sail": .3, "mio_sail": .5, "dock_sail": .5, "shrine_dusk": .65, "hinowa": .55, "kare_kodai": .8, "uro_now": .7, "uro_oya": .7, "uro_oya_ato": .7, "tou_now": .8, "tou_oya": .8}

def fix(name, d):
    h = d.shape[0]
    for pts, v in FIX.get(name, []):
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

def make(name):
    t = time.time(); im = cv2.imdecode(np.fromfile(f"assets/bg_{name}.jpg", np.uint8), 1)
    d = estimate(name, im).copy(); h, w = d.shape
    d = fix(name, sharpen(fix(name, d))); r = int(REACH * max(.3, GAIN.get(name, 1)) * h / 900)  # ずれが小さい絵は、すぐ後ろの面だけを使う
    # 後ろの奥行き＝左右 REACH のあいだで、いちばん奥の値
    low = cv2.erode(d, ker(2 * r + 1, 3)); hole = cv2.dilate((d - low > THR).astype(np.uint8), ker(7, 5))
    back = cv2.inpaint((np.where(hole > 0, low, d) * 255).astype(np.uint8), hole, 3, cv2.INPAINT_TELEA).astype(np.float32) / 255
    back = np.where(hole > 0, np.minimum(cv2.GaussianBlur(np.minimum(back, low + THR), (0, 0), 2), d), d)
    # 後ろの色＝半分の大きさで、手前の物を消し、まわりの絵柄を写してうめる（ume.py）。物の内側の色が混ざらないよう、内側へ広めに消す
    deep = (cv2.dilate(d, ker(3, 3)) - cv2.erode(d, ker(6 * r + 1, 3)) > THR).astype(np.uint8)
    wide = (cv2.dilate(hole, ker(2 * r + 1, 1)) & deep) | hole
    H = 450; W = int(im.shape[1] * H / im.shape[0]); m = cv2.resize(wide, (W, H), interpolation=cv2.INTER_NEAREST)
    fill = ume(cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA), m, cv2.resize(d, (W, H), interpolation=cv2.INTER_NEAREST), cv2.resize(back, (W, H), interpolation=cv2.INTER_AREA))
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
