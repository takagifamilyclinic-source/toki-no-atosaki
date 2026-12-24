# 楽譜（その3）：いちばん古い時代と、暮れ残り。
from engine import Track
from score_a import UTA
from score_b import ISARI

SCORES = {}


def score(f):
    SCORES[f.__name__.rstrip("_")] = f
    return f


@score
def hinowa():
    # 3000年前。日輪の都。数え歌は、まだ祈りの節（同じ節の、古い音の並び）
    T = Track("hinowa", 84, room="big", lufs=-16.8, title="日輪の祈り")
    U = "eb5:1.5 d5:.5 a4:2 | bb4:1 d5 eb5 d5 | eb5:1.5 f5:.5 a5:1 f5 | eb5:4, | g5:1.5 f5:.5 eb5:1 d5 | eb5:1 d5 bb4:2 | a4:1.5 bb4:.5 d5:1 eb5 | d5:4, |"
    C = "D5 | Gm/D | Dm7 | Eb | Eb | Cm7 | Bbmaj7:2 Eb:2 | D5"
    ci = T.chords(1, "D5 | D5 | D5 | D5"); a1 = T.chords(5, C); a2 = T.chords(13, C); m1 = T.chords(21, "Dm | Dm | Eb | Eb | Gm | Gm | Eb:2 Cm:2 | D5"); a3 = T.chords(29, C)
    T.part("ps", "psal", g=-1, rev=0.4, vel=0.5); T.part("hp", "harp", g=-2, rev=0.4, vel=0.5); T.part("tr", "tranh", g=-3, rev=0.36, vel=0.5)
    T.part("rec", "rec", g=1, rev=0.42, vel=0.62); T.part("ar", "arec", g=-2, rev=0.42, vel=0.5); T.part("ob", "oboe", g=0.5, rev=0.42, vel=0.6); T.part("fl", "flute", g=0, rev=0.42, vel=0.58)
    T.part("hn", "horn", g=0, rev=0.5, vel=0.66); T.part("tn", "tbn", g=-4, rev=0.45, vel=0.55); T.part("vn", "vln", g=0, rev=0.42, vel=0.6); T.part("va", "vla", g=-4, rev=0.42, vel=0.5); T.part("vc", "vc", g=-3, rev=0.38, vel=0.55); T.part("cb", "cb", g=-4, rev=0.3, vel=0.55)
    T.part("gg", "gong", g=-12, rev=0.4, vel=0.4); T.part("tk", "taiko", g=-3, rev=0.4, vel=0.55); T.part("th", "taikoh", g=-8, rev=0.35, vel=0.45); T.part("fr", "frames", g=-9, rev=0.3, vel=0.42); T.part("nb", "nbell", g=-12, rev=0.5, vel=0.4); T.part("cp", "clap", g=-11, rev=0.45, vel=0.45); T.part("tb", "tamb", g=-10, rev=0.3, vel=0.4)
    OST = "d4:.5 a4 eb5 d5 a4 bb4 a4 g4 |"
    T.add("ps", 1, OST, oct=1, rep=12, vel=0.42); T.add("ps", 21, OST, oct=1, rep=16, vel=0.42); T.add("tr", 21, "d4:.5 d4 a4 d4 bb4 a4 g4 a4 |", rep=8, vel=0.45)
    T.arp("hp", a2 + a3, "b 2 3 4 5 4 3 2", lo="d3", vel=0.46); T.add("hp", 3, "d2:4 | d2:4 |", vel=0.45)
    T.add("rec", 5, U, mel=True); T.add("ar", 5, "a4:4 | g4:4 | a4:2 c5 | bb4:4, | bb4:2 g4 | g4:4 | f4:2 g4 | a4:4, |", vel=0.4)
    T.add("hn", 13, U, oct=-1, mel=True); T.add("vn", 13, U, vel=0.55); T.add("tn", 13, "a3:4 | bb3 | a3 | bb3, | g3 | eb3 | f3:2 g3 | a3:4, |", vel=0.45)
    T.add("ob", 21, "d5:1 eb5:.5 d5 a4:2, | r:2 a4:.5 bb4 a4 g4 | eb5:1 f5:.5 eb5 bb4:2, | r:2 bb4:.5 d5 bb4 g4 | d5:1 g5:.5 f5 d5:2, | r:2 d5:.5 eb5 d5 bb4 | g4:1 bb4 eb5 g5 | a5:4, |", mel=True)
    T.add("fl", 21, "r:4 | d5:1 eb5:.5 d5 a4:2, | r:4 | eb5:1 f5:.5 eb5 bb4:2, | r:4 | d5:1 g5:.5 f5 d5:2, | eb5:2 g5 | a5:4, |", oct=1, vel=0.42)
    T.add("vn", 29, U, mel=True, vel=0.78); T.add("fl", 29, U, oct=1, vel=0.55); T.add("hn", 29, U, oct=-1, vel=0.72); T.add("tn", 29, "a3:4 | bb3 | a3:2 c4 | bb3:4, | g3 | eb3 | f3:2 g3 | a3:4, |", vel=0.6)
    T.pad("va", a1[4:] + a2 + a3, "f#3", "eb4", 2, vel=0.45); T.bass("vc", ci + a1 + a2, "r:3 5:1", lo="d2", vel=0.45); T.bass("vc", m1, "r:.5' r:.5' 5:.5' r:.5' r:.5' r:.5' 5:.5' 8:.5'", lo="d2", vel=0.45); T.bass("vc", a3, "r:3 5:1", lo="d2", vel=0.58); T.bass("cb", a2 + m1 + a3, "r:4", lo="d1", vel=0.5)
    T.drums("tk", 1, "X.....x.|X...x...", rep=2, vel=0.42); T.drums("tk", 5, "X.....x.|x.......", rep=4, vel=0.38); T.drums("tk", 13, "X...x.x.|X.....x.", rep=4, vel=0.48); T.drums("tk", 21, "X..x..x.|X..x.xx.", rep=4, vel=0.45); T.drums("tk", 29, "X..x..x.|X..xx.xx", rep=4, vel=0.56)
    T.drums("th", 3, "..o.x..o", rep=2); T.drums("th", 13, "..o.x..o", rep=8); T.drums("th", 21, "o.x.oxo.", rep=16, vel=0.45); T.drums("fr", 21, "..xo..xo", rep=16, vel=0.38); T.drums("nb", 1, "x.......|........", rep=14, vel=0.3); T.drums("cp", 21, "....x...|....x.x.", rep=8, vel=0.4); T.drums("tb", 29, "..x...x.", rep=8, vel=0.38)
    T.hit("gg", 1, vel=0.35); T.hit("gg", 13, vel=0.4); T.hit("gg", 29, vel=0.5)
    T.loop = (5, 37)
    return T


