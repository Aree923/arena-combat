/**
 * 正式模型的開關。平常是空的：一般玩家不會下載任何新模型，畫面與程式都和原本相同。
 * 啟用時由 artModel.js 登記一個函式：給角色外觀，回傳做好的模型；還沒下載好或沒有正式模型時回傳 null。
 */
let provider = null;
export const setArtProvider = (make) => { provider = make; };
/** @param {{design?:string, hair?:number}} appearance */
export const artModelFor = (appearance) => (appearance.design && provider ? provider(appearance) : null);
