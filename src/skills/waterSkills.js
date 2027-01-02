import { CHASE, kit } from './kitFactory.js';

const ICE = { pillar: 1 };
const FALL = { falling: true };

/** 水屬性角色（53 艾米以外的 11 名）：減速、回復與分身 */
export const WATER_SKILLS = Object.freeze([
  /** 13 亞倫：潮水退了，他還站著 */
  kit('aaron', 'water', 'sword', ({ Q, E, U, hit }) => [
    Q('環流', '水流環繞自身，沖刷近敵並回復', 'pulse', { multiplier: 0.6, status: 'soaked', cooldown: 12, buffs: ['regen'], zone: { attach: true, radius: 2.5, duration: 4, interval: 0.5, damage: 11, height: 1.9 } }),
    E('潮斬', '往前推出一道減速的潮刃', 'wave', { multiplier: 1.35, cooldown: 7.5, status: 'soaked', projectile: { style: 'wave', speed: 17, halfWidth: 1.3, range: 11 } }),
    U('潮汐巨浪', '三道巨浪接連湧來，一道比一道寬', 'tide', { multiplier: 1.75, status: 'soaked', active: 1.1, waves: { count: 3, interval: 0.44 }, early: { multiplier: 0.8, reaction: 'heavy', knockback: 1.5, poise: 22 }, projectile: { style: 'wave', speed: 13, turnRate: 1, halfWidth: 2.8, range: 19 } }),
    hit('surge', '滿潮', 'Q', { delay: 0.1, radius: 2.6, multiplier: 0.6, reaction: 'heavy', knockback: 4, poise: 20, status: 'soaked' }),
  ]),
  /** 14 西爾：湖面有幾個倒影，就有幾支箭 */
  kit('sil', 'water', 'bow', ({ Q, E, U, hit, area, shot }) => [
    Q('水鏡', '架起三面水鏡，接下來的箭會分裂', 'self', { cooldown: 11, ai: [2, 12], buffs: ['sil_mirror', 'sil_mirror', 'sil_mirror'] }),
    E('凝水穿射', '高壓水箭貫穿對手並減速', 'shot', { multiplier: 1.4, windup: 0.44, reaction: 'heavy', knockback: 4, poise: 26, cooldown: 8, status: 'soaked', projectile: { style: 'arrow', speed: 46, range: 24, halfWidth: 0.36, pierce: true } }),
    U('鏡湖', '湖面鋪開，水箭從倒影中不斷射出', 'domain', { ai: [0, 13], zone: { place: 'target', follow: 3.8, radius: 5.8, duration: 4.6, interval: 0.36, damage: 4, height: 0.9, status: 'soaked', eruption: 'rise', finale: 'end' } }),
    shot('split', '分裂箭', 'Q', { multiplier: 0.24, projectile: { style: 'arrow', speed: 30, range: 18, halfWidth: 0.16, turnRate: 1 } }),
    hit('rise', '倒影箭', 'U', { delay: 0.42, radius: 1.6, lead: 0.85, multiplier: 0.26, reaction: 'flinch', knockback: 0.2, poise: 4 }),
    hit('end', '湖心', 'U', { fx: FALL, delay: 0.6, radius: 3.2, lead: 0.6, multiplier: 1.1, reaction: 'knockback', knockback: 9, poise: 38 }),
  ]),
  /** 15 奧斯：揮劍像海獸翻身 */
  kit('oz', 'water', 'greatsword', ({ Q, E, U, hit, area }) => [
    Q('海獸浪', '掀起寬大水浪，把人往前推', 'wave', { pose: 'slam', multiplier: 2, windup: 0.42, knockback: 8, reaction: 'knockback', poise: 48, armor: true, status: 'soaked', cooldown: 8.5, projectile: { style: 'wave', speed: 15, halfWidth: 2.1, range: 9 } }),
    E('深潛', '躍起砸落，留下一片深水', 'leap', { multiplier: 1.7, strike: { place: 'target', delay: 0.38, radius: 2.3, lead: 0.8, zone: 'pool' } }),
    U('深海巨渦', '海渦把人拖向深處，最後噴湧', 'domain', { fx: { zone: 'tornado' }, zone: { place: 'target', follow: 3.2, radius: 6, duration: 3.6, interval: 0.4, damage: 18, height: 2, pull: 5, status: 'soaked', finale: 'end' } }),
    area('pool', '深水', 'E', { radius: 2.4, duration: 3, damage: 10, status: 'soaked' }),
    hit('geyser', '湧泉', 'Q', { delay: 0.3, radius: 2, multiplier: 0.8, reaction: 'heavy', knockback: 2, poise: 36, energyGain: 4 }),
    hit('end', '深海噴湧', 'U', { fx: FALL, delay: 0.55, radius: 4, lead: 0.5, multiplier: 1.9, reaction: 'knockback', knockback: 13, poise: 58 }),
  ]),
  /** 16 米洛：從水面掠過的燕子 */
  kit('milo', 'water', 'daggers', ({ Q, E, U, hit }) => [
    Q('水分身', '兩名水分身跟上去輪流出刀', 'self', { cooldown: 11, ai: [0, 6], zone: { ...CHASE, follow: 5, radius: 5, duration: 2.8, interval: 0.34, eruption: 'twin' } }),
    E('燕返', '掠過對手再折返，前後各一刀', 'dash', { multiplier: 0.75, windup: 0.12, active: 0.36, recovery: 0.2, dash: 6.4, arc: 3.4, range: 2.3, reaction: 'light', knockback: -1, poise: 15, cooldown: 7.5, refreshDodge: true, ai: [0.8, 6], multiHit: { count: 2, interval: 0.2 } }),
    U('水燕群舞', '八道水影圍著對手穿梭', 'rain', { pose: 'waves', windup: 0.55, active: 1.1, multiplier: 1.05, height: 2, reaction: 'heavy', knockback: 3, poise: 34, ai: [0, 8], waves: { count: 10, interval: 0.11 }, early: { multiplier: 0.29, reaction: 'flinch', knockback: 0.2, poise: 4 }, strike: { place: 'target', delay: 0.36, radius: 1.8, lead: 0.8, phantom: true } }),
    hit('twin', '水影刀', 'Q', { delay: 0.28, radius: 1.35, lead: 0.5, phantom: true, multiplier: 0.21, reaction: 'flinch', knockback: 0.3, poise: 5 }),
    hit('shadow', '水影', 'E', { delay: 0.14, radius: 1.4, phantom: true, multiplier: 0.42, poise: 9 }),
  ]),
  /** 17 艾德：雨下得越久，對手走得越慢 */
  kit('ed', 'water', 'pistol', ({ Q, E, U, hit, area }) => [
    Q('積水彈', '水彈炸開後留下一片積水', 'shot', { multiplier: 0.75, cooldown: 7.5, status: 'soaked', blast: 'splash', projectile: { style: 'bubble', speed: 15, turnRate: 1, halfWidth: 0.55, range: 14 } }),
    E('雨幕連射', '後退同時橫掃一排雨彈', 'shot', { multiplier: 0.26, windup: 0.14, active: 0.36, recovery: 0.24, dash: -3.6, reaction: 'flinch', knockback: 1.6, poise: 7, energyGain: 3, cooldown: 9, status: 'soaked', ai: [0, 6.5], waves: { count: 7, interval: 0.05 }, projectile: { style: 'bullet', speed: 28, range: 12, halfWidth: 0.2, spread: [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3] } }),
    U('長夜雨', '大雨籠罩廣場，雨滴越落越重', 'domain', { fx: { zone: 'rain' }, ai: [0, 12], zone: { place: 'target', follow: 2.6, radius: 7.5, duration: 5, interval: 0.4, damage: 4, height: 2, status: 'soaked', eruption: 'drop', finale: 'end' } }),
    hit('splash', '濺水', 'Q', { delay: 0.1, radius: 1.6, multiplier: 0.35, zone: 'puddle' }),
    area('puddle', '積水', 'Q', { radius: 2.4, duration: 3.6, damage: 9, status: 'soaked' }),
    hit('drop', '重雨', 'U', { fx: FALL, delay: 0.42, radius: 1.6, lead: 0.85, multiplier: 0.23, reaction: 'flinch', knockback: 0.2, poise: 4 }),
    hit('end', '傾盆', 'U', { fx: FALL, delay: 0.6, radius: 3.4, lead: 0.6, multiplier: 1, reaction: 'knockback', knockback: 9, poise: 40 }),
  ]),
  /** 18 羅恩：他站的地方就是冬天 */
  kit('ron', 'water', 'axe', ({ Q, E, U, hit, area }) => [
    Q('冰面', '斧柄頓地，四周結成冰面', 'quake', { pose: 'ground', multiplier: 1.3, radius: 3.4, reaction: 'heavy', knockback: 1, cooldown: 9.5, status: 'frost', zone: { radius: 3.6, duration: 4, interval: 0.5, damage: 9, height: 0.9, status: 'frost' } }),
    E('冰刺列', '冰刺沿地面一路竄出', 'row', { pose: 'slam', fx: ICE, multiplier: 1.7, cooldown: 8.5, status: 'frost', waves: { count: 4, interval: 0.1 }, strike: { place: 'forward', spacing: 1.8, delay: 0.14, radius: 1.3 } }),
    U('冰河封鎖', '冰柱圍困對手，隨後整片碎裂', 'rain', { pose: 'ground', fx: ICE, multiplier: 0.5, active: 2.1, height: 2, reaction: 'light', knockback: 0.2, poise: 12, status: 'frost', waves: { count: 9, interval: 0.24 }, strike: { place: 'target', delay: 0.45, radius: 2, lead: 0.85 }, zone: { place: 'target', radius: 4, duration: 2.8, interval: 0.5, damage: 9, height: 1.9, cage: true, status: 'frost', finale: 'end' } }),
    hit('end', '冰爆', 'U', { fx: ICE, delay: 0.55, radius: 4.6, multiplier: 0.85, reaction: 'knockback', knockback: 13, poise: 58 }),
    hit('freeze', '凍結', 'Q', { fx: ICE, delay: 0.08, radius: 1.5, multiplier: 0.45, poise: 16, status: 'frozen' }),
  ]),
  /** 49 莉雅：踩著月相出劍 */
  kit('lia', 'water', 'sword', ({ Q, E, U, hit }) => [
    Q('月輪環流', '月輪環繞自身，追斬靠近的對手', 'self', { fx: { zone: 'orbit' }, cooldown: 12, ai: [0, 4.5], buffs: ['regen'], zone: { attach: true, radius: 4, duration: 4.4, interval: 0.55, damage: 4, height: 1.9, eruption: 'disc' } }),
    E('新月雙斬', '交叉飛出兩道新月', 'wave', { multiplier: 0.75, active: 0.22, cooldown: 7.5, reaction: 'light', knockback: 1, poise: 15, status: 'soaked', waves: { count: 2, interval: 0.15 }, projectile: { style: 'blade', speed: 18, halfWidth: 1.1, range: 11, turnRate: 0.8, spread: [-0.12, 0.12] } }),
    U('月潮', '月光牽起潮水，三度漲落並回復自身', 'crush', { pose: 'waves1', multiplier: 0.6, windup: 0.7, active: 1.7, radius: 3.4, buffs: ['regen'], status: 'soaked', ai: [0, 5.5], multiHit: { count: 4, interval: 0.36, growth: 1.1 }, early: { multiplier: 0.12, reaction: 'light', knockback: -2.5, poise: 14 }, waves: { count: 9, interval: 0.2 }, strike: { place: 'target', skill: 'crest' } }),
    hit('crest', '潮頭', 'U', { delay: 0.42, radius: 1.9, lead: 0.85, multiplier: 0.5, reaction: 'flinch', knockback: 0.2, poise: 6, status: 'soaked' }),
    hit('disc', '月輪', 'Q', { delay: 0.24, radius: 1.3, lead: 0.5, multiplier: 0.2, reaction: 'flinch', poise: 6 }),
    hit('full', '滿月', 'E', { fx: FALL, delay: 0.2, radius: 2.4, multiplier: 0.75, reaction: 'heavy', knockback: 2, poise: 26, energyGain: 5 }),
  ]),
  /** 50 艾莎：在四面鏡子之間拉弓 */
  kit('elsa', 'water', 'bow', ({ Q, E, U, hit, shot }) => [
    Q('折光五矢', '五箭往外散開，再折回對手身上', 'shot', { multiplier: 0.32, windup: 0.32, active: 0.1, reaction: 'light', poise: 9, energyGain: 4, cooldown: 7.5, status: 'soaked', waves: { count: 5, interval: 0.02 }, projectile: { style: 'arrow', speed: 24, turnRate: 2.6, range: 19, halfWidth: 0.2, spread: [-0.8, -0.4, 0, 0.4, 0.8] } }),
    E('水鏡牆', '在對手周圍立起水鏡，輪流反射射擊', 'field', { cooldown: 12, zone: { place: 'target', follow: 2.4, radius: 4, duration: 3.6, interval: 0.45, damage: 3, height: 1.9, eruption: 'beam' } }),
    U('萬鏡箭雨', '把自己冰封，鏡陣從四面八方射箭，最後破冰炸開', 'rain', { encase: 'break', multiplier: 0.12, active: 2.1, fx: FALL, status: 'soaked', reaction: 'flinch', knockback: 0.2, poise: 4, waves: { count: 13, interval: 0.125 }, strike: { place: 'target', delay: 0.45, radius: 1.6, growth: 0.1, lead: 0.85 } }),
    hit('break', '破冰', 'U', { shatters: true, delay: 0.6, radius: 4, multiplier: 1.2, reaction: 'knockback', knockback: 12, poise: 45, status: 'soaked' }),
    hit('beam', '鏡光', 'E', { delay: 0.26, radius: 1.3, lead: 0.5, multiplier: 0.22, reaction: 'flinch', poise: 5 }),
    shot('split', '折射箭', 'Q', { multiplier: 0.24, projectile: { style: 'arrow', speed: 32, range: 20, halfWidth: 0.16, turnRate: 0.8 } }),
  ]),
  /** 51 娜塔：把整片海的重量放在你身上 */
  kit('nata', 'water', 'greatsword', ({ Q, E, U, hit }) => [
    Q('水壓牽引', '水壓往前延伸，把人拖回面前', 'row', { multiplier: 1.55, knockback: 0, reel: 1.6, poise: 38, cooldown: 9, status: 'soaked', ai: [1.6, 7.5], waves: { count: 4, interval: 0.08 }, strike: { place: 'forward', spacing: 1.9, delay: 0.1, radius: 1.3 } }),
    E('深淵重壓', '巨大水柱緩緩壓下，命中極重', 'drop', { fx: FALL, multiplier: 2.4, windup: 0.4, poise: 60, knockback: 3, cooldown: 11, ai: [0, 7], strike: { place: 'target', delay: 0.85, radius: 2.9, lead: 0.7 } }),
    U('深淵漩渦', '漩渦吸住對手，水柱連續灌頂', 'domain', { fx: { zone: 'tornado' }, zone: { place: 'target', follow: 4, radius: 5.4, duration: 3.6, interval: 0.45, damage: 14, height: 2, pull: 4.4, eruption: 'press', finale: 'end' } }),
    hit('press', '灌頂', 'U', { fx: FALL, delay: 0.45, radius: 2.1, lead: 0.85, multiplier: 0.3, reaction: 'light', knockback: 0.2, poise: 12 }),
    hit('end', '海溝崩落', 'U', { fx: FALL, delay: 0.6, radius: 3.8, lead: 0.5, multiplier: 1.5, reaction: 'knockback', knockback: 12, poise: 58 }),
    hit('crush', '壓潰', 'E', { delay: 0.12, radius: 1.8, multiplier: 0.34, reaction: 'light', poise: 16 }),
  ]),
  /** 52 希露：你打中的那個，不是她 */
  kit('siro', 'water', 'daggers', ({ Q, E, U, hit }) => [
    Q('同步水影', '六秒內每次普攻都有水影補上一刀', 'self', { cooldown: 13, ai: [0, 4], buffs: ['siro_sync'] }),
    E('水袖拂', '長袖捲出，把對手帶向自己', 'sweep', { pose: 'cast', multiplier: 1.3, windup: 0.2, active: 0.16, recovery: 0.24, range: 4.6, arc: 1.8, height: 1.9, reaction: 'light', knockback: -9, poise: 18, cooldown: 8, status: 'soaked', ai: [1.2, 4.6] }),
    U('萬影同歸', '水影一個接一個從水面浮出圍攻', 'domain', { windup: 0.55, ai: [0, 8], zone: { ...CHASE, follow: 4.8, duration: 3.6, interval: 0.26, eruption: 'shade', finale: 'end' } }),
    hit('echo', '同步', 'Q', { delay: 0.16, radius: 1.35, phantom: true, multiplier: 0.24, reaction: 'flinch', knockback: 0.3, poise: 5 }),
    hit('decoy', '替身', 'E', { delay: 0.3, radius: 1.7, phantom: true, multiplier: 0.5, poise: 12, status: 'soaked' }),
    hit('shade', '水影', 'U', { delay: 0.32, radius: 1.7, lead: 0.85, phantom: true, multiplier: 0.2, reaction: 'flinch', knockback: 0.2, poise: 4 }),
    hit('end', '同歸', 'U', { delay: 0.45, radius: 2.4, lead: 0.7, phantom: true, multiplier: 0.9, reaction: 'heavy', knockback: 3, poise: 32 }),
  ]),
  /** 54 瑟琳：把時間凍成一塊水晶 */
  kit('serin', 'water', 'axe', ({ Q, E, U, hit }) => [
    Q('冰晶領域', '對手腳下結霜，冰刺反覆竄出', 'field', { cooldown: 11, zone: { place: 'target', radius: 3.2, duration: 3.6, interval: 0.7, damage: 7, height: 0.9, status: 'frost', eruption: 'spike' } }),
    E('霜輪旋斬', '旋身兩圈，寒氣往外擴散', 'spin', { multiplier: 1.35, active: 0.46, radius: 2.7, dash: 2.4, armor: true, cooldown: 9, status: 'frost', ai: [0, 4], multiHit: { count: 2, interval: 0.24, growth: 0.8 }, early: { multiplier: 0.8, reaction: 'heavy', knockback: 0.4 } }),
    U('永冬之晶', '巨大冰晶從天而降，碎裂成冰爆', 'domain', { zone: { ...CHASE, follow: 4.6, duration: 2.8, interval: 0.55, eruption: 'shard', finale: 'fall' } }),
    hit('spike', '冰刺', 'Q', { fx: ICE, delay: 0.3, radius: 1.5, lead: 0.4, multiplier: 0.34, poise: 12 }),
    hit('shard', '碎晶', 'U', { fx: ICE, delay: 0.45, radius: 1.8, lead: 0.85, multiplier: 0.36, reaction: 'light', knockback: 0.2, poise: 10, status: 'frost' }),
    hit('fall', '永冬', 'U', { fx: { falling: true, pillar: 1 }, delay: 0.7, radius: 4, lead: 0.7, multiplier: 1.7, reaction: 'knockback', knockback: 13, poise: 60 }),
    hit('shatter', '霜裂', 'E', { fx: ICE, delay: 0.1, radius: 1.8, multiplier: 0.55, reaction: 'heavy', poise: 22 }),
  ]),
].flat());
