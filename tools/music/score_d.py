# 楽譜（その4）：戦い。
from engine import Track
from score_a import UTA
from score_b import ISARI

SCORES = {}


def score(f):
    SCORES[f.__name__.rstrip("_")] = f
    return f


def band(T, k=0.0):
    """戦いの楽器ひとそろい"""
    T.part("s1", "vlnsp", g=-3 + k, rev=0.24, vel=0.6); T.part("s2", "vlasp", g=-3 + k, rev=0.24, vel=0.6); T.part("s3", "vcsp", g=-1 + k, rev=0.2, vel=0.66); T.part("cb", "cbpz", g=-3, rev=0.12, vel=0.7); T.part("cbs", "cb", g=-4, rev=0.2, vel=0.62)
    T.part("vn", "vln", g=1.5, rev=0.32, vel=0.75); T.part("va", "vla", g=-3, rev=0.32, vel=0.6); T.part("hn", "horn", g=0, rev=0.42, vel=0.75); T.part("tp", "tptf", g=-3.5, rev=0.36, vel=0.72); T.part("tb", "tbn", g=-3, rev=0.36, vel=0.72); T.part("tbs", "tbnst", g=-3, rev=0.28, vel=0.75); T.part("tu", "tuba", g=-4, rev=0.28, vel=0.68)
    T.part("tk", "taiko", g=-1, rev=0.26, vel=0.62); T.part("tks", "taikos", g=-5, rev=0.24, vel=0.5); T.part("sn", "snare", g=-7, rev=0.26, vel=0.5); T.part("tm", "gc", g=-6, rev=0.3, vel=0.6); T.part("ti", "taiko", g=-4, rev=0.36, vel=0.6)
    T.part("cr", "crash", g=-8, rev=0.36, vel=0.55); T.part("sw", "swell2", g=-8, rev=0.34, vel=0.5); T.part("tm2", "tamb", g=-9, rev=0.22, vel=0.42); T.part("cj", "cajonh", g=-10, rev=0.2, vel=0.5)


def riff(T, part, ch, pat, lo, vel=None, step=0.5):
    T.arp(part, ch, pat, step=step, lo=lo, vel=vel, acc=0.16, ring=False, gate=0.9)


