# 深淵・娜塔（51 號）正式模型交接

2027-01-01：使用者要求開始做（「下兩隻角色建模：菲爾、娜塔」）。**外觀待使用者同意。** 上線要等使用者同意。步驟與預算見 `../alder/HANDOFF.md`；最接近的參考是 `../leia/`（甲片）與 `../amy/`（雙馬尾）。

- 核心：慵懶的深海公主，懶得追人，所以叫人過來。剪影特徵：水母傘肩甲、觸手裙片、及膝雙馬尾、頭頂一盞鮟鱇魚小燈。
- 配色：深海黑甲、銀藍邊、青色晶光；深藍髮，髮尾發亮。和艾米（淺藍、白）要分得開。
- 髮型：平齊厚瀏海、姬髮式側髮、高雙馬尾；頭髮服貼（`VOL` .48）。
- 大劍與遊戲原本同長度、同位置。本體 23,491 面（上限 24,000）。
- 使用者 2027-01-01 23:37：「臉可以大一點，盔甲可以看起來壯一點」。頭 `HEAD` .915 → .995；肩甲加大並多一層下片、加護頸，胸甲、護臂、腰、腿甲加厚。對照圖：`compare_sheet.py`。
- 綁定與匯出：`python3 art/nata/rig.py out/nata`；檢查：`check_model.py`（全部 PASS）。
- 站姿：重武器，沉穩；個性慵懶（之後做動作時）。大招「深淵漩渦」從一開始就照 `../ULTIMATES.md` 做。
- 重建：`node art/nata/export_game_data.mjs out/nata/data.json && python3 art/nata/nata.py out/nata/data.json out/nata`
- 看圖：`CHROME=/opt/pw-browsers/chromium node art/alder/shoot.mjs art/nata/shots.json <資料夾> out/nata/blockout.glb && python3 art/nata/sheets.py <資料夾> art/nata/preview`
