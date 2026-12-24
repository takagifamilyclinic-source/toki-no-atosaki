# 楽譜（その1）：主題と、いまの潮待。
# 主題は「灯台守の数え歌」。歌の文句（ひとつ 日暮れに 舟かぞえ／出たのと入るの 合わせとけ）がそのまま乗る8小節。
# 出だしの5つの音（ミ レ ラ シ レ）は、鐘の5つと同じ節。暮れ残りの曲では、5つめが鳴らない。
from engine import Track

SCORES = {}


def score(f):
    SCORES[f.__name__.rstrip("_")] = f
    return f


# ニ長調の主題（1番ぶん8小節）と、歌に無い中ほど8小節
UTA = "e5:1.5 d5:.5 a4:2 | b4:1 d5 e5 d5 | e5:1.5 f#5:.5 a5:1 f#5 | e5:4, | g5:1.5 f#5:.5 e5:1 d5 | e5:1 d5 b4:2 | a4:1.5 b4:.5 d5:1 e5 | d5:4, |"
NAKA = "f#5:1.5 g5:.5 a5:2 | b5:1 a5 f#5:2 | e5:1.5 f#5:.5 g5:1 f#5 | e5:3, a4:1 | f#5:1.5 g5:.5 a5:1 d6 | c#6:1 b5 a5:2 | b5:1 a5 f#5 e5 | e5:4, |"


@score
def title():
    T = Track("title", 72, room="big", lufs=-18.5, title="灯台守の数え歌")
    T.tempo((1, 70), (5, 72), (12.4, 72), (12.95, 64), (13.05, 72), (20.3, 73), (20.95, 66), (21.05, 74), (27, 74), (28.95, 58), (29.05, 68), (35, 67), (36.95, 58))
    c1 = T.chords(1, "Dadd9 | Gmaj7/D | Dadd9 | Gmaj7/D")
    c2 = T.chords(5, "Dadd9 | Gmaj7 | Bm7 | Asus4:2 A:2 | Gmaj7 | Em7 | Gadd9:2 A7sus4:2 | Dadd9")
    c3 = T.chords(13, "D/F# | Gmaj9 | F#m7 | Bm7:2 E9/G#:2 | Gmaj7 | Em7 | D/A:2 A7sus4:2 | D:2 D/C:2")
    c4 = T.chords(21, "Bm7 | Gmaj7 | Em7 | A | D/F# | A/G | F#m7:2 Bm7:2 | Em7:2 A7sus4:1 A7:1")
    c5 = T.chords(29, "Dadd9 | G/B | Bm7 | Asus4:2 A:2 | Gmaj7 | Gm6 | D/A:2 A7sus4:2 | Dadd9")
    T.part("bell", "tbell", g=-10, rev=0.7, pan=0.35, vel=0.3)
    T.part("harp", "harp", g=-1, rev=0.35, vel=0.5)
    T.part("fl", "flute", g=1.5, rev=0.42, vel=0.62)
    T.part("oca", "ocar", g=-1, rev=0.5, vel=0.55)
    T.part("vn", "vln", g=2, rev=0.42, vel=0.6)
    T.part("ob", "oboe", g=-4, rev=0.42, vel=0.5)
    T.part("va", "vla", g=-4, rev=0.42, vel=0.5)
    T.part("vc", "vc", g=-1, rev=0.38, vel=0.55)
    T.part("vcm", "vc", g=-1, rev=0.4, vel=0.6, pan=0.2)
    T.part("cb", "cb", g=-4, rev=0.3, vel=0.5)
    T.part("hn", "horn", g=-5, rev=0.55, vel=0.45)
    T.part("tim", "taiko", g=-8, rev=0.5)
    T.part("cy", "swell4", g=-10, rev=0.4)
    T.part("gl", "glock", g=-9, rev=0.6, vel=0.35)
    # はじめ：遠い鐘が4つ。5つめは鳴らない
    T.add("bell", 1, "e5:2 d5 | a4 b4:6")
    T.arp("harp", c1, "b 3 4 5 6 5 4 3", lo="d3", vel=0.42)
    T.add("gl", 3, "r:3 a6:1 | r:2 f#6:2", vel=0.25)
    # 1番：笛と竪琴
    T.add("fl", 5, UTA, mel=True)
    T.arp("harp", c2, "b 3 4 5 6 5 4 3", lo="d3", vel=0.45)
    T.pad("va", c2[3:], "g3", "e4", 2, vel=0.4)
    T.bass("vc", c2[3:], "r:4", lo="g2", vel=0.4)
    T.dyn("va vc", (8, -8), (10, -4), (12.8, -2), (13, 0), (36, 0), (37, -6))
    # 2番：弦とオーボエ。低い弦が、別の節で寄りそう
    T.add("vn", 13, UTA, mel=True)
    T.add("ob", 13, UTA)
    T.add("vcm", 13, "a3:3 f#3:1 | g3:2 b3:2 | c#4:3 a3:1 | b3:2 g#3:2 | g3:3 d3:1 | e3:2 g3 | f#3:2 g3 | f#3:4, |")
    T.pad("va", c3, "a3", "f#4", 2, vel=0.45)
    T.bass("cb", c3, "r:4", lo="e1", vel=0.5)
    T.arp("harp", c3, "b 2 3 4 5 4 3 2", lo="d3", vel=0.5)
    # 中ほど：いちばん広がる所
    T.add("vn", 21, NAKA, vel=0.78, mel=True)
    T.add("fl", 21, NAKA, vel=0.62)
    T.add("hn", 21, "d4:4 | b3:2 d4 | b3:2 d4 | c#4:4, | a3:2 d4 | e4:4 | c#4:2 d4 | d4:3 c#4:1 |", vel=0.55)
    T.pad("va", c4, "g3", "f#4", 3, vel=0.55)
    T.bass("vc", c4, "r:2 5:1 8:1", lo="d2", vel=0.55)
    T.bass("cb", c4, "r:4", lo="e1", vel=0.6)
    T.arp("harp", c4, "b 2 4 5 7 5 4 2", lo="d3", vel=0.55)
    T.hit("cy", 21, vel=0.4); T.hit("cy", 25, vel=0.5)
    T.timp("tim", 20, "a2", at=2, vel=0.3, roll=2); T.timp("tim", 21, "b2", vel=0.4); T.timp("tim", 24, "a2", at=2, vel=0.35, roll=2); T.timp("tim", 25, "f#2", vel=0.45)
    # 3番：小さな笛。母のいる土地の色が、ひと所だけかげる
    T.add("oca", 29, UTA.replace("b4:2 |", "bb4:2 |"), mel=True)
    T.arp("harp", c5, "b 3 4 5 6 5 4 3", lo="d3", vel=0.42)
    T.pad("va", c5, "g3", "e4", 2, vel=0.36)
    T.bass("vc", c5, "r:4", lo="d2", vel=0.36)
    T.add("gl", 36, "r:2 a6:1 d7:1", vel=0.22)
    T.dyn("harp", (1, -5), (4.5, -1), (13, 0), (28, 1), (29, -3), (36.9, -4))
    T.dyn("vn", (13, -2), (16, 0), (18, 0), (20.8, 1), (22, 2), (26, 3), (28.5, -3))
    return T


