# 海の戦いで乗る小舟（assets/obj_kobune.png）を、頭から作り直す（約10秒）。 sh tools/kobune/tsukuru.sh 作業フォルダ [write]
S=$1; mkdir -p "$S"; P=.venv/bin/python
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/kobune/render.py -- "$S" > "$S/log.txt" 2>&1
grep -E "Traceback|Error|MIGIWA" "$S/log.txt"
$P tools/hari/dot.py "$S" kobune
# 曇り空の海に合わせて色を落とし、1ドット2点にそろえる
$P - "$S" "$2" <<'PY'
import sys
import numpy as np
from PIL import Image
S, w = sys.argv[1], sys.argv[2]
a = np.asarray(Image.open(S + "/kobune_dot.png")).astype(np.float32)[::3, ::3].copy()
a[..., :3] *= np.array([0.86, 0.88, 0.93])
im = Image.fromarray(np.uint8(np.clip(a, 0, 255))).resize((a.shape[1] * 2, a.shape[0] * 2), Image.NEAREST)
im.save(S + "/obj_kobune.png")
if w == "write":
    im.save("assets/obj_kobune.png", optimize=True)
print("obj_kobune", im.size)
PY
