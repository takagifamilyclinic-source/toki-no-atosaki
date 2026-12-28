# 足音を作る。使い方：.venv/bin/python tools/ashi.py 出力先（ashi.wav と確認の絵 ashi.png）／ … kaku で assets/ashi.mp3 と src/data/ashi.js を書き出す
# 録音は使わず、計算だけで作る。固い床＝いくつかの高さの響きが、すぐ消える音（板・石の体の響き）。
# 砂・砂利・雪・草＝小さな粒がたくさんぶつかる音を、足の重みのかかり方に合わせて重ねる。
import json, os, subprocess, sys
import numpy as np
import scipy.signal as sg

SR = 44100
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = np.random.default_rng(58)
KAZU = 6  # 1つの地面に、何通り作るか
OTO = {}


def oto(loud, na, ma=0.34):
    """loud＝大きさ（tools/music/se.py と同じ決め方）、na＝地面の名、ma＝長さ（秒）"""
    def deco(f):
        OTO[f.__name__] = (f, loud, na, ma)
        return f
    return deco


yure = lambda v, k: v * (1 + R.uniform(-k, k))
nagasa = lambda s: np.zeros(int(s * SR))


def tasu(y, x, at=0.0, g=1.0):
    i = int(at * SR)
    m = min(len(x), len(y) - i)
    if m > 0: y[i : i + m] += x[:m] * g
    return y


def tachi(x, ms=0.5):  # 頭を、ほんの少しなめらかに
    n = max(2, int(ms / 1000 * SR))
    x[:n] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, n))
    return x


def hibiki(L, k=0.05, ms=0.5):
    """体の響き。L＝[(高さHz, 強さ, 消える秒)]"""
    T = max(t for _, _, t in L) * 7
    t = np.arange(int(T * SR)) / SR
    y = np.zeros(len(t))
    for f, g, tau in L:
        y += yure(g, 0.22) * np.sin(2 * np.pi * yure(f, k) * t + R.uniform(0, 0.6)) * np.exp(-t / yure(tau, 0.15))
    return tachi(y, ms)


def obi(x, lo, hi, o=2):
    return sg.sosfilt(sg.butter(o, [lo, hi], "bp", fs=SR, output="sos"), x)


def zatsu(sec, lo, hi, tau, ms=0.5):
    """すぐ消える、ざらついた音"""
    n = int(sec * SR)
    x = obi(R.normal(0, 1, n + 400), lo, hi)[400:] * np.exp(-np.arange(n) / SR / tau)
    return tachi(x / (np.abs(x).max() + 1e-9), ms)


def fukurami(n, P):
    """大きさの形。P＝[(秒, 大きさ)]"""
    t = np.arange(n) / SR
    q = np.interp(t, [p[0] for p in P], [p[1] for p in P])
    return sg.sosfiltfilt(sg.butter(1, 90, "lp", fs=SR, output="sos"), q)


def tsubu(sec, n, lo, hi, tau, P, q=3.0, kyou=1.6, agaru=0.0):
    """小さな粒がぶつかる音。n＝粒の数、lo〜hi＝高さ、tau＝(短, 長)、P＝重みのかかり方、kyou＝強い粒のかたより、agaru＝高さが上がっていく量"""
    y = nagasa(sec + 0.05)
    t = np.linspace(0, sec, 400)
    w = np.maximum(0, np.interp(t, [p[0] for p in P], [p[1] for p in P]))
    c = np.cumsum(w) / w.sum()
    for _ in range(int(n)):
        a = float(np.interp(R.random(), c, t))
        f = lo * (hi / lo) ** R.random() * (1 + agaru * a / sec)
        k = R.uniform(*tau)
        m = int(k * 8 * SR) + 8
        u = np.arange(m) / SR
        x = R.normal(0, 1, m) * np.exp(-u / (k * 0.35)) * 0.6
        b, d = sg.iirpeak(min(f, 15000), q, fs=SR)
        x = sg.lfilter(b, d, x) + 0.35 * np.sin(2 * np.pi * f * u + R.uniform(0, 6.28)) * np.exp(-u / k)
        g = R.random() ** kyou * (0.35 + 0.65 * float(np.interp(a, [p[0] for p in P], [p[1] for p in P])))
        tasu(y, tachi(x, 0.15), a, g)
    return y / (np.abs(y).max() + 1e-9)


def don(f0, f1, tau, sec=0.14):  # 足の重み。低くて、すぐ沈む
    t = np.arange(int(sec * SR)) / SR
    f = f1 + (f0 - f1) * np.exp(-t / 0.018)
    return tachi(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / tau), 2.0)


