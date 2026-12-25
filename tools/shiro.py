# 人・敵・物の絵の、体と腕のあいだなどに残った「まっ白な点」を抜く（元の絵は art-raw/shiro-backup に写す）。
#   python tools/shiro.py 出力先 [--write]   … 抜く所を赤むらさきで見せる（左＝元、右＝あと）
import glob, os, shutil, sys
import cv2
import numpy as np
from PIL import Image, ImageDraw

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
# 白い光や白い体が持ち味の絵は、さわらない
KEEP = set("foe_izuminushi foe_kuzurenushi foe_nekui foe_yodomi foe_fujihami foe_scout foe_kagerou foe_yugehami foe_tsubute foe_kuregui obj_atosaki".split())
# 線に囲まれて、外とつながっていない白まで抜く絵
INSIDE = set("foe_dorohami foe_isogani foe_kagehami npc_uriko npc_nazuna npc_mizusaki foe_yumimochi npc_ko npc_kajika npc_murako".split())
RIM = set("foe_hainushi foe_itohami foe_koriba foe_shimohami foe_uronushi foe_tsuribikui foe_nagarezu foe_kagenui foe_ushiobi foe_sokobi foe_dorohami npc_nazunako".split())
K3 = np.ones((3, 3), np.uint8)


def clean(n, a):
    # 主や敵の「白いシールのふち」は、何度かに分けて外から削る
    b, hit = a.copy(), np.zeros(a.shape[:2], bool)
    for _ in range(5 if n in RIM else 1):
        h = once(n, b)
        if not h.any():
            break
        b[h] = 0
        hit |= h
    return hit


def once(n, a):
    rgb, al = a[..., :3].astype(int), a[..., 3]
    w = (rgb.min(-1) > (206 if n in RIM else 228)) & (al > 0) & (rgb[..., 2] - rgb[..., 0] < 13)  # 青白い糸や光は残す
    k, lab, st, _ = cv2.connectedComponentsWithStats(w.astype(np.uint8), connectivity=4)
    clear = cv2.dilate((al < (120 if n in RIM else 40)).astype(np.uint8), np.ones((5, 5), np.uint8) if n in RIM else K3) > 0
    hit = np.zeros_like(w)
    for i in range(1, k):
        if st[i, 4] < 3:
            continue
        m = lab == i
        ring = m & ~(cv2.erode(m.astype(np.uint8), K3) > 0)
        if (m & clear).sum() >= max(2, ring.sum() * 0.12):
            hit |= m
        elif n in INSIDE and st[i, 4] > 14 and rgb[m].min(-1).mean() > 244 and (n.startswith("foe_") or st[i, 1] > 0.36 * a.shape[0]):  # 目の白は残す
            hit |= m
    # 抜いた所の、ふちの灰色も
    pale = (rgb.min(-1) > 172) & (rgb.max(-1) - rgb.min(-1) < 40) & (al > 0) & (rgb[..., 2] - rgb[..., 0] < 16)
    for _ in range(2):
        hit |= pale & (cv2.dilate(hit.astype(np.uint8), K3) > 0)
    return hit


if __name__ == "__main__":
    out, write = sys.argv[1], "--write" in sys.argv
    rows = []
    for f in sorted(sum([glob.glob(f"assets/{p}*.png") for p in ("npc_", "walk_", "hero_", "foe_", "obj_")], [])):
        n = os.path.basename(f)[:-4]
        if n in KEEP:
            continue
        a = np.asarray(Image.open(f).convert("RGBA")).copy()
        hit = clean(n, a)
        if hit.sum() < 4:
            continue
        b = a.copy()
        b[hit] = 0
        rows.append((n, a, b, hit))
        if write:
            os.makedirs("art-raw/shiro-backup", exist_ok=True)
            bk = f"art-raw/shiro-backup/{n}.png"
            if not os.path.exists(bk):
                shutil.copy2(f, bk)
            Image.fromarray(b).save(f, optimize=True)
    W = Image.new("RGB", (1840, 190 * ((len(rows) + 7) // 8)), (40, 50, 74))
    d = ImageDraw.Draw(W)
    for i, (n, a, b, h) in enumerate(rows):
        x, y = (i % 8) * 230, (i // 8) * 190
        for j, q in enumerate((a, b)):
            im = Image.fromarray(q)
            s = min(170 / im.height, 112 / im.width)
            im = im.resize((max(1, int(im.width * s)), int(im.height * s)), Image.NEAREST)
            W.paste(im, (x + j * 114, y + 14), im)
        d.text((x, y), f"{n} {int(h.sum())}", fill=(255, 255, 120))
    W.save(os.path.join(out, "shiro.jpg"), quality=92)
    print(len(rows))
