#!/bin/sh
# 重建並拍照：sh art/alice/look.sh <截圖資料夾>（加 shots 只拍照）
set -e; D=$1; mkdir -p $D
[ "$2" = shots ] || python3 art/alice/alice.py out/alice/data.json out/alice > out/alice/build.log 2>&1 || { grep -v INFO out/alice/build.log | tail -15; exit 1; }
grep -E "貼圖|合計" out/alice/build.log || true
timeout 90 node art/alder/shoot.mjs ${SHOTS:-art/alice/shots.json} $D out/alice/blockout.glb 2>&1 | grep -v INFO | head -5
