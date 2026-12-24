# 曲を書き出す道具。録音された楽器の音（CC0：VSCO 2 CE・VCSL）を並べて、1曲ずつ波形にする。
# 使い方は render.py を見る。音の材料は fetch.py で取りこむ（公開物には入れない）。
import sys, os, json, re, math, struct, site
sys.path.append(site.getusersitepackages())  # python -I で動かすと外れるので、足しておく
import numpy as np
import scipy.signal as sg
from numba import njit

SR = 44100
SRC = None  # 材料の置き場（render.py が入れる）
INDEX = {}

# ---------- 材料 ----------
VS, VC = "VSCO-2-CE/", "VCSL/"
AE, ID, ME = VC + "Aerophones/", VC + "Idiophones/Struck Idiophones/", VC + "Membranophones/Struck Membranophones/"
G = VS + "VSCO 1 Percussion/drums/other/ethnic/giant/"
# kind：sus＝のばす音／dec＝はじいて消える音。off＝名前の音と実際の高さの差（半音）
# skip＝出だしのゆっくりした所をどこまで飛ばすか（立ち上がりの割合）。rel＝離したあとの消え方（秒）
INST = {
    "vln": dict(d=VS + "Strings/Violin Section/susVib", off=12, kind="sus", skip=0.5, fi=0.05, rel=0.26, hp=170, pan=-0.38, g=0.0),
    "vla": dict(d=VS + "Strings/Viola Section/susvib", off=12, kind="sus", skip=0.45, fi=0.05, rel=0.28, hp=110, pan=0.12, g=0.0),
    "vc": dict(d=VS + "Strings/Cello Section/susvib", off=12, kind="sus", skip=0.45, fi=0.04, rel=0.3, hp=55, pan=0.32, g=0.0),
    "cb": dict(d=VS + "Strings/Solo Contrabass/SusVib", off=12, kind="sus", skip=0.45, fi=0.04, rel=0.3, hp=34, pan=0.2, g=0.0),
    "trem": dict(d=VS + "Strings/Violin Section/Trem", off=12, kind="sus", skip=0.4, fi=0.05, rel=0.25, hp=170, pan=-0.3, g=-1.0),
    "vctrem": dict(d=VS + "Strings/Cello Section/trem", off=12, kind="sus", skip=0.4, fi=0.05, rel=0.25, hp=55, pan=0.3, g=-1.0),
    "solovn": dict(d=VS + "Strings/Solo Violin/Arco Vib", off=0, kind="sus", skip=0.35, fi=0.04, rel=0.22, hp=180, pan=-0.12, g=0.0),
    "vlnpz": dict(d=VS + "Strings/Violin Section/Pizz", off=12, kind="dec", rel=0.2, hp=160, pan=-0.32, g=0.0),
    "vlapz": dict(d=VS + "Strings/Viola Section/pizz", off=12, kind="dec", rel=0.2, hp=100, pan=0.1, g=0.0),
    "vcpz": dict(d=VS + "Strings/Cello Section/pizzT", off=12, kind="dec", rel=0.25, hp=55, pan=0.28, g=0.0),
    "cbpz": dict(d=VS + "Strings/Solo Contrabass/Pizz", off=12, kind="dec", rel=0.3, hp=36, pan=0.12, g=0.0),
    "vlnsp": dict(d=VS + "Strings/Violin Section/Spic", off=12, kind="dec", rel=0.12, hp=170, pan=-0.36, g=0.0),
    "vlasp": dict(d=VS + "Strings/Viola Section/spic", off=12, kind="dec", rel=0.12, hp=110, pan=0.1, g=0.0),
    "vcsp": dict(d=VS + "Strings/Cello Section/spic", off=12, kind="dec", rel=0.14, hp=55, pan=0.3, g=0.0),
    "harp": dict(d=VS + "Strings/Harp", off=0, kind="dec", rel=1.4, hp=60, pan=-0.22, g=0.0),
    "flute": dict(d=VS + "Woodwinds/Flute/susvib", off=12, kind="sus", skip=0.25, fi=0.02, rel=0.13, hp=220, pan=-0.1, g=0.0),
    "oboe": dict(d=VS + "Woodwinds/Oboe/Vib", off=12, kind="sus", skip=0.25, fi=0.02, rel=0.12, hp=220, pan=0.08, g=0.0),
    "clar": dict(d=VS + "Woodwinds/Clarinet/susLong", off=12, kind="sus", skip=0.25, fi=0.02, rel=0.13, hp=130, pan=-0.06, g=0.0),
    "bsn": dict(d=VS + "Woodwinds/Bassoon/vib", off=12, kind="sus", skip=0.25, fi=0.02, rel=0.13, hp=60, pan=0.14, g=0.0),
    "picc": dict(d=VS + "Woodwinds/Piccolo/Sus", off=12, kind="sus", skip=0.25, fi=0.02, rel=0.1, hp=400, pan=-0.14, g=-2.0),
    "horn": dict(d=VS + "Brass/F Horn/sus", off=12, kind="sus", skip=0.3, fi=0.03, rel=0.24, hp=70, pan=-0.3, g=0.0),
    "hornst": dict(d=VS + "Brass/F Horn/stac", off=12, kind="dec", rel=0.12, hp=70, pan=-0.3, g=0.0),
    "tpt": dict(d=VS + "Brass/Trumpet/susvib", off=12, kind="sus", skip=0.3, fi=0.015, rel=0.14, hp=170, pan=0.3, g=0.0),
    "tptf": dict(d=VS + "Brass/Trumpet/sus", off=12, kind="sus", skip=0.3, fi=0.01, rel=0.14, hp=170, pan=0.3, g=0.0),
    "tbn": dict(d=VS + "Brass/Tenor Trombone/sus", off=12, kind="sus", skip=0.3, fi=0.015, rel=0.16, hp=60, pan=0.36, g=0.0),
    "tbnst": dict(d=VS + "Brass/Tenor Trombone/stac", off=12, kind="dec", rel=0.12, hp=60, pan=0.36, g=0.0),
    "tuba": dict(d=VS + "Brass/Tuba/sus", off=12, kind="sus", skip=0.3, fi=0.02, rel=0.18, hp=34, pan=0.24, g=0.0),
    "ocar": dict(d=AE + "Edge-blown Aerophones/Ocarina, Typical/Sustains/SusVib", off=12, kind="sus", skip=0.2, fi=0.015, rel=0.1, hp=300, pan=-0.04, g=0.0),
    "ocarn": dict(d=AE + "Edge-blown Aerophones/Ocarina, Typical/Sustains/Sus", off=12, kind="sus", skip=0.2, fi=0.015, rel=0.1, hp=300, pan=-0.04, g=0.0),
    "rec": dict(d=AE + "Edge-blown Aerophones/Baroque Tenor Recorder/SusVib", off=12, kind="sus", skip=0.3, fi=0.02, rel=0.1, hp=220, pan=0.06, g=0.0),
    "arec": dict(d=AE + "Edge-blown Aerophones/Baroque Alto Recorder/SusVib", off=12, kind="sus", skip=0.3, fi=0.015, rel=0.1, hp=300, pan=-0.08, g=0.0),
    "organ": dict(d=AE + "Edge-blown Aerophones/Pipe Organ/Quiet", off=12, kind="sus", skip=0.3, fi=0.04, rel=0.4, hp=40, pan=0.0, g=0.0),
    "rorgan": dict(d=AE + "Edge-blown Aerophones/Renaissance Organ/8'", off=12, kind="sus", skip=0.3, fi=0.03, rel=0.2, hp=60, pan=0.0, g=0.0),
    "hmca": dict(d=AE + "Free Aerophones/Harmonica-Hohner-Super64/Sustains/Vib", off=12, kind="sus", skip=0.3, fi=0.02, rel=0.1, hp=250, pan=0.05, g=0.0),
    "didg": dict(d=AE + "Lip Aerophones/Didgeridoo", off=12, kind="fx", rel=0.6, hp=40, pan=0.0, g=0.0),
    "fharp": dict(d=VC + "Chordophones/Composite Chordophones/Folk Harp", off=12, kind="dec", rel=1.1, hp=80, pan=0.18, g=0.0),
    "strum": dict(d=VC + "Chordophones/Composite Chordophones/Strumstick/Finger", off=12, kind="dec", rel=0.35, hp=110, pan=0.22, g=0.0),
    "tranh": dict(d=VC + "Chordophones/Zithers/Dan Tranh/Normal", off=12, kind="dec", rel=0.9, hp=120, pan=-0.2, g=0.0),
    "piano": dict(d=VC + "Chordophones/Zithers/Grand Piano, Steinway B/Sus", off=0, kind="dec", rel=0.45, hp=35, pan=0.0, g=0.0),
    "psalb": dict(d=VC + "Chordophones/Zithers/Psaltery, Bowed and Plucked/LongBow", off=12, kind="sus", skip=0.4, fi=0.08, rel=0.6, hp=250, pan=0.15, g=0.0),
    "psal": dict(d=VC + "Chordophones/Zithers/Psaltery, Bowed and Plucked/Pluck", off=12, kind="dec", rel=1.2, hp=200, pan=0.15, g=0.0),
    "chime": dict(d=ID + "Hand Chimes", off=12, kind="dec", rel=1.6, hp=150, pan=0.1, g=0.0),
    "tbell": dict(d=ID + "Tubular Bells 1", off=12, kind="dec", rel=3.0, hp=90, pan=0.25, g=0.0),
    "glock": dict(d=ID + "Glockenspiel", off=12, kind="dec", rel=1.6, hp=600, pan=0.16, g=-3.0),
    "vibes": dict(d=ID + "Vibraphone/Soft Mallets", off=12, kind="dec", rel=1.2, hp=120, pan=0.14, g=0.0),
    "vibow": dict(d=ID + "Vibraphone/Bowed", off=12, kind="sus", skip=0.3, fi=0.12, rel=1.4, hp=150, pan=-0.14, g=0.0),
    "marim": dict(d=ID + "Marimba", off=12, kind="dec", rel=0.5, hp=60, pan=0.16, g=0.0),
    "balaf": dict(d=ID + "Balafon/Soft Mallet", off=12, kind="dec", rel=0.3, hp=100, pan=-0.16, g=0.0),
    "kalim": dict(d=VC + "Idiophones/Plucked Idiophones/Kalimba, Tanzania", off=12, kind="dec", rel=0.6, hp=90, pan=-0.12, g=0.0),
    "glass": dict(d=VC + "Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow", off=12, kind="sus", skip=0.3, fi=0.25, rel=1.2, hp=250, pan=0.0, g=0.0),
}
# 打つもの：名前 → [弱い順の層, …]（各層は交互に鳴らすファイル）
DRUM = {
    "timp": None,  # 音程つき。下で作る
    "taiko": dict(d=G + "mallet", L=[["pp_1"], ["mf_1"], ["f_1"], ["ff_1", "ff_2"]], hp=30, pan=-0.05, g=0.0),
    "taikoh": dict(d=G + "hand", L=[["pp_1", "pp_2", "pp_4"], ["p_1", "mp_3"], ["mp_1", "mp_2", "mp_4"], ["f_1", "f_2", "f_4"], ["ff_1", "ff_2"]], hp=40, pan=0.1, g=0.0),
    "taikos": dict(d=G + "sticks", L=[["_ppp_1", "_ppp_2"], ["mp_1", "_p_1"], ["mf_1", "mf_2"], ["_f_1", "_f_2"], ["fff_1"]], hp=40, pan=0.16, g=0.0),
    "rim": dict(d=G[:-1], L=[["rimshot_1", "rimshot_2", "rimshot_3"]], hp=120, pan=0.18, g=-3.0),
    "gc": dict(d=ME + "Bass Drum 2", L=[["hit_pp1", "hit_pp2"], ["hit_mp1", "hit_mp2"], ["hit_mf1", "hit_mf2"], ["hit_f"], ["hit_ff"]], hp=26, pan=0.0, g=0.0),
    "gcroll": dict(d=ME + "Bass Drum 2", L=[["roll_pp"], ["roll_fast_mp"], ["roll_fast_mf"], ["roll_fast_f"]], hp=30, pan=0.0, g=0.0, long=True),
    "tomh": dict(d=ME + "Tom 1/Mallet", L=[["HitM_v2_rr1", "HitM_v2_rr2"], ["HitM_v3_rr1", "HitM_v3_rr2"], ["HitM_v4_rr1", "HitM_v4_rr2"]], hp=45, pan=-0.25, g=0.0),
    "toml": dict(d=ME + "Tom 2/Mallet", L=[["HitM_v2_rr1", "HitM_v2_rr2"], ["HitM_v3_rr1", "HitM_v3_rr2"], ["HitM_v4_rr1", "HitM_v4_rr2"]], hp=40, pan=0.25, g=0.0),
    "frame": dict(d=ME + "Frame Drum", L=[["HDrumL_Hand_rr1"], ["HDrumL_Hit_v2_rr1", "HDrumL_Hit_v2_rr2"], ["HDrumL_Hit_v3_rr1", "HDrumL_Hit_v3_rr2"]], hp=45, pan=-0.12, g=0.0),
    "framem": dict(d=ME + "Frame Drum", L=[["HDrumL_HitMuted_v2_rr1", "HDrumL_HitMuted_v2_rr2"], ["HDrumL_HitMuted_v3_rr1", "HDrumL_HitMuted_v3_rr2"]], hp=60, pan=-0.12, g=0.0),
    "frames": dict(d=ME + "Frame Drum", L=[["HDrumS_Hand_v1_rr1"], ["HDrumS_Hit_v2_rr1", "HDrumS_Hit_v2_rr2"], ["HDrumS_Hit_v3_rr1", "HDrumS_Hit_v3_rr2"]], hp=70, pan=0.2, g=0.0),
    "framesm": dict(d=ME + "Frame Drum", L=[["HDrumS_HitMuted_v2_rr1", "HDrumS_HitMuted_v2_rr2"], ["HDrumS_HitMuted_v3_rr1", "HDrumS_HitMuted_v3_rr2"]], hp=80, pan=0.2, g=0.0),
    "darb": dict(d=ME + "Darbuka", L=[["Darbuka_1_hit_vl1_rr1", "Darbuka_1_hit_vl1_rr2"], ["Darbuka_1_hit_vl2_rr1", "Darbuka_1_hit_vl2_rr2"]], hp=60, pan=0.1, g=0.0),
    "darbh": dict(d=ME + "Darbuka", L=[["Darbuka_3_hit_vl1_rr1", "Darbuka_3_hit_vl1_rr2"], ["Darbuka_3_hit_vl2_rr1", "Darbuka_3_hit_vl2_rr2"]], hp=150, pan=0.14, g=0.0),
    "darbt": dict(d=ME + "Darbuka", L=[["Darbuka_5_hit_vl1_rr1", "Darbuka_5_hit_vl1_rr2"], ["Darbuka_5_hit_vl2_rr1", "Darbuka_5_hit_vl2_rr2"]], hp=200, pan=0.14, g=0.0),
    "congah": dict(d=ME + "Conga", L=[["Quinto_HitN_v1_rr1", "Quinto_HitN_v1_rr2"], ["Quinto_HitN_v2_rr1", "Quinto_HitN_v2_rr2"], ["Quinto_HitN_v3_rr1", "Quinto_HitN_v3_rr2"]], hp=120, pan=0.2, g=0.0),
    "congal": dict(d=ME + "Conga", L=[["Tumba_HitN_v2_rr1", "Tumba_HitN_v2_rr2"], ["Tumba_HitN_v3_rr1", "Tumba_HitN_v3_rr2"], ["Tumba_HitN_v4_rr1", "Tumba_HitN_v4_rr2"]], hp=70, pan=0.1, g=0.0),
    "cajon": dict(d=ID + "Cajon", L=[["hit2_pp_rr1", "hit2_pp_rr2"], ["hit2_mp_rr1", "hit2_mp_rr2"], ["hit2_f_rr1", "hit2_f_rr2"]], hp=45, pan=0.0, g=0.0),
    "cajonh": dict(d=ID + "Cajon", L=[["hit1_mp_rr1", "hit1_mp_rr2"], ["hit1_f_rr1", "hit1_f_rr2"], ["hit1_fff_rr1", "hit1_fff_rr2"]], hp=150, pan=0.05, g=0.0),
    "snare": dict(d=VS + "VSCO 1 Percussion/drums/snare/drum3_marching", L=[["ppp_1", "ppp_2", "_pp_1", "_pp_2"], ["_p_1", "_p_2", "_p_3", "_p_4"], ["mp_1"], ["snare3_f_1", "snare3_f_2"], ["fff_1"]], hp=140, pan=0.1, g=-2.0),
    "shak": dict(d=ID + "Shaker, Small", L=[["ShakerDouble_Down_rr1", "ShakerDouble_Down_rr2"]], hp=1500, pan=0.3, g=-6.0),
    "shaku": dict(d=ID + "Shaker, Small", L=[["ShakerDouble_Up_rr1", "ShakerDouble_Up_rr2"]], hp=1500, pan=0.3, g=-8.0),
    "lshak": dict(d=ID + "Shaker, Large", L=[["Shake1D_rr2", "Shake1D_rr3"]], hp=900, pan=-0.3, g=-6.0),
    "tamb": dict(d=ID + "Tambourine 1", L=[["Hit_v1_rr1"], ["Shake_rr1", "Shake_rr2"], ["Hit_v2_rr1"]], hp=1200, pan=0.28, g=-6.0),
    "tambr": dict(d=ID + "Tambourine 1", L=[["Roll_v1"], ["Roll_v2"], ["Roll_v3"]], hp=1200, pan=0.28, g=-6.0, long=True),
    "tri": dict(d=ID + "Triangles", L=[["Triangle1_Hit_v1_rr1", "Triangle1_Hit_v1_rr2"], ["Triangle1_Hit_v2_rr1", "Triangle1_Hit_v2_rr2"]], hp=1500, pan=-0.3, g=-8.0),
    "trim": dict(d=ID + "Triangles", L=[["Triangle1_hitFM_v2_rr1", "Triangle1_hitFM_v2_rr2"]], hp=1500, pan=-0.3, g=-10.0),
    "slitl": dict(d=ID + "Slit Drum", L=[["LogDrumLo_MedM_v1"], ["LogDrumLo_MedM_v2"], ["LogDrumLo_MedM_v3"]], hp=80, pan=-0.2, g=0.0),
    "slith": dict(d=ID + "Slit Drum", L=[["LogDrumHi_MedM_v1"], ["LogDrumHi_MedM_v2"], ["LogDrumHi_MedM_v3"]], hp=100, pan=-0.12, g=0.0),
    "wood": dict(d=ID + "Woodblock", L=[["click_pp_rr1", "click_pp_rr2", "click_pp_rr3"], ["click_mp"], ["click_f_rr1", "click_f_rr2"]], hp=300, pan=0.24, g=-5.0),
    "clave": dict(d=ID + "Claves", L=[["Claves1_Hit_v1"], ["Claves1_Hit_v2"], ["Claves1_Hit_v3"]], hp=500, pan=-0.24, g=-6.0),
    "anvil": dict(d=ID + "Anvil", L=[["Hit1_v1"], ["Hit1_v2"], ["Hit1_v3"]], hp=400, pan=0.3, g=-8.0),
    "anvil2": dict(d=ID + "Anvil", L=[["Hit3_v1"], ["Hit3_v2"], ["Hit3_v3"]], hp=400, pan=0.34, g=-8.0),
    "clap": dict(d=ID + "Claps", L=[["Clap_rr1", "Clap_rr2", "Clap_rr3", "Clap_rr4", "Clap_rr5"]], hp=300, pan=-0.05, g=-4.0),
    "cym": dict(d=ID + "Suspended Cymbal 1", L=[["hit_pp1"], ["hit_mp1"], ["hit_f1"], ["hit_fff1"]], hp=250, pan=0.32, g=-4.0),
    "cymb": dict(d=ID + "Suspended Cymbal 1", L=[["hit_bell_pp1"], ["hit_bell_mf1"], ["hit_bell_fff1"]], hp=500, pan=0.32, g=-6.0),
    "swell2": dict(d=ID + "Suspended Cymbal 1", L=[["cresc_2s"]], hp=300, pan=0.3, g=-4.0, peak=True),
    "swell4": dict(d=ID + "Suspended Cymbal 1", L=[["cresc_4s"]], hp=300, pan=0.3, g=-4.0, peak=True),
    "swell7": dict(d=ID + "Suspended Cymbal 1", L=[["cresc_7.5s"]], hp=300, pan=0.3, g=-4.0, peak=True),
    "crash": dict(d=VS + "VSCO 1 Percussion/varMetal/Cymbals/clash", L=[["hit_pp_loose"], ["hit_mp_loose"], ["hit_ff_loose"], ["hit_fff_loose", "hit_fff_loose_2"]], hp=200, pan=-0.2, g=-4.0),
    "gong": dict(d=ID + "Gong 1", L=[["gong_p"], ["gong_mf"], ["gong_f"]], hp=40, pan=-0.25, g=0.0),
    "gong2": dict(d=ID + "Gong 1", L=[["gong_2_mp"], ["gong_2_f"]], hp=60, pan=-0.2, g=0.0),
    "btree": dict(d=ID + "Bell Tree/Stroke", L=[["Stroke_1_"], ["Stroke_3_"], ["Stroke_6_"]], hp=900, pan=0.2, g=-8.0),
    "mtree": dict(d=ID + "Mark Trees/Legacy", L=[["slowAsc1"], ["asc1"], ["fastAsc1"]], hp=900, pan=0.2, g=-10.0),
    "mtreed": dict(d=ID + "Mark Trees/Legacy", L=[["slowDesc1"], ["windchimes_desc1"]], hp=900, pan=-0.2, g=-10.0),
    "fcym": dict(d=ID + "Finger Cymbals", L=[[""]], hp=900, pan=-0.2, g=-10.0),
    "sleigh": dict(d=ID + "Sleigh Bells", L=[["Hit_rr1", "Hit_rr2"], ["sleighbell2_hit_loud"]], hp=900, pan=0.24, g=-8.0),
    "ocean": dict(d=VC + "Membranophones/Other Membranophones/Ocean Drum", L=[["Sus_1"], ["Sus_2"], ["Sus_3"]], hp=120, pan=0.0, g=0.0, long=True),
    "nbell": dict(d=ID + "Hand Bells, Nepalese", L=[["HB_1"], ["HB_3"]], hp=500, pan=0.1, g=-6.0),
}


