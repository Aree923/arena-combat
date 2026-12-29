import { RANGED_REACH } from '../config/balanceConfig.js';

const degrees = (d) => (d * Math.PI) / 180;

/** 揮砍方向：決定判定展開的順序、動畫與刀光 */
export const SWING = Object.freeze({
  RIGHT_TO_LEFT: 'rightToLeft',
  LEFT_TO_RIGHT: 'leftToRight',
  OVERHEAD: 'overhead',
  THRUST: 'thrust', // 突進：有效時間內整個扇形都生效
});

/**
 * 武器定義。每個攻擊動作的三階段時間同時驅動：判定、動畫、刀光特效。
 *
 * @typedef {object} AttackDef
 * @property {string} id
 * @property {string} animation  動畫片段名稱
 * @property {string} swing      揮砍方向（SWING）
 * @property {number} multiplier 傷害倍率
 * @property {number} windup     前搖（秒）
 * @property {number} active     有效判定（秒）
 * @property {number} recovery   後搖（秒）
 * @property {number|null} chainAfter 後搖經過多久可接下一段；null 為連段終點
 * @property {number} range      由攻擊者中心起算的觸及距離（公尺）
 * @property {number} arc        扇形總角度（弧度）
 * @property {number} height     判定的垂直範圍（自腳底起算）
 * @property {string} reaction   受擊反應，見 balanceConfig 的 HIT_REACTIONS
 * @property {number} knockback  擊退初速（公尺/秒）
 * @property {number} poise      削韌值
 * @property {number} [moveScale] 攻擊中可移動的速度比例（遠程移動射擊）
 * @property {number} lunge      前搖期間向前踏步距離
 * @property {boolean} [armor] 前搖與有效時間內受擊不會中斷（重武器終結技）
 * @property {boolean} dodgeable 是否可被閃避無敵時間迴避
 */
/** 各攻擊共用的預設值；每段只寫出與預設不同的部分 */
const melee = (o) => Object.freeze({
  swing: SWING.RIGHT_TO_LEFT, chainAfter: 0.08, height: 1.9, reaction: 'light', knockback: 2.6, poise: 20, lunge: 0.6,
  dodgeable: true, ...o,
});

const weaponOf = ({ style }) => (style === 'arrow' ? 'bow' : 'pistol');
const shot = ({ projectile, ...o }) => Object.freeze({
  kind: 'projectile', chainAfter: 0.05, height: 1.8, range: projectile.range, reaction: 'flinch', knockback: 2, poise: 8,
  lunge: 0, moveScale: 0.45, dodgeable: true, ...o, range: projectile.range * RANGED_REACH[weaponOf(projectile)],
  projectile: Object.freeze({ thickness: 0.3, spawnDistance: 0.7, halfWidth: 0.12, ...projectile, range: projectile.range * RANGED_REACH[weaponOf(projectile)] }),
});

/** 重攻擊：可按住蓄力；滿蓄力且資源足夠時觸發屬性爆發 */
const heavyAttack = (o) => melee({ heavy: true, chainAfter: null, reaction: 'knockback', knockback: 9, energyGain: 8, ...o });
const heavyShot = (o) => shot({ heavy: true, chainAfter: null, reaction: 'heavy', knockback: 6, energyGain: 8, ...o });
/** 衝刺攻擊：閃避後立刻按攻擊 */
const dashAttack = (o) => melee({ swing: SWING.THRUST, windup: 0.12, active: 0.12, recovery: 0.32, chainAfter: 0.08, arc: degrees(80), reaction: 'heavy', knockback: 4, poise: 24, lunge: 0, dash: 1.8, ...o });

const { RIGHT_TO_LEFT, LEFT_TO_RIGHT, OVERHEAD, THRUST } = SWING;

/**
 * 每種武器：
 *   preferredRange  AI 出手距離；keepDistance 為走位距離（未填則依難度設定）
 *   pursuit         普攻前搖期間，為了追上稍微超出範圍的對手最多再往前踏幾公尺
 *   comboWindow     一段結束後，仍可接續連段的時間
 *   moveSpeed       移動速度倍率
 *   attacks / heavy / dash  普攻連段、重攻擊、衝刺攻擊
 */
