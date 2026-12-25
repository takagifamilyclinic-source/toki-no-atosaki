# ハリハミ・ハリヌシ・割れたハリヌシの絵を、頭から作り直す（約15秒）。 sh tools/hari/tsukuru.sh 作業フォルダ [write]
S=$1; mkdir -p "$S"; P=.venv/bin/python; B=/Applications/Blender.app/Contents/MacOS/Blender
for w in hami nushi nami nami_w; do $P tools/hari/katachi.py "$S" $w & done; wait
$B -b --factory-startup -P tools/hari/render.py -- "$S" "$S" hami 540 480 64 "$PWD/assets" > "$S/hami.log" 2>&1 &
for w in nushi nushi_w; do $B -b --factory-startup -P tools/hari/render.py -- "$S" "$S" $w 1020 840 48 "$PWD/assets" > "$S/$w.log" 2>&1 & done; wait
grep -hE "Traceback|Error" "$S"/*.log
if [ "$2" = write ]; then
  $P tools/hari/dot.py "$S" hami --write foe_harihami
  BOX=$($P tools/hari/dot.py "$S" nushi | sed 's/.*枠 \([0-9,]*\) .*/\1/')
  $P tools/hari/dot.py "$S" nushi --box $BOX --write foe_harinushi
  $P tools/hari/dot.py "$S" nushi_w --box $BOX --write foe_harinushi_w
else for w in hami nushi nushi_w; do $P tools/hari/dot.py "$S" $w & done; wait; fi
