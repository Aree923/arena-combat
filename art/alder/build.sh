#!/usr/bin/env bash
# 由零重建阿爾：遊戲資料 → Blender（.blend、.glb）→ 檢查 → 截圖 → 對照圖
# 用法：bash art/alder/build.sh [輸出資料夾]    需要：npm ci、pip install bpy==5.3.1 numpy scipy pillow、Chrome
set -euo pipefail
cd "$(dirname "$0")"; OUT=$(realpath -m "${1:-../../out/alder}"); mkdir -p "$OUT"
node export_game_data.mjs "$OUT/data.json"
python3 alder.py "$OUT/data.json" "$OUT" > "$OUT/build.log" 2>&1 || { tail -20 "$OUT/build.log"; exit 1; }
grep -E "^(臉|劍|肩|袖|腰|腿|下|軍|頭|身|貼|網|合)" "$OUT/build.log"
echo "── 模型檢查"; python3 check_blockout.py "$OUT/alder.blend" "$OUT/data.json" "$OUT/face.glb" 2>&1 | grep -E "PASS|FAIL|Error"
echo "── 貼圖檢查"; python3 check_paint.py "$OUT" 2>&1 | grep -E "PASS|FAIL|Error"
echo "── 臉部 9 項"; node check_face.mjs "$OUT/face.glb" "$OUT/data.json" $(python3 -c "import re;print(*re.search(r'^HEAD, LIFT = ([\d.]+), ([\d.]+)', open('alder.py').read(), re.M).groups())")
echo "── 動作與穿模（20 個動作 × 30 個時間點）"; node motion_audit.mjs x x "$OUT" "$OUT/audit.json" 2>&1 | grep -E "^(PASS|FAIL|拉伸)|＊|Error"; node motion_shoot.mjs motion_shots.json "$OUT/motion.jpg" "$OUT"
node shoot.mjs shots.json "$OUT" "$OUT/blockout.glb"; python3 sheets.py "$OUT" "$OUT/sheets"; echo "圖片：$OUT/sheets"
