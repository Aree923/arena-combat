/**
 * 新畫面的開關，做法與 models/artRegistry.js 相同：平常是空的，一般玩家不會下載，場景與原本完全相同。
 * 登記的函式收到 SceneManager，回傳 { finish() }，在每幀畫完之後呼叫。
 */
let look = null;
export const setSceneLook = (make) => { look = make; };
export const sceneLook = () => look;
