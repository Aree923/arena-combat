/**
 * 武器定義。每個攻擊動作的三階段時間同時驅動：判定、動畫、刀光特效。
 *
 * @typedef {object} AttackDef
 * @property {string} id
 * @property {string} animation  動畫片段名稱
 * @property {number} multiplier 傷害倍率
 * @property {number} windup     前搖（秒）
 * @property {number} active     有效判定（秒）
 * @property {number} recovery   後搖（秒）
 * @property {number} range      由攻擊者中心起算的觸及距離（公尺）
 * @property {number} arc        扇形總角度（弧度）
 * @property {number} height     判定的垂直範圍（自腳底起算）
 * @property {number} knockback  擊退初速（公尺/秒）
 * @property {number} lunge      前搖期間向前踏步距離
 * @property {boolean} dodgeable 是否可被閃避無敵時間迴避
 */
export const WEAPONS = Object.freeze({
  sword: Object.freeze({
    id: 'sword',
    name: '單手劍',
    /** AI 用來決定站位的理想距離 */
    preferredRange: 1.9,
    attacks: Object.freeze([
      Object.freeze({
        id: 'sword_slash_1',
        animation: 'attack1',
        multiplier: 1,
        windup: 0.2,
        active: 0.12,
        recovery: 0.3,
        range: 2.35,
        arc: (130 * Math.PI) / 180,
        height: 1.9,
        knockback: 3.2,
        lunge: 0.7,
        dodgeable: true,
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
