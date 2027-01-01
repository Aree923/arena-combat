#!/bin/sh
# 重建並拍照：sh art/nata/look.sh <截圖資料夾>（加 shots 只拍照）
set -e; D=$1; mkdir -p $D
[ "$2" = shots ] || python3 art/nata/nata.py out/nata/data.json out/nata > out/nata/build.log 2>&1 || { grep -v INFO out/nata/build.log | tail -15; exit 1; }
grep 部位 out/nata/build.log | grep -E "貼圖|合計" || true
timeout 90 node art/alder/shoot.mjs ${SHOTS:-art/nata/shots.json} $D out/nata/blockout.glb 2>&1 | grep -v INFO | head -5
