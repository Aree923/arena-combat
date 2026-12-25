import { SWING } from '../weapons/weaponDefinitions.js';

/** 命中方式。每一種在 CombatSystem 有各自的判定。 */
export const HIT_KIND = Object.freeze({
  MELEE: 'melee', // 身前扇形
  AREA: 'area', // 以自身為中心
  PROJECTILE: 'projectile',
  STRIKE: 'strike', // 延遲落下的定點打擊
  SELF: 'self', // 強化自身，不直接造成傷害
});

/**
 * 技能定義。沿用攻擊的三階段時間，因此與動畫、判定同步的方式完全相同。
 *   ai           AI 考慮使用的距離範圍 [最近, 最遠]
 *   cooldown / energyCost  使用條件
 *   dash         有效時間內的突進距離
 *   waves        重複放出投射物或打擊的次數與間隔；每次重新瞄準
 *   multiHit     有效時間內的重複命中次數與間隔；growth 為範圍技能每一段增加的半徑
 *   early        最後一次之前的覆寫：若提早擊退，恢復保護會讓後面的段數失效
 *                多段大招的總時間短於閃避冷卻，因此一次閃避躲不掉全部
 *   strike       落點（target 目標腳下 / forward 往前推進 / self 沿途落下）、延遲與半徑；skill 指定另一筆命中資料；lead 依目標移動方向預判的比例；follow 落下前追蹤目標的速度
 *   zone         持續區域；pull 為每秒牽引距離；follow 為追蹤目標的速度（低於跑速，可以甩開）；eruption / finale 為每次跳動與結束時引爆的技能；status 為跳動時附加的狀態
 *   buffs        施放時給自己的狀態
 *   spend        施放時消耗屬性資源：max 上限、damage 滿額時的傷害加成、buffDuration 滿額時的增益延長秒數
 *   derived      由被動或區域衍生，不產生資源
 *   sound        音效：cast 起手、impact 生效、pitch 音高倍率（見 soundDefinitions）
 *   fx           特效覆寫：density 粒子密度、color / light 顏色
 *   armor        前搖與有效時間內受擊不會中斷（仍會受傷）
 *   status       命中附加的狀態
 */
const SOUND_PITCH = { skill1: 1, skill2: 0.84, ultimate: 0.66 };

const skill = (slot, o) => Object.freeze({
  // 每個技能都有自己的音效設定；可在技能資料中覆寫，專屬技能以 family 指定屬性
  sound: Object.freeze({ cast: `${o.family ?? o.id.split('_')[0]}_cast`, impact: `${o.family ?? o.id.split('_')[0]}_impact`, pitch: SOUND_PITCH[slot] }),
  slot, animation: o.id, chainAfter: null, height: 1.9, reaction: 'heavy', knockback: 4, poise: 25, lunge: 0,
  dodgeable: true, energyGain: slot === 'ultimate' ? 0 : 10,
  ...(slot === 'ultimate' && { energyCost: 100, cooldown: 1, armor: true }),
  ...o,
});
const { MELEE, AREA, PROJECTILE, STRIKE, SELF } = HIT_KIND;
const wave = (o) => Object.freeze({ style: 'wave', thickness: 0.5, range: 20, spawnDistance: 0.9, ...o });

const FIRE = [
  skill('skill1', { id: 'fire_1', name: '焰突', pose: 'dash', kind: MELEE, swing: SWING.THRUST, multiplier: 1.4, windup: 0.24, active: 0.22, recovery: 0.36, range: 2.2, arc: 2.0, dash: 5, cooldown: 7, status: 'burn', ai: [3, 6] }),
  skill('skill2', { id: 'fire_2', name: '熾環', pose: 'ground', kind: AREA, multiplier: 1.15, windup: 0.52, active: 0.1, recovery: 0.42, radius: 3.4, height: 0.9, reaction: 'knockback', knockback: 9, poise: 35, cooldown: 12, status: 'burn', ai: [0, 2.8], zone: { duration: 4, interval: 0.5, damage: 14, height: 0.8 } }),
  skill('ultimate', { id: 'fire_3', name: '緋焰天墜', pose: 'waves', kind: PROJECTILE, multiplier: 1.46, windup: 0.85, active: 0.9, recovery: 0.55, range: 20, height: 2.4, reaction: 'knockback', knockback: 14, poise: 60, status: 'burn', steerActive: true, ai: [1.5, 9],
    waves: { count: 3, interval: 0.3 }, early: { reaction: 'heavy', knockback: 3, poise: 15 },
    projectile: wave({ speed: 17, turnRate: 1.4, halfWidth: 2.2 }) }),
];

