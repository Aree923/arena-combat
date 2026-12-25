import { SWING } from '../weapons/weaponDefinitions.js';

/**
 * 角色資料庫。每筆為一名「專屬設計已完成」的角色；
 * 尚未收錄的組合由 characterFactory 以屬性與武器資料組成，並標示 exclusive: false。
 *
 * id 格式：屬性_武器_性別
 *   combo   專屬普攻連段（取代武器的標準連段）
 *   dodge   專屬閃避參數
 *   skills  skill1（Q）、skill2（E）、ultimate（R），各自獨立冷卻
 */
const define = (o) => Object.freeze({
  ...o, skills: Object.freeze(o.skills), passive: Object.freeze(o.passive), look: Object.freeze(o.look), dodge: Object.freeze(o.dodge),
  combo: Object.freeze(o.combo.map((a) => Object.freeze({ height: 1.9, dodgeable: true, ...a }))),
});

const deg = (d) => (d * Math.PI) / 180;

export const CHARACTER_DATABASE = Object.freeze({
  fire_sword_male: define({
    id: 'fire_sword_male',
    number: 19,
    name: '焰心・阿爾',
    personality: '沉著專注，火燒得越旺，他越冷靜。',
    description: '赤紅髮、黑紅制服、金色火焰飾件。',
    role: '爆發連段',
    difficulty: '中等',
    playstyle: '用突襲切入、以五段連擊累積熱能，趁附刃時間打滿連段，再以火焰領域封鎖場地。',
    stats: { maxHp: 4300, attack: 82 },
    // 節奏：快、快、雙連刺、橫掃、爆裂下劈
    combo: [
      { id: 'alder_1', animation: 'attack1', swing: SWING.RIGHT_TO_LEFT, multiplier: 0.59, windup: 0.16, active: 0.1, recovery: 0.28, chainAfter: 0.05, range: 2.3, arc: deg(130), reaction: 'light', knockback: 2, poise: 14, lunge: 0.7 },
      { id: 'alder_2', animation: 'attack2', swing: SWING.LEFT_TO_RIGHT, multiplier: 0.59, windup: 0.13, active: 0.1, recovery: 0.28, chainAfter: 0.06, range: 2.3, arc: deg(130), reaction: 'light', knockback: 2, poise: 14, lunge: 0.5 },
      { id: 'alder_3', animation: 'lunge', swing: SWING.THRUST, multiplier: 0.38, windup: 0.18, active: 0.24, recovery: 0.3, chainAfter: 0.06, range: 2.6, arc: deg(56), reaction: 'heavy', knockback: 1.2, poise: 10, lunge: 0.8, energyGain: 3, multiHit: { count: 2, interval: 0.12 } },
      { id: 'alder_4', animation: 'attack1', swing: SWING.RIGHT_TO_LEFT, multiplier: 0.76, windup: 0.2, active: 0.14, recovery: 0.34, chainAfter: 0.1, range: 2.6, arc: deg(200), reaction: 'heavy', knockback: 2.4, poise: 20, lunge: 0.6 },
      { id: 'alder_5', animation: 'attack3', swing: SWING.OVERHEAD, multiplier: 1.3, windup: 0.32, active: 0.1, recovery: 0.52, chainAfter: null, range: 2.7, arc: deg(70), height: 2.2, reaction: 'knockback', knockback: 11, poise: 40, lunge: 0.9 },
    ],
    // 起步處留下短暫火焰，讓追擊的對手付出代價
    dodge: { name: '焰步', distance: 4.5, duration: 0.4, invulnerableTo: 0.28, cooldown: 0.95 },
    skills: { skill1: 'ember_edge', skill2: 'ember_rush', ultimate: 'blazing_domain' },
    passive: { id: 'ember_heart', name: '焰心', description: '連續命中越多，每擊獲得的熱能越高；附刃期間打完整套連段會引爆目標。' },
    look: { hair: 0xd0202c, hairDark: 0x8c1220, eyes: '#ff8a2a', coat: 0x2a191f, coatTrim: 0xc8202b, inner: 0x16100f, legs: 0x1c1416, boots: 0x3a1218, metal: 0xf0b040 },
  }),
});
