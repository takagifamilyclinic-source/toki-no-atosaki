# 顔の部品の表（tools/kao.py が読む）。数字は、その人を切り出した絵の中の点の位置
# ナギとサヨは、部品を1点ずつ手で描いた。ほかの人は、もとの目・眉の場所を書くと tools/kao.py が作る
import numpy as np
from kao import ku, ma, me, ten_me

# 表情＝(目, 眉, 口, 話す時の口)
KAO = {
    "": ("me_futsu", "ma_futsu", "ku_futsu", "ku_hanasu"),
    "笑": ("me_futsu", "ma_yuru", "ku_warau", "ku_warai_hanasu"),
    "喜": ("me_nikkori", "ma_yuru", "ku_warau", "ku_warai_hanasu"),
    "怒": ("me_niramu", "ma_ikaru", "ku_he", "ku_kuishibaru"),
    "叫": ("me_niramu", "ma_ikaru", "ku_hanasu", "ku_sakebu"),
    "驚": ("me_hiraku", "ma_ageru", "ku_o", "ku_hanasu"),
    "悲": ("me_sageru", "ma_komaru", "ku_he", "ku_he_hanasu"),
    "伏": ("me_fuseru", "ma_komaru", "ku_musubu", "ku_he_hanasu"),
    "閉": ("me_tojiru", "ma_futsu", "ku_musubu", "ku_hanasu"),
    "困": ("me_futsu", "ma_komaru", "ku_he", "ku_hanasu"),
    "焦": ("me_sageru", "ma_komaru", "ku_he_hanasu", "ku_sakebu"),  # 眉を下げて、大きな声
    "決": ("me_futsu", "ma_ikaru", "ku_futsu", "ku_hanasu"),  # きっとする・本気
    "不": ("me_futsu", "ma_ikaru", "ku_he", "ku_hanasu"),  # むっとする
    "呆": ("me_han", "ma_yuru", "ku_he", "ku_hanasu"),  # あきれる
}


def kuchi(x, y):
    """口の部品。x, y＝もとの絵の口の、左から2点めと、その1つ上の行"""
    return {
        "ku_musubu": [(x - 1, y + 1, ["mmmmmmm"])],
        "ku_warau": [(x - 2, y, ["M........M", ".mm....mm.", "...mmmm..."])],
        "ku_hanasu": [(x, y, ["MMMMM.", "MRRRM.", ".MTM.."])],
        "ku_warai_hanasu": [(x - 2, y - 1, ["MMMMMMMMMM", "MttttttttM", ".MRRRRRRM.", ".MRTTTTRM.", "..MMMMMM.."])],
        "ku_sakebu": [(x - 2, y - 2, ["..MMMMMM..", ".MttttttM.", "MRRRRRRRRM", "MRRRRRRRRM", "MRRTTTTRRM", ".MRTTTTRM.", "..MMMMMM.."])],
        "ku_he": [(x, y, [".mmmm.", "M....M"])],
        "ku_he_hanasu": [(x, y, [".MMMM.", "MRRRRM", "M.MM.M"])],
        "ku_kuishibaru": [(x - 2, y - 1, [".MMMMMMMM.", "MttMttMttM", "MMMMMMMMMM", "MttMttMttM", ".MMMMMMMM."])],
        "ku_o": [(x + 1, y - 1, [".MM.", "MRRM", "MRRM", "MRRM", ".MM."])],
    }


