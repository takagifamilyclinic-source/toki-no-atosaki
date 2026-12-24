# 効果音を書き出す。使い方：python -I tools/music/se.py 材料の置き場 出力先
# 録音された楽器の音と、計算で作った波・風・火・石などを重ねて、1つずつ波形にし、1本の se.mp3 にまとめる。
# 何秒めにどの音があるかは se.json（あとで src/data/sounds.js に写す）。
import sys, os, json, math, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
import engine as E
from engine import SR, midi_of, voice, drum, resamp, filt, room, sg, njit

RNG = np.random.default_rng(77)
SE = {}


def se(loud, tail=0.0, rm=None, wet=0.25):
    """loud＝いちばん大きい所の大きさ（dB）。rm＝響きの部屋"""
    def deco(f):
        SE[f.__name__.rstrip("_")] = (f, loud, tail, rm, wet)
        return f
    return deco


def T(sec): return np.arange(int(sec * SR)) / SR
def st(m, pan=0.0):  # 1つの音を左右へ
    a = (pan + 1) * math.pi / 4; return np.stack([m * math.cos(a) * 1.414, m * math.sin(a) * 1.414], 1).astype(np.float32)
def white(sec, wide=0.5):
    n = int(sec * SR); a, b, c = RNG.normal(0, 0.3, (3, n)); return np.stack([a * (1 - wide) + b * wide, a * (1 - wide) + c * wide], 1).astype(np.float32)
def band(x, lo=None, hi=None, o=2):
    if lo: x = filt(sg.butter(o, lo, "hp", fs=SR, output="sos"), x)
    if hi: x = filt(sg.butter(o, hi, "lp", fs=SR, output="sos"), x)
    return x


@njit(cache=True, fastmath=True)
def _svf(x, f, q):
    out = np.zeros_like(x)
    for c in range(x.shape[1]):
        a = 0.0; b = 0.0
        for i in range(x.shape[0]):
            g = math.tan(math.pi * min(f[i], 0.45)); k = 1 / q; h = 1 / (1 + g * (g + k)); v = (x[i, c] - b) * h * g + a * h; w = b + g * v
            a = 2 * v - a; b = 2 * w - b; out[i, c] = v * k
    return out


def sweep(x, pts, q=1.2):  # 真ん中の高さが動く帯。pts＝[(秒, Hz)]
    t = np.arange(len(x)) / SR; f = np.exp(np.interp(t, [p[0] for p in pts], [math.log(p[1]) for p in pts])) / SR
    return _svf(x.astype(np.float64), f, q).astype(np.float32)


def env(x, *pts):  # 大きさの形。pts＝(秒, 倍)
    t = np.arange(len(x)) / SR; g = np.interp(t, [p[0] for p in pts], [p[1] for p in pts]); return x * (g[:, None] if x.ndim == 2 else g).astype(np.float32)
def dec(x, tau, at=0.001):  # すぐ立って、消えていく
    t = np.arange(len(x)) / SR; g = np.minimum(t / at, 1) * np.exp(-t / tau); return x * (g[:, None] if x.ndim == 2 else g).astype(np.float32)
def tone(f, sec, tau, pan=0.0, f1=None, at=0.002):
    t = T(sec); ph = 2 * math.pi * (f * t if f1 is None else np.cumsum(f1 + (f - f1) * np.exp(-t / (sec * 0.22))) / SR); return st(dec(np.sin(ph), tau, at), pan)
def ins(name, note, dur, v, cents=0, tail=1.0): return voice(name, midi_of(note) if isinstance(note, str) else note, dur, v, cents=cents, tail=tail)[0]
def dr(name, v, dur=None): return drum(name, v, dur)[0]
def pitch(x, k): return resamp(x, 0.0, k, int(len(x) / k) - 4, 0.0, 0.0, 1.0)
def fade(x, a=0.0, b=0.05):
    x = x.copy(); n = int(a * SR); m = int(b * SR)
    if n: x[:n] *= np.linspace(0, 1, n, dtype=np.float32)[:, None]
    if m: x[-m:] *= np.linspace(1, 0, m, dtype=np.float32)[:, None] ** 1.4
    return x


def mix(*L):  # (秒, 音, dB[, 左右])
    n = max(int(l[0] * SR) + len(l[1]) for l in L); y = np.zeros((n, 2), np.float32)
    for l in L:
        a = int(l[0] * SR); x = l[1] if l[1].ndim == 2 else st(l[1])
        if len(l) > 3: th = (l[3] + 1) * math.pi / 4; x = x * np.array([math.cos(th) * 1.414, math.sin(th) * 1.414], np.float32)
        y[a : a + len(x)] += x * np.float32(10 ** (l[2] / 20))
    return y


