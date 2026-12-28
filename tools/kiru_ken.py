# 切り分けた腕や手の点検：体から消したのに、重ねる絵のほうに入っていない点（止まっている時に、すきまの線に見える）を数える
# 使い方: .venv/bin/python tools/kiru_ken.py [名,名…]
import json, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
ROOT = Path(__file__).resolve().parent.parent
JS = """
const { honeHito, HITO_NA } = await import(process.argv[1] + "/src/data/hone_hito.js"), { SHEETS } = await import(process.argv[1] + "/src/data/sheets.js");
const o = {};
for (const n of HITO_NA) { const c = SHEETS[n], r = honeHito(n, c ? c.cw : 200, c ? c.ch : 300); if (r.kiru) o[n] = { kiru: r.kiru.map((k) => ({ p: k.p, n: k.nuku || k.p, ume: k.ume || null, ura: k.ura || null })), nuri: r.nuri.map((k) => k.p), c: c ? [c.cw, c.ch, c.cols] : null }; }
console.log(JSON.stringify(o));
"""
O = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", JS, str(ROOT)]))
S = 4  # 囲みの線の細かさ
def men(p, w, h):
    m = Image.new("L", (w * S, h * S))
    ImageDraw.Draw(m).polygon([(x * S, y * S) for x, y in p], fill=255)
    return np.asarray(m.resize((w, h), Image.BOX)) / 255
warui = 0
for na, q in O.items():
    if len(sys.argv) > 1 and na not in sys.argv[1].split(","): continue
    f = ROOT / "assets" / f"{na}.webp"
    if not f.exists(): continue
    im = Image.open(f).convert("RGBA")
    if q["c"]:
        cw, ch, co = q["c"]
        im = im.crop((0, ch, cw, ch * 2)) if im.height >= ch * 2 else im.crop((0, 0, cw, ch))
    w, h = im.size
    a = np.asarray(im)[..., 3] / 255
    nokori, kasa = a.copy(), np.zeros_like(a)
    for k in q["kiru"]:
        nokori = nokori * (1 - men(k["n"], w, h))
    for k in q["kiru"]:
        kasa = np.maximum(kasa, a * men(k["p"], w, h))
    for p in q["nuri"] + [k["ume"] for k in q["kiru"] if k["ume"]]:
        kasa = np.maximum(kasa, a * men(p, w, h))
    ware = a - (nokori + kasa - nokori * kasa)
    ys, xs = np.nonzero(ware > 0.35)
    if len(xs):
        warui += 1
        print(na, len(xs), "点", "x", xs.min(), "〜", xs.max(), "y", ys.min(), "〜", ys.max())
print("すきまのある絵", warui)
