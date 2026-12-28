import { CHARACTER_DATABASE } from '../characters/characterDatabase.js';
import { ELEMENTS } from '../elements/elementDefinitions.js';

/**
 * 試煉的關卡資料。關卡由角色資料庫自動推導，角色與 Boss 是同一份資料：
 * 關卡 ID 就是角色 ID，解鎖的也就是同一名角色。
 */

/** 永久開放的基礎角色：每種元素一名，剛好涵蓋六種武器、三男三女 */
export const BASE_CHARACTERS = Object.freeze(['wind_daggers_female', 'thunder_bow_male', 'water_pistol_female', 'fire_sword_male', 'earth_greatsword_male', 'physical_axe_female']);

const REGION_INFO = [
  ['wind', '風之領域', '浮島之間沒有路，只有風願意載你。'],
  ['thunder', '雷之領域', '雷雲從不散去，每一次閃光都有人在看。'],
  ['water', '水之領域', '湖面平靜得像鏡子，直到有人踏進來。'],
  ['fire', '火之領域', '焰色照亮的不是出口，是下一名對手。'],
  ['earth', '土之領域', '山不會讓路，守山的人也不會。'],
  ['physical', '物理領域', '沒有元素，只有千錘百鍊的武藝。'],
];

export const isBase = (characterId) => BASE_CHARACTERS.includes(characterId);
export const parseId = (id) => { const [element, weapon, gender] = id.split('_'); return { element, weapon, gender }; };

/** @type {Readonly<Record<string, {id:string, region:string, order:number, character:string}>>} */
export const STAGES = Object.freeze(Object.fromEntries(REGION_INFO.flatMap(([region]) =>
  Object.values(CHARACTER_DATABASE)
    .filter(({ id }) => parseId(id).element === region && !isBase(id))
    .sort((a, b) => a.number - b.number)
    .map(({ id }, i) => [id, Object.freeze({ id, region, order: i + 1, character: id })]))));

export const REGIONS = Object.freeze(REGION_INFO.map(([id, name, tagline]) => Object.freeze({
  id, name, tagline, element: ELEMENTS[id],
  base: BASE_CHARACTERS.find((c) => parseId(c).element === id),
  stages: Object.freeze(Object.values(STAGES).filter((s) => s.region === id)),
})));

/** 打贏這些難度才會取得角色；普通難度只留下通關紀錄 */
export const UNLOCK_DIFFICULTIES = Object.freeze(['hard', 'extreme']);
export const grantsCharacter = (difficulty) => UNLOCK_DIFFICULTIES.includes(difficulty);

export const getStage = (id) => (Object.hasOwn(STAGES, id) ? STAGES[id] : null);
export const isCharacter = (id) => Object.hasOwn(CHARACTER_DATABASE, id);
export const TOTAL_CHARACTERS = Object.keys(CHARACTER_DATABASE).length;
