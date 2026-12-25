import { SWING } from '../weapons/weaponDefinitions.js';
import { HIT_KIND, arrow, skill, wave } from './skillFactory.js';

/**
 * 火屬性角色（19 阿爾以外的 11 名）的專屬技能。
 * 每名角色依序為 Q、E、大招，接著是由技能、區域或被動引發的衍生打擊。
 */
const { MELEE, AREA, PROJECTILE, STRIKE, SELF } = HIT_KIND;
const fire = (slot, o) => skill(slot, { family: 'fire', ...o });
/** 衍生打擊：不可直接施放 */
const spark = (id, name, slot, { delay, radius, lead, phantom, zone, ...o }) => fire(slot, {
  id, name, pose: 'ground', kind: STRIKE, derived: true, windup: 0, active: 0, recovery: 0, ai: [0, 0], reaction: 'light', knockback: 1, poise: 10, energyGain: 2, status: 'burn', ...o,
  strike: { delay, radius, ...(lead && { lead }), ...(phantom && { phantom }), ...(zone && { zone }) },
});
/** 衍生區域：留在地上的火 */
const field = (id, name, slot, zone) => fire(slot, { id, name, pose: 'self', kind: SELF, derived: true, windup: 0, active: 0, recovery: 0, ai: [0, 0], zone: { interval: 0.5, height: 0.9, status: 'burn', ...zone } });
const sound = (cast, impact, pitch) => ({ cast, impact, pitch });

/** 20 赤羽・索恩：獵人。瞄準越久，最後一箭炸得越大 */
const THORNE = [
  fire('skill1', { id: 'thorne_blaze', name: '爆炎箭', summary: '命中後在對手身上大範圍引爆', animation: 'bow1', sound: sound('hunt_draw', 'fire_impact', 1.1), kind: PROJECTILE, multiplier: 0.6, windup: 0.4, active: 0.06, recovery: 0.38, range: 22, height: 1.8, reaction: 'light', knockback: 1.5, poise: 14, cooldown: 8, ai: [2.5, 13], blast: 'thorne_burst',
    projectile: arrow({ speed: 34, range: 22, halfWidth: 0.34 }) }),
  fire('skill2', { id: 'thorne_rain', name: '赤羽箭雨', summary: '箭雨封住對手去路，地面持續燃燒', pose: 'cast', sound: sound('hunt_rain', 'shot_bow', 0.8), fx: { falling: true }, kind: STRIKE, multiplier: 0.34, windup: 0.32, active: 0.72, recovery: 0.3, height: 2.4, reaction: 'flinch', knockback: 0.5, poise: 8, cooldown: 12, ai: [2, 11],
    waves: { count: 5, interval: 0.16 }, strike: { place: 'target', delay: 0.55, radius: 1.6, lead: 0.7 },
    zone: { place: 'target', radius: 2.9, duration: 3.6, interval: 0.5, damage: 9, height: 0.8 } }),
  fire('ultimate', { id: 'thorne_bird', name: '火鳥凌空', summary: '三隻火鳥去回掠過，落羽不斷追人', pose: 'waves1', sound: sound('hunt_bird', 'fire_cast', 0.7), kind: PROJECTILE, multiplier: 0.7, windup: 0.8, active: 0.9, recovery: 0.45, range: 14, height: 2.4, reaction: 'heavy', knockback: 3, poise: 40, status: 'burn', steerActive: true, ai: [1.5, 12],
    waves: { count: 3, interval: 0.42 }, early: { multiplier: 0.36, reaction: 'light', knockback: 1, poise: 12 },
    projectile: wave({ style: 'bird', speed: 15, turnRate: 1.8, halfWidth: 1.9, range: 14, pierce: true, returns: true, trail: { skill: 'thorne_trail', spacing: 2.6 } }),
    zone: { place: 'target', follow: 4, radius: 8, duration: 2.6, interval: 0.6, height: 0.9, hidden: true, eruption: 'thorne_ember', finale: 'thorne_dive' } }),
  spark('thorne_burst', '爆炎', 'skill1', { delay: 0.12, radius: 2.3, multiplier: 0.85, reaction: 'heavy', knockback: 4, poise: 24 }),
  spark('thorne_pop', '獵焰', 'skill1', { delay: 0.1, radius: 1.5, multiplier: 0.34, poise: 10, reaction: 'flinch', status: null }),
  spark('thorne_ember', '落羽', 'ultimate', { fx: { falling: true }, delay: 0.45, radius: 1.8, lead: 0.85, height: 2.6, multiplier: 0.4, reaction: 'flinch', knockback: 0.3, poise: 4, energyGain: 0 }),
  spark('thorne_dive', '火鳥俯衝', 'ultimate', { fx: { falling: true }, delay: 0.55, radius: 2.7, lead: 0.7, height: 2.6, multiplier: 1.0, reaction: 'knockback', knockback: 10, poise: 40, energyGain: 0 }),
  field('thorne_trail', '鳥跡', 'ultimate', { radius: 1.5, duration: 1.8, damage: 5 }),
];

