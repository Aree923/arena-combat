/** 戰鬥平衡數值集中於此。時間單位：秒；距離單位：公尺。 */
export const DAMAGE = Object.freeze({
  minimum: 1,
  /** 比例減傷：實際傷害 = 攻擊 × 倍率 × K / (K + 防禦)。防禦 100 約減傷 20% */
  defenseConstant: 400,
});

export const BASE_STATS = Object.freeze({
  maxHp: 4500,
  attack: 110,
  defense: 100,
  moveSpeed: 5.2,
  attackSpeed: 1,
});

export const MOVEMENT = Object.freeze({
  groundAccel: 38,
  groundDecel: 46,
  turnSpeed: 14, // rad/s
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

/** 防禦：按住時擋下正面攻擊；剛舉起的瞬間為完美防禦 */
export const GUARD = Object.freeze({
  arc: (150 * Math.PI) / 180, // 可擋下的正面角度
  damageTaken: 0.35,
  heavyCrush: 1.8, // 重攻擊對防禦的額外削韌
  poiseCost: 1.35, // 以韌性承受削韌，歸零即破防
  pushback: 2.2,
  moveScale: 0.35,
  perfectWindow: 0.16,
  cooldown: 0.35, // 放開後再次舉起的間隔，避免連點取得完美防禦
});

/** 蓄力重攻擊：按住越久，傷害與削韌越高 */
export const CHARGE = Object.freeze({
  holdPoint: 0.75, // 停在前搖的這個比例等待放開
  maxTime: 0.8,
  damage: 0.8, // 滿蓄力額外倍率
  poise: 0.7,
});

export const DASH_ATTACK = Object.freeze({ window: 0.28 }); // 閃避結束後可接衝刺攻擊的時間

/** 脫身：被輕擊或重擊命中後可用閃避掙脫連段；擊退與破防時不行 */
export const ESCAPE = Object.freeze({ delay: 0.12, cooldown: 7 });

/** 大招能量 */
export const ENERGY = Object.freeze({ max: 100, onHit: 5, onHurt: 4, onEvade: 12, onBlock: 3, onPerfectBlock: 12 });

/** 成功閃避後的反擊機會：時限內的下一次命中強化傷害與削韌 */
export const COUNTER = Object.freeze({ window: 1.4, multiplier: 1.6 });

export const STATUS_EFFECTS = Object.freeze({
  burn: Object.freeze({ name: '燃燒', duration: 4, interval: 0.5, damage: 9 }),
  shock: Object.freeze({ name: '麻痺', duration: 1.6, speed: 0.6 }),
  soaked: Object.freeze({ name: '浸濕', duration: 3, speed: 0.65 }),
  haste: Object.freeze({ name: '疾行', duration: 6, speed: 1.3, buff: true }),
  shield: Object.freeze({ name: '水盾', duration: 6, shield: 130, buff: true }),
  regen: Object.freeze({ name: '回復', duration: 5, interval: 0.5, heal: 4, buff: true }),
  ember_edge: Object.freeze({ name: '焰心附刃', duration: 6, basicDamage: 1.3, basicStatus: 'burn', buff: true }),
  guard: Object.freeze({ name: '磐石', duration: 5, damageTaken: 0.55, armor: true, buff: true }),
});
