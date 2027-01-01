# 山嶽・多恩（27 號，土・大劍・男）正式模型交接

2027-01-01：使用者問「美術組可以做下一個了嗎」，由他接著做。**已做到上線前，等使用者試玩，見文末。** 步驟、預算與檢查和阿爾相同，見 `../alder/HANDOFF.md`。未經使用者同意不得進 `main`。試玩頁要開他自己的，不要蓋掉伊森那頁。

- 核心：話不多、說到做到的山。主特徵是左肩立起的岩峰（背面也看得到），次特徵是斷成兩塊的胸甲與發光山稜、不等長的赭紅後腰布。全場最高最寬，顯示倍率約 1.12，身高與原本相同（約 1.93 公尺）。
- 頭髮：短、貼頭、往後梳，額前兩束；用粗細不同、互相重疊的髮束，不要整片也不要膨（艾米的教訓）。保留原本的束帶與下巴短鬍。
- 臉：遊戲的臉部參數有上限，`rugged()` 再把下巴改方、眉毛加粗、膚色加深。
- 重建：`node art/dorn/export_game_data.mjs out/dorn/data.json && python3 art/dorn/dorn.py out/dorn/data.json out/dorn`；檢查 `python3 art/dorn/check_model.py out/dorn/dorn.blend out/dorn/data.json out/dorn/face.glb`；給使用者的圖 `sheets.py`。
- 本體 22,573 面（上限 24,000），劍 1,388 面，檔案 2.93 MB（上限 3）。
- 骨架肩寬比其他人多 0.05。大劍重，站姿與腳步要沉穩有重量。

## 完成到上線前（2027-01-01）
造型已同意（「多恩可以了，直接做到上線前」）。模型、貼圖、骨架、全部動作做完，已併入 0.29.0（33b0b80）。**還沒上線，等使用者試玩同意。** 版本號與更新內容留到上線時再改。
- 重做模型：`dorn.py`（內含 `texture.py`）→ `rig.py` → 複製 `out/dorn/dorn.glb` 到 `public/models/`。只改權重時跑 `rig.py` 即可。
- 動作在 `src/animation/dornPoses.js`、`dornClips.js`、`dornActs.js`；測試 `tests/render/dornClips.test.js`。
- 護臂很厚，雙手握劍時前臂容易壓進肚子：`clearWaist()` 逐格把雙手往外推，改姿勢後不用自己一格一格調。
- 後腰布特別寬：`hemSpread` 讓外側下角也避開腿（`BodyClearance.js`，其他角色不受影響）。
- `reachRig.js` 新增 `gap`（兩手間距）、`wide`（肩寬）、`elbowL`（雙手握劍時的左手肘朝向）；有 `wide` 的角色，手腕扭轉超過 120 度後護臂不再翻面。
- 臉的第 8 項「五官離開曲面」要用 `art/dorn/check_lift.py` 量：下半臉另外往下推過，和原始曲面比一定不合格。
- 檢查：穿模 20 個動作 × 30 個時間點全部合格（手臂 10.0、下襬 15.0 剛好在標準內，改姿勢要重量）。雙多恩對打最多 160,402 面、44 次繪製。
- 私人試玩頁（他自己的）：slug fad5a57c-0d76-40d6-9b4c-64047a37d32c。影片在專案檔案的 多恩/。
- 第三段是範圍攻擊，定義裡沒有 `range`；`BladeSlash.js` 的刀光改用 `radius`，以前會算出無效數值。
