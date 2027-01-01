# 雷羽・伊森（08 號）正式模型交接

2027-01-01：使用者指定下一位做「雷的那一個」（基礎六位）。粗模給使用者看過，回覆「可以，繼續吧」。**步驟一、二（細節、貼圖）做完，等使用者看圖。** 六個步驟、預算與檢查和阿爾相同，見 `../alder/HANDOFF.md`。未經使用者同意不得進 `main`。

- 核心：寡言的獵手，一箭落雷。剪影主特徵是只蓋左肩的白羽短披與背後長翎；次特徵是低馬尾、右後長擺、腰後發光箭袋。左重右輕。
- 配色：藍紫外衣、白羽（尖端紫）、銀邊，雷光只用在滾邊、箭袋與雷箭。長褲比靴子亮一階，下半身才不會糊成一團。
- 瀏海：左側分線、往右掃的尖束（尖瀏海是男角的）。
- 重建：`node art/ethan/export_game_data.mjs out/ethan/data.json && python3 art/ethan/ethan.py out/ethan/data.json out/ethan`；看圖：`node art/alder/shoot.mjs art/ethan/shots.json <資料夾> out/ethan/blockout.glb`。
- 骨架：共用 25 根加 `queue1-3`（馬尾）、`plume1-3`（長翎）。肩寬用 0，和阿爾、莉絲一樣；遊戲原本是 0.016，放進遊戲時要一起處理。
- 本體 22,291 面（上限 24,000），弓 1,354 面。骨架、對稱、零面積、臉部 9 項、貼圖重疊與大小全部 PASS；指令：`check_model.py`（同資料夾）、`../alder/check_paint.py out/ethan ethan`、`../alder/check_face.mjs out/ethan/face.glb out/ethan/data.json .84 .006`。
- NOT TESTED：動作變形、穿模、遊戲內畫面。
- 貼圖在 `texture.py`。衣服內面的材質一定要叫「內襯」，`paint.py` 才會給它獨立的貼圖，否則內外兩面會互相蓋掉。
- 羽毛用 `_TINT` 漸層，中脈與羽枝由 `rib`（-1～1 的橫向位置）畫出。
- 下一步：步驟三～五，綁定（長翎跟 `plume1-3`、馬尾跟 `queue1-3`）、拉弓動作、放進試玩頁。
- 弓是左手拿、右手拉弦，`reachRig.js` 目前只支援持劍與雙匕首，要新增拉弓姿勢。弓不重，站姿要直、重心略後，不要微蹲。
- 多恩的粗模草稿在 `art/dorn` 分支，還沒執行過。
