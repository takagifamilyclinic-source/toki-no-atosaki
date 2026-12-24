# 楽譜（その2）：地下と海の底、むかしの時代、静かな場面。
# もう1つの節は、わらべ歌「いさり、いさり、灯をさげて。だれを釣るやら、夜の浜」。文句がそのまま乗る8小節（ニ短調）。
from engine import Track
from score_a import UTA, NAKA

SCORES = {}
ISARI = "d5:1 d5 c5:2, | d5:1 d5 a4:2, | c5:1 d5 c5 a4 | g4:3, r:1 | a4:1 c5 d5 f5 | d5:1 c5 d5:2, | c5:1 a4 c5 d5 | d5:3, r:1 |"


def score(f):
    SCORES[f.__name__.rstrip("_")] = f
    return f


@score
def cellar():
    # 地下。しずくと、遠いわらべ歌
    T = Track("cellar", 60, room="cave", lufs=-20.5, title="灯の根もと")
    ch = T.chords(1, "Dm | Dm | Bbmaj7 | A7sus4 | Dm | Bbmaj7 | Gm6/Bb | A | Dm | Bbmaj7 | F | Gm | Dm7 | Bb | Am7 | Dm | Dm | Dm/C | Bbmaj7 | A7sus4:2 A:2 | Dm | Gm6/Bb | Em7b5 | A7b9")
    T.part("pl", "piano", g=-1, rev=0.6, vel=0.4); T.part("ph", "piano", g=-7, rev=0.9, vel=0.35, pan=-0.35); T.part("ph2", "glock", g=-14, rev=1.0, vel=0.25, pan=0.45)
    T.part("vt", "vctrem", g=-9, rev=0.5, vel=0.32); T.part("cb", "cb", g=-5, rev=0.4, vel=0.42); T.part("vb", "vibow", g=-6, rev=0.7, vel=0.4)
    T.part("bc", "clar", g=0, rev=0.65, vel=0.45); T.part("bn", "bsn", g=-1, rev=0.65, vel=0.42); T.part("va", "vla", g=-8, rev=0.6, vel=0.36); T.part("gc", "gc", g=-10, rev=0.7, vel=0.25)
    for i, c in enumerate(ch):
        if i % 2 == 0: r = 38 + ((c.bass - 38) % 12); T.emit("pl", c.at, r - 12 if r > 45 else r, 7.5, 0.42); T.emit("pl", c.at + 2, r + 7 if (r + 7) % 12 in c.pcs else r + 12, 5.5, 0.3)
    drip = [(0.5, 81), (2.0, 86), (3.5, 77), (6.0, 89), (9.5, 81), (11.0, 74), (14.5, 86), (17.0, 82), (18.5, 77), (22.0, 88), (25.0, 81), (27.5, 86), (30.5, 85), (33.0, 77), (36.5, 84), (41.0, 89), (44.5, 81), (48.0, 86), (52.5, 82), (57.0, 77), (60.5, 88), (64.0, 81), (67.5, 86), (70.0, 84), (74.5, 82), (77.5, 85), (81.0, 81), (85.5, 82), (88.0, 86), (91.5, 85), (94.0, 88)]
    for i, (b, m) in enumerate(drip): T.emit("ph" if i % 3 else "ph2", b, m if i % 3 else m + 12, 2.5, 0.28 + 0.1 * (i % 2))
    T.pad("vt", ch, "d3", "c4", 2, vel=0.3); T.bass("cb", ch, "r:4", lo="e1", vel=0.4)
    T.add("bc", 9, ISARI, oct=-1, mel=True); T.add("bn", 17, "d4:1 d4 c4:2, | d4:1 d4 a3:2, | f3:3, r:1 | r:2 e3:1 c#3:1 | d3:3, r:1 | r:4 | g3:1 bb3 d4:2 | c#4:4, |", mel=True)
    T.add("vb", 1, "a4:8 | | d5:4 | e5:4, | f5:8 | | d5:4 | c#5:4, |"); T.add("vb", 21, "a4:4 | bb4:4 | d5:4 | c#5:4, |")
    T.pad("va", ch[8:16], "a3", "f4", 2, vel=0.34)
    for b in (1, 5, 9, 13, 17, 21): T.hit("gc", b, vel=0.2)
    T.dyn("vt", (1, -10), (4, -2), (7, -6), (12, 0), (16, -8), (20, 0), (24.9, -4)); T.dyn("va", (9, -10), (12, 0), (15, 0), (17, -10))
    return T


