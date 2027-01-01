# 雨星・艾米（53 號）正式模型交接

2027-01-01：使用者指定「做基礎六位的水槍」。**步驟一粗模做完，等使用者看圖。** 未經使用者同意不得進 `main`。步驟、預算與檢查和前三位相同，見 `../alder/HANDOFF.md`；最接近的參考是 `../lise/`（女性體型）與 `../ethan/`（遠程）。

- 核心：連下雨的位置都算好的開朗女孩。剪影主特徵是透明的傘形雨披（七片傘面、傘骨、垂著水滴），次特徵是低雙馬尾、鐘形蓬裙、寬口厚底雨靴。
- 配色：白、天藍、深藍，水光只用在水滴與水槽，星黃只點綴（髮夾、領口、腰扣、槍徽）。
- 瀏海平齊（女角規則），由 `FRONT` 的髮尾仰角控制。
- 體型、臉、大腿與手借用 `../lise/lise.py`，用 `borrow()` 只留下需要的部位。**改莉絲的這些函式會影響艾米。**
- 雨披是半透明網格（材質「薄紗」、集合「披帶」），不描邊；滾邊、傘骨、水滴是不透明的。
- 預覽檔在存 `.blend` 之後才用 `spread()` 把手臂張開並放上手槍，正式模型不受影響。
- 重建：`node art/amy/export_game_data.mjs out/amy/data.json && python3 art/amy/amy.py out/amy/data.json out/amy --no-paint`（`texture.py` 還沒寫）
- 看圖：`node art/alder/shoot.mjs art/amy/shots.json <資料夾> out/amy/blockout.glb && python3 art/amy/sheets.py <資料夾> art/amy/preview`
- 檢查：`python3 art/amy/check_model.py out/amy/amy.blend out/amy/data.json out/amy/face.glb`；`node art/alder/check_face.mjs out/amy/face.glb out/amy/data.json .875 -.004`
- 結果：本體 23,498 面（上限 24,000）、手槍 1,036；骨架 31 根（共用 25 加雙馬尾 6）；骨架、對稱、零面積、臉部 9 項 PASS。
- NOT TESTED：動作變形、穿模、遊戲內畫面、流暢度。
- 下一步：貼圖（`texture.py`）、綁定、動作（手槍輕，站直不微蹲；邊走邊射腳要繼續走，沿用伊森的做法）、水特效。
