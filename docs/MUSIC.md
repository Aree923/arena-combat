# 背景音樂
- 曲目與循環長度在 `src/audio/tracks.js`，播放邏輯在 `src/audio/MusicPlayer.js`。同一組輪流播放；換場面或播滿兩次就換下一首。
- 目前：主畫面〈雲海之上〉〈雲間午後〉；戰鬥〈破雲一戰〉〈疾電穿雲〉。
- 曲子為本遊戲原創。樂器取樣來自 [VSCO 2 CE](https://github.com/sgossner/VSCO-2-CE) 與 [VCSL](https://github.com/sgossner/VCSL)，皆為 CC0 1.0；其餘音色為程式合成。
- 加新曲：mp3 頭尾各多留 0.25 秒循環內容，放進 `src/audio/music/`，在 `tracks.js` 加一行。每首不超過 1.8 MB。