/** 21 熔岩・德洛：巨漢。走過的地方都變成熔岩 */
const DELO = [
  fire('skill1', { id: 'delo_pillar', name: '熔柱', summary: '前方接連噴出三道熔岩柱', pose: 'ground', sound: sound('magma_rise', 'fire_impact', 0.85), fx: { pillar: 1 }, kind: STRIKE, multiplier: 2.0, windup: 0.36, active: 0.4, recovery: 0.4, height: 2.6, reaction: 'heavy', knockback: 3, poise: 42, cooldown: 8, status: 'burn', ai: [1, 6.5],
    waves: { count: 3, interval: 0.17 }, shareHits: true, strike: { place: 'forward', spacing: 2.1, delay: 0.24, radius: 1.6 } }),
  fire('skill2', { id: 'delo_drag', name: '熔岩拖斬', summary: '拖劍衝撞，受擊不中斷，沿路留熔岩', pose: 'dash', sound: sound('magma_drag', 'fire_impact', 0.7), fx: { density: 2 }, kind: MELEE, swing: SWING.THRUST, multiplier: 1.6, windup: 0.34, active: 0.34, recovery: 0.44, range: 2.4, arc: 2, reaction: 'heavy', knockback: 5, poise: 44, dash: 5.4, armor: true, cooldown: 10, status: 'burn', ai: [2, 6.6],
    waves: { count: 3, interval: 0.13 }, strike: { place: 'self', skill: 'delo_spill' } }),
  fire('ultimate', { id: 'delo_tide', name: '熔岩巨浪', summary: '兩道寬大熔岩浪，退去後地面仍滾燙', pose: 'waves', sound: sound('magma_tide', 'earth_impact', 0.7), kind: PROJECTILE, multiplier: 1.85, windup: 0.85, active: 0.7, recovery: 0.55, height: 2.4, range: 18, reaction: 'knockback', knockback: 13, poise: 50, status: 'burn', steerActive: true, ai: [1.5, 9],
    waves: { count: 2, interval: 0.55 }, early: { multiplier: 1.35, reaction: 'heavy', knockback: 2, poise: 28 },
    projectile: wave({ speed: 12, turnRate: 0.8, halfWidth: 3, range: 18, trail: { skill: 'delo_pool', spacing: 3 } }) }),
  spark('delo_spill', '濺灑', 'skill2', { delay: 0.1, radius: 1.2, multiplier: 0.12, reaction: 'flinch', knockback: 0, poise: 2, energyGain: 0, zone: 'delo_pool' }),
  spark('delo_quake', '熔池', 'skill1', { delay: 0.14, radius: 1.8, multiplier: 0.6, reaction: 'heavy', knockback: 2, poise: 20, zone: 'delo_pool' }),
  spark('delo_core', '熔核迸裂', 'skill1', { delay: 0.16, radius: 3, multiplier: 1.0, reaction: 'heavy', knockback: 3, poise: 40, energyGain: 5 }),
  field('delo_pool', '熔岩', 'skill2', { radius: 1.5, duration: 3.2, damage: 13, status: 'lava' }),
];