@score
def deep():
    # 沈塔と、灯の芯。海の底で、数え歌がひどくゆっくり聞こえる
    T = Track("deep", 54, room="deep", lufs=-20.5, title="沈んだ灯台")
    ch = T.chords(1, "C#m9 | C#m9 | Amaj9 | Amaj9 | F#m9 | F#m9 | G#sus4 | G#sus4 | C#m9 | B/D# | Emaj9 | E/G# | Amaj9 | F#m9 | G#7sus4 | G#sus4 | Amaj9 | B/A | G#m7 | C#m9 | F#m9 | Amaj9 | G#sus4 | G#sus4")
    T.part("gs", "glass", g=-7, rev=0.7, vel=0.45); T.part("ps", "psalb", g=0, rev=0.8, vel=0.5); T.part("vb", "vibow", g=-4, rev=0.7, vel=0.42); T.part("og", "organ", g=-9, rev=0.6, vel=0.35, lp=1400)
    T.part("cb", "cb", g=-3, rev=0.4, vel=0.45); T.part("vc", "vc", g=-6, rev=0.55, vel=0.38); T.part("hp", "harp", g=-4, rev=0.7, vel=0.35); T.part("gc", "gc", g=-9, rev=0.5, vel=0.22); T.part("ch", "chime", g=-6, rev=0.8, vel=0.32); T.part("gg", "gong2", g=-16, rev=0.7, vel=0.3)
    T.pad("og", ch, "c#3", "b3", 3, vel=0.32); T.bass("cb", ch, "r:4", lo="e1", vel=0.42); T.pad("vc", ch[8:22], "g#2", "e4", 2, vel=0.36)
    T.add("ps", 5, "f#5:3 e5:1 | b4:4, | c#5:2 d#5:2 | f#5:3 d#5:1 | e5:4, |", mel=True)
    T.add("ps", 11, "f#5:3 g#5:1 | b5:3 g#5:1 | e5:4, | r:4 | b4:3 c#5:1 | b4:4, |", mel=True)
    T.add("ps", 17, "a5:3 g#5:1 | f#5:2 d#5:2 | f#5:2 d#5:1 b4 | c#5:4, | b4:2 c#5:2 | e5:4 | d#5:4 | _:4, |", mel=True)
    T.add("vb", 1, "e5:8 | | c#5:8 | |"); T.add("vb", 9, "g#4:4 | f#4 | g#4:8 | | e5:8 | | c#5:4 | d#5 |"); T.add("gs", 3, "g#5:8 | |"); T.add("gs", 15, "f#5:8 | |"); T.add("gs", 21, "g#5:8 | | f#5:8 | |")
    for b, n in [(2, "c#3 g#3 e4 b4:5"), (6, "f#3 c#4 a4 g#4:5"), (10, "d#3 b3 f#4 b4:5"), (14, "f#3 c#4 g#4 a4:5"), (18, "a3 e4 b4 d#5:5"), (22, "a3 e4 b4 g#5:5")]: T.add("hp", b, "r:.5 " + n.replace(" ", ":.5 ", 1), vel=0.32)
    for b in range(1, 25): T.hit("gc", b, vel=0.22); T.hit("gc", b, at=0.6, vel=0.13)
    T.add("ch", 4, "r:2 g#5:2 | | | | r:1 d#6:3", vel=0.25); T.add("ch", 16, "r:2 c#6:2", vel=0.25); T.add("ch", 20, "r:2 g#5:1 b5:1", vel=0.25)
    for b in (1, 9, 17): T.hit("gg", b, vel=0.25)
    T.dyn("ps", (5, -3), (8, 0), (11, 0), (17, 1.5), (20, 0), (24, -4))
    return T


