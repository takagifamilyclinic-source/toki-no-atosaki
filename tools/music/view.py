# 曲を「目で見る」。縦＝音の高さ（半音ごと）・横＝時間。上に大きさの線を引く
# python -I tools/music/view.py 曲.wav 出力.png はじめ秒 長さ秒
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np, engine as E
from PIL import Image, ImageDraw


def main():
    sr, x = E.read_wav(sys.argv[1]); a, d = float(sys.argv[3]), float(sys.argv[4]); m = x[int(a * sr) : int((a + d) * sr)].mean(1); W, lo, hi = 1500, 33, 105; per = 4
    out = np.zeros(((hi - lo) * per, W)); hop = len(m) / W
    for band, (l, h, n) in enumerate([(33, 57, 16384), (57, 81, 8192), (81, 105, 4096)]):
        w = np.hanning(n); f = np.arange(n // 2 + 1) * sr / n; pad = np.concatenate([np.zeros(n // 2), m, np.zeros(n)])
        S = np.array([np.abs(np.fft.rfft(pad[int(i * hop) : int(i * hop) + n] * w)) / w.sum() for i in range(W)]).T
        for k in range((l - lo) * per, (h - lo) * per):
            q = 440 * 2 ** ((lo + k / per - 69) / 12); j = q * n / sr; i0 = int(j); out[k] = S[i0] * (1 - j + i0) + S[i0 + 1] * (j - i0)
    db = 20 * np.log10(out + 1e-7); db = np.clip((db + 78) / 48, 0, 1); im = Image.fromarray((np.flipud(db) ** 1.2 * 255).astype(np.uint8)).convert("RGB"); d2 = ImageDraw.Draw(im)
    for o in range(36, 105, 12): y = (hi - o) * per; d2.line([(0, y), (W, y)], fill=(70, 40, 90)); d2.text((2, y - 11), f"C{o // 12 - 1}", fill=(255, 200, 80))
    for t in range(int(d) + 1):
        if t % 5 == 0: d2.text((t / d * W, 2), str(int(a + t)), fill=(120, 220, 255))
    e = E.envelope(m, sr, d / W); L = np.clip((20 * np.log10(e + 1e-6) + 60) / 60, 0, 1); d2.line([(i, 60 - v * 58) for i, v in enumerate(L[:W])], fill=(255, 90, 90))
    im.save(sys.argv[2])


main()
