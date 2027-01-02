# 嵐刃・凱爾（01 號）正式模型交接

2027-01-02：使用者指定「男風單手劍」。**外觀待使用者同意。** 上線要等使用者同意；合併與推 main 由 update組 負責。步驟與預算見 `../alder/HANDOFF.md`。

- 核心：跑得比風快的熱血青年。剪影特徵：往後炸開的銀綠刺髮、兩圈白圍巾、左後方兩條長尾。
- 舊模型的配件與位置全部保留：圍巾長尾在左後方（米色在外、白色較長，尾端翠綠）、斜背帶由左肩到右腰、風紋腰扣、兩手繃帶、腰後四片下襬、斜襟白邊、翼形護手的彎刀。
- 和莉絲（薄荷綠長髮）分開：髮色偏銀、棕皮革、米白布料。
- 圍巾骨：`src/models/designs/kyleBones.js`（兩條各四節，掛在胸）。還沒綁定、沒有進遊戲。
- 頭 `HEAD` .95（使用者在娜塔時說臉不要太小）。
- 重建：`node art/kyle/export_game_data.mjs out/kyle/data.json && python3 art/kyle/kyle.py out/kyle/data.json out/kyle`
- 看圖：`node art/alder/shoot.mjs art/kyle/shots.json <資料夾> out/kyle/blockout.glb && python3 art/kyle/sheets.py <資料夾> <舊模型截圖> art/kyle/preview`（舊模型網址參數 `model=old&who=wind_sword_male`）
- NOT TESTED：動作、穿模、遊戲內效能。
