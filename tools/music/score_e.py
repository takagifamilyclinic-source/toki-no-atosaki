# 楽譜（その5）：終わりへ向かう曲。
from engine import Track
from score_a import UTA, NAKA
from score_b import ISARI

SCORES = {}


def score(f):
    SCORES[f.__name__.rstrip("_")] = f
    return f


@score
def kage():
    # よくないことが、近づいてくる
    T = Track("kage", 84, room="big", lufs=-19.0, title="近づくもの")
    ch = T.chords(1, "Dm | Dm | Eb/D | Eb/D | Dm | Gm/D | Eb/D | A7b9 | Dm | Bbmaj7 | Gm6/Bb | A7b9 | Dm | Eb/D | Em7b5 | A7b9")
    T.part("vt", "trem", g=-6, rev=0.45, vel=0.4); T.part("ct", "vctrem", g=-3, rev=0.4, vel=0.42); T.part("cb", "cb", g=-2, rev=0.3, vel=0.52); T.part("pl", "piano", g=-2, rev=0.4, vel=0.45); T.part("ch", "chime", g=-6, rev=0.7, vel=0.35); T.part("bn", "bsn", g=0, rev=0.45, vel=0.52); T.part("bc", "clar", g=0, rev=0.45, vel=0.5); T.part("tk", "taiko", g=-5, rev=0.4, vel=0.4); T.part("gc", "gc", g=-6, rev=0.4, vel=0.3); T.part("vb", "vibow", g=-7, rev=0.6, vel=0.4); T.part("sc", "swell4", g=-12, rev=0.4); T.part("va", "vlasp", g=-6, rev=0.3, vel=0.4)
    T.bass("cb", ch, "r:4", lo="d1", vel=0.5); T.pad("ct", ch, "d3", "c4", 2, vel=0.4); T.pad("vt", ch[4:], "a4", "g5", 1, vel=0.36); T.arp("va", ch[8:], "0 0 1 0 0 2 0 1", lo="d3", vel=0.36, ring=False)
    T.add("pl", 1, "[d1,d2]:4 | r:4 | [d1,d2]:4 | r:2 eb2:2 | [d1,d2]:4 | r:4 | [d1,d2]:4 | [a1,a2]:4 | [d1,d2]:4 | [bb1,bb2]:4 | [bb1,g2]:4 | [a1,a2]:4 | [d1,d2]:4 | [d1,eb2]:4 | [e1,e2]:4 | [a1,a2]:4 |", vel=0.42)
    T.add("bn", 2, "r:2 d4:.5 d4 c4:1 | r:4 | r:2 d4:.5 d4 a3:1 | r:4 | c4:.5 d4 c4 a3 g3:2, |", mel=True); T.add("bc", 9, "a4:1 c5 d5 f5 | d5:1 c5 d5:2, | bb4:1 g4 bb4 d5 | c#5:4, | a4:1 c5 d5 f5 | eb5:1 d5 eb5:2, | d5:1 bb4 g4 bb4 | a4:4, |", mel=True)
    T.add("ch", 1, "r:1 a5:1 bb5:2 | r:4 | r:1 a5:1 bb5:2 | r:4 | r:1 a5:1 bb5:2 | r:4 | r:1 g5:1 bb5:2 | r:4 |", vel=0.28); T.add("vb", 3, "eb5:8 | | f5:4 | g5:4 | bb5:4 | c#5:4, |")
    for b in range(1, 17): T.hit("gc", b, vel=0.26); T.hit("gc", b, at=0.5, vel=0.16)
    T.drums("tk", 9, "x.....o.|x...o.o.", rep=4, vel=0.36); T.hit("sc", 9, vel=0.4); T.hit("sc", 17, vel=0.4)
    return T


