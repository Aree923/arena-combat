const element = (id, name, glow, light, role, summary) =>
  Object.freeze({
    id, name, glow, light, role, summary,
  });

/** 元素決定三個技能與特效色。glow 為主色，light 為高光色。 */
export const ELEMENTS = Object.freeze({
  fire: element('fire', '火', 0xff6a24, 0xffe2a0, '爆發', '累積熱能後引爆，燃燒與地面火焰。'),
  wind: element('wind', '風', 0x3fcf9a, 0xe2fff0, '機動', '移動就能累積風壓，速度快、可牽引對手。'),
  thunder: element('thunder', '雷', 0x9a5cff, 0xf1e2ff, '速攻', '命中累積電荷，再一次放電爆發。'),
  water: element('water', '水', 0x2f9bff, 0xdff4ff, '續戰', '以閃避與防禦累積潮汐，減速、護盾與回復。'),
  earth: element('earth', '土', 0xc98a2b, 0xffe9b8, '防禦', '防禦與重擊累積岩晶，減傷並震裂大範圍。'),
  physical: element('physical', '物理', 0xe6e9f2, 0xffffff, '武技', '打滿連段累積戰意，削韌與連續重擊。'),
});

export function getElement(id) {
  const found = ELEMENTS[id];
  if (!found) throw new Error(`Unknown element: ${id}`);
  return found;
}

/** 重型武器使用第二種通用技能，其餘使用第一種 */
const HEAVY_WEAPONS = new Set(['greatsword', 'axe']);

/** 尚未有專屬技能的角色暫用的屬性通用技能 */
export function genericSkills(elementId, weaponId) {
  getElement(elementId);
  return { skill1: `${elementId}_${HEAVY_WEAPONS.has(weaponId) ? 2 : 1}`, ultimate: `${elementId}_3` };
}

/**
 * 屬性資源的累積規則（每次事件的獲得量；move 為全速移動每秒）。
 * combo 為打完整套連段的額外獎勵。
 */
export const RESOURCE_RULES = Object.freeze({
  fire: Object.freeze({ name: '熱能', basic: 5, combo: 8, skill: 8, heavy: 8 }),
  wind: Object.freeze({ name: '風壓', basic: 4, combo: 8, skill: 6, heavy: 6, move: 4 }),
  thunder: Object.freeze({ name: '電荷', basic: 7, combo: 4, skill: 10, heavy: 8 }),
  water: Object.freeze({ name: '潮汐', basic: 5, combo: 4, skill: 8, heavy: 6, evade: 10, block: 10 }),
  earth: Object.freeze({ name: '岩晶', basic: 2, skill: 10, heavy: 16, block: 18, hurt: 3 }),
  physical: Object.freeze({ name: '戰意', basic: 4, combo: 12, skill: 6, heavy: 12, evade: 14 }),
});

/** 滿蓄力重攻擊消耗資源觸發的屬性爆發 */
export const BURST_COST = 50;
export const BURSTS = Object.freeze({
  fire: Object.freeze({ name: '爆炎', multiplier: 1.35, status: 'burn' }),
  wind: Object.freeze({ name: '疾風', multiplier: 1.15, buffs: ['haste'], refreshDodge: true }),
  thunder: Object.freeze({ name: '放電', multiplier: 1.5, status: 'shock' }),
  water: Object.freeze({ name: '湧泉', multiplier: 1.1, status: 'soaked', buffs: ['regen', 'shield'] }),
  earth: Object.freeze({ name: '岩鎧', multiplier: 1.1, poiseScale: 1.4, buffs: ['guard'] }),
  physical: Object.freeze({ name: '破勢', multiplier: 1.25, poiseScale: 2 }),
});
