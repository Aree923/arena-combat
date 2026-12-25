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
 *   strike       落點（target 目標腳下 / forward 往前推進 / self 沿途落下）、延遲與半徑；skill 指定另一筆命中資料；lead 依目標移動方向預判的比例；follow 落下前追蹤目標的速度；growth 每一波增加的半徑；zone 落下後留下的區域；phantom 由殘影揮出
 *   zone         持續區域；pull 為每秒牽引距離；follow 為追蹤目標的速度（低於跑速，可以甩開）；eruption / finale 為每次跳動與結束時引爆的技能；status 為跳動時附加的狀態
 *                hidden 不顯示地面圖案；cage 為石柱牢籠，只能用閃避離開
 *   blink        生效瞬間移動到目標身後；behind 為落點與目標的距離
 *   wants        AI 會等目標身上的狀態疊到指定層數再使用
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
  skill('skill1', { family: 'fire', id: 'ember_edge', name: '焰心附刃', summary: '普攻附火增傷，熱能越多越久', pose: 'self', sound: { cast: 'ember_ignite', impact: 'fire_impact', pitch: 1.15 }, fx: { density: 1.4 }, kind: AREA, multiplier: 0.6, windup: 0.22, active: 0.1, recovery: 0.2, radius: 2.4, height: 1.9, reaction: 'light', knockback: 3, poise: 12, cooldown: 11, status: 'burn', ai: [0, 4], buffs: ['ember_edge'], spend: { max: 60, buffDuration: 4 } }),
  skill('skill2', { family: 'fire', id: 'ember_rush', name: '焰影突襲', summary: '突進切入，沿路火焰隨後引爆', pose: 'dash', sound: { cast: 'ember_dash', impact: 'fire_impact', pitch: 0.95 }, fx: { density: 2.2, light: 0xfff0b0 }, kind: MELEE, swing: SWING.THRUST, multiplier: 1.25, windup: 0.2, active: 0.24, recovery: 0.34, range: 2.1, arc: 2.0, reaction: 'heavy', knockback: 2, poise: 24, dash: 5.6, cooldown: 9.5, ai: [2.2, 6.6],
    waves: { count: 4, interval: 0.075 }, strike: { place: 'self', skill: 'ember_trail' } }),
  skill('ultimate', { family: 'fire', id: 'blazing_domain', name: '烈焰領域', summary: '追人的火場，腳下連續引爆', pose: 'ground', sound: { cast: 'ember_domain', impact: 'fire_impact', pitch: 0.7 }, fx: { density: 2.6 }, kind: AREA, multiplier: 0.8, windup: 0.8, active: 0.12, recovery: 0.5, radius: 3, height: 1.9, reaction: 'heavy', knockback: 1, poise: 25, status: 'burn', ai: [0, 4.2],
    spend: { max: 100, damage: 0.4 },
    zone: { place: 'target', follow: 4, radius: 5.2, duration: 4.2, interval: 0.7, damage: 6, height: 0.8, eruption: 'domain_eruption', finale: 'domain_finale' } }),
  skill('skill2', { family: 'fire', id: 'ember_trail', name: '焰影', pose: 'dash', kind: STRIKE, derived: true, multiplier: 0.24, windup: 0, active: 0, recovery: 0, height: 1.9, reaction: 'light', knockback: 1, poise: 6, energyGain: 1, status: 'burn', strike: { delay: 0.55, radius: 1.35 }, ai: [0, 0] }),
  skill('skill2', { family: 'fire', id: 'ember_step', name: '焰步', pose: 'self', kind: SELF, derived: true, windup: 0, active: 0, recovery: 0, ai: [0, 0], zone: { radius: 1.2, duration: 1.6, interval: 0.4, damage: 8, height: 0.8, status: 'burn' } }),
  // 衍生打擊：由領域與被動產生，不可直接施放
  skill('ultimate', { family: 'fire', id: 'domain_eruption', name: '引爆', pose: 'ground', kind: STRIKE, derived: true, multiplier: 0.28, windup: 0, active: 0, recovery: 0, height: 1.9, reaction: 'flinch', knockback: 0.5, poise: 4, status: 'burn', strike: { delay: 0.5, radius: 1.7, lead: 0.8 }, ai: [0, 0] }),
  skill('ultimate', { family: 'fire', id: 'domain_finale', name: '終焰', pose: 'ground', kind: STRIKE, derived: true, multiplier: 1.2, windup: 0, active: 0, recovery: 0, height: 2.4, reaction: 'knockback', knockback: 12, poise: 45, status: 'burn', strike: { delay: 0.7, radius: 2.8, lead: 0.6 }, ai: [0, 0] }),
  skill('skill1', { family: 'fire', id: 'ember_burst', name: '爆炎', pose: 'ground', kind: STRIKE, derived: true, multiplier: 0.7, windup: 0, active: 0, recovery: 0, height: 1.9, reaction: 'heavy', knockback: 2, poise: 20, energyGain: 4, status: 'burn', strike: { delay: 0.12, radius: 1.6 }, ai: [0, 0] }),
];