@score
def usoasa():
    # 口の中の、やさしい朝。20年まえの夕飯と同じ節なのに、どこか合わない
    T = Track("usoasa", 72, room="big", lufs=-19.5, title="どこへも行かない朝")
    T.tempo((1, 72), (5, 73), (8.9, 66), (9.05, 72), (12, 73), (16, 64), (16.95, 60))
    A = "F | Am7 | Bbmaj7 | C7sus4:2 C:2 | Dm7 | Bbmaj7 | Gm7:2 C7:2 | F"; MA = "c5:1.5 a4:.5 f4:1 g4 | a4:1 c5 e5:2, | d5:1.5 c5:.5 bb4:1 f4 | g4:3, r:1 | c5:1.5 a4:.5 f4:1 g4 | a4:1 c5 f5:2, | d5:1 c5:.5 bb4 g4:1 bb4 | a4:3, r:1 |"
    a1 = T.chords(1, A); T.chords(9, "F5 | F5 | F5 | F5 | F5 | F5 | F5 | F5")
    T.part("p1", "piano", g=1, rev=0.5, vel=0.42, pan=-0.2); T.part("p2", "piano", g=-6, rev=0.7, vel=0.36, pan=0.35, det=19); T.part("pl", "piano", g=-4, rev=0.5, vel=0.32); T.part("gl", "glock", g=-9, rev=0.6, vel=0.25, det=-9); T.part("fh", "fharp", g=-4, rev=0.5, vel=0.36, det=7); T.part("gs", "glass", g=-8, rev=0.7, vel=0.4); T.part("cb", "cb", g=-4, rev=0.4, vel=0.42); T.part("bn", "bsn", g=-2, rev=0.6, vel=0.4); T.part("ps", "psalb", g=-6, rev=0.7, vel=0.4, det=-12)
    T.add("p1", 1, MA, mel=True); T.add("p2", 1, MA, at=0.04); T.add("gl", 1, MA, oct=1); T.arp("fh", a1, "b 2 4 5 4 5 4 2", lo="f3", vel=0.34)
    T.add("p1", 9, MA, mel=True); T.add("p2", 9, MA, at=0.09, vel=0.42); T.add("gl", 9, MA, oct=1, at=0.03, vel=0.18)
    T.add("cb", 9, "[f1,c2]:8 | | [f1,c2]:8 | | [f1,b1]:8 | | [f1,c2]:8 | |"); T.add("gs", 9, "c6:8 | | b5:8 | | c6:8 | | bb5:8 | |"); T.add("bn", 9, ISARI.replace(" |", " |"), tr=3, oct=-2, vel=0.42); T.add("ps", 13, "f5:4 | gb5:4 | f5:8 | |", vel=0.36)
    return T


