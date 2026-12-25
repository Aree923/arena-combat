import { DAMAGE } from '../config/balanceConfig.js';

/**
 * 傷害公式的唯一位置：max(最低傷害, 攻擊力 × 倍率)。
 * 遊戲沒有防禦值；生存能力只由 HP、韌性與閃避決定。
 * @param {{attack:number, multiplier?:number}} input
 */
export function computeDamage({ attack, multiplier = 1 }) {
  return Math.max(DAMAGE.minimum, Math.round(attack * multiplier));
}
