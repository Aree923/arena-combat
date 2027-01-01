#!/bin/sh
# 重建並拍照：sh art/leia/look.sh <截圖資料夾>（加 shots 只拍照）
set -e; D=$1; mkdir -p $D
[ "$2" = shots ] || python3 art/leia/leia.py out/leia/data.json out/leia > out/leia/build.log 2>&1 || { grep -v INFO out/leia/build.log | tail -15; exit 1; }
grep 部位 out/leia/build.log | grep -E "貼圖|合計" || true
timeout 90 node art/alder/shoot.mjs ${SHOTS:-art/leia/shots.json} $D out/leia/blockout.glb 2>&1 | grep -v INFO | head -5