def kakato(y, f, at=0.062, g=0.4):
    """かかと、すこし遅れて、つま先。f(明るさ) が1回ぶんの音"""
    tasu(y, f(1.0), 0.002)
    tasu(y, f(0.62), yure(at, 0.12), yure(g, 0.2))
    return y


# ---------------------------------------------------------------- 固い床
# 高さは、本物の足音の録音を測って決めた（400〜800Hz に半分あまり、200Hz より下は1割もない）。
# スマホの小さなスピーカーは 400Hz より下がほとんど出ないので、低い響きに頼ると、聞こえなくなる
@oto(-33, "石だたみ", 0.2)
def ishi(i, y):
    def f(a):
        z = nagasa(0.13)
        tasu(z, hibiki([(236, 0.2, 0.016), (455, 0.62, 0.0125), (668, 0.72, 0.0098), (985, 0.72 * a, 0.0072), (1530, 0.46 * a, 0.005), (2560, 0.16 * a, 0.0028)], 0.06), 0, 0.5)
        tasu(z, zatsu(0.03, 700, 4600 * (0.6 + 0.4 * a), 0.0034), 0, 0.42 * a)
        tasu(z, don(118, 78, 0.02), 0, 0.12)
        tasu(z, tsubu(0.055, 16, 2300, 5400, (0.0006, 0.0018), [(0, 1), (0.02, 0.7), (0.055, 0)]), 0.006, 0.1 * a)
        return z
    return kakato(y, f, 0.06, 0.42)


@oto(-33, "板の間", 0.26)
def ki(i, y):
    def f(a):
        z = nagasa(0.2)
        tasu(z, hibiki([(148, 0.16, 0.034), (251, 0.46, 0.028), (377, 0.74, 0.0225), (548, 0.7, 0.0165), (806, 0.42 * a, 0.0105), (1230, 0.2 * a, 0.0068), (1980, 0.08 * a, 0.0042)], 0.07, 0.8), 0, 0.5)
        tasu(z, zatsu(0.04, 380, 2600, 0.0052, 0.8), 0, 0.3 * a)
        return z
    kakato(y, f, 0.066, 0.4)
    if i == 4:  # たまに、板がきしむ
        t = np.arange(int(0.13 * SR)) / SR
        q = np.maximum(0, sg.sawtooth(2 * np.pi * np.cumsum(74 + 44 * np.sin(np.pi * t / 0.13)) / SR)) ** 5 * R.normal(0.7, 0.4, len(t))
        k = sg.lfilter(*sg.iirpeak(880, 4, fs=SR), q) + 0.6 * sg.lfilter(*sg.iirpeak(1530, 5, fs=SR), q)
        tasu(y, k / np.abs(k).max() * np.sin(np.pi * t / 0.13), 0.07, 0.05)
    return y


@oto(-32.5, "桟橋・甲板", 0.32)
def ita(i, y):  # 下が空いている板。すこし低く、うつろに響く
    def f(a):
        z = nagasa(0.28)
        tasu(z, hibiki([(112, 0.12, 0.05), (187, 0.36, 0.046), (276, 0.82, 0.04), (404, 0.72, 0.029), (612, 0.44 * a, 0.0175), (930, 0.22 * a, 0.0105), (1480, 0.09 * a, 0.006)], 0.08, 0.9), 0, 0.5)
        tasu(z, zatsu(0.05, 300, 2200, 0.007, 0.9), 0, 0.27 * a)
        tasu(z, hibiki([(338, 0.5, 0.017), (720, 0.4, 0.01)], 0.08), yure(0.031, 0.2), 0.13)  # 板が、受けの木にもう一度あたる
        return z
    return kakato(y, f, 0.07, 0.38)


# ---------------------------------------------------------------- 粒の地面
@oto(-35, "砂", 0.3)
def suna(i, y):
    k = yure(1, 0.12)
    P = [(0, 0), (0.016, 0.75), (0.034 * k, 1), (0.075 * k, 0.5), (0.1 * k, 0.62), (0.19, 0)]
    tasu(y, obi(tsubu(0.2, 520, 900, 5200, (0.0003, 0.0011), P, 1.6, 1.2), 420, 6200, 1), 0, 0.62)
    n = int(0.22 * SR)
    x = obi(R.normal(0, 1, n), 170, 900, 1) * fukurami(n, P)
    tasu(y, x / np.abs(x).max(), 0, 0.3)
    return tasu(y, don(86, 58, 0.026), 0.006, 0.26)


