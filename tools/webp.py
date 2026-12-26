# 読みこむ絵を軽くする：assets/名前.png から、同じ名の .webp を作る。もとの .png は、絵を直す道具のために残す。
#   python tools/webp.py          … もとが変わった絵だけ作り直す
# 作った時のもとの印（sha1）を tools/webp.json に残す。試験が、作り忘れを見つける。
import glob, hashlib, json, os
from multiprocessing.pool import ThreadPool
from PIL import Image

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
OBOE = "tools/webp.json"
mae = json.load(open(OBOE)) if os.path.exists(OBOE) else {}


def tsukuru(p):
    n = os.path.basename(p)[:-4]
    s = hashlib.sha1(open(p, "rb").read()).hexdigest()
    w = f"assets/{n}.webp"
    if mae.get(n) == s and os.path.exists(w):
        return n, s, 0
    Image.open(p).convert("RGBA").save(w, quality=92, alpha_quality=100, method=6)
    return n, s, 1


R = ThreadPool(8).map(tsukuru, sorted(glob.glob("assets/*.png")))
json.dump({n: s for n, s, _ in R}, open(OBOE, "w"), indent=0, sort_keys=True)
print("作り直した絵", sum(k for *_, k in R), "／全部で", len(R))