@score
def port():
    # いまの潮待：のんびりした昼の港。中ほどで、だれも文句を知らない数え歌がそっと鳴る
    T = Track("port", 90, room="open", lufs=-18.5, title="潮待")
    T.tempo((1, 90), (18.5, 90), (19, 86), (26.5, 87), (27, 91), (34.4, 90), (35, 84))
    A = "G | Em7 | Cadd9 | D7sus4:2 D:2 | G/B | Cmaj7 | Am7:2 D7:2 | G"
    B = "Gadd9 | C | Em7 | Dsus4:2 D:2 | Cmaj7 | Am7 | Cadd9:2 D7sus4:2 | G"
    ci = T.chords(1, "G | Cmaj7"); a1 = T.chords(3, A); a2 = T.chords(11, A); b1 = T.chords(19, B); a3 = T.chords(27, A)
    MEL = "b4:1 d5:.5 e5 d5:1 b4 | a4:1 b4:.5 a4 g4:2, | e4:1 g4:.5 a4 b4:1 d5 | a4:3, r:1 | b4:1 d5:.5 e5 g5:1 f#5 | e5:1 d5:.5 b4 d5:2, | c5:1 b4:.5 a4 f#4:1 a4 | g4:3, r:1 |"
    MEL2 = "b4:1 d5:.5 e5 d5:1 g5 | f#5:1 e5:.5 d5 e5:2, | c5:1 e5:.5 g5 f#5:1 e5 | d5:3, r:1 | g5:1 f#5:.5 e5 d5:1 b4 | c5:1 b4:.5 c5 e5:2, | c5:1 b4:.5 a4 f#4:1 a4 | g4:3, r:1 |"
    T.part("fh", "fharp", g=0, rev=0.3, vel=0.5, pan=0.2)
    T.part("oca", "ocar", g=0, rev=0.38, vel=0.55)
    T.part("fl", "flute", g=0.5, rev=0.4, vel=0.55)
    T.part("rec", "rec", g=-4, rev=0.38, vel=0.45)
    T.part("cl", "clar", g=0.5, rev=0.42, vel=0.6)
    T.part("st", "strum", g=-6, rev=0.28, vel=0.4)
    T.part("cb", "cbpz", g=-2, rev=0.2, vel=0.55)
    T.part("va", "vla", g=-6, rev=0.42, vel=0.42)
    T.part("vn", "vln", g=-5, rev=0.42, vel=0.42)
    T.part("fr", "frame", g=-9, rev=0.25, vel=0.4)
    T.part("sh", "shak", g=-8, rev=0.2, vel=0.4)
    T.part("gl", "glock", g=-10, rev=0.5, vel=0.3)
    T.arp("fh", ci + a1 + a2, "b 2 4 5 3 5 4 2", lo="g3", vel=0.46)
    T.arp("fh", b1, "b 2 3 4 5 4 3 2", lo="g3", vel=0.42)
    T.arp("fh", a3, "b 2 4 5 3 5 4 2", lo="g3", vel=0.48)
    T.add("oca", 3, MEL, mel=True)
    T.add("fl", 11, MEL2, mel=True)
    T.add("rec", 11, "g4:2 b4 | a4:2 g4, | e4:2 g4 | f#4:3, r:1 | d5:2 b4 | a4:2 g4, | a4:2 f#4 | g4:3, r:1 |")
    T.add("cl", 19, UTA, tr=-7, mel=True)
    T.add("oca", 27, MEL2, mel=True, vel=0.5)
    T.add("rec", 27, MEL.replace("f#5", "d5"), oct=0, vel=0.4)
    T.bass("cb", a1 + a2, "r:1.5 5:.5 5:1 r:1", lo="d2")
    T.bass("cb", b1, "r:3 5:1", lo="d2", vel=0.45)
    T.bass("cb", a3, "r:1.5 5:.5 5:1 r:1", lo="d2")
    for c in a2 + a3:
        t = c.tones(55, 3)
        for k in (1, 3):
            if k < c.dur:
                for i, m in enumerate(t): T.emit("st", c.at + k, m, 0.5, 0.36, strum=i)
    T.pad("va", b1, "d4", "b4", 2, vel=0.42); T.pad("vn", b1[4:] + a3, "d4", "c5", 2, vel=0.36)
    T.drums("fr", 11, "x..ox.o.", rep=8); T.drums("fr", 27, "x..ox.o.", rep=8)
    T.drums("sh", 3, "xoxo xoxo", rep=16, vel=0.32); T.drums("sh", 27, "xoxo xoxo", rep=8, vel=0.32)
    T.add("gl", 26, "r:2 d6:.5 e6 g6:1", vel=0.25); T.add("gl", 34, "r:1 b5:.5 d6 g6:2", vel=0.25)
    T.dyn("va vn", (19, -6), (23, 0), (26, 0), (35, -2))
    T.loop = (3, 35)
    return T


