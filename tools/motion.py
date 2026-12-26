# 1枚絵の人物を部位に切り分けて、歩き・待ち・まばたき・攻撃のコマを書き出す
# 使い方: python tools/motion.py [確認用pngの出力先]   → assets/pc_*・at_*・st_*.webp と src/data/sheets.js
import sys, math, json, os
import numpy as np, cv2
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = OUT = os.path.join(ROOT, "assets")
DARK = (30, 16, 32, 255)

def load(name):
    raw = os.path.join(ROOT, "art-raw", "white-backup", name + ".png")   # 白いふちを取る前の絵があれば、そちらから作る
    b = np.array(Image.open(os.path.join(SRC, name + ".png")).convert("RGBA"))
    a = np.array(Image.open(raw).convert("RGBA")) if os.path.exists(raw) else b.copy()
    a = strip_white(a)
    if a.shape == b.shape:
        a[b[..., 3] == 0] = 0   # 立ち絵のほうで、あとから取った点も合わせる
        nu = (b == (46, 40, 52, 255)).all(-1); a[nu] = b[nu]   # 暗くぬった点も（fuchi.py の NURI）
    return soroeru(a, name)

# 黒い線に囲まれて残った「元の絵の白い紙」（腕と体のあいだ・髪のすき間・網の目など）。(x, y)＝その白の中の1点、(x0, y0, x1, y1)＝その四角の中ぜんぶ
NUKI = {
  "npc_granny": [(124, 178), (116, 152, 172, 246)], "npc_homura": [(100, 125), (114, 245)], "npc_kajika": [(108, 58)], "npc_kid": [(31, 188), (115, 214), (100, 192)],
  "npc_misago": [(116, 88)], "npc_murako": [(78, 133)], "npc_obaba": [(62, 262)], "npc_toyo": [(66, 172)], "npc_uro": [(38, 160), (43, 185)], "npc_urui": [(176, 205), (52, 217), (46, 253)],
  "npc_wakamono": [(67, 320)], "npc_yadori": [(83, 74)], "npc_hiwa": [(53, 225)],
  "foe_kagiban": [(161, 165)], "foe_kogashira": [(225, 267)], "foe_kuregui": [(36, 160)], "foe_scout": [(152, 133), (90, 157)], "foe_yodomi": [(22, 156)],
}
# 構えの絵：[ここより下の白を抜く, 残す所（目・歯・白い服・灯）]
HERO = {
  "hero_sayo": (88, ()), "hero_ganji": (100, ()),
  "hero_migiwa": (0, [[(88, 96), (152, 96), (152, 152), (96, 152), (96, 130), (88, 124)], [(54, 160), (152, 160), (152, 262), (60, 262)], [(24, 286), (80, 286), (80, 344), (24, 344)], [(168, 272), (221, 272), (221, 338), (168, 338)]]),
  "hero_tsugumi": (0, [[(95, 92), (170, 92), (170, 136), (95, 136)]]),
  "hero_homura": (0, [[(105, 92), (195, 92), (195, 128), (105, 128)], [(84, 146), (190, 146), (182, 232), (208, 300), (208, 322), (100, 322), (104, 258), (98, 230), (100, 180), (84, 166)], [(60, 262), (112, 262), (112, 310), (60, 310)]]),
}
def nuku(a, name):
    if name not in NUKI: return a
    a = a.copy(); rgb = a[..., :3].astype(int); lo, sp = rgb.min(2), rgb.max(2) - rgb.min(2)
    w = (lo > 206) & (sp < 26) & (a[..., 3] > 0)
    n, lab = cv2.connectedComponents(w.astype(np.uint8), connectivity=4)
    hole = np.zeros(w.shape, bool)
    for q in NUKI[name]:
        if len(q) == 4: x0, y0, x1, y1 = q; hole[y0:y1, x0:x1] |= w[y0:y1, x0:x1]; continue
        ids = set(np.unique(lab[max(0, q[1] - 2):q[1] + 3, max(0, q[0] - 2):q[0] + 3])) - {0}
        if not ids: print("！ 白が見つからない", name, q)
        hole |= np.isin(lab, list(ids))
    return nukifuchi(a, hole)
def nukifuchi(a, hole, nokosu=None):
    # 抜いた白と黒い線のあいだの、にじんだ灰色も抜く。残りは線の色へ寄せる
    rgb = a[..., :3].astype(int); lo, sp = rgb.min(2), rgb.max(2) - rgb.min(2)
    near = (cv2.dilate(hole.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0) & (a[..., 3] > 0) & (sp < 46) & ~hole
    if nokosu is not None: near &= ~nokosu
    a[hole | (near & (lo > 150))] = 0
    ink = near & (lo > 84) & (lo <= 150)
    a[ink, :3] = (a[ink, :3] * 0.45 + np.array(DARK[:3]) * 0.55).astype(np.uint8)
    return a
def soroeru(a, name):
    a = nuku(a, name)
    if name in HERO: drop_white(a, *HERO[name])
    elif name[:5] == "walk_" and name[5:] in RIG: r = RIG[name[5:]]; drop_white(a, r.get("white", 206), r.get("wk", ()))
    return a

def strip_white(a, rounds=9):
    # ふちの白い枠を外からはがす（中の白い服や目は、黒い線で囲まれているので残る）
    a = a.copy()
    a[a[..., 3] < 90] = 0
    for _ in range(rounds):
        op = a[..., 3] > 0
        pad = np.pad(op, 1)
        edge = op & ~(pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:])
        rgb = a[..., :3].astype(int)
        light = (rgb.min(2) > 120) & (rgb.max(2) - rgb.min(2) < 46)
        kill = edge & light
        if not kill.any(): break
        a[kill] = 0
    # 端に残る半透明は、暗い線へ寄せる
    semi = (a[..., 3] > 0) & (a[..., 3] < 250)
    a[semi, 3] = 255
    return a

