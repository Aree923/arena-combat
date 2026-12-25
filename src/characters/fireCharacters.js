import { SWING } from '../weapons/weaponDefinitions.js';
import { arrow, bullet, define, deg, slash } from './define.js';

/** 火屬性角色（19 阿爾以外的 11 名）。欄位說明見 characterDatabase.js */
const { LEFT_TO_RIGHT, OVERHEAD, THRUST } = SWING;

export const FIRE_CHARACTERS = {
  fire_bow_male: define({
    id: 'fire_bow_male', number: 20, name: '赤羽・索恩',
    personality: '沉得住氣的老獵人，喜歡等對手自己走進射程。',
    description: '橘紅髮、火鳥羽飾、紅金長衣。',
    role: '瞄準範圍輸出', difficulty: '中等',
    playstyle: '用箭雨封住去路，再打滿連段，讓最後一箭大範圍引爆；閃避後的第一箭必定爆炸，火鳥去回各打一次。',
    stats: { maxHp: 3800, attack: 65 },
    // 節奏：沉、沉、三箭齊射、爆頭一箭
    combo: [
      arrow({ id: 'thorne_1', multiplier: 0.32, windup: 0.32, active: 0.05, recovery: 0.3, projectile: { speed: 31, range: 20 } }),
      arrow({ id: 'thorne_2', multiplier: 0.32, windup: 0.3, active: 0.05, recovery: 0.3, projectile: { speed: 31, range: 20 } }),
      arrow({ id: 'thorne_3', multiplier: 0.22, windup: 0.4, active: 0.08, recovery: 0.36, chainAfter: 0.12, energyGain: 3, waves: { count: 3, interval: 0.02 }, projectile: { speed: 29, range: 13, spread: [-0.1, 0, 0.1] } }),
      arrow({ id: 'thorne_4', multiplier: 0.86, windup: 0.56, active: 0.06, recovery: 0.5, chainAfter: null, moveScale: 0.3, reaction: 'heavy', knockback: 5, poise: 28, projectile: { speed: 36, range: 24, halfWidth: 0.24 } }),
    ],
    dodge: { name: '赤羽步', distance: 4.8, duration: 0.38, invulnerableTo: 0.27, cooldown: 1 },
    skills: { skill1: 'thorne_blaze', skill2: 'thorne_rain', ultimate: 'thorne_bird' },
    passive: { id: 'fire_hunter', name: '獵焰', description: '箭矢命中累積瞄準（最多三層），連段的最後一箭會爆炸，層數越多範圍越大。閃避後 2.6 秒內的下一箭必定爆炸。' },
    look: { design: 'thorne', glow: 0xff6a1e, face: { eyeTilt: 0.08, browTilt: 0.06, eyeOpen: 0.041, jawWidth: 1.06 }, hair: 0xe0612a, hairDark: 0xa13a1c, eyes: '#e0a02a', coat: 0x96281f, coatTrim: 0xdca03a, inner: 0x3a211c, legs: 0x4a3328, boots: 0x5a3622, metal: 0xe2b04a, accent: 0xc9502a },
  }),

  fire_greatsword_male: define({
    id: 'fire_greatsword_male', number: 21, name: '熔岩・德洛',
    personality: '脾氣像熔岩，流得慢，但沒有人擋得住。',
    description: '深紅髮、熔岩紋重甲、橘色發光裂紋。',
    role: '熔岩佔地', difficulty: '簡單',
    playstyle: '一路把地面變成熔岩，逼對手換位；累積三層熔核後打完整套連段，核心迸裂能直接打出失衡。',
    stats: { maxHp: 5200, attack: 87, moveSpeed: 4.7 },
    // 節奏：沉重的反掃、下劈、砸出熔池
    combo: [
      slash({ id: 'delo_1', animation: 'attack2', swing: LEFT_TO_RIGHT, multiplier: 1.72, windup: 0.36, active: 0.18, recovery: 0.44, chainAfter: 0.12, range: 3.1, arc: deg(170), reaction: 'heavy', knockback: 3, poise: 38, lunge: 1 }),
      slash({ id: 'delo_2', animation: 'attack1', multiplier: 1.8, windup: 0.32, active: 0.18, recovery: 0.46, chainAfter: 0.16, range: 3.1, arc: deg(170), reaction: 'heavy', knockback: 3, poise: 38, lunge: 0.9 }),
      slash({ id: 'delo_3', animation: 'attack3', kind: 'area', multiplier: 2.2, windup: 0.52, active: 0.14, recovery: 0.62, chainAfter: null, armor: true, radius: 2.8, height: 0.9, reaction: 'knockback', knockback: 8, poise: 56, lunge: 0.9, waves: { count: 1, interval: 0 }, strike: { place: 'forward', spacing: 2.4, skill: 'delo_quake' } }),
    ],
    dodge: { name: '沉步', distance: 3.4, duration: 0.4, invulnerableTo: 0.31, cooldown: 0.98 },
    skills: { skill1: 'delo_pillar', skill2: 'delo_drag', ultimate: 'delo_tide' },
    passive: { id: 'molten_core', name: '熔核', description: '沉重的招式命中會累積熔核；滿三層後，連段終結技會引發大範圍迸裂。踩進熔岩的對手會變慢。' },
    look: { design: 'delo', glow: 0xff5212, face: { jawWidth: 1.22, chinLength: 0.149, eyeOpen: 0.039, browThickness: 0.0082, browHeight: 0.037, eyeTilt: 0.05, browTilt: 0.16 }, hair: 0x8a2320, hairDark: 0x5a1618, eyes: '#ff8a2a', coat: 0x3d3533, coatTrim: 0xd4571c, inner: 0x211a1a, legs: 0x3a302e, boots: 0x2d2524, metal: 0x6b5d59, accent: 0x51433f },
  }),

  fire_daggers_male: define({
    id: 'fire_daggers_male', number: 22, name: '燼影・卡洛',
    personality: '幾乎不說話，出現時通常已經結束了。',
    description: '黑紅髮、暗色短衣、橘色火焰紋路。',
    role: '疊層引爆', difficulty: '困難',
    playstyle: '用快刀把燼痕疊到五層，再以引燼一次炸開；留影能換到背後，原地的殘影會替你收尾。',
    stats: { maxHp: 3800, attack: 71 },
    // 節奏：快、快、雙連刺、反手、交叉穿心
    combo: [
      slash({ id: 'calo_1', animation: 'dagger2', swing: LEFT_TO_RIGHT, multiplier: 0.55, windup: 0.1, active: 0.07, recovery: 0.18, chainAfter: 0.03, range: 1.9, arc: deg(120), knockback: 1.4, poise: 9 }),
      slash({ id: 'calo_2', animation: 'attack1', multiplier: 0.55, windup: 0.08, active: 0.07, recovery: 0.18, chainAfter: 0.03, range: 1.9, arc: deg(120), knockback: 1.4, poise: 9 }),
      slash({ id: 'calo_3', animation: 'lunge', swing: THRUST, multiplier: 0.4, windup: 0.12, active: 0.18, recovery: 0.2, chainAfter: 0.05, range: 2.1, arc: deg(70), knockback: 0.8, poise: 8, energyGain: 3, multiHit: { count: 2, interval: 0.09 } }),
      slash({ id: 'calo_4', animation: 'dagger4', multiplier: 0.62, windup: 0.1, active: 0.07, recovery: 0.2, chainAfter: 0.04, range: 1.9, arc: deg(140), knockback: 1.4, poise: 10 }),
      slash({ id: 'calo_5', animation: 'dagger5', swing: THRUST, multiplier: 1.4, windup: 0.18, active: 0.1, recovery: 0.36, chainAfter: null, range: 2.2, arc: deg(80), reaction: 'heavy', knockback: 5, poise: 26, lunge: 1.2 }),
    ],
    dodge: { name: '燼步', distance: 4.8, duration: 0.3, invulnerableTo: 0.23, cooldown: 0.76 },
    skills: { skill1: 'calo_trace', skill2: 'calo_ignite', ultimate: 'calo_eclipse' },
    passive: { id: 'cinder_mark', name: '燼痕', description: '普攻與殘影命中疊加燼痕（最多五層），層數越多灼燒越痛；引燼與終燼會把每一層都引爆。' },
    look: { design: 'calo', glow: 0xff4a2a, face: { eyeTilt: 0.17, browTilt: 0.12, eyeOpen: 0.04, mouthCurve: -0.001 }, hair: 0x4a1c20, hairDark: 0x2a1216, eyes: '#ff5a30', coat: 0x29242b, coatTrim: 0xd8552a, inner: 0x161318, legs: 0x2b2730, boots: 0x201c22, metal: 0x8d8a96, accent: 0x47303a },
  }),

  fire_pistol_male: define({
    id: 'fire_pistol_male', number: 23, name: '日耀・雷恩',
    personality: '自信又愛現，開槍前一定先擺好姿勢。',
    description: '金橘髮、白金外套、太陽圖騰。',
    role: '熱能壓制', difficulty: '中等',
    playstyle: '貼近持續開火，把熱能撐在六成以上就會過熱增傷；跑動會散熱，要在走位和火力之間取捨。',
    stats: { maxHp: 3800, attack: 65, moveSpeed: 5.4 },
    ownResource: true,
    // 節奏：雙點、雙點、貫穿重彈
    combo: [
      bullet({ id: 'rein_1', multiplier: 0.2, windup: 0.16, active: 0.05, recovery: 0.24, projectile: { speed: 38, range: 11 } }),
      bullet({ id: 'rein_2', multiplier: 0.17, windup: 0.1, active: 0.1, recovery: 0.24, energyGain: 3, waves: { count: 2, interval: 0.07 }, projectile: { speed: 38, range: 11 } }),
      bullet({ id: 'rein_3', multiplier: 0.17, windup: 0.1, active: 0.16, recovery: 0.26, energyGain: 3, waves: { count: 3, interval: 0.06 }, projectile: { speed: 38, range: 11 } }),
      bullet({ id: 'rein_4', multiplier: 0.72, windup: 0.3, active: 0.05, recovery: 0.48, chainAfter: null, moveScale: 0.3, reaction: 'heavy', knockback: 5, poise: 24, projectile: { speed: 42, range: 14, halfWidth: 0.26, pierce: true } }),
    ],
    dodge: { name: '耀步', distance: 4.7, duration: 0.4, invulnerableTo: 0.28, cooldown: 0.94 },
    skills: { skill1: 'rein_orb', skill2: 'rein_slide', ultimate: 'rein_sun' },
    passive: { id: 'solar_heat', name: '過熱', description: '熱能達六成時，傷害提高 18%。跑動時熱能會緩慢下降。' },
    look: { design: 'rein', glow: 0xff9a1a, light: 0xffefb0, face: { eyeTilt: 0.1, browTilt: 0.02, eyeOpen: 0.046, mouthCurve: 0.005 }, hair: 0xf0a03c, hairDark: 0xc0702a, eyes: '#e88a1a', coat: 0xf3ead9, coatTrim: 0xe0a236, inner: 0x4a3340, legs: 0xe2d6c4, boots: 0x6a4630, metal: 0xecb94a, accent: 0xd96a24 },
  }),

  fire_axe_male: define({
    id: 'fire_axe_male', number: 24, name: '炎獄・布魯克',
    personality: '火山監牢的獄卒，從來沒有讓人逃走過。',
    description: '暗橘髮、黑金裝甲、火山裂紋。',
    role: '拘束灼燒', difficulty: '簡單',
    playstyle: '用熾鏈把對手拖到面前，再打完整套連段烙印；燃燒和烙印會同時跳動，拉長戰鬥對你有利。',
    stats: { maxHp: 5200, attack: 97, moveSpeed: 4.7 },
    // 節奏：下劈、橫掃、雙旋重掃
    combo: [
      slash({ id: 'bruk_1', animation: 'attack3', swing: OVERHEAD, multiplier: 1.45, windup: 0.28, active: 0.12, recovery: 0.36, chainAfter: 0.1, range: 2.7, arc: deg(80), height: 2.3, reaction: 'heavy', knockback: 2, poise: 32, lunge: 0.9 }),
      slash({ id: 'bruk_2', animation: 'attack1', multiplier: 1.5, windup: 0.24, active: 0.14, recovery: 0.36, chainAfter: 0.12, range: 2.7, arc: deg(210), reaction: 'heavy', knockback: 2.5, poise: 30, lunge: 0.7 }),
      slash({ id: 'bruk_3', animation: 'attack2', swing: LEFT_TO_RIGHT, multiplier: 1.6, windup: 0.4, active: 0.32, recovery: 0.56, chainAfter: null, armor: true, range: 2.9, arc: deg(250), reaction: 'knockback', knockback: 9, poise: 40, lunge: 1, multiHit: { count: 2, interval: 0.17 }, early: { multiplier: 1.0, reaction: 'heavy', knockback: 0.8, poise: 20 } }),
    ],
    dodge: { name: '獄步', distance: 3.6, duration: 0.37, invulnerableTo: 0.29, cooldown: 0.96 },
    skills: { skill1: 'bruk_quake', skill2: 'bruk_chain', ultimate: 'bruk_volcano' },
    passive: { id: 'inferno_brand', name: '獄火烙印', description: '連段終結技與熾鏈會烙印對手五秒，與燃燒同時造成持續傷害。' },
    look: { design: 'bruk', glow: 0xff5a18, face: { jawWidth: 1.2, chinLength: 0.147, eyeOpen: 0.04, browThickness: 0.0078, browHeight: 0.037, browTilt: 0.2 }, skin: 0xd9a27e, hair: 0xb5562a, hairDark: 0x73331d, eyes: '#ffb02a', coat: 0x272126, coatTrim: 0xc98a2c, inner: 0x171316, legs: 0x3a2c2a, boots: 0x33241f, metal: 0xc79a3e, accent: 0x5b2a20 },
  }),

  fire_sword_female: define({
    id: 'fire_sword_female', number: 55, name: '赤焰・艾娜',
    personality: '好勝的決鬥家，輸了一招就要連贏三招回來。',
    description: '赤紅長髮、黑金短披風、火焰髮飾。',
    role: '突刺連擊', difficulty: '中等',
    playstyle: '先用焰紋強化，再以刺擊快速打完五次普攻；熱能達四成時，整套連段會多一道火柱收尾。',
    stats: { maxHp: 4100, attack: 79 },
    ownResource: true,
    // 節奏：刺、刺、回斬、三連刺、上挑劈落
    combo: [
      slash({ id: 'aina_1', animation: 'lunge', swing: THRUST, multiplier: 0.54, windup: 0.15, active: 0.09, recovery: 0.26, chainAfter: 0.05, range: 2.6, arc: deg(56), knockback: 1.2, poise: 12, lunge: 0.9 }),
      slash({ id: 'aina_2', animation: 'attack2', swing: LEFT_TO_RIGHT, multiplier: 0.58, windup: 0.13, active: 0.1, recovery: 0.27, chainAfter: 0.05, range: 2.3, arc: deg(130), knockback: 1.4, poise: 13 }),
      slash({ id: 'aina_3', animation: 'attack1', multiplier: 0.6, windup: 0.14, active: 0.1, recovery: 0.28, chainAfter: 0.06, range: 2.4, arc: deg(150), knockback: 1.4, poise: 14 }),
      slash({ id: 'aina_4', animation: 'lunge', swing: THRUST, multiplier: 0.32, windup: 0.16, active: 0.3, recovery: 0.28, chainAfter: 0.08, range: 2.7, arc: deg(56), knockback: 0.8, poise: 8, energyGain: 3, multiHit: { count: 3, interval: 0.1 } }),
      slash({ id: 'aina_5', animation: 'attack3', swing: OVERHEAD, multiplier: 1.2, windup: 0.28, active: 0.1, recovery: 0.48, chainAfter: null, range: 2.6, arc: deg(70), height: 2.4, reaction: 'heavy', knockback: 4, poise: 32, lunge: 1 }),
    ],
    dodge: { name: '赤焰旋步', distance: 4.4, duration: 0.35, invulnerableTo: 0.26, cooldown: 0.88, evadeResource: 18 },
    skills: { skill1: 'aina_crest', skill2: 'aina_moons', ultimate: 'aina_finale' },
    passive: { id: 'crimson_pride', name: '赤焰之傲', description: '打完整套連段時消耗 40 熱能，追加一道火柱。閃避成功額外獲得熱能。' },
    look: { design: 'aina', glow: 0xff4630, face: { eyeTilt: 0.18, browTilt: 0.16, eyeOpen: 0.052, mouthCurve: 0.002 }, hair: 0xd8262c, hairDark: 0x9a1722, eyes: '#ff6a2a', coat: 0x211b20, coatTrim: 0xd9a036, inner: 0x5e1a20, legs: 0x201a1f, boots: 0x2a2024, metal: 0xe6b84e, accent: 0xb3202a },
  }),

  fire_bow_female: define({
    id: 'fire_bow_female', number: 56, name: '鳳羽・菲爾',
    personality: '溫柔莊重的鳳凰巫女，相信火焰能帶來新生。',
    description: '橘紅長髮、紅金羽衣、鳳凰頭飾。',
    role: '追蹤續戰', difficulty: '簡單',
    playstyle: '火羽會自己找人，專心走位就好；被貼近時用浴火彈開並回復，瀕死時還能重生一次。',
    stats: { maxHp: 3500, attack: 60 },
    // 節奏：雙羽、雙羽、追羽、鳳鳴一箭
    combo: [
      arrow({ id: 'phil_1', multiplier: 0.18, windup: 0.24, active: 0.12, recovery: 0.28, energyGain: 3, waves: { count: 2, interval: 0.09 }, projectile: { speed: 26, range: 17 } }),
      arrow({ id: 'phil_2', multiplier: 0.18, windup: 0.2, active: 0.12, recovery: 0.28, energyGain: 3, waves: { count: 2, interval: 0.09 }, projectile: { speed: 26, range: 17 } }),
      arrow({ id: 'phil_3', multiplier: 0.36, windup: 0.32, active: 0.05, recovery: 0.32, chainAfter: 0.1, projectile: { speed: 19, range: 18, turnRate: 2.4, halfWidth: 0.2 } }),
      arrow({ id: 'phil_4', multiplier: 0.9, windup: 0.5, active: 0.06, recovery: 0.48, chainAfter: null, moveScale: 0.3, reaction: 'heavy', knockback: 5, poise: 26, projectile: { speed: 30, range: 22, halfWidth: 0.24, turnRate: 0.8 } }),
    ],
    dodge: { name: '鳳翔', distance: 5.2, duration: 0.46, invulnerableTo: 0.33, cooldown: 1.04 },
    skills: { skill1: 'phil_plumes', skill2: 'phil_bath', ultimate: 'phil_phoenix' },
    passive: { id: 'phoenix_ember', name: '浴火重生', description: 'HP 首次低於三成時，震開對手並回復生命（每場一次）。連段的最後一箭命中會留下火場。' },
    look: { design: 'phil', glow: 0xff7a34, light: 0xffe6a8, face: { eyeOpen: 0.055, eyeTilt: 0.04, browTilt: -0.05, mouthCurve: 0.004 }, hair: 0xe8683a, hairDark: 0xb24426, eyes: '#e8a030', coat: 0xc23a2c, coatTrim: 0xeab84a, inner: 0xf5e6d2, legs: 0xf0dcc6, boots: 0xa23326, metal: 0xf0c050, accent: 0xf0a040 },
  }),

  fire_greatsword_female: define({
    id: 'fire_greatsword_female', number: 57, name: '熾陽・薇恩',
    personality: '正直到有點固執的太陽騎士，喜歡正面迎戰。',
    description: '橘金短髮、紅黑重甲、太陽紋路。',
    role: '近身壓迫', difficulty: '中等',
    playstyle: '打完整套連段或閃避成功會點亮日輪，貼著對手就能持續灼傷；躍斬與火浪負責追人和削韌。',
    stats: { maxHp: 4700, attack: 73, moveSpeed: 4.9 },
    // 節奏：橫掃、雙旋斬、躍劈
    combo: [
      slash({ id: 'vayne_1', animation: 'attack1', multiplier: 1.6, windup: 0.3, active: 0.16, recovery: 0.4, chainAfter: 0.12, range: 3, arc: deg(170), reaction: 'heavy', knockback: 3, poise: 36, lunge: 1 }),
      slash({ id: 'vayne_2', animation: 'attack2', swing: LEFT_TO_RIGHT, multiplier: 1.0, windup: 0.28, active: 0.34, recovery: 0.42, chainAfter: 0.14, range: 3, arc: deg(260), reaction: 'heavy', knockback: 1.5, poise: 22, lunge: 0.9, energyGain: 3, multiHit: { count: 2, interval: 0.17 } }),
      slash({ id: 'vayne_3', animation: 'attack3', swing: OVERHEAD, multiplier: 2.6, windup: 0.46, active: 0.12, recovery: 0.6, chainAfter: null, armor: true, range: 3.3, arc: deg(80), height: 2.6, reaction: 'knockback', knockback: 11, poise: 56, lunge: 1.4 }),
    ],
    dodge: { name: '日耀迴步', distance: 3.8, duration: 0.38, invulnerableTo: 0.29, cooldown: 0.95 },
    skills: { skill1: 'vayne_surge', skill2: 'vayne_leap', ultimate: 'vayne_core' },
    passive: { id: 'sun_crest', name: '日輪', description: '連段終結技命中，或閃避成功時，點亮跟隨自身的日輪四秒，持續灼傷附近的對手。' },
    look: { design: 'vayne', glow: 0xff8a1e, light: 0xffeaa6, face: { eyeTilt: 0.12, browTilt: 0.1, eyeOpen: 0.05, browThickness: 0.0056 }, hair: 0xf2a247, hairDark: 0xc4752c, eyes: '#f0a020', coat: 0xb02a26, coatTrim: 0xe8b13e, inner: 0x211a1e, legs: 0x2a2126, boots: 0x8f2422, metal: 0xe3b452, accent: 0x2b2228 },
  }),

  fire_daggers_female: define({
    id: 'fire_daggers_female', number: 58, name: '焰舞・莉娜',
    personality: '把戰鬥當成表演，觀眾越多跳得越起勁。',
    description: '橘紅短髮、黑紅服裝、火焰緞帶。',
    role: '節奏連舞', difficulty: '中等',
    playstyle: '一直打、一直命中就會越跳越快；旋舞纏住對手，殘焰會踩著拍子補上下一擊。',
    stats: { maxHp: 3900, attack: 70 },
    // 節奏：一、二、旋身雙擊、三、四、謝幕
    combo: [
      slash({ id: 'lina_1', animation: 'attack1', multiplier: 0.52, windup: 0.1, active: 0.07, recovery: 0.19, chainAfter: 0.03, range: 1.9, arc: deg(130), knockback: 1.2, poise: 9 }),
      slash({ id: 'lina_2', animation: 'dagger2', swing: LEFT_TO_RIGHT, multiplier: 0.52, windup: 0.09, active: 0.07, recovery: 0.19, chainAfter: 0.03, range: 1.9, arc: deg(130), knockback: 1.2, poise: 9 }),
      slash({ id: 'lina_3', animation: 'dagger4', multiplier: 0.4, windup: 0.12, active: 0.22, recovery: 0.2, chainAfter: 0.05, range: 2.1, arc: deg(300), knockback: 0.8, poise: 8, energyGain: 3, multiHit: { count: 2, interval: 0.12 } }),
      slash({ id: 'lina_4', animation: 'attack2', swing: LEFT_TO_RIGHT, multiplier: 0.58, windup: 0.1, active: 0.07, recovery: 0.2, chainAfter: 0.04, range: 1.9, arc: deg(130), knockback: 1.2, poise: 10 }),
      slash({ id: 'lina_5', animation: 'dagger2', swing: LEFT_TO_RIGHT, multiplier: 0.58, windup: 0.09, active: 0.07, recovery: 0.2, chainAfter: 0.05, range: 1.9, arc: deg(130), knockback: 1.2, poise: 10 }),
      slash({ id: 'lina_6', animation: 'dagger5', swing: THRUST, multiplier: 1.35, windup: 0.18, active: 0.1, recovery: 0.36, chainAfter: null, range: 2.2, arc: deg(90), reaction: 'knockback', knockback: 7, poise: 24, lunge: 1.2 }),
    ],
    dodge: { name: '舞焰步', distance: 4.6, duration: 0.42, invulnerableTo: 0.31, cooldown: 0.82 },
    skills: { skill1: 'lina_whirl', skill2: 'lina_beats', ultimate: 'lina_dance' },
    passive: { id: 'fire_steps', name: '舞步', description: '每命中兩次疊一層舞步（最多五層），每層普攻加快 5%；被擊退或三秒沒命中就會亂掉。' },
    look: { design: 'lina', glow: 0xff5a28, face: { eyeTilt: 0.1, mouthCurve: 0.0056, eyeOpen: 0.056, browTilt: 0.02 }, hair: 0xf07038, hairDark: 0xb64424, eyes: '#ff5a36', coat: 0x2a1b20, coatTrim: 0xe04a2a, inner: 0x7a1c24, legs: 0x2c1d22, boots: 0x6a1d22, metal: 0xe8b450, accent: 0xc8322a },
  }),

  fire_pistol_female: define({
    id: 'fire_pistol_female', number: 59, name: '日炎・艾薇',
    personality: '冷靜的研究員，連自己的心跳都要計算。',
    description: '金橘長髮、白金科技服、太陽核心飾品。',
    role: '遠程持續輸出', difficulty: '簡單',
    playstyle: '開著浮游光核保持距離，連續命中會逐層校準；彈幕逼人走位，光柱則一道比一道大。',
    stats: { maxHp: 3800, attack: 72 },
    // 節奏：四連速射、貫穿光束
    combo: [
      ...[1, 2, 3, 4].map((n) => bullet({ id: `evi_${n}`, multiplier: 0.18, windup: n === 1 ? 0.16 : 0.08, active: 0.05, recovery: 0.24, knockback: 0.8, poise: 7, energyGain: 4, projectile: { speed: 42, range: 13 } })),
      bullet({ id: 'evi_5', multiplier: 0.66, windup: 0.34, active: 0.05, recovery: 0.48, chainAfter: null, moveScale: 0.3, reaction: 'light', knockback: 3, poise: 20, projectile: { speed: 50, range: 18, halfWidth: 0.24, pierce: true } }),
    ],
    dodge: { name: '光躍', distance: 5, duration: 0.34, invulnerableTo: 0.25, cooldown: 1.02 },
    skills: { skill1: 'evi_barrage', skill2: 'evi_cores', ultimate: 'evi_corona' },
    passive: { id: 'calibration', name: '校準', description: '連續命中疊加校準（最多六層），每層傷害提高 3%；三秒沒有命中就會重來。' },
    look: { design: 'evi', glow: 0xffa01e, light: 0xfff0bc, face: { eyeOpen: 0.05, eyeTilt: 0.02, browTilt: 0, mouthCurve: 0 }, hair: 0xf3b25a, hairDark: 0xcb8036, eyes: '#ff9a20', coat: 0xf4f0ea, coatTrim: 0xe2a43c, inner: 0x3a3140, legs: 0x3f3646, boots: 0xe9e2d8, metal: 0xe8c069, accent: 0xd8d0c8 },
  }),

  fire_axe_female: define({
    id: 'fire_axe_female', number: 60, name: '火山・芮卡',
    personality: '豪爽的採礦人，覺得沒有一斧頭解決不了的事。',
    description: '暗紅長髮、黑金重裝、熔岩晶體。',
    role: '蓄晶爆發', difficulty: '中等',
    playstyle: '用整套連段和熔晶雷採集熔晶，存滿三顆再放地裂，一路連炸；熔晶雷可以預先丟在對手的退路上。',
    stats: { maxHp: 4800, attack: 94 },
    // 節奏：橫掃、反掃、下劈、砸地
    combo: [
      slash({ id: 'rika_1', animation: 'attack2', swing: LEFT_TO_RIGHT, multiplier: 1.2, windup: 0.22, active: 0.13, recovery: 0.33, chainAfter: 0.08, range: 2.6, arc: deg(190), reaction: 'heavy', knockback: 2, poise: 25, lunge: 0.8 }),
      slash({ id: 'rika_2', animation: 'attack1', multiplier: 1.25, windup: 0.2, active: 0.13, recovery: 0.34, chainAfter: 0.1, range: 2.6, arc: deg(190), reaction: 'heavy', knockback: 2, poise: 25, lunge: 0.7 }),
      slash({ id: 'rika_3', animation: 'attack3', swing: OVERHEAD, multiplier: 1.35, windup: 0.26, active: 0.12, recovery: 0.36, chainAfter: 0.12, range: 2.8, arc: deg(80), height: 2.3, reaction: 'heavy', knockback: 1.5, poise: 28, lunge: 0.8 }),
      slash({ id: 'rika_4', animation: 'attack3', kind: 'area', multiplier: 2.1, windup: 0.44, active: 0.1, recovery: 0.56, chainAfter: null, armor: true, radius: 2.8, height: 0.9, reaction: 'knockback', knockback: 10, poise: 46, lunge: 1 }),
    ],
    dodge: { name: '踏熔步', distance: 3.9, duration: 0.36, invulnerableTo: 0.28, cooldown: 0.92 },
    skills: { skill1: 'rika_fissure', skill2: 'rika_mines', ultimate: 'rika_eruption' },
    passive: { id: 'magma_miner', name: '採晶', description: '連段終結技與熔晶雷命中可採到熔晶（最多三顆），火山地裂命中時每顆多炸一次；帶著熔晶貼身時削韌提高 12%。' },
    look: { design: 'rika', glow: 0xff3c1c, face: { eyeTilt: 0.08, browTilt: 0.12, eyeOpen: 0.05, mouthWidth: 0.038, mouthCurve: 0.004, browThickness: 0.0056 }, skin: 0xeebb98, hair: 0x8f2a2c, hairDark: 0x5c181e, eyes: '#ff7a2a', coat: 0x2f262a, coatTrim: 0xcf9434, inner: 0x5a4238, legs: 0x4a3a34, boots: 0x3a2a24, metal: 0xc99a44, accent: 0x7a3a2c },
  }),
};
