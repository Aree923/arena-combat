/** 戰鬥平衡數值集中於此。時間單位：秒；距離單位：公尺。 */
export const DAMAGE = Object.freeze({
  minimum: 1,
});

export const BASE_STATS = Object.freeze({
  maxHp: 1000,
  attack: 110,
  defense: 20,
  moveSpeed: 5.2,
  attackSpeed: 1,
});

export const MOVEMENT = Object.freeze({
  groundAccel: 38,
  groundDecel: 46,
  airAccel: 12,
  turnSpeed: 14, // rad/s
  jumpSpeed: 7.6,
  attackMoveScale: 0, // 攻擊中不可主動移動
});

export const DODGE = Object.freeze({
  duration: 0.42,
  distance: 4.2,
  invulnerableFrom: 0.03,
  invulnerableTo: 0.3,
  cooldown: 0.9, // 從閃避開始起算
});

export const HIT_REACTION = Object.freeze({
  duration: 0.34,
  knockbackDamping: 9,
});

/** 命中時的短暫停頓（只影響模擬時間，雙方一致）。 */
export const HIT_STOP = Object.freeze({ duration: 0.055 });