@score
def yoake():
    # 朝。鐘が、5つとも鳴る
    T = Track("yoake", 76, room="big", lufs=-16.5, title="おはよういろ", ends=True, tail=6.0)
    T.tempo((1, 70), (5, 74), (12.5, 77), (12.95, 66), (13.05, 78), (20.4, 79), (20.95, 66), (21.05, 74), (27, 70), (28.95, 48), (30, 48))
    ci = T.chords(1, "Dsus2 | Gmaj7/D | D | Asus4"); a1 = T.chords(5, "Dadd9 | G/B | Bm7 | Asus4:2 A:2 | Gmaj7 | Em7 | Gadd9:2 A7sus4:2 | D:2 D/C:2"); b1 = T.chords(13, "Bm7 | Gmaj7 | Em7 | A | D/F# | A/G | F#m7:2 Bm7:2 | Em7:2 A7sus4:1 A7:1"); a2 = T.chords(21, "D | G | Bm7 | A | Gmaj7 | Em7 | G:2 A7sus4:2 | D"); T.chords(29, "D")
    T.part("tb", "tbell", g=-5, rev=0.6, vel=0.6); T.part("ch", "chime", g=-6, rev=0.6, vel=0.4); T.part("hp", "harp", g=-1, rev=0.4, vel=0.5); T.part("fl", "flute", g=0, rev=0.45, vel=0.6); T.part("ob", "oboe", g=-2, rev=0.45, vel=0.55); T.part("oca", "ocar", g=0, rev=0.5, vel=0.5); T.part("vn", "vln", g=2, rev=0.42, vel=0.7); T.part("v2", "vln", g=-4, rev=0.42, vel=0.55, pan=-0.15); T.part("va", "vla", g=-3, rev=0.42, vel=0.55); T.part("vc", "vc", g=-1, rev=0.38, vel=0.6); T.part("cb", "cb", g=-3, rev=0.3, vel=0.56); T.part("hn", "horn", g=-1.5, rev=0.5, vel=0.62); T.part("tp", "tpt", g=-5, rev=0.45, vel=0.58); T.part("tn", "tbn", g=-6, rev=0.42, vel=0.5); T.part("ti", "taiko", g=-5, rev=0.45); T.part("cr", "crash", g=-9, rev=0.45, vel=0.5); T.part("sw", "swell4", g=-8, rev=0.4, vel=0.5); T.part("gl", "glock", g=-9, rev=0.6, vel=0.34); T.part("mt", "mtree", g=-10, rev=0.5, vel=0.5)
    T.add("tb", 1, "e5:2 d5 | a4 b4 | d5:8 | |", vel=0.66); T.add("ch", 1, "e5:2 d5 | a4 b4 | d5:8 | |", vel=0.4); T.add("vn", 2, "r:4 | d5:4 | e5:4, |", vel=0.4); T.pad("va", ci, "g3", "e4", 2, vel=0.38); T.bass("cb", ci, "r:4", lo="d1", vel=0.4); T.hit("mt", 3, vel=0.5); T.arp("hp", ci[2:], "b 2 3 4 5 6 7 8", lo="d3", vel=0.46)
    T.add("oca", 5, UTA, mel=True); T.arp("hp", a1, "b 3 4 5 6 5 4 3", lo="d3", vel=0.48); T.add("ob", 9, "b4:4 | g4:2 b4 | b4:2 d5 | d5:2 f#5, |", vel=0.45); T.pad("va", a1, "f#3", "e4", 2, vel=0.42); T.pad("v2", a1[4:], "d4", "b4", 1, vel=0.4); T.bass("vc", a1, "r:4", lo="d2", vel=0.46); T.bass("cb", a1[4:], "r:4", lo="e1", vel=0.42)
    T.add("vn", 13, NAKA, mel=True, vel=0.78); T.add("fl", 13, NAKA, vel=0.62); T.add("hn", 13, "d4:4 | b3:2 d4 | b3:2 d4 | c#4:4, | a3:2 d4 | e4:4 | c#4:2 d4 | d4:3 c#4:1 |", vel=0.62); T.pad("va", b1, "g3", "f#4", 3, vel=0.54); T.bass("vc", b1, "r:2 5:1 8:1", lo="d2", vel=0.58); T.bass("cb", b1, "r:4", lo="e1", vel=0.58); T.arp("hp", b1, "b 2 4 5 7 5 4 2", lo="d3", vel=0.54)
    T.add("vn", 21, UTA, mel=True, vel=0.9); T.add("fl", 21, UTA, oct=1, vel=0.6); T.add("tp", 21, UTA, vel=0.62); T.add("hn", 21, "f#4:2 a4 | g4:2 b4 | a4:2 f#4 | e4:4, | d4:2 f#4 | g4 e4 | d4 e4 | f#4:4, |", vel=0.72); T.add("tn", 21, "a3:4 | b3 | a3 | a3, | b3 | b3 | b3:2 c#4 | a3:4, |", vel=0.52); T.pad("v2", a2, "f#4", "d5", 2, vel=0.56); T.pad("va", a2, "a3", "f#4", 2, vel=0.56); T.bass("vc", a2, "r:1 5:1 8:1 5:1", lo="d2", vel=0.6); T.bass("cb", a2, "r:4", lo="e1", vel=0.62); T.arp("hp", a2, "b 2 4 6 7 6 4 2", lo="d3", vel=0.56); T.add("tb", 21, "e5:2 d5 | a4 b4 | r:4 | r:4 |", vel=0.6); T.add("gl", 21, UTA, oct=1, vel=0.28)
    T.add("vn", 29, "f#5:4 |", vel=0.5); T.pad("va", T.chords(29, "D"), "f#3", "d4", 2, vel=0.4); T.add("cb", 29, "d2:4", vel=0.45); T.add("hp", 29, "d2:.25 a2 d3 f#3 a3 d4 f#4 a4 d5 f#5 a5 d6:1.25", vel=0.42); T.add("tb", 29, "r:2 d5:2", vel=0.42); T.add("hn", 29, "a3:4", vel=0.42)
    T.timp("ti", 12, "a2", at=2, vel=0.42, roll=2); T.timp("ti", 13, "b2", vel=0.5); T.timp("ti", 16, "a2", at=2, vel=0.4, roll=2); T.timp("ti", 17, "f#2", vel=0.5); T.timp("ti", 20, "a2", vel=0.55, roll=4); T.timp("ti", 21, "d2", vel=0.65); T.timp("ti", 24, "a2", at=2, vel=0.45, roll=2); T.timp("ti", 25, "g2", vel=0.55); T.timp("ti", 28, "d2", vel=0.55); T.hit("cr", 21, vel=0.6); T.hit("sw", 13, vel=0.45); T.hit("sw", 21, vel=0.62); T.hit("cr", 25, vel=0.4)
    return T


