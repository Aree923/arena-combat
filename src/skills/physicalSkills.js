import { CHASE, kit } from './kitFactory.js';

/** 物理屬性角色（72 蕾雅以外的 11 名）：武技、破勢與節奏 */
export const PHYSICAL_SKILLS = Object.freeze([
  /** 31 亞瑟：招式樸素，因為每一劍都練過一萬次 */
  kit('arthur', 'physical', 'sword', ({ Q, E, U, hit }) => [
    Q('三疊衝', '踏步三連擊，最後一擊推開', 'flurry', { multiplier: 0.9, windup: 0.18, active: 0.5, dash: 3.6, reaction: 'knockback', knockback: 7, poise: 26, cooldown: 7.5, ai: [0, 4.8], multiHit: { count: 3, interval: 0.17 }, early: { multiplier: 0.55, reaction: 'heavy', knockback: 0.6, poise: 16 } }),
    E('升劍氣', '挑劍放出直線劍氣', 'wave', { multiplier: 1.35, windup: 0.24, poise: 28, cooldown: 8, projectile: { style: 'blade', speed: 24, halfWidth: 0.8, range: 12 } }),
    U('無雙劍勢', '六道劍氣連斬，最後一道最寬', 'tide', { multiplier: 1.5, active: 1.3, waves: { count: 6, interval: 0.22 }, early: { multiplier: 0.38, reaction: 'light', knockback: 0.4, poise: 9 }, projectile: { style: 'blade', speed: 20, turnRate: 1.8, halfWidth: 1.6, range: 17 } }),
  ]),
  /** 32 艾里斯：話少、手穩、從不補第二箭 */
  kit('iris', 'physical', 'bow', ({ Q, E, U, hit }) => [
    Q('穿雲矢', '蓄滿一口氣的穿透能量箭', 'shot', { multiplier: 1.75, windup: 0.5, reaction: 'heavy', knockback: 5, poise: 32, cooldown: 8, ai: [3, 13], projectile: { style: 'arrow', speed: 54, range: 26, halfWidth: 0.34, pierce: true } }),
    E('隼眼', '七秒內箭矢更快更痛，並立即加速', 'self', { cooldown: 13, ai: [3, 13], buffs: ['iris_hawk', 'haste'], refreshDodge: true }),
    U('白隼時刻', '專注到極致，箭影自動追擊要害', 'domain', { pose: 'self', windup: 0.6, buffs: ['iris_hawk'], ai: [0, 13], zone: { ...CHASE, follow: 5, radius: 6, duration: 4, interval: 0.3, eruption: 'arrow', finale: 'end' } }),
    hit('arrow', '隼影', 'U', { fx: { falling: true }, delay: 0.38, radius: 1.35, lead: 0.85, multiplier: 0.22, reaction: 'flinch', knockback: 0.2, poise: 4 }),
    hit('end', '一矢定勝', 'U', { fx: { falling: true }, delay: 0.55, radius: 2.4, lead: 0.7, multiplier: 1.35, reaction: 'knockback', knockback: 9, poise: 42 }),
  ]),
  /** 33 霍爾：專挑站得最穩的人下手 */
  kit('hal', 'physical', 'greatsword', ({ Q, E, U, hit }) => [
    Q('破軍', '全力前劈，削韌極高', 'sweep', { multiplier: 2.3, windup: 0.46, range: 4.6, arc: 1.3, reaction: 'knockback', knockback: 9, poise: 66, armor: true, cooldown: 9, ai: [0, 4.3] }),
    E('鐵步', '踏步逼近，停下時反手橫掃', 'dash', { multiplier: 1.6, windup: 0.26, dash: 4.8, range: 3.1, arc: 3.4, armor: true, poise: 42, knockback: 4, cooldown: 9 }),
    U('破軍三連', '三記重劈，一記比一記重', 'crush', { multiplier: 0.9, active: 1.6, radius: 3.6, dash: 4, steerActive: true, multiHit: { count: 3, interval: 0.44, growth: 0.7 }, early: { multiplier: 0.3, reaction: 'heavy', knockback: 0.4, poise: 34 }, waves: { count: 6, interval: 0.26 }, strike: { place: 'target', skill: 'shock' } }),
    hit('shock', '裂地勁', 'U', { delay: 0.46, radius: 2.1, lead: 0.88, multiplier: 0.74, reaction: 'light', knockback: 0.2, poise: 20 }),
  ]),
  /** 34 西洛：月亮缺了一角，刀就快了一分 */
  kit('silo', 'physical', 'daggers', ({ Q, E, U, hit }) => [
    Q('月牙亂舞', '七連斬，越斬越快', 'flurry', { multiplier: 0.36, windup: 0.12, active: 0.62, dash: 3, range: 2.3, reaction: 'heavy', knockback: 0.4, poise: 9, energyGain: 3, cooldown: 7.5, ai: [0, 3.6], multiHit: { count: 7, interval: 0.085 } }),
    E('殘月退', '後撤並甩出兩道月牙', 'wave', { multiplier: 0.6, windup: 0.12, active: 0.22, recovery: 0.18, dash: -3.8, reaction: 'light', knockback: 0.6, poise: 14, cooldown: 8, refreshDodge: true, ai: [0, 4.5], waves: { count: 2, interval: 0.12 }, projectile: { style: 'blade', speed: 21, halfWidth: 0.75, range: 9, spread: [-0.1, 0.1] } }),
    U('朔望極速', '進入極速，月影連斬並大幅加快攻擊', 'domain', { pose: 'self', windup: 0.42, recovery: 0.2, buffs: ['silo_rush'], ai: [0, 6], zone: { ...CHASE, follow: 4.8, duration: 3, interval: 0.32, eruption: 'moon', finale: 'end' } }),
    hit('moon', '月影', 'U', { delay: 0.28, radius: 1.5, lead: 0.75, phantom: true, multiplier: 0.2, reaction: 'flinch', knockback: 0.2, poise: 4 }),
    hit('end', '朔月', 'U', { delay: 0.45, radius: 2.3, lead: 0.7, phantom: true, multiplier: 0.95, reaction: 'heavy', knockback: 2, poise: 34 }),
  ]),
  /** 35 諾爾：先標定，再扣扳機 */
  kit('nor', 'physical', 'pistol', ({ Q, E, U, hit }) => [
    Q('高能彈', '一發高傷害穿透彈', 'shot', { multiplier: 1.5, windup: 0.44, recovery: 0.4, reaction: 'heavy', knockback: 5, poise: 32, cooldown: 7.5, projectile: { style: 'bullet', speed: 52, range: 18, halfWidth: 0.36, pierce: true } }),
    E('標定', '鎖定對手，接下來五次命中追加打擊', 'drop', { multiplier: 0.5, windup: 0.18, recovery: 0.2, reaction: 'light', knockback: 0.4, poise: 10, cooldown: 11, status: 'nor_lock', ai: [1, 12], strike: { place: 'target', delay: 0.32, radius: 1.8, lead: 0.8 } }),
    U('多重鎖定', '八個準星同時鎖定，依序開火', 'rain', { pose: 'cast', multiplier: 1.4, active: 1.2, height: 2.2, fx: { falling: true }, waves: { count: 8, interval: 0.15 }, early: { multiplier: 0.38, reaction: 'flinch', knockback: 0.2, poise: 6 }, strike: { place: 'target', delay: 0.44, radius: 1.5, growth: 0.08, lead: 0.9 } }),
    hit('tap', '追加射擊', 'E', { delay: 0.12, radius: 1.2, multiplier: 0.24, reaction: 'flinch', poise: 7 }),
  ]),
  /** 36 格倫：越打越熱的老戰士，流血才開始認真 */
  kit('glen', 'physical', 'axe', ({ Q, E, U, hit }) => [
    Q('戰意劈', '戰意灌進斧刃，往前猛劈兩次', 'sweep', { pose: 'flurry', multiplier: 0.95, windup: 0.34, active: 0.36, range: 3.2, arc: 2, dash: 2, knockback: 2, poise: 34, armor: true, cooldown: 8, ai: [0, 4], spend: { max: 60, damage: 0.8 }, multiHit: { count: 2, interval: 0.24 } }),
    E('戰吼', '吼聲震退近敵，提高攻擊與戰意', 'pulse', { multiplier: 0.8, reaction: 'knockback', knockback: 9, poise: 26, armor: true, cooldown: 13, buffs: ['glen_rage'] }),
    U('孤注', '耗盡戰意，躍起後一斧定生死', 'domain', { pose: 'slam', spend: { max: 100, damage: 0.7 }, multiplier: 1, ai: [0, 6], zone: { ...CHASE, follow: 4.8, radius: 6, duration: 2.5, interval: 0.36, eruption: 'step', finale: 'end' } }),
    hit('step', '逼近', 'U', { delay: 0.38, radius: 2.1, lead: 0.88, multiplier: 0.4, reaction: 'light', knockback: 0.2, poise: 14 }),
    hit('end', '定生死', 'U', { fx: { falling: true }, delay: 0.55, radius: 3.8, lead: 0.7, multiplier: 1.2, reaction: 'knockback', knockback: 14, poise: 64 }),
  ]),
  /** 67 艾莉絲：把劍術當成書法。分身與餘墨見 CloneSystem */
  kit('alice', 'physical', 'sword', ({ Q, E, U, hit }) => [
    Q('群墨', '畫出三個分身，場上所有分身出現在對手面前，隨即引爆噴出墨水', 'self', { pose: 'cast', windup: 0.3, active: 0.1, recovery: 0.28, cooldown: 9, ai: [0, 16], draw: { count: 3, rally: true, burst: { skill: 'alice_burst', fuse: 0.5, gap: 0.05 } } }),
    E('銀流步', '滑向對手並在原地留下分身；沒打中時身旁再畫一個', 'dash', { multiplier: 0.8, windup: 0.14, active: 0.34, recovery: 0.22, dash: 6, arc: 3.6, reaction: 'light', knockback: 0.4, poise: 17, cooldown: 8, ai: [1, 6], multiHit: { count: 2, interval: 0.2 }, draw: { trace: true, onMiss: true } }),
    U('萬筆歸一', '必中的一刺定住對手，每點餘墨從不同方向追加一刺，最後引爆所有筆跡', 'rain', { pose: 'dash', multiplier: 0.2, windup: 0.6, active: 0.5, recovery: 0.35, reaction: 'flinch', knockback: 0.1, poise: 6, height: 2.4, encore: { status: 'alice_ink', interval: 0.2, worth: 6, finale: { skill: 'alice_bloom', after: 0.37, perWave: 0.08 } }, rush: { reach: 1.3, hold: 0.11, scatter: [2.3, 3.3], bind: 0.5 }, certain: true, strike: { place: 'target', delay: 0.08, radius: 1.5 } }),
    hit('bloom', '筆跡引爆', 'U', { delay: 0.45, radius: 2.8, multiplier: 0.8, reaction: 'knockback', knockback: 9, poise: 42, height: 2.4, unbinds: true }),
    hit('burst', '墨爆', 'Q', { delay: 0.5, radius: 2.3, multiplier: 0.45, reaction: 'light', knockback: 1.2, poise: 9 }),
  ]),
  /** 68 薇妮：專打你出招的那一瞬間 */
  kit('winnie', 'physical', 'bow', ({ Q, E, U, hit }) => [
    Q('雙隼矢', '兩支穿透箭一前一後', 'shot', { multiplier: 0.85, windup: 0.34, active: 0.2, reaction: 'light', knockback: 1.5, poise: 18, cooldown: 7.5, waves: { count: 2, interval: 0.16 }, projectile: { style: 'arrow', speed: 48, range: 24, halfWidth: 0.26, pierce: true } }),
    E('俯衝踢', '俯衝踢開對手，借力重置閃避', 'dash', { multiplier: 1.2, windup: 0.16, active: 0.22, recovery: 0.22, dash: 4.6, reaction: 'knockback', knockback: 12, poise: 24, cooldown: 10, refreshDodge: true, ai: [0, 5.2] }),
    U('蒼隼領域', '進入專注領域，箭影連續追擊對手', 'domain', { pose: 'self', windup: 0.6, buffs: ['winnie_zone'], ai: [0, 12], zone: { ...CHASE, radius: 6, duration: 4.4, interval: 0.34, eruption: 'dive', finale: 'end' } }),
    hit('dive', '隼落', 'U', { fx: { falling: true }, delay: 0.4, radius: 1.4, lead: 0.85, multiplier: 0.28, reaction: 'flinch', knockback: 0.2, poise: 4 }),
    hit('end', '獵隼', 'U', { fx: { falling: true }, delay: 0.55, radius: 2.4, lead: 0.7, multiplier: 0.8, reaction: 'heavy', knockback: 5, poise: 38 }),
    hit('weak', '要害', 'Q', { delay: 0.1, radius: 1.3, multiplier: 0.22, reaction: 'light', poise: 12 }),
  ]),
  /** 69 凱莉：天亮之前，她都不會停手 */
  kit('carrie', 'physical', 'greatsword', ({ Q, E, U, hit }) => [
    Q('破曉衝擊', '劈出橫貫前方的衝擊波', 'wave', { pose: 'slam', multiplier: 2, windup: 0.42, poise: 56, knockback: 6, armor: true, cooldown: 8.5, projectile: { style: 'wave', speed: 20, halfWidth: 1.5, range: 10 } }),
    E('連砸', '往前三連砸地，步步進逼', 'flurry', { pose: 'flurry', multiplier: 0.72, windup: 0.3, active: 0.66, recovery: 0.36, dash: 4, range: 3.1, arc: 1.5, armor: true, poise: 26, knockback: 0.6, cooldown: 9.5, ai: [0, 5], multiHit: { count: 3, interval: 0.22 } }),
    U('曙光連擊', '五連重擊，最後的衝擊照亮全場', 'crush', { pose: 'flurry', multiplier: 0.4, active: 1.3, radius: 3.4, dash: 6, steerActive: true, reaction: 'heavy', knockback: 0.4, poise: 20, multiHit: { count: 5, interval: 0.25 }, zone: { ...CHASE, follow: 4.6, duration: 2.7, interval: 0.36, eruption: 'ray', finale: 'end' } }),
    hit('ray', '曙光', 'U', { fx: { falling: true }, delay: 0.42, radius: 1.9, lead: 0.85, multiplier: 0.5, reaction: 'flinch', knockback: 0.2, poise: 8 }),
    hit('end', '破曉', 'U', { fx: { falling: true }, delay: 0.55, radius: 4.2, lead: 0.6, multiplier: 1, reaction: 'knockback', knockback: 14, poise: 62 }),
  ]),
  /** 70 米蕾：閃過之後才是她的回合 */
  kit('mirei', 'physical', 'daggers', ({ Q, E, U, hit }) => [
    Q('朧月連斬', '旋身四圈，圈圈相連', 'spin', { multiplier: 0.8, windup: 0.14, active: 0.6, recovery: 0.22, radius: 2.1, dash: 2.4, reaction: 'heavy', knockback: 2, cooldown: 7.5, ai: [0, 3], multiHit: { count: 4, interval: 0.15 }, early: { multiplier: 0.36, reaction: 'light', knockback: 0.2, poise: 8 } }),
    E('月返', '繞到背後斬擊，原地月影同時出刀', 'drop', { pose: 'dash', multiplier: 1.35, windup: 0.16, recovery: 0.22, height: 1.9, reaction: 'light', knockback: 0.6, poise: 22, cooldown: 8, ai: [0, 6], blink: { distance: 6, behind: 1.25 }, strike: { place: 'target', delay: 0.18, radius: 1.7, phantom: true } }),
    U('滿月極速', '滿月升起，月輪與人同時進攻', 'domain', { pose: 'self', windup: 0.45, recovery: 0.2, buffs: ['mirei_rush'], ai: [0, 6.5], zone: { ...CHASE, follow: 5, duration: 3.4, interval: 0.36, eruption: 'disc', finale: 'end' } }),
    hit('disc', '月輪', 'U', { delay: 0.3, radius: 1.6, lead: 0.75, multiplier: 0.24, reaction: 'flinch', knockback: 0.2, poise: 5 }),
    hit('end', '滿月', 'U', { fx: { falling: true }, delay: 0.5, radius: 2.6, lead: 0.7, multiplier: 1, reaction: 'heavy', knockback: 3, poise: 36 }),
    hit('counter', '月影', 'E', { delay: 0.12, radius: 1.5, phantom: true, multiplier: 0.35, poise: 10 }),
  ]),
  /** 71 艾可：眼睛裡的星星會自己找目標 */
  kit('aiko', 'physical', 'pistol', ({ Q, E, U, hit }) => [
    Q('快速鎖定', '五發追蹤彈，自動找上對手', 'shot', { multiplier: 0.3, windup: 0.2, active: 0.36, reaction: 'flinch', knockback: 0.8, poise: 9, energyGain: 3, cooldown: 7.5, ai: [1.5, 10], waves: { count: 5, interval: 0.075 }, projectile: { style: 'orb', speed: 22, turnRate: 3.6, halfWidth: 0.3, range: 15, spread: [-0.8, 0.8, -0.4, 0.4, 0] } }),
    E('星步', '往前翻滾連開三槍', 'shot', { multiplier: 0.4, windup: 0.1, active: 0.3, recovery: 0.2, dash: 4, reaction: 'light', knockback: 0.4, poise: 10, steerActive: true, refreshDodge: true, cooldown: 9, ai: [3, 9], waves: { count: 3, interval: 0.1 }, projectile: { style: 'bullet', speed: 36, range: 12, halfWidth: 0.2 } }),
    U('星瞳矩陣', '星形砲台圍住對手，全數鎖定開火', 'domain', { fx: { zone: 'orbit' }, buffs: ['haste'], ai: [0, 10], zone: { ...CHASE, radius: 6, duration: 4.2, interval: 0.28, eruption: 'beam', finale: 'end' } }),
    hit('beam', '星光', 'U', { fx: { falling: true }, delay: 0.38, radius: 1.35, lead: 0.85, multiplier: 0.2, reaction: 'flinch', knockback: 0.2, poise: 4 }),
    hit('end', '星瞳', 'U', { fx: { falling: true }, delay: 0.55, radius: 2.8, lead: 0.7, multiplier: 1.2, reaction: 'knockback', knockback: 9, poise: 40 }),
    hit('star', '星擊', 'Q', { fx: { falling: true }, delay: 0.16, radius: 1.5, lead: 0.5, multiplier: 0.42, poise: 14 }),
  ]),
].flat());