const WIND = [
  skill('skill1', { id: 'wind_1', name: '裂空', pose: 'cast', kind: PROJECTILE, multiplier: 0.71, windup: 0.22, active: 0.26, recovery: 0.34, range: 14, height: 1.7, reaction: 'heavy', knockback: 5, poise: 14, steerActive: true, cooldown: 6, ai: [2.5, 10],
    waves: { count: 2, interval: 0.2 }, early: { reaction: 'light', knockback: 1, poise: 8 },
    projectile: wave({ style: 'blade', speed: 21, halfWidth: 1.0, range: 14 }) }),
  skill('skill2', { id: 'wind_2', name: '御風', pose: 'self', kind: AREA, multiplier: 0.65, windup: 0.26, active: 0.1, recovery: 0.22, radius: 2.8, height: 1.9, reaction: 'knockback', knockback: 12, poise: 15, cooldown: 12, buffs: ['haste'], refreshDodge: true, ai: [0, 3.2] }),
  skill('ultimate', { id: 'wind_3', name: '颶風之眼', pose: 'waves1', kind: STRIKE, multiplier: 2.77, windup: 0.7, active: 0.15, recovery: 0.5, height: 2.2, reaction: 'knockback', knockback: 13, poise: 60, ai: [0, 10],
    strike: { place: 'target', delay: 2.6, radius: 3.6, follow: 3 },
    zone: { place: 'target', radius: 4.6, duration: 2.6, interval: 0.3, damage: 25, height: 2.2, pull: 4.4, follow: 3 } }),
];

const THUNDER = [
  skill('skill1', { id: 'thunder_1', name: '雷閃', pose: 'dash', kind: MELEE, swing: SWING.THRUST, multiplier: 1.34, windup: 0.16, active: 0.2, recovery: 0.36, range: 2.0, arc: 2.0, dash: 6.6, cooldown: 6.5, status: 'shock', ai: [3, 7.5] }),
  skill('skill2', { id: 'thunder_2', name: '落雷', pose: 'cast', kind: STRIKE, multiplier: 1.46, windup: 0.3, active: 0.08, recovery: 0.34, height: 3, poise: 30, cooldown: 10, status: 'shock', ai: [1.5, 11], strike: { place: 'target', delay: 0.42, radius: 1.8 } }),
  skill('ultimate', { id: 'thunder_3', name: '紫電連鎖', pose: 'waves1', kind: STRIKE, multiplier: 0.96, windup: 0.75, active: 1.35, recovery: 0.5, height: 3, reaction: 'knockback', knockback: 11, poise: 40, status: 'shock', ai: [0, 12],
    waves: { count: 5, interval: 0.3 }, early: { reaction: 'heavy', knockback: 1.5, poise: 12 }, strike: { place: 'target', delay: 0.36, radius: 2.2, lead: 0.8 } }),
];

