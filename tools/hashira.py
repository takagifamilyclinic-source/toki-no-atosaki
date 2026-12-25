# 家の柱の「傷」を描き直す。元の絵では刃物が刺さって見えたので、背くらべの刻み目にする。
#   python tools/hashira.py 出力先 [--write]      元の絵は art-raw/bg_home_now_mae.jpg などに写す
import os, shutil, sys
import cv2
import numpy as np
from PIL import Image

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
# 刃の形をした物が描いてある所（左の列、柱のまんなか、右の列）
BLADES = [(902, 286, 930, 320), (870, 360, 924, 390), (870, 474, 924, 504), (870, 522, 924, 554), (870, 588, 924, 626), (900, 442, 932, 470), (948, 314, 1002, 350), (948, 488, 1002, 518), (948, 376, 1002, 448), (948, 552, 1002, 584), (924, 500, 946, 526)]
# 刻み目 [y, 左はし, 長さ]。背の低いころほど下
MARKS = [(752, 922, 20), (741, 925, 18), (731, 921, 22), (720, 926, 20), (710, 922, 24), (699, 925, 20), (688, 921, 24), (678, 926, 20), (667, 922, 26), (657, 925, 22), (646, 922, 26)]


def plain(a):
    # 刃を消す。上下のとなりの木目を、写してうめる
    a = a.astype(np.float32).copy()
    for x0, y0, x1, y1 in BLADES:  # 上から順でなく、となりがきれいな所から
        h, src = y1 - y0, a.copy()
        up = src[y0 - h : y0, x0:x1][::-1]
        dn = src[y1 : y1 + h, x0:x1][::-1]
        k = np.linspace(0, 1, h)[:, None, None]
        k = k * k * (3 - 2 * k)
        fill = up * (1 - k) + dn * k
        m = np.zeros((h, x1 - x0), np.float32)
        m[3:-3, 3:-3] = 1
        m = cv2.GaussianBlur(m, (5, 5), 0)[..., None]
        a[y0:y1, x0:x1] = src[y0:y1, x0:x1] * (1 - m) + fill * m
    return a


def carve(a, marks):
    a = a.copy()
    for y, x, n in marks:
        x, y = x // 2 * 2, y // 2 * 2
        a[y : y + 2, x : x + n] *= 0.34
        a[y + 2 : y + 4, x + 2 : x + n - 2] *= 0.6
        a[y + 4 : y + 6, x + 2 : x + n - 2] = np.clip(a[y + 4 : y + 6, x + 2 : x + n - 2] * 1.5 + 12, 0, 255)
        a[y - 2 : y, x + 4 : x + n - 4] *= 0.86
    return a


def home(n, marks=MARKS):
    f = f"art-raw/bg_{n}_mae.jpg"
    a = np.asarray(Image.open(f if os.path.exists(f) else f"assets/bg_{n}.jpg").convert("RGB"))
    return carve(plain(a), marks)


if __name__ == "__main__":
    out, write = sys.argv[1], "--write" in sys.argv
    W = Image.new("RGB", (1500, 1100))
    for i, n in enumerate(("home_now", "home_now_taken")):
        a = np.clip(home(n), 0, 255).astype(np.uint8)
        im = Image.fromarray(a)
        if write:
            bk = f"art-raw/bg_{n}_mae.jpg"
            if not os.path.exists(bk):
                shutil.copy2(f"assets/bg_{n}.jpg", bk)
            im.save(f"assets/bg_{n}.jpg", quality=90)
            print(n, os.path.getsize(f"assets/bg_{n}.jpg") // 1024, "KB")
        W.paste(im.crop((820, 260, 1070, 800)).resize((500, 1080), Image.NEAREST), (i * 510, 0))
    a = np.clip(home("home_now", [(700, 922, 26)]), 0, 255).astype(np.uint8)
    W.paste(Image.fromarray(a).crop((820, 260, 1070, 800)).resize((500, 1080), Image.NEAREST), (1020, 0))
    W.save(os.path.join(out, "hashira.jpg"), quality=92)
