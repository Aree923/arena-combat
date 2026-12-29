import { ELEMENTS } from '../elements/elementDefinitions.js';
import { WEAPONS } from '../weapons/weaponDefinitions.js';
import { REGIONS, getStage, parseId } from './stages.js';

/**
 * 關卡效果的資料。戰鬥程式只認得 Modifiers 的 stat，不知道是哪一關；要調整數值或新增關卡設定只改這個檔案。
 *   buffs   對玩家有利：同元素、同武器各一項，加上一項戰鬥增益
 *   debuffs 對玩家不利：該區域的環境壓制；困難起再加上 Boss 武器帶來的壓力
 *   boss    只作用在 Boss 自己的技能（見 bossSkills.js）
 */

/** 各難度的強度，單位為比例。所有關卡的預設值都由這裡來 */
export const STRENGTH = Object.freeze({
  normal: Object.freeze({ match: 0.15, combat: 0.1, region: 0.08, pressure: 0, ward: 0.3 }),
  hard: Object.freeze({ match: 0.2, combat: 0.2, region: 0.15, pressure: 0.05, ward: 0.5 }),
  extreme: Object.freeze({ match: 0.3, combat: 0.3, region: 0.25, pressure: 0.1, ward: 0.6 }),
});

/** 戰鬥增益：六種輪流分配，同一區的相鄰關卡不會相同。value 收到的是 combat 強度 */
const COMBAT_BUFFS = [
  { key: 'normal', icon: 'sword', name: '鋒芒', text: '普攻與重攻擊傷害', make: (v) => ({ stat: 'damage', attack: 'normal', value: v }) },
  { key: 'skill', icon: 'spark', name: '共鳴', text: '技能傷害', make: (v) => ({ stat: 'damage', attack: 'skill', value: v * 1.25 }) },
  { key: 'ultimate', icon: 'star', name: '奧義', text: '大招傷害', make: (v) => ({ stat: 'damage', attack: 'ultimate', value: v * 1.5 }) },
  { key: 'energy', icon: 'charge', name: '湧能', text: '大招充能速度', make: (v) => ({ stat: 'energy', value: v * 1.5 }) },
  { key: 'evade', icon: 'dash', name: '乘隙', text: '成功閃避後 3 秒內的傷害', make: (v) => ({ stat: 'evadeDamage', value: v * 1.5, duration: 3 }) },
  { key: 'milestone', icon: 'heart', name: '戰意回流', text: 'Boss 每損失四分之一 HP，回復自己的 HP', make: (v) => ({ stat: 'milestoneHeal', every: 0.25, value: v / 3 }) },
];

/**
 * 區域環境：每個領域都有自己的壓制方式。
 * instead：會和這個壓制互相抵銷的戰鬥增益，換成哪一種（例如一邊加快大招充能、一邊又減慢，等於沒有）。
 * 新增壓制或增益時要一起檢查；tests/pve/effects.test.js 會逐關確認沒有衝突。
 */
const REGION_DEBUFFS = Object.freeze({
  wind: { icon: 'slow', name: '逆風', text: '移動速度', make: (v) => ({ stat: 'moveSpeed', value: -v * 0.8 }) },
  thunder: { icon: 'dash', name: '靜電', text: '閃避冷卻時間', instead: { evade: 'skill' }, make: (v) => ({ stat: 'dodgeCooldown', value: v }) },
  water: { icon: 'clock', name: '潮壓', text: '技能冷卻時間', instead: { skill: 'evade' }, make: (v) => ({ stat: 'skillCooldown', value: v }) },
  fire: { icon: 'heart', name: '灼熱', text: 'HP 回復量', instead: { milestone: 'ultimate' }, make: (v) => ({ stat: 'healing', value: -v * 2 }) },
  earth: { icon: 'crack', name: '重壓', text: '受到的削韌', make: (v) => ({ stat: 'poiseTaken', value: v }) },
  physical: { icon: 'charge', name: '肅殺', text: '大招充能速度', instead: { energy: 'normal', ultimate: 'milestone' }, make: (v) => ({ stat: 'energy', value: -v }) },
});
/**
 * 武器抗性：部分關卡會大幅減免某一種武器造成的傷害，要換別種武器才好打。
 * 每個領域安排六關（第 1、3、5、7、9、11 關），六種武器各一次；各領域的起點錯開。
 * 不會減免和 Boss 相同的武器，因為那正是該關給予加成的武器。
 */
