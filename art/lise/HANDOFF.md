# 幻風・莉絲（40 號）正式模型交接

2027-01-01：步驟一「造型」做完，等使用者看圖。六個步驟、預算與檢查方法和阿爾相同，見 `../alder/HANDOFF.md`。未經使用者同意不得進 `main`。

2027-01-01 第二版：使用者看第一版後說「有點不符合預期，感覺醜醜的」。重做比例與服裝：露肩、過肘長手套、胸前白色嵌片、前短後長的漸層葉片裙、過膝長靴、少量淡金；肩膀與四肢收細、頭放大。等使用者看圖。

- 教訓：女性角色的肩、手套、靴子一粗就像男生；整身只有黑綠會悶，要有白色與漸層。眼尾超出臉部網格（外側約 0.083）會讓「翻摺」不合格，要縮小眼距或眼寬。
- 重建：`node art/lise/export_game_data.mjs out/lise/data.json && python3 art/lise/lise.py out/lise/data.json out/lise`
- 檢查：`python3 art/lise/check_model.py out/lise/lise.blend out/lise/data.json out/lise/face.glb`；臉部：`node art/alder/check_face.mjs out/lise/face.glb out/lise/data.json .875 -.004`
- 截圖：`node art/alder/shoot.mjs art/lise/shots.json <資料夾> out/lise/blockout.glb`，再用 `sheets.py` 排版。
- 共用阿爾的 `bl.py`、髮束、握拳、額頭。座標直接寫成品尺寸，不套 `WARP`（只有手例外）。
- 骨架 35 根：共用 25 根，加 `veilL1-4`、`veilR1-4`、`lock1-2`（定義在 `src/models/designs/lise.js`）。
- 面數：本體 23,110；匕首兩把 1,376。披帶是半透明的，不描邊，會多一次繪製。
- 眼球外側要貼近臉皮（`face()`），否則斜看會從眼白旁邊看到描邊的紅色。
- `build_lise.py`、`lise.glb`、`lise_dagger.glb`、`clips.json` 等是 0.10 的舊試做，沒有使用，新模型完成後刪除。
- 下一步：步驟二貼圖。莉絲的大招有 9 道殘影，放進遊戲前要先做簡化殘影，否則會超過 200,000 面。