@oto(-34.5, "土", 0.24)
def tsuchi(i, y):
    def f(a):
        z = nagasa(0.18)
        tasu(z, hibiki([(128, 0.22, 0.02), (214, 0.46, 0.0155), (338, 0.56, 0.0115), (540, 0.5, 0.0085), (790, 0.24, 0.006)], 0.08, 1.4), 0, 0.4)
        tasu(z, zatsu(0.08, 330, 2100, 0.0125, 2.0), 0, 0.42)
        tasu(z, tsubu(0.09, 60, 1100, 4200, (0.0004, 0.0014), [(0, 0.4), (0.02, 1), (0.09, 0)], 2.0, 1.8), 0.004, 0.17 * a)
        return z
    return kakato(y, f, 0.07, 0.42)


@oto(-35.5, "草", 0.34)
def kusa(i, y):
    k = yure(1, 0.15)
    P = [(0, 0), (0.024, 0.8), (0.046 * k, 1), (0.085 * k, 0.34), (0.13 * k, 0.66), (0.25, 0)]
    tasu(y, obi(tsubu(0.26, 240, 1500, 6400, (0.0006, 0.0026), P, 1.5, 1.5), 1000, 7000, 1), 0, 0.4)
    n = int(0.27 * SR)
    m = np.arange(0, n + 700, 700)
    x = obi(R.normal(0, 1, n), 1500, 5200, 1) * fukurami(n, P) * (0.7 + 0.3 * np.interp(np.arange(n), m, R.random(len(m))))
    tasu(y, x / np.abs(x).max(), 0, 0.22)
    tasu(y, hibiki([(170, 0.7, 0.018), (290, 0.6, 0.013)], 0.08, 2.0), 0.01, 0.13)
    return tasu(y, zatsu(0.08, 300, 1500, 0.014, 3.0), 0.01, 0.2)


@oto(-33.5, "砂利", 0.32)
def jari(i, y):
    k = yure(1, 0.12)
    P = [(0, 0.2), (0.012, 1), (0.04 * k, 0.8), (0.08 * k, 0.42), (0.11 * k, 0.6), (0.19, 0)]
    tasu(y, tsubu(0.2, 74, 850, 3400, (0.0012, 0.005), P, 5.0, 2.2), 0, 0.46)
    tasu(y, tsubu(0.2, 260, 1800, 6400, (0.0004, 0.0015), P, 2.0, 1.6), 0, 0.3)
    n = int(0.2 * SR)
    x = obi(R.normal(0, 1, n), 260, 1200, 1) * fukurami(n, P)
    tasu(y, x / np.abs(x).max(), 0, 0.2)
    return tasu(y, don(92, 60, 0.024), 0.004, 0.24)


@oto(-34.5, "雪", 0.34)
def yuki(i, y):  # 踏みしめると、締まっていく（だんだん高くなる）
    k = yure(1, 0.1)
    P = [(0, 0), (0.03, 0.6), (0.075 * k, 1), (0.13 * k, 0.8), (0.21, 0)]
    tasu(y, obi(tsubu(0.22, 420, 620, 2300, (0.0008, 0.0026), P, 3.0, 1.3, 0.75), 420, 4600, 1), 0, 0.6)
    n = int(0.22 * SR)
    x = obi(R.normal(0, 1, n), 240, 1100, 1) * fukurami(n, P)
    tasu(y, x / np.abs(x).max(), 0, 0.22)
    return tasu(y, don(80, 56, 0.03), 0.01, 0.2)


@oto(-33.5, "塩の板", 0.28)
def shio(i, y):  # 固くて、もろい。ぱりっと割れて、細かい粒が散る
    tasu(y, hibiki([(196, 0.5, 0.014), (420, 0.5, 0.009), (880, 0.34, 0.006)], 0.06), 0.002, 0.4)
    P = [(0, 1), (0.03, 0.7), (0.09, 0.3), (0.17, 0)]
    tasu(y, tsubu(0.05, 7, 1300, 3600, (0.0012, 0.003), [(0, 1), (0.05, 0.4)], 3.5, 0.6), 0.002, 0.34)
    tasu(y, tsubu(0.18, 150, 2900, 8600, (0.0003, 0.0011), P, 2.4, 1.8), 0.004, 0.26)
    tasu(y, zatsu(0.05, 420, 2600, 0.007), 0.002, 0.2)
    return tasu(y, don(90, 62, 0.02), 0.002, 0.26)