const WARDS = Object.freeze(Object.fromEntries(REGIONS.flatMap(({ stages }, r) => {
  const weapons = Object.keys(WEAPONS);
  const order = weapons.map((_, i) => weapons[(i * 5 + r) % weapons.length]);
  return assign(stages.filter((s) => s.order % 2 === 1), order);
})));

/** 依序分配；遇到和 Boss 武器相同時往後找第一個可以交換的 */
function assign(stages, weapons) {
  const own = (i) => parseId(stages[i].character).weapon;
  const order = [...weapons];
  for (let i = 0; i < order.length; i++) {
    if (order[i] !== own(i)) continue;
    const j = order.findIndex((w, k) => k !== i && w !== own(i) && order[i] !== own(k));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return stages.map((s, i) => [s.id, order[i]]);
}

/** 這一關減免哪一種武器的傷害；沒有則為 null */
export const wardOf = (stageId) => WARDS[stageId] ?? null;

const PRESSURE = { icon: 'crack', name: '威壓', text: '受到的傷害', make: (v) => ({ stat: 'taken', value: v }) };

/**
 * 個別關卡的特別設定，會取代預設值。例：
 *   fire_axe_male: { extreme: { buffs: [...], debuffs: [...] } }
 */
export const STAGE_OVERRIDES = Object.freeze({});

const effect = (stageId, { icon, name, text, make }, key, value) => Object.freeze({ id: `${stageId}:${key}`, icon, name, text, ...make(value) });

/** @returns {{buffs:object[], debuffs:object[]}} 都作用在玩家身上 */
export function stageEffects(stageId, difficulty) {
  const stage = getStage(stageId);
  const strength = STRENGTH[difficulty];
  if (!stage || !strength) throw new Error(`Unknown stage or difficulty: ${stageId} ${difficulty}`);
  const { element, weapon } = parseId(stage.character);
  const regionIndex = Object.keys(REGION_DEBUFFS).indexOf(stage.region);
  const turn = COMBAT_BUFFS[(stage.order - 1 + regionIndex) % COMBAT_BUFFS.length];
  const swap = REGION_DEBUFFS[stage.region].instead?.[turn.key];
  const ward = wardOf(stageId);
  const combat = swap ? COMBAT_BUFFS.find((b) => b.key === swap) : turn;
  const defaults = {
    buffs: [
      effect(stageId, { icon: element, name: `${ELEMENTS[element].name}之共振`, text: `${ELEMENTS[element].name}元素角色的傷害`, make: (value) => ({ stat: 'damage', element, value }) }, 'element', strength.match),
      effect(stageId, { icon: weapon, name: `${WEAPONS[weapon].name}精通`, text: `使用${WEAPONS[weapon].name}的傷害`, make: (value) => ({ stat: 'damage', weapon, value }) }, 'weapon', strength.match),
      effect(stageId, combat, combat.key, strength.combat),
    ],
    debuffs: [
      effect(stageId, REGION_DEBUFFS[stage.region], 'region', strength.region),
      ...(ward ? [effect(stageId, { icon: ward, name: `${WEAPONS[ward].name}抗性`, text: `使用${WEAPONS[ward].name}造成的傷害`, make: (v) => ({ stat: 'resisted', weapon: ward, value: -v }) }, 'ward', strength.ward)] : []),
      ...(strength.pressure ? [effect(stageId, PRESSURE, 'pressure', strength.pressure)] : []),
    ],
  };
  return { ...defaults, ...STAGE_OVERRIDES[stageId]?.[difficulty] };
}

/** 顯示用的數值，例如 +20%、-15%、7% */
export function formatValue({ stat, value }) {
  const percent = Math.round(value * 1000) / 10;
  if (stat === 'milestoneHeal') return `${percent}%`;
  return `${percent > 0 ? '+' : '−'}${Math.abs(percent)}%`;
}
