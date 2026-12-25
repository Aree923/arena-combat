import { DAMAGE } from '../config/balanceConfig.js';

/**
 * 傷害公式的唯一位置：max(最低傷害, 攻擊力 × 倍率 × K / (K + 防禦))
 * @param {{attack:number, multiplier?:number, defense:number}} input
 */
export function computeDamage({ attack, multiplier = 1, defense }) {
  return Math.max(DAMAGE.minimum, Math.round((attack * multiplier * DAMAGE.defenseConstant) / (DAMAGE.defenseConstant + defense)));
}