/** 22 燼影・卡洛：刺客。疊燼痕，再一次引爆 */
const CALO = [
  fire('skill1', { id: 'calo_trace', name: '留影', summary: '閃到對手背後，原地殘影隨後爆炸', pose: 'dash', sound: sound('cinder_step', 'fire_impact', 1.2), kind: STRIKE, multiplier: 1.35, windup: 0.18, active: 0.08, recovery: 0.2, height: 1.9, reaction: 'heavy', knockback: 1.5, poise: 26, cooldown: 8.5, status: 'cinder', ai: [0, 4.2],
    blink: { distance: 5, behind: 1.25 }, strike: { place: 'trace', delay: 0.62, radius: 2.7, phantom: true } }),
  fire('skill2', { id: 'calo_ignite', name: '引燼', summary: '引爆所有燼痕，層數越多炸越多次', pose: 'cast', sound: sound('cinder_snap', 'fire_impact', 1.35), kind: STRIKE, multiplier: 0.5, windup: 0.22, active: 0.06, recovery: 0.28, height: 2, reaction: 'light', knockback: 1, poise: 12, cooldown: 7, ai: [0, 8], wants: { status: 'cinder', stacks: 3 },
    strike: { place: 'target', delay: 0.18, radius: 1.6, lead: 0.5 } }),
  fire('ultimate', { id: 'calo_eclipse', name: '燼影狀態', summary: '化為燼影追斬，最後引爆燼痕', pose: 'self', sound: sound('cinder_veil', 'fire_cast', 0.8), fx: { density: 1.8 }, kind: AREA, multiplier: 0.5, windup: 0.5, active: 0.1, recovery: 0.25, radius: 2.8, height: 2, reaction: 'light', knockback: 0.5, poise: 12, status: 'cinder', ai: [0, 5], buffs: ['cinder_form'],
    zone: { place: 'target', follow: 5, radius: 5, duration: 3.1, interval: 0.32, height: 2, hidden: true, eruption: 'calo_shade', finale: 'calo_end' } }),
  spark('calo_shade', '燼影', 'ultimate', { delay: 0.32, radius: 1.5, lead: 0.7, phantom: true, multiplier: 0.24, reaction: 'flinch', knockback: 0.3, poise: 5, energyGain: 0, status: 'cinder' }),
  spark('calo_end', '終燼', 'ultimate', { delay: 0.5, radius: 2.4, lead: 0.7, phantom: true, multiplier: 1.0, reaction: 'heavy', knockback: 2, poise: 35, energyGain: 0 }),
  spark('calo_pop', '燼爆', 'skill2', { delay: 0.12, radius: 1.5, multiplier: 0.3, reaction: 'light', knockback: 0.8, poise: 9, status: null }),
];

