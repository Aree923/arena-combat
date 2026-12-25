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
const { RIGHT_TO_LEFT, LEFT_TO_RIGHT, OVERHEAD, THRUST } = SWING;

/** 近戰與射擊連段的共用預設；每段只寫出不同的部分 */
const slash = (o) => ({ swing: RIGHT_TO_LEFT, chainAfter: 0.08, reaction: 'light', knockback: 2, poise: 14, lunge: 0.5, ...o });
const shot = (style) => ({ projectile, ...o }) => ({
  kind: 'projectile', animation: style === 'arrow' ? 'bow1' : 'pistol1', height: 1.8, range: projectile.range, chainAfter: 0.06,
  reaction: 'flinch', knockback: 1.5, poise: 8, lunge: 0, moveScale: 0.5, ...o,
  projectile: Object.freeze({ style, thickness: 0.3, spawnDistance: 0.7, halfWidth: 0.14, ...projectile }),
});
const arrow = shot('arrow');
const bullet = shot('bullet');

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
    look: { face: { eyeTilt: 0.14, browTilt: 0.2, eyeOpen: 0.0445 },  design: 'alder', hair: 0xd22a30, hairDark: 0x9c1a26, eyes: '#ff8a2a', coat: 0x2c1c22, coatTrim: 0xc4202b, inner: 0x181112, legs: 0x241a1e, boots: 0x46161d, metal: 0xe9ad3c },
  }),

  thunder_bow_male: define({
    id: 'thunder_bow_male',
    number: 8,
    name: '雷羽・伊森',
    personality: '寡言謹慎，獵物進入視線前不會浪費一箭。',
    description: '藍紫髮、羽狀肩飾、發光箭袋。',
    role: '遠程爆發',
    difficulty: '中等',
    playstyle: '用連射疊滿三層雷印，再以傳雷箭一次引爆；被貼近時用羽躍後撤，留下雷羽陣阻擋追擊。',
    stats: { maxHp: 3900, attack: 74 },
    // 節奏：快、快、雙箭、貫雷
    combo: [
      arrow({ id: 'ethan_1', multiplier: 0.3, windup: 0.26, active: 0.05, recovery: 0.3, projectile: { speed: 30, range: 18 } }),
      arrow({ id: 'ethan_2', multiplier: 0.3, windup: 0.22, active: 0.05, recovery: 0.3, projectile: { speed: 30, range: 18 } }),
      arrow({ id: 'ethan_3', multiplier: 0.24, windup: 0.32, active: 0.16, recovery: 0.32, chainAfter: 0.1, energyGain: 3, waves: { count: 2, interval: 0.12 }, projectile: { speed: 30, range: 18 } }),
      arrow({ id: 'ethan_4', multiplier: 0.9, windup: 0.52, active: 0.06, recovery: 0.5, chainAfter: null, moveScale: 0.3, reaction: 'heavy', knockback: 6, poise: 28, projectile: { speed: 38, range: 24, halfWidth: 0.24, pierce: true } }),
    ],
    dodge: { name: '電羽步', distance: 5, duration: 0.32, invulnerableTo: 0.24, cooldown: 1 },
    skills: { skill1: 'ethan_chain', skill2: 'ethan_leap', ultimate: 'ethan_storm' },
    passive: { id: 'thunder_mark', name: '雷印', description: '箭矢命中疊加雷印（最多三層）；傳雷箭會消耗雷印，每層多引發一次傳導。閃避成功也會替對手加上一層。' },
    look: { face: { eyeTilt: 0.12, browTilt: 0.12, eyeOpen: 0.042, mouthCurve: 0.0006 },  design: 'ethan', hair: 0x6a5fd6, hairDark: 0x463a9e, eyes: '#8f7dff', coat: 0x2f2f66, coatTrim: 0x6a4fd0, inner: 0x1b1a30, legs: 0x3b3a5c, boots: 0x4a3a5e, metal: 0xc3cbe6, accent: 0xd9d4f2 },
  }),

  earth_greatsword_male: define({
    id: 'earth_greatsword_male',
    number: 27,
    name: '山嶽・多恩',
    personality: '話不多，說出口就一定做到。',
    description: '棕金髮、岩石重甲、山脈紋路。',
    role: '站場破韌',
    difficulty: '簡單',
    playstyle: '血量充足時最強：以石柱困住對手，再用帶霸體的突進與大劍重擊把人打到失衡。',
    stats: { maxHp: 4800, attack: 83, moveSpeed: 4.8 },
    // 節奏：慢而重，終結技震出三道餘震
    combo: [
      slash({ id: 'dorn_1', animation: 'attack1', multiplier: 1.7, windup: 0.34, active: 0.18, recovery: 0.42, chainAfter: 0.12, range: 3.1, arc: deg(180), reaction: 'heavy', knockback: 3.5, poise: 40, lunge: 1 }),
      slash({ id: 'dorn_2', animation: 'attack3', swing: OVERHEAD, multiplier: 2.0, windup: 0.38, active: 0.12, recovery: 0.46, chainAfter: 0.16, range: 3.1, arc: deg(80), height: 2.4, reaction: 'heavy', knockback: 3, poise: 44, lunge: 0.9 }),
      slash({ id: 'dorn_3', animation: 'attack3', kind: 'area', multiplier: 2.1, windup: 0.5, active: 0.32, recovery: 0.6, chainAfter: null, armor: true, radius: 2.8, height: 0.9, reaction: 'knockback', knockback: 9, poise: 60, lunge: 0.8, waves: { count: 3, interval: 0.1 }, strike: { place: 'forward', spacing: 1.9, skill: 'dorn_shock' } }),
    ],
    dodge: { name: '踏岩', distance: 3.4, duration: 0.38, invulnerableTo: 0.3, cooldown: 0.9 },
    skills: { skill1: 'dorn_pillars', skill2: 'dorn_charge', ultimate: 'dorn_colossus' },
    passive: { id: 'mountain_heart', name: '山嶽之心', description: 'HP 高於六成時，傷害 +12%、削韌 +30%。閃避起步會踏出震波。' },
    look: { face: { jawWidth: 1.18, chinLength: 0.147, eyeOpen: 0.041, browThickness: 0.0076, browHeight: 0.039, eyeTilt: 0.02 },  design: 'dorn', hair: 0xb98a3e, hairDark: 0x7d5826, eyes: '#c98a2b', coat: 0x5c4a3a, coatTrim: 0xa8622a, inner: 0x2f2822, legs: 0x5a5044, boots: 0x4a3828, metal: 0x9a9286, accent: 0x7b7166 },
  }),

  wind_daggers_female: define({
    id: 'wind_daggers_female',
    number: 40,
    name: '幻風・莉絲',
    personality: '愛捉弄人，總在你以為抓到她時笑著消失。',
    description: '淺青短髮、黑綠服裝、輕薄披帶。',
    role: '高速分身',
    difficulty: '困難',
    playstyle: '先放分身牽制，再瞬移到背後連擊；每次閃避都會讓下一擊多出一道風影，越會閃越強。',
    stats: { maxHp: 3800, attack: 72 },
    // 節奏：極快，雙刀交錯，最後穿刺
    combo: [
      slash({ id: 'lise_1', animation: 'attack1', multiplier: 0.6, windup: 0.1, active: 0.07, recovery: 0.18, chainAfter: 0.03, range: 1.9, arc: deg(120), knockback: 1.4, poise: 10 }),
      slash({ id: 'lise_2', animation: 'dagger2', swing: LEFT_TO_RIGHT, multiplier: 0.6, windup: 0.08, active: 0.07, recovery: 0.18, chainAfter: 0.03, range: 1.9, arc: deg(120), knockback: 1.4, poise: 10 }),
      slash({ id: 'lise_3', animation: 'attack2', swing: LEFT_TO_RIGHT, multiplier: 0.42, windup: 0.1, active: 0.18, recovery: 0.18, chainAfter: 0.04, range: 1.9, arc: deg(140), knockback: 1.2, poise: 8, energyGain: 3, multiHit: { count: 2, interval: 0.09 } }),
      slash({ id: 'lise_4', animation: 'dagger4', multiplier: 0.66, windup: 0.1, active: 0.07, recovery: 0.18, chainAfter: 0.03, range: 1.9, arc: deg(140), knockback: 1.4, poise: 10 }),
      slash({ id: 'lise_5', animation: 'dagger2', swing: LEFT_TO_RIGHT, multiplier: 0.66, windup: 0.08, active: 0.07, recovery: 0.2, chainAfter: 0.05, range: 1.9, arc: deg(140), knockback: 1.4, poise: 10 }),
      slash({ id: 'lise_6', animation: 'dagger5', swing: THRUST, multiplier: 1.6, windup: 0.18, active: 0.1, recovery: 0.36, chainAfter: null, range: 2.2, arc: deg(80), reaction: 'knockback', knockback: 8, poise: 26, lunge: 1.2 }),
    ],
    dodge: { name: '幻步', distance: 5, duration: 0.36, invulnerableTo: 0.28, cooldown: 0.78 },
    skills: { skill1: 'lise_twins', skill2: 'lise_blink', ultimate: 'lise_myriad' },
    passive: { id: 'wind_shadow', name: '風影', description: '閃避後 3 秒內，下一次普攻命中會有風影追加一擊；閃過攻擊時追加兩擊。' },
    look: { face: { eyeTilt: 0.15, mouthCurve: 0.0052, browTilt: 0.08 },  design: 'lise', hair: 0x7fcfbf, hairDark: 0x4a9e90, eyes: '#2fa58c', coat: 0x1d2b28, coatTrim: 0x2b9f7c, inner: 0x101816, legs: 0x26382f, boots: 0x286b57, metal: 0xc6dfd6, accent: 0x256152 },
  }),

  water_pistol_female: define({
    id: 'water_pistol_female',
    number: 53,
    name: '雨星・艾米',
    personality: '開朗又細心，連下雨的位置都算好了。',
    description: '淡藍髮、白色科技服、雨滴裝飾。',
    role: '場地控制',
    difficulty: '簡單',
    playstyle: '鋪好水域再開火，水域中的每一發都更痛；囚星泡困住想靠近的對手，暴雨則追著人下。',
    stats: { maxHp: 3800, attack: 66 },
    // 節奏：三連點射、雙發、水彈
    combo: [
      ...[1, 2, 3].map((n) => bullet({ id: `amy_${n}`, multiplier: 0.19, windup: n === 1 ? 0.17 : 0.09, active: 0.05, recovery: 0.26, knockback: 1, projectile: { speed: 36, range: 11 } })),
      bullet({ id: 'amy_4', multiplier: 0.17, windup: 0.14, active: 0.12, recovery: 0.28, energyGain: 3, waves: { count: 2, interval: 0.08 }, projectile: { speed: 36, range: 11 } }),
      bullet({ id: 'amy_5', multiplier: 0.62, windup: 0.3, active: 0.05, recovery: 0.5, chainAfter: null, moveScale: 0.3, reaction: 'light', knockback: 4, poise: 20, projectile: { style: 'orb', speed: 20, range: 13, halfWidth: 0.4 } }),
    ],
    dodge: { name: '滑水', distance: 4.4, duration: 0.46, invulnerableTo: 0.32, cooldown: 1 },
    skills: { skill1: 'amy_pool', skill2: 'amy_bubble', ultimate: 'amy_downpour' },
    passive: { id: 'rain_domain', name: '雨域', description: '自己或對手身處你的水域時，攻擊傷害 +20%。閃避起步會留下一小灘水窪。' },
    look: { face: { eyeOpen: 0.058, eyeTilt: -0.02, browTilt: -0.06, mouthCurve: 0.005 },  design: 'amy', hair: 0x9fcdf0, hairDark: 0x6fa6d8, eyes: '#3f8fe0', coat: 0xeef2fa, coatTrim: 0x3f93e0, inner: 0x2b3d5c, legs: 0x34486a, boots: 0xe2e9f4, metal: 0xaec3dc },
  }),

  physical_axe_female: define({
    id: 'physical_axe_female',
    number: 72,
    name: '戰歌・蕾雅',
    personality: '嗓門大、膽子更大，越打越興奮。',
    description: '深灰長髮、紅黑重裝、金屬紋飾。',
    role: '蓄積爆發',
    difficulty: '中等',
    playstyle: '用重攻擊累積戰意，看準時機以戰歌衝擊或終章一次傾瀉；飛斧去回各打一次，逼對手離開。',
    stats: { maxHp: 4900, attack: 98 },
    // 節奏：橫掃、雙旋斬、反掃、躍劈
    combo: [
      slash({ id: 'leia_1', animation: 'attack1', multiplier: 1.4, windup: 0.23, active: 0.14, recovery: 0.34, chainAfter: 0.1, range: 2.7, arc: deg(200), reaction: 'heavy', knockback: 3, poise: 28, lunge: 0.8 }),
      slash({ id: 'leia_2', animation: 'attack2', swing: LEFT_TO_RIGHT, multiplier: 0.8, windup: 0.2, active: 0.3, recovery: 0.32, chainAfter: 0.1, range: 2.7, arc: deg(240), knockback: 1.5, poise: 16, lunge: 0.7, energyGain: 3, multiHit: { count: 2, interval: 0.15 } }),
      slash({ id: 'leia_3', animation: 'attack1', multiplier: 1.4, windup: 0.22, active: 0.14, recovery: 0.36, chainAfter: 0.12, range: 2.8, arc: deg(200), reaction: 'heavy', knockback: 2.5, poise: 28, lunge: 0.6 }),
      slash({ id: 'leia_4', animation: 'attack3', kind: 'area', multiplier: 2.3, windup: 0.42, active: 0.1, recovery: 0.55, chainAfter: null, armor: true, radius: 2.8, height: 0.9, reaction: 'knockback', knockback: 11, poise: 48, lunge: 1.1 }),
    ],
    dodge: { name: '迎擊步', distance: 3.7, duration: 0.36, invulnerableTo: 0.28, cooldown: 0.95, counterWindow: 2.2, evadeResource: 12 },
    skills: { skill1: 'leia_warcry', skill2: 'leia_throw', ultimate: 'leia_anthem' },
    passive: { id: 'war_song', name: '戰歌', description: '重攻擊命中額外獲得 18 戰意；戰意達 50 以上時，削韌 +25%。閃避成功後的反擊時間較長。' },
    look: { face: { eyeTilt: 0.18, browTilt: 0.18, eyeOpen: 0.051, browThickness: 0.0052, mouthWidth: 0.037 },  design: 'leia', hair: 0x63636f, hairDark: 0x42424d, eyes: '#c8323a', coat: 0x2b2024, coatTrim: 0xb0232c, inner: 0x181316, legs: 0x2a2125, boots: 0x2e2226, metal: 0xaab0bd },
  }),
});
