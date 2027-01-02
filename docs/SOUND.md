# 音效
- 72 名角色都用 `src/audio/sfx/*.mp3`（離線製作的音效檔）。下載失敗或還沒載入完時，退回 `soundDefinitions.js` 的即時合成。
- 分包：`core`（共用與介面，一開始就載入）、`weapon_*`、`element_*`、每名角色一包。開戰時只載入雙方需要的包，換場就釋放。最早六名用名字（alder、ethan、dorn、lise、amy、leia），其餘用角色 id。
- 角色的技能聲依技能資料的前搖、段數與動作產生，出手瞬間寫死在檔案裡。**改了技能前搖、波數或間隔，要重做那一包**；`tests/integration/sound.test.js` 會檢查前搖。
- `index.json` 由製作腳本產生：每個音效的變化版 `[開始秒, 長度]` 與 `lead`（聲音最重的一點）。播放時輪流用變化版，揮擊聲以 `lead` 對準出手瞬間。
- 命名：技能起手沿用技能資料的 `sound.cast`；`land:<技能id>` 為打擊落地，`final:<技能id>` 為多段的最後一擊，`hit:<技能id>` 為專屬命中聲，`<屬性>_finale` 為大招收尾的重音。不需要改技能資料，因此不影響連線版本比對。
- 音量：「音效」滑桿同時控制兩種來源；音樂另外控制。對手的動作稍小聲。同時最多 24 個音效檔。
- 全部原創。打擊、金屬、木質的取樣來自 [VCSL](https://github.com/sgossner/VCSL)（CC0 1.0），其餘為程式合成。
- 試聽影片素材：`tools/soundVideo.mjs`。