@score
def past():
    # 300年前。橋を架けている町の、野良仕事の踊り（ホ調のドリア）
    T = Track("past", 104, room="open", lufs=-17.5, title="橋を架ける")
    A = "Em | D | Em | Bm7 | A | D | Em:2 D:2 | Em"; B = "Em | D | G | A | A | G | D | Em"
    MA = "e4:1.5 f#4:.5 g4:1 b4 | a4:1 g4:.5 f#4 d4:2, | e4:1.5 f#4:.5 g4:1 a4 | b4:3, d5:1 | e5:1 d5:.5 b4 c#5:1 a4 | b4:1 a4:.5 g4 f#4:1 d4 | g4:1 f#4:.5 e4 f#4:1 d4 | e4:3, r:1 |"
    MB = "e5:1.5 f#5:.5 g5:1 e5 | f#5:1 e5:.5 d5 a4:2, | e5:1.5 d5:.5 b4:1 g4 | a4:3, b4:1 | c#5:1 b4:.5 a4 e5:1 c#5 | d5:1 c5:.5 b4 g4:2, | a4:1 g4:.5 f#4 d4:1 f#4 | e4:3, r:1 |"
    ci = T.chords(1, "Em | Em | D/E | Em"); a1 = T.chords(5, A); a2 = T.chords(13, A); b1 = T.chords(21, B); a3 = T.chords(29, A); b2 = T.chords(37, B); br = T.chords(45, "Em | D/E | Em | D/E")
    T.part("st", "strum", g=-1, rev=0.22, vel=0.5); T.part("ps", "psal", g=-4, rev=0.35, vel=0.45); T.part("rec", "rec", g=1.5, rev=0.32, vel=0.62); T.part("ar", "arec", g=-2, rev=0.34, vel=0.55); T.part("vn", "solovn", g=-2, rev=0.34, vel=0.55)
    T.part("va", "vla", g=-7, rev=0.35, vel=0.4); T.part("vc", "vc", g=-6, rev=0.3, vel=0.45); T.part("bn", "bsn", g=-3, rev=0.25, vel=0.5)
    T.part("fr", "frame", g=-4, rev=0.28, vel=0.5); T.part("fm", "framem", g=-7, rev=0.25, vel=0.45); T.part("fs", "frames", g=-7, rev=0.28, vel=0.45); T.part("cp", "clap", g=-9, rev=0.35, vel=0.5); T.part("tb", "tamb", g=-9, rev=0.28, vel=0.4)
    for cs, v in [(ci, 0.4), (a1, 0.42), (a2, 0.46), (b1, 0.44), (a3, 0.5), (b2, 0.52), (br, 0.44)]:
        for c in cs:
            k = 0.0
            for p in "x.xox.xo" if c.dur > 2 else "x.xo":
                if p != ".":
                    t = c.tones(52, 3) if p == "x" else c.tones(59, 2)
                    for i, m in enumerate(t): T.emit("st", c.at + k, m, 0.5, v * (1 if p == "x" else 0.75) + (0.1 if k == 0 else 0), strum=i)
                k += 0.5
    T.add("rec", 5, MA, mel=True); T.add("rec", 13, MA, mel=True); T.add("ar", 13, "b4:1.5 b4:.5 e5:1 e5 | f#5:1 e5:.5 d5 a4:2, | b4:1.5 b4:.5 e5:1 e5 | f#5:3, f#5:1 | a5:1 f#5:.5 e5 e5:1 c#5 | d5:1 d5:.5 b4 a4:1 a4 | b4:1 a4:.5 g4 a4:1 a4 | b4:3, r:1 |", vel=0.45)
    T.add("rec", 21, MB, mel=True); T.add("vn", 29, MA, oct=1, mel=True); T.add("rec", 29, MA, vel=0.55); T.add("rec", 37, MB, mel=True); T.add("vn", 37, MB, vel=0.5); T.add("ar", 37, "g5:1.5 a5:.5 b5:1 g5 | a5:1 g5:.5 f#5 d5:2, | g5:1.5 g5:.5 d5:1 b4 | c#5:3, d5:1 | e5:1 d5:.5 c#5 a5:1 e5 | g5:1 e5:.5 d5 b4:2, | d5:1 b4:.5 a4 a4:1 a4 | b4:3, r:1 |", vel=0.42)
    T.arp("ps", b1 + a3, "0 2 1 3 2 4 3 1", lo="b4", vel=0.36, ring=True)
    T.pad("va", a2 + b1 + a3 + b2, "e3", "d4", 2, vel=0.4); T.bass("vc", a2 + b1 + a3 + b2, "r:4", lo="d2", vel=0.44); T.bass("bn", a1 + br, "r:2' 5:1' r:1'", lo="a1", vel=0.45)
    T.drums("fr", 1, "X..x..x.", rep=4, vel=0.42); T.drums("fr", 5, "X..x..x.", rep=16, vel=0.44); T.drums("fr", 21, "X...x...", rep=8, vel=0.42); T.drums("fr", 29, "X..x..x.", rep=20, vel=0.5)
    T.drums("fm", 5, "..o.x..o", rep=16, vel=0.4); T.drums("fm", 29, "..o.x..o", rep=20, vel=0.45); T.drums("fs", 21, "..x...xo", rep=8, vel=0.36); T.drums("fs", 37, "..x.o.xo", rep=12, vel=0.42)
    T.drums("cp", 29, "....x...", rep=16, vel=0.45); T.drums("cp", 45, "....x..x", rep=4, vel=0.4); T.drums("tb", 37, "o.x.o.x.", rep=8, vel=0.38)
    T.loop = (5, 49)
    return T


