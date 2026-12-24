# 環境音を書き出す（波・風・森・地下・深い海・暮れ・火）。使い方：python -I tools/music/amb.py 材料の置き場 出力先 [名前…]
# 1周の輪の上に音を置いていくので、くり返しの継ぎ目が無い。
import sys, os, json, math, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
import engine as E
from engine import SR, sg, room
from se import band, sweep, env, st, lv, tone, grains, fade, drum, resamp

A = {}
M = 0.3  # 前後の余り（秒）


def amb(sec, loud, seed):
    def deco(f): A[f.__name__.rstrip("_")] = (f, sec, loud, seed); return f
    return deco


class Ring:
    """1周 sec 秒の輪。はみ出した分は頭へ回る"""
    def __init__(s, sec, seed): s.n = int(sec * SR); s.y = np.zeros((s.n, 2), np.float32); s.r = np.random.default_rng(seed); s.sec = sec
    def put(s, t, x, db=0.0, pan=0.0):
        if x.ndim == 1: x = st(x, pan)
        elif pan: th = (pan + 1) * math.pi / 4; x = x * np.array([math.cos(th) * 1.414, math.sin(th) * 1.414], np.float32)
        x = x * np.float32(10 ** (db / 20)); i = int(t * SR) % s.n
        while len(x): k = min(len(x), s.n - i); s.y[i : i + k] += x[:k]; x = x[k:]; i = 0
    def noise(s, wide=0.8):
        a, b, c = s.r.normal(0, 0.3, (3, s.n)); return np.stack([a * (1 - wide) + b * wide, a * (1 - wide) + c * wide], 1).astype(np.float32)
    def bed(s, lo, hi, db, wob=0.0, wide=0.8, per=5):  # ずっと鳴っている地の音。wob＝大きさの揺れ（dB）
        x = s.noise(wide); f = np.fft.rfftfreq(s.n, 1 / SR); g = 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4) / np.sqrt(1 + (f / hi) ** 4)
        x = np.fft.irfft(np.fft.rfft(x, axis=0) * g[:, None], s.n, axis=0).astype(np.float32); x /= np.sqrt((x ** 2).mean()) + 1e-9
        if wob:  # ゆっくりした揺れ（1周でもとに戻る）
            t = np.arange(s.n) / s.n; w = sum(math.sin(s.r.uniform(0, 6.28)) * 0 + np.sin(2 * math.pi * (k * t + s.r.random())) / math.sqrt(k) for k in range(1, per + 1)); w = w / np.abs(w).max(); x = x * (10 ** (w * wob / 20))[:, None].astype(np.float32)
        s.y += x * np.float32(10 ** (db / 20))
    def wrapfilt(s, sos): z = np.concatenate([s.y[-SR:], s.y]); s.y = E.filt(sos, z)[SR:]
    def rev(s, kind, wet, lo=200):
        ir = room(kind); X = np.fft.rfft(s.y, axis=0); h = np.zeros((s.n, 2)); L = min(len(ir), s.n); h[:L] = ir[:L]; f = np.fft.rfftfreq(s.n, 1 / SR); g = 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4); s.y = s.y + np.fft.irfft(X * np.fft.rfft(h, axis=0) * g[:, None], s.n, axis=0).astype(np.float32) * np.float32(wet)


def wv(r, big=1.0, pan=0.0):  # ひと波：寄せる→くずれる→引いて泡立つ
    up = r.uniform(1.6, 2.6); dn = r.uniform(2.6, 4.2); sec = up + dn; n = int(sec * SR); a, b, c = r.normal(0, 0.3, (3, n)); x = np.stack([a * 0.5 + b * 0.5, a * 0.5 + c * 0.5], 1).astype(np.float32)
    lo = env(sweep(x, [(0, 180), (up * 0.8, 420 * big), (up, 900 * big), (up + 0.8, 620), (sec, 260)], 0.55), (0, 0), (up * 0.6, 0.3), (up, 1), (up + 0.7, 0.55), (sec, 0))
    hi = env(band(x[::-1].copy(), 1900, 7500), (0, 0), (up * 0.85, 0.08), (up + 0.12, 0.75), (up + 0.9, 0.55), (up + dn * 0.6, 0.22), (sec, 0)); th = (pan + 1) * math.pi / 4
    return (lo * 1.0 + hi * 0.34) * np.array([math.cos(th) * 1.414, math.sin(th) * 1.414], np.float32)