/** 23 日耀・雷恩：貼近開火的槍手。熱能越高越痛，跑動會散熱 */
const REIN = [
  fire('skill1', { id: 'rein_orb', name: '日耀彈', summary: '耗熱能的光球，命中後炸成日輪', animation: 'pistol1', sound: sound('solar_charge', 'fire_impact', 1.2), kind: PROJECTILE, multiplier: 0.8, windup: 0.34, active: 0.06, recovery: 0.34, range: 15, height: 1.9, reaction: 'light', knockback: 1, poise: 18, cooldown: 7.5, status: 'burn', ai: [2, 9], spend: { max: 60, damage: 0.5 }, blast: 'rein_flare',
    projectile: wave({ style: 'orb', speed: 15, turnRate: 1.5, halfWidth: 0.65, range: 15 }) }),
  fire('skill2', { id: 'rein_slide', name: '疾陽掃射', summary: '往前滑步連射五發，並重置閃避', animation: 'pistol1', sound: sound('solar_slide', 'shot_pistol', 1), kind: PROJECTILE, multiplier: 0.3, windup: 0.12, active: 0.34, recovery: 0.24, range: 11, height: 1.8, reaction: 'flinch', knockback: 1, poise: 9, cooldown: 10, dash: 4.2, energyGain: 3, refreshDodge: true, steerActive: true, ai: [2.6, 8],
    waves: { count: 5, interval: 0.07 }, projectile: arrow({ style: 'bullet', speed: 34, range: 11, halfWidth: 0.18, spread: [-0.2, 0.1, 0, -0.1, 0.2] }) }),
  fire('ultimate', { id: 'rein_sun', name: '太陽核心', summary: '升起小太陽，連續朝場內對手落下火球', pose: 'waves1', sound: sound('solar_rise', 'fire_cast', 0.6), fx: { zone: 'sun' }, kind: SELF, windup: 0.75, active: 0.12, recovery: 0.45, ai: [0, 11],
    zone: { place: 'target', follow: 4, radius: 6.4, duration: 4.6, interval: 0.46, height: 2.4, hidden: true, eruption: 'rein_fall', finale: 'rein_dusk' } }),
  spark('rein_flare', '日輪', 'skill1', { delay: 0.12, radius: 2.4, multiplier: 0.8, reaction: 'heavy', knockback: 3, poise: 22, energyGain: 4 }),
  spark('rein_fall', '落陽', 'ultimate', { fx: { falling: true }, delay: 0.45, radius: 1.7, lead: 0.85, height: 2.6, multiplier: 0.33, reaction: 'flinch', knockback: 0.4, poise: 5, energyGain: 0 }),
  spark('rein_dusk', '日沒', 'ultimate', { fx: { falling: true }, delay: 0.6, radius: 2.9, lead: 0.6, height: 2.6, multiplier: 1.25, reaction: 'knockback', knockback: 11, poise: 45, energyGain: 0 }),
];

/** 24 炎獄・布魯克：獄卒。用鎖鏈拖回來，再用烙印慢慢燒 */
const BRUK = [
  fire('skill1', { id: 'bruk_quake', name: '獄火震地', summary: '重擊地面，火環向外再震一次', pose: 'slam', sound: sound('inferno_slam', 'fire_impact', 0.7), kind: AREA, multiplier: 1.1, windup: 0.42, active: 0.34, recovery: 0.44, radius: 2.6, height: 0.9, reaction: 'knockback', knockback: 8, poise: 36, armor: true, cooldown: 9, status: 'burn', ai: [0, 3.2],
    multiHit: { count: 2, interval: 0.3, growth: 1.9 }, early: { multiplier: 0.9, reaction: 'heavy', knockback: 1, poise: 24 } }),
  fire('skill2', { id: 'bruk_chain', name: '熾鏈', summary: '甩出鎖鏈，把對手拖到面前並烙印', pose: 'cast', sound: sound('inferno_chain', 'physical_impact', 0.7), kind: PROJECTILE, multiplier: 0.8, windup: 0.32, active: 0.08, recovery: 0.4, range: 9.5, height: 1.9, reaction: 'heavy', knockback: -30, poise: 26, cooldown: 10, status: 'brand', ai: [3, 9],
    projectile: wave({ style: 'chain', speed: 24, halfWidth: 0.4, range: 9.5 }) }),
  fire('ultimate', { id: 'bruk_volcano', name: '火山牢獄', summary: '腳下化為火山，吸住對手反覆噴發', pose: 'ground', sound: sound('inferno_gate', 'earth_impact', 0.6), fx: { density: 2.4 }, kind: AREA, multiplier: 0.7, windup: 0.8, active: 0.12, recovery: 0.5, radius: 3.4, height: 1.9, reaction: 'heavy', knockback: 0.5, poise: 25, status: 'brand', ai: [0, 5],
    zone: { follow: 3, radius: 7.2, duration: 4.4, interval: 0.55, damage: 7, height: 0.9, pull: 3, eruption: 'bruk_erupt', finale: 'bruk_collapse' } }),
  spark('bruk_erupt', '噴發', 'ultimate', { fx: { pillar: 1 }, delay: 0.5, radius: 1.9, lead: 0.85, height: 2.6, multiplier: 0.28, reaction: 'flinch', knockback: 0.3, poise: 5, energyGain: 0 }),
  spark('bruk_collapse', '崩落', 'ultimate', { fx: { pillar: 1 }, delay: 0.6, radius: 3.4, lead: 0.6, height: 2.6, multiplier: 1.15, reaction: 'knockback', knockback: 12, poise: 50, energyGain: 0 }),
];

