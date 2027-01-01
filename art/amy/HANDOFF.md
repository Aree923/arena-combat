# 雨星・艾米（53 號）正式模型交接

2027-01-01：使用者指定「做基礎六位的水槍」。**粗模第三版，等使用者看頭與髮量。外型與比例使用者還沒同意。** 未經使用者同意不得進 `main`。步驟、預算與檢查和前三位相同，見 `../alder/HANDOFF.md`；最接近的參考是 `../lise/`（女性體型）與 `../ethan/`（遠程）。

- 核心：連下雨的位置都算好的開朗女孩。剪影主特徵是透明的傘形雨披（七片傘面、傘骨、垂著水滴），次特徵是低雙馬尾、鐘形蓬裙、寬口厚底雨靴。
- 配色：白、天藍、深藍，水光只用在水滴與水槽，星黃只點綴（髮夾、領口、腰扣、槍徽）。
- 瀏海：使用者看第一版說「瀏海好像貼片不好看」。原因是用莉絲的整片式 `mane()` 做平齊瀏海，沒有厚度。第二版改成 `bang()`：三層交疊（較深的底層、七束大的、六束細的），由頭頂拱起、髮尾圓鈍內收，下緣維持一道緩弧。**平齊不等於一整片。** 兩側同樣改成有厚度的髮束。
- 頭與髮量：使用者說「頭髮跟頭比例不大對，可以讓她頭大一點點」，並說明是「現在這個頭髮膨」。`HEAD` .875 → .925，`VOL` .86 → .50，雙馬尾收細。**髮量要服貼，不要加蓬**；瀏海的厚度與交疊保留。對照圖用 `compare_sheet.py`。
- 體型、臉、大腿與手借用 `../lise/lise.py`，用 `borrow()` 只留下需要的部位。**改莉絲的這些函式會影響艾米。**
- 雨披是半透明網格（材質「薄紗」、集合「披帶」），不描邊；滾邊、傘骨、水滴是不透明的。
- 預覽檔在存 `.blend` 之後才用 `spread()` 把手臂張開並放上手槍，正式模型不受影響。
- 重建：`node art/amy/export_game_data.mjs out/amy/data.json && python3 art/amy/amy.py out/amy/data.json out/amy`（只看造型可加 `--no-paint`，快很多）
- 看圖：`node art/alder/shoot.mjs art/amy/shots.json <資料夾> out/amy/blockout.glb && python3 art/amy/sheets.py <資料夾> art/amy/preview`
- 檢查：`python3 art/amy/check_model.py out/amy/amy.blend out/amy/data.json out/amy/face.glb`；`node art/alder/check_face.mjs out/amy/face.glb out/amy/data.json .925 -.004`
- 結果：本體 23,538 面（上限 24,000）、手槍 1,036；骨架 31 根（共用 25 加雙馬尾 6）；骨架、對稱、零面積、臉部 9 項 PASS。
- NOT TESTED：動作變形、穿模、遊戲內畫面、流暢度。
- 貼圖 `texture.py` 是第一輪試畫，貼圖檢查 7 項 PASS，等外型同意後再細修。裙子內面材質叫「內襯」，加厚前先 `cut()` 切三角形。
- 已合併伊森的 `Footwork.js`（8b376a8）：綁定後在 `artSpecs.js` 加 `steps`，正面持槍 `side` 接近 0，要特別檢查正左、正右走的兩腿互穿與換方向。
- 下一步：綁定、動作（手槍輕，站直不微蹲；邊走邊射腳要繼續走，沿用伊森的做法）、水特效。
