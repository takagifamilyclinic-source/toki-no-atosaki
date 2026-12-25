# 計算で描いた絵（Blender）を、ほかの背景と同じ「2点ひと組のドット絵」の肌にする。
#   python tools/dot.py 入力.png 出力.jpg [--gain 1.2] [--gamma 0.9] [--colors 72] [--sky r,g,b[:r,g,b]] [--px 2]
import sys
import numpy as np
from PIL import Image, ImageFilter


def opt(name, d):
    return type(d)(sys.argv[sys.argv.index(name) + 1]) if name in sys.argv else d


def dot(im, gain=1.0, gamma=1.0, colors=72, sky=None, px=2):
    im = im.convert("RGBA")
    W, H = im.size
    if sky:
        a, b = sky
        k = np.linspace(0, 1, H)[:, None, None] ** 1.4
        g = (np.array(a)[None, None] * (1 - k) + np.array(b)[None, None] * k).repeat(W, 1)
        bg = Image.fromarray(np.uint8(np.clip(g, 0, 255))).convert("RGBA")
        bg.alpha_composite(im)
        im = bg
    s = im.convert("RGB").resize((W // px, H // px), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 70, 2))
    x = np.asarray(s).astype(float) / 255
    x = np.clip(x * gain, 0, 1) ** gamma
    s = Image.fromarray(np.uint8(x * 255 + 0.5))
    q = s.quantize(colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE, kmeans=3).convert("RGB")
    return q.resize((W, H), Image.NEAREST)


if __name__ == "__main__":
    sky = None
    if "--sky" in sys.argv:
        v = [tuple(float(c) for c in q.split(",")) for q in opt("--sky", "").split(":")]
        sky = (v[0], v[-1])
    out = dot(Image.open(sys.argv[1]), opt("--gain", 1.0), opt("--gamma", 1.0), opt("--colors", 72), sky, opt("--px", 2))
    out.save(sys.argv[2], quality=90)
    print(sys.argv[2], out.size)