def kamome(r):  # かもめ：高い声がすべり落ちる、ひと鳴き
    out = []
    for i in range(r.integers(2, 5)):
        d = r.uniform(0.18, 0.3); t = np.arange(int(d * SR)) / SR; f = np.interp(t / d, [0, 0.25, 1], [1500, 2050, 1250]) * r.uniform(0.95, 1.06); ph = 2 * math.pi * np.cumsum(f) / SR; x = np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.3 * np.sin(3 * ph); x *= np.sin(math.pi * np.minimum(t / d, 1)) ** 0.7; out += [x, np.zeros(int(r.uniform(0.06, 0.16) * SR))]
    return np.concatenate(out).astype(np.float32) * 0.2


def tori(r, kind):  # 森の鳥：3とおり
    out = []
    if kind == 0:  # 澄んだ長い笛のあと、ひと節
        t = np.arange(int(0.75 * SR)) / SR; out.append(np.sin(2 * math.pi * 1650 * t) * np.sin(math.pi * np.minimum(t / 0.75, 1)) ** 0.5 * np.minimum(1, t / 0.4)); out.append(np.zeros(int(0.05 * SR)))
        for f0, f1, d in ((2600, 3400, 0.09), (3300, 1900, 0.14), (2500, 2100, 0.12)): t = np.arange(int(d * SR)) / SR; out.append(np.sin(2 * math.pi * np.cumsum(f0 + (f1 - f0) * t / d) / SR) * np.sin(math.pi * t / d))
    elif kind == 1:
        for _ in range(r.integers(4, 8)): d = 0.07; t = np.arange(int(d * SR)) / SR; f = 4200 + 700 * np.sin(math.pi * t / d); out += [np.sin(2 * math.pi * np.cumsum(f) / SR) * np.sin(math.pi * t / d), np.zeros(int(r.uniform(0.05, 0.09) * SR))]
    else:
        for i in range(2): d = 0.32; t = np.arange(int(d * SR)) / SR; f = (760, 640)[i]; out += [np.sin(2 * math.pi * f * t) * np.sin(math.pi * t / d) ** 0.7, np.zeros(int(0.1 * SR))]
    return np.concatenate(out).astype(np.float32) * 0.2


def higurashi(r):  # かなかなかな…
    n = r.integers(12, 18); out = []
    for i in range(n):
        d = 0.115 + 0.05 * i / n; t = np.arange(int(d * SR)) / SR; f = 4300 - 260 * i / n; g = (0.25 + 0.75 * math.sin(math.pi * min(1, (i + 1) / (n * 0.75)) / 2)) * (1 - max(0, i - n * 0.6) / n * 1.8)
        out.append((np.sin(2 * math.pi * f * t) + 0.35 * np.sin(2 * math.pi * f * 2.02 * t)) * np.exp(-t / (d * 0.42)) * np.minimum(1, t / 0.006) * max(0.05, g))
    return np.concatenate(out).astype(np.float32) * 0.2


def suzumushi(r):  # りーん、りーん
    d = r.uniform(1.0, 1.5); t = np.arange(int(d * SR)) / SR; f = r.uniform(4050, 4400); return (np.sin(2 * math.pi * f * t) * (0.62 + 0.38 * np.sin(2 * math.pi * 23 * t)) * np.sin(math.pi * np.minimum(t / d, 1)) ** 0.6).astype(np.float32) * 0.12


def shizuku(r):  # しずく：下がって、はね上がる
    d = 0.16; t = np.arange(int(d * SR)) / SR; f0 = r.uniform(650, 1500); f = f0 * (1 + 0.55 * (t / d) ** 1.5); return (np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t / 0.028) * np.minimum(1, t / 0.002)).astype(np.float32) * 0.35