@score
def wakare():
    # 最後の満ち潮。それぞれの時代の楽器が、ひと節ずつ
    T = Track("wakare", 69, room="big", lufs=-18.5, title="番だ")
    T.tempo((1, 66), (5, 69), (12.4, 69), (12.95, 60), (13.05, 69), (20.4, 70), (20.95, 60), (21.05, 71), (28, 70), (28.95, 56), (29.05, 67), (35.5, 64), (36.95, 52))
    ci = T.chords(1, "Dadd9 | Gmaj7/D | Dadd9 | Gm6/D"); a1 = T.chords(5, "D | G/B | Bm7 | Asus4:2 A:2 | Gmaj7 | Em7 | Gadd9:2 A7sus4:2 | D"); a2 = T.chords(13, "D/F# | Gmaj9 | F#m7 | Bm7:2 E9/G#:2 | Gmaj7 | Em7 | D/A:2 A7sus4:2 | D:2 D/C:2"); b1 = T.chords(21, "Bm7 | Gmaj7 | Em7 | A | D/F# | A/G | F#m7:2 Bm7:2 | Em7:2 A7sus4:1 A7:1"); a3 = T.chords(29, "D | G/B | Bm7 | Asus4:2 A:2 | Gmaj7 | Gm6 | D/A:2 A7sus4:2 | Dsus2")
    T.part("hp", "harp", g=-1, rev=0.42, vel=0.48); T.part("rec", "rec", g=0.5, rev=0.45, vel=0.55); T.part("hm", "hmca", g=0, rev=0.42, vel=0.52); T.part("ps", "psal", g=0, rev=0.5, vel=0.52); T.part("sv", "solovn", g=1, rev=0.48, vel=0.58); T.part("vn", "vln", g=1, rev=0.45, vel=0.62); T.part("va", "vla", g=-4, rev=0.45, vel=0.45); T.part("vc", "vc", g=-1.5, rev=0.42, vel=0.52); T.part("cb", "cb", g=-4, rev=0.32, vel=0.48); T.part("hn", "horn", g=-4, rev=0.52, vel=0.52); T.part("oca", "ocar", g=-1, rev=0.5, vel=0.48); T.part("sw", "swell4", g=-11, rev=0.4); T.part("ti", "taiko", g=-8, rev=0.45)
    U = UTA.split(" | "); H1 = " | ".join(U[:4]) + " |"; H2 = " | ".join(U[4:])
    T.arp("hp", ci + a1 + a2, "b 3 4 5 6 5 4 3", lo="d3", vel=0.44); T.arp("hp", b1, "b 2 4 5 7 5 4 2", lo="d3", vel=0.5); T.arp("hp", a3, "b 3 4 5 6 5 4 3", lo="d3", vel=0.4)
    T.add("rec", 5, H1, mel=True); T.add("hm", 9, H2, mel=True); T.add("ps", 13, H1, mel=True, vel=0.6); T.add("ps", 13, H1, oct=1, vel=0.36); T.add("sv", 17, H2, mel=True); T.add("vc", 13, "a3:3 f#3:1 | g3:2 b3 | c#4:3 a3:1 | b3:2 g#3 | g3:3 d3:1 | e3:2 g3 | f#3 g3 | f#3:4, |", vel=0.5)
    T.add("vn", 21, NAKA, mel=True, vel=0.78); T.add("sv", 21, NAKA, vel=0.55); T.add("hn", 21, "d4:4 | b3:2 d4 | b3 d4 | c#4:4, | a3:2 d4 | e4:4 | c#4:2 d4 | d4:3 c#4:1 |"); T.bass("vc", b1, "r:2 5:1 8:1", lo="d2", vel=0.54); T.bass("cb", a2 + b1, "r:4", lo="e1", vel=0.48)
    T.pad("va", a1[4:] + a2 + b1 + a3, "f#3", "e4", 2, vel=0.42); T.add("oca", 29, UTA.replace("b4:2 |", "bb4:2 |"), mel=True); T.bass("vc", a3, "r:4", lo="d2", vel=0.36)
    T.timp("ti", 20, "a2", at=2, vel=0.3, roll=2); T.timp("ti", 21, "b2", vel=0.4); T.timp("ti", 25, "f#2", vel=0.42); T.hit("sw", 21, vel=0.4)
    T.dyn("vn", (21, 0), (25, 2), (28.5, -2)); T.dyn("va", (9, -5), (13, -2), (21, 0), (28, 1), (29, -4), (37, -7))
    T.loop = (5, 37)
    return T