@score
def nagisa():
    # 1万年前。歌は、まだ3つの音の呼び声
    T = Track("nagisa", 276, meter=6, room="open", lufs=-17.5, title="はじまりの渚")
    D = "D | D | Bm7 | A | D | D | G | A"
    cs = [T.chords(b, D) for b in (1, 9, 17, 25, 33, 41, 49)]
    T.part("ka", "kalim", g=0, rev=0.3, vel=0.5); T.part("mr", "marim", g=-4, rev=0.28, vel=0.42); T.part("oca", "ocar", g=1, rev=0.42, vel=0.6); T.part("ocb", "ocarn", g=-2, rev=0.5, vel=0.5, pan=0.4); T.part("rec", "rec", g=-1, rev=0.4, vel=0.52)
    T.part("oc", "ocean", g=-6, rev=0.3, vel=0.5); T.part("fr", "frame", g=-6, rev=0.28, vel=0.45); T.part("sl", "slitl", g=-7, rev=0.28, vel=0.45); T.part("sh", "slith", g=-8, rev=0.28, vel=0.42); T.part("cp", "clap", g=-9, rev=0.36, vel=0.45); T.part("ls", "lshak", g=-8, rev=0.25, vel=0.4); T.part("cb", "cbpz", g=-3, rev=0.2, vel=0.5); T.part("va", "vla", g=-8, rev=0.4, vel=0.36); T.part("fh", "fharp", g=-5, rev=0.32, vel=0.4)
    T.arp("ka", sum(cs, []), "b 2 4 3 4 2", step=1, lo="d4", vel=0.44, acc=0.12, ring=False); T.arp("mr", cs[2] + cs[3] + cs[4] + cs[5], "0 - 2 1 - 2", step=1, lo="d3", vel=0.4, ring=False); T.arp("fh", cs[4] + cs[5], "0 2 3 4 3 2", step=1, lo="d4", vel=0.38)
    K = "e5:3 d5 | a4:6, | r:6 | r:6 |"; Q = "r:6 | r:6 | b4:3 d5 | a4:6, |"
    T.add("oca", 9, K + " " + K, mel=True); T.add("ocb", 9, Q + " " + Q, vel=0.42)
    T.add("oca", 17, "e5:2 d5:1 a4:3 | b4:2 d5:1 a4:3, | f#5:2 e5:1 d5:3 | e5:5, r:1 | e5:2 d5:1 a4:3 | b4:2 d5:1 a4:3, | b4:2 d5:1 e5:2 d5:1 | e5:5, r:1 |", mel=True)
    T.add("oca", 25, "e5:2 d5:1 a4:3 | b4:2 d5:1 a4:3, | f#5:2 e5:1 d5:3 | e5:5, r:1 | a5:2 f#5:1 e5:3 | d5:2 e5:1 a4:3, | b4:2 d5:1 e5:2 d5:1 | e5:5, r:1 |", mel=True); T.add("rec", 25, "a4:3 f#4 | f#4 f#4, | d5:3 b4 | c#5:5, r:1 | f#5:3 a4 | a4 f#4, | g4:3 b4 | c#5:5, r:1 |")
    T.add("rec", 33, "d5:2 e5:1 f#5:3 | e5:2 d5:1 a4:3, | d5:2 e5:1 f#5:2 a5:1 | e5:5, r:1 | d5:2 e5:1 f#5:3 | e5:2 d5:1 b4:3, | d5:2 b4:1 g4:2 b4:1 | a4:5, r:1 |", mel=True); T.add("ocb", 35, "r:3 a5:3 | a5:6, | r:6 | r:3 a5:3 | b5:3 a5 | | | |".replace("| | |", "|"), vel=0.36)
    T.add("oca", 41, "e5:2 d5:1 a4:3 | b4:2 d5:1 a4:3, | f#5:2 e5:1 d5:3 | e5:5, r:1 | a5:2 f#5:1 e5:3 | d5:2 e5:1 a4:3, | b4:2 d5:1 e5:2 d5:1 | e5:5, r:1 |", mel=True, vel=0.66); T.add("rec", 41, "a4:3 f#4 | f#4 f#4, | d5:3 b4 | c#5:5, r:1 | f#5:3 a4 | a4 f#4, | g4:3 b4 | c#5:5, r:1 |", vel=0.55); T.add("ocb", 49, Q + " " + Q, vel=0.4)
    T.bass("cb", cs[2] + cs[3] + cs[4] + cs[5], "r:3 5:3", lo="d2", vel=0.46); T.pad("va", cs[4] + cs[5], "f#3", "e4", 2, vel=0.34)
    for b in range(1, 57, 8): T.hit("oc", b, vel=0.5, dur=44)
    T.drums("fr", 5, "X..x..", step=1, rep=52, vel=0.4); T.drums("sl", 9, "x..x.o", step=1, rep=48, vel=0.4); T.drums("sh", 17, "..o.x.", step=1, rep=40, vel=0.36); T.drums("cp", 25, "...x..|...x.x", step=1, rep=4, vel=0.42); T.drums("cp", 41, "...x..|...x.x", step=1, rep=8, vel=0.44); T.drums("ls", 17, "x..x..", step=1, rep=32, vel=0.4)
    T.loop = (9, 57)
    return T


