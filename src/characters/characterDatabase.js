/**
 * 角色資料庫。每筆為一名「專屬技能已完成」的角色；
 * 尚未收錄的組合由 characterFactory 以屬性通用技能組成，並標示 exclusive: false。
 *
 * id 格式：屬性_武器_性別
 */
const define = (o) => Object.freeze({ ...o, skills: Object.freeze(o.skills), passive: Object.freeze(o.passive), look: Object.freeze(o.look) });

export const CHARACTER_DATABASE = Object.freeze({
  fire_sword_male: define({
    id: 'fire_sword_male',
    number: 19,
    name: '焰心・阿爾',
    personality: '沉著專注，火燒得越旺，他越冷靜。',
    description: '赤紅髮、黑紅制服、金色火焰飾件。',
    role: '爆發連段',
    difficulty: '中等',
    playstyle: '用連擊累積熱能，趁附刃時間打滿連段，再以火焰領域封鎖場地。',
    stats: { maxHp: 4400, attack: 112, defense: 96 },
    skills: { skill1: 'ember_edge', ultimate: 'blazing_domain' },
    passive: { id: 'ember_heart', name: '焰心', description: '連續命中越多，每擊獲得的熱能越高；附刃期間打完整套連段會引爆目標。' },
    look: { hair: 0xd0202c, hairDark: 0x8c1220, eyes: '#ff8a2a', coat: 0x2a191f, coatTrim: 0xc8202b, inner: 0x16100f, legs: 0x1c1416, boots: 0x3a1218, metal: 0xf0b040 },
  }),
});
