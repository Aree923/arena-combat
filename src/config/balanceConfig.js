/** 戰鬥平衡數值集中於此。時間單位：秒；距離單位：公尺。 */
export const DAMAGE = Object.freeze({
  minimum: 1,
});

export const BASE_STATS = Object.freeze({
  maxHp: 4500,
  attack: 88,
  moveSpeed: 5.2,
  attackSpeed: 1,
});

export const MOVEMENT = Object.freeze({
  groundAccel: 38,
  groundDecel: 46,
  turnSpeed: 14, // rad/s
  attackMoveScale: 0, // 攻擊中不可主動移動
});

/** 閃避基準值。屬性、武器與角色可各自覆寫（見 characterFactory） */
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

/** 韌性：被削到 0 時失衡，進入較長的硬直。一段時間沒受擊會開始回復。 */
export const POISE = Object.freeze({
  max: 140,
  regenDelay: 2.5,
  regenPerSecond: 25,
  staggerDuration: 1.3,
  protection: 0.4,
});

/** 蓄力重攻擊：按住越久，傷害與削韌越高 */
export const CHARGE = Object.freeze({
  holdPoint: 0.75, // 停在前搖的這個比例等待放開
  maxTime: 0.8,
  damage: 0.8, // 滿蓄力額外倍率
  poise: 0.7,
});

export const DASH_ATTACK = Object.freeze({ window: 0.28 }); // 閃避結束後可接衝刺攻擊的時間

/** 脫身：被輕擊或重擊命中後可用閃避掙脫連段；擊退與失衡時不行 */
export const ESCAPE = Object.freeze({ delay: 0.12, cooldown: 7 });

/** 大招能量 */
export const ENERGY = Object.freeze({ max: 100, onHit: 5, onHurt: 4, onEvade: 12 });

/** 成功閃避後的反擊機會：時限內的下一次命中強化傷害與削韌 */
export const COUNTER = Object.freeze({ window: 1.4, multiplier: 1.6 });

export const STATUS_EFFECTS = Object.freeze({
  burn: Object.freeze({ name: '燃燒', duration: 4, interval: 0.5, damage: 9 }),
  shock: Object.freeze({ name: '麻痺', duration: 1.6, speed: 0.6 }),
  rooted: Object.freeze({ name: '禁錮', duration: 1.4, speed: 0.12 }),
  soaked: Object.freeze({ name: '浸濕', duration: 3, speed: 0.65 }),
  haste: Object.freeze({ name: '疾行', duration: 6, speed: 1.3, buff: true }),
  regen: Object.freeze({ name: '回復', duration: 5, interval: 0.5, heal: 12, buff: true }),
  thunder_mark: Object.freeze({ name: '雷印', duration: 8, maxStacks: 3 }),
  wind_shadow: Object.freeze({ name: '風影', duration: 3, buff: true }),
  // 火屬性角色。perStack 為每層都造成一份傷害
  hunter: Object.freeze({ name: '獵焰', duration: 2.6, buff: true }),
  lava: Object.freeze({ name: '熔岩', duration: 1, speed: 0.7 }),
  molten: Object.freeze({ name: '熔核', duration: 14, maxStacks: 3, buff: true }),
  cinder: Object.freeze({ name: '燼痕', duration: 6, interval: 0.5, damage: 2.4, perStack: true, maxStacks: 5 }),
  cinder_form: Object.freeze({ name: '燼影', duration: 6, speed: 1.2, basicDamage: 1.18, buff: true }),
  brand: Object.freeze({ name: '獄火烙印', duration: 5, interval: 0.5, damage: 11 }),
  blaze: Object.freeze({ name: '焰紋', duration: 9, maxStacks: 5, buff: true }),
  rekindle: Object.freeze({ name: '浴火', duration: 5, interval: 0.5, heal: 13, buff: true }),
  tempo: Object.freeze({ name: '舞步', duration: 3, maxStacks: 5, buff: true }),
  fire_dance: Object.freeze({ name: '焰舞', duration: 6, speed: 1.22, basicDamage: 1.16, basicStatus: 'burn', buff: true }),
  calibrated: Object.freeze({ name: '校準', duration: 3, maxStacks: 6, buff: true }),
  magma: Object.freeze({ name: '熔晶', duration: 16, maxStacks: 3, buff: true }),
  ember_edge: Object.freeze({ name: '焰心附刃', duration: 6, basicDamage: 1.22, basicStatus: 'burn', buff: true }),
});