@score
def dusk():
    # 暮れ残り。鐘は4つ鳴って、5つめが来ない
    T = Track("dusk", 58, room="big", lufs=-20.5, title="暮れ残り")
    ch = T.chords(1, "Gmaj9 | F#m7 | Em9 | F#m7 | Gmaj9 | D/F# | Bbmaj7 | A7sus4 | Bm7 | Bm7/A | Gmaj7 | Gmaj7 | Em7 | F#m7 | Gmaj7 | F#sus4 | Gmaj9 | F#m7 | Em9 | Bm7 | Gmaj9 | D/F# | Gm6/Bb | A7sus4")
    T.part("ch", "chime", g=1, rev=0.6, vel=0.45); T.part("gl", "glock", g=-10, rev=0.7, vel=0.25); T.part("vb", "vibow", g=-6, rev=0.6, vel=0.38); T.part("vn", "vln", g=-5, rev=0.55, vel=0.36); T.part("va", "vla", g=-4, rev=0.55, vel=0.38); T.part("vc", "vc", g=-3, rev=0.5, vel=0.4); T.part("cb", "cb", g=-6, rev=0.35, vel=0.38)
    T.part("cl", "clar", g=0.5, rev=0.55, vel=0.5); T.part("ob", "oboe", g=-1, rev=0.55, vel=0.45); T.part("hp", "harp", g=-4, rev=0.5, vel=0.35); T.part("tb", "tbell", g=-14, rev=0.9, vel=0.22, pan=0.5)
    K = "e5:2 d5 | a4:2 b4:2 | r:4 | r:4 |"
    T.add("ch", 1, K, mel=True); T.add("ch", 5, K); T.add("ch", 17, K, mel=True); T.add("ch", 21, K); T.add("gl", 1, "e6:2 d6 | a6? b6:2 |".replace("a6?", "a6:2"), vel=0.18); T.add("gl", 17, "e6:2 d6 | a6:2 b6 |", vel=0.18)
    T.add("cl", 3, "r:2 b4:1 d5 | c#5:3, a4:1 | b4:4, | r:4 | r:2 d5:1 f5 | e5:3, d5:1 |", mel=True)
    T.add("ob", 9, "f#5:1 f#5 e5:2, | f#5:1 f#5 d5:2, | e5:1 f#5 e5 d5 | b4:3, r:1 | d5:1 e5 g5 b5 | a5:1 g#5? a5:2, | b5:1 a5 f#5 d5 | c#5:3, r:1 |".replace("g#5? ", "f#5 "), mel=True)
    T.add("cl", 19, "r:2 g4:1 b4 | d5:4, | r:4 | r:2 a4:1 d5 | d5:2 bb4 | b4:4, |", mel=True)
    T.pad("va", ch, "g3", "e4", 2, vel=0.36); T.pad("vn", ch, "d4", "b4", 1, vel=0.32); T.bass("vc", ch, "r:4", lo="e2", vel=0.38); T.bass("cb", ch[8:], "r:4", lo="e1", vel=0.36); T.arp("hp", ch[8:16], "b 1 3 4 5 4 3 1", lo="d3", vel=0.32)
    T.add("vb", 7, "f5:4 | e5:4, |"); T.add("vb", 15, "f#5:4 | f#5:4, |"); T.add("tb", 24, "r:2 d4:2", vel=0.2)
    T.dyn("va vn vc cb", (1, -5), (5, -2), (9, 0), (14, 1), (17, -3), (22, -1), (25, -5))
    return T


