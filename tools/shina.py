#!/usr/bin/env python3
"""品物の絵（武器・よろい・かざり・どうぐ・結び玉）を作る。AIは使わない。形は、名といわれ（src/data/rpg.js）、人物の絵に合わせる。
使い方: .venv/bin/python tools/shina.py 確認.png [名…]   … 6倍に大きくして並べて見る
        .venv/bin/python tools/shina.py kaku            … assets/shina.webp と src/data/shina.js を書き出す
部品は tools/shina_kata.py。場所は 48×48 の点で書く（左上が 0,0）"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from shina_kata import E, Muki, S, maru, men, nagomu, narabe, sen, wa  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
RETSU = 10
D = {}


def shina(f):
    D[f.__name__] = f
    return f


def egaku(n):
    e = E()
    D[n](e)
    return e.ten()


maki = lambda n=2: lambda x, y: -1 if ((x - y) // n) % 2 else 0  # 柄に巻いた革・ひも（ななめの柄に、直角の筋）
mokume = lambda x, y: -1 if (x + y * 1) % 5 == 0 else 0  # ななめの柄の、長い向きの木目


# ================================================================ 刀（ナギ）
def katana(e, m, ha, mune, saki, hagane="hagane", hosomi=2.6, akari=0.0):
    """刃：mune＝峰の線、ha＝刃の線（どちらも、つばの所から先へ）"""
    P = mune + [saki] + ha[::-1]
    e.oku(men(m(*P)), hagane, hira=0.50 + akari)
    # 刃の側の、明るい帯
    n = len(ha)
    uchi = [(u, v - hosomi * (1 - 0.55 * i / n)) for i, (u, v) in enumerate(ha)]
    e.oku(men(m(*(ha + [saki] + uchi[::-1]))), hagane, hira=0.86, sen=False)
    # 峰の暗い線
    e.oku(sen(m(*[(u, v + 0.55) for u, v in mune]), 1.1), hagane, hira=0.24, sen=False)


@shina
def hakuto0(e):  # 父の古い舶刀：主人公の絵と同じ、真ちゅうの護拳と反った刃。よく研いで、少しやせている
    m = Muki(9.5, 41, -45, 0.9)
    katana(e, m, [(12, 2.3), (22, 2.9), (32, 2.6), (41, 0.6), (47, -3.2)], [(12, -2.3), (24, -2.4), (35, -3.8), (44, -7.6)], (51.5, -10.5), "tetsu", akari=0.10)
    e.oku(sen(m((25, 0.2), (33, -0.6)), 0.8, nameraka=False), "tetsu", hira=0.42, sen=False)
    e.oku(sen(m((36, -1.4), (41, -3.2)), 0.8, nameraka=False), "tetsu", hira=0.42, sen=False)
    e.oku(men(m((0, -2.1), (11, -2.1), (11, 2.1), (0, 2.1))), "kawa", moyou=maki())
    e.oku(sen(m((-0.5, 1.0), (1.5, 6.2), (6.5, 7.6), (11.8, 4.6)), 2.2, 2.6), "dou")
    e.oku(sen(m((11.8, -5.4), (11.8, 5.4)), 3.0, nameraka=False), "dou")
    e.oku(maru(*m((-0.6, 0))[0], 2.7), "dou")


@shina
def hakuto1(e):  # 鉄の舶刀：船乗りの短い刀。身は広く短い
    m = Muki(9, 39.5, -45)
    katana(e, m, [(12, 3.6), (22, 4.4), (31, 4.0), (38, 1.6)], [(12, -3.2), (24, -3.2), (34, -4.0)], (44.5, -5.4), hosomi=3.0)
    e.oku(sen(m((16, -0.6), (31, -0.8)), 1.3, nameraka=False), "hagane", hira=0.34, sen=False)
    e.oku(men(m((0, -2.3), (11, -2.3), (11, 2.3), (0, 2.3))), "kuroki", moyou=maki())
    e.oku(sen(m((11.6, -6.4), (12.4, 0), (11.6, 6.4)), 3.2), "tetsu", hikari=0.06)
    e.oku(maru(*m((-0.8, 0))[0], 3.0), "tetsu", hikari=0.06)


@shina
def hakuto2(e):  # 砦の軍刀：重く、まっすぐで幅の広い刀。鉄の護拳
    m = Muki(8, 40, -45, 0.98)
    katana(e, m, [(12, 3.9), (24, 4.0), (37, 3.8), (43, 2.2)], [(12, -3.9), (26, -3.9), (39, -3.6)], (48.4, -2.4), "tetsu", hosomi=2.8, akari=0.16)
    e.oku(sen(m((15, 0.6), (37, 0.6)), 1.7, nameraka=False), "tetsu", hira=0.3, sen=False)
    e.oku(sen(m((15, -0.5), (37, -0.5)), 0.8, nameraka=False), "hagane", hira=0.8, sen=False)
    e.oku(men(m((0, -2.3), (11, -2.3), (11, 2.3), (0, 2.3))), "kuro", hikari=0.12, moyou=maki())
    e.oku(sen(m((-0.4, 1.4), (2.0, 6.8), (7, 8.0), (11.8, 5.4)), 2.4, 2.8), "tetsu", hikari=0.06)
    e.oku(sen(m((11.8, -6.2), (11.8, 6.2)), 3.4, nameraka=False), "tetsu", hikari=0.08)
    e.oku(maru(*m((-0.8, 0))[0], 2.9), "tetsu", hikari=0.08)


@shina
def hakuto3(e):  # 鯱党の曲刀：北の島の、深く反った刀。先へ行くほど幅が広い
    m = Muki(13, 43, -52, 0.88)
    katana(e, m, [(10, 2.6), (19, 4.6), (28, 4.4), (37, 0.8), (43.5, -6.4)], [(10, -2.4), (19, -1.2), (28, -2.6), (35.5, -7.0), (39.6, -12.4)], (45.6, -15.6), hosomi=3.2, akari=0.02)
    e.oku(sen(m((17, 2.6), (26, 2.6), (34, -0.2)), 0.9), "hagane", hira=0.3, sen=False)
    e.oku(men(m((-1, -2.2), (9, -2.2), (9, 2.2), (-1, 2.2))), "kawa", hikari=-0.08, moyou=maki())
    e.oku(sen(m((9.4, -6.4), (10.6, 0), (9.4, 6.4)), 2.8), "kin")
    e.oku(maru(*m((9.0, -6.6))[0], 1.9), "kin")
    e.oku(maru(*m((9.0, 6.6))[0], 1.9), "kin")
    e.oku(sen(m((-1.6, 0), (-3.6, -2.6)), 4.0, 3.0, False), "kin")
    e.oku(maru(*m((10.2, 0))[0], 1.5), "aka", hikari=0.2, sen=False)


@shina
def hakuto4(e):  # 凪の太刀：300年、研がれつづけた刀。波の無い、静かな刃
    m = Muki(6.5, 42.5, -46, 0.95)
    katana(e, m, [(15, 1.9), (28, 2.5), (41, 2.0), (50, 0.2)], [(15, -1.9), (28, -1.5), (41, -2.2), (49, -4.0)], (55.5, -5.0), "tsuki", hosomi=1.9, akari=0.14)
    e.oku(men(m((-0.5, -2.2), (13, -2.0), (13, 2.0), (-0.5, 2.2))), "ai", hikari=0.04, moyou=lambda x, y: 2 if (x - y) % 4 == 0 and (x + y) % 3 else 0)
    e.oku(maru(*m((14, 0))[0], 2.1, 5.8, -46), "kin", hikari=0.02)
    e.oku(maru(*m((14, 0))[0], 0.9, 2.6, -46), "kuro", hira=0.2, sen=False)
    e.oku(sen(m((-1.2, -1.6), (-1.2, 1.6)), 2.8, nameraka=False), "kin")


# ================================================================ 弓（サヨ）
def yumi(e, m, P, w, mat, tsuru, w1=None):
    e.oku(sen(m(*tsuru), 0.95, nameraka=False), "ho", hira=0.7, sen=False)
    k = len(P) // 2
    e.oku(sen(m(*P[: k + 1]), w1 or w * 0.55, w), mat)
    e.oku(sen(m(*P[k:]), w, w1 or w * 0.55), mat, sen=False)


@shina
def yumi0(e):  # 浜の小弓：サヨの絵と同じ、青みの木の小さな弓
    m = Muki(25.5, 25.5, -45)
    P = [(-24, 5.2), (-20.5, 5.8), (-15, 3.2), (-8, -2.0), (0, -4.6), (8, -2.0), (15, 3.2), (20.5, 5.8), (24, 5.2)]
    yumi(e, m, P, 3.2, "seido", [(-20.8, 6.2), (20.8, 6.2)], 1.9)
    e.oku(sen(m((-3.4, -4.4), (0, -4.8), (3.4, -4.4)), 3.8), "asa", moyou=maki(1))


@shina
def yumi1(e):  # 猟師の弓：太く、よくしなる。角の先、革の握り
    m = Muki(24.6, 24.6, -45, 0.92)
    P = [(-28, 4.6), (-24, 6.4), (-18, 4.0), (-10, -3.4), (0, -7.2), (10, -3.4), (18, 4.0), (24, 6.4), (28, 4.6)]
    yumi(e, m, P, 4.6, "ki", [(-24.4, 6.8), (24.4, 6.8)], 2.8)
    e.oku(sen(m((-28.4, 4.4), (-25, 6.2)), 2.0, 3.2, False), "hoshi", hikari=0.15)
    e.oku(sen(m((28.4, 4.4), (25, 6.2)), 2.0, 3.2, False), "hoshi", hikari=0.15)
    e.oku(sen(m((-4.6, -6.8), (0, -7.5), (4.6, -6.8)), 5.4), "kawa", moyou=maki())


def ya(e, m, v, u0, u1, hi=False):
    """弓に添える矢。v＝弓のまん中からの、ずれ"""
    e.oku(sen(m((v, u0), (v, u1)), 1.4, nameraka=False), "shiroki", hira=0.62)
    for d in (-1, 1):
        e.oku(men(m((v + d * 0.5, u0 + 1), (v + d * 3.0, u0 - 1.6), (v + d * 3.0, u0 + 3.6), (v + d * 0.5, u0 + 6))), "shiro", hira=0.7 if d < 0 else 0.5, sen=False)


@shina
def yumi2(e):  # 砦の長弓：背丈ほどある、まっすぐ高い弓。黒ずんだ木に、鉄の先
    m = Muki(24.8, 24.8, -45, 0.82)
    P = [(-32, 5.4), (-24, 1.6), (-12, -2.6), (0, -4.2), (12, -2.6), (24, 1.6), (32, 5.4)]
    yumi(e, m, P, 4.0, "kuroki", [(-31.4, 5.8), (31.4, 5.8)], 2.2)
    for d in (-1, 1):
        e.oku(sen(m((d * 32, 5.4), (d * 28.6, 3.8)), 2.6, 3.0, False), "tetsu", hikari=0.12)
        for u in (18, 21):
            e.oku(sen(m((d * u, -3.4 + (u - 18) * 0.9 + 1.0), (d * u, 1.6 + (u - 18) * 0.9 + 1.0)), 1.3, nameraka=False), "asa", hikari=0.1, sen=False)
    e.oku(sen(m((-4.4, -4.0), (0, -4.3), (4.4, -4.0)), 5.0), "ai", hikari=0.1, moyou=maki())


@shina
def yumi3(e):  # 合図の強弓：鉄の帯を巻いた弓に、火矢をつがえてある
    m = Muki(24.6, 24.6, -45, 0.93)
    P = [(-27, 4.0), (-23, 6.2), (-17, 3.6), (-9, -3.6), (0, -7.0), (9, -3.6), (17, 3.6), (23, 6.2), (27, 4.0)]
    e.oku(sen(m((-23.4, 6.6), (0, 16.0), (23.4, 6.6)), 0.95, nameraka=False), "ho", hira=0.7, sen=False)
    k = len(P) // 2
    e.oku(sen(m(*P[: k + 1]), 2.8, 5.0), "kawa", hikari=0.04)
    e.oku(sen(m(*P[k:]), 5.0, 2.8), "kawa", hikari=0.04, sen=False)
    for d in (-1, 1):
        for a, b in (((14.4, -1.4), (17.4, 3.4 + 2.4)), ((8.0, -7.2), (10.6, -1.0))):
            e.oku(sen(m((d * a[0], a[1]), (d * b[0], b[1])), 1.9, nameraka=False), "tetsu", hikari=0.16, sen=False)
    e.oku(sen(m((0, 15.4), (0, -11)), 1.7, nameraka=False), "shiroki", hira=0.6)
    e.oku(sen(m((-3.4, -7.0), (3.4, -7.0)), 5.0, nameraka=False), "asa", moyou=maki(1))
    x, y = m((0, -15))[0]
    honoo(e, x, y, 7.4)


def honoo(e, x, y, r, kaku=-45):
    """火。x, y＝火のまん中"""
    m = Muki(x, y, kaku)
    f = lambda k: men(m((-0.9 * r * k, 0.2 * r * k), (-0.5 * r * k, -0.72 * r * k), (0.2 * r * k, -0.6 * r * k), (0.5 * r * k, -0.98 * r * k), (0.9 * r * k, -0.3 * r * k), (1.35 * r * k, 0.1 * r * k), (0.7 * r * k, 0.4 * r * k), (0.4 * r * k, 0.9 * r * k), (-0.4 * r * k, 0.8 * r * k)), True)
    e.oku(f(1.0), "honoo", hira=0.3)
    e.oku(f(0.72), "honoo", hira=0.5, sen=False)
    e.oku(f(0.44), "honoo", hira=0.72, sen=False)


@shina
def yumi4(e):  # 月の弓：青白い弓の、握りの上に、月盤と同じ石
    m = Muki(24.8, 24.8, -45, 0.84)
    P = [(-28.5, 4.6), (-24, 6.6), (-17.4, 4.2), (-9, -2.0), (0, -5.4), (9, -2.0), (17.4, 4.2), (24, 6.6), (28.5, 4.6)]
    e.oku(sen(m((-24.2, 7.4), (24.2, 7.4)), 0.95, nameraka=False), "tsuki", hira=0.75, sen=False)
    k = len(P) // 2
    e.oku(sen(m(*P[: k + 1]), 2.2, 4.8), "tsuki", hikari=-0.14)
    e.oku(sen(m(*P[k:]), 4.8, 2.2), "tsuki", hikari=-0.14, sen=False)
    for d in (-1, 1):
        e.oku(maru(*m((d * 14.0, 1.8))[0], 1.9), "kin", hikari=0.1)
        e.oku(maru(*m((d * 28.0, 4.8))[0], 1.8), "kin", hikari=0.1)
    e.oku(sen(m((-5.4, -4.4), (0, -5.5), (5.4, -4.4)), 5.0), "ai", moyou=maki())
    x, y = m((0, -6.4))[0]
    e.oku(maru(x, y, 5.6), "kin", hikari=0.02)
    e.oku(maru(x, y, 4.1), "tsuki", hikari=-0.06)
    e.oku(maru(x + 1.7, y - 1.0, 3.2) & maru(x, y, 4.1), "ai", hira=0.62, sen=False)


# ================================================================ 槌（ハヤセ）
def e_no(e, m, u0, u1, w, mat="ki", moyou=mokume):
    e.oku(men(m((u0, -w / 2), (u1, -w / 2), (u1, w / 2), (u0, w / 2))), mat, moyou=moyou)


@shina
def tsuchi0(e):  # 見習いの槌：ハヤセの絵と同じ、灰色の角ばった頭。柄に丸印
    m = Muki(6.5, 41.5, -45)
    e_no(e, m, 0, 33, 4.4)
    e.oku(maru(*m((-0.2, 0))[0], 3.0), "tetsu", hikari=0.08)
    e.oku(wa(*m((12, 0))[0], 1.7, 1.7, 1.2), "ho", hira=0.9, sen=False)
    e.oku(men(m((31.5, -6.4), (42.5, -6.4), (42.5, 6.4), (31.5, 6.4))), "tetsu", marumi=2.0, hikari=0.02)
    e.oku(men(m((30, -12.4), (44, -12.4), (43, -6.2), (31, -6.2))), "tetsu", marumi=2.0, hikari=0.08)
    e.oku(men(m((31, 6.2), (43, 6.2), (44, 12.4), (30, 12.4))), "tetsu", marumi=2.0, hikari=0.0)
    e.oku(men(m((34.4, 0), (37, -3.0), (39.6, 0), (37, 3.0))), "hagane", hira=0.75, sen=False)


@shina
def tsuchi1(e):  # 鉄頭の槌：木の頭を、鉄でくるんである
    m = Muki(6.5, 41.5, -45)
    e_no(e, m, 0, 33, 4.6)
    e.oku(sen(m((3, 0), (10, 0)), 5.4, nameraka=False), "kawa", moyou=maki())
    e.oku(men(m((31, -7), (43, -7), (43, 7), (31, 7))), "ki", marumi=2.4, moyou=lambda x, y: -1 if (x + y) % 3 == 0 else 0)
    e.oku(men(m((29.6, -13), (44.4, -13), (44.4, -5.6), (29.6, -5.6))), "tetsu", marumi=2.4, hikari=0.10)
    e.oku(men(m((29.6, 5.6), (44.4, 5.6), (44.4, 13), (29.6, 13))), "tetsu", marumi=2.4, hikari=0.02)
    for v in (-7.6, 7.6):
        for u in (32, 37, 42):
            e.oku(maru(*m((u, v))[0], 0.85), "hagane", hira=0.85, sen=False)


@shina
def tsuchi2(e):  # 砦の戦槌：盾ごと割る。片がわは平らな打つ面、片がわは角
    m = Muki(6.4, 41.6, -45, 0.94)
    e_no(e, m, 0, 35, 4.4, "kuroki")
    e.oku(sen(m((2.4, 0), (11.4, 0)), 5.2, nameraka=False), "aka", hikari=-0.12, moyou=maki())
    e.oku(maru(*m((-0.4, 0))[0], 3.1), "tetsu", hikari=0.08)
    e.oku(men(m((30.5, 5.6), (43.5, 5.6), (39.4, 17.6))), "tetsu", marumi=3, hikari=0.0)
    e.oku(men(m((30.4, -7), (43.6, -7), (43.6, 7), (30.4, 7))), "tetsu", marumi=2.4, hikari=0.06)
    e.oku(men(m((28.6, -15.4), (45.4, -15.4), (44.0, -6.4), (30.0, -6.4))), "tetsu", marumi=2.4, hikari=0.12)
    e.oku(sen(m((29.4, -11.6), (44.6, -11.6)), 1.0, nameraka=False), "tetsu", hira=0.2, sen=False)
    e.oku(men(m((43.4, -2.4), (49.4, 0), (43.4, 2.4))), "tetsu", hikari=0.1)
    for u, v in ((33.4, -3.6), (40.6, -3.6), (33.4, 3.6), (40.6, 3.6)):
        e.oku(maru(*m((u, v))[0], 1.0), "hagane", hira=0.8, sen=False)


@shina
def tsuchi3(e):  # 杭砕きの大槌：丸太の頭に、鉄の輪をはめた、いちばん大きな槌
    m = Muki(6, 42, -45, 0.86)
    e_no(e, m, 0, 32, 5.0, "ki")
    e.oku(sen(m((2, 0), (9, 0)), 5.8, nameraka=False), "kawa", moyou=maki())
    e.oku(men(m((28, -16.4), (47, -16.4), (48.4, 0), (47, 16.4), (28, 16.4), (26.6, 0))), "ki", marumi=8, hikari=0.0, moyou=lambda x, y: -1 if (x - y) % 6 == 0 else 0)
    for v in (-12.4, 12.4):
        e.oku(sen(m((26.8, v), (48.2, v)), 4.2, nameraka=False), "tetsu", hikari=0.12)
        for u in (30, 37.4, 45):
            e.oku(maru(*m((u, v))[0], 0.85), "hagane", hira=0.85, sen=False)
    e.oku(sen(m((31, -4), (44, -2.4)), 1.0, nameraka=False), "ki", hira=0.08, sen=False)  # 杭を打った跡
    e.oku(sen(m((33, 4.4), (40, 3.4)), 1.0, nameraka=False), "ki", hira=0.08, sen=False)


@shina
def tsuchi4(e):  # 一番杭の槌：架け直すたびに輪を足した。輪は12（左右に6本ずつ。数えられるように、まっすぐ立てて描く）
    e.oku(men([(21.6, 14), (26.4, 14), (26.4, 45.4), (21.6, 45.4)]), "kuroki", moyou=lambda x, y: -1 if x == 24 and y % 7 else 0)
    e.oku(men([(20.8, 34), (27.2, 34), (27.2, 44), (20.8, 44)]), "ai", hikari=0.06, moyou=lambda x, y: -1 if (x + y) % 3 == 0 else 0)
    e.oku(men([(20, 43.4), (28, 43.4), (28, 46.4), (20, 46.4)]), "kin")
    e.oku(men([(1.6, 5.4), (46.4, 5.4), (46.4, 22.6), (1.6, 22.6)]), "kuroki", marumi=8, hikari=-0.04)
    for i in range(12):
        x = (3 + i * 3 if i < 6 else 27 + (i - 6) * 3) + 0.0
        e.oku(men([(x, 4), (x + 2, 4), (x + 2, 24), (x, 24)]), "kin", marumi=1.0, hikari=0.0, sen=False, moyou=lambda x, y: 1 if y < 8 else -1 if y > 18 else 0)


# ================================================================ つるはし（ガンジ）
def tsuru(e, m, u, mat, hikari=0.0, saki=(-1, -1), w=5.4):
    """つるはしの頭。saki＝両はしの形（-1＝とがる、1＝平たい刃）"""
    A = [(u - 7.4, -20.6), (u - 1.4, -12), (u + 1.6, 0), (u - 1.4, 12), (u - 7.4, 20.6)]
    for i, (P, k) in enumerate(((A[:3], saki[0]), (A[2:][::-1], saki[1]))):
        if k < 0:
            e.oku(sen(m(*P), 1.0, w), mat, hikari=hikari, sen=False)
        else:
            e.oku(sen(m(*P[1:]), 4.0, w, False), mat, hikari=hikari, sen=False)
            e.oku(men(m((P[0][0] - 2.6, P[0][1]), (P[0][0] + 3.0, P[0][1] * 1.06), (P[1][0] + 2.6, P[1][1]), (P[1][0] - 2.4, P[1][1]))), mat, marumi=2.4, hikari=hikari + 0.06, sen=False)
    e.oku(men(m((u - 2.4, -4.6), (u + 5.2, -4.0), (u + 5.2, 4.0), (u - 2.4, 4.6))), mat, marumi=2.4, hikari=hikari + 0.02)


@shina
def tsuru0(e):  # 橋守のつるはし：ガンジの絵と同じ、青みの鉄の頭。柄は使いこんで黒い
    m = Muki(6, 42, -45)
    e_no(e, m, 0, 40, 4.2, "kuroki", moyou=lambda x, y: 1 if (x * 2 + y) % 9 == 0 else 0)
    tsuru(e, m, 34.5, "tetsu", 0.0)
    for u, v in ((31, -9), (30, 13), (35, 6)):
        e.oku(maru(*m((u + 1.6, v))[0], 0.8), "kawa", hira=0.4, sen=False)  # さび


@shina
def tsuru1(e):  # 石切りのつるはし：片方はとがり、片方は石の目に入れる平たい刃
    m = Muki(6, 42, -45)
    e_no(e, m, 0, 41, 4.4, "ki")
    e.oku(sen(m((4, 0), (13, 0)), 5.2, nameraka=False), "asa", moyou=maki())
    tsuru(e, m, 34.5, "tetsu", 0.14, saki=(-1, 1))


@shina
def tsuru2(e):  # 澪標の戦つるはし：柄まで鉄。柄がしらに輪、頭に飾りびょう
    m = Muki(7, 41, -45)
    e.oku(men(m((0, -1.9), (40, -1.9), (40, 1.9), (0, 1.9))), "tetsu", hikari=-0.04, moyou=lambda x, y: 1 if (x + y) % 8 == 0 else 0)
    e.oku(sen(m((3, 0), (13, 0)), 5.0, nameraka=False), "aka", hikari=-0.04, moyou=maki())
    e.oku(wa(*m((-2.6, 0))[0], 2.7, 2.7, 1.6), "tetsu", hikari=0.1)
    tsuru(e, m, 34, "hagane", -0.1, w=5.8)
    e.oku(men(m((39, -2.2), (45.6, 0), (39, 2.2))), "hagane", hikari=0.0)
    for v in (-2.6, 2.6):
        e.oku(maru(*m((35.4, v))[0], 1.1), "kin", hikari=0.16, sen=False)


@shina
def tsuru3(e):  # 頭のすげたつるはし：使いこんだ同じ頭に、新しい白木の柄
    m = Muki(6, 42, -45)
    e_no(e, m, 0, 41, 4.6, "shiroki", moyou=lambda x, y: -1 if (x + y) % 6 == 0 else 0)
    tsuru(e, m, 34.5, "tetsu", 0.05)
    e.oku(men(m((38.6, -2.2), (43.4, -1.5), (43.4, 1.5), (38.6, 2.2))), "shiroki", hikari=0.06)
    e.oku(sen(m((39.4, -0.2), (43, -0.2)), 1.1, nameraka=False), "tetsu", hira=0.3, sen=False)  # くさび
    for u, v in ((31, -9), (30, 13), (35, 6)):
        e.oku(maru(*m((u + 1.6, v))[0], 0.8), "kawa", hira=0.4, sen=False)
    e.oku(sen(m((27.4, -2.4), (27.4, 2.4)), 1.8, nameraka=False), "aka", hikari=0.1)


# ================================================================ 手斧（ミギワ）
def ono(e, m, u, atsui=1.0, mat="hagane", kake=False, hikari=0.0):
    """斧の頭。柄の左がわに刃が出る"""
    k = atsui
    P = [(u - 3.4, 2.6), (u - 3.4, -4), (u - 8.2 * k, -11.5 * k), (u - 1.0, -15.4 * k), (u + 8.0 * k, -12.4 * k), (u + 4.4, -4), (u + 4.0, 2.6)]
    if kake:  # 刃の元の、小さな欠け
        P[1:3] = [(u - 3.4, -4), (u - 5.0, -6.6), (u - 3.2, -7.6), (u - 6.2, -9.0), (u - 8.2 * k, -11.5 * k)]
    e.oku(men(m(*P)), mat, marumi=5, hikari=hikari - 0.08)
    H = [(u - 8.2 * k, -11.5 * k), (u - 1.0, -15.6 * k), (u + 8.0 * k, -12.4 * k), (u + 6.6 * k, -9.8 * k), (u - 0.8, -12.4 * k), (u - 6.8 * k, -9.0 * k)]
    e.oku(men(m(*H)), mat, hira=0.93, sen=False)


@shina
def ono0(e):  # 船大工の手斧：ミギワの絵と同じ、短い柄の斧。刃はよく研いである
    m = Muki(9.5, 40.5, -47)
    e_no(e, m, 0, 38, 4.4)
    e.oku(maru(*m((0.2, 0))[0], 3.0), "ki", hikari=0.06)
    ono(e, m, 30)


@shina
def ono1(e):  # 親父の手斧：2丁そろった斧。柄を重ねて、刃を外へ向ける
    b = Muki(8, 44, -47.5, 0.94)
    for m, h in ((lambda *P: b(*[(u, -v) for u, v in P]), 0.0), (Muki(40, 44, -132.5, 0.94), 0.06)):
        e_no(e, m, 0, 45, 4.4, "kuroki")
        e.oku(sen(m((3, 0), (12, 0)), 5.4, nameraka=False), "ai", hikari=0.06, moyou=maki())
        ono(e, m, 38, 0.92, hikari=h)


@shina
def ono2(e):  # 船団の戦斧：刃の厚い、大きな斧。柄に縄を巻く
    m = Muki(8, 42, -47)
    e_no(e, m, 0, 41, 4.8, "kuroki")
    e.oku(sen(m((3, 0), (15, 0)), 5.8, nameraka=False), "asa", moyou=maki())
    ono(e, m, 31.5, 1.28, "tetsu", hikari=0.16)
    e.oku(men(m((28, 2), (36, 2), (34.4, 8.0), (30, 8.0))), "tetsu", marumi=2.4, hikari=0.06)
    for u in (29.4, 34.2):
        e.oku(maru(*m((u, -1.2))[0], 1.0), "hagane", hira=0.85, sen=False)


@shina
def ono3(e):  # 竜骨の手斧：柄は、古い竜骨の木。刃の元に、誓いの欠けがある
    m = Muki(9, 41, -47)
    e_no(e, m, 0, 39, 4.8, "nagareki", moyou=lambda x, y: -1 if (x + y) % 4 == 0 else (1 if (x + y) % 7 == 0 else 0))
    e.oku(maru(*m((0, 0))[0], 3.2), "nagareki", hikari=0.04)
    ono(e, m, 30.5, 1.08, "tsuki", kake=True, hikari=-0.02)
    e.oku(sen(m((27.0, -2.6), (27.0, 2.6)), 1.9, nameraka=False), "kin", hikari=0.06)
    e.oku(sen(m((35.4, -2.6), (35.4, 2.6)), 1.9, nameraka=False), "kin", hikari=0.06)


# ================================================================ 鈴（ツグミ）・槍（ホムラ）・竿
def suzu(e, x, y, r, mat="seido", kaku=0, hikari=0.0, shirushi=None):
    """つり鐘の形の、手で振る鈴。x, y＝まん中"""
    m = Muki(x, y, kaku, r / 10)
    e.oku(maru(*m((0, 9.6))[0], 2.9 * r / 10), mat, hikari=hikari - 0.1)  # 舌
    e.oku(men(m((-3.4, -9.6), (3.4, -9.6), (6.0, -4), (6.8, 3), (9.6, 8.0), (-9.6, 8.0), (-6.8, 3), (-6.0, -4)), False), mat, marumi=5.4 * r / 10, hikari=hikari)
    e.oku(sen(m((-9.2, 7.6), (9.2, 7.6)), 2.8 * r / 10, nameraka=False), mat, hikari=hikari + 0.08)
    e.oku(sen(m((-6.0, -2.4), (6.0, -2.4)), 1.0, nameraka=False), mat, hira=0.22, sen=False)
    e.oku(wa(*m((0, -11.4))[0], 2.4 * r / 10, 2.4 * r / 10, 1.6), mat, hikari=hikari + 0.04)
    if shirushi:
        shirushi(m)


def kusari(e, P, mat="tetsu", n=None):
    """くさり。輪を1つおきに、たてよこ向きを変えて置く"""
    Q = nagomu(P, 24, False)
    d = np.cumsum([0] + [float(np.hypot(*(np.array(Q[i + 1]) - Q[i]))) for i in range(len(Q) - 1)])
    n = n or round(d[-1] / 4.0)
    for i in range(n):
        t = np.searchsorted(d, d[-1] * (i + 0.5) / n)
        x, y = Q[t]
        a, b = Q[max(0, t - 2)], Q[min(len(Q) - 1, t + 2)]
        k = np.degrees(np.arctan2(b[1] - a[1], b[0] - a[0]))
        if i % 2:
            e.oku(maru(x, y, 2.9, 1.0, k), mat, hikari=0.1)
        else:
            e.oku(wa(x, y, 2.6, 2.0, 1.5, k), mat, hikari=0.24)


@shina
def suzu0(e):  # 鎖つきの鈴：ツグミの絵と同じ、つり鐘の形の鈴。鎖は母の物
    kusari(e, [(22, 14), (13, 7), (24, 3.4), (37, 5), (41, 14), (35, 21)])
    suzu(e, 22, 30, 14, "seido", 8, 0.02)


@shina
def suzu1(e):  # 朝告げの鈴：明るい金の鈴。朝日のしるし
    e.oku(sen([(24, 9), (19, 4), (24, 1.8), (29, 4), (24, 9)], 1.6), "aka", hikari=0.1)

    def hi(m):
        e.oku(men(m((-3.6, 4.8), (-2.6, 2.2), (0, 1.0), (2.6, 2.2), (3.6, 4.8)), False), "aka", hira=0.62, sen=False)
        for k in (-60, -30, 0, 30, 60):
            a = np.radians(k - 90)
            e.oku(sen(m((4.6 * np.cos(a), 4.8 + 4.6 * np.sin(a)), (6.2 * np.cos(a), 4.8 + 6.2 * np.sin(a))), 1.0, nameraka=False), "aka", hira=0.62, sen=False)

    suzu(e, 24, 26.6, 15.4, "kin", 0, 0.02, hi)


@shina
def suzu2(e):  # 対の鈴：友だちと分けた、2つの鈴。同じひもに、ならんで下がる
    e.oku(sen([(14, 20), (17, 8), (24, 4), (31, 8), (34, 20)], 1.8), "ai", hikari=0.16)
    e.oku(maru(24, 4.6, 2.5), "ai", hikari=0.2)
    suzu(e, 34.0, 30.5, 11.0, "seido", -9, -0.02)
    suzu(e, 14.0, 30.5, 11.0, "kin", 9, -0.04)


@shina
def yari0(e):  # 火かきの短槍：ホムラの絵と同じ、赤い柄。穂先は焼けて黒い
    m = Muki(4.4, 43.6, -45)
    e.oku(men(m((0, -1.7), (40, -1.7), (40, 1.7), (0, 1.7))), "aka", hikari=-0.22, moyou=lambda x, y: -1 if (x + y) % 9 == 0 else 0)
    e.oku(sen(m((13, 0), (22, 0)), 4.6, nameraka=False), "ho", hikari=0.0, moyou=maki())
    e.oku(sen(m((36, 0), (42, 0)), 5.0, nameraka=False), "ho", hikari=-0.04, moyou=maki(1))
    e.oku(men(m((41, -2.0), (45.4, -4.6), (56.6, 0), (45.4, 4.6), (41, 2.0))), "kuro", marumi=3.4, hikari=0.12)
    e.oku(sen(m((43.4, 0), (53.6, 0)), 1.0, nameraka=False), "kuro", hira=0.92, sen=False)
    e.oku(maru(*m((-0.4, 0))[0], 2.4), "tetsu", hikari=0.1)


@shina
def sao0(e):  # 灯掛けの竿：長い竹の竿の先に、鉄の鉤
    m = Muki(4.4, 44, -45, 0.88)
    e.oku(men(m((0, -1.6), (45, -1.4), (45, 1.4), (0, 1.6))), "shiroki", hikari=-0.1)
    for u in (9, 20, 31, 41):
        e.oku(sen(m((u, -1.8), (u, 1.8)), 1.2, nameraka=False), "ki", hira=0.24, sen=False)
    e.oku(sen(m((42, 0), (47, 0)), 4.4, nameraka=False), "tetsu", hikari=0.08)
    e.oku(sen(m((47, 0), (54, 0.6), (57.6, 5.4), (54.4, 10.4), (49, 9.0)), 2.8, 1.6), "tetsu", hikari=0.14)


# ================================================================ よろい
hadanui = lambda x, y: 0


@shina
def yoroi1(e):  # 麻の上着：浜のふだん着。前を合わせて、縄を結ぶ
    e.oku(men([(16, 10), (6.5, 17), (2.5, 28.5), (10, 32), (15.5, 23)], True), "asa", marumi=4, hikari=0.02)
    e.oku(men([(32, 10), (41.5, 17), (45.5, 28.5), (38, 32), (32.5, 23)], True), "asa", marumi=4, hikari=-0.06)
    e.oku(men([(15, 9.5), (20, 7.5), (28, 7.5), (33, 9.5), (35, 20), (34, 31), (36, 43.5), (24, 45), (12, 43.5), (14, 31), (13, 20)]), "asa", marumi=5)
    e.oku(men([(20, 7.4), (28, 7.4), (24.6, 17)]), "tsuchi", hira=0.12, sen=False)  # 首のあき
    e.oku(sen([(28, 7.5), (26.6, 13), (24, 18.4)], 3.0, nameraka=True), "asa", hikari=0.12)
    e.oku(sen([(20, 7.5), (23.2, 15.5), (27.5, 24), (30.5, 29)], 3.2, nameraka=True), "asa", hikari=0.2)
    e.oku(sen([(29.6, 32), (30.6, 43.5)], 0.9, nameraka=False), "asa", hira=0.25, sen=False)  # 前の合わせ
    e.oku(sen([(18.5, 34), (17.5, 43)], 0.9, nameraka=False), "asa", hira=0.4, sen=False)
    e.oku(sen([(13.4, 31), (24, 32.4), (34.6, 31)], 3.2), "ki", moyou=lambda x, y: 1 if (x + y) % 3 == 0 else 0, hikari=0.1)
    e.oku(sen([(24, 32), (21.6, 38.5)], 2.0, 1.6), "ki", hikari=0.12)
    e.oku(sen([(25, 32), (27.6, 37.5)], 2.0, 1.6), "ki", hikari=0.06)
    e.oku(maru(24.4, 32.2, 2.6, 2.2), "ki", hikari=0.16)


@shina
def yoroi2(e):  # 帆布の胴着：古い帆を縫い重ねた、袖の無い胴着
    e.oku(men([(18, 7), (24, 8.6), (30, 7), (27, 16), (21, 16)]), "ho", hira=0.12)
    e.oku(men([(13, 8.5), (19.5, 6), (22, 14), (26, 14), (28.5, 6), (35, 8.5), (34.5, 17), (37.5, 24), (38, 43), (24, 45), (10, 43), (10.5, 24), (13.5, 17)]), "ho", marumi=6)
    e.oku(men([(11.6, 25), (21, 24), (21.6, 34.5), (11.4, 35.5)]), "asa", marumi=9, hikari=0.02)  # 継ぎ
    e.oku(men([(28, 15), (34, 14.6), (36, 23.5), (27.6, 24)]), "asa", marumi=9, hikari=-0.05)
    e.oku(men([(27, 34), (37, 33), (37.4, 42), (27, 43.4)]), "ho", marumi=9, hikari=-0.18)
    ito = lambda P: e.oku(np.logical_or.reduce([maru(x, y, 0.62) for x, y in P]), "ai", hira=0.5, sen=False)
    ito([(12.6 + i * 2.2, 26.4 - i * 0.22) for i in range(4)] + [(12.6 + i * 2.2, 34.0 - i * 0.22) for i in range(4)])
    ito([(29 + i * 2.1, 16.4) for i in range(3)] + [(29 + i * 2.1, 22.4) for i in range(3)])
    e.oku(sen([(24, 13), (24, 44)], 1.2, nameraka=False), "ho", hira=0.1, sen=False)
    for y in (18, 25, 32, 39):  # 木の留め具
        e.oku(sen([(21.6, y), (26.4, y)], 2.2, nameraka=False), "ki", hikari=0.1)
    e.oku(sen([(13.5, 8.8), (19.4, 6.6), (22, 13)], 2.0), "ho", hikari=0.14)
    e.oku(sen([(34.5, 8.8), (28.6, 6.6), (26, 13)], 2.0), "ho", hikari=0.06)


@shina
def yoroi3(e):  # 革の胸当て：煮固めた革。肩ひもと、横の留め金
    e.oku(men([(18, 7.4), (24, 9), (30, 7.4), (28, 16), (20, 16)]), "kawa", hira=0.1)
    for d in (-1, 1):
        e.oku(sen([(24 + d * 5.4, 6.4), (24 + d * 10.4, 8.8), (24 + d * 12, 15)], 5.0), "kawa", hikari=-0.08)
    e.oku(men([(12, 14.4), (17, 11.5), (20.4, 15.6), (24, 16.8), (27.6, 15.6), (31, 11.5), (36, 14.4), (38, 24), (36, 34), (33.6, 40.4), (24, 43), (14.4, 40.4), (12, 34), (10, 24)], True), "kawa", marumi=9, hikari=0.02)
    e.oku(sen([(24, 17), (24, 42.6)], 1.1, nameraka=False), "kawa", hira=0.06, sen=False)
    for d in (-1, 1):  # 胸と腹の、もり上がり
        e.oku(sen([(24 + d * 1.6, 27.6), (24 + d * 7, 29.4), (24 + d * 12.4, 26)], 1.1), "kawa", hira=0.1, sen=False)
        e.oku(sen([(24 + d * 2, 35), (24 + d * 6.4, 36), (24 + d * 10.6, 34)], 1.0), "kawa", hira=0.14, sen=False)
        for y in (20, 24, 32, 38):
            e.oku(maru(24 + d * (12.4 if y < 30 else 10.6), y, 0.9), "dou", hira=0.86, sen=False)
        e.oku(maru(24 + d * 9.4, 13.4, 1.9), "dou", hikari=0.1)
    e.oku(sen([(10.8, 30), (24, 32.6), (37.2, 30)], 2.6), "kuroki", hikari=0.06)
    e.oku(men([(21, 29.6), (27, 29.6), (27, 35.2), (21, 35.2)]), "dou", marumi=1.6, hikari=0.06)
    e.oku(men([(22.8, 31.4), (25.2, 31.4), (25.2, 33.4), (22.8, 33.4)]), "kuro", hira=0.2, sen=False)


@shina
def yoroi4(e):  # 鎖かたびら：細い鎖を編んだ肌着
    ami = lambda x, y: (1 if (x + (y // 2) % 2 * 2) % 4 == 0 else -1 if (x + (y // 2) % 2 * 2) % 4 == 2 else 0) if y % 2 == 0 else -1
    e.oku(men([(15.5, 10), (7, 15.4), (2.6, 26), (9.6, 30.4), (16, 21)], True), "tetsu", marumi=5, hikari=0.12, moyou=ami)
    e.oku(men([(32.5, 10), (41, 15.4), (45.4, 26), (38.4, 30.4), (32, 21)], True), "tetsu", marumi=5, hikari=0.02, moyou=ami)
    e.oku(men([(18, 7.6), (24, 9.6), (30, 7.6), (28, 15), (20, 15)]), "kuro", hira=0.14)
    e.oku(men([(14.6, 9.4), (18.6, 7.4), (21, 12.4), (24, 14), (27, 12.4), (29.4, 7.4), (33.4, 9.4), (35.4, 21), (35, 32), (37, 42), (30.4, 41), (24, 44.4), (17.6, 41), (11, 42), (13, 32), (12.6, 21)]), "tetsu", marumi=9, hikari=0.1, moyou=ami)
    e.oku(sen([(18.4, 7.6), (20.8, 12.6), (24, 14.4), (27.2, 12.6), (29.6, 7.6)], 2.2), "kawa", hikari=0.1)
    e.oku(sen([(12.8, 31), (24, 33), (35.2, 31)], 3.0), "kawa", hikari=0.02)
    e.oku(men([(21.8, 30.4), (26.2, 30.4), (26.2, 35), (21.8, 35)]), "kin", marumi=1.6, hikari=0.04)


@shina
def yoroi5(e):  # 砦の胴鎧：正規兵の、鉄の胴。下に、綿を入れた茶の胴着
    e.oku(men([(9.4, 33), (24, 36), (38.6, 33), (40.6, 45), (24, 46.6), (7.4, 45)]), "tsuchi", marumi=6, hikari=-0.12, moyou=lambda x, y: -1 if x % 5 == 0 else 0)
    e.oku(men([(18, 6), (24, 8), (30, 6), (28, 14), (20, 14)]), "tsuchi", hira=0.12)
    for d in (-1, 1):
        e.oku(men([(24 + d * 8, 8), (24 + d * 15, 7), (24 + d * 20.6, 13.4), (24 + d * 20, 21.6), (24 + d * 14, 20.6)], True), "tetsu", marumi=5, hikari=0.14 if d < 0 else 0.02)
        e.oku(sen([(24 + d * 14.4, 19), (24 + d * 20, 19.8)], 1.6), "kin", hikari=0.04)
    e.oku(men([(15, 8.6), (19, 10.4), (24, 12.4), (29, 10.4), (33, 8.6), (36.6, 17), (36, 27), (33.4, 36), (24, 39.4), (14.6, 36), (12, 27), (11.4, 17)], True), "tetsu", marumi=10, hikari=0.12)
    e.oku(sen([(24, 13), (24, 38.6)], 1.2, nameraka=False), "hagane", hira=0.84, sen=False)
    e.oku(sen([(13.4, 30.6), (24, 34), (34.6, 30.6)], 1.2), "tetsu", hira=0.16, sen=False)
    # 砦のしるし（胸壁の塔）
    e.oku(men([(18.6, 18.6), (20.8, 18.6), (20.8, 20.4), (22.8, 20.4), (22.8, 18.6), (25.2, 18.6), (25.2, 20.4), (27.2, 20.4), (27.2, 18.6), (29.4, 18.6), (29.4, 28.4), (18.6, 28.4)]), "kin", marumi=2.4, hikari=0.04)
    e.oku(men([(22.6, 28.4), (22.6, 25), (24, 23.6), (25.4, 25), (25.4, 28.4)]), "kuro", hira=0.2, sen=False)
    for x, y in ((14.4, 14), (33.6, 14), (14.6, 34), (33.4, 34)):
        e.oku(maru(x, y, 1.0), "hagane", hira=0.9, sen=False)


# ================================================================ かざり
@shina
def kazari_kai(e):  # 貝の守り：浜の子が首にさげる巻き貝
    e.oku(sen([(31, 16), (21, 18.4), (11, 15.4), (7.4, 9.4), (13, 4.0), (24, 2.8), (34.4, 4.4), (38, 9.6), (33.4, 15)], 1.8), "aka", hikari=0.08)
    m = Muki(32.5, 14.5, 128)  # 先から口へ
    e.oku(men(m((22, -9.5), (30, -10.5), (36.5, -5), (36.5, 3), (31, 9), (22, 9)), True), "kai", hikari=0.02)
    for u, r in ((21, 9.4), (14.8, 7.6), (9.4, 5.8), (5, 4.2), (1.6, 2.8)):
        e.oku(maru(*m((u, -0.4))[0], 4.6 if r > 9 else r * 0.58, r, 128), "kai", hikari=0.04, moyou=lambda x, y: -1 if (x * 2 + y) % 7 == 0 else 0)
    e.oku(men(m((24.5, -1.5), (30, -6.5), (35, -3.6), (34, 2), (28.5, 4.4)), True), "tsuchi", hikari=-0.34)  # 口
    e.oku(maru(*m((3.4, 0))[0], 1.9), "dou", hikari=0.1)


@shina
def kazari_ude(e):  # 力の腕輪：太い銅の腕輪に、赤い石
    e.oku(wa(24, 26, 15.4, 12.0, 8.4), "dou", hikari=0.0)
    e.oku(wa(24, 26, 19.0, 15.2, 1.2), "kin", hira=0.8, sen=False)
    e.oku(wa(24, 26, 11.8, 8.8, 1.2), "dou", hira=0.2, sen=False)
    e.oku(men([(5.6, 26), (9, 14.4), (17, 9.6), (24, 8.6), (31, 9.6), (39, 14.4), (42.4, 26), (34, 24), (30, 18.6), (24, 17.4), (18, 18.6), (14, 24)], True) & maru(24, 26, 19.6, 16.2), "dou", marumi=5, hikari=0.06, sen=False)
    for k in range(12):
        a = np.radians(k * 30 + 15)
        x, y = 24 + 15.4 * np.cos(a), 26 + 12.2 * np.sin(a)
        e.oku(maru(x, y, 1.7), "kin", hikari=0.06)
    e.oku(maru(24, 39, 7.0, 6.4), "kin", hikari=0.02)
    e.oku(maru(24, 39, 4.9, 4.4), "aka", hikari=0.06)
    e.oku(maru(22.4, 37.4, 1.2, 0.9), "aka", hira=0.99, sen=False)


@shina
def kazari_shio(e):  # 潮の耳飾り：1対。金の輪に、海の色の石のしずく
    for x, y in ((14.6, 0), (34, 3.4)):
        e.oku(wa(x, y + 8, 4.0, 4.4, 1.7), "kin", hikari=0.08)
        e.oku(maru(x, y + 14.4, 2.2), "kin", hikari=0.1)
        e.oku(men([(x, y + 15), (x + 3.4, y + 22), (x + 7.4, y + 30), (x + 5.4, y + 37.6), (x, y + 40), (x - 5.4, y + 37.6), (x - 7.4, y + 30), (x - 3.4, y + 22)], True), "mizu", hikari=-0.02)
        e.oku(sen([(x - 5.8, y + 31.6), (x - 2.6, y + 29.8), (x + 0.4, y + 32.0), (x + 3.2, y + 30.2), (x + 5.8, y + 31.6)], 1.2), "mizu", hira=0.97, sen=False)
        e.oku(sen([(x - 4.8, y + 35.4), (x - 1.8, y + 34.2), (x + 1.2, y + 36), (x + 4.2, y + 34.6)], 1.1), "mizu", hira=0.8, sen=False)
        e.oku(maru(x - 2.4, y + 25, 1.1, 1.7, 20), "mizu", hira=0.99, sen=False)


@shina
def kazari_ashi(e):  # 早足の足輪：編んだひもの足輪に、小さな羽と鈴
    e.oku(wa(22, 23.4, 16.0, 10.4, 5.0), "aka", hikari=0.0, moyou=lambda x, y: 1 if (x + y) % 4 == 0 else -1 if (x + y) % 4 == 2 else 0)
    for x, y, k, n in ((36.4, 22, -52, 12), (37.6, 25.6, -26, 12), (37, 29.4, 0, 11)):  # 羽
        m = Muki(x - 3, y, k)
        e.oku(men(m((0, -1.6), (n * 0.5, -3.0), (n, -0.6), (n * 0.62, 2.0), (0, 1.6)), True), "shiro", hikari=0.0)
    e.oku(maru(35.4, 27, 2.8), "kin", hikari=0.06)
    for x, y in ((15.4, 35.4), (24.4, 36.6)):
        e.oku(sen([(x, y - 3), (x, y + 1)], 1.3, nameraka=False), "aka", hikari=0.1)
        e.oku(maru(x, y + 3.6, 3.5), "kin", hikari=0.04)
        e.oku(sen([(x - 2.0, y + 4.6), (x + 2.0, y + 4.6)], 1.0, nameraka=False), "kuro", hira=0.2, sen=False)


@shina
def kazari_kaze(e):  # 疾風の羽根：アラシドリの風切り羽。灰色で、先が黒い（鳥の絵と同じ）
    m = Muki(8, 42, -50, 0.96)
    e.oku(men(m((9, 0.6), (12, 5.0), (22, 7.0), (34, 6.0), (43, 2.6), (50, -3.0), (45, -6.4), (34, -7.6), (22, -6.0), (13, -3.4)), True), "shiro", marumi=7, hikari=-0.12, moyou=lambda x, y: -1 if (x * 2 + y) % 7 == 0 else 0)
    e.oku(men(m((36, 5.4), (43, 2.6), (50, -3.0), (45, -6.4), (37, -7.4), (39.4, -1)), False), "kuro", marumi=6, hikari=0.16, sen=False)
    e.oku(sen(m((-3, 0.4), (9, 0.6), (26, 0.4), (45, -2.4)), 2.0, 0.9), "ho", hikari=0.12, sen=False)
    for u, d in ((18, 1), (29, 1), (24, -1)):  # 羽の割れ目
        e.oku(men(m((u, d * 1.4), (u + 4.4, d * 8.6), (u + 1.8, d * 8.6))), "shiro", hira=0.08, sen=False)
    e.oku(sen(m((4, -1.6), (4, 2.4)), 3.0, nameraka=False), "ai", hikari=0.1)
    e.oku(sen(m((4, 2), (1, 8), (4.4, 12)), 1.5), "ai", hikari=0.16)


@shina
def kazari_tate(e):  # 砦の盾章：盾の形の章に、砦の塔。上に、古参のひも
    for d, c in ((-1, "aka"), (1, "aka")):
        e.oku(men([(24, 3), (24 + d * 11, 3), (24 + d * 8.4, 16), (24, 16)]), c, marumi=5, hikari=0.02)
    e.oku(men([(20.4, 3), (27.6, 3), (27, 16), (21, 16)]), "ho", hikari=0.0)
    T = [(24, 12.4), (31, 14.6), (39, 14.4), (39, 27), (35.4, 37), (24, 45.6), (12.6, 37), (9, 27), (9, 14.4), (17, 14.6)]
    e.oku(men(T), "kin", marumi=3, hikari=0.04)
    e.oku(men([(24 + (x - 24) * 0.78, 28 + (y - 28) * 0.78) for x, y in T]), "tetsu", marumi=6, hikari=0.06)
    e.oku(men([(17.4, 21), (20, 21), (20, 23.2), (22.6, 23.2), (22.6, 21), (25.4, 21), (25.4, 23.2), (28, 23.2), (28, 21), (30.6, 21), (30.6, 33.4), (17.4, 33.4)]), "kin", marumi=2.4, hikari=0.1)
    e.oku(men([(22.4, 33.4), (22.4, 29), (24, 27.4), (25.6, 29), (25.6, 33.4)]), "kuro", hira=0.2, sen=False)


# ================================================================ どうぐ
@shina
def hoshiuo(e):  # 干し魚：わらで尾をくくって、つるして干した魚
    m = Muki(8.5, 36.5, -38)
    e.oku(men(m((31.5, -1.6), (41, -8.4), (39.4, -0.4), (42, 7.4), (31.5, 2.4)), False), "hoshi", hikari=-0.02, moyou=lambda x, y: -1 if (x + 2 * y) % 4 == 0 else 0)
    e.oku(men(m((8, -7.0), (14, -10.6), (23, -8.4), (21, -4)), True), "hoshi", hikari=-0.14)  # 背びれ
    e.oku(men(m((14, 6), (20, 10.6), (23, 6)), True), "hoshi", hikari=-0.18)
    e.oku(men(m((-2.6, 0.6), (3, -5.0), (12, -8.0), (22, -6.2), (33, -1.8), (33, 2.2), (22, 5.8), (12, 7.4), (3, 5.2)), True), "sakana", hikari=0.02)
    e.oku(men(m((2, 3.6), (12, 4.2), (24, 3.4), (30, 1.6), (22, 5.8), (12, 7.4), (4, 5.6)), True), "hoshi", hikari=0.22, sen=False)  # 腹
    e.oku(sen(m((7.2, -5.6), (9.0, 0), (6.8, 5.2)), 1.1), "sakana", hira=0.12, sen=False)  # えら
    for u in (14, 19, 24):
        e.oku(sen(m((u, -3.8), (u + 1.8, -0.2), (u, 2.8)), 0.9), "sakana", hira=0.3, sen=False)
    e.oku(maru(*m((3.4, -1.0))[0], 1.9), "shiro", hira=0.72, sen=False)
    e.oku(maru(*m((3.2, -1.0))[0], 0.95), "kuro", hira=0.0, sen=False)
    e.oku(sen(m((31.8, -3.0), (32.4, 3.2)), 3.0, nameraka=False), "asa", hikari=0.1, moyou=lambda x, y: -1 if (x - y) % 3 == 0 else 0)
    e.oku(sen(m((32, -2.6), (30, -9), (35, -13.5)), 1.5), "asa", hikari=0.12)


@shina
def yakiuo(e):  # 焼き魚の包み：焼いた魚を、竹の皮で包んで、ひもでくくる
    m = Muki(4.5, 33, -24)
    e.oku(men(m((34, -1.4), (43.5, -6.6), (41.8, 0), (43.5, 6.0), (34, 2.4)), False), "yaki", hikari=0.0)
    e.oku(men(m((1.4, 0.6), (6, -5.6), (15, -8.4), (28, -5.4), (36, -1.4), (36, 2.0), (28, 5.6), (15, 8.0), (6, 5.4)), True), "yaki", hikari=0.06)
    e.oku(maru(*m((7, -1.4))[0], 1.5), "shiro", hira=0.7, sen=False)
    e.oku(sen(m((3.0, 2.0), (6, 2.2)), 0.9, nameraka=False), "yaki", hira=0.08, sen=False)
    e.oku(men(m((11, -10.2), (20, -11.4), (31, -9.0), (32.4, 0), (30.4, 9.4), (20, 11.0), (11.6, 9.6), (9.4, 0)), True), "kami", marumi=6, hikari=-0.02, moyou=lambda x, y: -1 if (y * 2 - x) % 9 == 0 else 0)
    e.oku(men(m((11, -10.2), (20, -11.4), (26, -10.2), (16.5, 9.8), (11.6, 9.6), (9.4, 0)), True), "kami", marumi=6, hikari=0.10, moyou=lambda x, y: -1 if (y * 2 - x) % 9 == 0 else 0)
    for u in (15.6, 26.4):
        e.oku(sen(m((u, -10.8), (u + 1.2, 0), (u, 10.4)), 1.7), "aka", hikari=0.04)
    e.oku(sen(m((15.8, -2), (12.6, -6.2)), 1.5), "aka", hikari=0.12)
    e.oku(sen(m((15.8, -2), (20.4, -5.6)), 1.5), "aka", hikari=0.12)
    e.oku(maru(*m((16.2, -1.6))[0], 1.7), "aka", hikari=0.14)


@shina
def shioame(e):  # 潮飴：塩をまぶした、青くすきとおる飴。紙に3つ
    e.oku(men([(3, 30), (21, 22), (45, 27.5), (31, 43.5)]), "kami", marumi=14, hikari=0.0)
    e.oku(men([(3, 30), (31, 43.5), (30, 45.6), (3, 32.4)]), "kami", hira=0.2, sen=False)
    e.oku(men([(31, 43.5), (45, 27.5), (45, 30), (30, 45.6)]), "kami", hira=0.34, sen=False)
    for x, y, r in ((17.4, 26.6, 8.0), (31.4, 29.0, 7.6), (24.8, 14.6, 8.4)):
        e.oku(maru(x, y, r), "ame", hikari=-0.06)
        e.oku(maru(x + r * 0.28, y + r * 0.38, r * 0.42, r * 0.3, -40), "ame", hira=0.72, sen=False)  # 中を通った光
        e.oku(maru(x - r * 0.36, y - r * 0.42, r * 0.2, r * 0.15, -40), "ame", hira=0.99, sen=False)
        for i, (dx, dy) in enumerate(((-0.62, 0.2), (0.1, -0.72), (0.62, -0.12), (-0.1, 0.12), (0.02, 0.78))):
            e.oku(maru(x + dx * r, y + dy * r, 0.62), "ame", hira=0.99, sen=False)


@shina
def kitsuke(e):  # 気つけ草：においの強い葉を束ねて、くくった物
    kuki = [((23, 33), (17, 20), (8, 13)), ((24, 33), (24, 18), (23, 5)), ((25, 33), (31, 20), (40, 12))]
    for P in kuki:
        e.oku(sen(P, 2.0, 1.4), "kusa", hikari=0.02)
    ha = lambda x, y, k, n, w, h=0.0: (
        e.oku(men(Muki(x, y, k)((0, 0), (n * 0.3, -w), (n * 0.7, -w * 0.72), (n, 0), (n * 0.7, w * 0.72), (n * 0.3, w)), True), "kusa", hikari=h),
        e.oku(sen(Muki(x, y, k)((1, 0), (n * 0.86, 0)), 0.8, nameraka=False), "kusa", hira=0.86, sen=False),
    )
    ha(19, 25, 176, 15, 4.4, -0.08)
    ha(29, 25, 4, 15, 4.4, -0.1)
    ha(14.5, 17.5, 208, 13, 4.6, 0.02)
    ha(33.5, 17.5, -28, 13, 4.6, -0.02)
    ha(17.4, 21.5, 246, 15, 4.6, 0.04)
    ha(30.4, 21.5, -66, 15, 4.6, 0.0)
    ha(24, 21, -92, 18, 5.4, 0.08)
    for a, b in (((20, 33), (17.4, 44.4)), ((24, 33), (23.4, 45.4)), ((28, 33), (30.6, 44))):
        e.oku(sen((a, b), 3.0, 2.2, False), "kusa", hikari=-0.04)
    e.oku(sen([(18.6, 33.4), (24, 34.8), (29.6, 33.2)], 4.0), "asa", hikari=0.08, moyou=lambda x, y: -1 if (x + y) % 3 == 0 else 0)
    e.oku(sen([(27.6, 34.4), (34.4, 39.4)], 1.6), "asa", hikari=0.1)


def hibana(e, x, y, r):
    for i, k in enumerate(range(0, 360, 45)):
        q = r if i % 2 == 0 else r * 0.62
        e.oku(men(Muki(x, y, k + 12)((0, -r * 0.26), (q, 0), (0, r * 0.26))), "honoo", hira=0.5, sen=False)
    e.oku(maru(x, y, r * 0.44), "honoo", hira=0.7, sen=False)
    e.oku(maru(x, y, r * 0.24), "honoo", hira=0.95, sen=False)


@shina
def kayaku(e):  # 火薬玉：黒い玉に、導火線
    e.oku(maru(21.5, 29, 15.4), "kuro", hikari=0.0)
    e.oku(sen([(7.4, 24.6), (15, 33.6), (27, 38.6), (35, 36.4)], 2.6), "asa", hikari=-0.06, moyou=lambda x, y: -1 if (x - y) % 3 == 0 else 0)
    e.oku(sen([(30.6, 17), (34.4, 26), (32.4, 38)], 2.6), "asa", hikari=-0.14, moyou=lambda x, y: -1 if (x + y) % 3 == 0 else 0)
    e.oku(maru(15.2, 21.4, 3.0, 1.9, -42), "kuro", hira=0.99, sen=False)
    e.oku(men(Muki(30.4, 18.4, -52)((-1.6, -4.4), (3.0, -3.8), (3.0, 3.8), (-1.6, 4.4))), "tetsu", hikari=0.06)
    e.oku(sen([(32.4, 15.4), (35, 9.6), (40.4, 10.4)], 1.9), "asa", hikari=0.1, moyou=lambda x, y: -1 if (x + y) % 2 else 0)
    hibana(e, 41, 9.6, 5.4)


@shina
def kemuri(e):  # 煙玉：紙で包んで、上をねじった玉。すき間から煙
    for x, y, r in ((33, 9.4, 5.2), (39.6, 13.4, 3.8), (38, 5.8, 3.4)):
        e.oku(maru(x, y, r), "shiro", hikari=-0.06, sen=False)
    e.oku(men([(18.4, 17.4), (14.4, 7.4), (20.6, 10.4), (24, 4.6), (26.4, 11), (32.4, 9.4), (28.4, 17.6)]), "kami", marumi=4, hikari=0.02)
    e.oku(maru(23, 30.4, 14.6, 14.0), "kami", hikari=-0.04)
    for P in (((22.4, 18), (13.4, 25), (11.4, 37)), ((23, 18), (21, 29), (22, 43.6)), ((24.4, 18), (32.6, 26), (33.6, 38))):
        e.oku(sen(P, 0.9), "kami", hira=0.3, sen=False)
    e.oku(sen([(16.8, 17.6), (23.2, 19.2), (29.8, 17.6)], 3.0), "murasaki", hikari=0.1)
    e.oku(wa(23.2, 32, 5.2, 5.2, 1.5), "murasaki", hira=0.4, sen=False)
    e.oku(sen([(20.2, 32.4), (22, 30.4), (24.2, 33.4), (26.4, 31.4)], 1.3), "murasaki", hira=0.4, sen=False)


def owan(e, cx, y, rx, h, mat, hikari=0.0, asi=True):
    """わん。y＝口の高さ"""
    ry = rx * 0.32
    e.oku(men([(cx - rx, y), (cx - rx * 0.86, y + h * 0.5), (cx - rx * 0.5, y + h * 0.88), (cx, y + h), (cx + rx * 0.5, y + h * 0.88), (cx + rx * 0.86, y + h * 0.5), (cx + rx, y)]), mat, marumi=rx * 0.7, hikari=hikari)
    if asi:
        e.oku(men([(cx - rx * 0.42, y + h * 0.9), (cx + rx * 0.42, y + h * 0.9), (cx + rx * 0.46, y + h + 2.6), (cx - rx * 0.46, y + h + 2.6)]), mat, hikari=hikari - 0.1)
    e.oku(maru(cx, y, rx, ry), mat, hira=0.86)
    e.oku(maru(cx, y + 0.4, rx - 1.8, ry - 1.4), mat, hira=0.1, sen=False)


def yuge(e, P, w=1.7):
    for q in P:
        e.oku(sen(q, w * 0.6, w), "shiro", hira=0.86)


@shina
def tairyo(e):  # 大漁めし：どんぶりの飯に、焼いた切り身・えび・いくら
    owan(e, 24, 24, 21, 17, "ai", 0.06)
    for x in (9, 16.4, 24, 31.6, 39):  # わんの、波の模様
        e.oku(sen([(x - 3.6, 33.4 - abs(x - 24) * 0.12), (x, 31.4 - abs(x - 24) * 0.12), (x + 3.6, 33.4 - abs(x - 24) * 0.12)], 1.1), "shiro", hira=0.8, sen=False)
    e.oku(maru(24, 19.4, 17.4, 9.4), "kome", hikari=-0.04)
    m = Muki(6.4, 17.6, -14)  # 焼いた切り身
    e.oku(men(m((3, -4), (17, -6.4), (20, -1.4), (17, 4.4), (4, 3.4)), True), "yaki", marumi=4, hikari=0.08)
    for u in (6.6, 10.8, 15):
        e.oku(sen(m((u, -4), (u + 2.2, 3)), 1.2, nameraka=False), "yaki", hira=0.16, sen=False)
    P = [(28, 20.4), (27.4, 12), (32.4, 6.4), (39.4, 9), (41, 15)]  # えび
    e.oku(sen(P, 7.0, 3.6), "aka", hikari=0.14, moyou=lambda x, y: 1 if (x + y) % 4 == 0 else 0)
    for x, y, k in ((42.4, 18.4, 80), (43.6, 17.4, 40)):
        e.oku(men(Muki(41, 15, k)((0, -1.4), (6, -2.6), (6.4, 1.4), (0, 1.4))), "aka", hikari=0.06)
    for x, y in ((21.4, 22.4), (24.6, 24.2), (18.4, 24.6), (21.6, 26.4), (25.6, 20.4)):  # いくら
        e.oku(maru(x, y, 1.9), "honoo", hikari=-0.24)
    e.oku(men(Muki(33.4, 24.6, -30)((-4, 0), (0, -2.6), (5.6, 0), (0, 2.6)), True), "kusa", hikari=0.06)


def nabe(e, mat, hikari, naka):
    """両手の鍋。naka＝中の具を描く"""
    for d in (-1, 1):
        e.oku(wa(24 + d * 19.2, 26.4, 3.0, 3.4, 2.2), mat, hikari=hikari)
    e.oku(men([(5, 23), (6.2, 33), (12.6, 41.4), (24, 43.4), (35.4, 41.4), (41.8, 33), (43, 23)], False), mat, marumi=12, hikari=hikari)
    e.oku(maru(24, 23, 19, 7.0), mat, hira=0.62)
    e.oku(maru(24, 23.2, 16.8, 5.4), "mitsu", hira=0.3, sen=False)
    naka()


@shina
def hamanabe(e):  # 浜鍋：土鍋に、はまぐり・えび・青菜
    yuge(e, [[(15, 12), (12.4, 7.4), (15.8, 2.6)], [(31, 11), (34, 6.6), (30.8, 1.8)]])

    def naka():
        for x, y, k in ((14, 20.4, -8), (33.4, 19.6, 10)):  # はまぐり
            for d, h in ((1, -0.1), (-1, 0.1)):
                m = Muki(x, y, k + (0 if d < 0 else 24))
                e.oku(men(m((-6.4, 1.4), (-4.4, -3.6), (0, -5.6), (4.4, -3.6), (6.4, 1.4), (0, 3.0)), True), "kai", marumi=4, hikari=h, moyou=lambda x, y: -1 if x % 3 == 0 else 0)
        e.oku(men(Muki(24, 22, 6)((-7, 0), (-3, -3.4), (3, -2.8), (7, 0), (2, 2.4), (-3, 2.0)), True), "kusa", hikari=0.06)
        e.oku(sen([(18.4, 24.6), (21.4, 22.6), (26, 25), (29, 23)], 2.4), "midori", hikari=0.12)
        e.oku(sen([(22, 17.4), (25.6, 14.6), (28.4, 17.4)], 3.4, 2.2), "aka", hikari=0.16)

    nabe(e, "tsuchi", 0.02, naka)
    e.oku(sen([(6.4, 30.4), (24, 36.0), (41.6, 30.4)], 1.4), "tsuchi", hira=0.82, sen=False)


@shina
def iwainabe(e):  # 祝い鍋：朱の大鍋に、まるごとの鯛。金の輪かざり
    yuge(e, [[(8.4, 12), (6, 7.6), (9, 3)], [(40, 12), (42.6, 7.4), (39.4, 2.8)]])

    def naka():
        m = Muki(10.4, 20.6, -8)
        e.oku(men(m((22, -1.4), (30, -9.4), (30.6, -1), (31.4, 5), (22, 3)), False), "aka", hikari=0.08)
        e.oku(men(m((7, -6.4), (12, -11.6), (19, -8.4), (18, -4)), True), "aka", hikari=-0.04)
        e.oku(men(m((-3, 1), (1.6, -5.4), (9.4, -8.4), (18, -5.4), (25, -0.6), (25, 2.6), (12, 5.4), (1, 4.6)), True), "aka", marumi=6, hikari=0.16)
        e.oku(men(m((-1, 3), (12, 3.6), (22, 2.2), (12, 5.6), (1, 4.8)), True), "shiroki", hira=0.8, sen=False)
        e.oku(maru(*m((2.4, -1.4))[0], 1.9), "shiro", hira=0.9, sen=False)
        e.oku(maru(*m((2.4, -1.4))[0], 0.95), "kuro", hira=0.0, sen=False)
        for u in (10, 14, 18):
            e.oku(sen(m((u, -4.4), (u + 1.4, -1), (u, 2)), 0.9), "aka", hira=0.2, sen=False)
        e.oku(men(Muki(35.4, 24.4, -14)((-5, 0), (0, -2.8), (5.4, 0), (0, 2.4)), True), "kusa", hikari=0.08)
        e.oku(maru(15.4, 26.4, 2.7, 1.8), "honoo", hira=0.62)
        e.oku(maru(28, 27, 2.7, 1.8), "honoo", hira=0.62)

    nabe(e, "aka", -0.04, naka)
    e.oku(sen([(5.4, 28.4), (24, 33.8), (42.6, 28.4)], 2.4), "kin", hikari=0.08)
    e.oku(maru(24, 34.4, 3.4), "kin", hikari=0.1)


@shina
def mitsuame(e):  # 蜜飴：棒に巻き取った、金色の蜜の飴。蜜がたれる
    m = Muki(10, 45.4, -57)
    e.oku(men(m((0, -1.4), (26, -1.4), (26, 1.4), (0, 1.4))), "shiroki", hikari=0.0)
    e.oku(men([(25.6, 31), (30, 30.4), (29.4, 37), (27.8, 40.4), (26.4, 37)], True), "mitsu", hikari=0.0)  # たれる蜜
    e.oku(men(m((17, -5.4), (24, -12.4), (35, -13.4), (45, -8), (49, 0), (45, 8), (35, 13.4), (24, 12.4), (17, 5.4), (14.6, 0)), True), "mitsu", hikari=-0.04)
    for a, b in ((19, 27), (26, 35), (33.4, 43)):  # 巻いた筋
        e.oku(sen(m((a, -12.8 if a > 20 else -7.6), ((a + b) / 2 + 2.4, -2), (b, 12.6 if b < 42 else 9)), 1.3), "mitsu", hira=0.36, sen=False)
        e.oku(sen(m((a + 1.8, -12.0 if a > 20 else -7), ((a + b) / 2 + 4.2, -2), (b + 1.6, 11.6 if b < 42 else 8)), 0.9), "mitsu", hira=0.86, sen=False)
    e.oku(maru(*m((38, -7.2))[0], 3.2, 1.8, 10), "mitsu", hira=0.99, sen=False)


def bin_(e, cx, mizu, hikari=0.0, naka=None, sen_=None):
    """薬びん。mizu＝中の水の色"""
    e.oku(men([(cx - 4.6, 3), (cx + 4.6, 3), (cx + 4.0, 10), (cx - 4.0, 10)]), "ki", hikari=0.06)
    e.oku(men([(cx - 4.4, 9), (cx + 4.4, 9), (cx + 4.4, 16), (cx + 12, 22), (cx + 15, 31), (cx + 12.4, 40.6), (cx + 6, 45), (cx - 6, 45), (cx - 12.4, 40.6), (cx - 15, 31), (cx - 12, 22), (cx - 4.4, 16)]), "ame", marumi=8, hikari=0.0)
    e.oku(men([(cx - 12.8, 27), (cx - 6, 25.4), (cx, 27.4), (cx + 6, 25.4), (cx + 12.8, 27), (cx + 13, 32), (cx + 10.8, 39.4), (cx + 5.2, 43), (cx - 5.2, 43), (cx - 10.8, 39.4), (cx - 13, 32)]), mizu, marumi=8, hikari=hikari, sen=False)
    e.oku(sen([(cx - 6.4, 9.6), (cx + 6.4, 9.6)], 2.6, nameraka=False), "ame", hikari=0.06)
    if naka:
        naka()
    e.oku(sen([(cx - 10.4, 24), (cx - 12, 30), (cx - 10.8, 35)], 1.9), "shiro", hira=0.99, sen=False)


@shina
def tsukishizuku(e):  # 月の雫：小びんの中で、月の光のしずくが光る
    def naka():
        e.oku(men([(24, 21), (27.4, 28), (30.4, 33.4), (28.4, 38.6), (24, 40.4), (19.6, 38.6), (17.6, 33.4), (20.6, 28)], True), "tsuki", hikari=0.14, sen=False)
        e.oku(maru(24.4, 33.6, 4.2) & ~maru(26.8, 32.2, 3.7), "mitsu", hira=0.86, sen=False)

    bin_(e, 24, "ai", 0.0, naka)
    for x, y, r in ((7.4, 14, 1.0), (41, 12, 1.2), (43.4, 22, 0.8), (6, 40, 0.9)):
        e.oku(men([(x, y - 3.4 * r), (x + r, y - r), (x + 3.4 * r, y), (x + r, y + r), (x, y + 3.4 * r), (x - r, y + r), (x - 3.4 * r, y), (x - r, y - r)]), "tsuki", hira=0.8, sen=False)


@shina
def kitsukezake(e):  # 気つけ酒：赤いひもの、ひょうたん
    e.oku(maru(24, 33, 13.4, 12.6), "mitsu", hikari=-0.2)
    e.oku(maru(24, 15.6, 8.4, 7.8), "mitsu", hikari=-0.2)
    e.oku(men([(18.4, 19), (29.6, 19), (31, 25.6), (17, 25.6)]), "mitsu", marumi=6, hikari=-0.2, sen=False)
    e.oku(men([(21.4, 4.4), (26.6, 4.4), (26.4, 10), (21.6, 10)]), "ki", hikari=0.06)
    e.oku(sen([(16.4, 21.6), (24, 23.6), (31.6, 21.6)], 3.4), "aka", hikari=0.08)
    e.oku(sen([(29, 22.6), (36, 24), (39.4, 30)], 1.9, 1.4), "aka", hikari=0.12)
    e.oku(sen([(29, 23), (33, 28), (34, 34.4)], 1.9, 1.4), "aka", hikari=0.04)
    e.oku(maru(39.6, 32, 2.4, 3.0), "aka", hikari=0.1)
    e.oku(maru(34.4, 36.4, 2.4, 3.0), "aka", hikari=0.06)
    e.oku(men([(18.4, 28.4), (28.4, 28.4), (28.4, 39), (18.4, 39)]), "kami", marumi=4, hikari=0.04)
    e.oku(maru(23.4, 33.6, 2.7), "aka", hira=0.5, sen=False)
    e.oku(maru(20.4, 12.6, 1.5, 2.2, 24), "mitsu", hira=0.98, sen=False)


@shina
def okayaku(e):  # 大火薬玉：鉄の帯をかけた、ひとまわり大きな玉。導火線は3本
    e.oku(maru(23, 28.4, 18.4), "kuro", hikari=0.0)
    e.oku(maru(15.4, 19.6, 3.4, 2.2, -42), "kuro", hira=0.99, sen=False)
    e.oku(sen([(5.4, 26), (13, 33.4), (25, 36.6), (40.4, 31)], 4.6), "aka", hikari=0.0)
    e.oku(sen([(5.8, 24), (13.4, 31.4), (25.2, 34.4), (40.4, 28.8)], 1.0), "kin", hira=0.7, sen=False)
    e.oku(sen([(5.8, 28.4), (13, 35.8), (25, 39.0), (39.6, 33.4)], 1.0), "kin", hira=0.6, sen=False)
    e.oku(maru(23.6, 36.0, 5.4), "kin", hikari=0.04)
    e.oku(maru(23.6, 36.0, 3.6), "kami", hira=0.86, sen=False)
    e.oku(men([(23.6, 33.4), (24.8, 35.4), (26.4, 37), (24.8, 37.8), (23.6, 39), (22.2, 37.8), (20.8, 37), (22.4, 35.4)]), "honoo", hira=0.16, sen=False)
    e.oku(men(Muki(32.4, 14.6, -52)((-2, -5.4), (3.4, -4.6), (3.4, 4.6), (-2, 5.4))), "tetsu", hikari=0.1)
    for P in ([(34.0, 11.6), (34, 6), (31, 3.6)], [(35, 12.2), (38.4, 7.4), (43, 5.4)], [(36, 13.4), (41, 13), (44.4, 15.4)]):
        e.oku(sen(P, 1.7), "asa", hikari=0.12)
    for x, y in ((30.6, 3.8), (43.4, 5.4), (44, 15.8)):
        hibana(e, x, y, 3.8)


@shina
def chikaramizu(e):  # 力水：竹のひしゃくにくんだ、清めの水
    e.oku(sen([(27, 27), (44.6, 7.4)], 3.0, nameraka=False), "shiroki", hikari=-0.02)
    for u in (0.36, 0.72):
        x, y = 27 + 17.6 * u, 27 - 19.6 * u
        e.oku(sen([(x - 1.4, y - 1.2), (x + 1.4, y + 1.2)], 1.2, nameraka=False), "ki", hira=0.3, sen=False)
    e.oku(men([(4, 24), (33, 24), (31.4, 42), (18.4, 45), (5.6, 42)]), "shiroki", marumi=9, hikari=-0.06, moyou=lambda x, y: -1 if x % 7 == 0 else 0)
    e.oku(sen([(5, 37.6), (18.4, 40.6), (32, 37.6)], 2.2), "ki", hikari=0.02)
    e.oku(maru(18.5, 24, 14.6, 4.9), "shiroki", hira=0.86)
    e.oku(maru(18.5, 24.2, 12.6, 3.5), "mizu", hira=0.62, sen=False)
    e.oku(sen([(9.4, 24.4), (14, 23.2), (18, 24.8), (23, 23.4)], 1.1), "mizu", hira=0.97, sen=False)
    for x, y, r in ((12, 12, 3.0), (20.4, 6.4, 3.6), (26.4, 14.4, 2.4)):  # はねる水
        e.oku(men([(x, y - 1.7 * r), (x + 0.9 * r, y), (x + 0.7 * r, y + r), (x, y + 1.3 * r), (x - 0.7 * r, y + r), (x - 0.9 * r, y)], True), "mizu", hikari=0.12)


@shina
def hayashio(e):  # 早潮の薬：びんの中で、潮が渦を巻く
    def naka():
        e.oku(sen([(14, 36), (21, 40.6), (31, 38), (34, 31.4), (28.6, 27.6), (21.4, 29.4), (20.4, 34), (24.6, 35.6), (27.6, 33)], 2.2, 1.4), "aomidori", hira=0.97, sen=False)
        e.oku(sen([(13, 31), (16.4, 28.4)], 1.3, nameraka=False), "aomidori", hira=0.8, sen=False)

    bin_(e, 24, "aomidori", 0.0, naka)


def happa(e, x, y, k, n=9, w=3.4):
    m = Muki(x, y, k)
    e.oku(men(m((0, 0), (n * 0.34, -w), (n, 0), (n * 0.4, w * 0.8)), True), "kusa", hikari=0.06)
    e.oku(sen(m((1, 0), (n * 0.8, 0)), 0.8, nameraka=False), "kusa", hira=0.9, sen=False)


@shina
def mi_inochi(e):  # 命の実：心の臓の形をした、赤い実
    e.oku(sen([(24, 13), (25, 7), (29, 3.4)], 2.4), "ki", hikari=0.04)
    happa(e, 26, 9, -160, 15, 4.6)
    e.oku(men([(24, 45), (12, 35.4), (6.4, 25), (8.4, 15.4), (16, 11.4), (24, 15.8), (32, 11.4), (39.6, 15.4), (41.6, 25), (36, 35.4)], True), "aka", hikari=0.04)
    e.oku(maru(15, 18.6, 3.6, 2.4, -36), "aka", hira=0.99, sen=False)
    e.oku(maru(12, 24.4, 1.1, 1.6), "aka", hira=0.9, sen=False)


@shina
def mi_chikara(e):  # 力の実：こぶしのように、ふしくれだった、だいだいの実
    e.oku(sen([(24, 13), (22.6, 6.4), (18, 3.4)], 2.8), "ki", hikari=0.04)
    happa(e, 23, 9, -20, 16, 4.8)
    for x, y, r in ((13.4, 24, 9.4), (34.6, 24, 9.4), (16.4, 34.6, 9.6), (31.6, 34.6, 9.6), (24, 20.4, 9.6)):
        e.oku(maru(x, y, r), "mitsu", marumi=9, hikari=-0.18)
    e.oku(maru(24, 30, 11.4), "mitsu", hikari=-0.1)
    e.oku(maru(19.4, 24.6, 3.4, 2.2, -36), "mitsu", hira=0.99, sen=False)
    for x, y in ((13, 30), (30, 38), (35, 29), (21, 39.4)):
        e.oku(maru(x, y, 0.9), "mitsu", hira=0.3, sen=False)


@shina
def mi_mamori(e):  # 守りの実：かたい殻のある、どんぐりのような木の実
    e.oku(sen([(24, 9), (25.4, 5), (29.4, 3)], 3.0), "ki", hikari=0.02)
    e.oku(men([(9.4, 19), (12, 32), (18.4, 41), (24, 46), (29.6, 41), (36, 32), (38.6, 19)], True), "aomidori", hikari=0.02)
    e.oku(sen([(16, 22), (18, 32), (23, 41)], 1.1), "aomidori", hira=0.24, sen=False)
    e.oku(sen([(32, 22), (30.4, 32), (25, 41)], 1.1), "aomidori", hira=0.14, sen=False)
    e.oku(maru(15.4, 26, 1.7, 4.2, -8), "aomidori", hira=0.98, sen=False)
    e.oku(men([(5.4, 19.4), (8, 12.4), (16, 8), (24, 7), (32, 8), (40, 12.4), (42.6, 19.4), (34, 23), (24, 24), (14, 23)], True), "ki", marumi=7, hikari=0.02, moyou=lambda x, y: -1 if (x + y) % 4 == 0 or (x - y) % 4 == 0 else 0)


@shina
def mi_hayate(e):  # 疾風の実：かえでの種のように、羽の付いた実
    for d in (-1, 1):
        P = [(24, 14), (24 + d * 9, 10.4), (24 + d * 18, 16), (24 + d * 21.4, 27), (24 + d * 16.4, 34), (24 + d * 11, 26), (24 + d * 4, 21)]
        e.oku(men(P, True), "kusa", marumi=6, hikari=0.16 if d < 0 else 0.06)
        for a, b in (((8, 13.6), (17.6, 21)), ((7, 16), (17, 27)), ((5.4, 17), (14.6, 29))):
            e.oku(sen([(24 + d * a[0], a[1]), (24 + d * b[0], b[1])], 0.9, nameraka=False), "midori", hira=0.62, sen=False)
    e.oku(sen([(24, 12), (24, 4)], 2.2, 1.6, False), "ki", hikari=0.06)
    for d in (-1, 1):
        e.oku(maru(24 + d * 3.8, 18.4, 5.4, 6.0), "midori", hikari=0.12)
    e.oku(maru(18.6, 16, 1.3), "midori", hira=0.98, sen=False)
    for P in ([(8, 40), (17, 42.4), (24, 39.4)], [(24, 44.6), (32, 42), (40, 43.4)]):  # 風
        e.oku(sen(P, 1.0, 1.7), "tsuki", hira=0.8, sen=False)


@shina
def himo(e):  # 舫い紐：青い藻を縒った紐。たばねて、まん中をくくる
    nawame = lambda x, y: 1 if (x + y) % 5 == 0 else -1 if (x + y) % 5 == 3 else 0
    for i, (ry, dy) in enumerate(((15.4, -3.2), (15.4, 0), (15.4, 3.2))):
        e.oku(wa(24, 24 + dy * 0.7, 17.4 - i * 0.6, ry * 0.86, 3.6, -18), "ai", hikari=0.06 - i * 0.02, moyou=nawame)
    e.oku(sen([(14, 38), (9, 43.4), (3.4, 42)], 3.2, 2.4), "ai", hikari=0.14, moyou=nawame)
    e.oku(sen([(33.6, 35.6), (40, 40.4), (45.4, 38)], 3.2, 2.4), "ai", hikari=0.06, moyou=nawame)
    for u in (0, 2.9, 5.8):
        e.oku(sen([(17.4 + u, 28.4 + u * 0.3), (15.6 + u, 42.4 + u * 0.1)], 3.0, nameraka=False), "aomidori", hikari=0.12)


# ================================================================ 結び玉
def tama(e, mat, hikari=0.0, moyou=None):
    """穴に紐を通した、丸い玉"""
    e.oku(sen([(3, 40), (10, 37), (16, 32)], 3.0), "ai", hikari=0.04, moyou=maki(1))
    e.oku(sen([(45, 8), (38, 11), (32, 16)], 3.0), "ai", hikari=0.12, moyou=maki(1))
    e.oku(maru(24, 24, 16.6), mat, hikari=hikari, moyou=moyou)
    e.oku(maru(35.2, 13.6, 3.4, 2.4, 45), mat, hira=0.08)
    e.oku(sen([(45, 8), (39, 10.8), (35, 13.8)], 2.8), "ai", hikari=0.14, moyou=maki(1), sen=False)


def tsuya(e, mat):
    e.oku(maru(16.4, 16.6, 3.6, 2.3, -45), mat, hira=0.99, sen=False)
    e.oku(maru(13, 22.4, 1.0, 1.5), mat, hira=0.99, sen=False)


NAKA = lambda: maru(24, 24, 15.4)
hori = lambda e, P, w, mat, hira, **o: e.oku(sen(P, w, **o) & NAKA(), mat, hira=hira, sen=False)


@shina
def tama_kai(e):  # 貝の玉：貝の色の玉に、ほたて貝の形
    tama(e, "tsuchi", 0.06)
    f = lambda r, k: (24 + r * np.cos(np.radians(k)), 34 + r * np.sin(np.radians(k)))
    e.oku(men([(20.6, 35.6), (27.4, 35.6), (28.4, 32.4), (19.6, 32.4)]), "kai", hira=0.62)
    e.oku(men([(24, 34.4)] + [f(19.4 if i % 2 else 18.0, -158 + i * 13.6) for i in range(11)]), "kai", marumi=9, hikari=0.1)
    for k in (-134, -112, -90, -68, -46):
        e.oku(sen([(24, 33), f(16.8, k)], 1.0, nameraka=False), "kai", hira=0.2, sen=False)
    e.oku(maru(12.6, 21, 1.3, 2.0, 30), "tsuchi", hira=0.98, sen=False)


@shina
def tama_kugi(e):  # 船釘の玉：鉄の玉に、四角い釘の頭
    tama(e, "tetsu", 0.04)
    e.oku(men([(24, 15), (33, 24), (24, 33), (15, 24)]), "tetsu", marumi=5, hikari=0.18)
    e.oku(sen([(20, 24), (28, 24)], 1.3, nameraka=False), "kuro", hira=0.1, sen=False)
    e.oku(sen([(24, 20), (24, 28)], 1.3, nameraka=False), "kuro", hira=0.1, sen=False)
    tsuya(e, "tetsu")


@shina
def tama_issen(e):  # 一閃の玉：赤い玉を、ひとすじの白い光が切る
    tama(e, "aka", 0.0)
    e.oku(men([(8.6, 35), (22, 22.4), (38.6, 10.6), (26, 25.6)]), "shiro", hira=0.97, sen=False)
    e.oku(men([(20, 38.4), (28, 30), (37, 24), (29.4, 32.4)]) & NAKA(), "aka", hira=0.84, sen=False)
    tsuya(e, "aka")


@shina
def tama_fue(e):  # 笛の玉：若竹の色に、笛
    tama(e, "kusa", 0.0)
    e.oku(sen([(13, 33.4), (35, 17.4)], 6.0, nameraka=False), "shiroki", hikari=0.02)
    for u in (0.3, 0.46, 0.62, 0.78):
        e.oku(maru(13 + 22 * u, 33.4 - 16 * u, 1.1), "kuro", hira=0.1, sen=False)
    e.oku(sen([(14.6, 30), (17, 34.4)], 1.5, nameraka=False), "aka", hira=0.5, sen=False)
    tsuya(e, "kusa")


@shina
def tama_suzu(e):  # 鈴の玉：鈴のように、口のあいた金の玉
    tama(e, "kin", -0.04)
    hori(e, [(8, 23.4), (24, 28), (40, 23.4)], 1.5, "kin", 0.12)
    hori(e, [(8, 20.6), (24, 25.2), (40, 20.6)], 1.0, "kin", 0.9)
    hori(e, [(24, 31), (24, 39)], 2.8, "kuro", 0.1, nameraka=False)
    e.oku(maru(24, 31, 2.7), "kuro", hira=0.1, sen=False)
    tsuya(e, "kin")


@shina
def tama_yuno(e):  # 湯の花の玉：白くにごった湯の色に、湯気
    tama(e, "hoshi", 0.2)
    for x, d in ((17, 0), (24, -2.4), (31, 0)):
        hori(e, [(x, 33 + d), (x - 3, 28 + d), (x + 2.6, 23 + d), (x - 0.6, 17.4 + d)], 2.4, "shiro", 0.97)
    hori(e, [(13, 35.4), (24, 38), (35, 35.4)], 2.0, "aomidori", 0.72)
    tsuya(e, "hoshi")


@shina
def tama_neishi(e):  # 根石の玉：積んだ石の目
    tama(e, "ishi", 0.0)
    for P in ([(8, 19), (24, 21), (40, 19)], [(8, 29), (24, 31.4), (40, 29)]):
        hori(e, P, 1.5, "ishi", 0.06)
    for a, b in (((20, 8), (20, 20)), ((31, 20), (31, 30)), ((15, 20), (15, 30)), ((24, 31), (24, 40))):
        hori(e, [a, b], 1.4, "ishi", 0.08, nameraka=False)
    hori(e, [(11, 34), (15, 35.4)], 2.4, "kusa", 0.5, nameraka=False)
    tsuya(e, "ishi")


@shina
def tama_kagi(e):  # 鉤の玉：むらさきの玉に、銀の釣り鉤
    tama(e, "murasaki", 0.0)
    e.oku(sen([(27.4, 13.4), (27.4, 28), (23, 34.4), (16.6, 31), (16.4, 25.4)], 2.8, 2.0), "hagane", hikari=0.04)
    e.oku(men([(16.4, 21.4), (20.6, 27), (16, 27)]), "hagane", hikari=0.06, sen=False)
    e.oku(wa(27.4, 13, 2.2, 2.2, 1.4), "hagane", hikari=0.06)
    tsuya(e, "murasaki")


@shina
def tama_shio(e):  # 塩の玉：白い玉に、四角い塩の粒
    tama(e, "shiro", -0.04)
    for x, y, r in ((24, 25.4, 6.0), (16.4, 31.4, 3.6), (32, 32.4, 3.4), (32.4, 18.4, 2.8)):
        e.oku(men([(x, y - r), (x + r, y - r * 0.44), (x, y + r * 0.12), (x - r, y - r * 0.44)]), "tsuki", hira=0.97)
        e.oku(men([(x - r, y - r * 0.44), (x, y + r * 0.12), (x, y + r), (x - r, y + r * 0.46)]), "tsuki", hira=0.6, sen=False)
        e.oku(men([(x + r, y - r * 0.44), (x, y + r * 0.12), (x, y + r), (x + r, y + r * 0.46)]), "tsuki", hira=0.36, sen=False)
    tsuya(e, "shiro")


def shiodama(e, mat, hikari=0.0):
    """潮玉：すきとおる玉。下のほうに、光がたまる"""
    tama(e, mat, hikari)
    e.oku(maru(28.6, 32, 7.0, 4.6, -40), mat, hira=0.62, sen=False)


@shina
def tama_s_michi(e):  # 満ちの潮玉：高く満ちて、上へ寄せる波
    shiodama(e, "ai", 0.02)
    for dy, h in ((0, 0.98), (7, 0.8), (14, 0.66)):
        hori(e, [(8, 23 + dy), (14, 18.4 + dy), (20, 23 + dy), (26, 18.4 + dy), (32, 23 + dy), (40, 18 + dy)], 2.2, "mizu", h)
    e.oku(men([(24, 9.6), (28, 15), (20, 15)]), "shiro", hira=0.97, sen=False)
    tsuya(e, "ai")


@shina
def tama_s_hiki(e):  # 引きの潮玉：低く引いて、砂の出た浜
    shiodama(e, "aomidori", 0.0)
    e.oku(men([(7, 30), (18, 26.4), (30, 29), (41, 26.4), (41, 41), (7, 41)], False) & NAKA(), "hoshi", hira=0.84, sen=False)
    hori(e, [(8, 30), (18, 26.4), (30, 29.4), (40, 26.4)], 2.0, "shiro", 0.95)
    hori(e, [(12, 34.4), (20, 32.4), (29, 34.6)], 1.2, "hoshi", 0.5)
    e.oku(men([(24, 23), (28, 17.4), (20, 17.4)]), "shiro", hira=0.97, sen=False)
    tsuya(e, "aomidori")


@shina
def tama_s_shibuki(e):  # しぶきの潮玉：くだけて、はね上がるしぶき
    shiodama(e, "mizu", -0.1)
    e.oku(men([(9, 33), (14, 25), (17.4, 30), (24, 17), (29, 29), (34, 23.4), (39, 32), (36, 38), (24, 41), (12, 38)], False) & NAKA(), "shiro", hira=0.95, sen=False)
    e.oku(men([(12, 36), (18, 33), (24, 28), (29, 34), (36, 35), (33, 40), (24, 42), (14, 40)], False) & NAKA(), "mizu", hira=0.7, sen=False)
    for x, y, r in ((17, 18, 1.5), (24, 11.6, 1.7), (31, 16.6, 1.5), (12.6, 21, 1.0), (35.6, 20, 1.1)):
        e.oku(maru(x, y, r), "shiro", hira=0.97, sen=False)


@shina
def tama_s_nagi(e):  # 凪の潮玉：波の無い水に、ひとすじの光
    shiodama(e, "tsuki", -0.16)
    e.oku(men([(7, 24), (41, 24), (41, 41), (7, 41)], False) & NAKA(), "ai", hira=0.66, sen=False)
    hori(e, [(8, 24), (40, 24)], 1.4, "shiro", 0.97, nameraka=False)
    for y, a in ((28, 7.4), (32, 5.0), (36, 3.0)):
        hori(e, [(24 - a, y), (24 + a, y)], 1.3, "tsuki", 0.8, nameraka=False)
    e.oku(maru(24, 24, 4.6) & (np.indices((480, 480))[0] < 240), "shiro", hira=0.97, sen=False)
    tsuya(e, "tsuki")


@shina
def mizucho(e):  # 母の水先帳：藍の表紙の、糸でとじた帳面。木のしおりがはさんである
    m = Muki(24, 24, -12)
    e.oku(men(m((15, -20), (19, -20), (19, -9), (15, -9))), "ki", hikari=0.1)  # しおり
    e.oku(men(m((-13, -16), (17, -16), (17, 20), (-13, 20))), "kami", hikari=-0.06, moyou=lambda x, y: -1 if (x + y * 5) % 3 == 0 else 0)
    e.oku(men(m((-16, -18), (14.6, -18), (14.6, 18), (-16, 18))), "ai", hikari=0.02)
    e.oku(men(m((-16, -18), (-10.6, -18), (-10.6, 18), (-16, 18))), "ai", hira=0.22)
    for v in (-15, -8.6, -2, 4.6, 11, 16):  # とじ糸
        e.oku(sen(m((-16, v), (-10.6, v)), 1.2, nameraka=False), "shiro", hira=0.9, sen=False)
    e.oku(sen(m((-10.8, -17.6), (-10.8, 17.6)), 1.0, nameraka=False), "shiro", hira=0.84, sen=False)
    e.oku(men(m((-3.4, -13.4), (5.8, -13.4), (5.8, 7.4), (-3.4, 7.4))), "kami", hikari=0.06)  # 題の札
    for v in (-10.4, -5.4, -0.4, 4.2):
        e.oku(sen(m((-0.6, v), (3.4, v + 1.4)), 1.7, nameraka=False), "kuro", hira=0.16, sen=False)


@shina
def zeni(e):  # 銭：まんなかに四角い穴のある、銅の銭
    e.oku(maru(24, 24, 20.5), "dou", marumi=3.0)
    e.oku(maru(24, 24, 16.4), "dou", hira=0.42)
    e.oku(wa(24, 24, 13.6, 13.6, 1.3), "dou", hira=0.62, sen=False)
    e.oku(men([(17.4, 17.4), (30.6, 17.4), (30.6, 30.6), (17.4, 30.6)]), "dou", marumi=2.2, hikari=0.1)
    e.oku(men([(20, 20), (28, 20), (28, 28), (20, 28)]), "kuro", hira=0.1)
    for x, y in ((24, 13), (24, 35), (13, 24), (35, 24)):
        e.oku(sen([(x - 2, y - 2), (x + 2, y + 2)], 1.4, nameraka=False), "dou", hira=0.86, sen=False)
        e.oku(sen([(x + 2, y - 2), (x - 1, y + 1)], 1.2, nameraka=False), "dou", hira=0.86, sen=False)


if __name__ == "__main__":
    if sys.argv[1] == "kaku":
        na = list(D)
        f = ROOT / "assets" / "shina.webp"
        narabe([egaku(n) for n in na], RETSU).save(f, lossless=True, quality=100, method=6)
        js = "// tools/shina.py が書き出す。手で直さない。品物の絵（assets/shina.webp）の中の、何番めか\n"
        js += f"export const TEN = {S}; // 1つの絵の、たてよこの点の数\nexport const RETSU = {RETSU}; // 横に並べた数\nexport const SHINA = {{\n"
        js += "".join(f"  {n}: {i},\n" for i, n in enumerate(na)) + "};\n"
        (ROOT / "src" / "data" / "shina.js").write_text(js, encoding="utf-8")
        print(len(na), "枚", f.stat().st_size, "バイト")
    else:
        na = sys.argv[2:] or list(D)
        im = narabe([egaku(n) for n in na], 6)
        c = Image.new("RGBA", im.size, (26, 36, 56, 255))
        c.alpha_composite(im)
        c.convert("RGB").resize((im.width * 5, im.height * 5), Image.NEAREST).save(sys.argv[1])
        print(len(na), "枚", sys.argv[1])
