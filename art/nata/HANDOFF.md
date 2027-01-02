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

## 動作與特效（2027-01-02）
使用者 23:44：「兩隻都直接做到能試玩」。外型同意，中途不再確認；上線要等試玩後同意。
- 個性：懶得把劍舉起來。平常單手拖在右後方、左手叉腰；揮的時候才雙手，讓劍的重量帶著身體走（第三段與重攻擊會轉一整圈）。
- `src/animation/nataPoses.js`（握劍算法和多恩共用；`clearHilt` 讓柄尾不掃進腰）、`nataActs.js`（閃避、受擊、技能）、`nataClips.js`（普攻、走跑）、`entrances.js`（慢慢沉下來、打呵欠）。
- 大招：`src/effects/AbyssStage.js`（漩渦、水母、水柱、水冠）。同一支也畫技能「深淵重壓」的粗水柱。判定、傷害、時間沒改。
- 使用者 01-02 00:46：「感覺娜塔大招可以是大水母旋轉製造出漩渦」。漩渦不再由劍攪出來，改由水母帶動：`#whirl` 算轉速，水母、水龍捲（`funnel`）、地上的漩渦共用同一個 `#turn`，所以一起加速。水龍捲用斜推不用旋轉，底圈才不會翹到對手臉上。
- 對手同角色時換成珊瑚紅（`CORAL`）。
- 觸手裙片每條整條跟同一邊（`rig.py` 的 `WHOLE`），不會被左右兩組骨頭拉開。
- 私人試玩頁：https://claude.ai/artifact/4jS2PTwKieDs1Wns27iTxE （slug 1e38136b-7086-43cb-9e97-711e7d49bc93），`npx vite build && python3 art/alder/pages/build.py out/pages`。
- 測試：單元 1,587 項 PASS；穿模稽核全部 PASS；兩名娜塔同場高峰 163,634 面、61 次繪製 PASS。
- NOT TESTED：實機流暢度、真人試玩、真人對真人。

## 水壓牽引（2027-01-02）
- 使用者：「娜塔一技能牽引不明顯或甚至沒有」。原因是拉向水柱中心而不是娜塔，見 `docs/BALANCE.md`。改成 `reel`（`CombatSystem.js` 的 `#reelPoint`、`Character.js` 的 `reelTo`）。
- 特效：`AbyssStage.js` 的 `#drawRopes`，三條水觸手從左手射出、纏住對手、一起收回；沒抓到就縮回。一次繪製。
- 音效包不用重做：起手、波數與間隔沒有改。