@score
def kane():
    # 鐘の浜。夕飯のけむりと、子を呼ぶ声
    T = Track("kane", 88, meter=3, room="hall", lufs=-19.0, title="夕飯のけむり")
    T.tempo((1, 84), (5, 88), (20.2, 88), (20.95, 78), (21.05, 88), (28.2, 87), (28.95, 76), (29.05, 87), (44, 85), (44.95, 74))
    C = "D | A/C# | Bm7 | A | D/F# | Em7 | Bm7 | A7sus4 | D | A/C# | Bm7 | Gmaj7 | D/F# | Em7 | A7sus4 | D"
    M = "f#5:2 d5:1 | e5:2 a4:1 | d5:1 e5 f#5 | e5:3, | f#5:2 a5:1 | g5:2 e5:1 | f#5:1 e5 d5 | e5:3, | f#5:2 d5:1 | e5:2 a4:1 | d5:1 e5 f#5 | b5:3, | a5:2 f#5:1 | g5:1 f#5 e5 | d5:2 e5:1 | d5:3, |"
    U3 = "e5:1.5 d5:.5 a4:1 | b4:1 d5 e5:.5 d5 | e5:1.5 f#5:.5 a5 f#5 | e5:3, | g5:1.5 f#5:.5 e5 d5 | e5:1 d5:.5 b4:1.5 | a4:1.5 b4:.5 d5 e5 | d5:3, |"
    ci = T.chords(1, "D | G/D | D | G/D"); a1 = T.chords(5, C); b1 = T.chords(21, "Gmaj7 | Em7 | F#m7 | Bm7 | Gmaj7 | Em7 | G:1.5 A7sus4:1.5 | D"); a2 = T.chords(29, C)
    T.part("hp", "fharp", g=0, rev=0.38, vel=0.46); T.part("fl", "flute", g=0.5, rev=0.45, vel=0.55); T.part("oca", "ocar", g=-1.5, rev=0.48, vel=0.5); T.part("vn", "vln", g=0, rev=0.46, vel=0.52); T.part("va", "vla", g=-5, rev=0.45, vel=0.4); T.part("vc", "vc", g=-3, rev=0.4, vel=0.46); T.part("cb", "cbpz", g=-5, rev=0.25, vel=0.4); T.part("cl", "clar", g=-2, rev=0.42, vel=0.46); T.part("ch", "chime", g=-7, rev=0.6, vel=0.32)
    T.arp("hp", ci + a1, "b 1 2 3 2 1", step=0.5, lo="a3", vel=0.42, acc=0.08); T.arp("hp", b1, "b 1 2 3 2 1", step=0.5, lo="a3", vel=0.4); T.arp("hp", a2, "b 2 3 4 3 2", step=0.5, lo="a3", vel=0.45)
    T.add("fl", 5, M, mel=True); T.add("oca", 21, U3, mel=True); T.add("vn", 29, M, mel=True); T.add("fl", 29, "a5:3 | a5 | f#5 | c#5, | d5:2 f#5:1 | e5:3 | d5 | d5, | a5 | a5 | f#5 | d5:2 g5:1 | f#5:3 | e5 | d5:2 c#5:1 | d5:3, |", vel=0.4); T.add("cl", 13, "d4:3 | c#4 | b3:2 d4:1 | d4:3, | d4 | e4 | g4:2 g4:1 | f#4:3, |", vel=0.42)
    T.pad("va", b1 + a2, "f#3", "e4", 2, vel=0.38); T.bass("vc", b1 + a2, "r:3", lo="d2", vel=0.42); T.bass("cb", a1 + a2, "r:3", lo="d2", vel=0.38); T.add("ch", 3, "r:1 e5:1 d5:1 | r:1 a4:1 b4:1", vel=0.25); T.add("ch", 28, "r:1 a5:1 d6:1", vel=0.22)
    T.dyn("va vc", (21, -7), (25, -2), (29, 0), (41, 0), (45, -5))
    T.loop = (5, 45)
    return T