HITO = {
    "nagi": {
        "moto": "heroes_walk.jpg",
        "kiru": (13, 46, 95, 138),
        "hada": (54, 56),
        "kiyome": (37, 43, 67, 54),
        "iro": {"h": (73, 61, 53), "H": (62, 47, 43), "k": (44, 27, 40)},
        # 目を消す（肌でうめる）
        "kesu_me": (40, 43, ["SSSSSSSSSSSS..........SSSSS"] + ["SSSSSSSSSSS..........SSSSSS"] * 9),
        "kesu": [
            (41, 39, ["SSSSSSSSSSS..........SSSSSS", "SSSSSSSSSSS.........SSSSSSS"]),  # 眉
            (44, 41, ["SSSSSSSS........SSSSSSS", "SSSSSSSS........SSSSSSS"]),
            (50, 62, ["SSSSSSSS"] * 3),  # 口
            (67, 44, ["d", "d", "d", "d", "d", "d", "d", "d", "d"]),  # 顔の右のふち
        ],
        "bu": {
            "me_futsu": [("moto", 40, 44, 51, 53), ("moto", 60, 44, 68, 53)],
            "me_tojiru": [
                (40, 49, ["Kk.......k.", ".KKk...kKK.", "...KKKKK..."]),
                (61, 49, ["k....k", "KK..KK", ".KKKK."]),
            ],
            "me_han": [
                (40, 47, [".KKKKKKKKK.", "KKKKKKKKKKk", "K.wwKKKKw..", "...Whhhh...", "...WHhhH..."]),
                (61, 47, [".KKKKK", "KKKKKK", "WKKKWw", "WhkkW.", ".Hhk.."]),
            ],
            "me_nikkori": [
                (40, 47, ["...KKKKK...", ".KKKkkkKKK.", "KKk.....kKK", "K.........K"]),
                (61, 47, ["..KKK.", "KKkkKK", "K....K"]),
            ],
            "me_hiraku": [
                (40, 43, ["..kKKKKKk..", ".KKwwwwwKK.", "KKwWWWWWWKk", "K.WWKKKKWW.", "K.WWKKKKWW.", "..WWKKKKWW.", "..WWHhhHWW.", "..WWHhhHWW.", "...WWWWWW..", "....dddd..."]),
                (60, 43, ["..KKKKK.", ".KKwwwKK", "KKwWWWWK", ".WWKKKW.", ".WWKKKW.", ".WWKKKW.", ".WWHhHW.", ".WWHhHW.", "..WWWW..", "...dd..."]),
            ],
            "me_fuseru": [
                (40, 44, ["...ddddd...", ".dd.....d..", "...........", ".KKKKKKKK..", "KKKKKKKKKK.", "Kk.wKKKKw..", "...WHhhH...", "....kkkk..."]),
                (60, 44, ["..dddd..", ".d......", "........", "..KKKKK.", ".KKKKKK.", ".wKKKw..", ".WHhH...", "..kkk..."]),
            ],
            "me_niramu": [
                (40, 44, ["KKKK.......", "KKKKKKK....", "KKwwKKKKKK.", ".kwwKKKKKKK", "..wwKKKKw..", "..WWhhhhW..", "..WWhhhhW..", "...WHhhH...", "....kkkk..."]),
                (60, 44, ["....KKK.", "..KKKKK.", "KKKKKKw.", "KKKKKWw.", ".WKKKWw.", ".WhkkWw.", ".WHhHw..", "..Hhk...", "..kkk..."]),
            ],
            "me_sageru": [
                (40, 44, [".....KKKKk.", "..KKKKKKKKk", ".KKwwKKKKw.", "KKwwwKKKKw.", "K.wwwKKKKW.", "..WWWhhhhW.", "..WWWhhhhW.", "...WWHhhH..", "....Wkkkk.."]),
                (60, 44, [".KKKK...", ".KKKKKK.", ".wKKKwK.", ".WKKKWw.", ".WKKKWw.", ".WhkkWw.", ".WHhHw..", ".WHhH...", "..kkk..."]),
            ],
            "ma_futsu": [("moto", 41, 39, 52, 44), ("moto", 60, 39, 67, 44)],
            "ma_yuru": [
                (42, 38, ["...KKKKKK.", ".KKKKKKKKK", "KKk.....kK"]),
                (60, 38, ["..KKKK.", ".KKKKKK", "KK...kK"]),
            ],
            "ma_komaru": [
                (41, 38, ["........KKK", ".....KKKKKK", "..KKKKKKk..", "KKKKKk.....", "KKk........"]),
                (60, 38, ["KKK....", "KKKKK..", ".kKKKKK", "....KKK", ".....KK"]),
            ],
            "ma_ikaru": [
                (41, 39, ["KKKK........", "KKKKKKK.....", "..KKKKKKKK..", ".....KKKKKKK", "........KKKk"]),
                (59, 39, [".....KKK", "...KKKKK", ".KKKKKK.", "KKKKK...", "kKK....."]),
                (55, 43, ["d", "d", "d"]),
            ],
            "ma_ageru": [
                (42, 36, ["...KKKKK..", ".KKKKKKKKK", "KKk....kKK"]),
                (60, 36, ["..KKKK.", ".KKKKKK", "KK...KK"]),
            ],
            "ku_futsu": [("moto", 50, 62, 58, 65)],
            **kuchi(51, 62),
        },
    },
    "sayo": {
        "moto": "heroes_walk.jpg",
        "kiru": (98, 46, 190, 138),
        "yoru": -3,  # 窓の中で、左へ寄せる点の数（髪が文字に近いので）
        "hada": (54, 56),
        "kiyome": (47, 43, 78, 54),
        "iro": {"h": (103, 63, 51), "H": (84, 52, 46)},
        "kesu_me": (50, 43, ["SSSSSSSSSSSS.........SSSSSSSkK"] * 10),
        "kesu": [
            (57, 37, ["SSSSS............SSSSS"]),  # 眉。左のはしは前髪の線なので、さわらない
            (55, 38, ["SSSSSSSS.........SSSSSSS"]),
            (53, 39, ["SSSSSSSSSS.......SSSSSSSSS"]),
            (52, 40, ["SSSSSSSSSSS.......SSSSSSSSS"]),
            (52, 41, ["SSSSSSSSSSS.......SSSSSSSSS"]),
            (50, 42, ["SSSSSSSSSSSSS.......SSSSSSSSS"]),
            (61, 62, ["SSSSSSSS"] * 3),  # 口
        ],
        "bu": {
            "me_futsu": [("moto", 50, 43, 62, 53), ("moto", 71, 43, 78, 53)],
            "me_tojiru": [
                (50, 49, ["Kk.......k.", ".KKk...kKK.", "...KKKKK..."]),
                (72, 49, ["k....k", "KK..KK", ".KKKK."]),
            ],
            "me_han": [
                (50, 47, [".KKKKKKKKK.", "KKKKKKKKKKk", "K.wwwKKKKK.", "...WWhhhhH.", "....Whhhh.."]),
                (71, 47, ["..KKKKK", ".KKKKKK", ".WKKKWK", ".WhhHW.", "..hhh.."]),
            ],
            "me_nikkori": [
                (50, 47, ["...KKKKK...", ".KKKkkkKKK.", "KKk.....kKK", "K.........K"]),
                (72, 47, ["..KKK.", "KKkkKK", "K....K"]),
            ],
            "me_hiraku": [
                (49, 42, ["...kKKKKKk..", "..KKwwwwwKK.", ".KKwWWWWWWKk", ".K.WWKKKKWW.", ".K.WWKKKKWW.", "...WWKKKKWW.", "...WWhhhhWW.", "...WWhhhhWW.", "....WWWWWW..", ".....dddd..."]),
                (71, 42, ["..KKKKK", ".KKwwwK", "KKwWWWW", ".WWKKKW", ".WWKKKW", ".WWKKKW", ".WWhhhW", ".WWhhhW", "..WWWW.", "...dd.."]),
            ],
            "me_fuseru": [
                (50, 43, ["...ddddd...", ".dd.....d..", "...........", ".KKKKKKKKK.", "KKKKKKKKKKK", "Kk.wwKKKKK.", "....WhhhH..", ".....Hhh..."]),
                (71, 43, ["..dddd.", ".d.....", ".......", "..KKKKK", ".KKKKKK", ".wKKKw.", ".WhhH..", "..HhH.."]),
            ],
            "me_niramu": [
                (50, 43, ["KKKK.......", "KKKKKKK....", ".KwwKKKKKKK", ".kwwwKKKKKK", "..wwWKKKKK.", "..WWWhhhhk.", "...WWhhhhH.", "....Whhhh..", ".....HHHH.."]),
                (71, 43, ["....KKK", "..KKKKK", "KKKKKKW", "KKKKKWk", ".WKKKWk", ".WhhkW.", ".WhhHW.", "..hhh..", "..HHH.."]),
            ],
            "me_sageru": [
                (50, 43, [".....KKKKk.", "..KKKKKKKKk", ".KKwwKKKKK.", "KKwwwKKKKK.", "K.wwWKKKKK.", "..WWWhhhhk.", "..WWWhhhhH.", "...WWhhhh..", "....WHHHH.."]),
                (71, 43, [".KKKK..", ".KKKKKK", ".wKKKWK", ".WKKKWk", ".WKKKW.", ".WhhkW.", ".WhhHW.", ".Whhh..", "..HHH.."]),
            ],
            "ma_futsu": [("moto", 54, 37, 63, 42), ("moto", 71, 37, 79, 42)],
            "ma_yuru": [(55, 38, ["..kkkk..", ".kkkkkkk", "kk.....k"]), (72, 37, ["..kkkk.", ".kkkkkk", "k.....k"])],
            "ma_komaru": [
                (54, 38, ["......kkk", "...kkkkkk", ".kkkkk...", "kkk......"]),
                (71, 37, ["kkk.....", "kkkkk...", "..kkkkk.", "....kkkk", "......kk"]),
            ],
            "ma_ikaru": [
                (53, 38, ["kkkk......", "kkkkkkk...", "..kkkkkkk.", ".....kkkkk", "........kk"]),
                (70, 38, [".....kkkk", "...kkkkkk", ".kkkkkk..", "kkkkk....", "kk......."]),
                (66, 42, ["d", "d"]),
            ],
            "ma_ageru": [(56, 38, ["..kkkk.", "kkk..kk"]), (72, 35, ["..kkkk.", ".kkkkkk", "kk....k"])],
            "ku_futsu": [("moto", 61, 62, 69, 65)],
            **kuchi(62, 62),
        },
    },
}