def drop_white(a, y0, keep=()):
    # 腕と体のすき間などに残る、元の絵の白いふちを消す。keep の中（白い服・目・歯）は残す
    w = (a[..., :3].min(2) > (214 if keep else 228)) & (a[..., 3] > 0); w[:y0] = False
    no = np.zeros(w.shape, bool); no[:y0] = True
    for p in keep: no |= poly_mask(a.shape, p)
    w &= ~no
    n, lab, st, _ = cv2.connectedComponentsWithStats(w.astype(np.uint8), connectivity=8)
    hole = np.zeros(w.shape, bool)
    for i in range(1, n):
        if st[i, 4] > (2 if keep else 5): hole |= lab == i
    return nukifuchi(a, hole, no)

def tidy(im, least=70):
    n, lab, st, _ = cv2.connectedComponentsWithStats((im[..., 3] > 0).astype(np.uint8), connectivity=8)
    for i in range(1, n):
        if st[i, 4] < least: im[lab == i] = 0
    return im

def poly_mask(shape, pts):
    m = Image.new("L", (shape[1], shape[0]), 0)
    ImageDraw.Draw(m).polygon([tuple(p) for p in pts], fill=255)
    return np.array(m) > 0

def cut(a, pts):
    m = poly_mask(a.shape, pts) & (a[..., 3] > 0)
    piece = np.zeros_like(a); piece[m] = a[m]
    return piece, m

def heal(a, mask, keep):
    # 切り取った跡を、まわりの色でうめる。keep の外は透明のまま
    rgb = cv2.inpaint(a[..., :3][..., ::-1].copy(), (mask | (a[..., 3] == 0)).astype(np.uint8), 4, cv2.INPAINT_TELEA)[..., ::-1]
    b = a.copy(); b[mask] = 0
    f = mask & keep
    b[f, :3] = rgb[f]; b[f, 3] = 255
    # うめた所の外側に、線を引く
    op = b[..., 3] > 0
    pad = np.pad(op, 2)
    inner = np.ones_like(op)
    for dy in (-2, 0, 2):
        for dx in (-2, 0, 2):
            inner &= pad[2 + dy:pad.shape[0] - 2 + dy, 2 + dx:pad.shape[1] - 2 + dx]
    b[f & ~inner] = DARK
    return b

def outline_cut(piece, side, x0, y0, y1):
    # 足を左右に分けた切り口に線を入れる
    for y in range(y0, min(y1, piece.shape[0])):
        xs = np.where(piece[y, :, 3] > 0)[0]
        if len(xs) == 0: continue
        e = xs.max() if side > 0 else xs.min()
        if abs(e - x0) <= 3:
            r = range(e - 2, e + 1) if side > 0 else range(e, e + 3)
            for x in r: piece[y, x] = DARK
    return piece

class Cell:
    def __init__(s, w, h, ox, oy):
        s.im = np.zeros((h, w, 4), np.uint8); s.ox, s.oy = ox, oy
    def warp(s, piece, fx, fy):
        # fx, fy: 出力の座標（元絵の座標系）→ 元絵の座標
        h, w = s.im.shape[:2]
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        X, Y = xx - s.ox, yy - s.oy
        mx, my = fx(X, Y), fy(X, Y)
        r = cv2.remap(piece, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_NEAREST, borderValue=(0, 0, 0, 0))
        m = r[..., 3] > 0
        s.im[m] = r[m]
    def rot(s, piece, px, py, deg, dx=0, dy=0):
        # deg>0 で、前（右）まわりに持ち上がる（反時計まわり）
        c, n = math.cos(math.radians(deg)), math.sin(math.radians(deg))
        def f(X, Y):
            u, v = X - px - dx, Y - py - dy
            return px + u * c - v * n, py + u * n + v * c
        s.warp(piece, lambda X, Y: f(X, Y)[0], lambda X, Y: f(X, Y)[1])
    def sway(s, piece, y0, y1, amt, dx=0, dy=0, bend=0.0, lift=0.0, lead=0.0):
        # 上（y0）を留めて、下（y1）ほど横へ流す。足・髪・紐に使う
        def f(X, Y):
            p = np.clip((Y - dy - y0) / (y1 - y0), 0, 1.15)
            Y0 = Y - dy + lift * p
            q = np.clip((Y0 - y0) / (y1 - y0), 0, 1.15)
            return X - dx - lead * (1 - q) - amt * q - bend * np.sin(np.pi * np.clip(q, 0, 1)), Y0
        s.warp(piece, lambda X, Y: f(X, Y)[0], lambda X, Y: f(X, Y)[1])
    def limb(s, a, b, col, w):
        im = Image.fromarray(s.im); d = ImageDraw.Draw(im)
        A = (a[0] + s.ox, a[1] + s.oy); B = (b[0] + s.ox, b[1] + s.oy)
        for c, k in ((DARK, w), (col, w - 6)):
            d.line([A, B], fill=c, width=int(k))
            for q in (A, B): d.ellipse([q[0] - k / 2, q[1] - k / 2, q[0] + k / 2, q[1] + k / 2], fill=c)
        s.im = np.array(im)