@score
def sea():
    # 船旅。数え歌を、波にゆれる三つ拍子で
    T = Track("sea", 228, meter=6, room="big", lufs=-16.5, title="潮目を渡る")
    U6 = "e5:3 d5:1 a4:2 | b4:2 d5:1 e5:2 d5:1 | e5:2 f#5:1 a5:2 f#5:1 | e5:5, r:1 | g5:2 f#5:1 e5:2 d5:1 | e5:2 d5:1 b4:3 | a4:2 b4:1 d5:2 e5:1 | d5:5, r:1 |"
    N6 = "f#5:2 g5:1 a5:3 | b5:2 a5:1 f#5:3 | e5:2 f#5:1 g5:2 f#5:1 | e5:5, a4:1 | f#5:2 g5:1 a5:2 d6:1 | c#6:2 b5:1 a5:3 | b5:2 a5:1 f#5:2 e5:1 | e5:5, r:1 |"
    ci = T.chords(1, "D5 | Dsus2 | G/D | A/D")
    a1 = T.chords(5, "D | G | Bm7 | Asus4:3 A:3 | Gmaj7 | Em7 | G:3 A7sus4:3 | D")
    a2 = T.chords(13, "D/F# | G | F#m7 | Bm7:3 E9/G#:3 | Gmaj7 | Em7 | D/A:3 A7sus4:3 | D")
    b1 = T.chords(21, "Bm7 | Gmaj7 | Em7 | A | D/F# | A/G | F#m7:3 Bm7:3 | A7sus4:3 A7:3")
    c1 = T.chords(29, "Bbmaj7 | C | Dm7 | F/A | Bbmaj7 | C | A7sus4 | A7")
    a3 = T.chords(37, "D | G | Bm7 | A | Gmaj7 | Em7 | Gadd9:3 A7sus4:3 | D")
    T.chords(45, "D5 | Dsus2 | G/D | A/D")
    allc = ci + a1 + a2 + b1 + c1 + a3
    T.part("vn", "vln", g=2.5, rev=0.36, vel=0.72)
    T.part("fl", "flute", g=-2, rev=0.36, vel=0.6)
    T.part("sp", "vlnsp", g=-5, rev=0.3, vel=0.5, pan=-0.1)
    T.part("vs", "vlasp", g=-5, rev=0.3, vel=0.5)
    T.part("harp", "harp", g=-3, rev=0.35, vel=0.5)
    T.part("vc", "vc", g=-2, rev=0.3, vel=0.6)
    T.part("cb", "cb", g=-3, rev=0.25, vel=0.6)
    T.part("hn", "horn", g=-2.5, rev=0.5, vel=0.6)
    T.part("tp", "tpt", g=-5, rev=0.45, vel=0.62)
    T.part("tk", "taiko", g=-5, rev=0.35, vel=0.5)
    T.part("tks", "taikos", g=-10, rev=0.3, vel=0.4)
    T.part("sw", "swell2", g=-9, rev=0.35); T.part("cr", "crash", g=-9, rev=0.4)
    T.part("tb", "tamb", g=-8, rev=0.3, vel=0.4)
    T.arp("harp", ci, "b 1 2 3 4 3", step=1, lo="d3", vel=0.55)
    T.arp("sp", a1 + a2 + b1, "2 1 0 1 2 1", step=1, lo="d4", vel=0.42, ring=False, acc=0.14)
    T.arp("vs", ci + a1 + a2 + b1, "0 1 2 1 2 1", step=1, lo="f#3", vel=0.42, ring=False, acc=0.14)
    T.arp("sp", c1 + a3, "2 3 2 1 2 1", step=1, lo="d4", vel=0.55, ring=False, acc=0.16)
    T.arp("vs", c1 + a3, "0 1 2 1 2 1", step=1, lo="f#3", vel=0.52, ring=False, acc=0.16)
    T.arp("harp", b1 + a3, "0 2 4 6 4 2", step=1, lo="d3", vel=0.5)
    T.add("vn", 5, U6, mel=True, vel=0.62); T.add("fl", 5, U6)
    T.add("vn", 13, U6, mel=True, vel=0.72); T.add("fl", 13, U6.replace("e5:5, r:1", "e5:2 f#5:1 g5:2 a5:1"), oct=0, vel=0.6)
    T.add("hn", 13, "a3:3 d4:3 | d4:3 b3:3 | c#4:3 a3:3 | b3:3 g#3:3 | b3:3 d4:3 | b3:3 g3:3 | a3:3 c#4:3 | d4:5, r:1 |")
    T.add("vn", 21, N6, mel=True, vel=0.75); T.add("fl", 21, N6, vel=0.62)
    T.add("hn", 21, "d4:6 | b3:3 d4 | b3:3 e4 | c#4:5, r:1 | a3:3 d4 | e4:6 | c#4:3 d4 | d4:3 c#4 |", vel=0.62)
    # 知らない海へ出る所：金管が前へ出る
    MC = "d5:3 f5 | e5:3 g5 | f5:2 e5:1 d5:2 c5:1 | a4:5, r:1 | d5:3 f5 | g5:2 a5:1 bb5:2 a5:1 | a5:6 | _:3 a4:1 b4 c#5 |"
    T.add("hn", 29, MC, oct=-1, vel=0.78, mel=True); T.add("tp", 29, "r:6 | r:6 | r:6 | a4:1 c5 f5 a5:2, r:1 | r:6 | r:6 | e5:2 e5:1 d5:3 | c#5:5, r:1 |", vel=0.6)
    T.add("vn", 29, "f5:6 | g5:6 | a5:3 f5 | c5:6 | f5:6 | e5:3 g5 | e5:6 | _:3 a4:1 b4 c#5 |", vel=0.6)
    T.add("vn", 37, U6, mel=True, vel=0.85); T.add("fl", 37, U6, vel=0.7); T.add("tp", 37, U6, vel=0.6)
    T.add("hn", 37, "d4:3 a3 | b3:3 d4 | f#4:3 d4 | e4:3 c#4 | d4:3 b3 | e4:3 d4 | b3:3 d4 | d4:5, r:1 |", vel=0.7)
    T.bass("vc", ci + a1 + a2 + b1, "r:2 r:1? 5:2 r:1?", lo="d2", vel=0.5)
    T.bass("cb", a1 + a2 + b1, "r:3 5:3", lo="e1", vel=0.55)
    T.bass("vc", c1 + a3, "r:2! r:1 5:2 r:1", lo="d2", vel=0.6); T.bass("cb", c1 + a3, "r:3 5:3", lo="e1", vel=0.68)
    T.drums("tk", 1, "x.....|x.....|x.....|x..x.x", step=1, vel=0.35)
    T.drums("tk", 5, "x..o..|x..o.o", step=1, rep=8, vel=0.42); T.drums("tk", 21, "x..x..|x..x.x", step=1, rep=4, vel=0.48)
    T.drums("tk", 29, "X..x.x|X..x.x", step=1, rep=8, vel=0.55); T.drums("tks", 29, "x.oxoo|x.oxox", step=1, rep=8, vel=0.4)
    T.drums("tb", 13, "o.oX.o", step=1, rep=8, vel=0.35); T.drums("tb", 29, "o.oX.o", step=1, rep=16, vel=0.42)
    for b in (5, 13, 21, 29, 37): T.hit("sw", b, vel=0.35 if b < 29 else 0.55)
    T.hit("cr", 29, vel=0.4); T.hit("cr", 37, vel=0.5)
    T.arp("harp", T.chords(45, "D5 | Dsus2 | G/D | A/D"), "b 1 2 3 4 3", step=1, lo="d3", vel=0.55)
    T.arp("vs", T.chords(45, "D5 | Dsus2 | G/D | A/D"), "0 1 2 1 2 1", step=1, lo="f#3", vel=0.42, ring=False)
    T.drums("tk", 45, "x.....|x..o..|x.....|x..x.x", step=1, vel=0.42); T.bass("vc", T.chords(45, "D5 | D | D | D"), "r:3 5:3", lo="d2", vel=0.5)
    T.loop = (5, 49)
    return T


