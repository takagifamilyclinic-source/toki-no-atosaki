# 絵のふちの黒い線の外側に残った、白い抜き残し（1〜2点の細い線や点）を消す。
#   python tools/fuchi.py 出力先 [名前…] [--write]   名前なし＝敵・町の人・仲間の立ち絵ぜんぶ
# 白い物そのもの（髪・服・光）は消さない：ふちの1点で、すぐ内側に暗い線があり、まわりに白い所が広がっていない点だけ
import glob, os, sys
import cv2
import numpy as np
from PIL import Image, ImageDraw

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))


def kesu(a, kai=3):
    a = a.copy()
    n = 0
    for _ in range(kai):
        c = a[..., :3].astype(int)
        al = a[..., 3]
        iro, lo, hi = c.max(-1) - c.min(-1), c.min(-1), c.max(-1)
        nai = al < 60
        edge = (al >= 1) & (cv2.dilate(nai.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0)
        edge[[0, -1]] = edge[:, [0, -1]] = False
        shiro = (al >= 1) & (lo > 104) & (iro < 46)
        kuro = (al >= 160) & (hi < 84)
        kazu = lambda m, r: cv2.boxFilter(m.astype(np.float32), -1, (r, r), normalize=False)
        m = edge & shiro & (kazu(kuro, 5) >= 5) & (kazu(shiro & (al > 60), 5) <= 9)
        # 暗い線より、はっきり明るい点だけ
        near = cv2.erode(np.where(al > 160, hi, 255).astype(np.uint8), np.ones((3, 3), np.uint8))
        m &= lo - near.astype(int) > 60
        if not m.any():
            break
        a[m] = 0
        n += int(m.sum())
    return a, n


# 線に囲まれて残った白い穴（絵の中の場所）。すき間なので、透かす
ANA = {
    "foe_tsuribikui": [(275, 461)],
    "foe_shimohami": [(232, 321)],
    "foe_togeuo": [(228, 138)],
    "foe_kagenui": [(131, 129), (126, 134), (246, 135), (234, 288), (264, 311), (368, 377)],
    "foe_hieiwa": [(79, 349)],
    "foe_funakui": [(291, 84), (76, 173), (89, 179)],
    "foe_hainushi": [(71, 332)],
    "foe_kagiban": [(118, 233)],
    "foe_fujihami": [(12, 85), (180, 213)],
    "foe_yobihami": [(84, 34)],
    "npc_nazunako": [(136, 157)],
    "npc_tsugumi": [(38, 102)],
    "npc_funadaiku": [(162, 222)],
    "npc_ko": [(24, 265)],
    "npc_misago": [(133, 13)],
    "npc_uriko": [(104, 97), (191, 139)],
    "npc_urui": [(171, 206)],
}
# 小さすぎて、透かすより暗くぬるほうが自然な所
NURI = {
    "hero_migiwa": [(150, 253)],
    "walk_migiwa": [(94, 183)],
    "hero_nagi": [(22, 195)],
    "npc_father": [(12, 176), (24, 176)],
    "npc_father_w": [(12, 176), (24, 176)],
    "npc_touma": [(12, 176), (23, 176)],
}


def ana(a, seeds, nuri=False):
    a = a.copy()
    c = a[..., :3].astype(int)
    H, W = a.shape[:2]
    Y, X = np.mgrid[0:H, 0:W]
    n = 0
    for x, y in seeds:
        chika = np.hypot(X - x, Y - y)
        m = (a[..., 3] > 40) & (c.min(-1) > 128) & (c.max(-1) - c.min(-1) < 46) & (chika < 24)
        k, L = cv2.connectedComponents(m.astype(np.uint8), connectivity=8)
        d = np.where(m, chika, 99)
        if d.min() > 7:
            print("  見つからない", (x, y))
            continue
        z = L == L[np.unravel_index(d.argmin(), d.shape)]
        fu = (cv2.dilate(z.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0) & ~z & (c.min(-1) > 84) & (c.max(-1) - c.min(-1) < 46)
        z |= fu
        n += int(z.sum())
        a[z] = (46, 40, 52, 255) if nuri else 0
    return a, n


if __name__ == "__main__":
    A = [v for v in sys.argv[1:] if v != "--write"]
    out, names = A[0], A[1:]
    os.makedirs(out, exist_ok=True)
    if not names:
        names = [os.path.basename(f)[:-4] for p in ("foe", "npc", "walk", "hero") for f in sorted(glob.glob(f"assets/{p}_*.png"))]
    hyo = []
    for n in names:
        p = f"assets/{n}.png"
        a = np.asarray(Image.open(p).convert("RGBA"))
        b, k = kesu(a)
        for T, nu in ((ANA, False), (NURI, True)):
            if n in T:
                b, k2 = ana(b, T[n], nu)
                k += k2
        if not k:
            continue
        hyo.append((k, n))
        im = [Image.fromarray(v, "RGBA") for v in (a, b)]
        w, h = im[0].size
        z = Image.new("RGBA", (w * 2 + 10, h), (34, 44, 66, 255))
        for i, v in enumerate(im):
            z.alpha_composite(v, (i * (w + 10), 0))
        ImageDraw.Draw(z).text((4, 4), f"{n} {k}", fill="yellow")
        z.convert("RGB").save(os.path.join(out, n + ".png"))
        if "--write" in sys.argv:
            os.makedirs("art-raw/moto-fuchi", exist_ok=True)
            m = f"art-raw/moto-fuchi/{n}.png"
            if not os.path.exists(m):
                Image.fromarray(a, "RGBA").save(m)
            Image.fromarray(b, "RGBA").save(p, optimize=True)
    hyo.sort(reverse=True)
    print(len(hyo), " ".join(f"{n}:{k}" for k, n in hyo))