@score
def battle():
    T = Track("battle", 154, room="room", lufs=-15.5, title="退けば、のまれる")
    A = "Dm | C | Bb | C | F | Bbmaj7 | Gm7 | A7"; B = "F | C/E | Dm | Am | Bb | F:2 C:2 | Gm7:2 A7:2 | Asus4:2 A:2"; C = "Dm | Dm | Bb | C | Dm | F | Gm | A7"
    MA = "a4:.5 d5:1 e5:.5 f5:1 e5:.5 d5 | c5:1 g4:.5 a4:2.5, | a4:.5 d5:1 e5:.5 f5:1 g5:.5 f5 | e5:3, c5:1 | a5:1.5 g5:.5 f5:1 e5:.5 d5 | e5:.5 f5 d5:1 a4:2, | bb4:1 d5:.5 f5 g5:1 e5 | a5:1 g5:.5 e5 c#5:2, |"
    MB = "c5:1.5 f5:.5 a5:2 | g5:1.5 f5:.5 e5:2, | f5:1.5 e5:.5 d5:1 f5 | c5:3, a4:1 | bb4:1.5 d5:.5 f5:1 bb5 | a5:1.5 g5:.5 f5:1 e5 | d5:1 e5:.5 f5 g5:1 f5:.5 e5 | a5:3, r:1 |"
    ci = T.chords(1, "Dm | Dm | Dm | A7"); a1 = T.chords(5, A); a2 = T.chords(13, A); b1 = T.chords(21, B); c1 = T.chords(29, C); a3 = T.chords(37, A)
    band(T)
    allc = ci + a1 + a2 + b1 + c1 + a3
    riff(T, "s2", ci + a1 + a2, "0 0 2 0 3 0 2 1", "d3", 0.55); riff(T, "s1", a2 + a3, "2 1 0 1 3 1 0 1", "a4", 0.46); riff(T, "s3", ci + a1 + a2, "b b B b b B b B", "d3", 0.62)
    riff(T, "s2", b1, "0 1 2 1 3 2 1 2", "f3", 0.5); riff(T, "s3", b1, "b - B - b - B B", "d3", 0.55); riff(T, "s2", c1 + a3, "0 0 2 0 3 0 2 1", "d3", 0.6); riff(T, "s3", c1 + a3, "b b B b b B b B", "d3", 0.68); riff(T, "s1", c1, "0 0 0 0 1 0 2 1", "d5", 0.42)
    T.bass("cb", allc, "r:.5 r:.5 r:.5 5:.5 r:1 5:.5 8:.5", lo="d2", vel=0.66); T.bass("cbs", a1 + a2 + b1 + c1 + a3, "r:4", lo="e1", vel=0.5)
    T.add("s1", 1, "d5:.5' d5:.25 d5 f5:.5 d5 a5 d5 g5 f5 | d5:.5' d5:.25 d5 f5:.5 d5 a5 d5 g5 f5 | d5:.5' d5:.25 d5 f5:.5 d5 a5 d5 g5 f5 | e5:.5 f5 g5 a5 bb5 a5 g5 e5 |", vel=0.6)
    T.add("hn", 5, MA, mel=True); T.add("vn", 13, MA, mel=True); T.add("tp", 13, MA, vel=0.58); T.add("hn", 13, "d4:4 | e4:2 c4 | d4:4 | c4:3, r:1 | f4:4 | d4 | d4:2 bb3 | c#4:2 e4:2, |", vel=0.6)
    T.add("vn", 21, MB, mel=True); T.add("hn", 21, "a3:2 c4 | c4:4, | d4:2 a3 | e4:4, | d4:2 f4 | c4 e4 | bb3 c#4 | d4 c#4, |", vel=0.6); T.pad("va", b1, "c4", "a4", 2, vel=0.5)
    R = "d5:.5' d5' r d5' f5:.5 e5' d5:1, |"; T.add("tp", 29, R + " r:4 | d5:.5' d5' r d5' f5:.5 g5' f5:1, | e5:3, r:1 | " + R + " a4:.5' c5' f5' a5' c6:2, | bb5:1 a5:.5 g5 f5 d5 g5 f5 | e5:1 c#5 a4:2, |", vel=0.68, mel=True)
    T.add("tbs", 29, "d3:.5 r d3 r d3 d3 r d3 | d3:.5 r d3 f3 g3 f3 d3 c3 | bb2:.5 r bb2 r bb2 bb2 r bb2 | c3:.5 r c3 e3 g3 e3 c3 bb2 | d3:.5 r d3 r d3 d3 r d3 | f3:.5 r f3 a3 c4 a3 f3 e3 | g3:.5 r g3 r g3 bb3 r g3 | a3:.5 r a3 r a3 g3 e3 c#3 |", vel=0.7); T.add("hn", 30, "f4:1.5 e4:.5 d4:2, | r:4 | g4:1.5 f4:.5 e4:2, | r:4 | a4:2 c5 | bb4:4 | a4:2 g4, |", vel=0.66)
    T.add("vn", 37, MA, mel=True, vel=0.85); T.add("tp", 37, MA, vel=0.68); T.add("hn", 37, MA, oct=-1, vel=0.7); T.add("tb", 37, "a3:4 | g3 | f3 | g3, | a3 | bb3 | bb3:2 g3 | a3:4, |", vel=0.6); T.add("tu", 37, "d2:4 | c2 | bb1 | c2, | f2 | bb1 | g1 | a1, |", vel=0.55)
    T.drums("tk", 1, "X..x..x.|X..x..x.|X..x..x.|X.x.xxxx", vel=0.58); T.drums("tk", 5, "X..x..x.|X..xx.x.", rep=8, vel=0.55); T.drums("tk", 21, "X.....x.|X...x.x.", rep=4, vel=0.5); T.drums("tk", 29, "X..x..x.|X.xx.xxx", rep=8, vel=0.62)
    T.drums("sn", 5, "..x...x.|..x..ox.", rep=8, vel=0.42); T.drums("sn", 21, "..x...x.", rep=7, vel=0.38); T.drums("sn", 28, "x.x.xoxoxxxxxxxx", step=0.25, vel=0.44); T.drums("sn", 29, "..x..ox.|..x.oox.", rep=8, vel=0.46); T.drums("tks", 13, "o.oxo.xo", rep=8, vel=0.38); T.drums("tks", 29, "o.oxo.xo", rep=16, vel=0.42); T.drums("tm2", 21, "o.x.o.x.", rep=8); T.drums("tm2", 37, "oxoxoxox", rep=8, vel=0.36)
    for b in (5, 13, 21, 29, 37): T.hit("cr", b, vel=0.5 if b < 29 else 0.62); T.hit("sw", b, vel=0.45)
    T.hit("tm", 1, vel=0.6); T.timp("ti", 4, "a2", at=2, vel=0.6, roll=2); [T.timp("ti", b, n, vel=0.6) for b, n in ((5, "d2"), (13, "d2"), (21, "f2"), (29, "d2"), (37, "d2"))]
    T.loop = (5, 45)
    return T


