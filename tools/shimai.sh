# しまいの浜の背景2枚を、はじめから作り直す（Mac で30秒ほど。8枚を2組に分けて描く）
cd "$(dirname "$0")/.." && P=.venv/bin/python && B=/Applications/Blender.app/Contents/MacOS/Blender && $P tools/shimai.py fuda || exit 1
for k in "" "_umi"; do
  for n in "" _ura _z _ura_z; do $B -b --factory-startup -P "$PWD/tools/isari/place.py" -- "$PWD/art-raw/isari" shimai_suna$k$n 1600 900 48 > /dev/null 2>&1 & done
  wait
done
tail -qn1 art-raw/isari/log_shimai_suna*.txt | tr '\n' ' '; echo
$P tools/shimai.py kumu && $P tools/depth.py shimai shimai_umi --list