def sheet(cells, cols, name, meta):
    h, w = cells[0].shape[:2]; rows = (len(cells) + cols - 1) // cols
    S = np.zeros((rows * h, cols * w, 4), np.uint8)
    for i, c in enumerate(cells): S[(i // cols) * h:(i // cols + 1) * h, (i % cols) * w:(i % cols + 1) * w] = c
    # 透明な所にも色を広げておく（縮めたとき、ふちが黒くにじまない）
    Image.fromarray(S).save(os.path.join(OUT, name + ".webp"), quality=88, method=4, exact=False)
    if len(sys.argv) > 1: Image.fromarray(S).save(os.path.join(sys.argv[1], name + ".png"), compress_level=1)
    META[name] = dict(cols=cols, cw=w, ch=h, **meta)

META = {}
RIG = {
  "nagi": dict(
    near=[(38,120),(48,130),(50,150),(45,168),(39,180),(37,200),(34,224),(27,233),(4,234),(0,180),(12,150),(24,126)], nearP=(38,130),
    far=[(104,132),(112,128),(136,198),(136,224),(118,224),(118,205),(114,188),(108,168)], farP=(107,136),
    keep=[(34,118),(50,118),(112,118),(117,150),(119,246),(88,246),(88,222),(38,222),(37,180),(36,150)],
    extra=[dict(p=[(93,181),(113,181),(120,243),(90,245)], y=(182,244), k=1.0)],
    hem=219, mid=74, foot=298, stride=54, neck=[(0,0),(136,0),(136,101),(114,106),(100,113),(76,111),(60,104),(50,98),(28,98),(0,98)],
    eyes=[(66,64,84,84),(101,64,113,84)], skin=(74,92)),
  "sayo": dict(white=100,
    near=[(46,118),(60,124),(66,142),(63,165),(59,182),(51,188),(50,205),(51,226),(40,234),(24,226),(22,178),(34,142)], nearP=(50,130),
    far=[(115,126),(122,120),(141,175),(147,224),(127,224),(124,200),(122,182),(119,160)], farP=(119,132),
    keep=[(46,116),(64,116),(122,116),(124,150),(125,222),(50,222),(50,185),(54,150)],
    extra=[dict(p=[(0,0),(40,0),(48,14),(44,30),(39,40),(38,84),(44,88),(34,100),(30,120),(0,120)], y=(20,116), k=1.7, back=True)],
    hem=219, mid=88, foot=298, stride=50, neck=[(0,0),(147,0),(147,101),(126,106),(112,113),(90,111),(70,104),(62,99),(40,98),(0,98)],
    eyes=[(80,64,99,84),(116,64,127,84)], skin=(90,94)),
  "hayase": dict(
    near=[(24,111),(40,115),(49,128),(49,150),(42,168),(38,180),(41,198),(47,214),(47,229),(34,236),(16,232),(4,205),(0,180),(6,145)], nearP=(32,126),
    far=[(125,118),(131,118),(149,175),(153,222),(140,226),(129,216),(128,190),(125,160)], farP=(127,130),
    keep=[(30,110),(50,110),(128,110),(130,150),(131,222),(44,222),(42,180),(44,150)],
    extra=[], hem=221, mid=85, foot=296, stride=60, neck=[(12,0),(140,0),(140,100),(122,108),(100,115),(76,114),(56,107),(48,101),(12,101)],
    eyes=[(70,62,91,80),(110,62,124,80)], skin=(66,86)),
  "ganji": dict(ns=0.42, fs=0.5, lean=3,
    near=[(34,86),(46,90),(56,104),(56,124),(50,132),(48,150),(52,160),(64,166),(73,176),(73,190),(62,197),(38,197),(18,184),(0,160),(0,138),(6,116),(11,102),(20,93)], nearP=(40,104),
    far=[(142,104),(150,104),(158,130),(162,150),(158,176),(152,191),(140,191),(134,180),(140,165),(141,140)], farP=(146,112),
    keep=[(30,88),(60,88),(136,95),(141,110),(140,180),(147,228),(34,228),(34,205),(42,190),(46,150)],
    extra=[], hem=229, mid=92, foot=297, stride=42, neck=[(50,0),(130,0),(130,60),(124,78),(116,90),(104,95),(90,90),(78,80),(66,77),(50,70)],
    eyes=[(80,43,96,53),(109,43,122,53)], skin=(90,60)),
  "migiwa": dict(white=0, wk=[[(48,68),(102,68),(102,110),(48,110)],[(62,118),(100,118),(100,186),(38,186),(38,112)]],
    near=[(30,117),(40,121),(45,132),(45,150),(39,162),(31,178),(28,195),(30,208),(24,219),(8,218),(1,208),(1,190),(6,165),(12,140),(20,123)], nearP=(36,130),
    far=[(96,128),(102,136),(108,158),(115,180),(121,198),(121,209),(112,215),(101,211),(101,196),(97,180),(94,160),(94,145)], farP=(98,138),
    keep=[(32,116),(50,118),(96,118),(97,140),(100,185),(104,225),(104,262),(22,262),(26,225),(38,190),(42,160)],
    extra=[dict(p=[(0,0),(60,0),(58,16),(48,26),(38,36),(30,54),(0,60)], y=(8,58), k=0.8, w=0.6, back=True),
           dict(p=[(0,70),(32,72),(36,84),(33,108),(0,108)], y=(76,106), k=1.2, w=0.9, back=True)],
    hem=214, mid=69, foot=297, stride=52, neck=[(0,0),(121,0),(121,85),(105,108),(92,115),(74,114),(60,105),(50,98),(34,96),(0,96)],
    eyes=[(52,74,69,85),(84,74,96,85)], skin=(61,91)),
  "tsugumi": dict(white=96, ns=0.68, fs=0, lean=3,   # 鈴は、むこう側の手にさげている
    far=[(0,0),(1,0),(0,1)], farP=(91,158),
    near=[(36,151),(15,151),(12,170),(11,206),(17,207),(23,212),(35,210),(37,190),(36,165)], nearP=(27,148),
    keep=[(103,100),(15,100),(15,150),(35,152),(32,172),(24,192),(15,207),(13,222),(9,234),(9,246),(103,246),(97,190),(99,160)],
    extra=[dict(p=[(137,165),(122,165),(122,222),(110,262),(112,270),(151,270),(151,250),(139,222)], y=(163,266), k=1.0, w=0.8, dx=2)],
    hem=250, mid=65, foot=296, stride=34, neck=[(123,0),(0,0),(0,104),(35,104),(45,106),(58,111),(73,111),(87,104),(117,104)],
    eyes=[(82,63,94,75),(51,61,63,73)], skin=(72,84)),
  "homura": dict(white=0, ns=0.55, fs=0.9, wk=[[(95,55),(166,55),(166,100),(95,100)],[(88,106),(152,106),(147,160),(149,172),(153,222),(104,222),(100,180),(96,150)],[(78,190),(104,190),(104,222),(78,222)]],
    near=[(84,112),(94,118),(97,130),(92,150),(84,170),(78,180),(78,200),(70,207),(56,207),(52,195),(57,170),(62,150),(72,125)], nearP=(84,122),
    far=[(148,112),(156,125),(160,150),(166,185),(168,200),(160,209),(150,206),(150,190),(152,170),(148,150)], farP=(152,120),
    keep=[(82,100),(156,100),(151,160),(153,218),(104,218),(90,218),(90,150)],
    extra=[dict(p=[(0,15),(22,15),(48,56),(60,74),(80,98),(84,112),(76,122),(62,108),(0,70)], y=(20,112), k=0, w=0, back=True),
           dict(p=[(46,0),(79,0),(82,10),(80,20),(72,34),(50,46),(46,44)], y=(6,46), k=0.9, w=0.6, back=True, root=[(69,6),(90,6),(90,36),(69,36)]),
           dict(p=[(78,180),(88,172),(106,182),(107,227),(76,227),(74,208),(80,200)], y=(178,226), k=0.7, w=0.5)],
    hem=221, mid=117, foot=296, stride=50, neck=[(66,0),(182,0),(182,80),(160,84),(152,100),(136,109),(118,105),(104,100),(84,104),(66,90)],
    eyes=[(108,65,127,79),(142,65,153,79)], skin=(134,90)),
}

def build(name, r):
    a = load("walk_" + name)
    drop_white(a, r.get("white", 206), r.get("wk", ()))
    H, W = a.shape[:2]
    keep = poly_mask(a.shape, r["keep"])
    ex = []
    body = a.copy(); gone = np.zeros((H, W), bool)
    for e in r["extra"]:
        p, m = cut(body, e["p"]); ex.append((e, p))
        if e.get("back"): body[m] = 0
        if e.get("root"): q = poly_mask(a.shape, e["root"]) & m; body[q] = a[q]   # 付け根は頭にも残す（ゆれても離れて見えないように）
        else: body[m] = 0; gone |= m
    near, m1 = cut(body, r["near"]); body[m1] = 0
    far, m2 = cut(body, r["far"]); body[m2] = 0
    gone |= m1 | m2
    body = heal(body, gone, keep)
    head, mh = cut(body, r["neck"])
    # 足：すその下を左右に分け、すその上へ少し延ばしておく
    leg = body.copy(); leg[:r["hem"]] = 0
    body2 = body.copy(); body2[r["hem"]:] = 0
    L = leg.copy(); L[:, r["mid"]:] = 0
    R = leg.copy(); R[:, :r["mid"]] = 0
    for q, sgn in ((L, 1), (R, -1)):
        outline_cut(q, sgn, r["mid"] - (1 if sgn > 0 else 0), r["hem"], r["hem"] + 40)
        row = q[r["hem"] + 3].copy()
        q[r["hem"] - 34:r["hem"] + 3] = row
    torso = body2
    closed = head.copy()
    sk = a[r["skin"][1], r["skin"][0]].copy()
    for x0, y0, x1, y1 in r["eyes"]:
        reg = closed[y0:y1, x0:x1]; reg[reg[..., 3] > 0] = sk
        ly = y0 + int((y1 - y0) * 0.68); closed[ly:ly + 3, x0 + 1:x1 - 1] = DARK
    cw, ch, ox, oy = 232, 316, (232 - W) // 2, 316 - 6 - H
    cells = []
    def frame(ph, walk, blink=False):
        c = Cell(cw, ch, ox, oy)
        A = 2 * math.pi * ph
        if walk:
            bob = -3.5 * abs(math.sin(A)) + 1       # 足がそろうとき、体が上がる
            s = r["stride"]
            nx, fx = s * (1 - math.cos(A)) / 2, -s * (1 - math.cos(A)) / 2
            nl, fl = 17 * max(0, math.sin(A)), 17 * max(0, -math.sin(A))
            swing = -math.cos(A); lag = math.sin(A - 0.9); hb = bob * 0.6 - 1
        else:
            bob = -1.6 * (0.5 - 0.5 * math.cos(A)); nx = fx = nl = fl = 0; swing = 0.10 * math.sin(A); lag = 0.45 * math.sin(A - 0.8); hb = bob * 1.35
        lean = r.get("lean", 5) if walk else 0
        for e, p in ex:
            if e.get("back"): c.sway(p, e["y"][0], e["y"][1], (-9 * e.get("w", 1) if walk else 0) + 8 * lag * e["k"], dx=lean, dy=hb)
        c.rot(far, *r["farP"], (20 * swing if walk else 3 * swing) * r.get("fs", 1), dx=lean * 0.6, dy=bob)
        hem, foot = r["hem"], r["foot"]
        # 足だけ別に描き、付け根がすそより外へはみ出した所を切ってから重ねる
        g = Cell(cw, ch, ox, oy)
        g.sway(R, hem, foot, fx, dy=0, bend=fl * 0.7, lift=fl, lead=fx * 0.28)
        g.sway(L, hem, foot, nx, dy=0, bend=nl * 0.7, lift=nl, lead=nx * 0.28)
        cols = np.where(torso[hem - 3, :, 3] > 0)[0]; xl, xr = cols.min() + 1 + ox, cols.max() - 1 + ox
        yy, xx = np.mgrid[0:ch, 0:cw]; dn = np.maximum(0, yy - (hem + oy)) * 0.75
        g.im[(yy < hem + oy + 26) & ((xx < xl - dn) | (xx > xr + dn))] = 0
        gm = g.im[..., 3] > 0; c.im[gm] = g.im[gm]
        c.sway(torso, 100, hem, 0, dy=bob, lead=lean)
        for e, p in ex:
            if not e.get("back"): c.sway(p, e["y"][0], e["y"][1], (-6 * e.get("w", 1) if walk else 0) + 8 * lag * e["k"], dx=e.get("dx", 0) if walk else 0, dy=bob, bend=3 * lag)
        c.sway(closed if blink else head, 0, 100, 0, dx=lean, dy=hb)
        c.rot(near, *r["nearP"], (-24 * swing if walk else 3 * swing) * r.get("ns", 1), dx=lean * 0.7, dy=bob)
        return tidy(c.im)
    for i in range(8): cells.append(frame(i / 8, True))
    for i in range(8): cells.append(frame(i / 8, False))
    cells.append(frame(0, False, True)); cells.append(frame(0.5, False, True))
    sheet(cells, 6, "pc_" + name, dict(walk=[0, 8], idle=[8, 8], blink=[16, 2], h=H, foot=6))

def breathe(name, out, amp=2.0, sway=0.0):
    a = load(name); H, W = a.shape[:2]
    cells = []
    for i in range(8):
        A = 2 * math.pi * i / 8
        c = Cell(W + 24, H + 14, 12, 8)
        k = amp * (0.5 - 0.5 * math.cos(A)); s = sway * math.sin(A)
        def fy(X, Y, k=k):
            up = np.clip((H * 0.86 - Y) / (H * 0.42), 0, 1)
            return Y + k * up
        def fx(X, Y, s=s):
            return X - s * np.clip((H * 0.8 - Y) / H, 0, 1)
        c.warp(a, fx, fy); cells.append(c.im)
    sheet(cells, 4, out, dict(idle=[0, 8], h=H, foot=6))

def attack_nagi():
    a = load("hero_nagi"); H, W = a.shape[:2]
    arm, m = cut(a, [(36,103),(48,111),(51,125),(47,150),(44,170),(44,184),(62,193),(84,204),(110,215),(136,216),(136,232),(120,236),(100,235),(75,225),(50,210),(40,204),(34,212),(18,212),(4,195),(0,172),(8,162),(14,148),(20,122)])
    keep = poly_mask(a.shape, [(38,102),(52,102),(52,190),(104,205),(112,240),(82,232),(64,226),(56,240),(34,240),(38,190),(40,150)])
    body = heal(a, m, keep)
    F = [(-8,-3,3,0),(60,-7,2,0),(125,-12,0,-6),(158,-15,2,-8),(160,-15,3,-8),(95,8,0,14),(25,16,4,26),(-18,18,6,28),(-20,17,6,28),(-6,6,2,10)]
    cells = []
    for deg, lean, sink, step in F:
        c = Cell(400, 350, 130, 350 - 6 - H)
        def fx(X, Y): 
            p = np.clip((H - Y) / H, 0, 1)
            leg = np.where((Y > 190) & (X > 74), step * np.clip((Y - 190) / 60, 0, 1), 0)
            return X - lean * p - leg
        def fy(X, Y): return Y - sink * np.clip((H - 14 - Y) / 60, 0, 1)
        c.warp(body, fx, fy)
        c.rot(arm, 38, 112, deg, dx=lean * 0.58, dy=sink)
        cells.append(tidy(c.im))
    sheet(cells, 5, "at_nagi", dict(cx=130 + W / 2, frames=len(F), h=H, foot=6))

def attack_sayo():
    a = load("hero_sayo"); H, W = a.shape[:2]
    bow, m1 = cut(a, [(106,103),(113,104),(122,132),(126,148),(150,132),(170,116),(179,120),(178,150),(162,178),(142,192),(128,200),(115,196),(112,180),(113,166),(107,150),(105,125)])
    near, m2 = cut(a, [(44,103),(57,108),(61,128),(56,150),(51,162),(50,176),(47,192),(36,198),(22,188),(22,150),(32,122)])
    keep = poly_mask(a.shape, [(46,102),(110,102),(113,150),(114,192),(50,192),(50,160),(52,130)])
    body = heal(a, m1 | m2, keep)
    F = [(0,0,0),(22,30,-1),(48,72,-3),(56,84,-4),(56,62,-7),(56,48,-9),(60,34,3),(58,30,4),(40,20,2),(12,6,0)]
    cells = []
    for b, nr, lean in F:
        c = Cell(400, 350, 110, 350 - 6 - H)
        fx = lambda X, Y, lean=lean: X - lean * np.clip((H - Y) / H, 0, 1)
        c.rot(bow, 109, 112, b, dx=lean * 0.55)
        c.warp(body, fx, lambda X, Y: Y)
        c.rot(near, 50, 112, nr, dx=lean * 0.55)
        cells.append(tidy(c.im))
    sheet(cells, 5, "at_sayo", dict(cx=110 + W / 2, frames=len(F), h=H, foot=6))

def attack_hayase():
    k = 260 / 300
    r = RIG["hayase"]
    a = drop_white(load("walk_hayase"), 206); H, W = a.shape[:2]
    near, m1 = cut(a, r["near"]); far, m2 = cut(a, r["far"])
    body = heal(a, m1 | m2, poly_mask(a.shape, r["keep"]))
    h = load("hero_hayase")
    ham, _ = cut(h, [(134,82),(168,68),(196,84),(213,108),(213,142),(180,156),(166,140),(156,134),(150,148),(136,154),(124,150),(100,164),(74,178),(70,186),(46,194),(38,190),(34,204),(20,202),(18,184),(36,180),(52,172),(84,150),(118,134),(120,122),(136,116)])
    ham = cv2.resize(ham, None, fx=1 / k, fy=1 / k, interpolation=cv2.INTER_NEAREST)
    grip = np.array([56 / k, 179 / k]); sh = np.array(r["nearP"], float); hand = np.array([30.0, 215.0]); fs = r["farP"]
    # 腕の角度, 金づちの角度, 奥の腕の角度, 体の傾き, 沈み, 前足
    F = [(16,0,42,0,0,0),(40,26,62,-4,3,0),(84,66,104,-9,1,0),(122,104,140,-13,-2,-6),(130,116,146,-15,-3,-8),(130,116,146,-15,-3,-8),(84,44,96,8,0,14),(34,-34,46,18,9,26),(32,-38,44,19,10,28),(24,-14,42,8,4,10)]
    cells = []
    for da, dh, df, lean, sink, step in F:
        c = Cell(520, 420, 150, 420 - 6 - H); lx = lean * 0.58
        def fx(X, Y):
            leg = np.where((Y > 226) & (X > 85), step * np.clip((Y - 226) / 66, 0, 1), 0)
            return X - lean * np.clip((H - Y) / H, 0, 1) - leg
        def fy(X, Y): return Y - sink * np.clip((H - 16 - Y) / 60, 0, 1)
        t = math.radians(da); u = hand - sh
        hp = sh + np.array([u[0] * math.cos(t) + u[1] * math.sin(t), -u[0] * math.sin(t) + u[1] * math.cos(t)]) + (lx, sink)
        th = math.radians(dh); v = np.array([(138 - 56) / k, (138 - 179) / k])
        fh = hp + np.array([v[0] * math.cos(th) + v[1] * math.sin(th), -v[0] * math.sin(th) + v[1] * math.cos(th)])
        c.limb((fs[0] - 6 + lx, fs[1] + sink), tuple(fh), (226, 164, 124, 255), 21)
        c.warp(body, fx, fy)
        c.rot(ham, grip[0], grip[1], dh, dx=hp[0] - grip[0], dy=hp[1] - grip[1])
        c.rot(near, *r["nearP"], da, dx=lx, dy=sink)
        cells.append(tidy(c.im))
    sheet(cells, 5, "at_hayase", dict(cx=150 + W / 2, frames=len(F), h=H, foot=6))

def blow(name, cw, ch, ox, H, F, draw, cols=5):
    # 1コマずつ描いて並べる。draw(セル, コマの値, 体の横ずれ, 体の縦ずれ)
    cells = []
    for f in F:
        c = Cell(cw, ch, ox, ch - 6 - H); draw(c, f); cells.append(tidy(c.im))
    return cells
def bodywarp(H, lean, sink, step, y0, x0, soft):
    fx = lambda X, Y: X - lean * np.clip((H - Y) / H, 0, 1) - np.where((Y > y0) & (X > x0), step * np.clip((Y - y0) / soft, 0, 1), 0)
    fy = lambda X, Y: Y - sink * np.clip((H - 16 - Y) / 70, 0, 1)
    return fx, fy

def attack_ganji():
    a = load("hero_ganji"); H, W = a.shape[:2]
    arm, m = cut(a, [(28,104),(50,106),(66,118),(68,130),(60,150),(60,180),(64,192),(66,204),(90,214),(99,196),(99,172),(104,172),(112,188),(114,222),(116,232),(110,242),(98,240),(90,262),(74,279),(70,274),(84,250),(88,234),(74,224),(60,222),(56,228),(38,222),(28,208),(2,196),(2,184),(14,184),(28,194),(24,170),(24,140),(30,118)])
    body = heal(a, m, poly_mask(a.shape, [(60,100),(125,100),(125,225),(60,225)]))
    # つるはしの後ろに隠れている足は、手ぶらの絵から借りる
    w = drop_white(load("walk_ganji"), 206); legs = np.zeros_like(a); best = None; ref = (a[..., 3] > 0) & ~m; ref[:228] = False
    for dy in range(-8, 9):
        for dx in range(8, 30):
            t = np.zeros_like(a); hh = min(H, w.shape[0] + min(0, dy)); ww = min(W - dx, w.shape[1])
            y0, y1 = max(0, dy), min(H, w.shape[0] + dy); t[y0:y1, dx:dx + ww] = w[y0 - dy:y1 - dy, :ww]
            both = ref & (t[..., 3] > 0); e = np.abs(t[..., :3].astype(int) - a[..., :3]).sum(2)[both].mean() + 300 * (ref ^ (t[..., 3] > 0))[228:].mean()
            if best is None or e < best[0]: best = (e, dx, dy, t)
    print("ガンジの足 ずれ", best[1:3], round(float(best[0]), 1)); t = best[3]
    f = m & (np.arange(H)[:, None] >= 196); body[f] = t[f]
    F = [(0,0,0,0),(34,-3,3,0),(78,-7,1,-2),(108,-10,-1,-4),(118,-12,-1,-5),(118,-12,-1,-5),(52,7,2,8),(4,15,8,18),(0,16,8,18),(0,6,3,7)]
    def d(c, f):
        deg, lean, sink, step = f; c.warp(body, *bodywarp(H, lean, sink, step, 232, 112, 60)); c.rot(arm, 44, 106, deg, dx=lean * 0.62, dy=sink)
    sheet(blow("ganji", 460, 390, 130, H, F, d), 5, "at_ganji", dict(cx=130 + W / 2, frames=10, h=H, foot=6))

def attack_migiwa():
    a = load("hero_migiwa"); H, W = a.shape[:2]
    near, m1 = cut(a, [(54,167),(66,167),(76,180),(80,205),(76,215),(66,226),(60,242),(57,262),(56,276),(66,283),(78,289),(78,300),(72,311),(67,344),(56,344),(40,332),(24,318),(24,304),(47,303),(48,296),(36,298),(24,287),(22,276),(0,268),(0,246),(14,244),(28,254),(28,240),(36,208),(42,182)])
    far, m2 = cut(a, [(150,176),(157,183),(162,200),(170,222),(176,242),(186,262),(194,274),(221,272),(221,338),(196,338),(170,324),(170,306),(184,297),(168,293),(158,286),(155,268),(149,250),(147,225),(147,195)])
    body = heal(a, m1 | m2, poly_mask(a.shape, [(60,152),(149,155),(149,250),(160,345),(52,345),(60,285),(72,260),(72,200)]))
    F = [(0,0,0,0,0),(42,20,-3,4,0),(96,66,-10,1,-4),(132,112,-15,-2,-8),(142,130,-17,-3,-9),(142,138,-17,-3,-9),(58,120,12,4,18),(2,44,24,10,34),(-12,2,26,11,36),(-4,0,10,4,14)]
    def d(c, f):
        n, r, lean, sink, step = f; lx = lean * 0.6
        c.rot(far, 153, 188, r, dx=lx, dy=sink); c.warp(body, *bodywarp(H, lean, sink, step, 290, 108, 90)); c.rot(near, 62, 180, n, dx=lx, dy=sink)
    sheet(blow("migiwa", 600, 540, 180, H, F, d), 5, "at_migiwa", dict(cx=180 + W / 2, frames=10, h=H, foot=6))

def attack_tsugumi():
    a = load("hero_tsugumi"); H, W = a.shape[:2]
    bell, m1 = cut(a, [(222,146),(240,143),(252,178),(285,228),(285,250),(222,250),(218,215),(230,180)])
    arm, m2 = cut(a, [(134,158),(170,150),(200,133),(216,114),(238,108),(250,120),(248,142),(240,152),(226,150),(200,166),(170,180),(134,182)])
    body = a.copy(); body[m1 | m2] = 0
    F = [(0,0,0),(10,-12,-2),(22,-26,-5),(30,-34,-7),(33,-30,-8),(33,-26,-8),(12,34,4),(16,-28,5),(12,22,4),(4,-10,1)]
    def d(c, f):
        r, b, lean = f; t = math.radians(r); lx = lean * 0.62
        c.warp(body, *bodywarp(H, lean, 0, 0, 999, 999, 1))
        u, v = 233 - 138, 146 - 168; hx, hy = 138 + u * math.cos(t) + v * math.sin(t), 168 - u * math.sin(t) + v * math.cos(t)
        c.rot(bell, 233, 146, b, dx=hx - 233 + lx, dy=hy - 146); c.rot(arm, 138, 168, r, dx=lx)
    sheet(blow("tsugumi", 400, 450, 50, H, F, d), 5, "at_tsugumi", dict(cx=50 + W / 2, frames=10, h=H, foot=6))

def attack_homura():
    a = load("hero_homura"); H, W = a.shape[:2]
    arms, m = cut(a, [(0,158),(85,158),(95,153),(132,156),(134,165),(232,165),(240,152),(275,152),(277,164),(330,158),(423,145),(423,200),(330,188),(277,184),(255,212),(230,222),(205,222),(192,205),(182,183),(134,183),(128,196),(100,210),(75,222),(46,222),(42,200),(58,186),(0,186)])
    body = heal(a, m, poly_mask(a.shape, [(94,150),(180,150),(178,230),(100,230)]))
    F = [(0,0,0,0),(-10,-5,3,0),(-24,-10,6,0),(-32,-13,8,0),(-36,-14,8,0),(-36,-14,8,0),(22,14,4,16),(38,20,6,24),(36,20,6,24),(12,8,2,10)]
    def d(c, f):
        s, lean, sink, step = f; lx = lean * 0.6
        c.warp(body, *bodywarp(H, lean, sink, step, 300, 130, 90)); c.rot(arms, 130, 175, 0, dx=s + lx, dy=sink)
    sheet(blow("homura", 580, 450, 60, H, F, d), 5, "at_homura", dict(cx=60 + W / 2, frames=10, h=H, foot=6))

# ---- 若いトウマ（8章だけの仲間）。立ち姿の絵 npc_touma（3点ひと組）から灯と腕を外し、両手で竿を持つ腕を描き足す。1ドット単位で組む
SAO = dict(ink=(24, 20, 36), coat=[(38, 66, 88), (60, 104, 124), (82, 132, 152), (112, 166, 184)], hand=[(196, 92, 66), (232, 150, 98), (244, 176, 124)],
           wood=[(84, 56, 40), (138, 98, 62), (182, 138, 90)], iron=[(52, 58, 78), (112, 124, 146), (176, 188, 206)])
def touma_body():
    a = np.array(Image.open(os.path.join(SRC, "npc_touma.png")).convert("RGBA"))
    H, W = a.shape[0] // 3 * 3, a.shape[1] // 3 * 3
    d = a[1:H:3, 1:W:3].copy()          # 1ドット＝もとの3点
    d[d[..., 3] < 128] = 0; d[d[..., 3] > 0, 3] = 255
    C = SAO["coat"]
    def fill(pts, col):
        m = poly_mask(d.shape, pts); d[m] = (*col, 255)
    # 左の腕と灯を消し、上着の左のはしを引き直す
    d[37:72, 0:11] = 0
    for y in range(37, 58):
        x0 = 13 - (y - 37) * 2 // 20
        d[y, :x0] = 0; d[y, x0] = (*SAO["ink"], 255); d[y, x0 + 1:17] = (*C[1], 255); d[y, 17:21] = np.where(d[y, 17:21, 3:] > 0, np.array((*C[2], 255), np.uint8), d[y, 17:21])
    d[40:57, 14:16] = (*C[1], 255)
    # 右の腕を消し、右のはしを引き直す
    for y in range(37, 67):
        x1 = 36 + min(1, (y - 37) // 12)
        d[y, x1 + 1:] = 0; d[y, x1] = (*SAO["ink"], 255); d[y, x1 - 1] = (*C[1], 255)
    return d
def touma_cap(im, a, b, r, cols, ink=True):
    # 太さ r の棒。上のふちを明るく、下を暗く
    yy, xx = np.mgrid[0:im.shape[0], 0:im.shape[1]].astype(np.float32)
    ax, ay, bx, by = *a, *b; dx, dy = bx - ax, by - ay; L = max(1e-3, dx * dx + dy * dy)
    t = np.clip(((xx - ax) * dx + (yy - ay) * dy) / L, 0, 1); px, py = xx - ax - t * dx, yy - ay - t * dy
    dist = np.sqrt(px * px + py * py); m = dist <= r
    if ink:
        ring = (cv2.dilate(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_CROSS, (3, 3))) > 0) & ~m
        im[ring] = (*SAO["ink"], 255)
    im[m] = (*cols[len(cols) // 2], 255); im[m & (py - px * 0.4 < -r * 0.35)] = (*cols[-1], 255); im[m & (py - px * 0.4 > r * 0.45)] = (*cols[0], 255)
def touma_cel(cw, ch, ox, foot, ang, gx, gy, lean=0, sink=0, step=0, body=None, breath=0):
    # ang：竿の向き（右はしが上なら＋）／gx,gy：両手のまんなか（体の座標）／lean：前のめり／sink：腰を落とす／step：前足を出す
    H, W = body.shape[:2]; im = np.zeros((ch, cw, 4), np.uint8); oy = foot - H
    lx = lambda y: int(round(lean * (H - y) / H))
    def row(y, seg, x, yy):
        m = seg[..., 3] > 0; xs = np.where(m)[0]
        if 0 <= yy < ch: im[yy, np.clip(xs + x + ox, 0, cw - 1)] = seg[m]
    for y in range(H - 1, 67, -1):  # 足：左右を分けて動かす
        s = body[y]; p = (y - 67) / (H - 67)
        L, R = s.copy(), s.copy(); L[23:] = 0; R[:23] = 0
        row(y, L, int(round(-step * 0.45 * p)), y + oy); row(y, R, int(round(step * p)), y + oy)
    for y in range(68, -1, -1): row(y, body[y], lx(y), y + oy + sink + (breath if y < 60 else 0))
    c, n = math.cos(math.radians(ang)), -math.sin(math.radians(ang))
    X, Y = gx + ox + lx(gy), gy + oy + sink + breath
    P = lambda k, off=0: (X + c * k - n * off, Y + n * k + c * off)
    near, far = P(-8), P(8)
    sh0, sh1 = (16 + ox + lx(42), 43 + oy + sink + breath), (34 + ox + lx(42), 43 + oy + sink + breath)
    def arm(s, h, side):
        dx, dy = h[0] - s[0], h[1] - s[1]; D = math.hypot(dx, dy); l = max(9.5, D / 2 + 0.2)
        k = math.sqrt(max(0, l * l - D * D / 4)); mx, my = (s[0] + h[0]) / 2, (s[1] + h[1]) / 2
        e = (mx - dy / max(D, 1e-3) * k * side, my + dx / max(D, 1e-3) * k * side)
        touma_cap(im, s, e, 3.1, SAO["coat"][1:]); touma_cap(im, e, h, 2.7, SAO["coat"][1:])
        touma_cap(im, s, e, 3.1, SAO["coat"][1:], False)
    arm(sh1, far, -1 if far[1] > sh1[1] else 1)
    touma_cap(im, P(-22), P(38), 0.8, SAO["wood"])
    # 先の鉄：輪と、下向きの鉤
    touma_cap(im, P(36), P(40), 1.2, SAO["iron"]); q = [P(41), P(44, 1), P(45.5, 3.5), P(44, 6), P(41.5, 6)]
    for u, v in zip(q, q[1:]): touma_cap(im, u, v, 0.7, SAO["iron"])
    arm(sh0, near, 1 if near[1] > sh0[1] else -1)
    for h in (far, near): touma_cap(im, (h[0] - 0.4, h[1]), (h[0] + 0.4, h[1]), 2.2, SAO["hand"])
    return im
def touma_sheet(name, poses, cw, ch, ox, cols, under=2, **meta):
    b = touma_body(); H, W = b.shape[:2]; cells = []
    for f in poses: cells.append(touma_cel(cw, ch, ox, ch - under, *f[:6], body=b, breath=f[6] if len(f) > 6 else 0).repeat(4, 0).repeat(4, 1))
    sheet(cells, cols, name, dict(h=H * 4, foot=under * 4, cx=(ox + W / 2) * 4, **meta)); return cells
def idle_touma():
    B = [0, 0, 1, 1, 1, 1, 0, 0]; G = [0, 0, 0, 1, 1, 1, 1, 0]
    c = touma_sheet("st_touma", [(9 + (G[i] > 0), 25, 56 + G[i] - B[i], 1, 0, 1, B[i]) for i in range(8)], 112, 100, 22, 4, idle=[0, 8])
    im = c[0]; ys, xs = np.where(im[..., 3] > 0); Image.fromarray(im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]).save(os.path.join(OUT, "hero_touma.png"), optimize=True)
def attack_touma():
    # 竿を大きく振りあげて、鉤を打ちおろす
    F = [(10, 25, 56, 1, 0, 1), (32, 21, 54, -1, 0, 0), (58, 15, 52, -3, 0, -1), (82, 10, 51, -5, 0, -2), (94, 8, 51, -6, 1, -3), (97, 8, 51, -6, 1, -3), (-16, 31, 57, 6, 3, 8), (-27, 32, 61, 7, 4, 9), (-25, 32, 61, 7, 4, 9), (-6, 28, 58, 3, 1, 4)]
    touma_sheet("at_touma", F, 150, 118, 46, 5, under=12, frames=10)

def job(j):
    META.clear(); globals()[j[0]](*j[1:]); return dict(META)

if __name__ == "__main__":
    from concurrent.futures import ProcessPoolExecutor
    who = list(RIG)
    only = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None   # 1人だけ作り直す（例 --only touma）
    jobs = [("attack_" + n,) for n in who] + [("build", n, r) for n, r in RIG.items()] + [("breathe", "hero_" + n, "st_" + n, 3 if n in ("nagi", "sayo", "hayase", "ganji") else 4.5, 1.5) for n in who] + [("idle_touma",), ("attack_touma",)]
    path = os.path.join(ROOT, "src", "data", "sheets.js")
    if only: jobs = [j for j in jobs if any(only in str(v) for v in j)]
    with ProcessPoolExecutor(3) as ex:
        out = json.loads(open(path, encoding="utf-8").read().split("SHEETS = ")[1].rstrip().rstrip(";")) if only else {}
        for m in ex.map(job, jobs): out.update(m)
    for v in out.values():
        for k in ("walk", "idle", "blink", "frames"): v.pop(k, None)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write("// tools/motion.py が書き出す。手で直さない。\n// cols=横に並ぶ数, cw・ch=1コマの大きさ, h=元の絵の高さ, foot=足もとの余白, cx=体のまんなか\nexport const SHEETS = " + json.dumps(out, indent=2) + ";\n")
    print(len(out), "枚", sum(os.path.getsize(os.path.join(OUT, n + ".webp")) for n in out) // 1024, "KB")