def lv(x, db=-18):  # 大きさをそろえてから重ねる（いちばん大きい50ミリ秒）
    k = E.kweight(x); w = int(0.05 * SR); p = (k ** 2).mean(1); n = max(1, len(p) // w); m = p[: n * w].reshape(n, -1).mean(1).max() if len(p) >= w else p.mean()
    return x * np.float32(10 ** ((db - 10 * math.log10(m + 1e-12)) / 20))


def grains(sec, n, lo, hi, tau=(0.004, 0.02), curve=2.0, wide=0.8):  # 小さな粒（石・火の粉・しぶき）
    y = np.zeros((int(sec * SR) + 4000, 2), np.float32)
    for _ in range(n):
        a = RNG.random() ** curve * sec * 0.95; f = lo * (hi / lo) ** RNG.random(); t = RNG.uniform(*tau); m = int(t * 7 * SR); x = RNG.normal(0, 1, m) * np.exp(-np.arange(m) / SR / t)
        x = sg.lfilter(*sg.iirpeak(min(f, 18000), 2.2, fs=SR), x); i = int(a * SR); m = min(m, len(y) - i); y[i : i + m] += st(x[:m] * RNG.uniform(0.3, 1) * (1 - a / sec * 0.7), RNG.uniform(-wide, wide))
    return y


def pings(sec, n, lo, hi, tau=(0.03, 0.2), curve=2.0):  # 硝子や水の、澄んだ粒
    y = np.zeros((int((sec + 0.6) * SR), 2), np.float32)
    for _ in range(n):
        a = RNG.random() ** curve * sec; f = lo * (hi / lo) ** RNG.random(); t = RNG.uniform(*tau); x = tone(f, min(0.6, t * 5), t, RNG.uniform(-0.8, 0.8)) * np.float32(RNG.uniform(0.2, 1)); i = int(a * SR); m = min(len(x), len(y) - i); y[i : i + m] += x[:m]
    return y


def whoosh(sec, f0, f1, f2, pk=0.5, q=1.1):
    return env(sweep(white(sec), [(0, f0), (sec * pk, f1), (sec, f2)], q), (0, 0), (sec * pk * 0.6, 0.35), (sec * pk, 1), (sec, 0))


def boom(f0=120, f1=42, sec=0.6, tau=0.18): return tone(f0, sec, tau, f1=f1)
def water(sec, pk, hi=3800):  # 波がくずれる
    a = env(sweep(white(sec, 0.8), [(0, 260), (pk, hi * 0.45), (sec, 420)], 0.6), (0, 0), (pk * 0.7, 0.5), (pk, 1), (pk + 0.25, 0.55), (sec, 0)); b = env(band(white(sec, 0.9), 2600, 9000), (0, 0), (pk * 0.8, 0.15), (pk + 0.04, 0.8), (pk + 0.3, 0.35), (sec, 0))
    return mix((0, lv(a), 0), (0, lv(b), -8))


# ---------- 画面 ----------
@se(-27, rm="room", wet=0.18)
def ok(): return mix((0, lv(ins("kalim", "a4", 0.12, 0.5)), -2), (0.065, lv(ins("kalim", "d5", 0.2, 0.55)), 0))
@se(-31)
def next_(): return fade(mix((0, lv(ins("marim", "a4", 0.05, 0.3, tail=0.4)), 0), (0, lv(dec(band(white(0.05), 1500, 5000), 0.008)), -9)), 0, 0.05)
@se(-28)
def no(): return fade(mix((0, lv(ins("marim", "d3", 0.08, 0.4, tail=0.4)), 0), (0.11, lv(ins("marim", "c#3", 0.1, 0.45, tail=0.5)), 1)), 0, 0.06)
@se(-34)
def type_(): return fade(mix((0, lv(tone(740, 0.045, 0.011)), 0), (0, lv(dec(band(white(0.03), 900, 3500), 0.004)), -5)), 0, 0.012)
@se(-28, rm="room", wet=0.15)
def open_(): return mix((0, lv(env(sweep(white(0.2), [(0, 1800), (0.1, 4200), (0.2, 2600)], 0.8), (0, 0), (0.03, 1), (0.07, 0.35), (0.11, 0.9), (0.2, 0))), -3), (0.05, lv(ins("kalim", "d5", 0.2, 0.4)), -3), (0.11, lv(ins("kalim", "a5", 0.25, 0.4)), -3))
@se(-29, rm="room", wet=0.15)
def close_(): return mix((0, lv(env(sweep(white(0.16), [(0, 3600), (0.16, 1500)], 0.8), (0, 0), (0.03, 1), (0.16, 0))), -2), (0.02, lv(ins("kalim", "a4", 0.16, 0.36)), -4))
@se(-22, rm="hall", wet=0.3)
def get():
    L = [(i * 0.075, lv(ins("fharp", n, 0.7, 0.55)), -1 + i * 0.4) for i, n in enumerate(("d5", "f#5", "a5", "d6"))]
    return fade(mix(*L, (0.3, lv(ins("glock", "a6", 0.8, 0.36)), -7), (0.3, lv(ins("chime", "d6", 0.9, 0.4)), -4), (0.22, lv(pings(0.5, 26, 4200, 9000, (0.03, 0.12), 1.0)), -17)), 0, 0.4)
@se(-24, rm="room", wet=0.12)
def coin(): return fade(mix(*[(t, lv(mix((0, tone(f, 0.3, 0.05), 0), (0, tone(f * 1.52, 0.3, 0.035), -3), (0, tone(f * 2.31, 0.2, 0.02), -6))), g) for t, f, g in ((0, 2620, 0), (0.07, 3120, -3), (0.13, 2840, -2), (0.23, 3340, -6))]), 0, 0.1)
@se(-26, rm="room", wet=0.15)
def equip(): return fade(mix((0, lv(dr("framem", 0.6, 0.2)), -2), (0.05, lv(pitch(dr("anvil", 0.5, 0.35), 0.8)), -7), (0.09, lv(dec(band(white(0.1), 700, 2600), 0.02)), -8)), 0, 0.1)
@se(-21, rm="hall", wet=0.3)
def level():
    L = [(i * 0.09, lv(ins("fharp", n, 0.6, 0.6)), -2) for i, n in enumerate(("d4", "a4", "d5", "f#5", "a5"))]
    return fade(mix(*L, (0.46, lv(ins("glock", "d6", 1.0, 0.45)), -4), (0.46, lv(ins("chime", "a5", 1.2, 0.5)), -2), (0.46, lv(ins("horn", "d4", 0.7, 0.5)), -6), (0.46, lv(ins("horn", "a4", 0.7, 0.5)), -6)), 0, 0.5)


# ---------- 場面 ----------
@se(-25, rm="wood", wet=0.35)
def door():
    t = T(0.34); f = 62 + 40 * t / 0.34 + 6 * np.sin(2 * math.pi * 7 * t); saw = sg.sawtooth(2 * math.pi * np.cumsum(f) / SR); c = st(sg.lfilter(*sg.iirpeak(1250, 5, fs=SR), saw) + 0.7 * sg.lfilter(*sg.iirpeak(640, 4, fs=SR), saw), -0.1)
    return fade(mix((0, lv(env(c, (0, 0), (0.05, 0.7), (0.2, 0.5), (0.34, 0))), -10), (0.02, lv(dr("wood", 0.4, 0.12)), -12), (0.36, lv(dr("cajon", 0.45, 0.4)), 0), (0.365, lv(dec(band(white(0.1), 300, 1800), 0.02)), -8)), 0, 0.2)
@se(-31, rm="room", wet=0.1)
def walk():
    L = []
    for i, (t, g) in enumerate(((0, 0), (0.24, -2), (0.47, -5))): L += [(t, lv(env(sweep(white(0.12), [(0, 1500), (0.12, 900)], 0.7), (0, 0), (0.012, 1), (0.04, 0.45), (0.12, 0))), g, (-0.25, 0.2, -0.1)[i]), (t, lv(dec(band(white(0.1), 70, 240), 0.03)), g - 3), (t + 0.01, lv(grains(0.09, 26, 1800, 6000, (0.001, 0.004), 1.0)), g - 9)]
    return fade(mix(*L), 0, 0.08)
@se(-19, rm="big", wet=0.45)
def era():
    # 時代がめくれる：水が引く → 鈴の並びが上へ → 鐘の5つの頭
    rv = lv(water(1.0, 0.18, 4200))[::-1].copy(); L = [(0, rv, -5), (0.0, lv(fade(dr("swell2", 0.6)[int(0.9 * SR) : int(2.2 * SR)], 0.2, 0.3)), -9)]
    L += [(0.34 + i * 0.062, lv(ins("harp", n, 1.2, 0.55)), -6 + i * 0.35) for i, n in enumerate(("d4", "a4", "b4", "d5", "e5", "f#5", "a5", "b5", "d6", "e6"))]
    L += [(0.92, lv(ins("tbell", "e5", 1.5, 0.5)), -5), (1.0, lv(ins("glass", "a5", 0.9, 0.5)), -9), (0.96, lv(boom(95, 45, 0.7, 0.22)), -7), (0.95, lv(dr("mtree", 0.9, 1.4)), -13), (1.0, lv(water(1.3, 0.12, 3000)), -13)]
    return fade(mix(*L), 0.02, 0.8)
@se(-20, rm="hall", wet=0.25)
def encounter():
    L = [(0, lv(dr("taiko", 0.9, 0.5)), -1), (0.17, lv(dr("taiko", 1.0, 0.9)), 1), (0.17, lv(fade(dr("crash", 0.8, 0.8), 0, 0.5)), -8), (0.0, lv(whoosh(0.3, 500, 2600, 1500, 0.55)), -8)]
    L += [(0.17, lv(ins("tbnst", n, 0.2, 0.8)), -4) for n in ("d3", "a3", "eb4")] + [(0.17, lv(ins("vcsp", n, 0.2, 0.85)), -3) for n in ("d2", "a2")] + [(0.17, lv(ins("trem", "eb5", 0.5, 0.7)), -9)]
    return fade(mix(*L), 0, 0.4)
@se(-25, rm="open", wet=0.25)
def splash(): return fade(mix((0, lv(water(0.9, 0.08, 3600)), 0), (0.03, lv(boom(140, 60, 0.3, 0.06)), -5), (0.16, lv(pings(0.45, 16, 500, 1700, (0.02, 0.05), 1.2)), -12)), 0, 0.3)
@se(-26, rm="open", wet=0.2)
def fune():  # 船が出る。櫂と、水と、木のきしみ
    t = T(0.6); f = 46 + 16 * np.sin(math.pi * t / 0.6); saw = sg.sawtooth(2 * math.pi * np.cumsum(f) / SR); c = st(sg.lfilter(*sg.iirpeak(520, 5, fs=SR), saw) + 0.6 * sg.lfilter(*sg.iirpeak(980, 6, fs=SR), saw), 0.2)
    return fade(mix((0, lv(env(c, (0, 0), (0.15, 0.8), (0.45, 0.5), (0.6, 0))), -9), (0.1, lv(dr("slitl", 0.35, 0.4)), -8), (0.32, lv(water(1.2, 0.3, 2400)), 0), (0.7, lv(pings(0.6, 14, 420, 1300, (0.02, 0.06), 1.0)), -13)), 0, 0.5)
@se(-17, rm="open", wet=0.35)
def kane():
    # 鐘楼の大きな鐘。撞木があたり、うなりながら長く残る
    f0 = 118.0; P = [(1.0, 0, 5.2, 0.62), (2.02, -1, 3.4, 1.1), (2.74, -9, 2.2, 1.7), (3.36, -7, 1.7, 2.1), (4.22, -11, 1.2, 2.6), (5.43, -13, 0.85, 3.4), (6.71, -17, 0.6, 4.2), (8.3, -20, 0.4, 5.0), (10.6, -24, 0.25, 6.0)]
    L = []
    for k, g, tau, bt in P: L += [(0, tone(f0 * k, 5.6, tau, -0.15, at=0.006), g), (0, tone(f0 * k + bt, 5.6, tau * 0.92, 0.15, at=0.006), g - 2)]
    return fade(mix(*L, (0, lv(dr("gc", 0.8, 0.5), -14), 0), (0, lv(dec(band(white(0.2), 250, 1400), 0.03), -16), 0), (0.002, lv(pitch(dr("anvil", 0.8, 0.8), 0.42), -26), 0)), 0, 2.2)
@se(-21, rm="big", wet=0.5)
def bell(): return fade(mix((0, lv(ins("tbell", "e5", 1.8, 0.55)), 0), (0, lv(ins("chime", "e5", 1.6, 0.45)), -5), (0, lv(dr("nbell", 0.4, 1.2)), -12)), 0, 0.8)
@se(-19)
def hush():
    # 音が、海のほうへ吸われて、ふっと無くなる
    w = lv(water(1.5, 0.2, 3000))[::-1].copy(); v = ins("vibow", "a4", 1.2, 0.6); n = min(len(v), int(1.4 * SR)); t = np.arange(n) / SR; pos = np.cumsum(1 - 0.55 * (t / t[-1]) ** 2); b = np.stack([np.interp(pos, np.arange(len(v)), v[:, c]) for c in range(2)], 1).astype(np.float32)
    y = mix((0, w, 0), (0.05, lv(b), -7), (0.5, lv(tone(70, 0.95, 5.0)), -9)); y = y[: int(1.46 * SR)]; return env(y, (0, 0.05), (0.7, 0.35), (1.35, 1), (1.445, 1), (1.46, 0))
@se(-22, rm="cave", wet=0.4)
def ishi():  # 石が割れる
    return fade(mix((0, lv(dr("taiko", 0.9, 0.5)), 0), (0, lv(dec(band(white(0.25), 700, 5200), 0.035)), -1), (0.05, lv(grains(0.9, 120, 350, 2800, (0.004, 0.018), 2.4)), -3), (0.02, lv(pitch(dr("anvil2", 0.8, 0.5), 0.55)), -11), (0.3, lv(boom(80, 40, 0.5, 0.15)), -8)), 0, 0.3)
@se(-30, rm="room", wet=0.2)
def fuku():  # 灯を吹いて消す
    return fade(mix((0, lv(env(sweep(white(0.6), [(0, 700), (0.2, 1500), (0.6, 600)], 0.7), (0, 0), (0.12, 1), (0.32, 0.7), (0.5, 0))), 0), (0.42, lv(env(band(white(0.6), 3500, 9000), (0, 0), (0.03, 1), (0.6, 0))), -12)), 0, 0.2)
@se(-26, rm="wood", wet=0.2)
def nawa():  # 縄がきしむ
    t = T(0.9); f = 17 + 16 * np.sin(math.pi * t / 0.9); p = np.maximum(0, sg.sawtooth(2 * math.pi * np.cumsum(f) / SR)) ** 6; x = p * RNG.normal(0, 1, len(t)); c = st(sg.lfilter(*sg.iirpeak(760, 3, fs=SR), x) + 0.6 * sg.lfilter(*sg.iirpeak(1700, 4, fs=SR), x))
    return fade(env(c, (0, 0), (0.15, 0.8), (0.6, 1), (0.9, 0)), 0, 0.1)


# ---------- 戦い ----------
def ring(f, tau, k=1.0): return mix(*[(0, tone(f * a, tau * 5 * b, tau * b), g) for a, b, g in ((1, 1, 0), (1.58, 0.8, -3), (2.24, 0.6, -5), (2.92, 0.5, -8), (4.07, 0.3, -11))])
def body(v=0): return mix((0, lv(dec(band(white(0.1), 180, 900), 0.022)), v), (0, lv(boom(170, 62, 0.22, 0.05)), v + 1))
@se(-18, rm="room", wet=0.15)
def slash(): return fade(mix((0, lv(whoosh(0.17, 1100, 5200, 2600, 0.55, 1.4)), -4), (0.085, lv(dec(band(white(0.12), 2200, 9500), 0.018)), 0), (0.085, body(-3), 0), (0.087, lv(ring(2380, 0.07)), -9)), 0, 0.1)
@se(-19, rm="room", wet=0.15)
def arrow(): return fade(mix((0, lv(ins("vlapz", "d3", 0.1, 0.8, tail=0.5)), -5), (0, lv(dec(band(white(0.05), 900, 4000), 0.008)), -6), (0.02, lv(whoosh(0.15, 3200, 6800, 4200, 0.6, 2.2)), -5), (0.15, lv(dr("cajonh", 0.6, 0.2)), 0), (0.15, lv(dec(band(white(0.06), 1200, 5000), 0.01)), -4)), 0, 0.1)
@se(-16.5, rm="room", wet=0.2)
def smash(): return fade(mix((0, lv(whoosh(0.12, 350, 1500, 900, 0.7)), -9), (0.07, lv(dr("taiko", 0.95, 0.6)), 0), (0.07, lv(dec(band(white(0.16), 300, 3200), 0.028)), -1), (0.09, lv(grains(0.42, 46, 420, 2600, (0.003, 0.012), 1.8)), -6), (0.07, lv(boom(150, 46, 0.4, 0.1)), -2)), 0, 0.2)
@se(-15, rm="hall", wet=0.25)
def smash2(): return fade(mix((0, lv(whoosh(0.14, 300, 1500, 800, 0.8)), -8), (0.09, lv(dr("taiko", 1.0, 0.9)), 1), (0.09, lv(dr("gc", 0.95, 0.9)), 0), (0.09, lv(dec(band(white(0.25), 250, 4200), 0.045)), 0), (0.12, lv(grains(0.9, 120, 300, 2600, (0.004, 0.018), 1.9)), -4), (0.09, lv(boom(130, 36, 0.7, 0.18)), 0)), 0, 0.3)
@se(-17.5, rm="room", wet=0.15)
def ono(): return fade(mix((0, lv(whoosh(0.16, 600, 2600, 1300, 0.6)), -5), (0.09, lv(dr("cajon", 0.9, 0.3)), 0), (0.09, lv(dr("wood", 0.9, 0.15)), -8), (0.09, lv(dec(band(white(0.12), 900, 6000), 0.02)), -2), (0.092, lv(ring(1720, 0.05)), -12)), 0, 0.12)
@se(-19, rm="hall", wet=0.35)
def suzu(): return fade(mix((0, lv(dr("nbell", 0.8, 0.9)), 0), (0.03, lv(ins("glock", "a5", 0.6, 0.5)), -5), (0.0, lv(pings(0.25, 22, 3600, 7800, (0.02, 0.1), 1.2)), -9), (0.02, body(-9), 0)), 0, 0.4)
@se(-18, rm="room", wet=0.18)
def yari(): return fade(mix((0, lv(whoosh(0.13, 900, 4200, 2600, 0.7, 1.8)), -3), (0.09, body(-1), 0), (0.09, lv(env(sweep(white(0.5, 0.8), [(0, 500), (0.08, 1500), (0.5, 420)], 0.6), (0, 0), (0.02, 1), (0.15, 0.5), (0.5, 0))), -4), (0.12, lv(grains(0.4, 34, 1500, 6500, (0.001, 0.004), 1.2)), -9)), 0, 0.15)
@se(-18, rm="hall", wet=0.25)
def sao(): return fade(mix((0, lv(whoosh(0.24, 420, 2100, 1100, 0.6)), -2), (0.13, lv(dr("slith", 0.8, 0.3)), -1), (0.13, body(-2), 0), (0.14, lv(ins("chime", "a5", 0.5, 0.5)), -9)), 0, 0.2)
@se(-15.5, rm="hall", wet=0.25)
def fire():
    n = white(1.0, 0.8); t = np.arange(len(n)) / SR; fl = 0.75 + 0.25 * np.interp(t, np.arange(0, 1.05, 0.022), RNG.random(len(np.arange(0, 1.05, 0.022)))); a = env(sweep(n, [(0, 260), (0.1, 1500), (0.35, 900), (1.0, 260)], 0.55), (0, 0), (0.05, 1), (0.3, 0.7), (1.0, 0)) * fl[:, None].astype(np.float32)
    return fade(mix((0, lv(a), 0), (0, lv(boom(120, 44, 0.6, 0.15)), -3), (0.05, lv(grains(0.8, 80, 1400, 7000, (0.001, 0.005), 1.1)), -9)), 0, 0.3)
@se(-14.5, rm="hall", wet=0.3)
def boom_(): return fade(mix((0, lv(dec(band(white(0.5, 0.8), 80, 5200), 0.07)), 0), (0, lv(dr("gc", 1.0, 1.0)), 1), (0, lv(boom(140, 32, 0.9, 0.24)), 1), (0.03, lv(env(sweep(white(1.1, 0.9), [(0, 1700), (0.3, 700), (1.1, 180)], 0.5), (0, 1), (1.1, 0))), -4), (0.08, lv(grains(0.9, 70, 500, 4200, (0.002, 0.01), 1.4)), -7)), 0, 0.4)
@se(-15.5, rm="open", wet=0.25)
def wave(): return fade(mix((0, lv(water(1.35, 0.3, 4200)), 0), (0.1, lv(boom(85, 38, 0.9, 0.3)), -2), (0.24, lv(grains(0.7, 90, 2200, 8000, (0.002, 0.006), 1.3)), -11), (0.42, lv(pings(0.6, 22, 480, 1900, (0.02, 0.05), 1.2)), -15)), 0.01, 0.4)
@se(-16, rm="cave", wet=0.2)
def quake():
    n = band(white(1.2, 0.4), 28, 150); t = np.arange(len(n)) / SR; n = n * (0.65 + 0.35 * np.sin(2 * math.pi * 11 * t))[:, None].astype(np.float32); return fade(mix((0, lv(env(n, (0, 0), (0.08, 1), (0.7, 0.7), (1.2, 0))), 0), (0, lv(dr("taiko", 1.0, 0.8)), 0), (0.05, lv(grains(1.0, 130, 260, 1700, (0.004, 0.02), 1.2)), -5), (0.28, lv(dr("gc", 0.9, 0.8)), -3)), 0, 0.3)
@se(-17, rm="open", wet=0.2)
def rain():
    L = [(RNG.uniform(0, 0.15) + i * 0.052, lv(whoosh(0.13, 3000, 6400, 4300, 0.6, 2.4)), -8 + RNG.uniform(-3, 0), RNG.uniform(-0.7, 0.7)) for i in range(11)]
    L += [(0.16 + i * 0.05 + RNG.uniform(0, 0.03), lv(mix((0, lv(dr("cajonh", 0.5, 0.12)), 0), (0, lv(dec(band(white(0.04), 1200, 5200), 0.008)), -3))), -4 + RNG.uniform(-3, 0), RNG.uniform(-0.7, 0.7)) for i in range(11)]
    return fade(mix(*L), 0, 0.15)
@se(-16.5, rm="open", wet=0.2)
def swirl():
    n = white(1.1, 0.2); t = np.arange(len(n)) / SR; f = np.exp(math.log(900) + 0.75 * np.sin(2 * math.pi * 3.6 * t)) / SR; x = _svf(n.astype(np.float64), f, 0.9).astype(np.float32); p = 0.7 * np.sin(2 * math.pi * 3.6 * t + 1); m = x.mean(1); a = (p + 1) * math.pi / 4
    return fade(mix((0, lv(env(np.stack([m * np.cos(a), m * np.sin(a)], 1).astype(np.float32) * 1.4, (0, 0), (0.15, 0.8), (0.6, 1), (1.1, 0))), 0), (0.2, lv(water(0.9, 0.35, 3000)), -5), (0.35, lv(boom(100, 48, 0.4, 0.12)), -5)), 0, 0.2)
@se(-23, rm="room", wet=0.2)
def smoke(): return fade(mix((0, lv(env(band(white(0.9, 0.9), 160, 1300), (0, 0), (0.05, 1), (0.25, 0.6), (0.9, 0))), 0), (0, lv(dr("frame", 0.5, 0.3)), -3)), 0, 0.3)
@se(-21, rm="hall", wet=0.3)
def buff():
    L = [(i * 0.07, lv(ins("tranh", n, 0.5, 0.55)), -3 + i * 0.5) for i, n in enumerate(("d4", "e4", "a4", "b4", "d5", "e5"))]
    return fade(mix(*L, (0, lv(env(sweep(white(0.7), [(0, 400), (0.6, 3200), (0.7, 3600)], 1.4), (0, 0), (0.55, 1), (0.7, 0))), -8), (0.42, lv(ins("glock", "a5", 0.7, 0.4)), -8), (0.0, lv(dr("frame", 0.6, 0.5)), -4), (0.42, lv(dr("frame", 0.8, 0.6)), -2)), 0, 0.3)
@se(-19, rm="room", wet=0.25)
def guard(): return fade(mix((0, lv(dr("cajon", 0.8, 0.4)), 0), (0, lv(pitch(dr("anvil", 0.7, 0.7), 0.5)), -6), (0, lv(dec(band(white(0.1), 400, 2600), 0.018)), -4), (0.01, lv(ring(620, 0.11)), -11)), 0, 0.25)
@se(-22, rm="big", wet=0.45)
def heal():
    L = [(i * 0.045, lv(ins("harp", n, 0.9, 0.48)), -4) for i, n in enumerate(("d5", "e5", "f#5", "a5", "b5", "d6", "e6", "f#6"))]
    return fade(mix(*L, (0.12, lv(ins("glass", "f#5", 0.7, 0.5)), -6), (0.2, lv(ins("chime", "a5", 0.8, 0.4)), -7), (0.25, lv(pings(0.6, 20, 3000, 7000, (0.05, 0.16), 1.0)), -18)), 0, 0.6)
@se(-26)
def miss(): return whoosh(0.24, 700, 2900, 1300, 0.5, 1.2)
@se(-17.5, rm="room", wet=0.12)
def hurt():
    L = [(0.02 + i * 0.028, lv(env(sweep(white(0.09), [(0, 5200), (0.09, 1900)], 1.3), (0, 0), (0.008, 1), (0.09, 0))), -6, (-0.3, 0, 0.3)[i]) for i in range(3)]; return fade(mix(*L, (0.05, lv(dr("cajon", 0.85, 0.35)), 0), (0.05, lv(boom(130, 44, 0.35, 0.09)), 0), (0.05, lv(dec(band(white(0.14), 220, 1300), 0.03)), -1)), 0, 0.12)
@se(-17, rm="hall", wet=0.2)
def weak(): return fade(mix((0, lv(dr("crash", 0.95, 0.35)), -4), (0, lv(ring(3150, 0.12)), -6), (0, lv(dec(band(white(0.1), 2600, 11000), 0.02)), -3), (0, lv(boom(200, 60, 0.3, 0.07)), 0)), 0, 0.2)
@se(-25, rm="hall", wet=0.3)
def tech(): return fade(mix((0, lv(whoosh(0.34, 900, 4800, 6200, 0.75, 1.6)), -5), (0.05, lv(ins("tranh", "a4", 0.3, 0.55)), -3), (0.13, lv(ins("tranh", "e5", 0.5, 0.6)), -1), (0.14, lv(dr("fcym", 0.6, 0.8)), -10)), 0, 0.3)
@se(-24, rm="room", wet=0.2)
def matsu():  # 「まつ」。息をひそめて、心音ふたつ
    return fade(mix((0, lv(env(sweep(white(0.5), [(0, 500), (0.3, 900), (0.5, 600)], 0.8), (0, 0), (0.28, 1), (0.5, 0))), -8), (0.12, lv(dr("gc", 0.45, 0.3)), 0), (0.36, lv(dr("gc", 0.35, 0.4)), -3)), 0, 0.2)
@se(-32, rm="room", wet=0.2)
def ready(): return fade(mix((0, lv(ins("kalim", "d5", 0.2, 0.4)), 0), (0.05, lv(ins("glock", "a5", 0.25, 0.3)), -7)), 0, 0.2)
@se(-18.5, rm="hall", wet=0.3)
def link():
    # せり上がって、息を合わせる
    L = [(i * 0.11, lv(ins("tranh", n, 0.6, 0.6 + i * 0.06)), -4 + i * 0.6) for i, n in enumerate(("d4", "a4", "d5", "e5", "a5"))]; L += [(i * 0.11, lv(ins("vlnsp", n, 0.2, 0.6 + i * 0.07)), -4 + i * 0.6) for i, n in enumerate(("d4", "a4", "d5", "e5", "a5"))]
    sw = dr("swell2", 0.8); k = int(np.abs(sw).mean(1)[: int(2.6 * SR)].argmax()); sw = sw[max(0, k - int(0.75 * SR)) : k + int(0.12 * SR)]
    return fade(mix(*L, (0.0, lv(fade(sw, 0.1, 0.1)), -6), (0, lv(dr("taiko", 0.7, 0.5)), -2), (0.55, lv(dr("taiko", 0.9, 0.5)), 0), (0.55, lv(ins("hornst", "a4", 0.3, 0.8)), -4), (0.55, lv(ins("hornst", "d4", 0.3, 0.8)), -4)), 0, 0.25)
@se(-13, rm="hall", wet=0.3)
def linkhit(): return fade(mix((0, lv(dr("taiko", 1.0, 1.4)), 1), (0, lv(dr("gc", 1.0, 1.6)), 1), (0, lv(boom(120, 30, 1.2, 0.34)), 1), (0, lv(dr("crash", 1.0, 2.0)), -5), (0, lv(dr("gong", 0.85, 2.4)), -7), (0, lv(dec(band(white(0.6, 0.9), 200, 7000), 0.09)), -1), (0.05, lv(water(1.5, 0.12, 4200)), -6), (0.03, lv(pings(0.8, 60, 2400, 8200, (0.03, 0.18), 1.6)), -16)), 0, 0.9)
@se(-21, rm="open", wet=0.25)
def down():  # 相手がくずれて、水にもどる
    return fade(mix((0, lv(env(sweep(white(0.8, 0.8), [(0, 3000), (0.5, 420), (0.8, 260)], 0.7), (0, 0.2), (0.06, 1), (0.8, 0))), 0), (0.0, lv(boom(150, 45, 0.6, 0.16)), -2), (0.18, lv(pings(0.6, 26, 380, 1500, (0.02, 0.06), 1.2)), -9), (0.1, lv(grains(0.5, 50, 1500, 6000, (0.002, 0.006), 1.4)), -10)), 0, 0.3)
@se(-20, rm="hall", wet=0.3)
def fall(): return fade(mix((0, lv(dr("gc", 0.8, 0.9)), 0), (0.0, lv(ins("bsn", "eb3", 0.35, 0.6)), -6), (0.3, lv(ins("bsn", "d3", 0.8, 0.5)), -7), (0.02, lv(dr("toml", 0.7, 0.6)), -3)), 0, 0.5)
@se(-22, rm="big", wet=0.4)
def tame():  # 相手が力をためる。低い息と、せり上がるうなり
    n = band(white(1.2, 0.5), 60, 420); t = np.arange(len(n)) / SR; n = n * (0.6 + 0.4 * np.sin(2 * math.pi * (9 + 9 * t) * t))[:, None].astype(np.float32)
    return fade(mix((0, lv(env(n, (0, 0), (1.0, 1), (1.2, 0))), 0), (0, lv(env(ins("tbn", "d2", 0.9, 0.7), (0, 0.1), (0.9, 1), (1.2, 0.4))), -3), (0, lv(env(ins("trem", "eb4", 0.9, 0.6), (0, 0.1), (0.9, 1), (1.2, 0.3))), -9), (0.0, lv(env(dr("gcroll", 0.6, 1.2), (0, 0.1), (1.0, 1), (1.2, 0.6))), -2)), 0, 0.2)
@se(-20, rm="big", wet=0.45)
def lose():  # 退くしかない。鐘の頭の2音が、低く落ちる
    return fade(mix((0, lv(ins("bsn", "d3", 0.7, 0.55)), -2), (0.62, lv(ins("bsn", "c#3", 1.4, 0.5)), -3), (0, lv(ins("vc", "f3", 0.7, 0.55)), -4), (0.62, lv(ins("vc", "e3", 1.4, 0.5)), -5), (0, lv(dr("gc", 0.6, 0.8)), -3), (0.62, lv(dr("gc", 0.5, 1.2)), -3)), 0.02, 0.8)
@se(-30, rm="room", wet=0.12)
def page():  # 絵本をめくる
    a = env(sweep(white(0.42), [(0, 1300), (0.2, 3600), (0.42, 1900)], 0.7), (0, 0), (0.06, 0.5), (0.13, 0.3), (0.24, 1), (0.3, 0.35), (0.42, 0)); return fade(mix((0, lv(a), 0), (0.25, lv(grains(0.12, 24, 2500, 8000, (0.001, 0.003), 1.0)), -7), (0.31, lv(dec(band(white(0.08), 200, 900), 0.015)), -7)), 0, 0.05)
@se(-18.5, rm="hall", wet=0.2)
def glass(): return fade(mix((0, lv(dec(band(white(0.12), 2600, 12000), 0.02)), 0), (0, lv(pings(0.75, 80, 2300, 9500, (0.02, 0.14), 2.2)), -3), (0.02, lv(grains(0.7, 80, 3000, 11000, (0.001, 0.004), 2.0)), -7), (0, lv(boom(190, 70, 0.25, 0.05)), -5)), 0, 0.3)
@se(-23, rm="hall", wet=0.25)
def glassup(): x = pings(0.3, 40, 2300, 8200, (0.03, 0.12), 1.4)[::-1][int(0.42 * SR):].copy(); return fade(mix((0, lv(env(x, (0, 0.1), (0.42, 1), (0.5, 1))), 0), (0.42, lv(ins("glock", "e6", 0.4, 0.4)), -5)), 0.02, 0.2)
@se(-14, rm="big", wet=0.3)
def bolt():
    L = [(t, lv(dec(band(white(0.16, 0.6), 900, 14000), 0.016)), g) for t, g in ((0, 0), (0.028, -3), (0.066, -1), (0.12, -6))]; t = T(0.2); bz = st(np.sign(np.sin(2 * math.pi * 118 * t)) * RNG.normal(0.6, 0.5, len(t)))
    return fade(mix(*L, (0, lv(env(band(bz, 1800), (0, 1), (0.2, 0))), -8), (0.05, lv(env(sweep(white(1.5, 0.6), [(0, 420), (0.4, 170), (1.5, 80)], 0.5), (0, 0), (0.04, 1), (0.5, 0.45), (1.5, 0))), 1), (0.04, lv(dr("gc", 0.95, 1.2)), -1)), 0, 0.5)
@se(-19, rm="big", wet=0.45)
def akari():  # 灯・光の技
    L = [(i * 0.05, lv(ins("glass", n, 0.9, 0.55)), -4) for i, n in enumerate(("d5", "a5", "e6"))]; return fade(mix(*L, (0, lv(env(sweep(white(0.7), [(0, 1500), (0.5, 6000), (0.7, 7000)], 1.0), (0, 0), (0.4, 1), (0.7, 0))), -9), (0.3, lv(ins("tbell", "a5", 1.0, 0.5)), -4), (0.3, lv(dr("mtree", 0.9, 1.2)), -10), (0.3, lv(boom(110, 50, 0.5, 0.14)), -5)), 0, 0.6)


def main():
    src, dst = sys.argv[1], sys.argv[2]; E.setup(src); only = sys.argv[3:]; out = []; info = {}; at = 0.0
    # 頭に合図の音（mp3 は機種によって頭がずれるので、ここを目印に合わせる）
    head = np.zeros((int(0.4 * SR), 2), np.float32); i = int(0.1 * SR); head[i : i + 220] = 0.7 * np.sign(np.sin(np.arange(220) * 2 * math.pi * 1000 / SR))[:, None]; out.append(head); at = 0.4
    for name, (f, loud, tail, rm, wet) in SE.items():
        if only and name not in only: continue
        y = f()
        if rm:
            ir = room(rm); L = min(len(ir), int(1.8 * SR)); z = np.zeros((len(y) + int(0.7 * min(1.6, L / SR) * SR), 2), np.float32); z[: len(y)] += y; w = band(y, 200)
            for c in range(2): r = sg.oaconvolve(w[:, c], ir[:L, c]).astype(np.float32)[: len(z)]; z[: len(r), c] += r * np.float32(wet)
            y = fade(z, 0, 0.35)
        y = band(y, 32); k = E.kweight(y); w = int(0.05 * SR); p = (k ** 2).mean(1); n = max(1, len(p) // w); m = p[: n * w].reshape(n, -1).mean(1).max() if len(p) >= w else p.mean()
        y = y * np.float32(10 ** ((loud + 6 - 10 * math.log10(m + 1e-12)) / 20)); pk0 = float(np.abs(y).max()); y = E.limit(y, 0.89); e = np.abs(y).max(1); live = np.nonzero(e > 0.0006)[0]; y = y[: live[-1] + 1]; q = min(len(y), int(0.02 * SR)); y[-q:] *= np.linspace(1, 0, q, dtype=np.float32)[:, None]
        sec = len(y) / SR; info[name] = [round(at, 4), round(sec, 3)]; gap = np.zeros((int(0.12 * SR), 2), np.float32); out += [y, gap]; at += (len(y) + len(gap)) / SR
        print(f"{name:10s} {sec:.2f}秒 山{pk0:.2f}", flush=True)
    y = np.concatenate(out); os.makedirs(dst, exist_ok=True); wav = os.path.join(dst, "se.wav"); E.write_wav(wav, y)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "libmp3lame", "-q:a", "4", "-ar", "44100", os.path.join(dst, "se.mp3")], check=True)
    json.dump(info, open(os.path.join(dst, "se.json"), "w")); print(f"合計 {len(info)}個 {len(y) / SR:.1f}秒 {os.path.getsize(os.path.join(dst, 'se.mp3')) / 1024:.0f}KB")


if __name__ == "__main__": main()