@score
def warabe():
    # 1万年前の夜。海に背を向けて、朝まで歌う
    T = Track("warabe", 69, room="big", lufs=-18.6, title="みるな、あるくな")
    H = "D5 | D5 | F | C/G | F | Dm | Am | D5"
    ci = T.chords(1, "D5 | D5"); a1 = T.chords(3, H); a2 = T.chords(11, H); a3 = T.chords(19, H)
    T.part("rec", "rec", g=1, rev=0.55, vel=0.55); T.part("oca", "ocar", g=-3, rev=0.6, vel=0.45); T.part("va", "vla", g=-3, rev=0.6, vel=0.4); T.part("vc", "vc", g=-3, rev=0.55, vel=0.42); T.part("cb", "cb", g=-3, rev=0.4, vel=0.45); T.part("ps", "psalb", g=-9, rev=0.7, vel=0.34)
    T.part("fr", "frame", g=0, rev=0.45, vel=0.5); T.part("gc", "gc", g=-5, rev=0.45, vel=0.36); T.part("ls", "lshak", g=-8, rev=0.4, vel=0.36); T.part("tk", "taiko", g=-7, rev=0.5, vel=0.36)
    T.bass("cb", ci + a1 + a2 + a3, "r:4", lo="d1", vel=0.44); T.add("vc", 1, "[d2,a2]:8 | |", vel=0.36)
    T.add("rec", 3, ISARI, mel=True); T.pad("vc", a1, "d2", "d3", 1, vel=0.34)
    T.add("rec", 11, ISARI, mel=True); T.add("oca", 11, ISARI, tr=-5, vel=0.42); T.add("va", 11, ISARI, oct=-1, vel=0.4); T.pad("vc", a2, "d2", "d3", 1, vel=0.36)
    T.add("rec", 19, ISARI, mel=True, vel=0.62); T.add("oca", 19, ISARI, vel=0.4); T.add("va", 19, ISARI, tr=-5, vel=0.46); T.add("vc", 19, ISARI, oct=-2, vel=0.5)
    T.add("ps", 3, "a5:8 | | c6:8 | | a5:8 | | g5:8 | |", vel=0.3); T.add("ps", 19, "d6:8 | | c6:8 | | d6:8 | | a5:8 | |", vel=0.3)
    T.drums("fr", 1, "X..o....|x..o....", rep=5, vel=0.42); T.drums("fr", 11, "X..o..x.|x..o..o.", rep=4, vel=0.46); T.drums("fr", 19, "X..o..x.|X..o.xo.", rep=4, vel=0.52)
    T.drums("ls", 11, "..x...x.|..x...x.", rep=8, vel=0.3); T.drums("tk", 19, "x.......|x.....o.", rep=4, vel=0.36)
    for b in range(1, 27, 2): T.hit("gc", b, vel=0.3)
    T.loop = (3, 27)
    return T


