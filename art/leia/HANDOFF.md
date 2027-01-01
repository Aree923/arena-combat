# 戰歌・蕾雅（72 號）正式模型交接

2027-01-01：使用者要求開始做。**造型已同意（2027-01-01，「可以，直接做到試玩」），中途不再確認。** 上線要等使用者試玩同意。步驟與預算見 `../alder/HANDOFF.md`；最接近的參考是 `../amy/`。

- 核心：嗓門大、越打越興奮的重裝戰士。剪影特徵：左肩三層疊甲加三道尖角、寬腰甲、及腰長髮、右側單辮、後腰長旗。
- 配色：鋼、黑鋼、緋紅，深灰髮、紅眼。
- 瀏海：平齊、三層交疊、有厚度；頭髮服貼（`VOL` .48）。
- 戰斧與遊戲原本同長度、同位置；粗模圖裡直立拿著只是為了看清楚。
- 站姿要沉穩有重量（之後做動作時）。
- 重建：`node art/leia/export_game_data.mjs out/leia/data.json && python3 art/leia/leia.py out/leia/data.json out/leia`
- 看圖：`node art/alder/shoot.mjs art/leia/shots.json <資料夾> out/leia/blockout.glb && python3 art/leia/sheets.py <資料夾> art/leia/preview`
- 檢查：`python3 art/leia/check_model.py out/leia/leia.blend out/leia/data.json out/leia/face.glb`
- NOT TESTED：綁定、變形、穿模、遊戲內畫面、流暢度。
