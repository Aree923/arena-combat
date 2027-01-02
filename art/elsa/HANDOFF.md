# 50 水鏡・艾莎（水、弓、女）

分支 `art/elsa`，底是 0.34.0 候選版（`release/phil-nata` c933606）。**使用者試玩同意前不上線。**
外觀已定案：平齊瀏海；背後六塊直立水晶石，位置和原本遊戲裡的模型相同（左右各三塊，中間那塊最外面）。

## 檔案
- 模型：`elsa.py` → `texture.py` → `rig.py`。
  `node art/elsa/export_game_data.mjs out/elsa/data.json && python3 art/elsa/elsa.py out/elsa/data.json out/elsa/F && python3 art/elsa/rig.py out/elsa/F && cp out/elsa/F/elsa.glb public/models/`
- 檢查：`check_model.py`；穿模 `CTL=-1 WHO=water_bow_female node art/alder/motion_audit.mjs`（手臂離身體遠，對照組要轉多一點）。
- 動作：`src/animation/elsaPoses.js`（姿勢、水晶石隊形）、`elsaActs.js`（閃避、受擊、技能、大招）、`elsaClips.js`（走跑、普攻）。登場在 `entrances.js` 的 `elsa`。
- 特效：`src/effects/PrismShot.js`（弓光、Q 的稜鏡）、`MirrorStage.js`（大招）、`projectileShapes.js` 的 `crystalArrow`。
- 規格：`artSpecs.js` 的 `ELSA_ART`；骨頭位置在 `src/models/designs/elsaBones.js`。

## 容易踩到的地方
- 水晶石的骨頭掛在臀部，但隊形寫在「角色腳底」的座標：`bakeElsa` 會把臀部的轉動抵銷掉，所以她轉身時石頭不會跟著甩。
- 大招起手到 `HANDOVER`（八成）時，身後的石頭縮到看不見，改由 `MirrorStage` 畫；兩邊共用同一個 `hexagon` 隊形才接得起來。
- 大招的箭只有一個招式編號，最後一箭用「第幾擊」判斷（13 擊）；破冰是另一招 `elsa_break`，預告出現時冰霜開始往外長，落下的瞬間 `MirrorStage` 才讓冰炸開。
- 冰封多久由技能決定（起手加有效時間），動作讀 `encased(def)`，所以改時間不用改動作。`shielded` 事件讓冰亮起六角形。
- 鏡陣與水晶花永遠在離鏡頭較遠的一側。
- 第一箭的搭箭姿勢臀部要轉夠（-0.8），否則邊走邊射的測試會差一點超過 1 度。

## 數字
身體 19,028 面、弓 456 面、39 根骨骼、glb 2.54 MB；兩名艾莎同場高峰 141,804 面、60 次繪製。
單元測試 1,662 項通過。雲端瀏覽器測試與真人試玩：還沒測。傷害、判定與時間都沒有改。
