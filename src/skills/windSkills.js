import { CHASE, kit } from './kitFactory.js';

/** 風屬性角色（40 莉絲以外的 11 名）：速度、位移與聚集 */
export const WIND_SKILLS = Object.freeze([
  /** 01 凱爾：追風的劍士，劍過之處風刃隨後才到 */
  kit('kyle', 'wind', 'sword', ({ Q, E, U, hit }) => [
    Q('嵐牙突進', '突進穿過對手，沿路風刃隨後引爆', 'dash', { multiplier: 1.15, windup: 0.16, dash: 6.2, knockback: 1, cooldown: 7.5, ai: [1.8, 7.4], waves: { count: 4, interval: 0.07 }, strike: { place: 'self', skill: 'rift' } }),
    E('迴嵐刃', '擲出會飛回手中的風刃', 'wave', { multiplier: 0.8, windup: 0.24, cooldown: 8.5, projectile: { style: 'blade', speed: 18, halfWidth: 0.9, range: 9, pierce: true, returns: true } }),
    U('嵐獄千斬', '旋風聚住對手，連斬後一刀吹散', 'domain', { fx: { zone: 'tornado' }, zone: { place: 'target', follow: 4.4, radius: 5, duration: 3, interval: 0.32, damage: 4, height: 2.2, pull: 4.2, eruption: 'slash', finale: 'end' } }),
    hit('rift', '風隙', 'Q', { delay: 0.5, radius: 1.3, multiplier: 0.22, poise: 6, energyGain: 1 }),
    hit('slash', '嵐斬', 'U', { delay: 0.3, radius: 1.7, lead: 0.8, phantom: true, multiplier: 0.25, reaction: 'flinch', knockback: 0.2, poise: 5 }),
    hit('end', '散嵐', 'U', { delay: 0.5, radius: 3, lead: 0.7, multiplier: 1.05, reaction: 'knockback', knockback: 13, poise: 45 }),
  ]),
  /** 02 艾文：沉穩的弓手，站得越定，風越聽話 */
  kit('ivan', 'wind', 'bow', ({ Q, E, U, hit, area }) => [
    Q('穿嵐箭', '貫穿一切的風箭，風壓越高越痛', 'shot', { multiplier: 1.35, windup: 0.42, reaction: 'heavy', knockback: 5, poise: 26, cooldown: 7.5, spend: { max: 50, damage: 0.6 }, projectile: { style: 'arrow', speed: 44, range: 24, halfWidth: 0.4, pierce: true } }),
    E('羽落風阱', '在對手腳下張開風阱，把人往中心拉', 'drop', { multiplier: 0.7, reaction: 'light', cooldown: 11, strike: { place: 'target', delay: 0.45, radius: 1.9, lead: 0.6, zone: 'trap' } }),
    U('蒼羽暴雨', '箭雨連降九波，越落越廣', 'rain', { multiplier: 1.1, active: 1.7, fx: { falling: true, zone: 'wind' }, waves: { count: 9, interval: 0.2 }, early: { multiplier: 0.3, reaction: 'flinch', knockback: 0.3, poise: 6 }, strike: { place: 'target', delay: 0.5, radius: 1.7, growth: 0.16, lead: 0.85 } }),
    area('trap', '風阱', 'E', { radius: 3, duration: 2.4, interval: 0.4, damage: 10, height: 1.9, pull: 4 }),
    hit('gust', '蓄風', 'Q', { delay: 0.12, radius: 1.4, multiplier: 0.24, reaction: 'flinch', poise: 7 }),
  ]),
  /** 03 洛克：一劍颳起一陣風的巨漢 */
  kit('rock', 'wind', 'greatsword', ({ Q, E, U, shot }) => [
    Q('裂風扇', '橫掃出大型扇形風壓', 'sweep', { multiplier: 2.1, range: 5.2, arc: 2.2, knockback: 9, reaction: 'knockback', poise: 50, armor: true, cooldown: 8.5, ai: [0, 4.8] }),
    E('嵐吼', '一聲怒吼把對手吸到劍前', 'pulse', { pose: 'ground', multiplier: 0.8, windup: 0.36, radius: 6, knockback: -16, reaction: 'heavy', poise: 30, armor: true, cooldown: 11, ai: [2, 5.6] }),
    U('三重龍捲', '三道龍捲追著對手，最後一道最猛', 'tide', { multiplier: 1.7, active: 1.1, waves: { count: 3, interval: 0.45 }, early: { multiplier: 0.95, reaction: 'heavy', knockback: 1, poise: 26 }, projectile: { style: 'tornado', speed: 11, turnRate: 1.7, halfWidth: 1.5, range: 20 } }),
    shot('gale', '風壓', 'Q', { multiplier: 0.95, reaction: 'heavy', knockback: 5, poise: 30, energyGain: 4, projectile: { style: 'wave', speed: 18, halfWidth: 1.5, range: 9 } }),
  ]),
  /** 04 席恩：停不下來的快刀，殘影比本人還多 */
  kit('sean', 'wind', 'daggers', ({ Q, E, U, hit }) => [
    Q('疾影三閃', '三次連續突刺，殘影同步補刀', 'flurry', { multiplier: 0.5, windup: 0.12, active: 0.42, dash: 4.4, cooldown: 7.5, ai: [0, 5], multiHit: { count: 3, interval: 0.14 }, waves: { count: 3, interval: 0.14 }, strike: { place: 'target', skill: 'echo' } }),
    E('逆風換位', '繞到背後，原地留下一道風爆，並重置閃避', 'drop', { pose: 'dash', multiplier: 0.9, windup: 0.14, recovery: 0.2, height: 1.9, reaction: 'light', knockback: 0.5, poise: 16, cooldown: 9, refreshDodge: true, ai: [0, 2.8], blink: { distance: 5.5, behind: 1.2 }, strike: { place: 'trace', delay: 0.4, radius: 2.3 } }),
    U('群影同步', '眾多殘影同步連擊，期間普攻更痛', 'domain', { pose: 'self', windup: 0.5, buffs: ['wind_sync'], ai: [0, 7], zone: { ...CHASE, follow: 5, duration: 3.2, interval: 0.28, eruption: 'shade', finale: 'end' } }),
    hit('echo', '殘影', 'Q', { delay: 0.3, radius: 1.4, lead: 0.4, phantom: true, multiplier: 0.2, reaction: 'flinch', knockback: 0.3, poise: 5 }),
    hit('shade', '群影', 'U', { delay: 0.3, radius: 1.5, lead: 0.75, phantom: true, multiplier: 0.24, reaction: 'flinch', knockback: 0.2, poise: 5 }),
    hit('end', '合影', 'U', { delay: 0.45, radius: 2.4, lead: 0.7, phantom: true, multiplier: 1, reaction: 'knockback', knockback: 9, poise: 34 }),
  ]),
  /** 05 諾亞：腳不沾地的槍手 */
  kit('noah', 'wind', 'pistol', ({ Q, E, U, hit, area, shot }) => [
    Q('滑翔彈幕', '往後滑行，撒出六發扇形風彈', 'shot', { multiplier: 0.3, windup: 0.12, active: 0.34, recovery: 0.22, reaction: 'flinch', knockback: 2.2, poise: 9, dash: -5, energyGain: 3, cooldown: 8, ai: [0, 6], waves: { count: 6, interval: 0.055 }, projectile: { style: 'bullet', speed: 30, range: 12, halfWidth: 0.2, spread: [-0.26, 0.16, -0.06, 0.06, -0.16, 0.26] } }),
    E('氣流球', '緩慢前進的氣流球，沿路留下吸力', 'wave', { multiplier: 0.9, cooldown: 10, reaction: 'light', knockback: 0.5, projectile: { style: 'orb', speed: 7, turnRate: 1.6, halfWidth: 0.8, range: 12, trail: { skill: 'draft', spacing: 2.6 } } }),
    U('環風集束', '風環由外向內收縮，在中心爆開', 'rain', { multiplier: 1.6, active: 1.6, fx: { zone: 'wind' }, waves: { count: 6, interval: 0.28 }, early: { multiplier: 0.4, reaction: 'light', knockback: -3, poise: 9 }, strike: { place: 'target', delay: 0.5, radius: 5.2, growth: -0.62, lead: 0.85 } }),
    area('draft', '餘流', 'E', { radius: 1.8, duration: 1.8, interval: 0.45, damage: 7, height: 1.9, pull: 2.8 }),
    shot('drift', '浮能彈', 'Q', { multiplier: 0.2, projectile: { style: 'orb', speed: 15, turnRate: 3, halfWidth: 0.35, range: 15 } }),
  ]),
  /** 06 格雷：把風壓壓進斧刃，再一次放開 */
  kit('gray', 'wind', 'axe', ({ Q, E, U, hit }) => [
    Q('天裂震地', '風壓貼地擴散兩圈，第二圈擊退', 'quake', { multiplier: 1.35, radius: 2.7, active: 0.42, cooldown: 8.5, multiHit: { count: 2, interval: 0.3, growth: 2 }, early: { multiplier: 0.95, reaction: 'heavy', knockback: 0.5, poise: 26 } }),
    E('壓風輪', '推出沉重的風輪，削韌極高', 'wave', { multiplier: 1.4, windup: 0.36, poise: 52, knockback: 5, armor: true, cooldown: 9, projectile: { style: 'tornado', speed: 13, halfWidth: 0.9, range: 9 } }),
    U('風暴巨環', '四重風環接連炸開，最後把人捲飛', 'crush', { multiplier: 1.35, active: 1.6, radius: 3.2, zone: { attach: true, radius: 9, duration: 1.9, interval: 0.5, damage: 8, height: 2, pull: 4.8 }, multiHit: { count: 4, interval: 0.4, growth: 1.3 }, early: { multiplier: 0.5, reaction: 'heavy', knockback: 0.3, poise: 22 }, waves: { count: 5, interval: 0.32 }, strike: { place: 'target', skill: 'eye' } }),
    hit('eye', '環眼', 'U', { delay: 0.42, radius: 2, lead: 0.85, multiplier: 0.38, reaction: 'light', knockback: 0.2, poise: 10 }),
    hit('vent', '洩壓', 'E', { delay: 0.1, radius: 3.6, multiplier: 0.8, reaction: 'knockback', knockback: 14, poise: 40, energyGain: 5 }),
  ]),
  /** 37 艾莉亞：以鈴聲指揮風的少女 */
  kit('aria', 'wind', 'sword', ({ Q, E, U, hit, area }) => [
    Q('鈴風突', '風刃突進，終點留下旋風', 'dash', { multiplier: 1.25, dash: 5.2, reaction: 'light', knockback: -4, cooldown: 8, waves: { count: 1, interval: 0 }, strike: { place: 'forward', spacing: 2.6, skill: 'land' } }),
    E('迴鈴', '四枚風鈴環繞自身，輪流飛斬', 'self', { fx: { zone: 'bells' }, cooldown: 13, ai: [0, 4.2], zone: { attach: true, radius: 4.6, duration: 5, interval: 0.6, height: 1.9, hidden: true, eruption: 'chime' } }),
    U('風環圓舞', '風環圍住對手，風刃從環上不斷射入', 'domain', { fx: { zone: 'wind' }, zone: { place: 'target', follow: 3.8, radius: 5, duration: 4, interval: 0.4, damage: 6, height: 2, eruption: 'blade', finale: 'end' } }),
    hit('land', '鈴渦', 'Q', { delay: 0.12, radius: 1.5, multiplier: 0.35, zone: 'whirl' }),
    area('whirl', '旋風', 'Q', { radius: 2.2, duration: 2.6, interval: 0.4, damage: 9, height: 1.9, pull: 3.6 }),
    hit('chime', '鈴斬', 'E', { delay: 0.28, radius: 1.3, lead: 0.5, multiplier: 0.24, reaction: 'flinch', poise: 6 }),
    hit('blade', '環刃', 'U', { delay: 0.42, radius: 1.8, lead: 0.85, multiplier: 0.24, reaction: 'flinch', knockback: 0.2, poise: 5 }),
    hit('end', '終鈴', 'U', { delay: 0.55, radius: 3.2, lead: 0.6, multiplier: 1.05, reaction: 'knockback', knockback: 10, poise: 42 }),
    hit('toll', '共鳴', 'E', { delay: 0.14, radius: 2, multiplier: 0.5, reaction: 'heavy', poise: 20 }),
  ]),
  /** 38 菲娜：展開風翼的射手 */
  kit('fina', 'wind', 'bow', ({ Q, E, U, area, shot }) => [
    Q('旋風箭', '穿透的旋風箭，沿路留下小旋風', 'shot', { multiplier: 1.05, windup: 0.4, reaction: 'heavy', knockback: 3, poise: 22, cooldown: 8, projectile: { style: 'arrow', speed: 26, range: 20, halfWidth: 0.42, pierce: true, trail: { skill: 'eddy', spacing: 3 } } }),
    E('翠羽翔', '振翅後躍並加速，同時射出兩箭', 'shot', { multiplier: 0.45, windup: 0.12, active: 0.28, recovery: 0.2, dash: -5.6, buffs: ['haste'], refreshDodge: true, cooldown: 12, ai: [0, 4.5], waves: { count: 2, interval: 0.12 }, projectile: { style: 'arrow', speed: 34, range: 18, halfWidth: 0.24, spread: [-0.06, 0.06] } }),
    U('風翼連星', '背展風翼，扇形箭雨一波接一波', 'tide', { pose: 'cast', multiplier: 0.32, windup: 0.7, active: 1.5, recovery: 0.4, reaction: 'flinch', knockback: 0.6, poise: 7, fx: { zone: 'wind' }, ai: [1, 12], waves: { count: 15, interval: 0.1 }, projectile: { style: 'plume', speed: 24, turnRate: 1.6, halfWidth: 0.5, range: 19, spread: [-0.4, -0.2, 0, 0.2, 0.4, 0.3, 0.1, -0.1, -0.3, 0, -0.35, 0.35, 0.15, -0.15, 0] } }),
    area('eddy', '小旋風', 'Q', { radius: 1.6, duration: 1.8, interval: 0.45, damage: 8, height: 1.9, pull: 2.2 }),
    shot('feather', '翠羽', 'E', { multiplier: 0.2, projectile: { style: 'plume', speed: 17, turnRate: 2.8, halfWidth: 0.4, range: 17 } }),
  ]),
  /** 39 薇拉：讓風暴一直不停的重劍手 */
  kit('vera', 'wind', 'greatsword', ({ Q, E, U, hit }) => [
    Q('扇形風暴', '風暴由近到遠越颳越寬', 'row', { pose: 'slam', multiplier: 2, windup: 0.36, cooldown: 8.5, knockback: 5, poise: 46, waves: { count: 3, interval: 0.14 }, strike: { place: 'forward', spacing: 2, delay: 0.14, radius: 1.3, growth: 0.6 } }),
    E('緞帶迴旋', '帶著長緞帶旋身推進，連掃三圈', 'spin', { multiplier: 1, radius: 2.9, dash: 4, armor: true, cooldown: 10.5, ai: [0, 4.6], multiHit: { count: 3, interval: 0.2 }, early: { multiplier: 0.55, reaction: 'heavy', knockback: 0.5, poise: 18 } }),
    U('風暴之眼', '巨大漩渦吸住對手，反覆絞殺後爆散', 'domain', { fx: { zone: 'tornado' }, zone: { place: 'target', follow: 3.4, radius: 5.6, duration: 3.4, interval: 0.34, damage: 17, height: 2.4, pull: 5.2, finale: 'end' } }),
    hit('end', '風眼崩散', 'U', { delay: 0.55, radius: 4, lead: 0.5, multiplier: 2, reaction: 'knockback', knockback: 14, poise: 58 }),
  ]),
  /** 41 諾薇：飄在半空往下開火 */
  kit('nova', 'wind', 'pistol', ({ Q, E, U, hit }) => [
    Q('浮空掃射', '輕身浮起，五發風彈自上落下', 'drop', { multiplier: 0.36, windup: 0.22, active: 0.5, recovery: 0.24, fx: { falling: true }, reaction: 'light', knockback: 0.6, poise: 10, cooldown: 8.5, ai: [0, 9], waves: { count: 5, interval: 0.1 }, strike: { place: 'target', delay: 0.36, radius: 1.3, lead: 0.7 } }),
    E('羽落步', '後躍撒下浮羽，稍後逐一爆開', 'shot', { multiplier: 0.35, windup: 0.12, active: 0.34, recovery: 0.2, dash: -4.8, cooldown: 9.5, refreshDodge: true, ai: [0, 4.4], waves: { count: 4, interval: 0.09 }, strike: { place: 'self', skill: 'down' }, projectile: { style: 'bullet', speed: 32, range: 12, halfWidth: 0.2, spread: [-0.1, 0.1, -0.04, 0.04] } }),
    U('浮空風場', '升起風場，風彈不斷往下傾瀉', 'domain', { fx: { zone: 'wind' }, zone: { place: 'target', follow: 4.2, radius: 5.2, duration: 4.2, interval: 0.3, damage: 3, height: 2.2, eruption: 'fall', finale: 'end' } }),
    hit('down', '浮羽', 'E', { delay: 0.95, radius: 1.5, multiplier: 0.3, reaction: 'light', poise: 9 }),
    hit('fall', '落風', 'U', { fx: { falling: true }, delay: 0.42, radius: 1.6, lead: 0.85, multiplier: 0.24, reaction: 'flinch', knockback: 0.2, poise: 4 }),
    hit('end', '風場墜落', 'U', { fx: { falling: true }, delay: 0.6, radius: 3, lead: 0.6, multiplier: 1.1, reaction: 'knockback', knockback: 10, poise: 40 }),
  ]),
  /** 42 蕾娜：把颶風當成地盤的首領 */
  kit('rena', 'wind', 'axe', ({ Q, E, U, hit, area }) => [
    Q('牽引旋風', '召來旋風牽住對手', 'field', { cooldown: 10, fx: { zone: 'tornado' }, zone: { place: 'target', follow: 1.5, radius: 3.4, duration: 2.8, interval: 0.4, damage: 13, height: 2, pull: 4.2 } }),
    E('颶風旋斧', '拖斧疾旋四圈，一路推進', 'spin', { multiplier: 1.1, active: 0.72, radius: 2.7, dash: 5, armor: true, cooldown: 9.5, ai: [0, 5.4], multiHit: { count: 4, interval: 0.17 }, early: { multiplier: 0.42, reaction: 'heavy', knockback: -2, poise: 14 } }),
    U('颶風領域', '以自己為風眼，吸近後一次爆發', 'domain', { pose: 'ground', ai: [0, 7], fx: { zone: 'tornado' }, zone: { attach: true, radius: 7.5, duration: 3.6, interval: 0.4, damage: 11, height: 2.2, pull: 5.2, eruption: 'gust', finale: 'end' } }),
    area('twister', '小旋風', 'Q', { radius: 1.8, duration: 1.8, interval: 0.45, damage: 11, height: 1.9, pull: 2.6 }),
    hit('gust', '風壓', 'U', { delay: 0.4, radius: 1.8, lead: 0.8, multiplier: 0.2, reaction: 'flinch', knockback: 0.2, poise: 6 }),
    hit('end', '風眼爆發', 'U', { delay: 0.55, radius: 4.2, lead: 0.5, multiplier: 1.35, reaction: 'knockback', knockback: 14, poise: 56 }),
  ]),
].flat());
