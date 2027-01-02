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
  flinch: Object.freeze({ duration: 0.16, damping: 12, hitStop: 0.02, protection: 0 }), // 遠程普通射擊：只絆住移動，不會打斷正在出的招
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

/**
 * Boss 的韌性（只有試煉）：要累積很久才會破，但一次失衡很長，是集中輸出的時機。
 * steadfast：失衡期間不會因為被擊飛而提早恢復。
 */
export const BOSS_POISE = Object.freeze({ ...POISE, max: 420, regenDelay: 4, regenPerSecond: 10, staggerDuration: 4, steadfast: true });

/** 弓與手槍的射程倍率，套用在普攻、重攻擊與技能的投射物（角色資料裡寫的是原始射程） */
export const RANGED_REACH = Object.freeze({ bow: 0.62, pistol: 0.8 });

/**
 * 不屈：連續被控（受擊、失衡，中間沒有喘息）超過 limit 秒，就在 status 'resolve' 期間不受打斷，照樣受傷。
 * 沒有這條規則時，連射與快速連段可以把對手控到死。玩家與 AI 相同。
 */
export const RESOLVE = Object.freeze({ limit: 2.4, gap: 0.5 }); // gap：自由活動超過這段時間就重新計算。擊飛本身就附帶保護，不列入

/** 普攻追擊：facing 為面向的容許範圍（餘弦）、reach 為想停在觸及距離的幾成、speed 為最高速度。各武器的上限見 weapon.pursuit */
export const PURSUIT = Object.freeze({ facing: 0.5, reach: 0.78, speed: 7.5 });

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

/**
 * 分身（艾莉絲）：limit 同時存在的上限、life 存在秒數、hp 血量（固定值，不隨本體變動）、hits 被打幾下就消失（不分輕重）、
 * speed 跑速是本體的幾成、rally 本體放大招時再快幾倍，damage 普攻傷害是本體的幾成、poise 每次命中的削韌、rest 打完一套後喘息的秒數、energy 每次命中替本體累積的大招能量。
 */
export const CLONE = Object.freeze({ limit: 5, life: 12, hp: 220, hits: 2, speed: 0.8, rally: 3, damage: 0.12, poise: 3, rest: 0.9, energy: 0.5 });