@score
def machi():
    # 船大工と石工の町。のみと槌の音が、拍に混じる
    T = Track("machi", 110, room="open", lufs=-17.5, title="槌の音")
    A = "A | G | D | A | A | G | Em7:2 G:2 | A"; B = "F#m7 | Em7 | D | A | D | G | E7sus4:2 E7:2 | A"
    ci = T.chords(1, "A | A | G/A | A"); a1 = T.chords(5, A); a2 = T.chords(13, A); b1 = T.chords(21, B); a3 = T.chords(29, A); br = T.chords(37, "A | G/A | D/A | A")
    MA = "e5:1 c#5:.5 d5 e5:1 a4 | g5:1 f#5:.5 e5 d5:2, | c#5:1 d5:.5 e5 f#5:1 d5 | e5:3, r:1 | e5:1 c#5:.5 d5 e5:1 a5 | g5:1 f#5:.5 e5 d5:1 b4 | c#5:.5 d5 e5 c#5 b4:1 g4 | a4:3, r:1 |"
    MB = "f#5:1.5 e5:.5 c#5:2 | e5:1.5 d5:.5 b4:2, | d5:1 c#5:.5 b4 a4:1 d5 | e5:3, r:1 | f#5:1.5 g5:.5 a5:2 | g5:1 f#5:.5 e5 d5:2, | e5:1 d5:.5 c#5 b4:1 g#4 | a4:3, r:1 |"
    H = "c#5:1 a4:.5 b4 c#5:1 e4 | b4:1 a4:.5 g4 b4:2, | a4:1 a4:.5 c#5 d5:1 a4 | c#5:3, r:1 | c#5:1 a4:.5 b4 c#5:1 e5 | d5:1 d5:.5 b4 b4:1 g4 | g4:.5 b4 b4 g4 g4:1 d4 | e4:3, r:1 |"
    T.part("st", "strum", g=-1, rev=0.22, vel=0.5); T.part("fh", "fharp", g=-4, rev=0.28, vel=0.46, pan=-0.25)
    T.part("cl", "clar", g=1, rev=0.32, vel=0.62); T.part("rec", "rec", g=0.5, rev=0.34, vel=0.6); T.part("ob", "oboe", g=0, rev=0.36, vel=0.6)
    T.part("bn", "bsn", g=-2, rev=0.25, vel=0.55); T.part("cb", "cbpz", g=-2, rev=0.18, vel=0.6)
    T.part("vn", "vln", g=-1, rev=0.36, vel=0.55); T.part("va", "vlapz", g=-4, rev=0.28, vel=0.5)
    T.part("cj", "cajon", g=-7, rev=0.2, vel=0.5); T.part("cjh", "cajonh", g=-11, rev=0.2, vel=0.4); T.part("av", "anvil", g=-12, rev=0.4, vel=0.35); T.part("wd", "wood", g=-11, rev=0.35, vel=0.4); T.part("tb", "tamb", g=-10, rev=0.25, vel=0.35)
    T.arp("st", ci + a1 + a2, "0 2 3 2 4 2 3 2", lo="a3", vel=0.44, acc=0.16); T.arp("st", a3 + br, "0 2 3 2 4 2 3 2", lo="a3", vel=0.48, acc=0.16)
    T.arp("fh", b1, "b 1 3 4 5 4 3 1", lo="a3", vel=0.45)
    T.add("cl", 5, MA, mel=True); T.add("rec", 13, MA, mel=True); T.add("cl", 13, H, vel=0.48)
    T.add("ob", 21, MB, mel=True); T.add("rec", 29, MA, mel=True, vel=0.6); T.add("vn", 29, MA, vel=0.55); T.add("cl", 29, H, vel=0.52)
    T.bass("bn", a1 + a2, "r:1' r:.5' 5:.5' r:1' 5:1'", lo="a2", vel=0.5); T.bass("cb", a1 + a2 + b1 + a3 + br, "r:1.5 r:.5 5:1 8:1", lo="e2", vel=0.55)
    T.pad("va", b1, "a3", "f#4", 2, vel=0.4, tie=False)
    T.add("vn", 21, "a4:4 | g4 | f#4 | e4, | a4 | b4 | b4:2 g#4 | a4:3, r:1 |", vel=0.42)
    T.drums("cj", 3, "x..o....", rep=2); T.drums("cj", 5, "x..o.xo.", rep=16); T.drums("cj", 21, "x.......", rep=8, vel=0.4); T.drums("cj", 29, "x..o.xo.", rep=8); T.drums("cj", 37, "x..o.xo.", rep=4, vel=0.45)
    T.drums("cjh", 13, "..x.o.xo", rep=8); T.drums("cjh", 29, "..x.o.xo", rep=8)
    T.drums("av", 1, "....x...|....x.o.|....x...|....x.oo", vel=0.32); T.drums("av", 5, "....x...|........", rep=8, vel=0.26); T.drums("av", 29, "....x...|....x.o.", rep=4, vel=0.3); T.drums("av", 37, "....x.o.", rep=4, vel=0.34)
    T.drums("wd", 13, "..o...o.", rep=8, vel=0.3); T.drums("wd", 37, "x.o.x.oo", rep=4, vel=0.32); T.drums("tb", 29, "o.x.o.x.", rep=8)
    T.loop = (5, 41)
    return T