@score
def sail():
    # 150年前。帆を張る者たちの、かけあいの歌
    T = Track("sail", 288, meter=6, room="open", lufs=-17.0, title="帆を張れ")
    A = "G | G | C | G | G | Em | D7 | G"; B = "C | G/B | C | A7:3 D:3 | C | G | Am:3 D7:3 | G"; C = "Gadd9 | C | Em7 | Dsus4:3 D:3 | Cmaj7 | Am7 | Cadd9:3 D7sus4:3 | G"
    MA = "d5:2 b4:1 g4:2 a4:1 | b4:2 d5:1 g5:3, | e5:2 c5:1 e5:2 g5:1 | d5:5, r:1 | d5:2 b4:1 g4:2 a4:1 | b4:2 d5:1 e5:2 d5:1 | c5:2 a4:1 f#4:2 a4:1 | g4:5, r:1 |"
    MB = "g5:2 f#5:1 e5:2 d5:1 | e5:2 d5:1 b4:3, | g5:2 f#5:1 e5:2 d5:1 | c#5:2 e5:1 d5:3, | g5:2 f#5:1 e5:2 g5:1 | d5:2 b4:1 g4:2 b4:1 | c5:2 e5:1 d5:2 f#4:1 | g4:5, r:1 |"
    U6 = "a4:3 g4:1 d4:2 | e4:2 g4:1 a4:2 g4:1 | a4:2 b4:1 d5:2 b4:1 | a4:5, r:1 | c5:2 b4:1 a4:2 g4:1 | a4:2 g4:1 e4:3 | d4:2 e4:1 g4:2 a4:1 | g4:5, r:1 |"
    H = "b4:2 g4:1 d4:2 f#4:1 | g4:2 b4:1 b4:3, | c5:2 g4:1 c5:2 e5:1 | b4:5, r:1 | b4:2 g4:1 d4:2 f#4:1 | g4:2 b4:1 g4:2 b4:1 | a4:2 f#4:1 d4:2 c4:1 | b3:5, r:1 |"
    ci = T.chords(1, "G | G | C/G | G"); s = [T.chords(5, A), T.chords(13, A), T.chords(21, B), T.chords(29, C), T.chords(37, A), T.chords(45, B), T.chords(53, "G | C/G | G | D7")]
    T.part("hm", "hmca", g=0, rev=0.3, vel=0.6); T.part("vn", "solovn", g=0.5, rev=0.32, vel=0.62); T.part("st", "strum", g=-3, rev=0.2, vel=0.5); T.part("cb", "cbpz", g=-1, rev=0.16, vel=0.62); T.part("cl", "clar", g=-3, rev=0.3, vel=0.5); T.part("pc", "picc", g=-7, rev=0.35, vel=0.45)
    T.part("bn", "bsn", g=-3, rev=0.25, vel=0.5); T.part("cj", "cajon", g=-6, rev=0.2, vel=0.5); T.part("cjh", "cajonh", g=-10, rev=0.2, vel=0.45); T.part("cp", "clap", g=-9, rev=0.35, vel=0.5); T.part("tb", "tamb", g=-9, rev=0.25, vel=0.4); T.part("sh", "shak", g=-9, rev=0.2, vel=0.35); T.part("fh", "fharp", g=-3, rev=0.32, vel=0.45)
    for cs, v in [(ci, 0.4), (s[0], 0.42), (s[1], 0.45), (s[2], 0.46), (s[4], 0.5), (s[5], 0.52), (s[6], 0.44)]:
        for c in cs:
            for k in range(0, int(c.dur), 3):
                for d, q in ((1, 1.0), (2, 0.72)):
                    for i, m in enumerate(c.tones(59, 3)): T.emit("st", c.at + k + d, m, 0.8, v * q, strum=i)
    T.arp("fh", s[3], "b 2 3 4 3 2", step=1, lo="g3", vel=0.42)
    T.bass("cb", ci + s[0] + s[1] + s[2] + s[4] + s[5] + s[6], "r:3 5:3", lo="d2", vel=0.58); T.bass("cb", s[3], "r:6", lo="d2", vel=0.45)
    T.add("hm", 5, MA, mel=True); T.add("vn", 13, MA, mel=True); T.add("hm", 13, H, vel=0.42); T.add("hm", 21, MB, mel=True); T.add("cl", 21, "e5:3 c5 | d5:3 g4, | e5:3 c5 | a4:3 f#4, | e5:3 c5 | b4:3 d5 | a4:3 c5 | b4:5, r:1 |", vel=0.45)
    T.add("vn", 29, U6, mel=True, vel=0.6); T.add("cl", 33, "e4:6 | e4 | g4:3 f#4 | d4:5, r:1 |", vel=0.42)
    T.add("hm", 37, MA, mel=True); T.add("vn", 37, MA, vel=0.55); T.add("pc", 37, MA, oct=1, vel=0.4); T.add("vn", 45, MB, mel=True); T.add("hm", 45, MB, vel=0.5); T.add("pc", 45, MB, oct=1, vel=0.38); T.bass("bn", s[1] + s[2] + s[4] + s[5], "r:2' 5:1' r:2' 5:1'", lo="a1", vel=0.44)
    T.drums("cj", 3, "x..x..", step=1, rep=26, vel=0.45); T.drums("cj", 29, "x.....", step=1, rep=8, vel=0.35); T.drums("cj", 37, "X..x.o", step=1, rep=20, vel=0.5); T.drums("cjh", 13, "..o..x", step=1, rep=16, vel=0.4); T.drums("cjh", 37, "..o..x", step=1, rep=20, vel=0.45)
    T.drums("cp", 1, "...x..", step=1, rep=4, vel=0.45); T.drums("cp", 37, "...x..", step=1, rep=16, vel=0.5); T.drums("cp", 53, "...x..", step=1, rep=4, vel=0.45); T.drums("tb", 21, "o.ox.o", step=1, rep=8, vel=0.34); T.drums("tb", 45, "o.ox.o", step=1, rep=8, vel=0.42); T.drums("sh", 5, "xooxoo", step=1, rep=24, vel=0.3)
    T.loop = (5, 57)
    return T


