# 雨星・艾米（53 號）正式模型交接

2027-01-01：使用者指定「做基礎六位的水槍」。**造型已同意（「可以，直接做到試玩」）；動作、特效做完，使用者看過試玩頁後同意上線（2027-01-01）。** 版本 0.29.0，與伊森一起上線（使用者要求不要排隊），排在 0.27.0 倒數之後；0.28.0 不單獨上線。步驟、預算與檢查和前三位相同，見 `../alder/HANDOFF.md`；最接近的參考是 `../lise/`（女性體型）與 `../ethan/`（遠程）。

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
- 貼圖：`texture.py`；裙子不吃手臂陰影（`calm`）。裙子內面材質叫「內襯」，加厚前先 `cut()` 切三角形。
- 綁定與輸出：`python3 art/amy/rig.py …`（用法在檔案開頭），輸出 `public/models/amy.glb`。

## 動作與特效

- 動作：`src/animation/amyClips.js`（站、走、跑、射擊）、`amyShots.js`、`amyPoses.js`、`amyActs.js`（閃避、受擊、技能）；握槍共用 `gunRig.js`，之後做其他槍手可沿用。手槍輕，所以站直。
- 特效：`src/effects/GunShot.js`；子彈形狀 `rainDrop`。判定、傷害、時間都沒改。
- 邊走邊射：`AMY_STEPS`。`twist` 1.15、`spread` .14 是為了橫走時兩腿不互穿；`swing` 11 是為了左右急轉時腳不跳開。這三個是 `Footwork.js` 的選填參數，沒填時伊森的行為不變。
- 檢查：`WHO=water_pistol_female node art/alder/motion_audit.mjs x x out/amy <結果.json>`；`WHO=water_pistol_female node art/alder/peak_audit.mjs <結果.json> 15 新版`（先 build）；`npx vitest run tests/render/footwork.test.js tests/render/amyClips.test.js`
- 結果：穿模六項 PASS（下襬最深 11.8 公釐、兩腿 3.0、手臂與頭髮 0、鞋底 1.2）；同場最高 162,054 面（上限 200,000）、繪製最多 60 次。
- 影片：`compare_film.mjs` 拍、`compare_film.py` 合成，成品在專案資料夾「艾米」。

## 私人試玩頁

- 艾米自己的頁面：https://claude.ai/artifact/6Z77nhzGdXxJNtNhz1xr1b （slug 2cf94381-a365-4b54-998e-9b09808d5abe）。不要蓋掉共用的那一頁。
- 這個分支把 `art/alder/pages/` 的預設角色與標題改成艾米；合併時，共用試玩頁要用哪個預設再決定。

## NOT TESTED

真人試玩、實機流暢度、真人對真人。

## 0.29.0 更新內容

- 雷羽・伊森：全新模型、拉弓動作與弓箭特效；邊走邊射箭時雙腳會照移動方向走。
- 雨星・艾米：全新模型、手槍動作與水花特效；邊走邊開槍時雙腳會照移動方向走。
- 傷害、技能、判定都沒有改。
