# 白銀・艾莉絲（67 physical_sword_female，代號 alice）

目前只有粗模，等使用者看過外觀。新技能與被動由使用者構思；定案前不做招式動作、特效與大招。

- 重建並拍照：`node art/alice/export_game_data.mjs out/alice/data.json`，`sh art/alice/look.sh <截圖資料夾>`。未上貼圖時 `out/alice/alder_mask.png` 不需要（shots 用 mask=none）。
- 新舊對照圖：`python3 art/alice/sheets.py <舊截圖> <新截圖> <輸出>`；舊截圖用同樣的鏡頭加 `model=old&who=physical_sword_female`。
- 沿用舊模型：軍帽（銀帽圈、十字徽）、左撥瀏海、及胸長鬢、及腿平切長髮、斜襟白制服、黑束腰加三道銀帶、黑白十片裙、黑翻口袖、右肩銀結、左肩銀帶、籠手軍刀。
- 新增（細化）：斜襟旁的銀線與銀釦、胸前飾繩、裙襬細線、長靴與銀靴口。
- 本體 21,856 面（上限 24,000）。額外骨頭：mane1–3（長髮）、sash1–3（銀帶），還沒綁定。
- 還沒做：貼圖、綁骨、待機與走路、接進遊戲。

## 2027-01-02 骨架、動作、分身（取代上面「還沒做」的部分）
- 重建全部：`sh art/alice/build.sh`（本體、貼圖、分身、綁定，輸出 `public/models/alice.glb`）。骨骼 `src/models/designs/aliceBones.js`（長髮三節、銀帶三節）。
- 動作：`src/animation/alicePoses.js`（姿勢與 `slash`、`hang`）、`aliceActs.js`（閃避、受擊）、`aliceClips.js`（待機、走、跑、五段普攻、重攻擊、衝刺攻擊）、`entrances.js`（走進來、立正、舉劍禮）。技能與大招目前沿用共用動作，等新技能組的時間表。
- 出劍時左手叉腰、上身挺直；五段是挑、撇、點、轉鋒一圈、捺。`art/alice/joints.js` 量關節角度（正手握），測試逐格檢查。
- 水墨分身：`src/models/inkClone.js`，3,158 面。`createArtModel()` 的 `createClone({ rival })` 回傳和本體相同的介面，可以直接交給 `AnimationController`；`setReveal(0～1)` 由腳往上畫出來、倒著播就是打散；`setOutline(false)` 收掉描邊省一半。
- 面數：兩個艾莉絲站著 156,094 面、對打最多 180,428 面（大招還是舊的）。上限 200,000，所以全場最多 12 個分身（每人 6 個），超過 6 個就要關描邊。
- 檢查：`CTL=-1 WHO=physical_sword_female node art/alder/motion_audit.mjs x x public/models <結果.json>`，只剩舊的 E 與大招沿用共用動作時裙子輕微穿腿，換成專屬動作後再量。


## 技能與大招的畫面
- 動作在 `src/animation/aliceActs.js`：`alice_q`、`alice_e`、`alice_u`（跪地蘸墨），`alice_stab`／`2`／`3` 由 `AnimationController.#stab` 輪流播，最後一刺接 `alice_u_end`。
- 場景是 `src/effects/InkStage.js`：大招的墨池、每一刺的一筆、纏在對手身上的墨（foe.bound）、最後全部筆跡引爆（`inkBurst` 事件，時間要等於 `aliceActs.js` 的 FLICK_AT）；Q 的大圓；E 地上的一筆與打中時濺開的墨；分身爆開（`cloneBurst` 事件，radius 就是傷害半徑）的墨花與墨漬。一共最多 5 次繪製。
- `stage.hush`：起手與施放時共用的白色徽記也不畫，不然疊在墨上會亂。落點的預警圈保留。
- `slashPaint`：刀光是一筆墨、刃口一道銀。E 沒有指定揮法，共用程式會把它當直刺，所以用 `slashBeats` 加 `sweep: true` 畫成兩道橫斬。
- 分身整個人壓成淡墨（`inkClone.js` 的 `opaque_fragment`），從背後看也不會和本人搞混。
- 看大招：`INK=10 CAM=game WHO=physical_sword_female node art/alder/compare_film.mjs new <資料夾> finale`，INK 是先存好的餘墨。
