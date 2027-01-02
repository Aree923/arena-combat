# 嵐刃・凱爾（01 號）正式模型交接

2027-01-02：使用者指定「男風單手劍」。外觀已同意（02:13 UTC「可以」），做到能試玩。 上線要等使用者同意；合併與推 main 由 update組 負責。步驟與預算見 `../alder/HANDOFF.md`。

- 核心：跑得比風快的熱血青年。剪影特徵：往後炸開的銀綠刺髮、兩圈白圍巾、左後方兩條長尾。
- 舊模型的配件與位置全部保留：圍巾長尾在左後方（米色在外、白色較長，尾端翠綠）、斜背帶由左肩到右腰、風紋腰扣、兩手繃帶、腰後四片下襬、斜襟白邊、翼形護手的彎刀。
- 和莉絲（薄荷綠長髮）分開：髮色偏銀、棕皮革、米白布料。
- 圍巾骨：`src/models/designs/kyleBones.js`（兩條各四節，掛在胸）。
- 頭 `HEAD` .95（使用者在娜塔時說臉不要太小）。
- 重建：`node art/kyle/export_game_data.mjs out/kyle/data.json && python3 art/kyle/kyle.py out/kyle/data.json out/kyle`
- 看圖：`node art/alder/shoot.mjs art/kyle/shots.json <資料夾> out/kyle/blockout.glb && python3 art/kyle/sheets.py <資料夾> <舊模型截圖> art/kyle/preview`（舊模型網址參數 `model=old&who=wind_sword_male`）
- 綁定與匯出：`python3 art/kyle/rig.py out/kyle`，再把 `kyle.glb` 複製到 `public/models/`；檢查：`check_model.py`。

## 動作與大招
- `src/animation/kylePoses.js`（備戰、橫斬、直刺）、`kyleActs.js`（閃避、受擊、技能）、`kyleClips.js`（普攻、走跑）、`entrances.js`（衝過頭煞住、舉手道歉）。
- **特殊設定：全程反手握劍**（使用者 2027-01-02：「我想幫他做特殊設定 劍都反拿」）。劍身從小指那一側伸出，沿手掌骨頭的 −Z；`rig.py` 把劍轉半圈。姿勢檔裡的 `blade` 寫的是劍尖真正的方向，`held()` 會反過來存。
- **真人做得出來**（使用者 2027-01-02：「凱爾要符合一般人姿勢」）：反手時劍從前臂側面或後面出去，劍尖不可能和前臂指同一邊。`art/kyle/joints.js` 量手腕、前臂旋轉、上臂旋轉、手肘，測試「真人做得出來」逐格檢查全部動作。姿勢用 `arm(上臂, 前臂)` 先決定手臂，再放劍。
- 反手的揮法：橫斬像平勾拳（手心朝下、前臂橫在胸前，轉身帶劍）；第三段從耳朵旁由外往內、由上往下勾刺；衝刺攻擊與 Q 貼身衝過去，劍往右側橫拉；重攻擊與第五段雙手舉過頭往下釘；收招把劍藏在右臂後面。走跑時劍跟著前臂一起擺，手腕不動。
- `PASS`：劍從左邊收回右後方時先壓低、從身體前面繞過，不穿過自己。改姿勢後要看測試「反手握」「刀身離前臂」「前臂與手掌不會在半格裡翻面」；翻面時調 `elbow` 或手的位置。
- 大招 `src/effects/GaleStage.js`（圍巾化成風巾捲住對手，說明見 `../ULTIMATES.md`）；Q 的風隙也由它畫。風巾靠鏡頭那一側只留輪廓。
- `UltimateStage.js` 的 `stageMaterial` 多一個 `varyings` 選項；`SkillVFX.js` 在有專屬場景的龍捲風區域把共用地面漩渦調淡，其他角色不受影響。
- 沒有改任何技能、傷害、前搖、波數與間隔，音效包不用重做。