@score
def battle2():
    # 5章からの戦い。3・3・2のきざみ。低い金管に、わらべ歌の影
    T = Track("battle2", 148, room="room", lufs=-15.5, title="潮の変わり目")
    A = "Em | Em | C | D | Em | G | Am7 | B7"; B = "C | D | Bm7 | Em | C | D | F#m7b5 | B7"; C = "Em | Em | G | Am | C | Am7 | Bm7 | Em:3 B7:1"
    MA = "b4:1.5 e5 f#5:1 | g5:1 f#5:.5 e5 b4:2, | c5:1.5 e5 g5:1 | f#5:3, d5:1 | b4:1.5 e5 f#5:1 | g5:1 a5:.5 b5 d5:2, | c5:1 e5:.5 g5 a5:1 g5 | f#5:1.5 d#5 b4:1, |"
    MB = "g5:1.5 e5 c5:1 | a5:1.5 f#5 d5:1, | b5:1 a5:.5 f#5 d5:1 f#5 | g5:3, r:1 | e5:.5 g5 c6:2 b5:1 | a5:1 f#5:.5 a5 d6:2, | c6:1 b5:.5 a5 e5:1 a5 | b5:3, r:1 |"
    ci = T.chords(1, "Em | Em | Em | B7"); a1 = T.chords(5, A); a2 = T.chords(13, A); b1 = T.chords(21, B); c1 = T.chords(29, C); a3 = T.chords(37, A)
    band(T); T.part("sv", "solovn", g=1.5, rev=0.3, vel=0.72); T.part("ob", "oboe", g=0, rev=0.3, vel=0.66); T.part("tr", "tranh", g=-3, rev=0.26, vel=0.55); T.part("db", "darb", g=-4, rev=0.2, vel=0.55); T.part("dh", "darbh", g=-7, rev=0.2, vel=0.5); T.part("dt", "darbt", g=-9, rev=0.2, vel=0.5)
    P3 = "2 0 1 2 0 1 2 1"
    riff(T, "s2", ci + a1 + a2 + c1 + a3, P3, "e3", 0.55); riff(T, "s1", a2 + a3, P3, "b4", 0.42); riff(T, "s3", ci + a1 + a2 + c1 + a3, "b - b b - b b B", "e3", 0.62); riff(T, "tr", ci + a1 + c1, "0 2 4 1 3 5 2 4", "e4", 0.44); riff(T, "s2", b1, "0 1 2 3 2 1 2 1", "e3", 0.5); riff(T, "s3", b1, "b - - b - - B -", "e3", 0.58)
    T.bass("cb", ci + a1 + a2 + b1 + c1 + a3, "r:1.5 r:1.5 5:1", lo="e2", vel=0.68); T.bass("cbs", a2 + b1 + c1 + a3, "r:4", lo="e1", vel=0.48)
    T.add("sv", 5, MA, mel=True); T.add("ob", 13, MA, mel=True); T.add("vn", 13, MA, vel=0.58); T.add("hn", 13, "e4:4 | b3 | g3:2 c4 | d4:3, r:1 | e4:4 | d4 | c4:2 e4 | d#4:4, |", vel=0.55)
    T.add("vn", 21, MB, mel=True); T.add("tp", 21, MB, vel=0.5); T.add("hn", 21, "e4:4 | f#4 | f#4:2 a4 | g4:4, | g4 | f#4 | e4:2 c4 | d#4:4, |", vel=0.62); T.pad("va", b1, "c4", "a4", 2, vel=0.48)
    T.add("tb", 29, ISARI, tr=2, oct=-1, vel=0.75, mel=True); T.add("tu", 29, ISARI, tr=2, oct=-2, vel=0.6); T.add("s1", 29, "e5:.5 g5 b5 e5 g5 b5 e6 b5 | e5:.5 g5 b5 e5 g5 b5 a5 g5 | d5:.5 g5 b5 d5 g5 b5 d6 b5 | e5:.5 a5 c6 e5 a5 c6 e6 c6 | e5:.5 g5 c6 e5 g5 c6 e6 c6 | e5:.5 a5 c6 e5 a5 c6 g5 a5 | d5:.5 f#5 b5 d5 f#5 b5 d6 b5 | e5:.5 g5 b5 e5 g5 b5 a5 f#5 |", vel=0.5)
    T.add("sv", 37, MA, oct=0, mel=True, vel=0.8); T.add("vn", 37, MA, vel=0.78); T.add("ob", 37, MA, vel=0.6); T.add("tp", 37, "r:3 b4:1 | e5:3, r:1 | r:3 c5:1 | d5:3, r:1 | r:3 b4:1 | d5:3, r:1 | e5:2 c5 | b4:3, r:1 |", vel=0.6); T.add("hn", 37, "e4:4 | g4 | e4 | f#4, | g4 | g4:2 b4 | a4:4 | b4:3, r:1 |", vel=0.66); T.add("tb", 37, "b3:4 | b3 | g3 | a3, | b3 | b3 | a3 | f#3, |", vel=0.55)
    T.drums("db", 1, "X..x..x.", rep=4, vel=0.55); T.drums("db", 5, "X..x..x.", rep=16, vel=0.55); T.drums("db", 21, "X.....x.", rep=8, vel=0.5); T.drums("db", 29, "X..x..x.", rep=16, vel=0.6); T.drums("dh", 1, ".oo.oo.o", rep=20, vel=0.42); T.drums("dh", 29, ".oo.oo.o", rep=16, vel=0.46); T.drums("dt", 5, "..x..x.x", rep=16, vel=0.4); T.drums("dt", 29, "..x..x.x", rep=16, vel=0.42)
    T.drums("tk", 13, "X..x..x.", rep=8, vel=0.5); T.drums("tk", 21, "X..x..x.|X..x..xx", rep=4, vel=0.54); T.drums("tk", 29, "X..X..x.|X..X.xxx", rep=8, vel=0.6); T.drums("sn", 21, "..x..x.x", rep=8, vel=0.36); T.drums("sn", 37, "..x..x.x", rep=8, vel=0.42); T.drums("tm2", 13, "o.xo.xo.", rep=8, vel=0.36); T.drums("tm2", 37, "o.xo.xo.", rep=8, vel=0.4)
    for b in (5, 13, 21, 29, 37): T.hit("cr", b, vel=0.45 if b < 29 else 0.6); T.hit("sw", b, vel=0.42)
    T.hit("tm", 29, vel=0.7); T.timp("ti", 4, "b2", at=2, vel=0.55, roll=2); [T.timp("ti", b, n, vel=0.6) for b, n in ((5, "e2"), (21, "c3"), (29, "e2"), (37, "e2"))]
    T.loop = (5, 45)
    return T


