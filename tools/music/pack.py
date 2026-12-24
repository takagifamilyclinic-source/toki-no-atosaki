# 書き出した音を assets/ へ写し、くり返しの位置と効果音の表（src/data/sounds.js）を作る。
# 使い方：python -I tools/music/pack.py 書き出した場所
import sys, os, json, shutil
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); OUT = sys.argv[1]
AS = os.path.join(ROOT, "assets"); R = lambda v: round(v, 6)
bgm, amb = {}, {}
for f in sorted(os.listdir(OUT)):
    if f.startswith("bgm_") and f.endswith(".mp3"):
        n = f[4:-4]; j = json.load(open(os.path.join(OUT, n + ".json"), encoding="mbcs")); bgm[n] = dict(title=j.get("title", ""), sec=round(j["sec"], 2), loop=[R(v) for v in j["loop"]] if "loop" in j else None)
        shutil.copyfile(os.path.join(OUT, f), os.path.join(AS, f))
    elif f.startswith("amb_") and f.endswith(".mp3"):
        n = f[4:-4]; amb[n] = dict(loop=json.load(open(os.path.join(OUT, "amb_" + n + ".json")))["loop"]); shutil.copyfile(os.path.join(OUT, f), os.path.join(AS, f))
se = json.load(open(os.path.join(OUT, "se.json"))); shutil.copyfile(os.path.join(OUT, "se.mp3"), os.path.join(AS, "se.mp3"))
row = lambda d: "".join(f"  {k}: {json.dumps(v, ensure_ascii=False)},\n" for k, v in d.items())
with open(os.path.join(ROOT, "src", "data", "sounds.js"), "w", encoding="utf-8", newline="\n") as w:
    w.write("// 音の表。tools/music/pack.py が作る（手で直さない）。\n// loop＝くり返す所（秒）。無い曲は1度だけ鳴って終わる\nexport const BGM = {\n" + row(bgm) + "};\n\n// 環境音（波・風・虫の声など）\nexport const AMB = {\n" + row(amb) + "};\n\n// 効果音。se.mp3 の中の [何秒めから, 何秒間]\nexport const SE = {\n" + row(se) + "};\n")
print(len(bgm), "曲", len(amb), "環境音", len(se), "効果音", round(sum(os.path.getsize(os.path.join(AS, f)) for f in os.listdir(AS) if f.endswith(".mp3")) / 1e6, 1), "MB")