# ---------------------------------------------------------------- 水と泥
def awa(y, n, lo, hi, a0, a1, g):  # 水の粒。はじけるたびに、少し高くなる音
    for _ in range(n):
        a = R.uniform(a0, a1)
        f = lo * (hi / lo) ** R.random()
        k = R.uniform(0.006, 0.02)
        t = np.arange(int(k * 6 * SR)) / SR
        x = np.sin(2 * np.pi * np.cumsum(f * (1 + 0.35 * t / (k * 6))) / SR) * np.exp(-t / k)
        tasu(y, tachi(x, 1.0), a, g * R.uniform(0.25, 1) * (1 - 0.6 * (a - a0) / (a1 - a0 + 1e-9)))
    return y


@oto(-32.5, "浅い水", 0.46)
def mizu(i, y):
    n = int(0.34 * SR)
    P = [(0, 0), (0.012, 1), (0.05, 0.6), (0.12, 0.32), (0.34, 0)]
    x = R.normal(0, 1, n)
    x = obi(x, 380, 1500, 1) * fukurami(n, P) + 0.8 * obi(x, 1500, 5200, 1) * fukurami(n, [(0, 0), (0.02, 0.8), (0.07, 0.6), (0.16, 0.2), (0.34, 0)])
    tasu(y, x / np.abs(x).max(), 0, 0.46)
    tasu(y, don(150, 82, 0.034), 0.002, 0.3)
    awa(y, 12, 420, 1500, 0.03, 0.26, 0.12)
    return awa(y, 9, 1400, 3400, 0.06, 0.34, 0.05)


@oto(-33.5, "泥", 0.36)
def doro(i, y):
    n = int(0.16 * SR)
    P = [(0, 0), (0.02, 1), (0.06, 0.6), (0.16, 0)]
    x = obi(R.normal(0, 1, n), 200, 1000, 1) * fukurami(n, P)
    tasu(y, x / np.abs(x).max(), 0, 0.42)
    tasu(y, don(96, 60, 0.036), 0.004, 0.4)
    t = np.arange(int(0.07 * SR)) / SR  # 足を抜く時の、吸いつく音
    x = np.sin(2 * np.pi * np.cumsum(170 + 260 * (t / 0.07) ** 1.6) / SR) * np.sin(np.pi * t / 0.07) ** 2
    tasu(y, x, yure(0.13, 0.12), 0.13)
    return awa(y, 6, 380, 1100, 0.05, 0.22, 0.07)


def hora(sec=0.6):  # 洞の響き。はじめに短いこだまが少し、あとは、こもって消える
    r = np.random.default_rng(7)
    n = int(sec * SR)
    t = np.arange(n) / SR
    x = r.normal(0, 1, n) * np.exp(-t / 0.13) * np.minimum(1, t / 0.03)
    x = obi(x, 160, 2600, 1) * 0.05
    for a, g in ((0.019, 0.34), (0.031, 0.26), (0.047, 0.22), (0.068, 0.15), (0.095, 0.1)): x[int(a * SR)] += g
    return x


@oto(-33.5, "地下の石の床", 0.7)
def iwaya(i, y):
    z = nagasa(0.2)
    ishi(i, z)
    tasu(y, z, 0, 1)
    w = sg.sosfilt(sg.butter(1, 1900, "lp", fs=SR, output="sos"), z)
    return tasu(y, sg.fftconvolve(w, hora()), 0, 0.3)


# ================================================================ 仕上げ
def omomi(x):  # 耳の感じ方に合わせた重み（放送で使う K 特性）
    b, a = np.array([1.53512485958697, -2.69169618940638, 1.19839281085285]), np.array([1.0, -1.69065929318241, 0.73248077421585])
    c, d = np.array([1.0, -2.0, 1.0]), np.array([1.0, -1.99004745483398, 0.99007225036621])
    return sg.lfilter(c, d, sg.lfilter(b, a, x))


def ookisa(x):  # いちばん大きい50ミリ秒の大きさ（dB）
    k = omomi(x)
    w = int(0.05 * SR)
    c = np.cumsum(np.concatenate([[0], k ** 2]))
    return 10 * np.log10((c[w:] - c[:-w]).max() / w + 1e-12)


def sumaho(x):  # スマホの小さなスピーカー（400Hz より下が、ほとんど出ない）
    return sg.sosfilt(sg.butter(3, 420, "hp", fs=SR, output="sos"), x)


