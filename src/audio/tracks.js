/**
 * 背景音樂曲目。全部原創；樂器取樣只來自 CC0 的 VSCO 2 CE 與 VCSL，其餘為程式合成。
 * 檔案頭尾各多留 LEAD 秒的循環內容：不論瀏覽器解碼時有沒有切掉 mp3 的填充，從 LEAD 循環到 LEAD + length 都無縫。
 */
export const LEAD = 0.25;
const t = (title, length, url) => Object.freeze({ title, length, url: url.href });

/** 同一組內輪流播放 */
export const PLAYLISTS = Object.freeze({
  menu: Object.freeze([
    t('雲海之上', 101.0526304, new URL('./music/cloud-sea.mp3', import.meta.url)),
    t('雲間午後', 87.2727211, new URL('./music/cloud-afternoon.mp3', import.meta.url)),
  ]),
  battle: Object.freeze([
    t('破雲一戰', 88.421043, new URL('./music/break-clouds.mp3', import.meta.url)),
    t('疾電穿雲', 88.275873, new URL('./music/lightning.mp3', import.meta.url)),
  ]),
});