@score
def dry():
    # 涸れ海。塩のひかる、だれもいない海の底
    T = Track("dry", 76, room="big", lufs=-19.0, title="涸れ海")
    ci = T.chords(1, "E5 | E5 | E5 | E5"); a1 = T.chords(5, "E5 | E5 | Am/E | Am/E | Fmaj7/E | F | Am | E5"); m1 = T.chords(13, "Am/E | F | E5 | E5"); b1 = T.chords(17, "Am | Am/C | Fmaj7 | E5 | Am/C | Fmaj7 | Dm6 | E5"); c1 = T.chords(25, "Em | Em | Am7 | D | Em7 | G | Am7 | E5")
    T.part("tr", "tranh", g=0, rev=0.42, vel=0.5); T.part("ob", "oboe", g=1, rev=0.5, vel=0.55); T.part("rec", "rec", g=-1, rev=0.52, vel=0.5); T.part("vn", "vln", g=-8, rev=0.5, vel=0.34); T.part("vc", "vc", g=-4, rev=0.42, vel=0.42); T.part("cb", "cb", g=-4, rev=0.35, vel=0.45); T.part("ps", "psalb", g=-6, rev=0.6, vel=0.36)
    T.part("fr", "frame", g=-3, rev=0.4, vel=0.45); T.part("db", "darb", g=-6, rev=0.35, vel=0.42); T.part("dh", "darbh", g=-9, rev=0.35, vel=0.38); T.part("ls", "lshak", g=-9, rev=0.35, vel=0.35); T.part("sc", "cym", g=-12, rev=0.4, vel=0.25)
    T.bass("cb", ci + a1 + m1 + b1 + c1, "r:4", lo="e1", vel=0.42); T.add("vc", 1, "[e2,b2]:8 | | [e2,b2]:8 | | [e2,b2]:8 | | [e2,c3]:8 | |", vel=0.36); T.pad("vc", b1 + c1, "e2", "e3", 2, vel=0.4); T.add("ps", 1, "b5:8 | | e6:8 | |"); T.add("ps", 13, "a5:4 | c6:4 | b5:8 | |")
    T.add("tr", 1, "e3:1.5 b3:.5 e4:2 | r:2 f4:.5 e4 b3:1 | e3:1.5 b3:.5 e4:1 a4 | b4:4 | e3:2 b3 | r:2 e4:.5 f4 e4:1 | a3:2 e4 | r:3 c4:.5 b3 | f3:2 c4 | r:2 a4:.5 b4 c5:1 | a3:2 e4 | r:1 e4:.5 f4 b4:2 |", vel=0.46)
    T.add("ob", 5, "b4:3 c5:1 | b4:2 a4:1 f4 | e4:4, | r:2 e4:1 a4 | b4:2 c5:1 e5 | f5:1 e5 c5 b4 | a4:1.5 b4:.5 c5:1 a4 | b4:4, |", mel=True)
    T.add("tr", 13, "a4:.5 b4 c5 e5 c5 b4 a4 e4 | f4:.5 a4 c5 f5 e5:1 c5 | b4:.5 c5 b4 a4 f4 e4 b3:1 | e4:1.5 f4:.5 e4:2 |", mel=True, vel=0.55)
    T.add("tr", 17, "a3:1.5 e4:.5 a4:2 | c4:1.5 e4:.5 a4:2 | f3:1.5 c4:.5 a4:2 | e3:1.5 b3:.5 e4:2 | c4:1.5 e4:.5 a4:2 | f3:1.5 c4:.5 a4:1 c5 | d4:1.5 a4:.5 b4:1 f4 | e3:1.5 b3:.5 e4:2 |", vel=0.44)
    T.add("ob", 17, "e5:3 f5:1 | e5:2 c5:1 b4 | c5:2 b4:1 a4 | b4:4, | e5:2 a5 | f5:1 e5 c5 b4 | a4:2 f4:1 a4 | e4:4, |", mel=True, vel=0.6)
    T.add("rec", 25, ISARI, tr=2, mel=True); T.add("tr", 25, "e3:1 b3 e4:2 | e3:1 b3 g4:2 | a3:1 e4 g4:2 | d4:1 a4 f#4:2 | e3:1 b3 d4 g4 | g3:1 d4 b4:2 | a3:1 e4 g4:2 | e3:1.5 b3:.5 e4:2 |", vel=0.42)
    T.pad("vn", b1 + c1, "e4", "c5", 1, vel=0.3)
    T.drums("fr", 3, "X.....o.|........", rep=1, vel=0.36); T.drums("fr", 5, "X.....o.|....x...", rep=6, vel=0.36); T.drums("fr", 17, "X..o..x.|X...x.o.", rep=8, vel=0.4); T.drums("db", 17, "...x....|...x..o.", rep=8, vel=0.36); T.drums("dh", 17, ".....x.o|..o..x.x", rep=8, vel=0.32); T.drums("ls", 1, "x...|....", step=1, rep=16, vel=0.3)
    for b in (5, 17, 25): T.hit("sc", b, vel=0.2)
    T.loop = (5, 33)
    return T