ME = ("tojiru", "han", "nikkori", "hiraku", "fuseru", "niramu", "sageru")
MA = ("yuru", "komaru", "ikaru", "ageru")


def bu(me1, me2, ma1, ma2, kuchi_, moto_me, moto_ma, moto_ku, hitomi=(None, None), atsu=2, matome={}, hoso=False):
    """部品の表をまとめて作る。me1・me2＝手前と奥の目の箱、ma1・ma2＝眉(左, 右, 行, 太さ, 色, 動く大きさ)、moto_*＝もとの絵のままの範囲"""
    b = {"me_futsu": [("moto", *r) for r in moto_me]}
    maru = me1[2] - me1[0] > 8 and me1[3] - me1[1] > 7 and not hitomi[0]
    for k in ME:
        b["me_" + k] = [me(k, me1, "r", atsu, hitomi[0], maru, hoso), me(k, me2, "l", atsu, hitomi[1], maru, hoso)]
    b["ma_futsu"] = [("moto", *r) for r in moto_ma]
    for k in MA:
        b["ma_" + k] = [ma(k, m[0], m[1], m[2], u, m[3], m[4], m[5]) for m, u in ((ma1, "r"), (ma2, "l"))]
    b["ku_futsu"] = b["ku_musubu"] = [("moto", *moto_ku)]
    b.update(ku(*kuchi_))
    b.update(matome)
    return b


def keshi(*hako):
    """切り出した絵に残った、いらない点を透明にする"""

    def f(c):
        for x0, y0, x1, y1 in hako:
            c[y0:y1, x0:x1] = 0

    return f


def hakari_naosu(c):
    # 髪と首のあいだの、抜け残った白い所
    p = c[53:66, 18:28]
    p[(p[..., :3].min(2) > 118) | ((p[..., 1] > 130) & (p[..., 0] < 180))] = 0


def migiwa_naosu(c):
    c[8:14, 31:35][c[8:14, 31:35, :3].min(2) > 90] = (60, 22, 40, 255)  # 髪に残った白い点


