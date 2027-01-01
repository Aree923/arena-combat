# 鳳羽・菲爾（56 號，火・弓・女）正式模型交接

2027-01-01：使用者指定下一位做菲爾。分支 `art/phil`，從 main 0.32.0（e20883a）開。**目前只有粗模，等使用者確認方向**；新大招版（約 0.33.0）上線後要同步一次 main，大招照 `art/ULTIMATES.md`。

- 核心：溫柔莊重的鳳凰巫女，相信火焰能帶來新生。剪影主特徵是前臂外側收起的羽翼與三枚帶眼紋的鳳尾；次特徵是鳳冠、及腰大波浪、前短後長的羽裙。
- 和其他人的差別：伊森是左肩羽披（左重右輕），她左右對稱、羽毛在前臂與腰後；蕾雅是黑直髮與鎧甲；阿爾是黑衣紅髮。
- 配色：緋紅、米白、金，羽毛由米白燒到緋紅。瀏海平齊（女角規則），髮量服貼。
- 瀏海二選一：預設平齊瀏海；`--no-bangs` 是中分露額頭（使用者 2027-01-01 要求「菲爾做個沒瀏海版讓我看看」），本體 23,942 面。並排圖：`bangs_sheet.py`。選定後刪掉另一種。
- 弓的握把、弓梢、弦位置和伊森相同，可共用 `bowBones.js`／`bowRig.js`。弓不重，站直；邊走邊射時腳要走（`steps`）。
- 骨架：共用 25 根＋長髮 4、鬢髮 4、弓 4＝37 根（上限 40）。本體 23,640 面（上限 24,000）、弓 1,050 面（箭還沒做）。
- 重建：`node art/phil/export_game_data.mjs out/phil/data.json && python3 art/phil/phil.py out/phil/data.json out/phil --no-paint`；看圖：`node art/alder/shoot.mjs art/phil/shots.json <資料夾> out/phil/blockout.glb && python3 art/phil/sheets.py <資料夾> <輸出>`。