@score
def boss():
    # 主
    T = Track("boss", 144, room="hall", lufs=-15.0, title="主")
    A = "Cm | Cm | Ab | G7b9 | Cm | Fm/C | Db/C | G7"; B = "Ab | Bb | Gm7 | Cm | Ab | Bb | Eb/G | G7"; U = "Eb | Ab | Cm7 | Bbsus4:2 Bb:2 | Abmaj7 | Fm7 | Abadd9:2 Bb7sus4:2 | Cm"
    MA = "g4:.5 c5:1.5 d5:1 eb5 | gb5:1.5 f5:.5 eb5:1 c5, | eb5:1.5 d5:.5 c5:1 ab4 | b4:3, g4:1 | g4:.5 c5:1.5 eb5:1 g5 | ab5:1.5 g5:.5 f5:1 c5, | f5:1 eb5:.5 db5 ab5:1 f5 | g5:2 b4, |"
    MB = "c6:1.5 bb5:.5 ab5:1 eb5 | d5:1 f5 bb5:2, | bb5:1 a5:.5 f5 d5:1 g5 | eb5:3, r:1 | c5:.5 eb5 ab5:2 c6:1 | bb5:1.5 ab5:.5 f5:1 d5, | eb5:1 g5 bb5 eb6 | d6:2 b5, |"
    ci = T.chords(1, "C5 | C5 | Db/C | G7b9"); a1 = T.chords(5, A); a2 = T.chords(13, A); b1 = T.chords(21, B); u1 = T.chords(29, U); k1 = T.chords(37, "C5 | C5 | Db/C | Db/C | C5 | C5 | G7b9 | G7b9"); a3 = T.chords(45, A)
    band(T, -0.5); T.part("vt", "trem", g=-7, rev=0.4, vel=0.5); T.part("gg", "gong", g=-12, rev=0.4, vel=0.6); T.part("hst", "hornst", g=-3, rev=0.3, vel=0.7)
    LOW = "c3:.5 c3 eb3 c3 gb3:.5 f3 eb3 c3 | "
    T.add("s3", 1, LOW * 2 + "c3:.5 c3 db3 c3 ab3 f3 db3 c3 | b2:.5 b2 d3 b2 f3 d3 b2 g2 |", vel=0.68); T.add("tbs", 1, LOW * 2 + "c3:.5 c3 db3 c3 ab3 f3 db3 c3 | b2:.5 b2 d3 b2 f3 d3 b2 g2 |", vel=0.7); T.add("vt", 1, "c6:4 | c6 | db6 | d6, |", vel=0.45)
    for c, bar in ((a1, 5), (a2, 13), (a3, 45)): T.add("s3", bar, LOW * 2 + "ab2:.5 ab2 c3 ab2 eb3 c3 ab2 c3 | g2:.5 g2 b2 g2 f3 d3 b2 g2 | " + LOW + "c3:.5 c3 f3 c3 ab3 f3 c3 f3 | c3:.5 c3 db3 c3 ab3 f3 db3 c3 | g2:.5 g2 b2 d3 f3 d3 b2 g2 |", vel=0.64)
    riff(T, "s2", a1 + a2 + a3, "2 0 1 0 2 0 1 0", "c4", 0.5); riff(T, "s1", b1, "0 1 2 3 2 1 2 1", "eb5", 0.42); riff(T, "s2", b1 + u1, "0 1 2 1 3 2 1 2", "eb4", 0.48); riff(T, "s3", b1 + u1, "b - B b - B b B", "c3", 0.6)
    T.bass("cb", ci + a1 + a2 + b1 + u1 + k1 + a3, "r:.5 r:.5 5:.5 r:.5 r:.5 r:.5 5:.5 8:.5", lo="c2", vel=0.66); T.bass("cbs", a1 + a2 + b1 + u1 + k1 + a3, "r:4", lo="e1", vel=0.52)
    T.add("hn", 5, MA, mel=True); T.add("tp", 13, MA, mel=True, vel=0.66); T.add("vn", 13, MA, vel=0.72); T.add("hn", 13, "eb4:4 | gb4 | eb4 | d4, | eb4 | f4 | f4 | f4:2 d4, |", vel=0.62); T.add("tb", 13, "c3:4 | c3 | ab2 | g2, | c3 | c3 | db3 | b2, |", vel=0.6)
    T.add("vn", 21, MB, mel=True, vel=0.78); T.add("hn", 21, MB, oct=-1, vel=0.62); T.add("tb", 21, "ab3:4 | bb3 | g3 | g3, | ab3 | bb3 | bb3 | b3, |", vel=0.52)
    # 数え歌が、ひとふし割りこむ
    T.add("hn", 29, UTA, tr=1, oct=0, mel=True, vel=0.72); T.add("vn", 29, UTA, tr=1, oct=0, vel=0.7); T.add("tp", 33, "ab5:1.5 g5:.5 f5:1 eb5 | f5:1 eb5 c5:2, | r:4 | r:4 |", vel=0.5); T.pad("va", u1, "eb4", "c5", 2, vel=0.5)
    T.add("tbs", 37, LOW * 2 + "c3:.5 c3 db3 c3 ab3 f3 db3 c3 | c3:.5 c3 db3 f3 ab3 f3 db3 c3 | " + LOW * 2 + "b2:.5 b2 d3 b2 f3 d3 b2 g2 | b2:.5 d3 f3 ab3 g3 f3 d3 b2 |", vel=0.76); T.add("tu", 37, "c2:4 | c2 | db2 | db2, | c2 | c2 | g1 | g1, |", vel=0.62); T.add("hst", 37, "r:2 eb4:.5 r gb4 f4 | r:4 | r:2 f4:.5 r ab4 f4 | r:4 | r:2 eb4:.5 r gb4 f4 | r:4 | r:2 f4:.5 r ab4 g4 | r:4 |", vel=0.7); T.add("vt", 37, "c5:4 | eb5 | db5 | f5, | eb5 | gb5 | f5 | ab5, |", vel=0.55)
    T.add("tp", 45, MA, mel=True, vel=0.78); T.add("vn", 45, MA, vel=0.82); T.add("hn", 45, MA, oct=-1, vel=0.74); T.add("tb", 45, "c3:4 | c3 | ab2 | g2, | c3 | c3 | db3 | b2, |", vel=0.66); T.add("tu", 45, "c2:4 | c2 | ab1 | g1, | c2 | c2 | db2 | g1, |", vel=0.58)
    T.drums("tk", 1, "X..x..x.|X..x..x.|X..x..x.|X.xxx.xx", vel=0.6); T.drums("tk", 5, "X..x.xx.|X..x..xx", rep=8, vel=0.58); T.drums("tk", 21, "X..x..x.|X..xx.x.", rep=8, vel=0.56); T.drums("tk", 37, "X..X..X.|x.xxX.x.", rep=4, vel=0.62); T.drums("tk", 45, "X..x.xx.|X.xx.xxx", rep=4, vel=0.64)
    T.drums("sn", 5, "..x...x.", rep=16, vel=0.4); T.drums("sn", 21, "..x..ox.|..x.oox.", rep=8, vel=0.44); T.drums("sn", 44, "o.o.x.x.xoxoxxxx", step=0.25, vel=0.46); T.drums("sn", 45, "..x..ox.|..x.oox.", rep=4, vel=0.48); T.drums("tks", 13, "o.oxo.xo", rep=24, vel=0.42); T.drums("tks", 45, "oxoxo.xo", rep=8, vel=0.46); T.drums("tm2", 29, "o.x.o.x.", rep=8, vel=0.4)
    for b in (5, 13, 21, 29, 37, 45): T.hit("cr", b, vel=0.6); T.hit("sw", b, vel=0.5)
    for b in (1, 37): T.hit("gg", b, vel=0.6); T.hit("tm", b, vel=0.8)
    T.timp("ti", 4, "g2", at=2, vel=0.65, roll=2); [T.timp("ti", b, n, vel=0.65) for b, n in ((5, "c3"), (7, "ab2"), (8, "g2"), (13, "c3"), (15, "ab2"), (16, "g2"), (21, "ab2"), (24, "c3"), (29, "eb3"), (32, "bb2"), (45, "c3"), (47, "ab2"), (48, "g2"))]; T.timp("ti", 43, "g2", vel=0.5, roll=8)
    T.loop = (5, 53)
    return T