@score
def owari():
    # 名前の流れ。1つの歌が、1万年前から今まで、人から人へ渡ってくる
    T = Track("owari", 86, room="hall", lufs=-17.0, title="灯台守の数え歌（1万年ぶん）", ends=True, tail=7.0)
    T.tempo((1, 88), (12.6, 88), (12.95, 80), (13.0, 92), (28.4, 92), (28.95, 66), (29.05, 74), (36.5, 75), (36.95, 66), (37.05, 78), (44, 80), (44.95, 64), (45.05, 82), (52.4, 82), (56, 78), (56.95, 58), (57.05, 66), (61, 60), (63, 50))
    s1 = T.chords(1, "D | D | D | D"); s2 = T.chords(5, "D5 | Gm/D | Dm7 | Eb | Eb | Cm7 | Bbmaj7:2 Eb:2 | D5"); s3 = T.chords(13, "D | G | Bm7 | A | C | G | G:2 A:2 | D"); s4 = T.chords(21, "D | G | Bm7 | A | G | Em7 | G:2 A:2 | D")
    s5 = T.chords(29, "D/F# | Gmaj9 | F#m7 | Bm7:2 E9/G#:2 | Gmaj7 | Em7 | D/A:2 A7sus4:2 | D:2 D/C:2"); s6 = T.chords(37, "Bm7 | Gmaj7 | Em7 | A | D/F# | A/G | F#m7:2 Bm7:2 | Bsus4:2 B7:2"); s7 = T.chords(45, "E | A | C#m7 | Bsus4:2 B:2 | Amaj7 | F#m7 | Aadd9:2 B7sus4:2 | C#m7"); s8 = T.chords(53, "Amaj7 | F#m7 | A:2 Am6:2 | B7sus4:2 B7:2"); s9 = T.chords(57, "Esus2 | Amaj7/E | Esus2 | Amaj7/E | Esus2 | E")
    # 1万年前
    T.part("ka", "kalim", g=1, rev=0.35, vel=0.5); T.part("oca", "ocar", g=0.5, rev=0.45, vel=0.55); T.part("fr", "frame", g=-4, rev=0.32, vel=0.42); T.part("sl", "slitl", g=-7, rev=0.3, vel=0.4)
    T.arp("ka", s1, "b 3 4 6 5 4 3 4", lo="d4", vel=0.44, ring=False); T.add("oca", 1, "e5:1.5 d5:.5 a4:2, | r:4 | b4:1 d5 a4:2, | r:4 |", mel=True); T.drums("fr", 1, "X..x..x.", rep=4, vel=0.36); T.drums("sl", 3, "..x..x.x", rep=2)
    # 3000年前
    T.part("ps", "psal", g=0, rev=0.42, vel=0.52); T.part("ar", "arec", g=0, rev=0.42, vel=0.55); T.part("vc", "vc", g=-2, rev=0.38, vel=0.5); T.part("cb", "cb", g=-3, rev=0.3, vel=0.5); T.part("nb", "nbell", g=-12, rev=0.5, vel=0.4); T.part("tk", "taiko", g=-4, rev=0.36, vel=0.45)
    PH = "eb5:1.5 d5:.5 a4:2 | bb4:1 d5 eb5 d5 | eb5:1.5 f5:.5 a5:1 f5 | eb5:4, | g5:1.5 f5:.5 eb5:1 d5 | eb5:1 d5 bb4:2 | a4:1.5 bb4:.5 d5:1 eb5 | d5:4, |"
    T.add("ar", 5, PH, mel=True); T.add("ps", 5, "d4:.5 a4 eb5 d5 a4 bb4 a4 g4 |", oct=1, rep=8, vel=0.4); T.bass("vc", s2, "r:3 5:1", lo="d2", vel=0.42); T.drums("tk", 5, "X.....x.|x...o.x.", rep=4, vel=0.4); T.drums("nb", 5, "x.......|........", rep=4, vel=0.3)
    # 300年前
    T.part("rec", "rec", g=1, rev=0.36, vel=0.6); T.part("st", "strum", g=-2, rev=0.25, vel=0.48); T.part("fm", "framem", g=-8, rev=0.28, vel=0.42); T.part("cp", "clap", g=-10, rev=0.36, vel=0.45)
    T.add("rec", 13, UTA, mel=True)
    for c in s3 + s4:
        k = 0.0
        for p in "x.xox.xo" if c.dur > 2 else "x.xo":
            if p != ".": [T.emit("st", c.at + k, m, 0.5, 0.44 if p == "x" else 0.32, strum=i) for i, m in enumerate(c.tones(52 if p == "x" else 59, 3))]
            k += 0.5
    T.drums("fr", 13, "X..x..x.", rep=16, vel=0.42); T.drums("fm", 13, "..o.x..o", rep=16, vel=0.38); T.bass("vc", s3, "r:4", lo="d2", vel=0.4)
    # 150年前
    T.part("hm", "hmca", g=0, rev=0.34, vel=0.56); T.part("sv", "solovn", g=0.5, rev=0.42, vel=0.58); T.part("cbz", "cbpz", g=-1, rev=0.2, vel=0.58); T.part("tb", "tamb", g=-9, rev=0.25, vel=0.38)
    T.add("hm", 21, UTA, mel=True); T.add("sv", 21, "a4:2 f#4 | g4:2 b4 | b4:1 d5 f#5 d5 | c#5:4, | b4:2 g4 | g4:1 b4 g4:2 | d4:2 a4 | f#4:4, |", vel=0.48); T.bass("cbz", s4, "r:1 5:1 r:1 5:1", lo="d2", vel=0.52); T.drums("cp", 21, "....x...", rep=8, vel=0.4); T.drums("tb", 21, "o.x.o.x.", rep=8, vel=0.34)
    # 20年前
    T.part("pr", "piano", g=1.5, rev=0.38, vel=0.55); T.part("pl", "piano", g=-2, rev=0.36, vel=0.4); T.part("cl", "clar", g=-2, rev=0.42, vel=0.48)
    T.add("pr", 29, UTA, mel=True); T.arp("pl", s5, "b 2 4 5 6 5 4 2", lo="d3", vel=0.38, acc=0.06); T.add("sv", 33, "d5:3 b4:1 | b4:2 g4 | a4:2 b4 | a4:4, |", vel=0.46); T.add("cl", 29, "r:4 | r:2 b3:2 | c#4:3 a3:1 | b3:2 g#3, | g3:4 | g3:2 e4 | f#4 g4 | f#4:4, |", vel=0.42)
    # いま
    T.part("vn", "vln", g=2, rev=0.42, vel=0.72); T.part("v2", "vln", g=-4, rev=0.42, vel=0.55, pan=-0.12); T.part("va", "vla", g=-3, rev=0.42, vel=0.54); T.part("hn", "horn", g=-1.5, rev=0.5, vel=0.64); T.part("fl", "flute", g=-0.5, rev=0.42, vel=0.62); T.part("ob", "oboe", g=-3, rev=0.42, vel=0.55); T.part("tp", "tpt", g=-4, rev=0.45, vel=0.62); T.part("tn", "tbn", g=-5, rev=0.42, vel=0.55); T.part("tu", "tuba", g=-7, rev=0.36, vel=0.5); T.part("hp", "harp", g=-1.5, rev=0.4, vel=0.52); T.part("be", "tbell", g=-6, rev=0.6, vel=0.6); T.part("gl", "glock", g=-9, rev=0.55, vel=0.34); T.part("ti", "taiko", g=-4, rev=0.42); T.part("cr", "crash", g=-8, rev=0.42, vel=0.55); T.part("sw", "swell4", g=-8, rev=0.4, vel=0.5); T.part("sn", "snare", g=-11, rev=0.36, vel=0.4)
    N = NAKA.replace("e5:4, |", "e5:2 f#5:2 |"); T.add("vn", 37, N, mel=True, vel=0.76); T.add("fl", 37, N, vel=0.6); T.add("hn", 37, "d4:4 | b3:2 d4 | b3 d4 | c#4:4, | a3:2 d4 | e4:4 | c#4:2 d4 | e4 d#4 |", vel=0.62); T.pad("va", s6, "g3", "f#4", 3, vel=0.52); T.bass("vc", s6, "r:2 5:1 8:1", lo="d2", vel=0.56); T.bass("cb", s6, "r:4", lo="e1", vel=0.56); T.arp("hp", s6, "b 2 4 5 7 5 4 2", lo="d3", vel=0.52)
    for p, o, v in (("vn", 0, 0.92), ("tp", 0, 0.7), ("fl", 1, 0.58), ("gl", 1, 0.28), ("rec", 0, 0.5)): T.add(p, 45, UTA.replace("d5:4, |", "d5:4 |"), tr=2, oct=o, vel=v, mel=p == "vn")
    T.add("hn", 45, "g#4:2 b4 | a4 c#5 | b4 g#4 | f#4:4, | e4:2 g#4 | a4 f#4 | e4 f#4 | g#4:4, |", vel=0.74); T.add("tn", 45, "b3:4 | c#4 | b3 | b3, | c#4 | c#4 | c#4:2 d#4 | e4:4, |", vel=0.56); T.add("tu", 45, "e2:4 | a1 | c#2 | b1, | a1 | f#1 | a1:2 b1 | c#2:4, |", vel=0.5); T.pad("v2", s7 + s8, "g#4", "e5", 2, vel=0.55); T.pad("va", s7 + s8, "b3", "g#4", 2, vel=0.55); T.bass("vc", s7 + s8, "r:1 5:1 8:1 5:1", lo="d2", vel=0.58); T.bass("cb", s7 + s8, "r:4", lo="e1", vel=0.6); T.arp("hp", s7 + s8, "b 2 4 6 7 6 4 2", lo="e3", vel=0.54); T.add("be", 45, "f#5:2 e5 | b4 c#5 | r:4 | r:4 |", vel=0.62)
    T.add("vn", 53, "a5:1.5 g#5:.5 f#5:1 e5 | f#5:1 e5 c#5:2 | b4:1.5 c5:.5 e5:1 f#5 | f#5:2 d#5 |", mel=True, vel=0.82); T.add("ob", 53, "a5:1.5 g#5:.5 f#5:1 e5 | f#5:1 e5 c#5:2 | b4:1.5 c5:.5 e5:1 f#5 | f#5:2 d#5 |", vel=0.52); T.add("hn", 53, "c#4:4 | a4 | e4 | e4:2 d#4 |", vel=0.6)
    # 鐘が5つ
    T.add("be", 57, "f#5:2 e5 | b4 c#5 | e5:8 | |", vel=0.55); T.add("oca", 57, "f#5:2 e5 | b4 c#5 | e5:8 | |", vel=0.45, mel=True); T.arp("hp", s9[:5], "b 3 4 5 6 5 4 3", lo="e3", vel=0.42); T.pad("va", s9, "g#3", "e4", 2, vel=0.42); T.pad("v2", s9, "b4", "g#5", 1, vel=0.38); T.bass("vc", s9, "r:4", lo="d2", vel=0.42); T.bass("cb", s9, "r:4", lo="e1", vel=0.42); T.add("hp", 62, "e2:.25 b2 e3 g#3 b3 e4 g#4 b4 e5 g#5 b5 e6:1.25", vel=0.42); T.add("ka", 61, "r:2 b5:.5 e5 f#5 e5 | r:4 |", vel=0.4); T.add("pr", 62, "r:2 e6:2", vel=0.36)
    T.timp("ti", 36, "a2", at=2, vel=0.36, roll=2); T.timp("ti", 37, "b2", vel=0.5); T.timp("ti", 41, "f#2", vel=0.5); T.timp("ti", 44, "b2", vel=0.58, roll=4); T.timp("ti", 45, "e2", vel=0.68); T.timp("ti", 48, "b2", at=2, vel=0.5, roll=2); T.timp("ti", 49, "a2", vel=0.6); T.timp("ti", 52, "c#3", vel=0.6); T.timp("ti", 56, "b2", vel=0.46, roll=4); T.timp("ti", 57, "e2", vel=0.55)
    T.hit("sw", 37, vel=0.45); T.hit("sw", 45, vel=0.65); T.hit("cr", 45, vel=0.66); T.hit("cr", 49, vel=0.45); T.hit("sw", 57, vel=0.4); T.drums("sn", 45, "x.xxx.x.|x.xxxoxo", rep=4, vel=0.3); T.drums("tk", 45, "X...x.x.|X..x..x.", rep=4, vel=0.46)
    T.dyn("va v2 vc cb", (1, 0), (56, 0), (57, -3), (62, -5), (64, -7))
    return T
