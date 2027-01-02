# 56 鳳羽・菲爾（火、弓、女）

分支 `art/phil`，底是 0.33.0。**使用者試玩同意前不上線。** 使用者選了沒有瀏海的版本（中分），不要再加瀏海。

## 檔案
- 模型：`phil.py`（形狀、UV）→ `texture.py`（貼圖）→ `rig.py`（骨架、權重、glb）。
  `python3 art/phil/phil.py out/phil/data.json out/phil && python3 art/phil/rig.py out/phil && cp out/phil/phil.glb public/models/`
- 檢查：`check_model.py`、`art/alder/check_face.mjs`、`art/alder/check_paint.py`；穿模 `CTL=-1.1 WHO=… node art/alder/motion_audit.mjs`（她走路時手臂離身體遠，對照組要轉多一點）。
- 動作：`src/animation/philPoses.js`、`philActs.js`（閃避、受擊、技能）、`philClips.js`（走跑、普攻）。登場在 `entrances.js` 的 `phil`。
- 特效：`src/effects/FeatherShot.js`（弓光）、`PhoenixStage.js`（大招）、`projectileShapes.js` 的 `flameArrow`。
- 規格：`artSpecs.js` 的 `PHIL_ART`。

## 容易踩到的地方
- 前臂的翼羽跟著前臂轉：要讓翅膀正面對著人，`blade` 要和前臂垂直、朝上偏後。
- 裙片與尾羽的左右權重每片固定（`LEAF`），否則轉圈時會被拉成一大片。
- 長髮及腰：上身往前趴太多時頭髮會整束豎起來，被擊飛的滑行姿勢因此另外做。
- 鳳凰永遠放在離鏡頭較遠的一側。遊戲鏡頭下，高度超過約 3.3 公尺就看不到頭。
- 最後一次俯衝與墜落幾乎同時：已經升空時，前一記落點只出現地面的火。
- 餘燼會疊在同一處，`SkillVFX` 對「有專屬場景」的角色只畫最新的一個；傷害照舊。

## 數字
身體 23,942 面、弓 1,188 面、37 根骨骼、glb 2.91 MB；兩名菲爾同場放大招高峰 165,212 面、60 次繪製。
傷害、判定與時間都沒有改（`tests/render/ultimateStage.test.js` 有比對）。

## 站姿（2027-01-02）
使用者覺得原本的站姿奇怪（兩手張開）。`philPoses.js` 的 `GUARD` 改成兩手自然垂下、重心在右腳、弓貼身側直立提著。選角、主畫面、戰鬥待機都用同一個。
`footwork.test.js` 的瞄準檢查：前 0.12 秒（從待機銜接，箭還沒離弦）放寬到 2 度，之後仍是 1 度。
