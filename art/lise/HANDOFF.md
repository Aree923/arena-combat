# 幻風・莉絲（40 號）正式模型交接

2027-01-01：步驟一「造型」做完，等使用者看圖。六個步驟、預算與檢查方法和阿爾相同，見 `../alder/HANDOFF.md`。未經使用者同意不得進 `main`。

2027-01-01 第二版：使用者看第一版後說「有點不符合預期，感覺醜醜的」。重做比例與服裝：露肩、過肘長手套、胸前白色嵌片、前短後長的漸層葉片裙、過膝長靴、少量淡金；肩膀與四肢收細、頭放大。等使用者看圖。

2027-01-01 步驟二「貼圖」做完，等使用者看圖。使用者先說「頭髮髮流怪怪的」，頭髮重做：右側一條分線（`PART`）、後方髮旋（`WHORL`），全部由 `fall()` 產生，相鄰同向、不交叉，髮尾一律順著 `WIND`。

- 使用者再說「頭髮破碎感有點重」：髮束改成少而寬（瀏海 5、上層 6、下層 5、側面 2），取消所有小分岔；髮絲線減半並放淡；光澤改成每束一道柔和的弧；頭髮描邊改用較細的髮色線（預覽參數 `hairink=2f7772`，**匯出與 `artModel.js` 也要照做**，不可用身體的深墨線）。
- 使用者說「男生瀏海可以這樣做，但是女生通常較平整，看我之前給的範例圖」→ **女角規則**：瀏海是一整片（`fringe()`），下緣在眉眼之間大致齊平、只有細長的縫，兩側漸長包住臉；後腦也是一整片（`back()`），過了最寬處就垂直往下。大三角尖角的瀏海只給男角。共用函式 `sheet()`。
- 眉毛現在多半被瀏海蓋住：步驟三要讓眉毛隔著瀏海淡淡透出來（動漫常見做法），表情才看得到。
- 貼圖在 `texture.py`（沿用 `../alder/paint.py` 的排版與烘焙），由 `lise.py` 自動呼叫，`--no-paint` 可跳過。檢查：`python3 art/alder/check_paint.py out/lise lise`。
- 集合名稱有意義：`臉`、`頭髮`、`身體`（只有脖子）進頭部貼圖，其餘進身體貼圖。
- 教訓：女性角色的肩、手套、靴子一粗就像男生；整身只有黑綠會悶，要有白色與漸層。眼尾超出臉部網格（外側約 0.083）會讓「翻摺」不合格，要縮小眼距或眼寬。
- 重建：`node art/lise/export_game_data.mjs out/lise/data.json && python3 art/lise/lise.py out/lise/data.json out/lise`
- 檢查：`python3 art/lise/check_model.py out/lise/lise.blend out/lise/data.json out/lise/face.glb`；臉部：`node art/alder/check_face.mjs out/lise/face.glb out/lise/data.json .875 -.004`
- 截圖：`node art/alder/shoot.mjs art/lise/shots.json <資料夾> out/lise/blockout.glb`，再用 `sheets.py` 排版。
- 共用阿爾的 `bl.py`、髮束、握拳、額頭。座標直接寫成品尺寸，不套 `WARP`（只有手例外）。
- 骨架 35 根：共用 25 根，加 `veilL1-4`、`veilR1-4`、`lock1-2`（定義在 `src/models/designs/lise.js`）。
- 面數：本體 22,122；匕首兩把 1,376。披帶是半透明的，不描邊，會多一次繪製。
- 眼球外側要貼近臉皮（`face()`），否則斜看會從眼白旁邊看到描邊的紅色。
- `build_lise.py`、`lise.glb`、`lise_dagger.glb`、`clips.json` 等是 0.10 的舊試做，沒有使用，新模型完成後刪除。
- 下一步：步驟三、四，材質與綁定匯出（遮罩與分區已有，著色器不用再改；披帶要獨立成半透明網格）。莉絲的大招有 9 道殘影，放進遊戲前要先做簡化殘影，否則會超過 200,000 面。
- 整體展示頁：`node art/lise/page/build.mjs <輸出>` → `shoot.mjs`（確認能開、拍圖）→ `poster.py`（展示圖）。私人頁面，不在遊戲裡。