@score
def oya():
    # 20年前。若い父と母のいた潮待
    T = Track("oya", 78, room="hall", lufs=-18.5, title="二十年まえの夕飯")
    T.tempo((1, 74), (5, 78), (12.5, 78), (12.95, 70), (13.05, 79), (20.5, 79), (20.95, 71), (21.05, 80), (28, 79), (28.95, 66), (29.05, 75), (35.5, 73), (36.95, 62))
    A = "F | Am7 | Bbmaj7 | C7sus4:2 C:2 | Dm7 | Bbmaj7 | Gm7:2 C7:2 | F"; B = "Dm7 | Am7 | Bbmaj7 | C | F/A | Bb:2 Bbm6:2 | F/C:2 C7sus4:2 | F"
    MA = "c5:1.5 a4:.5 f4:1 g4 | a4:1 c5 e5:2, | d5:1.5 c5:.5 bb4:1 f4 | g4:3, r:1 | c5:1.5 a4:.5 f4:1 g4 | a4:1 c5 f5:2, | d5:1 c5:.5 bb4 g4:1 bb4 | a4:3, r:1 |"
    MB = "f5:1.5 e5:.5 d5:1 a4 | c5:1 d5:.5 c5 a4:2, | bb4:1 d5 f5 a5 | g5:3, r:1 | a5:1.5 g5:.5 f5:1 c5 | d5:1 f5 db5 bb4 | c5:1.5 a4:.5 g4:1 a4 | f4:3, r:1 |"
    ci = T.chords(1, "Fadd9 | Bbmaj7/F | Fadd9 | Bbmaj7/F"); a1 = T.chords(5, A); a2 = T.chords(13, A); b1 = T.chords(21, B); a3 = T.chords(29, A)
    T.part("pr", "piano", g=1, rev=0.34, vel=0.55); T.part("pl", "piano", g=-3, rev=0.32, vel=0.42); T.part("sv", "solovn", g=0.5, rev=0.45, vel=0.55); T.part("cl", "clar", g=-0.5, rev=0.42, vel=0.52); T.part("vn", "vln", g=-4, rev=0.45, vel=0.42); T.part("va", "vla", g=-4, rev=0.45, vel=0.42); T.part("vc", "vc", g=-3, rev=0.4, vel=0.48); T.part("cb", "cb", g=-6, rev=0.3, vel=0.42); T.part("gl", "glock", g=-14, rev=0.6, vel=0.22)
    P = "b 2 4 5 4 5 4 2"
    T.arp("pl", ci + a1, P, lo="f3", vel=0.38, acc=0.08); T.arp("pl", a2 + b1, "b 2 4 5 6 5 4 2", lo="f3", vel=0.42, acc=0.08); T.arp("pl", a3, P, lo="f3", vel=0.34, acc=0.06)
    T.add("pr", 1, "r:2 c6:1 g5:1 | r:2 a5:1 d5:1 | r:2 c6:1 g5:1 | r:4 |", vel=0.35)
    T.add("pr", 5, MA, mel=True); T.add("cl", 13, MA, mel=True); T.add("pr", 13, "r:3 a5:.5 c6 | r:3 g5:.5 e5 | r:3 a5:.5 f5 | r:2 c6:.5 bb5 g5:1 | r:3 a5:.5 c6 | r:3 a5:.5 c6 | r:2 g5:1 e5:1 | r:1 f5:.5 a5 c6:2 |", vel=0.36)
    T.add("sv", 21, MB, mel=True); T.add("vc", 21, "a3:2 f3 | e3:2 c3 | d3:2 f3 | e3:3, c3:1 | c3:2 a2 | bb2:2 db3 | c3:4 | a2:3, r:1 |", vel=0.5); T.pad("vn", b1, "c4", "a4", 2, vel=0.38); T.pad("va", a2 + b1, "f3", "d4", 2, vel=0.38); T.bass("cb", a2 + b1, "r:4", lo="e1", vel=0.4)
    T.add("pr", 29, MA, mel=True, vel=0.48); T.pad("va", a3[4:], "f3", "d4", 2, vel=0.3); T.add("gl", 36, "r:2 a6:1 c7:1", vel=0.2)
    T.dyn("va vn cb", (13, -8), (16, -2), (21, 0), (27, 1), (29, -5), (37, -8)); T.dyn("sv", (21, -1), (25, 1.5), (28.8, -2))
    T.loop = (5, 37)
    return T