const arrow = (o) => Object.freeze({ style: 'arrow', thickness: 0.3, spawnDistance: 0.7, halfWidth: 0.2, speed: 32, range: 20, ...o });

/** 專屬技能：08 雷羽・伊森 */
const FEATHER = [
  skill('skill1', { family: 'thunder', id: 'ethan_chain', name: '傳雷箭', summary: '消耗雷印，每層多一次傳導', animation: 'bow1', sound: { cast: 'feather_draw', impact: 'thunder_impact', pitch: 1.2 }, kind: PROJECTILE, multiplier: 0.9, windup: 0.3, active: 0.06, recovery: 0.36, range: 20, height: 1.8, reaction: 'light', knockback: 2, poise: 16, cooldown: 8, status: 'shock', ai: [2, 12], wants: { status: 'thunder_mark', stacks: 2 },
    projectile: arrow({ halfWidth: 0.3 }) }),
  skill('skill2', { family: 'thunder', id: 'ethan_leap', name: '羽躍', summary: '後躍並射三箭，原地留下雷陣', animation: 'bow1', sound: { cast: 'feather_leap', impact: 'thunder_cast', pitch: 1 }, kind: PROJECTILE, multiplier: 0.3, windup: 0.12, active: 0.26, recovery: 0.24, range: 12, height: 1.8, reaction: 'flinch', knockback: 1.5, poise: 8, cooldown: 11, dash: -5, energyGain: 4, ai: [0, 4.2],
    waves: { count: 3, interval: 0.07 }, projectile: arrow({ range: 12, spread: [-0.16, 0, 0.16] }),
    zone: { radius: 2, duration: 2.6, interval: 0.5, damage: 12, height: 0.9, status: 'shock' } }),
  skill('ultimate', { family: 'thunder', id: 'ethan_storm', name: '追獵雷雲', summary: '雷雲追著對手連續落雷', pose: 'waves1', sound: { cast: 'feather_storm', impact: 'thunder_cast', pitch: 0.6 }, fx: { zone: 'cloud' }, kind: SELF, multiplier: 1, windup: 0.75, active: 0.12, recovery: 0.5, ai: [0, 13],
    zone: { place: 'target', follow: 4.6, radius: 3.6, duration: 4.4, interval: 0.55, height: 3, eruption: 'ethan_bolt', finale: 'ethan_judgement' } }),
  skill('ultimate', { family: 'thunder', id: 'ethan_bolt', name: '落羽雷', pose: 'cast', kind: STRIKE, derived: true, multiplier: 0.34, windup: 0, active: 0, recovery: 0, height: 3, reaction: 'flinch', knockback: 0.5, poise: 5, strike: { delay: 0.45, radius: 1.7, lead: 0.85 }, ai: [0, 0] }),
  skill('ultimate', { family: 'thunder', id: 'ethan_judgement', name: '雷羽審判', pose: 'cast', kind: STRIKE, derived: true, multiplier: 1.15, windup: 0, active: 0, recovery: 0, height: 3, reaction: 'knockback', knockback: 10, poise: 45, status: 'shock', strike: { delay: 0.6, radius: 2.6, lead: 0.6 }, ai: [0, 0] }),
  skill('skill1', { family: 'thunder', id: 'ethan_arc', name: '傳導', pose: 'cast', kind: STRIKE, derived: true, multiplier: 0.4, windup: 0, active: 0, recovery: 0, height: 3, reaction: 'light', knockback: 1, poise: 12, energyGain: 2, strike: { delay: 0.2, radius: 1.4 }, ai: [0, 0] }),
];