@score
def isle():
    # 逆潮の島。はじめの4小節を、つぎの4小節で「うしろから」吹く
    T = Track("isle", 104, room="open", lufs=-17.5, title="逆さ潮")
    F = "a4:1 b4:.5 d5:1.5 e5:1 | f#5:1 e5:.5 d5 b4:2, | d5:1 e5:.5 f#5:1.5 a5:1 | b5:.5 a5 f#5:1 e5:2, |"; R = "e5:2 f#5:1 a5:.5 b5 | a5:1 f#5:1.5 e5:.5 d5:1 | b4:2 d5:.5 e5 f#5:1 | e5:1 d5:1.5 b4:.5 a4:1, |"
    FR = F + " " + R
    CF = "D | Bm7 | Gmaj7 | A7sus4"; CR = "Em7 | D/F# | Bm7 | D"
    ci = T.chords(1, "D | D | Gmaj7 | D"); a1 = T.chords(5, CF + "|" + CR); a2 = T.chords(13, CF + "|" + CR); b1 = T.chords(21, "Em7 | A | Dmaj7 | Bm7 | Gmaj7 | F#m7 | Em7 | A7sus4"); a3 = T.chords(29, CF + "|" + CR); br = T.chords(37, "D | D | Gmaj7 | A7sus4")
    T.part("mr", "marim", g=0, rev=0.25, vel=0.5); T.part("ka", "kalim", g=-3, rev=0.32, vel=0.5);
    T.part("oca", "ocar", g=0, rev=0.36, vel=0.6); T.part("fl", "flute", g=0.5, rev=0.38, vel=0.6); T.part("rec", "rec", g=-4, rev=0.35, vel=0.5)
    T.part("cb", "cbpz", g=-1.5, rev=0.18, vel=0.6); T.part("va", "vla", g=-7, rev=0.4, vel=0.4); T.part("vn", "vln", g=-6, rev=0.4, vel=0.4)
    T.part("cl", "congal", g=-6, rev=0.22, vel=0.5); T.part("ch", "congah", g=-8, rev=0.22, vel=0.5); T.part("sh", "shak", g=-8, rev=0.2, vel=0.4); T.part("sl", "slitl", g=-9, rev=0.3, vel=0.5); T.part("sh2", "slith", g=-9, rev=0.3, vel=0.5)
    PM = "b 3 5 4 6 3 5 4"
    T.arp("mr", ci + a1 + a2 + a3 + br, PM, lo="d3", vel=0.44, acc=0.14, ring=False); T.arp("mr", b1, "b 2 4 3 5 4 3 2", lo="d3", vel=0.4, ring=False)
    T.arp("ka", ci + a2 + a3 + br, "- 4 - 6 5 - 4 -", lo="d4", vel=0.42)
    T.add("oca", 5, FR, mel=True); T.add("fl", 13, FR, mel=True); T.add("rec", 13, "f#4:1 a4:.5 b4:1.5 b4:1 | d5:1 b4:.5 a4 f#4:2, | b4:1 b4:.5 d5:1.5 f#5:1 | e5:.5 e5 d5:1 b4:2, | b4:2 d5:1 e5:.5 g5 | f#5:1 d5:1.5 b4:.5 a4:1 | f#4:2 a4:.5 b4 d5:1 | b4:1 a4:1.5 f#4:.5 f#4:1, |")
    T.add("fl", 21, "g5:1.5 f#5:.5 e5:1 b4 | c#5:1 e5:.5 c#5 a4:2, | f#5:1.5 e5:.5 d5:1 a4 | b4:1 d5:.5 b4 f#4:2, | b4:1.5 d5:.5 g5:1 f#5 | e5:1 c#5:.5 e5 a5:2, | g5:1 f#5:.5 e5 d5:1 b4 | a4:3, r:1 |", mel=True)
    T.add("oca", 29, FR, mel=True); T.add("fl", 29, FR, vel=0.55); T.pad("va", b1 + a3, "f#3", "d4", 2, vel=0.42); T.pad("vn", b1 + a3, "a4", "g5", 1, vel=0.36)
    T.bass("cb", a1 + a2 + a3 + br, "r:1.5 r:1.5 5:1", lo="d2"); T.bass("cb", b1, "r:1.5 5:1.5 8:1", lo="d2")
    T.drums("cl", 3, "x..x..x.", rep=2, vel=0.4); T.drums("cl", 5, "x..x..x.", rep=36, vel=0.44); T.drums("ch", 5, "..x..x.x", rep=36, vel=0.36); T.drums("sh", 13, "xoxoxoxo", rep=28, vel=0.3)
    T.drums("sl", 1, "x..x..o.", rep=4, vel=0.4); T.drums("sh2", 1, "..o..x.x", rep=4, vel=0.36); T.drums("sl", 37, "x..x..x.|x..x..o.", rep=2, vel=0.45); T.drums("sh2", 37, "..x..x.x|..x.xx.x", rep=2, vel=0.42)
    T.loop = (5, 41)
    return T