@score
def omoi():
    # 静かに話す場面。数え歌を、和音だけ変えて
    T = Track("omoi", 60, room="hall", lufs=-20.5, title="言わなかったこと")
    T.tempo((1, 58), (8.5, 60), (8.95, 52), (9.05, 60), (16.5, 61), (16.95, 53), (17.05, 61), (23.6, 58), (24.95, 48))
    c1 = T.chords(1, "Bm9 | Gmaj7 | D/F# | A | Em9 | Em7/D | Gmaj7:2 A7sus4:2 | Bm7"); c2 = T.chords(9, "Bm9 | Gmaj7 | F#m7 | Bm7:2 E9/G#:2 | Gmaj7 | Em7 | D/A:2 A7sus4:2 | D:2 A/C#:2"); c3 = T.chords(17, "Bm7 | Gmaj7 | Em7 | A | D/F# | G | Gm6:2 A7sus4:2 | Dsus2")
    T.part("pr", "piano", g=1, rev=0.42, vel=0.45); T.part("pl", "piano", g=-3, rev=0.4, vel=0.32); T.part("sv", "solovn", g=0, rev=0.5, vel=0.48); T.part("vn", "vln", g=-6, rev=0.5, vel=0.36); T.part("va", "vla", g=-5, rev=0.5, vel=0.36); T.part("vc", "vc", g=-4, rev=0.45, vel=0.42); T.part("hp", "harp", g=-6, rev=0.5, vel=0.32)
    for c in c1 + c2: r = 38 + ((c.bass - 38) % 12); T.emit("pl", c.at, r, c.dur + 0.5, 0.34); [T.emit("pl", c.at + 0.5 * (i + 1), m, c.dur - 0.5 * (i + 1) + 0.5, 0.26) for i, m in enumerate(c.tones(54, 3))]
    T.add("pr", 1, UTA, mel=True); T.add("sv", 9, UTA, mel=True); T.add("sv", 17, "f#5:1.5 g5:.5 a5:2 | b5:1 a5 f#5:2 | e5:1.5 f#5:.5 g5:1 f#5 | e5:3, a4:1 | f#5:1.5 g5:.5 a5:1 d6 | b5:1.5 a5:.5 f#5:2 | e5:1 d5 b4 d5 | e5:4, |", mel=True, vel=0.52)
    T.pad("va", c2 + c3, "g3", "e4", 2, vel=0.34); T.pad("vn", c3, "d4", "b4", 2, vel=0.34); T.bass("vc", c2 + c3, "r:4", lo="d2", vel=0.4); T.arp("hp", c3, "b 2 4 5 6 5 4 2", lo="d3", vel=0.32)
    T.dyn("va vc", (9, -8), (12, -2), (17, 0), (22, 1), (25, -8)); T.dyn("sv", (9, -2), (13, 0), (17, 0), (21.5, 2), (24, -3))
    return T
