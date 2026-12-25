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
 * @property {number} lunge      前搖期間向前踏步距離
 * @property {boolean} dodgeable 是否可被閃避無敵時間迴避
 */
export const WEAPONS = Object.freeze({
  sword: Object.freeze({
    id: 'sword',
    name: '單手劍',
    /** AI 用來決定站位的理想距離 */
    preferredRange: 1.9,
    /** 一段結束後，仍可接續連段的時間 */
    comboWindow: 0.3,
    attacks: Object.freeze([
      Object.freeze({
        id: 'sword_1', animation: 'attack1', swing: SWING.RIGHT_TO_LEFT,
        multiplier: 0.8, windup: 0.2, active: 0.12, recovery: 0.3, chainAfter: 0.08,
        range: 2.35, arc: degrees(130), height: 1.9,
        reaction: 'light', knockback: 2.6, poise: 20, lunge: 0.7, dodgeable: true,
      }),
      Object.freeze({
        id: 'sword_2', animation: 'attack2', swing: SWING.LEFT_TO_RIGHT,
        multiplier: 0.9, windup: 0.16, active: 0.12, recovery: 0.34, chainAfter: 0.1,
        range: 2.35, arc: degrees(130), height: 1.9,
        reaction: 'heavy', knockback: 2.6, poise: 20, lunge: 0.6, dodgeable: true,
      }),
      Object.freeze({
        id: 'sword_3', animation: 'attack3', swing: SWING.OVERHEAD,
        multiplier: 1.4, windup: 0.32, active: 0.1, recovery: 0.52, chainAfter: null,
        range: 2.6, arc: degrees(64), height: 2.2,
        reaction: 'knockback', knockback: 11, poise: 40, lunge: 0.9, dodgeable: true,
      }),
    ]),
  }),
});

/** @param {string} id */
export function getWeapon(id) {
  const weapon = WEAPONS[id];
  if (!weapon) throw new Error(`Unknown weapon: ${id}`);
  return weapon;
}