@score
def forest():
    # 常磐の森と社。落ちる葉のように、同じ節が一足おくれて追いかける
    T = Track("forest", 80, meter=3, room="big", lufs=-19.5, title="葉の降る森")
    C = "F#m7 | F#m7 | Dmaj7 | Dmaj7 | A/E | A/E | E | C#m7 | Bm7 | Bm7 | A/C# | F#m7 | Dmaj7 | E | F#m9 | F#m9"
    M = "c#5:2 b4:1 | a4:2 e5:1 | c#5:2 a4:1 | f#4:3, | e5:2 c#5:1 | e5:1 f#5 a5 | g#5:2 e5:1 | c#5:3, | d5:2 c#5:1 | b4:2 f#5:1 | e5:2 c#5:1 | a4:3, | b4:1 c#5 d5 | e5:2 g#5:1 | f#5:3 | _:3, |"
    ci = T.chords(1, "F#m9 | F#m9 | Dmaj7 | Dmaj7"); a1 = T.chords(5, C); a2 = T.chords(21, C); m1 = T.chords(37, "Dmaj9 | Dmaj9 | C#m7 | C#m7 | Bm7 | Bm7 | C#7sus4 | C#7")
    T.part("ch", "chime", g=-3, rev=0.5, vel=0.42); T.part("vb", "vibes", g=-4, rev=0.5, vel=0.4); T.part("gs", "glass", g=-12, rev=0.6, vel=0.4)
    T.part("cl", "clar", g=1, rev=0.5, vel=0.55); T.part("fl", "flute", g=1, rev=0.52, vel=0.55); T.part("hp", "harp", g=-4, rev=0.45, vel=0.42)
    T.part("vn", "vln", g=-4, rev=0.5, vel=0.38); T.part("va", "vla", g=-5, rev=0.5, vel=0.4); T.part("vc", "vc", g=-3, rev=0.45, vel=0.45); T.part("gl", "glock", g=-11, rev=0.6, vel=0.25)
    T.arp("ch", ci + a1, "0 2 4 5 4 2", step=0.5, lo="c#4", vel=0.38, acc=0.08); T.arp("vb", a2, "0 2 4 5 4 2", step=0.5, lo="c#4", vel=0.36, acc=0.08); T.arp("ch", a2, "- - 5 - - 7", step=0.5, lo="c#4", vel=0.3)
    T.add("cl", 5, M, mel=True); T.add("fl", 21, M, mel=True); T.add("cl", 22, "c#5:2 b4:1 | a4:2 a4:1 | f#4:3, | c#5:2 a4:1 | c#5:3 | b4:2 g#4:1 | e4:3, | f#4:2 a4:1 | b4:3 | c#5:2 a4:1 | c#5:3, | a4:1 a4 a4 | g#4:2 b4:1 | a4:3 | c#5:3, |", vel=0.42)
    T.pad("va", a2 + m1, "f#3", "e4", 2, vel=0.38); T.pad("vn", a2[8:] + m1, "a4", "g#5", 1, vel=0.32); T.bass("vc", a1[8:] + a2 + m1, "r:3", lo="c#2", vel=0.4)
    T.arp("hp", m1, "b 1 3 5 6 5", step=0.5, lo="c#3", vel=0.4)
    T.add("gs", 1, "c#6:6 | | a5:6 | |"); T.add("gs", 37, "f#5:6 | | e5:6 | | d6:6 | | c#6:6 | |", vel=0.45)
    T.add("fl", 37, "r:3 | r:1 c#6:1 a5:1 | g#5:3 | r:1 e5:1 g#5:1 | f#5:3 | r:1 d5:1 f#5:1 | f#5:3 | f5:3, |", vel=0.45, mel=True)
    T.add("gl", 8, "r:2 c#7:1 | | r:1 a6:2", vel=0.2); T.add("gl", 19, "r:1 f#6:1 c#7:1", vel=0.2); T.add("gl", 35, "r:2 a6:1 | r:1 c#7:2", vel=0.2)
    T.dyn("va vn vc", (13, -6), (21, -3), (29, 0), (36, 0), (41, -1), (45, -5))
    T.loop = (5, 45)
    return T
