# 伊森、多恩新大招（分支 `art/ult-de`，接在 0.31.0 之後）
目標：達到蕾雅新大招的水準。傷害、判定、時機、時間長度都沒改；SY 同意後才上線。
- 多恩：`src/effects/MountainSlash.js`（地裂、外圈群山、拔劍上撩、山崩）＋ `src/animation/dornActs.js`。山只升在半徑 6.3 的外圈，鏡頭那一側留空。
- 伊森：`src/effects/StormShot.js`（雷翼、射進雲裡的雷、每次落雷的閃電）。外圈懸浮雷羽已拿掉（SY：「外圈的雷感覺多餘了」），不要加回＋ `src/animation/ethanActs.js`。閃電直接讀 `hazards` 的落雷判定。從自己背後看時雷翼往上收並變淡（`behind`），才不會擋對手。
- 測試：`tests/render/ultimates.test.js`。影片：`compare_film.mjs` 的 `ultimate`、`finale`、`storm`。
- 試玩頁 `art/alder/pages/play.js` 有「試伊森／試多恩」按鈕，能量自動補滿（只有試玩頁）。
- 還原：`artSpecs.js` 拿掉 DORN_ART 的 `Slash: MountainSlash`、ETHAN_ART 的 `shot.Effect: StormShot`，並還原兩個 acts 檔。
