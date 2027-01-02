# 白銀・艾莉絲（67 physical_sword_female，代號 alice）

目前只有粗模，等使用者看過外觀。新技能與被動由使用者構思；定案前不做招式動作、特效與大招。

- 重建並拍照：`node art/alice/export_game_data.mjs out/alice/data.json`，`sh art/alice/look.sh <截圖資料夾>`。未上貼圖時 `out/alice/alder_mask.png` 不需要（shots 用 mask=none）。
- 新舊對照圖：`python3 art/alice/sheets.py <舊截圖> <新截圖> <輸出>`；舊截圖用同樣的鏡頭加 `model=old&who=physical_sword_female`。
- 沿用舊模型：軍帽（銀帽圈、十字徽）、左撥瀏海、及胸長鬢、及腿平切長髮、斜襟白制服、黑束腰加三道銀帶、黑白十片裙、黑翻口袖、右肩銀結、左肩銀帶、籠手軍刀。
- 新增（細化）：斜襟旁的銀線與銀釦、胸前飾繩、裙襬細線、長靴與銀靴口。
- 本體 21,856 面（上限 24,000）。額外骨頭：mane1–3（長髮）、sash1–3（銀帶），還沒綁定。
- 還沒做：貼圖、綁骨、待機與走路、接進遊戲。