export const WEAPONS = Object.freeze({
  sword: Object.freeze({
    id: 'sword', name: '單手劍', role: '平衡', summary: '四段連擊，節奏流暢，沒有明顯弱點。',
    preferredRange: 1.9, pursuit: 1, comboWindow: 0.3, moveSpeed: 1,
    heavy: heavyAttack({ id: 'sword_heavy', animation: 'attack3', swing: OVERHEAD, multiplier: 1.5, windup: 0.4, active: 0.12, recovery: 0.5, range: 2.7, arc: degrees(80), height: 2.2, lunge: 1.1, poise: 50 }),
    dash: dashAttack({ id: 'sword_dash', animation: 'lunge', multiplier: 1.05, range: 2.5 }),
    attacks: Object.freeze([
      melee({ id: 'sword_1', animation: 'attack1', multiplier: 0.77, windup: 0.2, active: 0.12, recovery: 0.3, range: 2.35, arc: degrees(130), lunge: 0.7 }),
      melee({ id: 'sword_2', animation: 'attack2', swing: LEFT_TO_RIGHT, multiplier: 0.9, windup: 0.16, active: 0.12, recovery: 0.34, chainAfter: 0.1, range: 2.35, arc: degrees(130), reaction: 'heavy' }),
      melee({ id: 'sword_3', animation: 'lunge', swing: THRUST, multiplier: 0.86, windup: 0.18, active: 0.1, recovery: 0.34, chainAfter: 0.1, range: 2.6, arc: degrees(60), reaction: 'heavy', lunge: 0.9 }),
      melee({ id: 'sword_4', animation: 'attack3', swing: OVERHEAD, multiplier: 1.52, windup: 0.32, active: 0.1, recovery: 0.52, chainAfter: null, range: 2.6, arc: degrees(64), height: 2.2, reaction: 'knockback', knockback: 11, poise: 40, lunge: 0.9 }),
    ]),
  }),
  greatsword: Object.freeze({
    id: 'greatsword', name: '大劍', role: '重擊', summary: '出手慢但範圍大、單擊極重，削韌快。',
    preferredRange: 2.3, pursuit: 0.9, comboWindow: 0.4, moveSpeed: 1,
    heavy: heavyAttack({ id: 'greatsword_heavy', animation: 'attack1', multiplier: 2.4, windup: 0.56, active: 0.18, recovery: 0.66, range: 3.4, arc: degrees(200), lunge: 1.2, poise: 80, armor: true }),
    dash: dashAttack({ id: 'greatsword_dash', animation: 'attack3', swing: OVERHEAD, multiplier: 1.6, windup: 0.26, range: 3.1, poise: 45 }),
    attacks: Object.freeze([
      melee({ id: 'greatsword_1', animation: 'attack1', multiplier: 1.77, windup: 0.31, active: 0.16, recovery: 0.42, chainAfter: 0.12, range: 3.0, arc: degrees(150), reaction: 'heavy', knockback: 4, poise: 38, lunge: 1 }),
      melee({ id: 'greatsword_2', animation: 'attack2', swing: LEFT_TO_RIGHT, multiplier: 1.96, windup: 0.28, active: 0.16, recovery: 0.46, chainAfter: 0.14, range: 3.0, arc: degrees(150), reaction: 'heavy', knockback: 4, poise: 38, lunge: 0.9 }),
      melee({ id: 'greatsword_3', animation: 'attack3', swing: OVERHEAD, multiplier: 2.9, windup: 0.46, active: 0.12, recovery: 0.65, chainAfter: null, armor: true, range: 3.2, arc: degrees(70), height: 2.4, reaction: 'knockback', knockback: 14, poise: 60, lunge: 1 }),
    ]),
  }),
  daggers: Object.freeze({
    id: 'daggers', name: '雙匕首', role: '高速', summary: '五段快速連擊，移動最快；單擊輕、距離短。',
    preferredRange: 1.5, comboWindow: 0.25, moveSpeed: 1.14,
    heavy: heavyAttack({ id: 'daggers_heavy', animation: 'dagger5', swing: THRUST, multiplier: 1.40, windup: 0.3, active: 0.14, recovery: 0.4, range: 2, arc: degrees(90), dash: 2.4, poise: 34 }),
    dash: dashAttack({ id: 'daggers_dash', animation: 'dagger5', multiplier: 1.12, windup: 0.08, dash: 2, range: 2, chainAfter: 0.05 }),
    attacks: Object.freeze([
      melee({ id: 'daggers_1', animation: 'attack1', multiplier: 0.63, windup: 0.11, active: 0.08, recovery: 0.2, chainAfter: 0.03, range: 1.75, arc: degrees(120), knockback: 1.6, poise: 10 }),
      melee({ id: 'daggers_2', animation: 'dagger2', swing: LEFT_TO_RIGHT, multiplier: 0.63, windup: 0.1, active: 0.08, recovery: 0.2, chainAfter: 0.03, range: 1.75, arc: degrees(120), knockback: 1.6, poise: 10 }),
      melee({ id: 'daggers_3', animation: 'attack2', swing: LEFT_TO_RIGHT, multiplier: 0.68, windup: 0.1, active: 0.08, recovery: 0.2, chainAfter: 0.03, range: 1.75, arc: degrees(120), knockback: 1.6, poise: 10 }),
      melee({ id: 'daggers_4', animation: 'dagger4', multiplier: 0.68, windup: 0.1, active: 0.08, recovery: 0.22, chainAfter: 0.05, range: 1.75, arc: degrees(120), knockback: 1.6, poise: 10 }),
      melee({ id: 'daggers_5', animation: 'dagger5', swing: THRUST, multiplier: 1.57, windup: 0.18, active: 0.1, recovery: 0.4, chainAfter: null, range: 2.1, arc: degrees(80), reaction: 'knockback', knockback: 9, poise: 25, lunge: 1.2 }),
    ]),
  }),
  axe: Object.freeze({
    id: 'axe', name: '戰斧', role: '範圍', summary: '大角度橫掃，終結技震裂地面打擊四周。',
    preferredRange: 2.0, pursuit: 0.5, comboWindow: 0.35, moveSpeed: 0.98,
    heavy: heavyAttack({ id: 'axe_heavy', animation: 'attack3', kind: 'area', multiplier: 2.1, windup: 0.54, active: 0.12, recovery: 0.64, radius: 3.2, height: 0.9, lunge: 0.8, poise: 90, armor: true }),
    dash: dashAttack({ id: 'axe_dash', animation: 'attack1', swing: RIGHT_TO_LEFT, multiplier: 1.35, windup: 0.2, active: 0.14, range: 2.7, arc: degrees(180), poise: 40 }),
    attacks: Object.freeze([
      melee({ id: 'axe_1', animation: 'attack1', multiplier: 1.52, windup: 0.23, active: 0.14, recovery: 0.34, chainAfter: 0.1, range: 2.7, arc: degrees(210), reaction: 'heavy', knockback: 3.5, poise: 30, lunge: 0.8 }),
      melee({ id: 'axe_2', animation: 'attack2', swing: LEFT_TO_RIGHT, multiplier: 1.65, windup: 0.22, active: 0.14, recovery: 0.36, chainAfter: 0.1, range: 2.7, arc: degrees(210), reaction: 'heavy', knockback: 3.5, poise: 30, lunge: 0.7 }),
      melee({ id: 'axe_3', animation: 'attack3', kind: 'area', multiplier: 2.4, windup: 0.4, active: 0.1, recovery: 0.55, chainAfter: null, armor: true, radius: 2.7, height: 0.9, reaction: 'knockback', knockback: 12, poise: 45, lunge: 0.9 }),
    ]),
  }),
  bow: Object.freeze({
    id: 'bow', name: '弓', role: '遠距', summary: '射程最遠，第三箭蓄力貫射；被貼身時吃虧。',
    preferredRange: 7.5, keepDistance: 6, comboWindow: 0.35, moveSpeed: 0.88,
    heavy: heavyShot({ id: 'bow_heavy', animation: 'bow1', multiplier: 1.35, windup: 0.5, active: 0.06, recovery: 0.5, poise: 36, projectile: { style: 'arrow', speed: 38, range: 24, halfWidth: 0.26, pierce: true } }),
    dash: shot({ id: 'bow_dash', animation: 'bow1', multiplier: 0.6, windup: 0.14, active: 0.05, recovery: 0.3, projectile: { style: 'arrow', speed: 30, range: 16 } }),
    attacks: Object.freeze([
      shot({ id: 'bow_1', animation: 'bow1', multiplier: 0.35, windup: 0.34, active: 0.06, recovery: 0.34, chainAfter: 0.12, projectile: { style: 'arrow', speed: 27, range: 18 } }),
      shot({ id: 'bow_2', animation: 'bow1', multiplier: 0.35, windup: 0.3, active: 0.06, recovery: 0.34, chainAfter: 0.12, projectile: { style: 'arrow', speed: 27, range: 18 } }),
      shot({ id: 'bow_3', animation: 'bow1', multiplier: 1.02, windup: 0.6, active: 0.06, recovery: 0.55, chainAfter: null, reaction: 'heavy', knockback: 6, poise: 30, projectile: { style: 'arrow', speed: 34, range: 22, halfWidth: 0.2 } }),
    ]),
  }),
  pistol: Object.freeze({
    id: 'pistol', name: '手槍', role: '中距', summary: '四連射，子彈極快；單發輕，射程中等。',
    preferredRange: 5.6, keepDistance: 4.6, comboWindow: 0.3, moveSpeed: 0.92,
    heavy: heavyShot({ id: 'pistol_heavy', animation: 'pistol1', multiplier: 1.01, windup: 0.42, active: 0.05, recovery: 0.46, poise: 34, projectile: { style: 'bullet', speed: 40, range: 14, halfWidth: 0.3 } }),
    dash: shot({ id: 'pistol_dash', animation: 'pistol1', multiplier: 0.44, windup: 0.08, active: 0.05, recovery: 0.24, projectile: { style: 'bullet', speed: 38, range: 11 } }),
    attacks: Object.freeze([
      ...[1, 2, 3].map((n) => shot({ id: `pistol_${n}`, animation: 'pistol1', multiplier: 0.19, windup: n === 1 ? 0.18 : 0.1, active: 0.05, recovery: 0.26, chainAfter: 0.07, knockback: 1.2, projectile: { style: 'bullet', speed: 38, range: 11 } })),
      shot({ id: 'pistol_4', animation: 'pistol1', multiplier: 0.62, windup: 0.26, active: 0.05, recovery: 0.55, chainAfter: null, reaction: 'heavy', knockback: 6, poise: 22, projectile: { style: 'bullet', speed: 38, range: 12, halfWidth: 0.2 } }),
    ]),
  }),
});

/** @param {string} id */
export function getWeapon(id) {
  const weapon = WEAPONS[id];
  if (!weapon) throw new Error(`Unknown weapon: ${id}`);
  return weapon;
}