@score
def isari():
    # 最後の相手。わらべ歌そのものが、口をあける
    T = Track("isari", 150, room="big", lufs=-14.8, title="いさり、いさり")
    T.tempo((1, 84), (8.6, 84), (8.99, 70), (9.0, 150), (57, 150))
    I = "Dm | Bbmaj7 | F/C | Gm | Bbmaj7 | Gm7 | Am7 | Dm"; U = "Dm | G/D | Dm7 | Am7 | Bbmaj7 | Gm7 | Bb:2 A7sus4:2 | Dm"; V = "D | G | Bm7 | Asus4:2 A:2 | Gmaj7 | Em7 | G:2 A7sus4:2 | D"
    c0 = T.chords(1, I); c1 = T.chords(9, I); c2 = T.chords(17, I); c3 = T.chords(25, U); c4 = T.chords(33, "D5 | Eb/D | D5 | Eb/D | Fm/D | Gb/D | Gm/D | A7"); c5 = T.chords(41, V); c6 = T.chords(49, "Bb | C | Dm | Dm | Bb | C | A7sus4 | A7b9")
    band(T, -0.5); T.part("vt", "trem", g=-6, rev=0.42, vel=0.5); T.part("ct", "vctrem", g=-5, rev=0.4, vel=0.5); T.part("gg", "gong", g=-9, rev=0.4, vel=0.6); T.part("og", "organ", g=-7, rev=0.42, vel=0.5); T.part("tbl", "tbell", g=-9, rev=0.6, vel=0.6); T.part("fl", "flute", g=-3, rev=0.36, vel=0.6); T.part("oca", "ocar", g=-3, rev=0.6, vel=0.4); T.part("hp", "harp", g=-4, rev=0.4, vel=0.5)
    # はじめ：遠くで子どもが歌い、海の底が、それをなぞる
    T.add("oca", 1, "d5:1 d5 c5:2, | d5:1 d5 a4:2, | c5:1 d5 c5 a4 | g4:3, r:1 |", vel=0.42); T.add("tu", 1, "d2:4 | bb1 | c2 | g1, | bb1 | g1 | a1 | d2, |", vel=0.55); T.add("ct", 1, "[d3,a3]:4 | [bb2,f3] | [c3,a3] | [g2,d3], | [bb2,f3] | [g2,d3] | [a2,e3] | [d3,a3], |", vel=0.42); T.add("tb", 5, "a3:1 c4 d4 f4 | d4:1 c4 d4:2, | c4:1 a3 c4 d4 | d4:3, r:1 |", vel=0.7, mel=True); T.add("hn", 5, "a3:1 c4 d4 f4 | d4:1 c4 d4:2, | c4:1 a3 c4 d4 | d4:3, r:1 |", vel=0.6); T.add("vt", 7, "a4:4 | [d5,f5]:4 |", vel=0.5)
    T.hit("gg", 1, vel=0.5); T.hit("gg", 5, vel=0.55); T.drums("tk", 1, "X.......|x.....x.", rep=4, vel=0.45); T.timp("ti", 8, "d2", vel=0.6, roll=4)
    PD = "d3:.5 d3 a3 d3 c4 d3 a3 c4 | "; PB = "bb2:.5 bb2 f3 bb2 a3 bb2 f3 a3 | "; PG = "g2:.5 g2 d3 g2 bb2 g2 d3 f3 | "; PF = "c3:.5 c3 f3 c3 a3 c3 f3 a3 | "; PA = "a2:.5 a2 e3 a2 g3 a2 e3 g3 | "
    LOWI = PD + PB + PF + PG + PB + PG + PA + PD
    for b in (9, 17): T.add("s3", b, LOWI, vel=0.68)
    riff(T, "s2", c1 + c2, "2 0 1 2 0 1 2 0", "d4", 0.52); riff(T, "s1", c2, "2 0 1 2 0 1 2 0", "a4", 0.44)
    T.add("tb", 9, ISARI, oct=-1, vel=0.8, mel=True); T.add("hn", 9, ISARI, oct=-1, vel=0.74); T.add("tu", 9, "d2:4 | bb1 | c2 | g1, | bb1 | g1 | a1 | d2, |", vel=0.6)
    T.add("tp", 17, ISARI, vel=0.74, mel=True); T.add("vn", 17, ISARI, vel=0.8); T.add("tb", 17, ISARI, oct=-1, vel=0.7); T.add("hn", 17, "f4:4 | f4 | a4 | bb4:3, a4:1 | f4:4 | bb4 | g4 | a4, |", vel=0.62); T.add("og", 17, "[d3,a3,d4]:4 | [bb2,f3,d4] | [c3,a3,c4] | [g2,g3,bb3], | [bb2,f3,d4] | [g2,g3,bb3] | [a2,e3,c4] | [d3,a3,d4], |", vel=0.5)
    # 数え歌（短調）が、むこうの拍に乗って返す
    UM = "e5:1.5 d5:.5 a4:2 | b4:1 d5 e5 d5 | e5:1.5 f5:.5 a5:1 f5 | e5:4, | g5:1.5 f5:.5 e5:1 d5 | e5:1 d5 bb4:2 | a4:1.5 bb4:.5 d5:1 e5 | d5:4, |"
    T.add("vn", 25, UM, mel=True, vel=0.8); T.add("fl", 25, UM, vel=0.66); T.add("hn", 25, "d4:4 | b3:2 d4 | c4:4 | c4:2 e4, | d4:4 | d4 | d4:2 e4 | f4:4, |", vel=0.6); riff(T, "s2", c3, "0 1 2 1 3 2 1 2", "d4", 0.5); riff(T, "s3", c3, "b - B b - B b B", "d3", 0.6); riff(T, "hp", c3 + c5, "b 1 3 4 5 4 3 1", "d3", 0.46)
    # 口があく：半音ずつ、せり上がる
    T.add("s3", 33, (PD * 2 + "d3:.5 d3 bb3 d3 eb3 d3 g3 eb3 | d3:.5 d3 bb3 d3 eb3 d3 g3 eb3 | f3:.5 d3 ab3 d3 c4 d3 ab3 c4 | gb3:.5 d3 bb3 d3 db4 d3 bb3 db4 | g3:.5 d3 bb3 d3 d4 d3 bb3 d4 | a2:.5 e3 a3 e3 g3 e3 c#3 a2 |"), vel=0.7); T.add("tbs", 33, "d3:.5 d3 r d3 c3 d3 r:1 | r:4 | d3:.5 d3 r d3 a2 d3 r:1 | r:4 | d3:.5 d3 r d3 f3 d3 r:1 | d3:.5 d3 r d3 gb3 d3 r:1 | d3:.5 d3 r d3 g3 d3 bb3 d3 | a3:.5 a3 a3 a3 g3 e3 c#3 a2 |", vel=0.78); T.add("vt", 33, "d5:4 | eb5 | d5 | g5, | ab5 | bb5 | d6 | c#6, |", vel=0.6); T.add("tu", 33, "d2:8 | | d2:8 | | d2:4 | d2 | d2 | a1, |", vel=0.6); T.add("og", 37, "[d3,f3,ab3]:4 | [d3,gb3,bb3] | [d3,g3,bb3] | [a2,e3,g3,c#4], |", vel=0.55)
    # 長調で、ぜんいんの声になる
    T.add("vn", 41, UTA, mel=True, vel=0.88); T.add("tp", 41, UTA, vel=0.72); T.add("hn", 41, UTA, oct=-1, vel=0.76); T.add("fl", 41, UTA, oct=1, vel=0.55); T.add("tb", 41, "f#3:4 | g3 | f#3 | e3, | g3 | g3 | b3:2 a3 | a3:4, |", vel=0.6); T.add("tu", 41, "d2:4 | g1 | b1 | a1, | g1 | e2 | g1:2 a1 | d2:4, |", vel=0.55); T.pad("va", c5, "a3", "g4", 2, vel=0.55); riff(T, "s1", c5, "2 1 0 1 3 1 0 1", "a4", 0.44); riff(T, "s2", c5, "0 1 2 1 3 2 1 2", "d4", 0.5); riff(T, "s3", c5, "b - B b - B b B", "d3", 0.62); T.add("tbl", 41, "e5:2 d5 | a4 b4 | r:4 | r:4 |", vel=0.6)
    T.add("vn", 49, "f5:2 d5 | g5 e5 | a5:3, f5:1 | d5:4, | f5:2 bb5 | g5 c6 | d6:4 | c#6, |", mel=True, vel=0.82); T.add("hn", 49, "d4:2 f4 | e4 g4 | f4:3, d4:1 | a3:4, | d4:2 f4 | e4 g4 | a4:4 | g4, |", vel=0.72); T.add("tb", 49, "bb3:4 | c4 | a3 | a3, | bb3 | c4 | d4 | c#4, |", vel=0.62); riff(T, "s2", c6, "2 0 1 2 0 1 2 0", "d4", 0.54); riff(T, "s3", c6, "b b B b b B b B", "d3", 0.64); T.add("tu", 49, "bb1:4 | c2 | d2 | d2, | bb1 | c2 | a1 | a1, |", vel=0.58)
    T.bass("cb", c1 + c2 + c3 + c4 + c5 + c6, "r:.5 r:.5 r:.5 5:.5 r:1 5:.5 8:.5", lo="d2", vel=0.66); T.bass("cbs", c0 + c1 + c2 + c3 + c4 + c5 + c6, "r:4", lo="d1", vel=0.52)
    T.drums("tk", 9, "X..x..x.|X.xx.xx.", rep=8, vel=0.62); T.drums("tk", 25, "X..x..x.|X..x..xx", rep=4, vel=0.56); T.drums("tk", 33, "X..X..X.|........", rep=2, vel=0.7); T.drums("tk", 37, "X..X..X.|X..X..X.|X.X.X.X.|XxXxXxXx", vel=0.62); T.drums("tk", 41, "X..x..x.|X.xx.xxx", rep=8, vel=0.64)
    T.drums("sn", 9, "..x...x.|..x..ox.", rep=8, vel=0.44); T.drums("sn", 25, "..x...x.", rep=8, vel=0.4); T.drums("sn", 39, "o.o.o.o.x.x.x.x.|xoxoxoxoxxxxxxxx", step=0.25, vel=0.46); T.drums("sn", 41, "..x..ox.|..x.oox.", rep=8, vel=0.48); T.drums("tks", 17, "o.oxo.xo", rep=8, vel=0.44); T.drums("tks", 41, "oxoxo.xo", rep=16, vel=0.44); T.drums("tm2", 41, "oxoxoxox", rep=8, vel=0.38)
    for b in (9, 17, 25, 41, 49): T.hit("cr", b, vel=0.66); T.hit("sw", b, vel=0.52)
    for b in (9, 33, 41): T.hit("gg", b, vel=0.6); T.hit("tm", b, vel=0.8)
    [T.timp("ti", b, n, vel=0.66) for b, n in ((9, "d2"), (12, "g2"), (16, "d2"), (17, "d2"), (20, "g2"), (24, "d2"), (25, "d2"), (33, "d2"), (35, "d2"), (41, "d2"), (44, "a2"), (48, "d2"), (49, "bb2"), (51, "d2"))]; T.timp("ti", 39, "a2", vel=0.62, roll=8); T.timp("ti", 55, "a2", vel=0.6, roll=8)
    T.loop = (9, 57)
    return T


