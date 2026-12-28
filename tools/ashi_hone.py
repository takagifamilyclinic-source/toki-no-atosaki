# 町の人の絵（1枚絵）から、2本の足の分かれ目を割り出して、src/data/hone_ashi.js に書く。歩く時に、足を左右交互に振るため。
# 使い方：.venv/bin/python tools/ashi_hone.py [確認の絵.png]
# 出す数：[付け根の y, 分かれ目の x, 絵の左の足の x, 右の足の x, 地面の y]（絵の点）。下の TE は、目で見て直した分（None＝足を振らない）
import json, os, re, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TE = {
    'npc_uro': [262, 112, 82, 138, 294],  # 杖を足と取りちがえる
    'npc_guard': [229, 98, 65, 127, 295],  # 槍
    'npc_soma': [264, 138, 100, 190, 416],  # 斧
}
SUWARU = re.compile(r"_(s|sn|z|tsuri|k|suwari|w1|w2)$")  # 座っている人・石を打つ人

def hiraku(n):
    return np.asarray(Image.open(next(f for f in (os.path.join(HERE, "assets", n + e) for e in (".webp", ".png")) if os.path.exists(f))).convert("RGBA"))[:, :, 3] > 110

def shiraberu(a):
    H, W = a.shape
    ys = np.nonzero(a.any(1))[0]; soko = int(ys.max())
    obi = a[int(soko - H * 0.045): soko + 1]  # 足もとの帯
    xs = np.nonzero(obi.any(0))[0]
    best = None
    for x in range(int(W * 0.2), int(W * 0.82)):
        col = a[:, x]
        y = soko
        while y > H * 0.5 and not col[y]: y -= 1
        taka = soko - y
        if taka < H * 0.02: continue
        # 左右どちらにも、足（地面まで届く物）があるか。すきまは細いはず
        L = [q for q in xs if q < x]; M = [q for q in xs if q > x]
        if len(L) < W * 0.05 or len(M) < W * 0.05: continue
        aki = min(M) - max(L)
        s = taka - 0.35 * aki - 0.25 * abs(x - W / 2)
        if best is None or s > best[0]: best = (s, x, y, L, M)
    if not best: return None
    _, x, y, L, M = best
    l = [q for q in L if q > max(L) - W * 0.3]; m = [q for q in M if q < min(M) + W * 0.3]
    return [int(y + 1), int(x), int(np.mean(l)), int(np.mean(m)), soko]

def main():
    s = open(os.path.join(HERE, "src", "data", "hone_hito.js"), encoding="utf-8").read()
    na = [n for n in re.findall(r"^  ((?:npc|mu|hero)_[a-z0-9_]+): \{", s, re.M)]
    out = {}
    for n in na:
        if n in TE:
            if TE[n]: out[n] = TE[n]
            continue
        if SUWARU.search(n): continue
        q = shiraberu(hiraku(n))
        if q: out[n] = q
        else: print("分からない", n)
    with open(os.path.join(HERE, "src", "data", "hone_ashi.js"), "w", encoding="utf-8", newline="\n") as w:
        w.write("// 町の人の足。[付け根の y, 分かれ目の x, 絵の左の足の x, 右の足の x, 地面の y]（絵の点）。tools/ashi_hone.py が作る（手で直さない）\nexport const ASHI_HONE = {\n")
        for n, v in out.items(): w.write(f"  {n}: {json.dumps(v)},\n")
        w.write("};\n")
    print(len(na), "枚のうち", len(out), "枚")
    if len(sys.argv) > 1:
        F = ImageFont.truetype("/System/Library/Fonts/Hiragino Sans GB.ttc", 13); N = 13; W, H = 122, 190
        L = list(out); c = Image.new("RGB", (W * N, H * ((len(L) + N - 1) // N)), (104, 116, 140)); d = ImageDraw.Draw(c)
        for i, n in enumerate(L):
            im = Image.open(next(f for f in (os.path.join(HERE, "assets", n + e) for e in (".webp", ".png")) if os.path.exists(f))).convert("RGBA"); k = min((W - 6) / im.width, (H - 20) / im.height * 1.9)
            h0 = int(im.height * 0.48); q = im.crop((0, h0, im.width, im.height)); q = q.resize((int(q.width * k), int(q.height * k)))
            x, y = (i % N) * W + 3, (i // N) * H + 18; c.paste(q, (x, y), q); d.text((x, y - 16), n[4:] if n[3] == "_" else n, font=F, fill=(255, 240, 150))
            hip, xm, cl, cr, so = out[n]; Y = lambda v: y + (v - h0) * k
            d.line([(x + xm * k, Y(hip)), (x + xm * k, Y(so))], fill=(255, 60, 60), width=2); d.line([(x, Y(hip)), (x + im.width * k, Y(hip))], fill=(255, 220, 60))
            for v in (cl, cr): d.ellipse([x + v * k - 3, Y(so) - 6, x + v * k + 3, Y(so)], fill=(60, 255, 160))
        c.save(sys.argv[1]); print(c.size)

main()