def read_wav(path):
    b = open(path, "rb").read()
    p, fmt, ext, data = 12, None, b"", None
    while p + 8 <= len(b):
        cid, n = b[p : p + 4], struct.unpack("<I", b[p + 4 : p + 8])[0]
        if cid == b"fmt ":
            fmt = struct.unpack("<HHIIHH", b[p + 8 : p + 24])
            ext = b[p + 8 : p + 8 + n]
        elif cid == b"data":
            data = b[p + 8 : p + 8 + n]
            break
        p += 8 + n + (n & 1)
    tag, ch, sr, _, _, bits = fmt
    if tag == 0xFFFE:
        tag = struct.unpack("<H", ext[24:26])[0]
    if tag == 3:
        x = np.frombuffer(data[: len(data) // 4 * 4], dtype="<f4").astype(np.float32)
    elif bits == 16:
        x = np.frombuffer(data[: len(data) // 2 * 2], dtype="<i2").astype(np.float32) / 32768
    elif bits == 24:
        a = np.frombuffer(data[: len(data) // 3 * 3], dtype=np.uint8).reshape(-1, 3).astype(np.int32)
        v = a[:, 0] | (a[:, 1] << 8) | (a[:, 2] << 16)
        x = np.where(v & 0x800000, v - 0x1000000, v).astype(np.float32) / 8388608
    else:
        x = np.frombuffer(data[: len(data) // 4 * 4], dtype="<i4").astype(np.float32) / 2147483648
    x = x[: len(x) // ch * ch].reshape(-1, ch)
    if ch == 1:
        x = np.repeat(x, 2, axis=1)
    return sr, x[:, :2]


@njit(cache=True, fastmath=True)
def _sos(x, sos):
    # 2次のろ波を順にかける（ステレオ）。もとの配列は変えない
    y = x.astype(np.float64)
    for q in range(sos.shape[0]):
        b0, b1, b2, _, a1, a2 = sos[q]
        for c in range(y.shape[1]):
            z1 = 0.0; z2 = 0.0
            for i in range(y.shape[0]):
                v = y[i, c]; o = b0 * v + z1; z1 = b1 * v - a1 * o + z2; z2 = b2 * v - a2 * o; y[i, c] = o
                if abs(z1) < 1e-20: z1 = 0.0  # 無音のところで極小の数が残ると、計算がひどく遅くなる
                if abs(z2) < 1e-20: z2 = 0.0
    return y.astype(np.float32)


def filt(sos, x):
    return _sos(x if x.ndim == 2 else x[:, None], np.ascontiguousarray(sos)).reshape(x.shape)


# 耳の感じ方に近い重み（K特性）。大きさをそろえるのに使う
_kw = {}


def kweight(x, sr=SR):
    if sr not in _kw:
        db, f0, Q = 3.999843853973347, 1681.974450955533, 0.7071752369554196
        K = math.tan(math.pi * f0 / sr); Vh = 10 ** (db / 20); Vb = Vh ** 0.4996667741545416; a0 = 1 + K / Q + K * K
        s1 = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
        f0, Q = 38.13547087602444, 0.5003270373238773
        K = math.tan(math.pi * f0 / sr); a0 = 1 + K / Q + K * K
        _kw[sr] = np.array([s1, [1, -2, 1, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]])
    return filt(_kw[sr], x)


@njit(cache=True, fastmath=True)
def _blocks(y, n, h):
    # 0.4秒ごとの力（0.1秒ずつずらす）
    m = (y.shape[0] - n) // h + 1; hop = np.zeros(y.shape[0] // h, np.float64)
    for i in range(len(hop)):
        a = 0.0
        for j in range(i * h, (i + 1) * h):
            for c in range(y.shape[1]): a += float(y[j, c]) * y[j, c]
        hop[i] = a
    k = n // h; out = np.zeros(m, np.float64)
    for i in range(m):
        for j in range(k): out[i] += hop[i + j]
        out[i] /= n
    return out


def lufs(x, sr=SR):
    h = int(0.1 * sr); n = h * 4
    if len(x) < n * 2: return -99
    e = _blocks(kweight(x, sr), n, h); L = -0.691 + 10 * np.log10(e + 1e-12); g = e[L > -70]
    if not len(g): return -99
    t = -0.691 + 10 * math.log10(g.mean()) - 10; g = e[(L > -70) & (L > t)]
    return -0.691 + 10 * math.log10(g.mean())


@njit(cache=True, fastmath=True)
def resamp(x, start, step, n, ls, le, xf):
    # 高さを変えながら読む（3次補間）。ls<le なら、のばすために ls..le をくり返す（つなぎは xf で重ねる）
    out = np.zeros((n, 2), dtype=np.float32)
    N = x.shape[0]
    pos = start
    L = le - ls
    for i in range(n):
        if L > 0 and pos >= le:
            pos -= L
        k = int(pos); f = pos - k
        if k + 2 >= N: break
        km = k - 1 if k > 0 else 0
        for c in range(2):
            a, b, d, e = x[km, c], x[k, c], x[k + 1, c], x[k + 2, c]
            v = b + 0.5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a)))
            if L > 0 and pos > le - xf:
                w = (pos - (le - xf)) / xf
                q = pos - L
                kk = int(q); ff = q - kk
                if kk >= 1 and kk + 2 < N:
                    a, b, d, e = x[kk - 1, c], x[kk, c], x[kk + 1, c], x[kk + 2, c]
                    u = b + 0.5 * ff * (d - a + ff * (2 * a - 5 * b + 4 * d - e + ff * (3 * (b - d) + e - a)))
                    v = v * math.cos(w * math.pi / 2) + u * math.sin(w * math.pi / 2)
            out[i, c] = v
        pos += step
    return out


_raw = {}


def raw(path):
    if path not in _raw:
        _raw[path] = read_wav(path)
    return _raw[path]


def envelope(m, sr, w=0.01):
    k = max(1, int(sr * w)); n = len(m) // k
    return np.sqrt((m[: n * k].reshape(n, k) ** 2).mean(1) + 1e-14)


def spec_peak(m, sr, f):
    # 名前の音の近くにある、いちばん強い成分の高さ
    n = min(len(m), int(sr * 1.5)); x = m[:n] * np.hanning(n); N = 1 << int(math.ceil(math.log2(n * 4)))
    S = np.abs(np.fft.rfft(x, N)); lo, hi = int(f * 2 ** (-0.9 / 12) * N / sr), int(f * 2 ** (0.9 / 12) * N / sr) + 2
    if hi - lo < 3 or hi >= len(S): return None
    k = lo + int(S[lo:hi].argmax())
    if S[k] < S[max(1, int(60 * N / sr)):].max() * 0.02: return None
    y0, y1, y2 = S[k - 1], S[k], S[k + 1]
    return (k + (y0 - y2) / (2 * (y0 - 2 * y1 + y2) + 1e-12)) * sr / N


LAY = [(r"_v(\d)(?=_|$)", int), (r"_vl(\d)(?=_|$)", int), (r"_(ppp|pp|p|mp|mf|f|ff|fff)(?=_|\d|$)", lambda s: ["ppp", "pp", "p", "mp", "mf", "f", "ff", "fff"].index(s)), (r"_(soft|med|medium|loud)_", lambda s: dict(soft=0, med=1, medium=1, loud=2)[s])]
_tab = {}


def table(name):
    # 楽器ひとつ分の表：[(層, 実際の高さ, path, 大きさ, 出だし, 立ち上がり, 使える終わり)]
    if name in _tab: return _tab[name]
    I = INST[name]; cache = os.path.join(SRC, "..", "tab", name + ".json")
    if os.path.exists(cache):
        rows = json.load(open(cache)); _tab[name] = rows; return rows
    rows = []
    for a in INDEX[I["d"]]:
        if a["name"] is None and I["kind"] != "fx": continue
        path = os.path.join(SRC, *I["d"].split("/"), a["f"]); sr, x = raw(path); m = x.mean(1)
        want = (a["name"] or 60) + I["off"]
        if a["midi"] and abs(a["midi"] - want) < 0.65: midi = a["midi"]
        else:
            i0 = int((a["half"] + 0.05) * sr); f = spec_peak(m[i0:], sr, 440 * 2 ** ((want - 69) / 12))
            midi = 69 + 12 * math.log2(f / 440) if f else want
        lay = 0
        for pat, fn in LAY:
            g = re.search(pat, a["f"][:-4])
            if g: lay = fn(g.group(1)); break
        e = envelope(m, sr); k = kweight(x, sr)
        if I["kind"] == "sus":
            # 落ち着いた所の大きさ（いちばん大きい所の近く）
            s = np.sort(e)[::-1]; full = float(s[: max(5, len(s) // 4)].mean())
            up = np.nonzero(e > full * I["skip"])[0]; st = float(up[0] * 0.01) if len(up) else 0
            up9 = np.nonzero(e > full * 0.85)[0]; s9 = float(up9[0] * 0.01) if len(up9) else st
            live = np.nonzero(e > full * 0.4)[0]; end = float(live[-1] * 0.01)
            seg = k[int(st * sr) : int(min(end, st + 3) * sr)]
            lv = float(np.sqrt((seg ** 2).mean() + 1e-14))
        else:
            pk = float(e.max()); up = np.nonzero(e > pk * 0.12)[0]; st = max(0.0, float(up[0] * 0.01) - 0.01); s9 = st
            # 出だしを細かく（1ミリ秒）
            j = int(st * sr); w = np.abs(m[j : j + int(0.12 * sr)]); t = np.nonzero(w > w.max() * 0.08)[0]
            if len(t): st = st + max(0, t[0] / sr - 0.002); s9 = st
            end = a["len"] - 0.02
            seg = k[int(st * sr) : int((st + 0.35) * sr)]; lv = float(np.sqrt((seg ** 2).mean() + 1e-14))
        rows.append([lay, midi, path, lv, st, s9, end])
    os.makedirs(os.path.dirname(cache), exist_ok=True); json.dump(rows, open(cache, "w"))
    _tab[name] = rows
    return rows


_rr = {}


def pick(name, m, v):
    T = table(name); lays = sorted(set(r[0] for r in T))
    k = min(len(lays) - 1, int(v * len(lays) * 0.999)) if len(lays) > 1 else 0
    # その層に近い音が無ければ、となりの層も見る
    best = None
    for off in sorted(range(len(lays)), key=lambda i: abs(i - k)):
        c = [r for r in T if r[0] == lays[off]]; d = min(abs(r[1] - m) for r in c)
        cost = d + abs(off - k) * 2.2
        if best is None or cost < best[0]: best = (cost, c, d)
    c = [r for r in best[1] if abs(r[1] - m) < best[2] + 0.5]
    i = _rr.get((name, round(m)), 0); _rr[(name, round(m))] = i + 1
    return c[i % len(c)]


def voice(name, m, dur, v, legato=False, rel=None, cents=0.0, tail=1.0):
    """1音ぶんの波形（ステレオ）と、拍より何秒早く始めるか"""
    I = INST[name]; lay, mid, path, lv, st, s9, end = pick(name, m, v)
    sr, x = raw(path); ratio = 2 ** ((m + cents / 100 - mid) / 12); step = ratio * sr / SR
    rel = (I["rel"] if rel is None else rel) * tail
    if I["kind"] == "sus":
        s0 = s9 if legato else st; fi = 0.055 if legato else I["fi"]
        n = int((dur + rel) * SR); avail = (end - s0) * sr / step
        ls = le = 0.0; xf = 0.0
        if n > avail - 0.05 * SR:
            a, b = s0 + (end - s0) * 0.35, end - 0.05
            ls, le = a * sr, b * sr; xf = min(0.45, (b - a) * 0.45) * sr
        pre = 0.012 if legato else min(0.03, fi * 0.6)
        n += int(pre * SR)
        y = resamp(x, s0 * sr, step, n, ls, le, max(xf, 1.0))
        k = max(8, int(fi * SR)); k = min(k, n // 2)
        y[:k] *= (0.5 - 0.5 * np.cos(np.linspace(0, math.pi, k, dtype=np.float32)))[:, None]
    else:
        n = int(min(dur + rel, (end - st) * sr / step / SR) * SR); pre = 0.0
        y = resamp(x, st * sr, step, max(n, 64), 0.0, 0.0, 1.0); n = len(y)
        k = min(40, n); y[:k] *= np.linspace(0, 1, k, dtype=np.float32)[:, None]
    r = min(int(rel * SR), n)
    if r > 8:
        w = np.cos(np.linspace(0, math.pi / 2, r, dtype=np.float32)) ** 2 if I["kind"] == "sus" else np.exp(-np.linspace(0, 5.5, r, dtype=np.float32)) * np.linspace(1, 0, r, dtype=np.float32) ** 0.3
        y[n - r :] *= w[:, None]
    amp = 0.05 / max(lv, 1e-5) * (0.14 + 0.86 * v ** 1.5) * 10 ** (I["g"] / 20)
    return y * np.float32(amp), pre


_drm = {}


def drum(name, v, dur=None):
    D = DRUM[name]; L = D["L"]; k = min(len(L) - 1, int(v * len(L) * 0.999)); fs = L[k]
    i = _drm.get((name, k), 0); _drm[(name, k)] = i + 1; key = fs[i % len(fs)]
    f = [a for a in INDEX[D["d"]] if key in a["f"]]
    if not f: raise KeyError(f"{name}: {key}")
    a = f[0]; path = os.path.join(SRC, *D["d"].split("/"), a["f"]); sr, x = raw(path); m = x.mean(1); e = envelope(m, sr, 0.005)
    pk = float(e.max()); pre = 0.0
    if D.get("peak"):
        st = 0.0; pre = float(e.argmax() * 0.005)
    else:
        up = np.nonzero(e > pk * 0.1)[0]; st = max(0.0, float(up[0] * 0.005) - 0.006)
    n = int((len(x) / sr - st) * SR); n = min(n, int(dur * SR)) if dur else n
    y = resamp(x, st * sr, sr / SR, n, 0.0, 0.0, 1.0)
    if dur or D.get("long"):
        q = min(len(y), int(0.35 * SR)); y[len(y) - q :] *= np.linspace(1, 0, q, dtype=np.float32)[:, None]
    # 層ごとの録音の大きさはそのまま残し、いちばん強い層をそろえる
    top = [b for b in INDEX[D["d"]] if L[-1][0] in b["f"]][0]; ref = max(top["peak"], 1e-4)
    lvk = (k + 0.5) / len(L); fine = 0.75 + 0.5 * (v - lvk) * len(L) * 0.5
    want = 0.10 + 0.90 * v ** 1.6; have = max(a["peak"], 1e-5)
    amp = 0.55 * want / have * max(0.5, fine) * 10 ** (D["g"] / 20)
    return y * np.float32(amp), pre


# ティンパニ：5つの太鼓から近い高さのものを、少しだけ高さを変えて使う
TIMP = None


def timp(m, v, roll=None):
    global TIMP
    if TIMP is None:
        TIMP = {}
        for a in INDEX[VS + "Percussion/Timpani"]:
            g = re.match(r"Timpani(\d)_Hit_v(\d)_rr(\d)", a["f"]); TIMP.setdefault(int(g.group(1)), []).append((int(g.group(2)), a))
        for k in TIMP: TIMP[k].sort(key=lambda t: t[0])
    base = {1: 38.0, 2: 43.0, 3: 46.0, 4: 50.0, 5: 53.0}
    base.update(TIMP_PITCH)
    k = min(base, key=lambda q: abs(base[q] - m)); step = 2 ** ((m - base[k]) / 12)
    if roll:
        L = [a for a in INDEX[VS + "Percussion/Timpani/Rolls"] if a["f"].startswith(f"Timpani{k}_")]
        a = L[0 if v < 0.55 else -1]; d = VS + "Percussion/Timpani/Rolls"
    else:
        L = TIMP[k]; vs = sorted(set(t[0] for t in L)); q = vs[min(len(vs) - 1, int(v * len(vs) * 0.999))]; c = [t[1] for t in L if t[0] == q]
        i = _drm.get(("timp", k), 0); _drm[("timp", k)] = i + 1; a = c[i % len(c)]; d = VS + "Percussion/Timpani"
    path = os.path.join(SRC, *d.split("/"), a["f"]); sr, x = raw(path); st = max(0, a["on"] - 0.015)
    n = int((len(x) / sr - st) / step * SR)
    if roll: n = min(n, int((roll + 0.5) * SR))
    y = resamp(x, st * sr, step * sr / SR, n, 0.0, 0.0, 1.0)
    if roll:
        q = min(len(y), int(0.5 * SR)); y[len(y) - q :] *= np.linspace(1, 0, q, dtype=np.float32)[:, None] ** 1.5
        q = int(0.08 * SR); y[:q] *= np.linspace(0, 1, q, dtype=np.float32)[:, None]
    pk = float(np.abs(y).max()) + 1e-6
    return y * np.float32((0.5 if not roll else 0.38) * (0.1 + 0.9 * v ** 1.5) / pk)


# 5つの太鼓の高さ（いちばん下の成分を実測。いちばん強い成分は五度上なので使わない）
TIMP_PITCH = {1: 41.46, 2: 46.82, 3: 49.53, 4: 52.47, 5: 54.58}

# ---------- 楽譜 ----------
SEMI = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11)
QUAL = {"": [0, 4, 7], "m": [0, 3, 7], "7": [0, 4, 7, 10], "maj7": [0, 4, 7, 11], "m7": [0, 3, 7, 10], "sus4": [0, 5, 7], "sus2": [0, 2, 7], "add9": [0, 2, 4, 7], "madd9": [0, 2, 3, 7],
        "6": [0, 4, 7, 9], "m6": [0, 3, 7, 9], "9": [0, 2, 4, 10], "maj9": [0, 2, 4, 11], "m9": [0, 2, 3, 10], "7sus4": [0, 5, 7, 10], "9sus4": [0, 2, 5, 10], "dim": [0, 3, 6], "dim7": [0, 3, 6, 9], "m7b5": [0, 3, 6, 10],
        "aug": [0, 4, 8], "5": [0, 7], "7b9": [0, 1, 4, 10], "69": [0, 2, 4, 9], "maj7#11": [0, 4, 6, 11], "mmaj7": [0, 3, 7, 11], "m11": [0, 3, 5, 10], "4": [0, 5], "7#5": [0, 4, 8, 10]}


def midi_of(s):
    g = re.match(r"^([a-g])(##|#|bb|b)?(-?\d)$", s)
    if not g: raise ValueError("音名 " + s)
    return SEMI[g.group(1)] + {None: 0, "#": 1, "b": -1, "##": 2, "bb": -2}[g.group(2)] + (int(g.group(3)) + 1) * 12


class Chord:
    def __init__(s, at, dur, txt):
        s.at, s.dur, s.txt = at, dur, txt
        body, _, bass = txt.partition("/")
        g = re.match(r"^([A-G])(#|b)?(.*)$", body); s.root = (SEMI[g.group(1).lower()] + {None: 0, "#": 1, "b": -1}[g.group(2)]) % 12
        if g.group(3) not in QUAL: raise ValueError("和音 " + txt)
        s.pcs = [(s.root + i) % 12 for i in QUAL[g.group(3)]]
        s.bass = s.root
        if bass:
            h = re.match(r"^([A-G])(#|b)?$", bass); s.bass = (SEMI[h.group(1).lower()] + {None: 0, "#": 1, "b": -1}[h.group(2)]) % 12

    def tones(s, lo, n):  # lo 以上で、低い順に n 個
        out, m = [], lo
        while len(out) < n:
            if m % 12 in s.pcs: out.append(m)
            m += 1
        return out


class Track:
    def __init__(s, name, bpm, meter=4, seed=None, room="hall", lufs=-17.0, swing=0.5, title="", ends=False, tail=4.0):
        s.name, s.meter, s.room, s.lufs, s.swing, s.title, s.ends, s.tail = name, meter, room, lufs, swing, title, ends, tail
        s.tmap = [(0.0, bpm)]; s.parts = {}; s.ev = []; s.dyns = {}; s.loop = None; s.last = 0.0
        s.rng = np.random.default_rng(seed if seed is not None else sum(map(ord, name)) * 7919)
        s.warn = []; s.mel = []; s.chl = []

    # 小節（1から）→ 拍
    def b(s, bar): return (bar - 1) * s.meter

    def tempo(s, *pts):  # (小節, テンポ)…
        s.tmap = [(s.b(a), t) for a, t in pts]
        return s

    def sec(s, beat):
        # 拍 → 秒。区間ごとにテンポは直線で動く
        t = 0.0; P = s.tmap
        for i, (b0, v0) in enumerate(P):
            b1, v1 = P[i + 1] if i + 1 < len(P) else (1e9, v0)
            if beat <= b0 and i: break
            e = min(beat, b1); d = e - b0
            if d <= 0: break
            ve = v0 + (v1 - v0) * (d / (b1 - b0)) if b1 < 1e9 else v0
            t += 60 * d / v0 if abs(ve - v0) < 1e-6 else 60 * d * math.log(ve / v0) / (ve - v0)
            if beat <= b1: break
        return t

    def part(s, name, inst, g=0.0, pan=None, rev=0.3, lp=None, hp=None, hum=0.007, vel=0.6, leg=None, rel=None, width=1.0, oct=0, det=0.0):
        s.parts[name] = dict(inst=inst, g=g, pan=pan, rev=rev, lp=lp, hp=hp, hum=hum, vel=vel, leg=leg if leg is not None else (inst in INST and INST[inst]["kind"] == "sus"), rel=rel, width=width, oct=oct, det=det)
        return s

    def dyn(s, name, *pts):  # (小節, dB)…
        for n in name.split():
            s.dyns[n] = [(s.b(a), d) for a, d in pts]
        return s

    def emit(s, part, beat, m, dur, v, **k):
        s.ev.append((part, beat, m, dur, v, k)); s.last = max(s.last, beat + dur)

    def add(s, part, bar, txt, vel=None, at=0.0, oct=0, rep=1, mel=False, tr=0):
        P = s.parts[part]; v0 = P["vel"] if vel is None else vel; o = (oct + P["oct"]) * 12 + tr
        b0 = s.b(bar) + at; b = b0; last = 1.0; prev_end = -9; bars = 0
        for _ in range(rep):
            slur = False; grace = []
            for tok in txt.split():
                if tok == "|":
                    if abs((b - b0) / s.meter - round((b - b0) / s.meter)) > 1e-6: s.warn.append(f"{part} {bar}小節から：{(b - b0) / s.meter:.3f} 小節目で | が合わない")
                    continue
                if tok[0] == "%": grace.append(midi_of(tok[1:]) + o); continue
                g = re.match(r"^(\[[^\]]+\]|[a-g](?:##|#|bb|b)?-?\d|r|_)(?::([\d./]+))?([!?',~*]*)(?:@([\d.]+))?$", tok)
                if not g: raise ValueError(f"{s.name}/{part}: {tok}")
                if g.group(2):
                    q = g.group(2); last = float(q.split("/")[0]) / float(q.split("/")[1]) if "/" in q else float(q)
                d, fl = last, g.group(3) or ""; v = float(g.group(4)) if g.group(4) else v0
                v = min(1, max(0.05, v + 0.16 * fl.count("!") - 0.16 * fl.count("?")))
                head = g.group(1)
                if head == "r": b += d; slur = False; continue
                if head == "_":
                    q = s.ev[-1]; s.ev[-1] = (q[0], q[1], q[2], q[3] + d, q[4], q[5]); b += d; s.last = max(s.last, b); continue
                ms = [midi_of(x) + o for x in head.strip("[]").split(",")]
                for i, gm in enumerate(grace): s.emit(part, b - 0.13 * (len(grace) - i), gm, 0.13, v * 0.7, legato=False)
                ln = d * (0.45 if "'" in fl else 0.8 if "," in fl else 1.0)
                for i, m in enumerate(ms):
                    s.emit(part, b, m, ln, v, legato=bool(P["leg"] and (slur or grace) and "*" not in fl), strum=i if len(ms) > 1 else 0)
                    if mel: s.mel.append((b, ln, m))
                grace = []; slur = not ("'" in fl or "," in fl); b += d
        s.last = max(s.last, b)
        return b / s.meter + 1

    def chords(s, bar, txt):
        """和音の表。1小節ずつ | で区切る。'D:2 G:2' のように拍も書ける"""
        out = []; b = s.b(bar)
        for cell in txt.split("|"):
            t = cell.split()
            if not t: continue
            free = [x for x in t if ":" not in x]; used = sum(float(x.split(":")[1]) for x in t if ":" in x); each = (s.meter - used) / len(free) if free else 0
            for x in t:
                n, _, d = x.partition(":"); d = float(d) if d else each; out.append(Chord(b, d, n)); b += d
            if abs((b / s.meter) - round(b / s.meter)) > 1e-6: s.warn.append(f"和音 {cell} が小節に合わない")
        s.chl += out
        return out

    def pad(s, part, ch, lo, hi, n=3, vel=None, tie=True, over=0.0, top=None):
        """和音をのばす。声部がなるべく動かないように積みかたを選ぶ"""
        lo, hi = midi_of(lo), midi_of(hi); v = s.parts[part]["vel"] if vel is None else vel; prev = None; hold = {}
        for c in ch:
            best = None; pcs = c.pcs
            pool = [m for m in range(lo, hi + 1) if m % 12 in pcs]
            need = [p for p in pcs if n >= len(pcs) or p != (c.root + 7) % 12][: max(n, 1)]
            from itertools import combinations
            for cmb in combinations(pool, min(n, len(pool))):
                got = set(m % 12 for m in cmb); miss = sum(1 for p in need if p not in got)
                gaps = sum(3 for a, b_ in zip(cmb, cmb[1:]) if b_ - a < 3) + sum(1.5 for a, b_ in zip(cmb, cmb[1:]) if b_ - a > 9)
                mv = sum(abs(a - b_) for a, b_ in zip(cmb, prev)) if prev and len(prev) == len(cmb) else abs(sum(cmb) / len(cmb) - (lo + hi) / 2) * 0.8
                k = miss * 9 + gaps + mv * 0.55 + abs(sum(cmb) / len(cmb) - (lo + hi) / 2) * 0.12
                if best is None or k < best[0]: best = (k, cmb)
            cmb = best[1]
            for m in list(hold):
                if m not in cmb or not tie:
                    a, _ = hold.pop(m); s.emit(part, a, m, c.at - a + over, v, legato=True)
            for m in cmb:
                if m not in hold: hold[m] = (c.at, 0)
            prev = cmb; end = c.at + c.dur
        for m, (a, _) in hold.items(): s.emit(part, a, m, end - a, v, legato=True)
        return s

    def arp(s, part, ch, pat, step=0.5, lo="d3", vel=None, acc=0.1, gate=None, ring=True):
        """分散和音。pat：数字＝低いほうから何番目か（0から）・b＝いちばん低い音・-＝休み・[0,2]＝同時"""
        L = midi_of(lo); v = s.parts[part]["vel"] if vel is None else vel; pt = pat.split()
        for c in ch:
            k = int(round(c.dur / step)); tn = c.tones(L, 14); bs = L - 12 + ((c.bass - (L - 12)) % 12)
            for i in range(k):
                p = pt[i % len(pt)] if len(pt) <= k or True else "-"
                p = pt[(int(round((c.at - ch[0].at) / step)) + i) % len(pt)]
                if p == "-": continue
                for q in p.strip("[]").split(","):
                    m = bs if q == "b" else bs + 12 if q == "B" else tn[int(q)]
                    d = step if gate is None else step * gate
                    if ring: d = max(d, min(c.at + c.dur - (c.at + i * step), step * 3))
                    s.emit(part, c.at + i * step, m, d, min(1, v + (acc if i % (s.meter / step) == 0 else 0)), legato=False)
        return s

    def bass(s, part, ch, pat, lo="d2", vel=None):
        """低音。pat：r＝いちばん低い音・5＝五度・8＝オクターブ・3＝三度・n＝次の和音へ寄る音・-＝休み。'r:1.5 5:.5'"""
        L = midi_of(lo); v = s.parts[part]["vel"] if vel is None else vel
        for i, c in enumerate(ch):
            b = c.at; r = L + ((c.bass - L) % 12); nx = ch[(i + 1) % len(ch)]; nr = L + ((nx.bass - L) % 12)
            seq = pat.split()
            while b < c.at + c.dur - 1e-6:
                for t in seq:
                    if b >= c.at + c.dur - 1e-6: break
                    g = re.match(r"^([r5833n\-])(?::([\d.]+))?([!?']*)$", t); d = float(g.group(2) or 1); d = min(d, c.at + c.dur - b); q = g.group(1)
                    if q != "-":
                        fifth = [p for p in c.pcs if (p - c.root) % 12 in (6, 7, 8)]; f = L + (((fifth[0] if fifth else c.root) - L) % 12)
                        if f < r: f += 12
                        th = [p for p in c.pcs if (p - c.root) % 12 in (3, 4)]; h = L + (((th[0] if th else c.root) - L) % 12)
                        if h < r: h += 12
                        m = dict(r=r, **{"5": f, "8": r + 12, "3": h, "n": nr + (1 if nr < r else -1) * (1 if (nr + 1) % 12 in c.pcs else 2)})[q]
                        fl = g.group(3); s.emit(part, b, m, d * (0.5 if "'" in fl else 0.96), min(1, max(0.05, v + 0.15 * fl.count("!") - 0.15 * fl.count("?"))), legato=False)
                    b += d
        return s

    def drums(s, part, bar, pat, step=0.5, rep=1, vel=None, at=0.0):
        """打つもの。x＝ふつう X＝強い o＝弱い g＝ごく弱い .＝休み。| は区切り（読みとばす）"""
        v = s.parts[part]["vel"] if vel is None else vel; b = s.b(bar) + at
        for _ in range(rep):
            for ch in pat.replace("|", "").replace(" ", ""):
                q = dict(x=v, X=min(1, v + 0.22), o=v * 0.65, g=v * 0.4).get(ch)
                if q: s.emit(part, b, None, step, q)
                b += step
        s.last = max(s.last, b)
        return s

    def hit(s, part, bar, at=0.0, vel=None, dur=None):
        s.emit(part, s.b(bar) + at, None, dur or 0.0, s.parts[part]["vel"] if vel is None else vel, cut=dur)
        return s

    def timp(s, part, bar, note, at=0.0, vel=0.6, roll=None):
        s.emit(part, s.b(bar) + at, midi_of(note), roll or 1.0, vel, timp=True, roll=roll)
        return s

    # ---------- 書き出し ----------
    def swung(s, beat):
        if s.swing == 0.5: return beat
        k = math.floor(beat); f = beat - k
        return k + (f * 2 * s.swing if f < 0.5 else s.swing + (f - 0.5) * 2 * (1 - s.swing))

    def render(s, only=None):
        end = s.b(s.loop[1]) if s.loop else math.ceil(s.last / s.meter - 1e-6) * s.meter
        T1 = s.sec(end); N = int((T1 + s.tail + 1.2) * SR); dry = np.zeros((N, 2), np.float32); wet = np.zeros((N, 2), np.float32); s.stat = {}
        for name, P in s.parts.items():
            if only and name not in only: continue
            E = [e for e in s.ev if e[0] == name]
            if not E: continue
            buf = np.zeros((N, 2), np.float32); inst = P["inst"]
            for _, beat, m, dur, v, k in E:
                t0 = s.sec(s.swung(max(0, beat))); t1 = s.sec(s.swung(max(0, beat + dur)))
                j = float(s.rng.normal(0, P["hum"])); j = max(-0.02, min(0.02, j)); v2 = float(np.clip(v * (1 + s.rng.normal(0, 0.05)), 0.03, 1))
                if k.get("timp"):
                    y = timp(m, v2, (t1 - t0) if k.get("roll") else None); pre = 0
                elif m is None:
                    y, pre = drum(inst, v2, (t1 - t0) if k.get("cut") else ((t1 - t0) if DRUM[inst].get("long") else None))
                else:
                    y, pre = voice(inst, m, max(0.04, t1 - t0), v2, legato=k.get("legato", False), rel=P["rel"], cents=float(s.rng.normal(0, 2.0)) + P["det"])
                    t0 += k.get("strum", 0) * 0.014 if INST[inst]["kind"] == "dec" else 0
                a = int((t0 + j - pre) * SR); q = 0
                if a < 0: q = -a; a = 0
                z = min(N, a + len(y) - q)
                if z > a: buf[a:z] += y[q : q + z - a]
            if name in s.dyns:
                D = s.dyns[name]; xs = [s.sec(p[0]) * SR for p in D]; g = np.interp(np.arange(0, N, 64), xs, [p[1] for p in D]); g = np.repeat(10 ** (g / 20), 64)[:N]; buf *= g[:, None].astype(np.float32)
            base = DRUM[inst] if (inst in DRUM and DRUM[inst]) else INST.get(inst, dict(hp=35, pan=0.05))
            hp = P["hp"] or base["hp"]; buf = filt(sg.butter(2, hp, "hp", fs=SR, output="sos"), buf)
            if P["lp"]: buf = filt(sg.butter(2, P["lp"], "lp", fs=SR, output="sos"), buf)
            pan = base["pan"] if P["pan"] is None else P["pan"]; mid = buf.mean(1); sd = (buf[:, 0] - buf[:, 1]) * 0.5 * 0.8 * P["width"]
            th = (pan + 1) * math.pi / 4; gl, gr = math.cos(th) * 1.414, math.sin(th) * 1.414
            buf = np.stack([mid * gl + sd, mid * gr - sd], 1) * np.float32(10 ** (P["g"] / 20))
            s.stat[name] = lufs(buf[: int(T1 * SR)])
            dry += buf; wet += buf * np.float32(P["rev"] * 1.0)
        ir = room(s.room); w = sg.butter(2, 170, "hp", fs=SR, output="sos"); wet = filt(w, wet)
        out = dry
        for c in range(2):
            out[:, c] += sg.oaconvolve(wet[:, c], ir[:, c])[:N].astype(np.float32)
            out[:, c] += 0.25 * sg.oaconvolve(wet[:, 1 - c], ir[:, c])[:N].astype(np.float32)
        out = filt(sg.butter(2, 28, "hp", fs=SR, output="sos"), out)
        return s.finish(out, T1)

    def finish(s, y, T1):
        info = {}
        if s.ends:
            n = int((T1 + s.tail) * SR); y = y[:n]; q = int(1.6 * SR); y[n - q :] *= (np.cos(np.linspace(0, math.pi / 2, q)) ** 2)[:, None].astype(np.float32)
        else:
            ls = s.sec(s.b(s.loop[0])) if s.loop else 0.0; a, e = int(ls * SR), int(T1 * SR); X = int(s.tail * SR); M = int(0.3 * SR)
            # 1周目のあとに、頭をもう一度つなぐ（1周目の残りひびきを重ねる）。くり返しは響きの消えたあとの所で行う
            two = np.zeros((X + M, 2), np.float32); src = y[a : a + X + M]; two[: len(src)] += src
            t = y[e : e + X + M].copy(); fq = int(0.8 * SR); t[max(0, len(t) - fq - M):] *= np.linspace(1, 0, min(len(t), fq + M))[:, None].astype(np.float32); two[: len(t)] += t
            y = np.concatenate([y[:e], two]); info["loop"] = [(a + X) / SR, (e + X) / SR]
        y = glue(y); g = 10 ** ((s.lufs - lufs(y)) / 20); y = limit(y * np.float32(g), 10 ** (-1.2 / 20))
        info["sec"] = len(y) / SR; info["lufs"] = lufs(y); info["peak"] = float(np.abs(y).max())
        hp = filt(sg.butter(4, 350, "hp", fs=SR, output="sos"), y); info["phone"] = lufs(hp)
        return y, info


_ir = {}


def room(kind):
    if kind in _ir: return _ir[kind]
    rt, pre, hi, wet = dict(hall=(2.3, 0.022, 0.55, 1.0), big=(3.2, 0.03, 0.5, 1.1), room=(1.1, 0.01, 0.6, 0.9), wood=(0.75, 0.006, 0.5, 0.8), cave=(3.8, 0.035, 0.38, 1.25), deep=(5.0, 0.05, 0.3, 1.35), open=(1.6, 0.04, 0.6, 0.75))[kind]
    rng = np.random.default_rng(2024); n = int(SR * rt * 1.25); t = np.arange(n) / SR; out = np.zeros((n, 2), np.float32)
    bands = [(None, 250, 1.05), (250, 1000, 1.0), (1000, 3000, 0.85), (3000, 7000, hi), (7000, None, hi * 0.5)]
    for c in range(2):
        w = rng.normal(0, 1, n)
        for lo, hh, k in bands:
            sos = sg.butter(2, hh, "lp", fs=SR, output="sos") if lo is None else sg.butter(2, lo, "hp", fs=SR, output="sos") if hh is None else sg.butter(2, [lo, hh], "bp", fs=SR, output="sos")
            out[:, c] += (sg.sosfilt(sos, w) * np.exp(-6.91 * t / (rt * k)) * (0.8 if lo is None else 1)).astype(np.float32)
        out[:, c] *= (1 - np.exp(-t / 0.03)).astype(np.float32)
        p = int(pre * SR); out[:, c] = np.concatenate([np.zeros(p, np.float32), out[: n - p, c]])
        for _ in range(9):  # 壁からの早い返り
            k = int((0.009 + rng.random() ** 1.5 * 0.075) * SR); out[k, c] += rng.choice([-1, 1]) * (4.5 * math.exp(-k / SR / 0.05))
    out *= wet / math.sqrt(float((out ** 2).sum(0).mean())) * 0.62
    _ir[kind] = out.astype(np.float32)
    return _ir[kind]


@njit(cache=True, fastmath=True)
def _comp(p, thr, ratio, at, rt):
    g = np.empty(len(p), np.float32); e = 0.0
    for i in range(len(p)):
        x = p[i]; e = at * e + (1 - at) * x if x > e else rt * e + (1 - rt) * x
        db = 10 * math.log10(e + 1e-12); o = db - thr
        g[i] = 10 ** (-(o * (1 - 1 / ratio)) / 20) if o > 0 else 1.0
    return g


def glue(y):
    # 全体を軽くまとめる
    k = filt(sg.butter(1, 120, "hp", fs=SR, output="sos"), y); p = (k ** 2).mean(1).astype(np.float32); L = 10 * math.log10(float(p.mean()) + 1e-12)
    g = _comp(p, L + 3.0, 1.9, math.exp(-1 / (0.03 * SR)), math.exp(-1 / (0.28 * SR)))
    return y * g[:, None]


@njit(cache=True, fastmath=True)
def _lim(a, th, look, rel):
    n = len(a); g = np.ones(n, np.float32); cur = 1.0
    need = np.ones(n, np.float32)
    for i in range(n):
        if a[i] > th: need[i] = th / a[i]
    # 先読み：この先 look の中の最小値へ、なだらかに下げる
    mn = np.ones(n, np.float32); q = np.empty(n, np.int64); h = 0; t = 0
    for i in range(n - 1, -1, -1):
        while t > h and need[q[t - 1]] >= need[i]: t -= 1
        q[t] = i; t += 1
        while q[h] > i + look: h += 1
        mn[i] = need[q[h]]
    for i in range(n):
        cur = mn[i] if mn[i] < cur else cur + (mn[i] - cur) * rel
        g[i] = cur
    return g


def limit(y, th):
    a = np.abs(y).max(1); look = int(0.004 * SR); g = _lim(a.astype(np.float32), th, look, 1 - math.exp(-1 / (0.12 * SR)))
    k = np.hanning(look | 1); k /= k.sum(); g = np.minimum(np.convolve(g, k, "same"), 1.0).astype(np.float32)
    y = y * g[:, None]
    return np.clip(y, -th * 1.06, th * 1.06)


def write_wav(path, y):
    d = np.clip(y, -1, 1); i = (d * 32767 + (np.random.default_rng(1).random(d.shape) - 0.5)).astype("<i2").tobytes()
    open(path, "wb").write(b"RIFF" + struct.pack("<I", 36 + len(i)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 2, SR, SR * 4, 4, 16) + b"data" + struct.pack("<I", len(i)) + i)


def setup(src):
    global SRC
    SRC = src
    for a in json.load(open(os.path.join(src, "..", "index.json"))):
        if "err" not in a: INDEX.setdefault(a["d"], []).append(a)
