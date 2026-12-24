# 曲を書き出す。使い方：python -I tools/music/render.py 材料の置き場 出力先 曲名…（曲名なし＝ぜんぶ）
import sys, os, json, time, subprocess, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import engine as E


def load():
    out = {}
    for f in sorted(os.listdir(HERE)):
        if f.startswith("score") and f.endswith(".py"):
            sp = importlib.util.spec_from_file_location(f[:-3], os.path.join(HERE, f)); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m)
            out.update(m.SCORES)
    return out


def main():
    src, dst, names = sys.argv[1], sys.argv[2], [a for a in sys.argv[3:] if not a.startswith("-")]
    E.setup(src); S = load(); os.makedirs(dst, exist_ok=True)
    for n in names or list(S):
        t = time.time(); tr = S[n](); y, info = tr.render()
        wav = os.path.join(dst, n + ".wav"); E.write_wav(wav, y)
        if "-wav" not in sys.argv:
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "libmp3lame", "-q:a", "5", "-ar", "44100", "-joint_stereo", "1", os.path.join(dst, "bgm_" + n + ".mp3")], check=True); info["kb"] = round(os.path.getsize(os.path.join(dst, "bgm_" + n + ".mp3")) / 1024)
        info["title"] = tr.title; json.dump(info, open(os.path.join(dst, n + ".json"), "w"), ensure_ascii=False)
        st = " ".join(f"{k}{v:.0f}" for k, v in tr.stat.items())
        print(f"{n:9s} {info['sec']:.1f}秒 {info.get('kb', 0)}KB {info['lufs']:.1f}LUFS 山{info['peak']:.2f} 電話{info['phone']:.1f} くり返し{[round(v, 2) for v in info.get('loop', [])]} 音{len(tr.ev)} ｜{st}｜ {time.time() - t:.0f}s", flush=True)
        for w in tr.warn[:8]: print("   注意：", w)
        for w in check(tr)[:10]: print("   和音：", w)


def check(tr):
    """旋律と和音のぶつかり（長くのばす音が、和音に無くて半音でぶつかる）を拾う"""
    out = []
    for b, d, m in tr.mel:
        if d < 0.9: continue
        for c in tr.chl:
            if c.at - 1e-6 <= b < c.at + c.dur - 1e-6:
                pc = m % 12
                if pc not in c.pcs and pc != c.bass and any((pc - p) % 12 == 1 for p in c.pcs): out.append(f"{b / tr.meter + 1:.2f}小節 {['c','c#','d','eb','e','f','f#','g','g#','a','bb','b'][pc]} と {c.txt}")
    return out


main()
