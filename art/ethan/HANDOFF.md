# 雷羽・伊森（08 號）正式模型交接

2027-01-01：使用者指定下一位做「雷的那一個」（基礎六位）。粗模、細節看過後回覆「雷雨直接做到上線前再給我測試」。**六個步驟都做完；使用者試玩後回報邊走邊射時腳不動，修好後說「我覺得很好，可以繼續了」，同意上線。** 版本 0.28.0，排在場景 0.26.0、倒數 0.27.0 之後。步驟、預算與檢查和阿爾相同，見 `../alder/HANDOFF.md`。

- 核心：寡言的獵手，一箭落雷。剪影主特徵是只蓋左肩的白羽短披與背後長翎；次特徵是低馬尾、右後長擺、腰後發光箭袋。左重右輕。
- 配色：藍紫外衣、白羽（尖端紫）、銀邊，雷光只用在滾邊、箭袋與雷箭。長褲比靴子亮一階，下半身才不會糊成一團。
- 瀏海：左側分線、往右掃的尖束（尖瀏海是男角的）。
- 重建：`node art/ethan/export_game_data.mjs out/ethan/data.json && python3 art/ethan/ethan.py out/ethan/data.json out/ethan`；看圖：`node art/alder/shoot.mjs art/ethan/shots.json <資料夾> out/ethan/blockout.glb`。
- 骨架：共用 25 根加 `queue1-3`（馬尾）、`plume1-3`（長翎）。再加弓的四根（`src/animation/bowBones.js`）：弦中點 `nock`、箭 `shaft`、上下弓臂 `limbU`／`limbD`，共 35 根。肩寬用 0，和阿爾、莉絲一樣；整體放大 1.05 倍，身高與原本相同。
- 本體 22,291 面（上限 24,000），弓含箭 1,540 面。骨架、對稱、零面積、臉部 9 項、貼圖重疊與大小全部 PASS；指令：`check_model.py`（同資料夾）、`../alder/check_paint.py out/ethan ethan`、`../alder/check_face.mjs out/ethan/face.glb out/ethan/data.json .84 .006`。
- NOT TESTED：實機流暢度、真人對戰。
- 貼圖在 `texture.py`。衣服內面的材質一定要叫「內襯」，`paint.py` 才會給它獨立的貼圖，否則內外兩面會互相蓋掉。
- 羽毛用 `_TINT` 漸層，中脈與羽枝由 `rib`（-1～1 的橫向位置）畫出。
- 綁定：`python3 art/ethan/rig.py out/ethan`，輸出再複製到 `public/models/ethan.glb`。羽披每根羽毛只用一種權重，否則會拉長。
- 拉弓：`bowRig.js` 的 `bowPose` 寫「握把在哪、箭指哪、弦拉多少」，雙手位置自動換算。握把太遠時左手搆不到，弦會看起來沒拉開，要縮短 `reach`。弓在手裡轉 20 度，弦才不會切到前臂。
- 動作：姿勢 `ethanPoses.js`、放箭節奏 `ethanShots.js`、移動與攻擊 `ethanClips.js`、閃避受擊技能 `ethanActs.js`。弓不重，站直不微蹲。攻擊時間全部讀自攻擊定義，判定沒有改。
- 邊走邊射：普攻、重攻擊、衝刺攻擊出手時仍可移動（攻擊定義的 `moveScale`）。上半身照攻擊動作，雙腳由 `src/animation/Footwork.js` 照移動方向走，胸口以上方向不變；步伐設定是 `ETHAN_STEPS`。其他弓手與槍手換新模型時，也要在 `artSpecs.js` 寫 `steps`。檢查：`CLIPS=ethan_1@0,ethan_1@45… motion_audit.mjs`，測試 `tests/render/footwork.test.js`，影片 `compare_film.mjs new <資料夾> shoot_front shoot_left…`。
- 特效：`src/effects/BowShot.js`（箭頭聚光、離弦雷環），飛行的箭是 `featherArrow`。普通箭的雷環要小，太大會遮住人。
- 測試：`tests/render/ethanClips.test.js`；穿模 `WHO=thunder_bow_male node art/alder/motion_audit.mjs x x out/ethan <輸出>` 六項全過；兩個伊森對打最多 160,552 面、58 次繪製。
- 多恩的粗模草稿在 `art/dorn` 分支，還沒執行過。