@amb(26, -33, 1)
def nami(R):  # 港・浜の、おだやかな波
    R.bed(90, 480, -24, 4); t = 0.0
    for i in range(7): R.put(i * 26 / 7 + R.r.uniform(-0.5, 0.5), wv(R.r, 1.0, R.r.uniform(-0.45, 0.45)), R.r.uniform(-4, 0))
    for t in (5.2, 17.8): R.put(t, kamome(R.r), -22, R.r.uniform(-0.6, 0.6))
    R.rev("open", 0.18)
@amb(24, -30, 2)
def umi(R):  # 沖の船の上：風と、船べりの水
    R.bed(120, 700, -17, 5); R.bed(500, 2600, -27, 6)
    for i in range(6): R.put(i * 4 + R.r.uniform(-0.6, 0.6), wv(R.r, 1.5, R.r.uniform(-0.6, 0.6)), R.r.uniform(-3, 1))
    for i in range(16): R.put(R.r.uniform(0, 24), lv(grains(0.4, 14, 900, 3600, (0.003, 0.01), 1.0), -30), R.r.uniform(-6, 0), R.r.uniform(-0.5, 0.5))
    R.rev("open", 0.12)
@amb(24, -36, 3)
def kaze(R):  # 丘・山の風と、草
    R.bed(150, 520, -18, 8, per=4); R.bed(900, 3400, -29, 9, per=6); x = sweep(R.noise(0.5), [(0, 420), (4, 760), (9, 500), (14, 900), (19, 560), (24, 420)], 7.0); g = np.interp(np.arange(R.n) / SR, [0, 3, 6, 10, 14, 18, 24], [0.2, 0.8, 0.3, 0.9, 1.0, 0.3, 0.2]); x = x / (np.abs(x).max() + 1e-9); R.y += (x * g[:, None] * 0.05).astype(np.float32); R.rev("open", 0.15)
@amb(28, -36, 4)
def mori(R):  # 森：葉ずれと鳥
    R.bed(700, 4200, -28, 7, per=6); R.bed(120, 420, -31, 5)
    for t, k, g, p in ((1.5, 0, -6, -0.5), (6.0, 1, -10, 0.6), (9.4, 2, -8, 0.2), (13.2, 1, -12, -0.7), (16.8, 0, -10, 0.55), (21.0, 2, -10, -0.3), (24.6, 1, -9, 0.35)): R.put(t, tori(R.r, k), g, p)
    R.rev("big", 0.35)
@amb(22, -37, 5)
def chika(R):  # 地下：しずくと、低いうなり
    R.bed(40, 150, -21, 5, 0.4); R.bed(250, 700, -36, 6)
    for t in (0.8, 3.1, 3.5, 6.4, 9.0, 11.7, 12.0, 15.3, 18.2, 20.6): R.put(t + R.r.uniform(-0.2, 0.2), shizuku(R.r), R.r.uniform(-7, 1), R.r.uniform(-0.8, 0.8))
    R.rev("cave", 0.7)
@amb(24, -34, 6)
def fukami(R):  # 深い海：重い水と、泡
    R.bed(35, 130, -15, 5, 0.5); R.bed(200, 520, -31, 8)
    for t in (1.2, 5.6, 10.4, 14.9, 19.7):
        for i in range(R.r.integers(5, 11)): d = 0.1; q = np.arange(int(d * SR)) / SR; f = R.r.uniform(260, 620) * (1 + 0.7 * q / d); R.put(t + i * R.r.uniform(0.06, 0.12), (np.sin(2 * math.pi * np.cumsum(f) / SR) * np.sin(math.pi * q / d)).astype(np.float32) * 0.25, R.r.uniform(-16, -8), R.r.uniform(-0.6, 0.6))
    for t, f in ((3.0, 92), (12.5, 78)): q = np.arange(int(4.2 * SR)) / SR; R.put(t, (np.sin(2 * math.pi * np.cumsum(f * (1 + 0.12 * np.sin(math.pi * q / 4.2))) / SR) * np.sin(math.pi * q / 4.2) ** 1.5).astype(np.float32) * 0.2, -9, 0.3)
    R.rev("deep", 0.6, 120)
