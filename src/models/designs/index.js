import { ALDER } from './alder.js';
import { AMY } from './amy.js';
import { DORN } from './dorn.js';
import { ETHAN } from './ethan.js';
import { LEIA } from './leia.js';
import { LISE } from './lise.js';

/**
 * 專屬造型。鍵值對應角色資料的 look.design。
 *   shoulder  肩寬增量；scale 整體倍率
 *   bones     額外骨骼 [名稱, 父骨骼, 綁定姿勢的世界座標]
 *   flow      飄動骨鏈 { bones, gain, offset, splay, avoid }；avoid 為避開身體的方向 back／front
 *   weapons   { right, left } 建模函式；握把沿 +Z、原點在握把中心
 *   hair、body 建模函式，參數為 MeshKit
 */
export const DESIGNS = Object.freeze({ alder: ALDER, ethan: ETHAN, dorn: DORN, lise: LISE, amy: AMY, leia: LEIA });
