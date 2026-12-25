import { ALDER } from './alder.js';
import { AMY } from './amy.js';
import { BRUK } from './bruk.js';
import { CALO } from './calo.js';
import { DELO } from './delo.js';
import { REIN } from './rein.js';
import { THORNE } from './thorne.js';
import { AINA } from './aina.js';
import { EVI } from './evi.js';
import { LINA } from './lina.js';
import { PHIL } from './phil.js';
import { RIKA } from './rika.js';
import { VAYNE } from './vayne.js';
import { DORN } from './dorn.js';
import { ETHAN } from './ethan.js';
import { LEIA } from './leia.js';
import { LISE } from './lise.js';
import { EARTH_DESIGNS } from './earthSet.js';
import { PHYSICAL_DESIGNS } from './physicalSet.js';
import { THUNDER_DESIGNS } from './thunderSet.js';
import { WATER_DESIGNS } from './waterSet.js';
import { WIND_DESIGNS } from './windSet.js';

/**
 * 專屬造型。鍵值對應角色資料的 look.design。
 *   shoulder  肩寬增量；scale 整體倍率
 *   bones     額外骨骼 [名稱, 父骨骼, 綁定姿勢的世界座標]
 *   flow      飄動骨鏈 { bones, gain, offset, splay, avoid }；avoid 為避開身體的方向 back／front
 *   weapons   { right, left } 建模函式；握把沿 +Z、原點在握把中心
 *   hair、body 建模函式，參數為 MeshKit
 */
export const DESIGNS = Object.freeze({ alder: ALDER, ethan: ETHAN, dorn: DORN, lise: LISE, amy: AMY, leia: LEIA, bruk: BRUK, calo: CALO, delo: DELO, rein: REIN, thorne: THORNE, aina: AINA, evi: EVI, lina: LINA, phil: PHIL, rika: RIKA, vayne: VAYNE, ...WIND_DESIGNS, ...THUNDER_DESIGNS, ...WATER_DESIGNS, ...EARTH_DESIGNS, ...PHYSICAL_DESIGNS });