/** 專屬技能：27 山嶽・多恩 */
const MOUNTAIN = [
  skill('skill1', { family: 'earth', id: 'dorn_pillars', name: '石柱牢籠', summary: '石柱圍困對手，只能閃避穿出', pose: 'ground', sound: { cast: 'mountain_raise', impact: 'earth_impact', pitch: 1.1 }, kind: STRIKE, multiplier: 1.2, windup: 0.32, active: 0.1, recovery: 0.36, height: 1.2, reaction: 'light', knockback: 0.5, poise: 30, cooldown: 12, ai: [1.5, 9],
    strike: { place: 'target', delay: 0.5, radius: 2.4, zone: 'dorn_cage' } }),
  skill('skill2', { family: 'earth', id: 'dorn_charge', name: '負岳突進', summary: '受擊不中斷的衝撞，擊退對手', pose: 'dash', sound: { cast: 'mountain_charge', impact: 'earth_impact', pitch: 0.9 }, fx: { density: 1.8 }, kind: MELEE, swing: SWING.THRUST, multiplier: 2.1, windup: 0.36, active: 0.34, recovery: 0.46, range: 2.4, arc: 2.0, reaction: 'knockback', knockback: 11, poise: 55, dash: 6.4, armor: true, cooldown: 9.5, ai: [2.4, 7.4] }),
  skill('ultimate', { family: 'earth', id: 'dorn_colossus', name: '擎天群岳', summary: '四根岩柱接連拔起，最後山崩', pose: 'waves1', sound: { cast: 'mountain_wrath', impact: 'earth_cast', pitch: 0.7 }, fx: { pillar: 1 }, kind: STRIKE, multiplier: 0.8, windup: 0.8, active: 0.86, recovery: 0.55, height: 2.6, reaction: 'heavy', knockback: 0.5, poise: 30, ai: [0, 10],
    waves: { count: 4, interval: 0.25 }, strike: { place: 'target', delay: 0.5, radius: 2.6, lead: 0.85 },
    zone: { place: 'target', follow: 4, radius: 9, duration: 1.15, interval: 9, height: 0.9, hidden: true, finale: 'dorn_quake' } }),
  skill('ultimate', { family: 'earth', id: 'dorn_quake', name: '山崩', pose: 'slam', kind: STRIKE, derived: true, multiplier: 1.5, windup: 0, active: 0, recovery: 0, height: 0.9, reaction: 'knockback', knockback: 13, poise: 60, strike: { delay: 0.5, radius: 6, lead: 0.7 }, ai: [0, 0] }),
  skill('skill1', { family: 'earth', id: 'dorn_cage', name: '石柱', pose: 'ground', kind: SELF, derived: true, windup: 0, active: 0, recovery: 0, ai: [0, 0], zone: { radius: 2.6, duration: 2.8, interval: 0.7, damage: 10, height: 1.9, cage: true, hidden: true } }),
  skill('skill2', { family: 'earth', id: 'dorn_shock', name: '餘震', pose: 'slam', kind: STRIKE, derived: true, multiplier: 0.6, windup: 0, active: 0, recovery: 0, height: 0.9, reaction: 'heavy', knockback: 2, poise: 18, energyGain: 2, strike: { delay: 0.16, radius: 1.3 }, ai: [0, 0] }),
  skill('skill2', { family: 'earth', id: 'dorn_step', name: '踏岩', pose: 'slam', kind: STRIKE, derived: true, multiplier: 0.35, windup: 0, active: 0, recovery: 0, height: 0.9, reaction: 'light', knockback: 2, poise: 15, energyGain: 1, strike: { delay: 0.3, radius: 1.5 }, ai: [0, 0] }),
];