/** 55 赤焰・艾娜：決鬥家。每一劍都點燃一朵火花 */
const AINA = [
  fire('skill1', { id: 'aina_crest', name: '焰紋', summary: '接下來五次普攻各多引爆一朵火花', pose: 'self', sound: sound('duel_crest', 'fire_cast', 1.3), kind: SELF, windup: 0.16, active: 0.06, recovery: 0.12, cooldown: 10, ai: [0, 5], buffs: ['blaze', 'blaze', 'blaze', 'blaze', 'blaze'] }),
  fire('skill2', { id: 'aina_moons', name: '迴焰雙月', summary: '接連飛出兩道彎月火刃', pose: 'cast', sound: sound('duel_moon', 'fire_impact', 1.25), kind: PROJECTILE, multiplier: 0.8, windup: 0.24, active: 0.26, recovery: 0.3, range: 11, height: 1.8, reaction: 'heavy', knockback: 3, poise: 18, steerActive: true, cooldown: 8, status: 'burn', ai: [2, 8.5],
    waves: { count: 2, interval: 0.2 }, early: { reaction: 'light', knockback: 0.5, poise: 10 }, projectile: wave({ style: 'blade', speed: 19, halfWidth: 1.05, range: 11, turnRate: 0.8 }) }),
  fire('ultimate', { id: 'aina_finale', name: '赤焰終舞', summary: '五連突斬，火場追人後沖天引爆', pose: 'flurry', sound: sound('duel_finale', 'swing_heavy', 0.9), fx: { density: 1.8 }, kind: MELEE, swing: SWING.THRUST, multiplier: 0.42, windup: 0.6, active: 1.0, recovery: 0.4, range: 3.4, arc: 2.6, height: 2.2, dash: 8, reaction: 'heavy', knockback: 0.8, poise: 12, status: 'burn', steerActive: true, ai: [0, 4.8],
    multiHit: { count: 5, interval: 0.2 }, zone: { place: 'target', follow: 4.2, radius: 4.4, duration: 2.6, interval: 0.4, damage: 13, height: 0.9, finale: 'aina_skyfire' } }),
  spark('aina_spark', '火花', 'skill1', { delay: 0.1, radius: 1.3, multiplier: 0.27, reaction: 'light', knockback: 0.6, poise: 8 }),
  spark('aina_pillar', '赤焰柱', 'skill1', { delay: 0.16, radius: 1.8, height: 2.4, multiplier: 0.75, reaction: 'heavy', knockback: 2, poise: 24, energyGain: 4 }),
  spark('aina_skyfire', '沖天', 'ultimate', { delay: 0.55, radius: 2.8, lead: 0.65, height: 2.6, multiplier: 1.5, reaction: 'knockback', knockback: 12, poise: 45, energyGain: 0 }),
];