@score
def win():
    T = Track("win", 116, room="room", lufs=-17.0, title="ひと息", tail=2.6)
    T.tempo((1, 120), (3, 120), (3.01, 100))
    f = T.chords(1, "D:2 Bb:1 C:1 | D"); c = T.chords(3, "Gadd9 | D/F# | Em7 | D | Gmaj7 | D/F# | Em7:2 A7sus4:2 | D")
    T.part("tp", "tptf", g=-1, rev=0.35, vel=0.72); T.part("hn", "horn", g=-1, rev=0.4, vel=0.68); T.part("vn", "vln", g=-1, rev=0.35, vel=0.7); T.part("tb", "tbn", g=-4, rev=0.35, vel=0.62); T.part("vc", "vc", g=-3, rev=0.3, vel=0.6); T.part("hp", "fharp", g=-1, rev=0.35, vel=0.5); T.part("fl", "flute", g=0.5, rev=0.4, vel=0.55); T.part("cb", "cbpz", g=-2, rev=0.2, vel=0.55); T.part("cl", "clar", g=-3, rev=0.35, vel=0.45); T.part("tk", "taiko", g=-4, rev=0.3, vel=0.6); T.part("cr", "crash", g=-8, rev=0.36, vel=0.55); T.part("gl", "glock", g=-9, rev=0.5, vel=0.4); T.part("fr", "frames", g=-11, rev=0.25, vel=0.35); T.part("ti", "taiko", g=-4, rev=0.3)
    T.add("tp", 1, "a4:.5' a4:.25 a4 d5:1 d5:.5 f5 e5 g5 | f#5:3, r:1 |"); T.add("vn", 1, "a5:.5' a5:.25 a5 a5:1 bb5:1 c6:1 | d6:3, r:1 |"); T.add("hn", 1, "f#4:1 a4 bb4 c5 | d5:3, r:1 |"); T.add("tb", 1, "d3:1 a3 bb3 g3 | a3:3, r:1 |"); T.add("vc", 1, "d2:2 bb2:1 c3 | d3:3, r:1 |"); T.drums("tk", 1, "X.xxX.X.X.xxxxxx|X.......", step=0.25, vel=0.55); T.hit("cr", 2, vel=0.55); T.timp("ti", 2, "d2", vel=0.6); T.add("gl", 2, "a5:.25 d6 f#6 a6:2.25", vel=0.36)
    T.arp("hp", c, "b 2 3 4 5 4 3 2", lo="d4", vel=0.44); T.bass("cb", c, "r:2 5:1 r:1", lo="d2", vel=0.48); T.drums("fr", 3, "x..ox.o.", rep=8, vel=0.32)
    T.add("fl", 3, "b4:1 d5:.5 e5 f#5:1 d5 | a5:1 f#5:.5 e5 d5:2, | g5:1 f#5:.5 e5 b4:1 d5 | f#5:3, r:1 | b4:1 d5:.5 e5 f#5:1 g5 | a5:1 b5:.5 a5 f#5:2, | g5:1 f#5:.5 e5 d5:1 e5 | d5:3, r:1 |", mel=True); T.add("cl", 3, "g4:2 b4 | d4:4, | e4:2 g4 | a4:3, r:1 | g4:2 b4 | a4:4, | b4:2 c#5 | a4:3, r:1 |")
    T.loop = (3, 11)
    return T