/** 專屬技能：40 幻風・莉絲。phantom 打擊由看得見的殘影揮出 */
const MIRAGE = [
  skill('skill1', { family: 'wind', id: 'lise_twins', name: '雙影隨行', summary: '兩道分身跟著對手連續攻擊', pose: 'self', sound: { cast: 'mirage_call', impact: 'wind_cast', pitch: 1.2 }, kind: SELF, multiplier: 1, windup: 0.2, active: 0.08, recovery: 0.16, cooldown: 11, ai: [0, 5],
    zone: { place: 'target', follow: 5, radius: 5, duration: 2.6, interval: 0.32, height: 2, hidden: true, eruption: 'lise_twin' } }),
  skill('skill2', { family: 'wind', id: 'lise_blink', name: '穿風', summary: '瞬移到對手背後一擊', pose: 'dash', sound: { cast: 'mirage_blink', impact: 'wind_impact', pitch: 1.3 }, kind: STRIKE, multiplier: 1.5, windup: 0.26, active: 0.1, recovery: 0.28, height: 1.9, reaction: 'heavy', knockback: 1.5, poise: 24, cooldown: 7.5, ai: [1.8, 7.5],
    blink: { distance: 7, behind: 1.3 }, strike: { place: 'target', delay: 0.16, radius: 1.6 } }),
  skill('ultimate', { family: 'wind', id: 'lise_myriad', name: '千影亂舞', summary: '九道殘影圍攻同一處', pose: 'waves', sound: { cast: 'mirage_myriad', impact: 'wind_impact', pitch: 0.8 }, fx: { density: 1.6 }, kind: STRIKE, multiplier: 1.1, windup: 0.7, active: 0.9, recovery: 0.4, height: 2.2, reaction: 'knockback', knockback: 12, poise: 40, ai: [0, 9],
    waves: { count: 9, interval: 0.1 }, early: { multiplier: 0.36, reaction: 'flinch', knockback: 0.3, poise: 5 },
    strike: { place: 'target', delay: 0.36, radius: 2, lead: 0.8, phantom: true } }),
  skill('skill1', { family: 'wind', id: 'lise_twin', name: '分身', pose: 'dash', kind: STRIKE, derived: true, multiplier: 0.24, windup: 0, active: 0, recovery: 0, height: 1.9, reaction: 'flinch', knockback: 0.5, poise: 6, energyGain: 1, strike: { delay: 0.3, radius: 1.35, lead: 0.4, phantom: true }, ai: [0, 0] }),
  skill('skill2', { family: 'wind', id: 'lise_shadow', name: '風影', pose: 'dash', kind: STRIKE, derived: true, multiplier: 0.75, windup: 0, active: 0, recovery: 0, height: 1.9, reaction: 'light', knockback: 1, poise: 14, energyGain: 2, strike: { delay: 0.16, radius: 1.4, phantom: true }, ai: [0, 0] }),
];

/** 專屬技能：53 雨星・艾米 */
const RAIN = [
  skill('skill1', { family: 'water', id: 'amy_pool', name: '雨星水域', summary: '鋪設水域，減速並讓攻擊更痛', pose: 'cast', sound: { cast: 'rain_pool', impact: 'water_impact', pitch: 1.1 }, kind: SELF, multiplier: 1, windup: 0.3, active: 0.1, recovery: 0.3, cooldown: 13, ai: [1, 9],
    zone: { place: 'target', radius: 3.4, duration: 6, interval: 0.5, damage: 11, height: 0.9, status: 'soaked' } }),
  skill('skill2', { family: 'water', id: 'amy_bubble', name: '囚星泡', summary: '緩慢追蹤的水泡，命中後禁錮', animation: 'pistol1', sound: { cast: 'rain_bubble', impact: 'water_cast', pitch: 0.9 }, kind: PROJECTILE, multiplier: 0.9, windup: 0.28, active: 0.06, recovery: 0.3, range: 14, height: 1.9, reaction: 'light', knockback: 0.5, poise: 20, cooldown: 9.5, status: 'rooted', ai: [2, 9],
    projectile: wave({ style: 'bubble', speed: 7, turnRate: 2.2, halfWidth: 0.7, range: 14 }) }),
  skill('ultimate', { family: 'water', id: 'amy_downpour', name: '星墜暴雨', summary: '追人的暴雨，同時回復自身', pose: 'waves1', sound: { cast: 'rain_downpour', impact: 'water_impact', pitch: 0.7 }, fx: { zone: 'rain' }, kind: SELF, multiplier: 1, windup: 0.75, active: 0.12, recovery: 0.45, buffs: ['regen'], ai: [0, 10],
    zone: { place: 'target', follow: 4, radius: 5, duration: 4.6, interval: 0.55, damage: 6, height: 2, status: 'soaked', eruption: 'amy_drop', finale: 'amy_burst' } }),
  skill('ultimate', { family: 'water', id: 'amy_drop', name: '雨星', pose: 'cast', fx: { falling: true }, kind: STRIKE, derived: true, multiplier: 0.24, windup: 0, active: 0, recovery: 0, height: 2.4, reaction: 'flinch', knockback: 0.5, poise: 4, strike: { delay: 0.45, radius: 1.8, lead: 0.85 }, ai: [0, 0] }),
  skill('ultimate', { family: 'water', id: 'amy_burst', name: '星瀑', pose: 'cast', fx: { falling: true }, kind: STRIKE, derived: true, multiplier: 1.0, windup: 0, active: 0, recovery: 0, height: 2.4, reaction: 'knockback', knockback: 10, poise: 40, strike: { delay: 0.6, radius: 2.8, lead: 0.6 }, ai: [0, 0] }),
  skill('skill2', { family: 'water', id: 'amy_puddle', name: '水窪', pose: 'self', kind: SELF, derived: true, windup: 0, active: 0, recovery: 0, ai: [0, 0], zone: { radius: 1.3, duration: 2, interval: 0.5, damage: 4, height: 0.8, status: 'soaked' } }),
];

