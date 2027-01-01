import { CHASE, kit } from './kitFactory.js';

const ROCK = { pillar: 1 };

/** 土屬性角色（27 多恩以外的 11 名）：岩柱、晶體與站場 */
export const EARTH_SKILLS = Object.freeze([
  /** 25 奎恩：把挨過的打一塊一塊疊起來 */
  kit('quinn', 'earth', 'sword', ({ Q, E, U, hit }) => [
    Q('岩環反擊', '岩塊環繞五秒，挨打時全部飛向對手', 'pulse', { multiplier: 0.6, armor: true, cooldown: 12, buffs: ['quinn_ring'], fx: { zone: 'orbit' }, zone: { attach: true, radius: 2.2, duration: 5, interval: 0.5, damage: 9, height: 1.9 } }),
    E('岩突斬', '往前斬擊，岩刺跟著竄出', 'dash', { multiplier: 1.05, dash: 4, ai: [1.6, 5.6], poise: 30, armor: true, cooldown: 8.5, waves: { count: 3, interval: 0.1 }, strike: { place: 'forward', spacing: 1.7, skill: 'spur' } }),
    U('岩壁競技場', '岩柱圍起戰場，岩塊從四面砸落', 'rain', { pose: 'ground', fx: ROCK, multiplier: 0.48, active: 2.6, height: 2, reaction: 'light', knockback: 0.2, poise: 12, waves: { count: 8, interval: 0.36 }, strike: { place: 'target', delay: 0.45, radius: 1.9, lead: 0.85 }, zone: { place: 'target', radius: 4.6, duration: 3.5, interval: 0.55, damage: 6, height: 1.9, cage: true, hidden: true, finale: 'end' } }),
    hit('spur', '岩刺', 'E', { fx: { pillar: 0.5 }, delay: 0.16, radius: 1.2, multiplier: 0.32, poise: 14 }),
    hit('hurl', '飛岩', 'Q', { fx: { falling: true }, delay: 0.2, radius: 1.8, lead: 0.6, multiplier: 0.6, reaction: 'heavy', knockback: 2, poise: 24 }),
    hit('layer', '岩層', 'Q', { fx: { pillar: 0.5 }, delay: 0.12, radius: 1.8, multiplier: 0.26, poise: 12 }),
    hit('end', '岩壁崩塌', 'U', { fx: ROCK, delay: 0.55, radius: 4.8, multiplier: 0.95, reaction: 'knockback', knockback: 11, poise: 52 }),
  ]),
  /** 26 艾瑟：射出去的每一箭都會長成晶體 */
  kit('aisa', 'earth', 'bow', ({ Q, E, U, hit, area }) => [
    Q('晶刺箭', '命中後在周圍長出晶刺叢', 'shot', { multiplier: 0.8, windup: 0.36, cooldown: 8, blast: 'bloom', projectile: { style: 'arrow', speed: 34, range: 21, halfWidth: 0.3 } }),
    E('三晶柱', '對手退路上依序拔起三根晶柱', 'drop', { fx: ROCK, multiplier: 0.7, active: 0.44, reaction: 'light', knockback: 1, poise: 18, cooldown: 10, ai: [1.5, 12], waves: { count: 3, interval: 0.2 }, strike: { place: 'target', delay: 0.5, radius: 1.6, lead: 0.9 } }),
    U('晶體方陣', '晶陣鎖住一帶，晶柱輪番穿出', 'domain', { ai: [0, 13], zone: { ...CHASE, duration: 4.2, interval: 0.42, eruption: 'spire', finale: 'end' } }),
    hit('bloom', '晶刺叢', 'Q', { fx: { pillar: 0.5 }, delay: 0.16, radius: 1.9, multiplier: 0.5, reaction: 'heavy', poise: 20, zone: 'bed' }),
    area('bed', '晶地', 'Q', { radius: 2, duration: 2.8, damage: 9, status: 'mired' }),
    hit('spire', '晶柱', 'U', { fx: ROCK, delay: 0.44, radius: 1.7, lead: 0.85, multiplier: 0.28, reaction: 'flinch', knockback: 0.2, poise: 6 }),
    hit('end', '晶陣共振', 'U', { fx: ROCK, delay: 0.58, radius: 3.2, lead: 0.6, multiplier: 1.1, reaction: 'knockback', knockback: 9, poise: 42 }),
    hit('crack', '晶裂', 'Q', { delay: 0.1, radius: 1.5, multiplier: 0.44, reaction: 'light', poise: 16 }),
  ]),
  /** 28 凱：聽得見地底下的心跳 */
  kit('kai', 'earth', 'daggers', ({ Q, E, U, hit }) => [
    Q('追蹤裂縫', '裂縫貼地追著對手跑', 'wave', { pose: 'ground', multiplier: 1.25, height: 0.9, windup: 0.22, reaction: 'heavy', knockback: 1, poise: 26, cooldown: 7.5, projectile: { style: 'fissure', speed: 12, turnRate: 2.6, halfWidth: 0.7, range: 14 } }),
    E('地脈釘', '滑步繞行，沿路埋下會爆開的岩釘', 'dash', { multiplier: 0.7, windup: 0.12, active: 0.3, recovery: 0.2, reaction: 'light', knockback: 0.4, poise: 14, cooldown: 8.5, ai: [0.8, 6], waves: { count: 4, interval: 0.08 }, strike: { place: 'self', skill: 'mine' } }),
    U('地脈奔流', '地脈在對手腳下連環爆發', 'rain', { pose: 'ground', windup: 0.65, fx: { pillar: 0.6 }, multiplier: 1.15, active: 1.5, height: 2, waves: { count: 9, interval: 0.17 }, early: { multiplier: 0.29, reaction: 'flinch', knockback: 0.2, poise: 6 }, strike: { place: 'target', delay: 0.44, radius: 1.5, growth: 0.14, lead: 0.85 } }),
    hit('mine', '岩釘', 'E', { fx: { pillar: 0.5 }, delay: 0.7, radius: 1.4, multiplier: 0.26, poise: 9 }),
    hit('pulse', '地脈湧動', 'Q', { fx: { pillar: 0.6 }, delay: 0.45, radius: 1.6, lead: 0.5, multiplier: 0.5, reaction: 'heavy', knockback: 0.6, poise: 20 }),
  ]),
  /** 29 奧利：笑著把沙漏倒過來的旅人 */
  kit('oli', 'earth', 'pistol', ({ Q, E, U, hit, area, shot }) => [
    Q('旋砂環', '砂晶環繞自身，磨傷靠近的對手', 'self', { fx: { zone: 'orbit' }, cooldown: 12, ai: [0, 4], zone: { attach: true, radius: 2.8, duration: 5, interval: 0.4, damage: 9, height: 1.9, eruption: 'grain' } }),
    E('砂丘滑步', '往後滑開，揚起遮路的砂塵', 'shot', { multiplier: 0.4, windup: 0.12, active: 0.24, recovery: 0.2, dash: -5, reaction: 'light', cooldown: 9.5, ai: [0, 4.6], waves: { count: 3, interval: 0.08 }, projectile: { style: 'bullet', speed: 32, range: 12, halfWidth: 0.2, spread: [-0.08, 0, 0.08] }, zone: { radius: 2.6, duration: 3, interval: 0.5, damage: 8, height: 1.9, status: 'mired' } }),
    U('金砂風暴', '砂暴緊追對手，怎麼跑都在後面', 'domain', { fx: { zone: 'tornado' }, zone: { place: 'target', follow: 4.7, radius: 3.4, duration: 4.4, interval: 0.32, damage: 12, height: 2.2, pull: 2.8, status: 'mired', eruption: 'cut', finale: 'end' } }),
    hit('grain', '砂礫', 'Q', { delay: 0.2, radius: 1.2, lead: 0.4, multiplier: 0.14, reaction: 'flinch', poise: 4 }),
    hit('cut', '砂刃', 'U', { delay: 0.3, radius: 1.5, lead: 0.7, multiplier: 0.13, reaction: 'flinch', knockback: 0.2, poise: 3 }),
    hit('end', '沙漏終刻', 'U', { fx: { falling: true }, delay: 0.55, radius: 3, lead: 0.65, multiplier: 1.1, reaction: 'knockback', knockback: 9, poise: 40 }),
    shot('shard', '追砂', 'Q', { multiplier: 0.26, projectile: { style: 'orb', speed: 14, turnRate: 3.2, halfWidth: 0.35, range: 15 } }),
  ]),
  /** 30 塔洛：他跺一下腳，山就少一塊 */
  kit('taro', 'earth', 'axe', ({ Q, E, U, hit }) => [
    Q('崩山震', '震地擊退四周', 'quake', { fx: { pillar: 0.6 }, multiplier: 2, radius: 3.4, knockback: 12, poise: 52, cooldown: 8.5 }),
    E('擲岩', '拔起一塊巨岩丟出去', 'wave', { pose: 'slam', multiplier: 1.8, windup: 0.46, armor: true, reaction: 'knockback', knockback: 7, poise: 48, cooldown: 9.5, ai: [2, 9], projectile: { style: 'boulder', speed: 15, halfWidth: 0.85, range: 12 } }),
    U('大地崩毀', '地震一圈圈往外推，岩柱接連升起', 'crush', { pose: 'ground', multiplier: 0.8, active: 1.8, radius: 3, height: 0.9, multiHit: { count: 4, interval: 0.42, growth: 1.7 }, early: { multiplier: 0.2, reaction: 'heavy', knockback: 0.4, poise: 24 }, waves: { count: 8, interval: 0.23 }, strike: { place: 'target', skill: 'pillar' } }),
    hit('pillar', '岩柱', 'U', { fx: ROCK, delay: 0.44, radius: 2, lead: 0.85, multiplier: 0.54, reaction: 'light', knockback: 0.2, poise: 14 }),
    hit('wake', '裂地', 'Q', { fx: { pillar: 0.6 }, delay: 0.16, radius: 1.7, multiplier: 0.45, reaction: 'heavy', poise: 18 }),
    hit('after', '餘震', 'Q', { fx: { pillar: 0.6 }, delay: 0.3, radius: 3.8, height: 0.9, multiplier: 0.85, reaction: 'knockback', knockback: 8, poise: 40, energyGain: 5 }),
  ]),
  /** 61 艾蓮：把誓言刻在石頭上的騎士 */
  kit('elen', 'earth', 'sword', ({ Q, E, U, hit }) => [
    Q('晶石誓約', '六秒內挨打會喚出晶刺，並回復生命', 'pulse', { multiplier: 0.75, armor: true, reaction: 'heavy', poise: 24, cooldown: 12.5, buffs: ['elen_vow'] }),
    E('聖岩劍', '巨大岩劍從天插落', 'drop', { fx: { pillar: 1, falling: true }, multiplier: 1.75, windup: 0.34, poise: 40, cooldown: 9, ai: [0, 8], strike: { place: 'target', delay: 0.5, radius: 1.9, lead: 0.75 } }),
    U('環岩聖域', '岩環隨身升起，聖岩同時追擊對手', 'rain', { pose: 'ground', fx: { pillar: 0.6 }, multiplier: 0.4, active: 2.4, height: 2.2, reaction: 'flinch', knockback: 0.2, poise: 7, ai: [0, 7], waves: { count: 11, interval: 0.23 }, strike: { place: 'target', delay: 0.44, radius: 1.8, lead: 0.85 }, zone: { attach: true, radius: 6.5, duration: 3.4, interval: 0.5, damage: 6, height: 1.9, status: 'mired', finale: 'end' } }),
    hit('answer', '誓刺', 'Q', { fx: { pillar: 0.5 }, delay: 0.18, radius: 1.7, lead: 0.5, multiplier: 0.42, reaction: 'light', poise: 18 }),
    hit('end', '聖域崩解', 'U', { fx: ROCK, delay: 0.55, radius: 3.8, lead: 0.5, multiplier: 0.5, reaction: 'knockback', knockback: 10, poise: 48 }),
  ]),
  /** 62 薇琪：在戰場上種花的園丁 */
  kit('vicky', 'earth', 'bow', ({ Q, E, U, hit, area }) => [
    Q('追蹤晶刺', '三枚晶刺緩緩繞向對手', 'wave', { multiplier: 0.42, active: 0.3, reaction: 'light', knockback: 0.4, poise: 12, cooldown: 7.5, energyGain: 5, ai: [2, 12], waves: { count: 3, interval: 0.12 }, projectile: { style: 'orb', speed: 13, turnRate: 3, halfWidth: 0.4, range: 17, spread: [-0.7, 0.7, 0] } }),
    E('晶花種子', '在對手身邊種下晶花，稍後盛開', 'drop', { fx: { pillar: 0.5 }, multiplier: 1.25, reaction: 'heavy', knockback: 1, poise: 24, cooldown: 10, strike: { place: 'target', delay: 0.8, radius: 2.5, lead: 0.6, zone: 'petals' } }),
    U('晶體花園', '花園盛開，晶花一朵朵綻裂', 'domain', { ai: [0, 13], zone: { place: 'target', follow: 3, radius: 6.4, duration: 5, interval: 0.4, damage: 4, height: 0.9, status: 'mired', eruption: 'flower', finale: 'end' } }),
    area('petals', '落瓣', 'E', { radius: 2.4, duration: 3, damage: 8, status: 'mired' }),
    hit('flower', '晶花', 'U', { fx: { pillar: 0.5 }, delay: 0.45, radius: 1.6, lead: 0.85, multiplier: 0.23, reaction: 'flinch', knockback: 0.2, poise: 5 }),
    hit('end', '百花', 'U', { fx: { pillar: 0.6 }, delay: 0.6, radius: 3.4, lead: 0.6, multiplier: 1, reaction: 'knockback', knockback: 9, poise: 40 }),
  ]),
  /** 63 塔莉：跟山靈說話的女孩，力氣是山借她的 */
  kit('tali', 'earth', 'greatsword', ({ Q, E, U, hit }) => [
    Q('山靈之拳', '山靈從地底揮出一拳', 'drop', { pose: 'ground', fx: ROCK, multiplier: 2.05, windup: 0.38, reaction: 'knockback', knockback: 9, poise: 52, cooldown: 9, ai: [0, 7.5], strike: { place: 'target', delay: 0.46, radius: 2, lead: 0.75 } }),
    E('推嶺', '一整排岩柱往前推進', 'row', { fx: ROCK, multiplier: 1.6, windup: 0.4, active: 0.6, armor: true, poise: 44, knockback: 5, cooldown: 10, ai: [1, 9], waves: { count: 5, interval: 0.11 }, strike: { place: 'forward', spacing: 1.8, delay: 0.14, radius: 1.35 } }),
    U('群嶺甦醒', '山靈醒來，岩柱與地震輪流襲來', 'domain', { pose: 'ground', zone: { place: 'target', follow: 3.8, radius: 6, duration: 4, interval: 0.52, damage: 7, height: 0.9, status: 'mired', eruption: 'peak', finale: 'end' } }),
    hit('peak', '山峰', 'U', { fx: ROCK, delay: 0.46, radius: 2, lead: 0.85, multiplier: 0.36, reaction: 'light', knockback: 0.2, poise: 14 }),
    hit('end', '山靈怒吼', 'U', { fx: ROCK, delay: 0.6, radius: 4.4, lead: 0.4, height: 1.2, multiplier: 1.7, reaction: 'knockback', knockback: 12, poise: 60 }),
  ]),
  /** 64 莉可：埋好線，再一次拉動 */
  kit('rico', 'earth', 'daggers', ({ Q, E, U, hit }) => [
    Q('雙向裂縫', '兩道裂縫左右包抄', 'wave', { pose: 'ground', multiplier: 0.72, height: 0.9, windup: 0.2, active: 0.12, knockback: 0.6, poise: 18, cooldown: 7.5, waves: { count: 2, interval: 0.04 }, projectile: { style: 'fissure', speed: 13, turnRate: 3, halfWidth: 0.55, range: 14, spread: [-0.75, 0.75] } }),
    E('晶爪突', '晶爪連抓三下，植入地脈', 'flurry', { multiplier: 0.46, windup: 0.12, active: 0.4, dash: 4.6, cooldown: 8, ai: [0, 5], multiHit: { count: 3, interval: 0.13 } }),
    U('八方地脈', '八道裂縫往外竄出，再彎回對手', 'tide', { pose: 'ground', multiplier: 0.62, windup: 0.65, active: 1, height: 0.9, reaction: 'light', knockback: 0.4, poise: 14, ai: [0, 9], waves: { count: 8, interval: 0.1 }, projectile: { style: 'fissure', speed: 12, turnRate: 5, halfWidth: 0.85, range: 17, spread: [-0.9, 0.9, -0.6, 0.6, -0.3, 0.3, 0, 0] }, zone: { ...CHASE, duration: 2.6, interval: 9, finale: 'end' } }),
    hit('end', '地脈合流', 'U', { fx: ROCK, delay: 0.5, radius: 2.8, lead: 0.7, multiplier: 1.1, reaction: 'knockback', knockback: 9, poise: 40 }),
    hit('snap', '引脈', 'Q', { fx: { pillar: 0.5 }, delay: 0.12, radius: 1.5, multiplier: 0.24, poise: 9 }),
  ]),
  /** 65 艾妲：用沙子做精密機械的發明家 */
  kit('ada', 'earth', 'pistol', ({ Q, E, U, hit, shot }) => [
    Q('砂晶漩渦', '在遠處捲起漩渦，拖慢並牽引', 'field', { cooldown: 10.5, zone: { place: 'target', follow: 1.2, radius: 3, duration: 3.2, interval: 0.4, damage: 10, height: 1.9, pull: 3.3, status: 'mired' } }),
    E('回砂鏢', '砂鏢去回各打一次', 'shot', { multiplier: 0.7, windup: 0.22, reaction: 'light', knockback: 0.6, poise: 15, cooldown: 7.5, projectile: { style: 'blade', speed: 17, halfWidth: 0.7, range: 10, pierce: true, returns: true } }),
    U('鎏金沙暴', '三層沙暴輪流逼近，最後合而為一', 'tide', { pose: 'cast', multiplier: 0.85, active: 1.2, reaction: 'light', knockback: 0.5, poise: 18, waves: { count: 3, interval: 0.5 }, projectile: { style: 'tornado', speed: 9, turnRate: 2, halfWidth: 1.3, range: 18 }, zone: { ...CHASE, duration: 3.4, interval: 0.5, eruption: 'grit', finale: 'end' } }),
    hit('grit', '流砂', 'U', { delay: 0.35, radius: 1.5, lead: 0.75, multiplier: 0.16, reaction: 'flinch', knockback: 0.2, poise: 4 }),
    hit('end', '鎏金', 'U', { fx: { falling: true }, delay: 0.55, radius: 3, lead: 0.6, multiplier: 1, reaction: 'knockback', knockback: 9, poise: 40 }),
    shot('side', '側砂', 'Q', { multiplier: 0.17, projectile: { style: 'orb', speed: 18, turnRate: 3.6, halfWidth: 0.3, range: 14 } }),
  ]),
  /** 66 瑪格：拆房子拆出來的功夫 */
  kit('marg', 'earth', 'axe', ({ Q, E, U, hit }) => [
    Q('劈山浪', '劈下一斧，震波帶著碎石往前衝', 'sweep', { fx: { pillar: 0.5 }, multiplier: 1.7, range: 3.2, arc: 1.4, reaction: 'knockback', knockback: 10, poise: 50, armor: true, cooldown: 8.5, ai: [0, 5.6], waves: { count: 3, interval: 0.1 }, strike: { place: 'forward', spacing: 1.9, skill: 'wake' } }),
    E('岩肩撞', '頂著岩肩衝撞，停下時震地', 'dash', { multiplier: 1.3, windup: 0.3, active: 0.3, dash: 6, armor: true, poise: 44, knockback: 2, cooldown: 9.5, waves: { count: 1, interval: 0 }, strike: { place: 'self', skill: 'stomp' } }),
    U('巨岩陣列', '巨岩從對手四周接連拔起', 'rain', { pose: 'ground', fx: ROCK, multiplier: 1.9, active: 1.5, height: 2, waves: { count: 6, interval: 0.28 }, early: { multiplier: 0.52, reaction: 'light', knockback: 0.3, poise: 18 }, strike: { place: 'target', delay: 0.5, radius: 1.9, growth: 0.32, lead: 0.85 } }),
    hit('wake', '碎石', 'Q', { fx: { pillar: 0.5 }, delay: 0.14, radius: 1.3, multiplier: 0.28, poise: 12 }),
    hit('stomp', '落腳', 'E', { fx: { pillar: 0.6 }, delay: 0.34, radius: 2.2, lead: 0.5, multiplier: 0.6, reaction: 'heavy', poise: 24 }),
  ]),
].flat());
