"""rokuga.mjs で録った物に、字幕（上のまん中）と押した所のしるしを重ねて、1本の動画につなぐ。
使い方: .venv/bin/python tools/rokuga_tsunagu.py 録った場所 出力.mp4 名 名 …   （環境変数 FPS=60  CRF=21）
名:557 のように書くと、字幕のまん中を、その x に置く（上に銭や題が出ている画面で、よけるため）
録った場所/名.webm と 名.json（fuda＝[[秒,字幕]…]、osu＝[[秒,横の割合,縦の割合]…]）を読む。音は、録ったままの釣り合いで、全体の大きさだけをそろえる。"""
import json, os, subprocess, sys
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FF, W, H = "/opt/homebrew/bin/ffmpeg", 1280, 592
FPS, CRF, SR, TOKE = int(os.environ.get("FPS", 60)), os.environ.get("CRF", "21"), 48000, 0.2  # TOKE＝つなぎ目で溶けて替わる長さ（秒）
JI = ImageFont.truetype("/System/Library/Fonts/ヒラギノ角ゴシック W6.ttc", 27)
basho, out = sys.argv[1:3]
NAKA = {n.split(":")[0]: int((n + ":640").split(":")[1]) for n in sys.argv[3:]}  # 名→字幕のまん中
na = list(NAKA)


def fuda(text, naka):
    """字幕の札（濃さつきの絵）と、置く所"""
    w = int(JI.getlength(text)) + 56
    k = 3
    im = Image.new("RGBA", (w * k, 52 * k), (0, 0, 0, 0))
    ImageDraw.Draw(im).rounded_rectangle((0, 0, w * k - 1, 52 * k - 1), 14 * k, fill=(8, 12, 22, 214))
    im = im.resize((w, 52), Image.LANCZOS)
    ImageDraw.Draw(im).text((w / 2, 27), text, font=JI, fill=(255, 255, 255, 255), anchor="mm")
    a = np.asarray(im).astype(np.float32)
    return a[..., :3], a[..., 3:] / 255, naka - w // 2, 10


def kasaneru(f, F, usui):
    c, a, x, y = F
    h, w = a.shape[:2]
    b = f[y:y + h, x:x + w].astype(np.float32)
    f[y:y + h, x:x + w] = (b + (c - b) * a * usui + 0.5).astype(np.uint8)


def shirushi(f, x, y, u):
    """押した所：広がって消える輪（u＝0〜1）"""
    n = f.copy()
    p, r = (int(x * 16), int(y * 16)), int((13 + 25 * (1 - (1 - u) ** 2)) * 16)
    if u < 0.55:
        cv2.circle(n, p, 12 * 16, (255, 255, 255), -1, cv2.LINE_AA, 4)
    cv2.circle(n, p, r, (30, 24, 10), 7, cv2.LINE_AA, 4)
    cv2.circle(n, p, r, (255, 226, 130), 4, cv2.LINE_AA, 4)
    cv2.addWeighted(n, 0.92 * (1 - u) ** 0.8, f, 1 - 0.92 * (1 - u) ** 0.8, 0, f)


def eizou(n):
    """1本ぶんのコマを、順に出す"""
    j = json.load(open(f"{basho}/{n}.json", encoding="utf-8"))
    L = [(t, fuda(q, NAKA[n])) for t, q in j["fuda"]]
    p = subprocess.Popen([FF, "-v", "error", "-i", f"{basho}/{n}.webm", "-vf", f"fps={FPS},scale={W}:{H}:flags=lanczos", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    i = 0
    while True:
        b = p.stdout.read(W * H * 3)
        if len(b) < W * H * 3:
            break
        f, t = np.frombuffer(b, np.uint8).reshape(H, W, 3).copy(), i / FPS
        ima = [k for k, (t0, _) in enumerate(L) if t0 <= t + 1e-6]
        if ima:
            k = ima[-1]
            kasaneru(f, L[k][1], 1.0 if k == 0 else min(1, (t - L[k][0]) / 0.18))
        for t0, u, v in j["osu"]:
            if 0 <= t - t0 < 0.45:
                shirushi(f, u * W, v * H, (t - t0) / 0.45)
        yield f
        i += 1


def oto(n, kazu):
    """1本ぶんの音（kazu コマぶんの長さにそろえる）"""
    b = subprocess.run([FF, "-v", "error", "-i", f"{basho}/{n}.webm", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    a = np.frombuffer(b, np.float32).reshape(-1, 2)
    m = round(kazu / FPS * SR)
    return np.vstack([a[:m], np.zeros((max(0, m - len(a)), 2), np.float32)])


kari = out + ".kari.mp4"
e = subprocess.Popen([FF, "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", CRF, "-pix_fmt", "yuv420p", kari], stdin=subprocess.PIPE)
N, nokori, zen, hajime = round(TOKE * FPS), [], 0, []
A = []
for n in na:
    mae, nokori, kazu = nokori, [], 0
    hajime.append((n, max(0, zen - len(mae)) / FPS))
    zen -= len(mae)
    for f in eizou(n):
        if kazu < len(mae):
            u = (kazu + 1) / (len(mae) + 1)
            f = cv2.addWeighted(f, u, mae[kazu], 1 - u, 0)
        kazu += 1
        nokori.append(f)
        if len(nokori) > N:
            e.stdin.write(nokori.pop(0).tobytes())
    zen += kazu
    A.append((hajime[-1][1], oto(n, kazu), bool(mae)))
for f in nokori:
    e.stdin.write(f.tobytes())
e.stdin.close()
e.wait()
Z = np.zeros((round(zen / FPS * SR), 2), np.float32)
m = round(TOKE * SR)
yama = np.sin(np.linspace(0, np.pi / 2, m))[:, None].astype(np.float32)
for i, (t, a, tsugi) in enumerate(A):
    a = a.copy()
    if tsugi:
        a[:m] *= yama
    if i < len(A) - 1:
        a[-m:] *= yama[::-1]
    else:
        a[-m * 3:] *= np.linspace(1, 0, m * 3)[:, None]
    s = round(t * SR)
    Z[s:s + len(a)] += a[:len(Z) - s]
Z *= min(4.0, 0.89 / max(1e-6, np.abs(Z).max()))
subprocess.run([FF, "-y", "-v", "error", "-i", kari, "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", out], input=Z.tobytes(), check=True)
os.remove(kari)
print("長さ", round(zen / FPS, 1), "秒", round(os.path.getsize(out) / 1e6, 1), "MB", " ".join(f"{n}@{t:.1f}" for n, t in hajime))