const WATER = [
  skill('skill1', { id: 'water_1', name: '流彈', pose: 'cast', kind: PROJECTILE, multiplier: 1.21, windup: 0.3, active: 0.1, recovery: 0.36, range: 15, height: 1.7, status: 'soaked', cooldown: 6.5, ai: [2, 10], projectile: wave({ style: 'orb', speed: 13, turnRate: 1.3, halfWidth: 0.7, range: 15 }) }),
  skill('skill2', { id: 'water_2', name: '漩流', pose: 'cast', kind: SELF, windup: 0.34, active: 0.1, recovery: 0.32, cooldown: 13, buffs: ['regen'], ai: [1, 9], zone: { place: 'target', radius: 3, duration: 3, interval: 0.5, damage: 22, height: 1.9, pull: 2.4, status: 'soaked' } }),
  skill('ultimate', { id: 'water_3', name: '滄海雙潮', pose: 'waves', kind: PROJECTILE, multiplier: 1.9, windup: 0.85, active: 0.6, recovery: 0.55, height: 2.4, range: 20, reaction: 'knockback', knockback: 14, poise: 45, status: 'soaked', steerActive: true, ai: [1.5, 9],
    waves: { count: 2, interval: 0.5 }, early: { reaction: 'heavy', knockback: 3, poise: 25 }, projectile: wave({ speed: 13, turnRate: 0.7, halfWidth: 3.0 }) }),
];

const EARTH = [
  skill('skill1', { id: 'earth_1', name: '岩突', pose: 'ground', kind: STRIKE, multiplier: 2.2, windup: 0.26, active: 0.36, recovery: 0.36, height: 1.1, poise: 35, reaction: 'heavy', cooldown: 7, ai: [1.5, 7],
    waves: { count: 4, interval: 0.1 }, shareHits: true, strike: { place: 'forward', spacing: 1.8, delay: 0.12, radius: 1.3 } }),
  skill('skill2', { id: 'earth_2', name: '地縛', pose: 'cast', kind: STRIKE, multiplier: 1.5, windup: 0.34, active: 0.1, recovery: 0.36, height: 0.9, poise: 40, reaction: 'light', knockback: 0.5, cooldown: 11, status: 'rooted', ai: [1.5, 10], strike: { place: 'target', delay: 0.5, radius: 2.1 } }),
  skill('ultimate', { id: 'earth_3', name: '大地崩裂', pose: 'slam', kind: AREA, multiplier: 1.9, windup: 0.85, active: 0.86, recovery: 0.6, radius: 6, height: 0.9, reaction: 'knockback', knockback: 13, poise: 60, ai: [0, 5.5],
    multiHit: { count: 3, interval: 0.4, growth: 2.5 }, early: { multiplier: 1.31, reaction: 'heavy', knockback: 0.5, poise: 30 } }),
];

const PHYSICAL = [
  skill('skill1', { id: 'physical_1', name: '破陣', pose: 'dash', kind: MELEE, swing: SWING.THRUST, multiplier: 2.15, windup: 0.24, active: 0.2, recovery: 0.4, range: 2.3, arc: 2.0, dash: 4.4, poise: 45, knockback: 6, cooldown: 7, ai: [2.6, 5.4] }),
  skill('skill2', { id: 'physical_2', name: '旋刃', pose: 'spin', kind: AREA, multiplier: 0.84, windup: 0.26, active: 0.6, recovery: 0.36, radius: 2.7, height: 1.9, reaction: 'knockback', knockback: 9, poise: 20, cooldown: 11, ai: [0, 2.6],
    multiHit: { count: 3, interval: 0.2 }, early: { reaction: 'heavy', knockback: 0.5, poise: 14 } }),
  skill('ultimate', { id: 'physical_3', name: '無雙', pose: 'flurry', kind: MELEE, swing: SWING.THRUST, multiplier: 0.96, windup: 0.6, active: 1.2, recovery: 0.55, range: 3.8, arc: 2.8, height: 2.2, dash: 9, reaction: 'knockback', knockback: 14, poise: 45, steerActive: true, ai: [0, 4.6],
    multiHit: { count: 6, interval: 0.2 }, early: { reaction: 'heavy', knockback: 1.5, poise: 12 } }),
];