def tsukuru():
    global R
    ans = {}
    for j, (na, (f, loud, _, ma)) in enumerate(OTO.items()):
        L = []
        for i in range(KAZU):
            R = np.random.default_rng(1000 * j + 17 * i + 5)
            y = f(i, nagasa(ma))
            y = sg.sosfilt(sg.butter(2, 45, "hp", fs=SR, output="sos"), y)
            y = sg.sosfilt(sg.butter(1, 9500, "lp", fs=SR, output="sos"), y)  # 耳につく高い所を、少し丸める
            y *= 10 ** ((loud + 6 - (ookisa(y) + ookisa(sumaho(y))) / 2) / 20)
            n = int(0.03 * SR)
            y[-n:] *= np.linspace(1, 0, n) ** 1.5
            e = np.nonzero(np.abs(y) > 0.0004)[0]
            L.append(y[: min(len(y), e[-1] + int(0.01 * SR))])
        ans[na] = L
    return ans


def main():
    A = tsukuru()
    saki = sys.argv[1] if len(sys.argv) > 1 else "."
    head = nagasa(0.4)
    head[int(0.1 * SR) : int(0.1 * SR) + 220] = 0.7 * np.sign(np.sin(np.arange(220) * 2 * np.pi * 1000 / SR))  # 頭の合図（mp3 は機種によって頭がずれる）
    out, at, T = [head], 0.4, {}
    for na, L in A.items():
        T[na] = []
        for y in L:
            T[na].append([round(at, 4), round(len(y) / SR, 3)])
            out += [y, nagasa(0.06)]
            at += len(out[-2]) / SR + len(out[-1]) / SR
    y = np.concatenate(out)
    kaku = saki == "kaku"
    wav = os.path.join(os.environ.get("TMPDIR", "/tmp") if kaku else saki, "ashi.wav")
    import wave
    with wave.open(wav, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(y, -1, 1) * 32767).astype("<i2").tobytes())
    print(len(A), "種", round(len(y) / SR, 1), "秒  山", {n: round(max(float(np.abs(v).max()) for v in L), 2) for n, L in A.items()})
    if kaku:
        mp3 = os.path.join(HERE, "assets", "ashi.mp3")
        subprocess.run(["/opt/homebrew/bin/ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "libmp3lame", "-b:a", "64k", "-ac", "1", "-ar", "44100", "-map_metadata", "-1", "-id3v2_version", "0", mp3], check=True)
        with open(os.path.join(HERE, "src", "data", "ashi.js"), "w", encoding="utf-8", newline="\n") as w:
            w.write("// 足音の表。tools/ashi.py が作る（手で直さない）。ashi.mp3 の中の [何秒めから, 何秒間]。1つの地面に%d通り\nexport const ASHI = {\n" % KAZU)
            for n, L in T.items(): w.write(f"  {n}: {json.dumps(L)}, // {OTO[n][2]}\n")
            w.write("};\n")
        print("assets/ashi.mp3", os.path.getsize(mp3), "バイト")
    return A


if __name__ == "__main__":
    A = main()
    if sys.argv[1:] and sys.argv[1] != "kaku":
        from PIL import Image, ImageDraw, ImageFont
        F = ImageFont.truetype("/System/Library/Fonts/Hiragino Sans GB.ttc", 17)
        W, H = 230, 190
        c = Image.new("RGB", (W * KAZU, H * len(A)), (0, 0, 0)); d = ImageDraw.Draw(c)
        for r, (n, L) in enumerate(A.items()):
            for i, y in enumerate(L):
                z = np.concatenate([y, nagasa(max(0, 0.45 - len(y) / SR))])[: int(0.45 * SR)]
                f, t, S = sg.stft(z, SR, nperseg=512, noverlap=448)
                q = 20 * np.log10(np.abs(S) + 1e-7)
                ff = np.geomspace(60, 14000, 150)
                g = np.stack([q[np.searchsorted(f, v)] for v in ff[::-1]])
                g = np.clip((g + 100) / 60, 0, 1)
                im = Image.fromarray((g * 255).astype(np.uint8)).resize((W - 6, 150))
                c.paste(Image.merge("RGB", (im, im.point(lambda v: int(v * v / 255)), im.point(lambda v: 90 - v // 3 if v < 120 else 50))), (i * W + 3, r * H + 22))
                k = (f > 60); p = (np.abs(S) ** 2).sum(1); cen = float((p * f)[k].sum() / p[k].sum())
                d.text((i * W + 4, r * H + 2), (f"{n} " if i == 0 else "") + f"{len(y) / SR * 1000:.0f}ms 重心{cen:.0f}", font=F, fill=(255, 230, 150))
        c.save(os.path.join(sys.argv[1], "ashi.png"))