/** 專屬技能：72 戰歌・蕾雅 */
const ANTHEM = [
  skill('skill1', { family: 'physical', id: 'leia_warcry', name: '戰歌衝擊', summary: '耗戰意的前方重擊，越多越痛', pose: 'slam', sound: { cast: 'anthem_cry', impact: 'physical_impact', pitch: 0.7 }, fx: { density: 1.6 }, kind: MELEE, swing: SWING.OVERHEAD, multiplier: 1.5, windup: 0.4, active: 0.12, recovery: 0.44, range: 4.2, arc: 1.5, height: 2, reaction: 'knockback', knockback: 9, poise: 55, armor: true, cooldown: 8.5, ai: [0, 3.8], spend: { max: 60, damage: 0.8 } }),
  skill('skill2', { family: 'physical', id: 'leia_throw', name: '迴旋戰斧', summary: '飛斧去回各命中一次', pose: 'cast', sound: { cast: 'anthem_throw', impact: 'swing_heavy', pitch: 1 }, kind: PROJECTILE, multiplier: 1.0, windup: 0.32, active: 0.08, recovery: 0.4, range: 8, height: 1.8, reaction: 'light', knockback: 2, poise: 24, cooldown: 9.5, ai: [2.2, 8],
    projectile: Object.freeze({ style: 'axe', thickness: 0.5, spawnDistance: 0.9, speed: 14, halfWidth: 0.8, range: 8, pierce: true, returns: true }) }),
  skill('ultimate', { family: 'physical', id: 'leia_anthem', name: '終章・萬軍', summary: '耗盡戰意，吸近後三重衝擊', pose: 'waves1', sound: { cast: 'anthem_finale', impact: 'physical_cast', pitch: 0.6 }, fx: { density: 2 }, kind: STRIKE, multiplier: 1.6, windup: 0.75, active: 0.8, recovery: 0.6, height: 2, reaction: 'knockback', knockback: 14, poise: 60, ai: [0, 6],
    spend: { max: 100, damage: 0.6 }, waves: { count: 3, interval: 0.34 }, early: { multiplier: 1.0, reaction: 'heavy', knockback: 0.5, poise: 25 },
    strike: { place: 'self', delay: 0.42, radius: 5.6, growth: 2 },
    zone: { radius: 12, duration: 1.2, interval: 9, height: 2, pull: 4.4 } }),
];

export const SKILLS = Object.freeze(
  Object.fromEntries([FIRE, WIND, THUNDER, WATER, EARTH, PHYSICAL, EMBER, FEATHER, MOUNTAIN, MIRAGE, RAIN, ANTHEM].flat().map((s) => [s.id, s])),
);
