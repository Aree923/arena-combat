import { CHASE, kit } from './kitFactory.js';

const BOLT = { falling: true };

/** 雷屬性角色（08 伊森以外的 11 名）：標記、連鎖與瞬間爆發 */
export const THUNDER_SKILLS = Object.freeze([
  /** 07 凜夜：冷靜地蓄滿電，再一次刺出 */
  kit('rinya', 'thunder', 'sword', ({ Q, E, U, hit }) => [
    Q('雷貫', '耗電荷的雷電突刺，並引爆雷痕', 'dash', { multiplier: 1.2, windup: 0.22, active: 0.18, dash: 7, poise: 30, cooldown: 7.5, status: 'shock', ai: [1.5, 8], spend: { max: 60, damage: 0.7 } }),
    E('懸劍', '三把雷劍懸在對手頭上，依序落下', 'drop', { fx: BOLT, multiplier: 0.55, active: 0.4, reaction: 'light', poise: 14, cooldown: 9, waves: { count: 3, interval: 0.17 }, strike: { place: 'target', delay: 0.5, radius: 1.5, lead: 0.75 } }),
    U('紫霄劍陣', '九把雷劍接連落下，最後一把最重', 'rain', { fx: BOLT, multiplier: 1.35, active: 1.5, waves: { count: 9, interval: 0.17 }, early: { multiplier: 0.27, reaction: 'flinch', knockback: 0.2, poise: 5 }, strike: { place: 'target', delay: 0.46, radius: 1.6, growth: 0.13, lead: 0.85 } }),
    hit('mark', '雷痕爆', 'Q', { fx: BOLT, delay: 0.14, radius: 1.4, multiplier: 0.24, reaction: 'light' }),
  ]),
  /** 09 布萊恩：打雷之前，先聽見他的腳步聲 */
  kit('brian', 'thunder', 'greatsword', ({ Q, E, U, hit }) => [
    Q('雷震衝擊', '劈地放出三道往前奔的雷震', 'row', { pose: 'slam', fx: BOLT, multiplier: 2.1, windup: 0.46, armor: true, poise: 52, knockback: 6, cooldown: 9, status: 'shock', waves: { count: 3, interval: 0.12 }, strike: { place: 'forward', spacing: 2.2, delay: 0.12, radius: 1.5 } }),
    E('震雷躍', '帶著雷光躍落，震開四周', 'leap', { fx: BOLT, multiplier: 1.85, cooldown: 10, strike: { place: 'target', delay: 0.38, radius: 2.4, lead: 0.8 } }),
    U('地雷柱', '雷柱從地底竄起，一根比一根粗', 'rain', { pose: 'ground', fx: BOLT, multiplier: 2, active: 1.4, waves: { count: 5, interval: 0.32 }, early: { multiplier: 0.6, reaction: 'heavy', knockback: 0.3, poise: 18 }, strike: { place: 'target', delay: 0.48, radius: 2, growth: 0.32, lead: 0.88 } }),
    hit('thunderclap', '雷鳴', 'Q', { fx: BOLT, delay: 0.24, radius: 2.2, multiplier: 0.8, reaction: 'heavy', knockback: 2, poise: 34, status: 'shock', energyGain: 4 }),
  ]),
  /** 10 凱恩：把雷釘釘進影子裡的刺客 */
  kit('kain', 'thunder', 'daggers', ({ Q, E, U, hit }) => [
    Q('紫電連閃', '來回穿刺四次，每次留下雷痕', 'flurry', { multiplier: 0.42, windup: 0.12, active: 0.48, dash: 5.4, cooldown: 7.5, ai: [0, 5.4], status: 'kain_mark', multiHit: { count: 4, interval: 0.12 } }),
    E('雷釘', '擲出兩枚雷釘，釘住後落雷', 'wave', { multiplier: 0.35, windup: 0.16, active: 0.16, recovery: 0.22, reaction: 'light', knockback: 0.4, poise: 9, status: 'shock', cooldown: 8.5, blast: 'nail', waves: { count: 2, interval: 0.12 }, projectile: { style: 'arrow', speed: 30, range: 12, halfWidth: 0.24, spread: [-0.04, 0.04] } }),
    U('雷光無影', '化為雷光來回穿梭，結尾引爆全部雷痕', 'domain', { pose: 'self', windup: 0.5, ai: [0, 7], zone: { ...CHASE, follow: 5.2, duration: 3, interval: 0.21, eruption: 'flash', finale: 'end' } }),
    hit('nail', '釘雷', 'E', { fx: BOLT, delay: 0.22, radius: 1.5, multiplier: 0.42 }),
    hit('flash', '雷光', 'U', { delay: 0.28, radius: 1.8, lead: 0.85, phantom: true, multiplier: 0.26, reaction: 'flinch', knockback: 0.2, poise: 4, status: 'kain_mark' }),
    hit('end', '無影', 'U', { fx: BOLT, delay: 0.46, radius: 2.4, lead: 0.7, multiplier: 0.45, reaction: 'knockback', knockback: 8, poise: 36 }),
    hit('arc', '電弧', 'Q', { delay: 0.1, radius: 1.3, multiplier: 0.2, reaction: 'flinch', poise: 6 }),
  ]),
  /** 11 艾洛：把戰場當成電路板的工程師 */
  kit('ilo', 'thunder', 'pistol', ({ Q, E, U, hit }) => [
    Q('傳導電弧', '電弧彈命中後在身上連跳三次', 'shot', { multiplier: 0.6, windup: 0.26, cooldown: 7.5, status: 'shock', blast: 'hop', projectile: { style: 'orb', speed: 20, turnRate: 1.2, halfWidth: 0.45, range: 14 } }),
    E('電磁樁', '在對手腳邊架起電磁樁，反覆放電', 'field', { cooldown: 12, zone: { place: 'target', radius: 3.2, duration: 4, interval: 0.6, damage: 6, height: 1.9, eruption: 'coil' } }),
    U('雷電矩陣', '十二點落雷依序鎖定同一目標', 'rain', { fx: BOLT, multiplier: 1.3, active: 1.5, waves: { count: 12, interval: 0.125 }, early: { multiplier: 0.25, reaction: 'flinch', knockback: 0.2, poise: 4 }, strike: { place: 'target', delay: 0.44, radius: 1.5, growth: 0.1, lead: 0.85 } }),
    hit('hop', '連跳', 'Q', { delay: 0.16, radius: 1.7, multiplier: 0.5 }),
    hit('coil', '線圈', 'E', { delay: 0.3, radius: 1.3, lead: 0.4, multiplier: 0.24, reaction: 'flinch', status: 'shock' }),
    hit('dump', '洩電', 'Q', { fx: BOLT, delay: 0.14, radius: 1.8, multiplier: 0.6, poise: 16 }),
  ]),
  /** 12 維克：打他越兇，回來的雷越重 */
  kit('vik', 'thunder', 'axe', ({ Q, E, U, hit }) => [
    Q('雷獄震', '震波打斷對手動作並麻痺', 'quake', { multiplier: 1.75, radius: 3.6, reaction: 'heavy', knockback: 1.5, poise: 48, cooldown: 9, status: 'shock' }),
    E('以牙還牙', '五秒內每次挨打都有落雷反擊', 'pulse', { multiplier: 0.55, armor: true, status: 'shock', cooldown: 13, buffs: ['vik_vengeance'] }),
    U('雷暴牢獄', '雷雲籠罩，落雷不停，結尾重擊', 'domain', { fx: { zone: 'cloud' }, zone: { place: 'target', follow: 4, radius: 6, duration: 4, interval: 0.42, damage: 4, height: 2, eruption: 'bolt', finale: 'end' } }),
    hit('return', '還雷', 'E', { fx: BOLT, delay: 0.16, radius: 1.8, lead: 0.5, multiplier: 0.42, status: 'shock', poise: 16 }),
    hit('grudge', '積怨', 'Q', { fx: BOLT, delay: 0.12, radius: 2, multiplier: 0.3, poise: 14 }),
    hit('bolt', '獄雷', 'U', { fx: BOLT, delay: 0.45, radius: 1.8, lead: 0.85, multiplier: 0.26, reaction: 'flinch', knockback: 0.2, poise: 6 }),
    hit('end', '雷獄終判', 'U', { fx: BOLT, delay: 0.6, radius: 3.2, lead: 0.6, multiplier: 1.15, reaction: 'knockback', knockback: 12, poise: 50 }),
  ]),
  /** 43 伊芙：優雅地把一套連段打完，再讓電一口氣走完 */
  kit('eve', 'thunder', 'sword', ({ Q, E, U, hit }) => [
    Q('電光三疊', '三段疾刺，每一段都更往前', 'flurry', { multiplier: 0.62, windup: 0.18, active: 0.45, dash: 5, range: 2.7, arc: 1.4, cooldown: 7.5, status: 'shock', ai: [0, 5.6], multiHit: { count: 3, interval: 0.15 } }),
    E('雷晶環', '雷晶環繞自身，逼近的對手會被電擊', 'self', { fx: { zone: 'orbit' }, cooldown: 13, ai: [0, 3.8], zone: { attach: true, radius: 3.8, duration: 5, interval: 0.55, damage: 5, height: 1.9, eruption: 'spark' } }),
    U('雷環審判', '光環套住對手，連續斬擊後收束', 'domain', { fx: { zone: 'orbit' }, zone: { ...CHASE, radius: 5, interval: 0.34, duration: 3.4, eruption: 'ring', finale: 'end' } }),
    hit('spark', '晶電', 'E', { delay: 0.2, radius: 1.2, lead: 0.5, multiplier: 0.18, reaction: 'flinch', poise: 5 }),
    hit('ring', '環斬', 'U', { delay: 0.34, radius: 1.7, lead: 0.8, multiplier: 0.26, reaction: 'flinch', knockback: 0.2, poise: 5, status: 'shock' }),
    hit('end', '收束', 'U', { fx: BOLT, delay: 0.5, radius: 2.8, lead: 0.7, multiplier: 1.3, reaction: 'knockback', knockback: 10, poise: 42 }),
  ]),
  /** 44 希雅：溫柔的雷鳥，標記滿了雲就會響 */
  kit('sia', 'thunder', 'bow', ({ Q, E, U, hit }) => [
    Q('導雷羽箭', '命中後雷光往外擴散一圈', 'shot', { multiplier: 0.95, windup: 0.36, cooldown: 7.5, status: 'shock', blast: 'spread', projectile: { style: 'arrow', speed: 36, range: 22, halfWidth: 0.34 } }),
    E('電羽環', '五枚電羽繞弧線追向對手', 'wave', { multiplier: 0.3, windup: 0.22, active: 0.36, reaction: 'light', knockback: 0.5, poise: 9, cooldown: 9.5, energyGain: 4, ai: [2, 11], waves: { count: 5, interval: 0.08 }, projectile: { style: 'plume', speed: 16, turnRate: 3, halfWidth: 0.4, range: 17, spread: [-0.9, 0.9, -0.5, 0.5, 0] } }),
    U('雷雲之翼', '雷雲覆蓋戰場，鎖定對手連續降雷', 'domain', { fx: { zone: 'cloud' }, ai: [0, 13], zone: { place: 'target', follow: 4.2, radius: 6.5, duration: 4.4, interval: 0.4, height: 2.2, hidden: true, eruption: 'bolt', finale: 'end' } }),
    hit('spread', '導雷', 'Q', { delay: 0.16, radius: 2.6, multiplier: 0.5, reaction: 'heavy', poise: 18 }),
    hit('bolt', '雲雷', 'U', { fx: BOLT, delay: 0.42, radius: 1.7, lead: 0.85, multiplier: 0.28, reaction: 'flinch', knockback: 0.2, poise: 5 }),
    hit('end', '雷翼', 'U', { fx: BOLT, delay: 0.55, radius: 3, lead: 0.65, multiplier: 1.1, reaction: 'knockback', knockback: 9, poise: 38 }),
    hit('chain', '連鎖', 'Q', { fx: BOLT, delay: 0.12, radius: 1.5, multiplier: 0.26, poise: 9 }),
  ]),
  /** 45 露娜：站在雷電結界中央的女帝 */
  kit('luna', 'thunder', 'greatsword', ({ Q, E, U, hit, area }) => [
    Q('雷柱爆發', '兩根雷柱在對手腳下先後爆開', 'drop', { pose: 'ground', fx: BOLT, multiplier: 1.3, windup: 0.36, active: 0.4, poise: 40, cooldown: 9, status: 'shock', ai: [0, 8], waves: { count: 2, interval: 0.32 }, early: { multiplier: 0.85, reaction: 'light', knockback: 0.4 }, strike: { place: 'target', delay: 0.42, radius: 1.9, growth: 0.6, lead: 0.7 } }),
    E('雷煌橫斷', '披著雷光往前橫斬，沿途留下電場', 'dash', { pose: 'dash', multiplier: 1.7, windup: 0.32, range: 3.2, arc: 3, armor: true, poise: 46, knockback: 6, cooldown: 10, waves: { count: 2, interval: 0.14 }, strike: { place: 'self', skill: 'step' } }),
    U('雷電結界', '結界困住對手，巨雷持續轟落', 'rain', { fx: { zone: 'cloud', falling: true }, multiplier: 0.42, active: 2.6, reaction: 'light', knockback: 0.2, poise: 14, waves: { count: 7, interval: 0.42 }, strike: { place: 'target', delay: 0.45, radius: 2.1, lead: 0.85 }, zone: { place: 'target', radius: 4.4, duration: 3.4, interval: 0.6, damage: 8, height: 2, cage: true, finale: 'end' } }),
    hit('step', '雷步', 'E', { delay: 0.1, radius: 1.2, multiplier: 0.15, reaction: 'flinch', zone: 'field' }),
    area('field', '電場', 'E', { radius: 1.9, duration: 3, damage: 9, status: 'shock' }),
    hit('end', '女帝之雷', 'U', { fx: BOLT, delay: 0.6, radius: 4.4, multiplier: 1.6, reaction: 'knockback', knockback: 13, poise: 58 }),
    hit('peal', '雷鳴值', 'Q', { fx: BOLT, delay: 0.2, radius: 1.8, multiplier: 0.42, poise: 20 }),
  ]),
  /** 46 米雅：比閃電早到一步 */
  kit('mia', 'thunder', 'daggers', ({ Q, E, U, hit }) => [
    Q('電閃', '瞬間到對手身後，雷電殘影撲上去引爆', 'drop', { pose: 'dash', multiplier: 0.85, windup: 0.12, recovery: 0.18, height: 1.9, reaction: 'light', knockback: 0.4, poise: 14, cooldown: 7, status: 'shock', ai: [0, 5.5], blink: { distance: 6, behind: 1.2 }, strike: { place: 'target', delay: 0.34, radius: 1.9, phantom: true } }),
    E('雷環踢', '旋身踢出兩圈雷環', 'spin', { multiplier: 0.75, windup: 0.14, active: 0.34, recovery: 0.2, radius: 2.2, knockback: 5, cooldown: 8.5, ai: [0, 2.6], multiHit: { count: 2, interval: 0.17, growth: 0.7 }, early: { multiplier: 0.45, reaction: 'light', knockback: 0.2 } }),
    U('電光穿梭', '化為電光高速來回，結束後速度仍在', 'domain', { pose: 'dash', windup: 0.45, recovery: 0.2, buffs: ['mia_rush'], ai: [0, 8], zone: { ...CHASE, follow: 5.6, duration: 3, interval: 0.2, eruption: 'dart', finale: 'end' } }),
    hit('dart', '電梭', 'U', { delay: 0.26, radius: 1.4, lead: 0.75, phantom: true, multiplier: 0.17, reaction: 'flinch', knockback: 0.2, poise: 3 }),
    hit('end', '電光一閃', 'U', { fx: BOLT, delay: 0.42, radius: 2.3, lead: 0.7, phantom: true, multiplier: 0.95, reaction: 'heavy', knockback: 3, poise: 30, status: 'shock' }),
  ]),
  /** 47 艾琳：把星座畫在對手身上 */
  kit('erin', 'thunder', 'pistol', ({ Q, E, U, hit, area }) => [
    Q('星弧', '射出一對弧線交會的電弧', 'shot', { multiplier: 0.62, active: 0.1, cooldown: 7.5, status: 'shock', reaction: 'light', waves: { count: 2, interval: 0.03 }, projectile: { style: 'orb', speed: 18, turnRate: 3.4, halfWidth: 0.42, range: 15, spread: [-0.7, 0.7] } }),
    E('星雷珠', '緩慢漂移的雷珠，經過之處持續帶電', 'wave', { multiplier: 0.9, cooldown: 11, reaction: 'heavy', projectile: { style: 'bubble', speed: 6.5, turnRate: 2, halfWidth: 0.75, range: 13, trail: { skill: 'static', spacing: 2.4 } } }),
    U('星雷矩陣', '五芒星陣依序點亮，中央終結', 'rain', { fx: BOLT, multiplier: 0.27, active: 1.5, reaction: 'flinch', knockback: 0.3, poise: 7, waves: { count: 10, interval: 0.15 }, strike: { place: 'target', delay: 0.45, radius: 1.8, lead: 0.88 }, zone: { ...CHASE, duration: 2.5, interval: 9, finale: 'end' } }),
    area('static', '靜電', 'E', { radius: 1.6, duration: 2.2, damage: 8, status: 'shock' }),
    hit('end', '星隕', 'U', { fx: BOLT, delay: 0.55, radius: 3.2, lead: 0.65, multiplier: 1.35, reaction: 'knockback', knockback: 11, poise: 44 }),
    hit('star', '星標', 'Q', { fx: BOLT, delay: 0.12, radius: 1.3, multiplier: 0.2, reaction: 'flinch', poise: 6 }),
  ]),
  /** 48 芙蕾：閃過去，再把雷還給你 */
  kit('freya', 'thunder', 'axe', ({ Q, E, U, hit }) => [
    Q('雷能震盪', '耗盡雷能的震盪，能量越多越痛', 'quake', { multiplier: 1.25, radius: 3.8, poise: 46, cooldown: 8, status: 'shock', spend: { max: 80, damage: 0.9 } }),
    E('雷步衝肩', '帶電衝撞，受擊不中斷', 'dash', { multiplier: 1.55, windup: 0.28, active: 0.3, dash: 6, armor: true, poise: 46, knockback: 7, reaction: 'knockback', cooldown: 9.5, status: 'shock' }),
    U('雷霆萬鈞', '五道巨雷砸落，一道比一道近', 'rain', { fx: BOLT, multiplier: 2, active: 1.5, waves: { count: 5, interval: 0.34 }, early: { multiplier: 0.66, reaction: 'heavy', knockback: 0.3, poise: 20 }, strike: { place: 'target', delay: 0.52, radius: 2.3, growth: 0.25, lead: 0.85 } }),
    hit('riposte', '迴雷', 'E', { fx: BOLT, delay: 0.14, radius: 1.9, multiplier: 0.55, poise: 22, reaction: 'heavy' }),
  ]),
].flat());
