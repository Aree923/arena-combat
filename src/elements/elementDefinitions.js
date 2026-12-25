const element = (id, name, glow, light, role, summary) =>
  Object.freeze({
    id, name, glow, light, role, summary,
  });

/** 元素決定三個技能與特效色。glow 為主色，light 為高光色。 */
export const ELEMENTS = Object.freeze({
  fire: element('fire', '火', 0xff6a24, 0xffe2a0, '爆發', '累積熱能後引爆，燃燒與地面火焰。'),
  wind: element('wind', '風', 0x3fcf9a, 0xe2fff0, '機動', '移動就能累積風壓，速度快、可牽引對手。'),
  thunder: element('thunder', '雷', 0x9a5cff, 0xf1e2ff, '速攻', '命中累積電荷，再一次放電爆發。'),
  water: element('water', '水', 0x2f9bff, 0xdff4ff, '續戰', '以閃避累積潮汐，減速、漩渦與回復。'),
  earth: element('earth', '土', 0xc98a2b, 0xffe9b8, '控場', '重擊累積岩晶，禁錮對手並震裂大範圍。'),
  physical: element('physical', '物理', 0xe6e9f2, 0xffffff, '武技', '打滿連段累積戰意，削韌與連續重擊。'),
});

export function getElement(id) {
  const found = ELEMENTS[id];
  if (!found) throw new Error(`Unknown element: ${id}`);
  return found;
}

/** 尚未有專屬技能的角色使用的屬性技能組：三個機制不同的技能 */
export function genericSkills(elementId) {
  getElement(elementId);
  return { skill1: `${elementId}_1`, skill2: `${elementId}_2`, ultimate: `${elementId}_3` };
}

/** 屬性的閃避特色（覆寫 DODGE 基準值） */
export const ELEMENT_DODGE = Object.freeze({
  fire: Object.freeze({ name: '焰步', evadeResource: 10 }),
  wind: Object.freeze({ name: '乘風', distance: 5.4, duration: 0.46, invulnerableTo: 0.32, cooldown: 0.85 }),
  thunder: Object.freeze({ name: '電閃', distance: 4.6, duration: 0.28, invulnerableTo: 0.22, cooldown: 0.8 }),
  water: Object.freeze({ name: '流步', distance: 3.8, duration: 0.5, invulnerableTo: 0.38, cooldown: 1 }),
  earth: Object.freeze({ name: '踏岩', distance: 3.7, duration: 0.36, invulnerableTo: 0.28, cooldown: 0.75 }),
  physical: Object.freeze({ name: '殘影', distance: 4, duration: 0.38, counterWindow: 2.1 }),
});

/**
 * 屬性資源的累積規則（每次事件的獲得量；move 為全速移動每秒）。
 * combo 為打完整套連段的額外獎勵。
 */
export const RESOURCE_RULES = Object.freeze({
  fire: Object.freeze({ name: '熱能', basic: 5, combo: 8, skill: 8, heavy: 8 }),
  wind: Object.freeze({ name: '風壓', basic: 4, combo: 8, skill: 6, heavy: 6, move: 4 }),
  thunder: Object.freeze({ name: '電荷', basic: 7, combo: 4, skill: 10, heavy: 8 }),
  water: Object.freeze({ name: '潮汐', basic: 5, combo: 4, skill: 8, heavy: 6, evade: 14 }),
  earth: Object.freeze({ name: '岩晶', basic: 3, combo: 6, skill: 10, heavy: 18, hurt: 5 }),
  physical: Object.freeze({ name: '戰意', basic: 4, combo: 12, skill: 6, heavy: 12, evade: 14 }),
});

/** 滿蓄力重攻擊消耗資源觸發的屬性爆發 */
export const BURST_COST = 50;
export const BURSTS = Object.freeze({
  fire: Object.freeze({ name: '爆炎', multiplier: 1.35, status: 'burn' }),
  wind: Object.freeze({ name: '疾風', multiplier: 1.15, buffs: ['haste'], refreshDodge: true }),
  thunder: Object.freeze({ name: '放電', multiplier: 1.5, status: 'shock' }),
  water: Object.freeze({ name: '湧泉', multiplier: 1.1, status: 'soaked', buffs: ['regen'] }),
  earth: Object.freeze({ name: '裂地', multiplier: 1.2, poiseScale: 1.5, status: 'rooted' }),
  physical: Object.freeze({ name: '破勢', multiplier: 1.25, poiseScale: 2 }),
});
