# 音效
- 兩種來源並存：`src/audio/sfx/*.mp3`（離線製作的音效檔）優先；還沒製作的角色、武器、屬性沿用 `soundDefinitions.js` 的即時合成。
- 音效檔分包：`core`（共用與介面，一開始就載入）、`weapon_*`、`element_*`、角色專屬。開戰時只載入雙方需要的包，換場就釋放。對照表在 `src/audio/sampleBank.js`。
- `index.json` 由製作腳本產生：每個音效的變化版 `[開始秒, 長度]` 與 `lead`（聲音最重的一點）。播放時輪流用變化版，揮擊聲以 `lead` 對準出手瞬間。
- 命名：技能起手沿用技能資料的 `sound.cast`；`land:<技能id>` 為打擊落地，`final:<技能id>` 為多段的最後一擊，`hit:<技能id>` 為專屬命中聲。不需要改技能資料，因此不影響連線版本比對。
- 音量：「音效」滑桿同時控制兩種來源；音樂另外控制。對手的動作稍小聲。同時最多 24 個音效檔。
- 全部原創。打擊、金屬、木質的取樣來自 [VCSL](https://github.com/sgossner/VCSL)（CC0 1.0），其餘為程式合成。
- 試聽影片素材：`tools/soundVideo.mjs`。
