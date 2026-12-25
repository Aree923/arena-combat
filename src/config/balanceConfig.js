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

/**
 * 受擊反應。duration 為無法行動的時間；damping 越小滑行越遠；
 * hitStop 為命中停頓；protection 為恢復後不可被命中的時間，避免無限連段。
 */
export const HIT_REACTIONS = Object.freeze({
  light: Object.freeze({ duration: 0.42, damping: 9, hitStop: 0.05, protection: 0 }),
  heavy: Object.freeze({ duration: 0.62, damping: 9, hitStop: 0.065, protection: 0 }),
  knockback: Object.freeze({ duration: 0.85, damping: 4.5, hitStop: 0.11, protection: 0.4 }),
});

/** 韌性：被削到 0 時破防，進入較長的硬直。一段時間沒受擊會開始回復。 */
export const POISE = Object.freeze({
  max: 100,
  regenDelay: 2.5,
  regenPerSecond: 25,
  staggerDuration: 1.3,
  protection: 0.4,
});