KE = (58, 38, 36)
HITO.update({
    "hayase": {
        "moto": "heroes_walk.jpg",
        "kiru": (196, 46, 283, 138),
        "yoru": 1,
        "hada": (56, 58),
        "iro": {"m": (150, 92, 72), "h": (74, 46, 42)},
        "kesu": [(38, 36, 54, 42), (40, 41, 52, 51), (62, 36, 73, 42), (63, 41, 72, 51), (48, 58, 66, 62)],
        "bu": bu((41, 42, 51, 51), (64, 42, 71, 51), (38, 54, 39, 3, KE, 1.1), (62, 73, 39, 3, KE, 1.1), (55, 60, 11),
                 [(42, 41, 50, 42), (40, 42, 53, 51), (67, 41, 72, 42), (63, 42, 72, 51)],
                 [(38, 36, 54, 41), (50, 41, 54, 42), (62, 36, 73, 41), (62, 41, 67, 42)], (49, 59, 63, 61)),
    },
    "ganji": {
        "moto": "heroes_walk.jpg",
        "kiru": (305, 48, 379, 121),
        "ten": 3.3,
        "naosu": keshi((71, 70, 74, 73)),
        "yoru": -4,
        "hada": (34, 36),
        "iro": {"a": (176, 168, 152), "b": (138, 130, 114), "l": (206, 146, 110), "g": (120, 116, 118)},
        "kesu": [(32, 28, 44, 32), (48, 28, 55, 32), (30, 24, 44, 28), (49, 24, 56, 28)],
        "bu": {
            "me_futsu": [("moto", 32, 28, 44, 32), ("moto", 48, 28, 55, 32)],
            "me_tojiru": [(33, 29, ["K........K", ".KKKKKKKK."]), (48, 29, ["K....K.", ".KKKK.."])],
            "me_han": [(33, 29, ["KKKKKKKKKK", ".wwKKKKg.."]), (48, 29, ["KKKKKKK", "..KKKw."])],
            "me_nikkori": [(33, 28, ["...KKKK...", ".KKK..KKK.", "KK......KK"]), (48, 28, ["..KKK..", "KKK.KKK", "K.....K"])],
            "me_hiraku": [(33, 27, ["..KKKKKK..", ".KwwwwwwK.", "KWWWKKWWWK", ".WWWKKWWW.", ".WWWKKWWW.", "..WWWWWW.."]), (48, 27, ["..KKKK.", ".KwwwwK", "KWWKKWK", ".WWKKW.", ".WWKKW.", "..WWW.."])],
            "me_fuseru": [(33, 27, ["..dddddd..", "..........", ".KKKKKKKK.", "KK.KKKK.KK", "...KKKg..."]), (48, 27, ["..dddd.", ".......", ".KKKKKK", "K.KKK..", "..KKg.."])],
            "me_niramu": [(32, 28, ["KKKK........", ".KKKKKKKK...", "..wwKKKKKKK.", "..wwKKKKg..."]), (47, 28, [".....KKK", "..KKKKKK", "KKKKKKw.", ".gKKKKw."])],
            "me_sageru": [(32, 28, [".......KKKK.", "...KKKKKKKK.", ".KKKwKKKKg..", "KK.wwKKKg..."]), (47, 28, [".KKKK...", ".KKKKKKK", "..gKKKwK", "..gKKw.."])],
            "ma_futsu": [("moto", 30, 24, 44, 28), ("moto", 49, 24, 56, 28)],
            "ma_yuru": [(30, 22, ["....aaaaa....", "..aaaaaaaaa..", ".abbbbbbbbba.", "bb.........bb"]), (49, 22, ["..aaaa..", ".aaaaaaa", "abbbbbbb", "b......b"])],
            "ma_ageru": [(30, 20, ["....aaaaa....", "..aaaaaaaaa..", ".abbbbbbbbba.", "bb.........bb"]), (49, 20, ["..aaaa..", ".aaaaaaa", "abbbbbbb", "b......b"])],
            "ma_komaru": [(30, 22, [".........aaa.", "......aaaaaab", "...aaaaaabb..", ".aaaaabbb....", "aabbb........", "bb..........."]), (48, 22, [".aaa.....", "aaaaaa...", ".bbaaaaa.", "...bbbaaa", "......bbb"])],
            "ma_ikaru": [(30, 23, ["aaaa.........", "baaaaaaa.....", ".bbaaaaaaaa..", "...bbbaaaaaab", "......bbbbbbb", ".........KKK."]), (48, 24, ["......aaa", "...aaaaaa", "aaaaaaabb", "bbbbb....", "KK......."])],
            "ku_futsu": [("moto", 37, 43, 52, 48)],
            "ku_musubu": [("moto", 37, 43, 52, 48)],
            "ku_warau": [(37, 43, ["bbbbbbbbbbbbbbb", "KbbbbbbbbbbbbbK", "bKKbbbbbbbbbKKb", "bblKKKKKKKKKlbb", "bbblllllllllbbb", "aabbbbbbbbbbbaa"])],
            "ku_hanasu": [(39, 43, ["KKKKKKKKKKK", "KRRRRRRRRRK", "lKRRRTTRRKl", ".lKKKKKKKl.", "..lllllll.."])],
            "ku_warai_hanasu": [(37, 43, ["KbbbbbbbbbbbbbK", "lKKKKKKKKKKKKKl", "bKtttttttttttKb", "blKRRRRRRRRRKlb", "bblKKTTTTTKKlbb", "bbblllllllllbbb"])],
            "ku_sakebu": [(38, 42, [".KKKKKKKKKKK.", "KKtttttttttKK", "KRRRRRRRRRRRK", "KRRRRRRRRRRRK", "KRRTTTTTTTRRK", ".KKTTTTTTTKK.", "..lKKKKKKKl..", "...lllllll..."])],
            "ku_he": [("moto", 37, 43, 52, 48)],
            "ku_he_hanasu": [(38, 43, ["..KKKKKKKKK..", ".KRRRRRRRRRK.", "KlRRRTTTRRRlK", "KllKKKKKKKllK", ".lllllllllll."])],
            "ku_kuishibaru": [(38, 43, [".KKKKKKKKKKK.", "KttKttKttKttK", "KKKKKKKKKKKKK", "KttKttKttKttK", ".KKKKKKKKKKK.", "..lllllllll.."])],
            "ku_o": [(41, 43, [".KKKKKK.", "KRRRRRRK", "KRRRRRRK", ".KKKKKK.", ".llllll."])],
        },
    },
    "migiwa": {
        "moto": "heroes_walk.jpg",
        "kiru": (394, 45, 466, 126),
        "ten": 2.95,
        "naosu": migiwa_naosu,
        "yoru": 1,
        "hada": (55, 58),
        "iro": {"m": (136, 70, 44), "M": (96, 36, 38), "d": (170, 92, 52), "h": (96, 40, 44)},
        "kesu": [(31, 44, 45, 48), (30, 48, 44, 56), (50, 45, 56, 48), (50, 48, 57, 56), (36, 60, 52, 68)],
        "bu": bu((31, 48, 43, 55), (50, 48, 57, 55), (31, 45, 45, 3, (62, 20, 34), 1.0), (50, 57, 45, 2, (62, 20, 34), 0.9), (45, 63, 11),
                 [(30, 48, 44, 56), (50, 48, 57, 56)], [(31, 44, 45, 48), (50, 45, 56, 48)], (36, 60, 52, 68), matome={
            # もとの絵は、歯を見せた笑い顔。ふつうの時は、口のはしを少し上げて閉じる
            "ku_warau": [("moto", 36, 60, 52, 68)],
            "ku_futsu": [(39, 62, ["..........M", "MMMMMMMMMM."])],
            "ku_musubu": [(39, 63, ["MMMMMMMMMM"])],
        }),
    },
    "tsugumi": {
        "moto": ("npc_sheetC.jpg", 480),
        "kiru": (249, 84, 303, 139),
        "hanten": True,
        "nibai": True,
        "ten": 2.15,
        "hada": (76, 79),
        "kiyome": [(46, 54, 77, 70), (77, 55, 85, 70), (62, 50, 76, 54)],
        "iro": {"m": (170, 108, 92), "h": (58, 58, 78), "d": (206, 156, 128)},
        "kesu": [(49, 52, 60, 54), (46, 54, 60, 57), (47, 57, 61, 70), (77, 52, 85, 57), (74, 57, 85, 68), (63, 79, 73, 83)],
        "bu": bu((48, 58, 60, 69), (75, 58, 85, 68), (48, 60, 53, 2, (52, 38, 46), 1.3), (76, 85, 53, 2, (52, 38, 46), 1.3), (68, 80, 8),
                 [(47, 57, 61, 70), (74, 57, 85, 68)], [(49, 52, 60, 54), (46, 54, 60, 57), (77, 52, 85, 57)], (63, 79, 73, 83),
                 hitomi=((51, 56), (78, 82))),
    },
    "hakari": {
        "moto": "ch3_people.jpg",
        "kiru": (157, 22, 225, 97),
        "hanten": True,
        "ten": 3.15,
        "naosu": hakari_naosu,
        "hada": (43, 45),
        "iro": {"K": (16, 14, 26), "k": (40, 36, 48), "m": (178, 122, 104), "g": (86, 88, 100), "d": (222, 176, 150)},
        "kesu": [(37, 34, 46, 35), (34, 35, 46, 36), (33, 38, 46, 44), (51, 34, 58, 36), (51, 38, 58, 44), (44, 53, 50, 54)],
        "bu": bu((33, 38, 45, 43), (51, 38, 58, 43), (36, 46, 34, 1, "k", 0.9), (51, 58, 34, 1, "k", 0.9), (47, 53, 6),
                 [(33, 38, 46, 44), (51, 38, 58, 44)], [(37, 34, 46, 35), (34, 35, 46, 36), (51, 34, 58, 36)], (44, 53, 50, 54), matome={
            "me_tojiru": [(33, 40, ["K.........k", ".KK.....KK.", "...KKKKK..."]), (51, 40, ["K....K", ".KKKK."])],
            "me_han": [(33, 39, [".KKKKKKKKK.", "KKKKKKKKKKK", "..WWgggg...", "....ggg...."]), (51, 39, ["..KKKK", ".KKKKK", ".Wggg.", "..gg.."])],
            "me_nikkori": [(33, 39, ["...KKKKK...", ".KKK...KKK.", "KK.......KK"]), (51, 39, [".KKKK.", "KK..KK"])],
            "me_hiraku": [(33, 36, ["...KKKKKK..", ".KKwwwwwKK.", "KwWWWWWWWWK", ".WWWKKKWWW.", ".WWWgKgWWW.", ".WWWgggWWW.", "..WWWWWWW.."]), (51, 36, ["..KKKK.", ".KwwwwK", "KWWWWWW", ".WWKKWW", ".WWggWW", ".WWggW.", "..WWW.."])],
            "me_fuseru": [(33, 37, ["..ddddddd..", ".d.......d.", "...........", "KKKKKKKKKK.", ".KKKKKKKKKK", "...gggg....", "....gg....."]), (51, 37, ["..dddd", ".d....", "......", ".KKKKK", "..KKKK", "..ggg.", "..gg.."])],
            "me_niramu": [(33, 37, ["KKK........", "KKKKKKK....", ".KwwKKKKKKK", "..WWgggKKKK", "..WWgggg...", "....ggg...."]), (51, 37, ["....KKK", "..KKKKK", "KKKKKgW", "KKgggW.", ".Wggg..", "..gg..."])],
            "me_sageru": [(33, 37, ["......KKKK.", "...KKKKKKKK", ".KKwwKKKKg.", "KKWWWgggg..", "K.WWWgggg..", "....WgggW.."]), (51, 37, [".KKKK..", "KKKKKKK", ".WKKgWK", ".WgggW.", ".WgggW.", "..gg..."])],
        }),
    },
    "homura": {
        "moto": ("homura.jpg", 240),
        "kiru": (154, 8, 210, 63),
        "nozoku": [[(154, 26), (159.5, 28), (161, 38), (166, 42), (171, 49), (173.5, 51.5), (173, 54.5), (170, 56), (154, 56)]],
        "nibai": True,
        "ten": 2.15,
        "hada": (65, 68),
        "yoru": -9,
        "iro": {"m": (176, 112, 90), "h": (62, 84, 78), "d": (220, 158, 124)},
        "kesu": [(55, 54, 71, 66), (80, 54, 90, 66), (56, 48, 73, 54), (78, 48, 88, 54), (70, 73, 80, 79)],
        "bu": bu((56, 54, 70, 64), (81, 54, 90, 64), (57, 72, 50, 3, (86, 46, 40), 1.3), (79, 88, 50, 3, (86, 46, 40), 1.2), (75, 75, 8),
                 [(55, 54, 71, 64), (80, 54, 90, 64)], [(56, 48, 73, 54), (78, 48, 88, 54)], (70, 73, 80, 79),
                 hitomi=((61, 66), (84, 87))),
    },
    "father": {
        "moto": ("npc_sheetA.jpg", 240),
        "kiru": (11, 22, 60, 74),
        "nibai": True,
        "ten": 2.3,
        "naosu": keshi((50, 0, 62, 8)),
        "yoru": 3,
        "hada": (36, 39),
        "iro": {"m": (140, 78, 58), "d": (196, 116, 80)},
        "kesu": [(37, 40, 54, 46), (43, 46, 53, 58), (64, 40, 76, 47), (65, 47, 75, 58), (49, 65, 62, 70)],
        "bu": {**bu((0, 0, 9, 9), (0, 0, 9, 9), (39, 54, 42.5, 3, (46, 52, 60), 1.4), (63, 75, 42.5, 3, (46, 52, 60), 1.3), (55, 67, 11),
                    [(43, 46, 53, 58), (65, 47, 75, 58)], [(37, 40, 54, 46), (64, 40, 76, 47)], (49, 65, 62, 70)),
               **{"me_" + k: [ten_me(k, 44, 48, 48, 56, "r"), ten_me(k, 66, 70, 48, 56, "l")] for k in ME}},
    },
    "mother": {
        "moto": ("npc_sheetA.jpg", 240),
        "kiru": (66, 22, 112, 74),
        "nibai": True,
        "ten": 2.3,
        "hada": (60, 63),
        "yoru": 4,
        "iro": {"m": (206, 128, 102), "M": (140, 66, 58), "d": (222, 162, 128)},
        "kesu": [(44, 42, 51, 44), (42, 44, 51, 46), (41, 47, 50, 60), (63, 42, 71, 46), (63, 47, 70, 60), (49, 65, 62, 72)],
        "bu": {**bu((0, 0, 9, 9), (0, 0, 9, 9), (44, 53, 43, 2, (48, 36, 44), 1.2), (62, 70, 43, 2, (48, 36, 44), 1.1), (56, 68, 10),
                    [(41, 47, 50, 60), (63, 47, 70, 60)], [(44, 42, 51, 44), (42, 44, 51, 46), (63, 42, 71, 46)], (49, 65, 62, 72), matome={
                        # もとの絵は、ほほえんだ口
                        "ku_warau": [("moto", 49, 65, 62, 72)],
                        "ku_futsu": [(51, 68, ["mmmmmmmmm", ".mmmmmmm."])],
                        "ku_musubu": [(51, 68, ["mmmmmmmmm", ".mmmmmmm."])],
                    }),
               **{"me_" + k: [ten_me(k, 44, 48, 50, 58, "r"), ten_me(k, 64, 68, 50, 58, "l")] for k in ME}},
    },
})


