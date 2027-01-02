#!/bin/sh
# 由頭重建 public/models/alice.glb：sh art/alice/build.sh（約一分鐘，在專案根目錄執行）
set -e
O=out/alice; mkdir -p $O/raw
node art/alice/export_game_data.mjs $O/data.json
python3 art/alice/alice.py $O/data.json $O > $O/build.log 2>&1
cp $O/data.json $O/raw/; python3 art/alice/alice.py $O/data.json $O/raw --no-paint >> $O/build.log 2>&1
python3 art/alice/clone.py $O/raw/alice.blend $O/raw 3200 --rig | grep 部位; cp $O/raw/clone.npz $O/
python3 art/alice/rig.py $O 2>&1 | grep -E '網格|Error|error' 
cp $O/alice.glb public/models/alice.glb