export const STATUS_EFFECTS = Object.freeze({
  resolve: Object.freeze({ name: '不屈', duration: 1.6, buff: true }),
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
  // 風、雷、水、土、物理角色的狀態
  frost: Object.freeze({ name: '寒霜', duration: 2.4, speed: 0.6 }),
  frozen: Object.freeze({ name: '凍結', duration: 1.1, speed: 0.1 }),
  mired: Object.freeze({ name: '陷砂', duration: 1.2, speed: 0.68 }),
  tailwind: Object.freeze({ name: '順風', duration: 3.5, speed: 1.24, buff: true }),
  wind_sync: Object.freeze({ name: '群影', duration: 6, speed: 1.15, basicDamage: 1.18, buff: true }),
  vera_storm: Object.freeze({ name: '風暴強化', duration: 5, speed: 1.12, basicDamage: 1.15, buff: true }),
  mia_rush: Object.freeze({ name: '電光', duration: 6, speed: 1.22, basicDamage: 1.14, buff: true }),
  silo_rush: Object.freeze({ name: '極速', duration: 6.5, speed: 1.18, buff: true }),
  mirei_rush: Object.freeze({ name: '滿月', duration: 6.5, speed: 1.18, buff: true }),
  iris_hawk: Object.freeze({ name: '隼眼', duration: 7, buff: true }),
  winnie_zone: Object.freeze({ name: '蒼隼領域', duration: 6.5, speed: 1.12, buff: true }),
  glen_rage: Object.freeze({ name: '戰吼', duration: 7, speed: 1.08, buff: true }),
  carrie_dawn: Object.freeze({ name: '破曉', duration: 6, speed: 1.1, buff: true }),
  hal_opening: Object.freeze({ name: '破勢', duration: 5, buff: true }),
  marg_break: Object.freeze({ name: '崩解', duration: 6, buff: true }),
  siro_sync: Object.freeze({ name: '同步水影', duration: 6, buff: true }),
  quinn_ring: Object.freeze({ name: '岩環', duration: 5, buff: true }),
  elen_vow: Object.freeze({ name: '晶石誓約', duration: 6, buff: true }),
  vik_vengeance: Object.freeze({ name: '以牙還牙', duration: 5, buff: true }),
  eve_overload: Object.freeze({ name: '滿載', duration: 8, buff: true }),
  arthur_form: Object.freeze({ name: '劍勢', duration: 8, buff: true }),
  alice_ink: Object.freeze({ name: '餘墨', duration: Infinity, maxStacks: 10, buff: true }),
  freya_surge: Object.freeze({ name: '迴雷', duration: 5, maxStacks: 2, buff: true }),
  winnie_spot: Object.freeze({ name: '看破', duration: 0.12, buff: true }),
  nor_lock: Object.freeze({ name: '標定', duration: 6 }),
  nor_shots: Object.freeze({ name: '追擊', duration: 6, maxStacks: 4, buff: true }),
  kyle_step: Object.freeze({ name: '追風', duration: 2.5, maxStacks: 3, buff: true }),
  ivan_wind: Object.freeze({ name: '蓄風', duration: 12, maxStacks: 4, buff: true }),
  rock_wind: Object.freeze({ name: '風壓', duration: 9, maxStacks: 3, buff: true }),
  sean_chain: Object.freeze({ name: '連影', duration: 2.6, maxStacks: 8, buff: true }),
  noah_lift: Object.freeze({ name: '浮能', duration: 6, maxStacks: 5, buff: true }),
  gray_storm: Object.freeze({ name: '壓縮', duration: 10, maxStacks: 4, buff: true }),
  rinya_scar: Object.freeze({ name: '雷痕', duration: 8, maxStacks: 5 }),
  brian_rumble: Object.freeze({ name: '雷鳴', duration: 10, maxStacks: 3, buff: true }),
  kain_mark: Object.freeze({ name: '雷釘痕', duration: 7, maxStacks: 6 }),
  ilo_load: Object.freeze({ name: '帶電', duration: 5, maxStacks: 5 }),
  vik_grudge: Object.freeze({ name: '積怨', duration: 12, maxStacks: 4, buff: true }),
  sia_link: Object.freeze({ name: '連鎖', duration: 7, maxStacks: 4 }),
  luna_peal: Object.freeze({ name: '雷鳴', duration: 14, maxStacks: 3, buff: true }),
  mia_volt: Object.freeze({ name: '加速', duration: 2.6, maxStacks: 8, buff: true }),
  erin_star: Object.freeze({ name: '星標', duration: 8, maxStacks: 5 }),
  sil_mirror: Object.freeze({ name: '水鏡', duration: 14, maxStacks: 4, buff: true }),
  oz_pressure: Object.freeze({ name: '水壓', duration: 10, maxStacks: 3, buff: true }),
  milo_shadow: Object.freeze({ name: '水影', duration: 8, maxStacks: 3, buff: true }),
  ed_wet: Object.freeze({ name: '濕重', duration: 4, maxStacks: 6 }),
  ron_chill: Object.freeze({ name: '寒流', duration: 6, maxStacks: 4 }),
  nata_depth: Object.freeze({ name: '水壓', duration: 7, maxStacks: 4 }),
  serin_rime: Object.freeze({ name: '結霜', duration: 5 }),
  quinn_layer: Object.freeze({ name: '岩層', duration: 14, maxStacks: 4, buff: true }),
  aisa_shard: Object.freeze({ name: '晶標', duration: 7, maxStacks: 3 }),
  kai_vein: Object.freeze({ name: '地脈', duration: 6, maxStacks: 5, buff: true }),
  oli_sand: Object.freeze({ name: '砂晶', duration: 6, maxStacks: 6, buff: true }),
  taro_quake: Object.freeze({ name: '地震值', duration: 10, maxStacks: 4, buff: true }),
  rico_wire: Object.freeze({ name: '埋線', duration: 7, maxStacks: 5 }),
  marg_stress: Object.freeze({ name: '崩能', duration: 9, maxStacks: 4, buff: true }),
  iris_focus: Object.freeze({ name: '專注', duration: 6, maxStacks: 6, buff: true }),
  silo_wane: Object.freeze({ name: '殘月', duration: 9, maxStacks: 4, buff: true }),
  nor_aim: Object.freeze({ name: '精準', duration: 3.5, maxStacks: 6, buff: true }),
  mirei_moon: Object.freeze({ name: '月影', duration: 5, maxStacks: 4, buff: true }),
  aiko_sight: Object.freeze({ name: '星瞳', duration: 6, maxStacks: 5, buff: true }),
  vicky_petal: Object.freeze({ name: '晶瓣', duration: 6, interval: 0.5, damage: 2, perStack: true, maxStacks: 5 }),
  ember_edge: Object.freeze({ name: '焰心附刃', duration: 6, basicDamage: 1.22, basicStatus: 'burn', buff: true }),
});
