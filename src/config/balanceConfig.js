/** 戰鬥平衡數值集中於此。時間單位：秒；距離單位：公尺。 */
export const DAMAGE = Object.freeze({
  minimum: 1,
});

export const BASE_STATS = Object.freeze({
  maxHp: 4500,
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
  evadePause: 0.07, // 閃避成功時的短暫停頓
});

/**
 * 受擊反應。duration 為無法行動的時間；damping 越小滑行越遠；
 * hitStop 為命中停頓；protection 為恢復後不可被命中的時間，避免無限連段。
 */
export const HIT_REACTIONS = Object.freeze({
  flinch: Object.freeze({ duration: 0.16, damping: 12, hitStop: 0.02, protection: 0 }), // 遠程普通射擊：不足以隔空鎖人
  light: Object.freeze({ duration: 0.42, damping: 9, hitStop: 0.05, protection: 0 }),
  heavy: Object.freeze({ duration: 0.62, damping: 9, hitStop: 0.065, protection: 0 }),
  knockback: Object.freeze({ duration: 0.85, damping: 4.5, hitStop: 0.11, protection: 0.4 }),
});

/** 韌性：被削到 0 時破防，進入較長的硬直。一段時間沒受擊會開始回復。 */
export const POISE = Object.freeze({
  max: 140,
  regenDelay: 2.5,
  regenPerSecond: 25,
  staggerDuration: 1.3,
  protection: 0.4,
});

/** 脫身：被輕擊或重擊命中後可用閃避掙脫連段；擊退與破防時不行 */
export const ESCAPE = Object.freeze({ delay: 0.12, cooldown: 7 });

/** 大招能量 */
export const ENERGY = Object.freeze({ max: 100, onHit: 5, onHurt: 4, onEvade: 12 });

/** 成功閃避後的反擊機會：時限內的下一次命中強化傷害與削韌 */
export const COUNTER = Object.freeze({ window: 1.4, multiplier: 1.6 });

export const STATUS_EFFECTS = Object.freeze({
  burn: Object.freeze({ name: '燃燒', duration: 4, interval: 0.5, damage: 9 }),
  shock: Object.freeze({ name: '麻痺', duration: 1.6, speed: 0.6 }),
  soaked: Object.freeze({ name: '浸濕', duration: 3, speed: 0.65 }),
  haste: Object.freeze({ name: '疾行', duration: 6, speed: 1.3, buff: true }),
  shield: Object.freeze({ name: '水盾', duration: 6, shield: 130, buff: true }),
  regen: Object.freeze({ name: '回復', duration: 5, interval: 0.5, heal: 4, buff: true }),
  guard: Object.freeze({ name: '磐石', duration: 5, damageTaken: 0.55, armor: true, buff: true }),
});