/** 專屬技能：19 焰心・阿爾 */
const EMBER = [
  skill('skill1', { family: 'fire', id: 'ember_edge', name: '焰心附刃', pose: 'self', sound: { cast: 'ember_ignite', impact: 'fire_impact', pitch: 1.15 }, fx: { density: 1.4 }, kind: AREA, multiplier: 0.6, windup: 0.22, active: 0.1, recovery: 0.2, radius: 2.4, height: 1.9, reaction: 'light', knockback: 3, poise: 12, cooldown: 11, status: 'burn', ai: [0, 4], buffs: ['ember_edge'], spend: { max: 60, buffDuration: 4 } }),
  skill('skill2', { family: 'fire', id: 'ember_rush', name: '焰影突襲', pose: 'dash', sound: { cast: 'ember_dash', impact: 'fire_impact', pitch: 0.95 }, fx: { density: 2.2, light: 0xfff0b0 }, kind: MELEE, swing: SWING.THRUST, multiplier: 1.25, windup: 0.2, active: 0.24, recovery: 0.34, range: 2.1, arc: 2.0, reaction: 'heavy', knockback: 2, poise: 24, dash: 5.6, cooldown: 9.5, ai: [2.2, 6.6],
    waves: { count: 4, interval: 0.075 }, strike: { place: 'self', skill: 'ember_trail' } }),
  skill('ultimate', { family: 'fire', id: 'blazing_domain', name: '烈焰領域', pose: 'ground', sound: { cast: 'ember_domain', impact: 'fire_impact', pitch: 0.7 }, fx: { density: 2.6 }, kind: AREA, multiplier: 0.8, windup: 0.8, active: 0.12, recovery: 0.5, radius: 3, height: 1.9, reaction: 'heavy', knockback: 1, poise: 25, status: 'burn', ai: [0, 4.2],
    spend: { max: 100, damage: 0.4 },
    zone: { place: 'target', follow: 4, radius: 5.2, duration: 4.2, interval: 0.7, damage: 6, height: 0.8, eruption: 'domain_eruption', finale: 'domain_finale' } }),
  skill('skill2', { family: 'fire', id: 'ember_trail', name: '焰影', pose: 'dash', kind: STRIKE, derived: true, multiplier: 0.24, windup: 0, active: 0, recovery: 0, height: 1.9, reaction: 'light', knockback: 1, poise: 6, energyGain: 1, status: 'burn', strike: { delay: 0.55, radius: 1.35 }, ai: [0, 0] }),
  skill('skill2', { family: 'fire', id: 'ember_step', name: '焰步', pose: 'self', kind: SELF, derived: true, windup: 0, active: 0, recovery: 0, ai: [0, 0], zone: { radius: 1.2, duration: 1.6, interval: 0.4, damage: 8, height: 0.8, status: 'burn' } }),
  // 衍生打擊：由領域與被動產生，不可直接施放
  skill('ultimate', { family: 'fire', id: 'domain_eruption', name: '引爆', pose: 'ground', kind: STRIKE, derived: true, multiplier: 0.28, windup: 0, active: 0, recovery: 0, height: 1.9, reaction: 'flinch', knockback: 0.5, poise: 4, status: 'burn', strike: { delay: 0.5, radius: 1.7, lead: 0.8 }, ai: [0, 0] }),
  skill('ultimate', { family: 'fire', id: 'domain_finale', name: '終焰', pose: 'ground', kind: STRIKE, derived: true, multiplier: 1.2, windup: 0, active: 0, recovery: 0, height: 2.4, reaction: 'knockback', knockback: 12, poise: 45, status: 'burn', strike: { delay: 0.7, radius: 2.8, lead: 0.6 }, ai: [0, 0] }),
  skill('skill1', { family: 'fire', id: 'ember_burst', name: '爆炎', pose: 'ground', kind: STRIKE, derived: true, multiplier: 0.7, windup: 0, active: 0, recovery: 0, height: 1.9, reaction: 'heavy', knockback: 2, poise: 20, energyGain: 4, status: 'burn', strike: { delay: 0.12, radius: 1.6 }, ai: [0, 0] }),
];

export const SKILLS = Object.freeze(
  Object.fromEntries([FIRE, WIND, THUNDER, WATER, EARTH, PHYSICAL, EMBER].flat().map((s) => [s.id, s])),
);
