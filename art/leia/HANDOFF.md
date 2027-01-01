# 戰歌・蕾雅（72 號）正式模型交接

2027-01-01：使用者要求開始做。**造型已同意（2027-01-01，「可以，直接做到試玩」），中途不再確認。** 上線要等使用者試玩同意。步驟與預算見 `../alder/HANDOFF.md`；最接近的參考是 `../amy/`。

- 核心：嗓門大、越打越興奮的重裝戰士。剪影特徵：左肩三層疊甲加三道尖角、寬腰甲、及腰長髮、右側單辮、後腰長旗。
- 配色：鋼、黑鋼、緋紅，深灰髮、紅眼。
- 髮型（使用者 2027-01-01 改）：**不要瀏海**，露額頭，由左側分線往兩側往後梳（`comb`）；頭髮服貼（`VOL` .48）。對照圖：`hair_sheet.py`。
- 戰斧與遊戲原本同長度、同位置；粗模圖裡直立拿著只是為了看清楚。
- 站姿要沉穩有重量（之後做動作時）。
- 重建：`node art/leia/export_game_data.mjs out/leia/data.json && python3 art/leia/leia.py out/leia/data.json out/leia`
- 看圖：`node art/alder/shoot.mjs art/leia/shots.json <資料夾> out/leia/blockout.glb && python3 art/leia/sheets.py <資料夾> art/leia/preview`
- 檢查：`python3 art/leia/check_model.py out/leia/leia.blend out/leia/data.json out/leia/face.glb`
- 匯出：`python3 art/leia/rig.py out/leia`，再把 `out/leia/leia.glb` 複製到 `public/models/`。
- 動作：`src/animation/leiaPoses.js`、`leiaActs.js`、`leiaClips.js`；雙手握長柄在 `axeRig.js` 與 `reachRig.js` 的 `span`、`pole`、`memo`（不寫 `span` 的角色不受影響）。
- 雙旋斬：判定的兩擊都在出招區間正中間掃到正前方，斧頭轉到那裡的時間要跟著它。
- 大招（使用者 2027-01-01：原本太像普攻）：動作在 `leiaAnthem.js`，紅金刀光、蓄力光、聲浪、戰旗在 `src/effects/AnthemSlash.js`。傷害、判定、時間都沒改；最後定格只有 0.17 秒，因為第三擊後只剩 0.3 秒。
- 飛斧：`spec.thrown`，飛出去時手上的斧頭藏起來，接到才回來。
- 後腰長旗離腿的距離用 `hemPad`。
- 私人試玩頁：https://claude.ai/artifact/NRA72xyeE5kDCCoSjA7SP3
- 測試（2027-01-01）：check_paint、穿模稽核、單元測試 1,503 項 PASS；同場高峰 163,922 面 PASS（上限 200,000）。
- NOT TESTED：實機流暢度、真人試玩、真人對真人。