/** 56 鳳羽・菲爾：巫女。箭羽會自己找人，瀕死時浴火重生一次 */
const PHIL = [
  fire('skill1', { id: 'phil_plumes', name: '鳳羽', summary: '三枚會追人的火羽', animation: 'bow1', sound: sound('phoenix_plume', 'fire_impact', 1.4), kind: PROJECTILE, multiplier: 0.46, windup: 0.28, active: 0.34, recovery: 0.32, range: 17, height: 1.9, reaction: 'light', knockback: 1, poise: 12, cooldown: 7.5, steerActive: true, energyGain: 5, ai: [2, 11],
    waves: { count: 3, interval: 0.14 }, projectile: wave({ style: 'plume', speed: 15, turnRate: 2.8, halfWidth: 0.45, range: 17, spread: [-0.5, 0.5, 0] }) }),
  fire('skill2', { id: 'phil_bath', name: '浴火', summary: '火焰彈開近身對手，並緩緩回復', pose: 'self', sound: sound('phoenix_bath', 'fire_impact', 1), kind: AREA, multiplier: 0.6, windup: 0.24, active: 0.1, recovery: 0.26, radius: 2.8, height: 1.9, reaction: 'knockback', knockback: 12, poise: 20, cooldown: 14, buffs: ['rekindle'], ai: [0, 4.6],
    zone: { radius: 2.6, duration: 3, interval: 0.5, damage: 11, height: 0.9 } }),
  fire('ultimate', { id: 'phil_phoenix', name: '鳳凰降臨', summary: '鳳凰盤旋追人，接連俯衝後化為烈焰', pose: 'waves1', sound: sound('phoenix_cry', 'fire_cast', 0.8), fx: { zone: 'phoenix' }, kind: SELF, windup: 0.75, active: 0.12, recovery: 0.45, ai: [0, 13],
    zone: { place: 'target', follow: 4.6, radius: 5, duration: 3.9, interval: 0.72, height: 2.4, eruption: 'phil_dive', finale: 'phil_blaze' } }),
  spark('phil_dive', '俯衝', 'ultimate', { fx: { falling: true }, delay: 0.5, radius: 2.4, lead: 0.85, height: 2.6, multiplier: 0.44, reaction: 'light', knockback: 1, poise: 16, energyGain: 0, zone: 'phil_ash' }),
  spark('phil_blaze', '鳳焰', 'ultimate', { fx: { falling: true }, delay: 0.6, radius: 3.2, lead: 0.6, height: 2.6, multiplier: 1.3, reaction: 'knockback', knockback: 11, poise: 45, energyGain: 0, zone: 'phil_ash' }),
  spark('phil_rebirth', '重生', 'ultimate', { delay: 0.1, radius: 3.6, height: 2.2, multiplier: 0.7, reaction: 'knockback', knockback: 12, poise: 40, energyGain: 0 }),
  field('phil_ash', '餘燼', 'ultimate', { radius: 2.2, duration: 2.6, damage: 10 }),
];

/** 57 熾陽・薇恩：太陽騎士。終結技點亮日輪，貼近她就會被灼傷 */
const VAYNE = [
  fire('skill1', { id: 'vayne_surge', name: '熔炎衝擊', summary: '揮出寬大的火浪，削韌極高', pose: 'dash', sound: sound('crown_surge', 'fire_impact', 0.9), kind: PROJECTILE, multiplier: 2.0, windup: 0.4, active: 0.1, recovery: 0.44, range: 8, height: 2, reaction: 'heavy', knockback: 6, poise: 52, armor: true, cooldown: 8, status: 'burn', ai: [1, 7],
    projectile: wave({ speed: 19, halfWidth: 1.7, range: 8 }) }),
  fire('skill2', { id: 'vayne_leap', name: '耀陽躍斬', summary: '躍向對手去路，落地震開', pose: 'slam', sound: sound('crown_leap', 'earth_impact', 1), fx: { falling: true, density: 1.6 }, kind: STRIKE, multiplier: 1.95, windup: 0.3, active: 0.4, recovery: 0.44, height: 1.4, reaction: 'knockback', knockback: 9, poise: 50, dash: 5.2, armor: true, steerActive: true, cooldown: 10.5, status: 'burn', ai: [2.6, 7.5],
    strike: { place: 'target', delay: 0.38, radius: 2.3, lead: 0.8 } }),
  fire('ultimate', { id: 'vayne_core', name: '熾熱核心', summary: '吸人的烈日越燒越旺，最後大爆炎', pose: 'waves1', sound: sound('crown_core', 'fire_cast', 0.5), fx: { zone: 'sun' }, kind: SELF, windup: 0.75, active: 0.12, recovery: 0.5, ai: [0, 9],
    zone: { place: 'target', follow: 3, radius: 5, duration: 2.8, interval: 0.35, damage: 24, height: 2.2, pull: 4, finale: 'vayne_nova' } }),
  spark('vayne_nova', '大爆炎', 'ultimate', { delay: 0.5, radius: 4.2, height: 2.6, lead: 0.5, multiplier: 2.3, reaction: 'knockback', knockback: 14, poise: 60, energyGain: 0 }),
  field('vayne_wheel', '日輪', 'skill1', { attach: true, radius: 2.4, duration: 4, interval: 0.5, damage: 11, height: 1.9 }),
];