@amb(30, -35, 7)
def yube(R):  # 暮れ残り：ひぐらしが遠くで鳴き、鈴虫が足もとで鳴く。波は低い
    R.bed(90, 380, -27, 4)
    for i in range(5): R.put(i * 6 + R.r.uniform(-0.6, 0.6), wv(R.r, 0.8, R.r.uniform(-0.4, 0.4)), R.r.uniform(-9, -6))
    for t, g, p in ((1.0, -4, -0.6), (4.6, -8, 0.7), (11.2, -5, 0.4), (14.4, -10, -0.8), (21.5, -4, -0.2), (24.9, -8, 0.8)): R.put(t, higurashi(R.r), g, p)
    for t in np.arange(0.4, 29, 1.9): R.put(t + R.r.uniform(-0.2, 0.2), suzumushi(R.r), R.r.uniform(-17, -12), -0.5)
    R.rev("big", 0.45)
@amb(22, -34, 8)
def hi(R):  # 大きな火のまわり
    R.bed(120, 700, -20, 3, per=9); R.bed(45, 130, -22, 4)
    for _ in range(120): R.put(R.r.uniform(0, 22), grains(0.05, 3, 1200, 7000, (0.0008, 0.004), 1.0) * 1.0, R.r.uniform(-22, -9), R.r.uniform(-0.5, 0.5))
    for _ in range(16): R.put(R.r.uniform(0, 22), grains(0.12, 8, 500, 3000, (0.002, 0.006), 1.0), R.r.uniform(-14, -7), R.r.uniform(-0.4, 0.4))
    R.rev("open", 0.15)
@amb(24, -36, 9)
def yama(R):  # 山の町：高い風と、遠くの水音、ときどき石を打つ音
    R.bed(160, 620, -20, 7, per=4); R.bed(1600, 5200, -32, 4, per=7)
    for t0, p in ((2.0, 0.6), (8.6, -0.6), (15.4, 0.5), (20.2, -0.4)):
        for i in range(3): R.put(t0 + i * 0.62 + R.r.uniform(-0.02, 0.02), lv(tone(R.r.uniform(1450, 1560), 0.3, 0.035) + tone(2710, 0.3, 0.02) * 0.6, -30), R.r.uniform(1, 4), p)
    R.rev("big", 0.55)
@amb(24, -34, 10)
def machi(R):  # 海の町：波と綱のきしみ、かもめ、遠くの槌
    R.bed(100, 520, -24, 4)
    for i in range(5): R.put(i * 4.8 + R.r.uniform(-0.6, 0.6), wv(R.r, 0.9, R.r.uniform(-0.5, 0.5)), R.r.uniform(-7, -3))
    for t in (2.4, 9.6, 18.9): R.put(t, kamome(R.r), R.r.uniform(-22, -18), R.r.uniform(-0.8, 0.8))
    for t0, p in ((5.0, -0.5), (14.0, 0.6)):
        for i in range(4): R.put(t0 + i * 0.5, lv(np.asarray(drum("wood", 0.6, 0.2)[0]), -30), -10, p)
    R.rev("open", 0.3)


def main():
    src, dst, names = sys.argv[1], sys.argv[2], sys.argv[3:]; E.setup(src); os.makedirs(dst, exist_ok=True)
    for n in names or list(A):
        f, sec, loud, seed = A[n]; import se; se.RNG = np.random.default_rng(seed + 100); R = Ring(sec, seed); f(R); R.wrapfilt(sg.butter(2, 45, "hp", fs=SR, output="sos")); y = R.y; k = int(M * SR); y = np.concatenate([y[-k:], y, y[:k]])
        y = y * np.float32(10 ** ((loud - E.lufs(y)) / 20)); pk = float(np.abs(y).max()); y = E.limit(y, 0.89); wav = os.path.join(dst, "amb_" + n + ".wav"); E.write_wav(wav, y); mp3 = wav[:-4] + ".mp3"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "libmp3lame", "-q:a", "6", "-ar", "44100", mp3], check=True); json.dump({"loop": [M, M + sec]}, open(os.path.join(dst, "amb_" + n + ".json"), "w"))
        print(f"{n:8s} {sec}秒 山{pk:.2f} {E.lufs(y):.1f}LUFS {os.path.getsize(mp3) / 1024:.0f}KB", flush=True)


if __name__ == "__main__": main()