@score
def peak():
    # 磐座の峰の塔。風と石
    T = Track("peak", 74, room="big", lufs=-17.8, title="風の棚")
    A = "Cm | Ab | Eb | F | Cm | Abmaj7 | Bb | C5"; B = "Ebmaj7 | F | Gm7 | Cm7 | Abmaj7 | Bb | Gsus4 | G"
    MA = "g4:1 c5:2 d5:1 | eb5:3 d5:1 | c5:1 bb4 g4:2 | f4:4, | g4:1 c5:2 d5:1 | eb5:2 f5:1 g5 | f5:1 eb5 d5 bb4 | c5:4, |"; MB = "bb5:2 g5:1 f5 | a5:2 f5:1 c5 | d5:1 f5 bb5 a5 | g5:4, | c6:2 bb5:1 g5 | f5:1 eb5 d5 f5 | g5:2 c5 | b4:4, |"
    ci = T.chords(1, "C5 | Bb/C | C5 | Bb/C"); a1 = T.chords(5, A); a2 = T.chords(13, A); b1 = T.chords(21, B); a3 = T.chords(29, A)
    T.part("hn", "horn", g=1, rev=0.55, vel=0.62); T.part("vn", "vln", g=0.5, rev=0.45, vel=0.6); T.part("va", "vla", g=-4, rev=0.45, vel=0.46); T.part("vc", "vc", g=-2, rev=0.4, vel=0.52); T.part("cb", "cb", g=-4, rev=0.3, vel=0.5); T.part("fl", "flute", g=-1, rev=0.5, vel=0.52); T.part("ob", "oboe", g=-1, rev=0.48, vel=0.52); T.part("tr", "tranh", g=-4, rev=0.42, vel=0.44); T.part("hp", "harp", g=-3, rev=0.42, vel=0.45); T.part("tn", "tbn", g=-5, rev=0.45, vel=0.5)
    T.part("av", "anvil", g=-14, rev=0.7, vel=0.35); T.part("tk", "taiko", g=-5, rev=0.42, vel=0.45); T.part("gc", "gc", g=-8, rev=0.4, vel=0.35); T.part("sw", "swell4", g=-10, rev=0.4); T.part("wd", "wood", g=-13, rev=0.6, vel=0.3)
    T.arp("tr", ci + a1, "0 2 3 - 4 3 2 -", lo="c4", vel=0.38, ring=True); T.arp("hp", a2 + b1 + a3, "b 2 3 4 5 4 3 2", lo="c3", vel=0.42)
    T.add("hn", 5, MA, mel=True); T.add("ob", 13, MA, mel=True); T.add("hn", 13, "c4:4 | c4 | bb3:2 eb4 | c4:4, | eb4 | c4:2 eb4 | d4:4 | c4, |", vel=0.45); T.add("fl", 13, "r:4 | r:2 g5:1 f5 | r:4 | a5:2 g5:1 f5 | r:4 | r:2 c6 | bb5:4 | g5, |", vel=0.42)
    T.add("vn", 21, MB, mel=True, vel=0.7); T.add("hn", 21, "g4:4 | f4 | bb4:2 a4 | g4:4, | eb4 | f4 | g4 | g4, |", vel=0.55); T.add("vn", 29, MA, oct=1, mel=True, vel=0.66); T.add("hn", 29, MA, vel=0.66); T.add("tn", 29, "g3:4 | ab3 | g3 | a3, | g3 | ab3 | bb3 | g3, |", vel=0.5)
    T.pad("va", a2 + b1 + a3, "g3", "eb4", 2, vel=0.44); T.bass("vc", ci + a1, "r:4", lo="c2", vel=0.42); T.bass("vc", a2 + b1 + a3, "r:2 5:1 8:1", lo="c2", vel=0.5); T.bass("cb", a2 + b1 + a3, "r:4", lo="e1", vel=0.48)
    T.drums("av", 1, "....x...|........", rep=2, vel=0.32); T.drums("av", 5, "........|....x.o.", rep=8, vel=0.26); T.drums("wd", 5, "x.......|........", rep=8, vel=0.25); T.drums("tk", 13, "X.......|X.....x.", rep=4, vel=0.36); T.drums("tk", 21, "X.....x.|X...x.x.", rep=8, vel=0.44)
    for b in (13, 21, 29): T.hit("sw", b, vel=0.4); T.hit("gc", b, vel=0.4)
    T.loop = (5, 37)
    return T