/** 58 焰舞・莉娜：舞者。連續命中會越跳越快 */
const LINA = [
  fire('skill1', { id: 'lina_whirl', name: '焰環旋舞', summary: '向前旋轉，連續四擊後踢開', pose: 'spin', sound: sound('ribbon_whirl', 'swing_light', 1.1), kind: AREA, multiplier: 0.75, windup: 0.18, active: 0.64, recovery: 0.26, radius: 2.3, height: 1.9, reaction: 'knockback', knockback: 7, poise: 18, dash: 2.6, steerActive: true, cooldown: 8.5, status: 'burn', energyGain: 4, ai: [0, 3.4],
    multiHit: { count: 4, interval: 0.16 }, early: { multiplier: 0.36, reaction: 'light', knockback: 0.3, poise: 8 } }),
  fire('skill2', { id: 'lina_beats', name: '殘焰三拍', summary: '穿身而過，三道殘影依拍子引爆', pose: 'dash', sound: sound('ribbon_beat', 'fire_impact', 1.3), kind: MELEE, swing: SWING.THRUST, multiplier: 0.7, windup: 0.14, active: 0.24, recovery: 0.26, range: 1.9, arc: 2, reaction: 'light', knockback: 0.8, poise: 14, dash: 5.4, cooldown: 9.5, status: 'burn', ai: [1.6, 6],
    waves: { count: 3, interval: 0.11 }, strike: { place: 'target', skill: 'lina_echo' } }),
  fire('ultimate', { id: 'lina_dance', name: '焰舞', summary: '旋舞六圈後帶著火環繼續起舞', pose: 'spin', sound: sound('ribbon_dance', 'fire_cast', 1), fx: { density: 2 }, kind: AREA, multiplier: 1.15, windup: 0.55, active: 1.2, recovery: 0.3, radius: 3.1, height: 2.2, reaction: 'heavy', knockback: 1.5, poise: 30, dash: 10, steerActive: true, status: 'burn', ai: [0, 4.4], buffs: ['fire_dance'],
    multiHit: { count: 6, interval: 0.2, growth: 0.12 }, early: { multiplier: 0.34, reaction: 'light', knockback: 0.2, poise: 7 },
    zone: { attach: true, radius: 3.6, duration: 5.4, interval: 0.4, damage: 11, height: 1.9 } }),
  spark('lina_echo', '殘焰', 'skill2', { delay: 0.5, radius: 1.6, lead: 0.4, phantom: true, multiplier: 0.36, reaction: 'light', knockback: 0.5, poise: 9 }),
];

