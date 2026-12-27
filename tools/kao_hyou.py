# 顔の部品の表（tools/kao.py が読む）。数字は、その人を切り出した絵の中の点の位置
# 表情＝(目, 眉, 口, 話す時の口)
KAO = {
    "futsu": ("me_futsu", "ma_futsu", "ku_futsu", "ku_hanasu"),
    "warau": ("me_futsu", "ma_yuru", "ku_warau", "ku_warai_hanasu"),
    "nikkori": ("me_nikkori", "ma_yuru", "ku_warau", "ku_warai_hanasu"),
    "ikaru": ("me_niramu", "ma_ikaru", "ku_he", "ku_kuishibaru"),
    "sakebu": ("me_niramu", "ma_ikaru", "ku_hanasu", "ku_sakebu"),
    "odoroku": ("me_hiraku", "ma_ageru", "ku_o", "ku_hanasu"),
    "kanashii": ("me_sageru", "ma_komaru", "ku_he", "ku_he_hanasu"),
    "fuseru": ("me_fuseru", "ma_komaru", "ku_futsu", "ku_he_hanasu"),
    "tojiru": ("me_tojiru", "ma_futsu", "ku_futsu", "ku_hanasu"),
    "komaru": ("me_futsu", "ma_komaru", "ku_he", "ku_hanasu"),
    "aseru": ("me_sageru", "ma_komaru", "ku_he_hanasu", "ku_sakebu"),  # 眉を下げて、大きな声
}


def kuchi(x, y):
    """口の部品。x, y＝もとの絵の口の、左から2点めと、その1つ上の行"""
    return {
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