# ---- 町の人。場所は、もとのシートの点の位置のまま書く ----
def machi(moto, atama, me1, me2, ma1, ma2, kuchi, hanten=False, nibai=False, ten=None, tenme=False, hige=False, warai=False, mayu=None, futosa=4, hosome=False, **o):
    """atama＝頭の(左, 上, 右, まん中)。me1・ma1＝手前、me2・ma2＝奥の、目と眉の箱(左, 上, 右, 下)。kuchi＝口の箱。
    tenme＝点だけの目。hige＝口がひげの中（消さずに上から描く）。warai＝もとの絵が、口を開けた笑い顔。mayu＝眉の色（省くと、もとの絵から取る）。futosa＝眉のいちばん太い所。hosome＝もとの目が、伏せたような細い目"""
    k = 2 if nibai else 1
    ten = ten or round(min(3.4, max(2.1, 150 / ((atama[2] - atama[0]) * k))), 2)
    hidari, migi, takasa = round(112 / ten / k), round(121 / ten / k), round(237 / ten / k)
    cx, y0 = atama[3], atama[1] - 1
    x0, x1 = (cx - migi, cx + hidari) if hanten else (cx - hidari, cx + migi)

    def h(b, hiro=(0, 0, 0, 0)):  # シートの箱 → 切り出した絵の箱
        a, c = ((x1 - b[2]) * k, (x1 - b[0]) * k) if hanten else ((b[0] - x0) * k, (b[2] - x0) * k)
        return (int(a) - hiro[0], int((b[1] - y0) * k) - hiro[1], int(c) + hiro[2], int((b[3] - y0) * k) + hiro[3])

    e1, e2, k1 = h(me1), h(me2), h(kuchi)
    haba = (atama[2] - atama[0]) * k / 60
    kakusu = ma1 is None  # 眉が前髪にかくれている
    b1, b2 = (None, None) if kakusu else (h(ma1), h(ma2))
    ue = [max(e[1] - 1, b[3]) if b else e[1] - 1 for e, b in ((e1, b1), (e2, b2))]
    m1, m2 = (e1[0] - 1, ue[0], e1[2] + 1, e1[3] + 1), (e2[0] - 1, ue[1], e2[2] + 1, e2[3] + 1)
    q = {"moto": moto, "kiru": (x0, y0, x1, y0 + takasa), "hanten": hanten, "nibai": nibai, "ten": ten, "bokasu": True, "shiroi": 2 if nibai else 3, **o}
    q.setdefault("hada", (max(e1[3], e2[3]) + 1, max(e1[3], e2[3]) + 4) if hige else (max(e1[3], e2[3]) + 2, max(max(e1[3], e2[3]) + 4, k1[1] - 1)))
    from kao import hadairo, kiridasu

    c = kiridasu(q)
    hada = hadairo(c, *q["hada"])

    def mayuiro(b):  # 眉の色＝肌からいちばん遠い点の、まん中の色
        p = [c[y, x, :3].astype(int) for y in range(b[1], b[3]) for x in range(b[0], b[2])]
        s = np.array(hada[(b[0] + b[2]) // 2])
        p.sort(key=lambda v: -np.abs(v - s).sum())
        return tuple(int(v) for v in np.median(p[: max(3, len(p) // 3)], axis=0))

    aki = 0 if kakusu else max(0, (round(haba * 9) - (b2[0] - b1[2]) + 1) // 2)  # 左右の眉がつながらないように空ける

    def may(b):
        return (b[0], b[2] - aki, (b[1] + b[3] - 1) / 2, max(1, min(futosa, round((b[3] - b[1]) * 0.5))), mayu or mayuiro(b1), haba) if b is b1 else (b[0] + aki, b[2], (b[1] + b[3] - 1) / 2, max(1, min(futosa, round((b[3] - b[1]) * 0.5))), mayu or mayuiro(b1), haba)

    kx, ky, kw = round((k1[0] + k1[2]) / 2), round((k1[1] + k1[3] - 1) / 2), max(7, min(14, k1[2] - k1[0]))
    mk = (k1[0] - 1, k1[1] - 1, k1[2] + 1, k1[3] + 1)
    kage = tuple(int(v * 0.62) for v in hada[kx])  # 閉じた口の線の色
    q["iro"] = {"m": kage, "d": tuple(int(v * 0.8) for v in hada[(e1[0] + e1[2]) // 2]), **o.get("iro", {})}
    q["kesu"] = [m1, m2] + ([] if kakusu else [b1, b2]) + ([] if hige else [mk])
    d1, d2 = (0, 1, 2, 1, "k", 1), (0, 1, 2, 1, "k", 1)
    b = bu(e1, e2, d1 if kakusu else may(b1), d2 if kakusu else may(b2), (kx, ky, kw), [m1, m2], [] if kakusu else [b1, b2], mk, atsu=2 if e1[3] - e1[1] > 4 else 1, hoso=True)
    if tenme:
        b.update({"me_" + n: [ten_me(n, e1[0], e1[2], e1[1], e1[3], "r"), ten_me(n, e2[0], e2[2], e2[1], e2[3], "l")] for n in ME})
    if kakusu:
        for n in MA:
            b["ma_" + n] = [ma(n, e[0], e[2], e[1] - 3, u, 1, "k", 0.7) for e, u in ((e1, "r"), (e2, "l"))] if n in ("komaru", "ikaru") else []
    if hosome:
        b["me_fuseru"] = b["me_futsu"]
    if hige:
        for n in ("ku_warau", "ku_he", "ku_musubu"):
            b[n] = b["ku_futsu"]
    if warai:
        b["ku_warau"] = b["ku_futsu"]
        n = kw - 2
        b["ku_futsu"] = b["ku_musubu"] = [(kx - kw // 2, ky, ["m" + "." * n + "m", "." + "m" * n + "."])]
    q["bu"] = b
    return q


A, B, C_, D, E = (("npc_sheetA.jpg", 240), ("npc_sheetB.jpg", 394), ("npc_sheetC.jpg", 480), ("npc_sheetD.jpg", 481), ("npc_sheetE.jpg", 480))
P2, P3, P4, KARE = ("ch2_people.jpg", 240), ("ch3_people.jpg", 480), ("ch4_people.jpg", 480), ("kare_people.jpg", 240)
IWA, KOKORO, P7, P7B, NAZU = ("iwa_people.jpg", 688), ("kokoro_people1.jpg", 672), ("ch7_people2.jpg", 672), ("ch7b_people.jpg", 672), ("nazuna2.jpg", 344)
KANE = dict(atama=(287, 77, 337, 314), me1=(310, 104, 318, 110), me2=(324, 104, 330, 110), ma1=(311, 100, 318, 104), ma2=(324, 100, 331, 104), kuchi=(317, 116, 324, 119))
MACHI = {
    "touma": lambda: machi(("npc_touma.png", 2.84, 1.0, 0.3), (9, 2, 41, 25), (23, 22, 25, 26), (34, 22, 36, 26), (21, 19, 28, 21), (32, 19, 38, 21), (26, 32, 31, 33), nibai=True, tenme=True, ten=2.35),
    "seri": lambda: machi(("npc_seri.png", 2.895, 2.5, 2.8), (1, 1, 37, 19), (18, 21, 20, 26), (28, 21, 30, 26), (18, 18, 21, 19), (28, 18, 31, 19), (22, 31, 25, 33), nibai=True, tenme=True, ten=2.3),
    "misago": lambda: machi(P7B, (105, 50, 168, 134), (126, 84, 137, 89), (111, 84, 119, 89), (121, 79, 137, 84), (110, 80, 120, 84), (118, 101, 130, 105), hanten=True, tane=[(147, 104), (146, 108), (106, 77), (104, 74)]),
    "kane": lambda: machi(("npc_kane.png", 2.155, -614.1, -167.1), **KANE, nozoku=[[(331.5, 118), (360, 118), (360, 170), (331.5, 170)]]),
    "kane2": lambda: machi(("npc_kane2.png", 2.155, -614.1, -167.1), **KANE),
    "uriko": lambda: machi(E, **KANE, tane=[(304, 121), (305, 121), (304, 120), (302, 144), (302, 145), (303, 145), (330, 129), (303, 143), (289, 153), (333, 124)], nozoku=[[(326, 119), (333, 112), (390, 112), (390, 180), (337, 180), (331, 128)], [(250, 112), (299, 118), (299, 126), (288, 134), (284, 180), (250, 180)]]),
    "uro": lambda: machi(C_, (137, 72, 216, 174), (171, 99, 179, 103), (161, 99, 166, 103), (170, 95, 181, 99), (158, 95, 165, 99), (166, 112, 173, 117), hanten=True, ten=2.7, hige=True, nozoku=[[(120, 60), (138, 60), (140, 84), (136, 88), (138, 96), (152, 99), (152, 175), (120, 175)]]),
    "hiwa": lambda: machi(KOKORO, (52, 124, 122, 88), (81, 160, 91, 171), (102, 160, 111, 171), (80, 154, 91, 158), (103, 154, 111, 158), (91, 178, 102, 182), tane=[(59, 231), (59, 232), (60, 232)]),
    "aratame": lambda: machi(P2, (75, 19, 107, 92), (90, 40, 94, 43), (99, 40, 103, 43), (88, 36, 95, 39), (99, 36, 105, 39), (93, 48, 99, 50), nibai=True, hige=True, nozoku=[[(107, 55), (124, 55), (124, 80), (107, 80)]]),
    "granny": lambda: machi(B, (36, 48, 80, 59), (54, 76, 60, 81), (68, 76, 73, 81), (53, 72, 61, 76), (68, 72, 75, 76), (59, 85, 69, 89), nozoku=[[(80, 97), (100, 97), (100, 125), (84, 125)]]),
    "sakaba": lambda: machi(D, (168, 71, 211, 192), (187, 92, 195, 97), (202, 92, 208, 97), (185, 86, 196, 91), (203, 86, 209, 91), (194, 105, 204, 109), hige=True),
    "fisher": lambda: machi(A, (187, 25, 225, 206), (205, 45, 207, 49), (216, 45, 218, 49), (203, 41, 211, 45), (214, 41, 220, 45), (207, 55, 215, 57), nibai=True, tenme=True),
    "shop": lambda: machi(A, (128, 26, 164, 147), (144, 46, 147, 48), (156, 46, 158, 48), (142, 40, 148, 43), (154, 40, 160, 43), (146, 54, 156, 58), nibai=True, tenme=True),
    "toumoku": lambda: machi(P4, (383, 80, 427, 403), (399, 108, 410, 113), (385, 108, 394, 113), (396, 103, 412, 108), (383, 103, 394, 108), (391, 122, 403, 128), hanten=True, hige=True, fuchi=3, nozoku=[[(340, 90), (373, 90), (373, 121), (365, 133), (340, 133)]]),
    "tagane": lambda: machi(IWA, (242, 35, 290, 264), (260, 70, 270, 74), (246, 70, 254, 74), (258, 65, 270, 70), (246, 65, 254, 70), (252, 84, 264, 89), hanten=True, shiroi=1),
    "ishigashira": lambda: machi(IWA, (73, 19, 118, 95), (87, 49, 99, 54), (74, 48, 82, 53), (86, 44, 99, 49), (73, 45, 81, 48), (78, 64, 91, 69), hanten=True, shiroi=1, hige=True),
    "kid": lambda: machi(B, (124, 56, 171, 147), (142, 82, 149, 88), (155, 82, 160, 88), (140, 79, 146, 82), (154, 79, 161, 82), (146, 92, 157, 98), warai=True, tane=[(132, 127), (133, 128), (132, 128), (133, 127)]),
    "yadori": lambda: machi(KOKORO, (397, 39, 451, 424), (422, 72, 432, 77), (439, 72, 447, 77), (420, 66, 437, 71), (439, 66, 449, 71), (426, 91, 442, 95), tane=[(407, 92), (386, 94), (384, 92)]),
    "osa": lambda: machi(P4, (41, 58, 93, 70), (67, 86, 77, 92), (81, 86, 90, 92), (65, 82, 80, 87), (82, 82, 91, 87), (69, 100, 87, 104)),
    "mizusaki": lambda: machi(D, (279, 72, 320, 301), (298, 95, 306, 99), (313, 95, 318, 99), (297, 90, 308, 95), (313, 90, 320, 94), (303, 106, 313, 110), ten=3.2, tane=[(287, 107), (288, 107), (288, 108), (287, 111), (285, 108)], nozoku=[[(322, 108), (360, 108), (360, 160), (322, 160)]]),
    "obaba": lambda: machi(P3, (281, 76, 331, 304), (294, 117, 304, 121), (284, 116, 289, 120), (293, 110, 306, 115), (283, 110, 289, 115), (290, 129, 302, 133), hanten=True, mayu=(214, 206, 204), hosome=True, nozoku=[[(255, 147), (284, 147), (284, 160), (255, 160)]]),
    "kajika": lambda: machi(P4, (176, 59, 215, 197), (190, 84, 200, 88), (205, 84, 212, 88), (189, 80, 204, 84), (204, 80, 213, 84), (197, 96, 208, 101), tane=[(173, 70), (172, 73)], nozoku=[[(150, 40), (182, 40), (182, 61), (177, 68), (176, 78), (150, 78)]]),
    "touryou": lambda: machi(IWA, (554, 21, 606, 580), (573, 54, 584, 60), (557, 54, 566, 59), (570, 47, 588, 55), (554, 47, 566, 55), (560, 70, 580, 77), hanten=True, shiroi=1),
    "murako": lambda: machi(KOKORO, (554, 128, 630, 592), (584, 172, 595, 182), (604, 172, 614, 182), (584, 166, 596, 171), (604, 166, 614, 170), (593, 189, 605, 193), tane=[(577, 198), (578, 198), (579, 198), (580, 198)]),
    "guard": lambda: machi(B, (311, 50, 356, 333), (330, 77, 336, 82), (342, 77, 347, 82), (328, 74, 336, 77), (342, 74, 348, 77), (336, 88, 345, 90), nozoku=[[(364, 40), (394, 40), (394, 140), (357, 140), (357, 104), (364, 100)]]),
    "urui": lambda: machi(KARE, (36, 11, 71, 54), (51, 36, 57, 39), (63, 36, 67, 39), (50, 32, 59, 35), (62, 32, 67, 35), (57, 43, 64, 47), nibai=True),
    "sumi": lambda: machi(IWA, (398, 44, 444, 418), (415, 73, 425, 78), (401, 73, 409, 78), (413, 70, 424, 73), (401, 70, 409, 73), (408, 88, 417, 93), hanten=True, shiroi=1),
    "nazuna": lambda: machi(NAZU, (28, 13, 97, 62), (56, 48, 70, 60), (36, 49, 46, 61), (53, 41, 62, 46), (36, 43, 45, 49), (47, 66, 58, 70), hanten=True, futosa=2, tane=[(39, 115), (40, 116), (39, 117), (40, 118)], nozoku=[[(5, 118), (31, 118), (31, 126), (5, 126)]]),
    "nazunako": lambda: machi(NAZU, (275, 65, 326, 300), (295, 91, 305, 100), (281, 91, 288, 100), None, None, (287, 103, 297, 107), hanten=True, tane=[(322, 143), (277, 140), (281, 143), (318, 140), (286, 138), (286, 139), (286, 140), (287, 139)]),
    "ninai": lambda: machi(P2, (133, 19, 160, 147), (145, 39, 150, 42), (155, 39, 159, 42), (145, 35, 152, 39), (155, 36, 159, 39), (149, 46, 156, 49), nibai=True, nozoku=[[(160, 20), (190, 20), (190, 70), (160, 70)]]),
    "soma": lambda: machi(P7, (119, 46, 167, 143), (137, 76, 148, 81), (123, 76, 132, 81), (135, 70, 150, 76), (122, 71, 133, 76), (128, 94, 143, 99), hanten=True, hige=True, tane=[(162, 89), (162, 88), (163, 90), (161, 89)]),
    "omori": lambda: machi(KARE, (105, 14, 138, 123), (120, 35, 127, 39), (130, 35, 135, 39), (118, 31, 128, 34), (130, 31, 137, 34), (124, 46, 134, 50), nibai=True, hige=True, nozoku=[[(143, 50), (170, 50), (170, 80), (143, 80)]]),
    "peddler": lambda: machi(B, (214, 48, 272, 244), (239, 74, 246, 80), (252, 74, 257, 80), (239, 70, 246, 73), (250, 69, 257, 73), (240, 84, 251, 89)),
    "kagiban": lambda: machi(E, (189, 77, 229, 210), (206, 98, 213, 102), (219, 98, 226, 102), (204, 93, 216, 97), (219, 93, 228, 97), (209, 111, 221, 115)),
    "kagiban_uroko": lambda: machi(E, (77, 34, 114, 97), (92, 55, 101, 60), (106, 55, 112, 60), (92, 51, 101, 55), (106, 52, 112, 55), (99, 70, 108, 76)),
    "funadaiku": lambda: machi(KOKORO, (216, 50, 273, 243), (242, 84, 252, 89), (261, 84, 270, 89), (239, 78, 256, 84), (260, 79, 271, 84), (247, 104, 266, 111), tane=[(221, 107), (222, 106), (222, 108), (221, 104)]),
    "shoki": lambda: machi(D, (386, 58, 432, 410), (407, 84, 414, 89), (419, 84, 425, 89), (405, 80, 414, 84), (419, 80, 426, 84), (412, 96, 422, 100)),
    "toyo": lambda: machi(P7, (313, 61, 370, 342), (336, 91, 348, 97), (353, 91, 362, 97), (335, 87, 351, 92), (353, 88, 363, 92), (343, 107, 355, 111), tane=[(367, 92), (367, 93), (368, 93)]),
    "kashira": lambda: machi(C_, (48, 58, 90, 68), (64, 83, 72, 87), (54, 83, 60, 87), (62, 79, 73, 83), (53, 80, 60, 84), (56, 97, 64, 100), hanten=True, hige=True),
    "wataribaba": lambda: machi(P7B, (301, 107, 368, 333), (324, 145, 335, 151), (308, 145, 316, 151), (323, 138, 336, 143), (305, 139, 315, 143), (314, 163, 331, 167), hanten=True),
    "watariko": lambda: machi(P7B, (511, 130, 580, 546), (540, 167, 551, 177), (524, 167, 533, 177), (540, 162, 551, 166), (522, 162, 529, 165), (532, 184, 542, 188), hanten=True, tane=[(571, 176), (571, 177), (570, 176), (565, 139), (565, 140)]),
    "wakamono": lambda: machi(P3, (392, 25, 451, 422), (414, 61, 426, 69), (401, 62, 407, 69), (412, 58, 427, 61), (401, 59, 407, 62), (406, 76, 415, 80), hanten=True),
    "machiko": lambda: machi(E, (396, 98, 440, 418), (412, 123, 420, 130), (426, 123, 433, 130), (413, 120, 421, 123), (427, 120, 433, 123), (419, 134, 427, 137)),
    "miyakobito": lambda: machi(KARE, (172, 8, 210, 192), (186, 36, 194, 40), (199, 36, 204, 40), (187, 32, 196, 35), (198, 32, 204, 35), (193, 45, 199, 48), nibai=True),
    "mizuko": lambda: machi(("npc_mizuko.png", 2.46, -299.3, -134.5), (125, 57, 172, 148), (143, 82, 150, 88), (156, 82, 161, 88), (141, 79, 147, 82), (156, 79, 162, 82), (147, 92, 158, 98), warai=True),
    "ko": lambda: machi(P4, (273, 101, 311, 291), (291, 123, 298, 129), (279, 123, 285, 129), (290, 119, 299, 123), (279, 120, 285, 123), (285, 131, 290, 135), hanten=True, nozoku=[[(240, 138), (272, 138), (272, 180), (240, 180)]]),
    "kogashira": lambda: machi(("chibi_sheet7.jpg", 382), (268, 22, 336, 302), (294, 61, 298, 68), (277, 61, 281, 68), (291, 56, 302, 60), (275, 56, 282, 60), (280, 75, 294, 82), hanten=True, tenme=True, hige=True),
}
HITO.update({n: f for n, f in MACHI.items()})