/** 59 日炎・艾薇：精算師。命中越準，光核輸出越高 */
const EVI = [
  fire('skill1', { id: 'evi_barrage', name: '熱能彈幕', summary: '扇形掃出七發熱能彈', animation: 'pistol1', sound: sound('flux_barrage', 'shot_pistol', 1.3), kind: PROJECTILE, multiplier: 0.34, windup: 0.26, active: 0.42, recovery: 0.32, range: 11, height: 1.8, reaction: 'flinch', knockback: 0.8, poise: 8, cooldown: 8, status: 'burn', energyGain: 2, steerActive: true, ai: [1.5, 7.5],
    waves: { count: 7, interval: 0.06 }, projectile: arrow({ style: 'bullet', speed: 27, range: 11, halfWidth: 0.24, spread: [-0.3, 0.2, -0.1, 0, 0.1, -0.2, 0.3] }) }),
  fire('skill2', { id: 'evi_cores', name: '浮游光核', summary: '光核環繞自身，自動朝附近對手開火', pose: 'self', sound: sound('flux_core', 'thunder_cast', 0.8), fx: { zone: 'orbit' }, kind: SELF, windup: 0.22, active: 0.08, recovery: 0.2, cooldown: 14, ai: [0, 9],
    zone: { attach: true, radius: 9, duration: 5.4, interval: 0.75, height: 2, hidden: true, eruption: 'evi_ray' } }),
  fire('ultimate', { id: 'evi_corona', name: '日冕聚焦', summary: '四道光柱一道比一道大', pose: 'waves1', sound: sound('flux_focus', 'thunder_impact', 0.7), fx: { falling: true, density: 1.6 }, kind: STRIKE, multiplier: 1.6, windup: 0.75, active: 1.3, recovery: 0.45, height: 3, reaction: 'knockback', knockback: 11, poise: 45, status: 'burn', ai: [0, 12],
    waves: { count: 4, interval: 0.4 }, early: { multiplier: 0.62, reaction: 'light', knockback: 0.4, poise: 14 }, strike: { place: 'target', delay: 0.5, radius: 1.8, growth: 0.45, lead: 0.8 },
    zone: { place: 'target', follow: 3.6, radius: 4.6, duration: 2.8, interval: 0.4, damage: 9, height: 0.9 } }),
  spark('evi_ray', '光束', 'skill2', { fx: { falling: true }, delay: 0.34, radius: 1.3, lead: 0.55, height: 2.4, multiplier: 0.24, reaction: 'flinch', knockback: 0.3, poise: 6, status: null }),
];

/** 60 火山・芮卡：採礦人。存滿熔晶，再讓地裂一路炸過去 */
const RIKA = [
  fire('skill1', { id: 'rika_fissure', name: '火山地裂', summary: '地裂往前延伸；每顆熔晶多炸一次', pose: 'slam', sound: sound('crater_crack', 'earth_impact', 1), fx: { density: 1.4 }, kind: STRIKE, multiplier: 1.75, windup: 0.34, active: 0.5, recovery: 0.42, height: 1.2, reaction: 'heavy', knockback: 2.5, poise: 36, cooldown: 8, status: 'burn', ai: [1, 8],
    waves: { count: 5, interval: 0.09 }, shareHits: true, strike: { place: 'forward', spacing: 1.65, delay: 0.12, radius: 1.15, growth: 0.12 } }),
  fire('skill2', { id: 'rika_mines', name: '熔晶雷', summary: '丟出三顆熔晶，落地後延遲爆炸', pose: 'cast', sound: sound('crater_toss', 'fire_impact', 0.9), fx: { pillar: 1 }, kind: STRIKE, multiplier: 0.72, windup: 0.28, active: 0.5, recovery: 0.3, height: 1.9, reaction: 'light', knockback: 1.5, poise: 22, cooldown: 11, status: 'burn', ai: [1.5, 9],
    waves: { count: 3, interval: 0.22 }, strike: { place: 'target', delay: 0.85, radius: 2, lead: 0.75 } }),
  fire('ultimate', { id: 'rika_eruption', name: '火山爆發', summary: '七顆火山彈接連砸落，越落越大', pose: 'ground', sound: sound('crater_erupt', 'earth_impact', 0.6), fx: { falling: true, density: 2 }, kind: STRIKE, multiplier: 1.5, windup: 0.8, active: 1.6, recovery: 0.5, height: 3, reaction: 'knockback', knockback: 13, poise: 50, status: 'burn', ai: [0, 11],
    waves: { count: 7, interval: 0.24 }, early: { multiplier: 0.44, reaction: 'light', knockback: 0.4, poise: 9 }, strike: { place: 'target', delay: 0.46, radius: 1.8, growth: 0.16, lead: 0.8 } }),
  spark('rika_shard', '熔晶迸裂', 'skill1', { fx: { pillar: 1 }, delay: 0.24, radius: 1.7, height: 2, multiplier: 0.42, reaction: 'light', knockback: 0.8, poise: 14 }),
];

export const FIRE_SKILLS = Object.freeze([THORNE, DELO, CALO, REIN, BRUK, AINA, PHIL, VAYNE, LINA, EVI, RIKA].flat());
