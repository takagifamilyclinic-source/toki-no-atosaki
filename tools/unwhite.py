# 人と敵の絵の、外側の白いふちと、すき間に残った白い紙（motion.py の NUKI）を取る。使い方: python tools/unwhite.py <見くらべpngの出力先> [名前…] [--write]
# 元の絵は art-raw/white-backup に写してから書きかえる（公開しない場所）
import sys, os, glob, shutil
import numpy as np
from PIL import Image, ImageDraw
sys.argv, args = [sys.argv[0]], sys.argv[1:]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from motion import strip_white, soroeru, ROOT
A, B = os.path.join(ROOT, "assets"), os.path.join(ROOT, "art-raw", "white-backup")
KEEP = set("""foe_kagerou foe_nagarezu foe_izuminushi foe_kuzurenushi foe_nekui foe_shiohami foe_tsubute foe_kagenui foe_tsuribikui foe_hainushi foe_yugehami foe_ushiobi foe_koriba foe_shimohami foe_itohami foe_uronushi npc_sumi npc_tagane npc_touryou npc_ishigashira""".split())   # ふちが無い・透けている絵は、そのまま
out, write = args[0], "--write" in args
PICK = [v for v in args[1:] if not v.startswith("--")]
names = PICK or [os.path.basename(f)[:-4] for p in ("npc_", "foe_", "hero_", "walk_") for f in sorted(glob.glob(os.path.join(A, p + "*.png")))]
rows = []
for n in names:
    bk = os.path.join(B, n + ".png"); src = bk if os.path.exists(bk) and not PICK else os.path.join(A, n + ".png")   # 名前を指定した時は、いまの絵から（あとの直しを戻さない）
    im = Image.open(src).convert("RGBA"); a = np.array(im); b = soroeru(strip_white(a), n); was, now = (a[..., 3] > 90).sum(), (b[..., 3] > 0).sum()
    rows.append((n, im, Image.fromarray(b), 100 * (was - now) / was))
    if write and n not in KEEP:
        os.makedirs(B, exist_ok=True)
        if not os.path.exists(bk): shutil.copy2(os.path.join(A, n + ".png"), bk)
        Image.fromarray(b).save(os.path.join(A, n + ".png"), optimize=True)
W = Image.new("RGB", (1980, 150 * ((len(rows) + 8) // 9)), (92, 120, 130)); d = ImageDraw.Draw(W)
for i, (n, a, b, p) in enumerate(rows):
    x, y = (i % 9) * 220, (i // 9) * 150
    for k, q in enumerate((a, b)):
        q = q.copy(); q.thumbnail((104, 130)); W.paste(q, (x + k * 108, y + 14), q)
    d.text((x + 2, y + 1), f"{n} {p:.0f}%", fill=(255, 255, 120) if p > 22 else (255, 255, 255))
W.save(os.path.join(out, "unwhite.png")); print(len(rows), W.size, [r[0] for r in rows if r[3] > 22])
