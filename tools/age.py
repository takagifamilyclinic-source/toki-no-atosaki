# 背景の絵を上へ詰める。床の始まりが低すぎて、人の足もと（画面の y 600 あたり）が壁や机の中になる絵に使う。
#   python tools/age.py 名前…        （もとの絵と奥行きは art-raw/moto-age/ に控える。何度かけても、控えから作り直す）
# かけたあとは python tools/depth.py 名前… で奥行きの絵を作り直す。絵の上の動き（src/ambient.js）の y も、同じだけ引いてある
import os, shutil, sys
import numpy as np
from PIL import Image

AGE = {"lhtop_now": 88, "lhtop_yoru": 88, "lhtop_akari": 88, "hinowa": 80, "cellar3_now": 60, "shin_now": 48, "uro_now": 70, "uro_oya": 70, "uro_oya_ato": 70}
MOTO = "art-raw/moto-age/"


def age(a, d, depth=False):
    # 上を d だけ切り、下は床を折り返して足す（ふだんは画面の外。話のあいだだけ、せりふの窓のうしろに見える）
    n = round(d * a.shape[0] / 900)
    under = np.repeat(a[-1:], n, 0) if depth else a[-2 : -2 - n : -1]
    return np.concatenate([a[n:], under], 0)


def moto(name):
    # 詰める前の絵。控えがあればそれを、無ければ今の絵を控えてから返す
    os.makedirs(MOTO, exist_ok=True)
    f = f"{MOTO}bg_{name}.jpg"
    if not os.path.exists(f):
        shutil.copy2(f"assets/bg_{name}.jpg", f)
        if os.path.exists(f"art-raw/depth/{name}.npy"):
            shutil.copy2(f"art-raw/depth/{name}.npy", f"{MOTO}{name}.npy")
    return np.asarray(Image.open(f).convert("RGB"))


if __name__ == "__main__":
    os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    for n in sys.argv[1:]:
        a = moto(n)
        Image.fromarray(age(a, AGE[n])).save(f"assets/bg_{n}.jpg", quality=90, optimize=True)
        if os.path.exists(f"{MOTO}{n}.npy"):
            np.save(f"art-raw/depth/{n}.npy", age(np.load(f"{MOTO}{n}.npy"), AGE[n], True))
        print(n, a.shape, "を", AGE[n], "詰めた")
