import { HIT_KIND, skill } from '../skills/skillFactory.js';
import { parseId } from './stages.js';

/**
 * 困難與極限的 Boss 技能強化。招式、前搖與可以閃避的時間都不變，玩家學到的應對方式仍然有效；
 * 改變的是範圍、飛行速度、冷卻，以及施放後追加一段「餘威」。HP 與普攻完全不動。
 *   area 範圍倍率｜width、speed 投射物寬度與速度｜cooldown 冷卻增減｜damage 技能傷害增減
 *   aftermath 哪些招式會追加餘威；power 餘威的威力倍率
 */
export const BOSS_BOOST = Object.freeze({
  normal: null,
  hard: Object.freeze({ area: 1.12, width: 1.15, speed: 1.1, cooldown: -0.1, damage: 0.05, aftermath: ['skill1', 'skill2'], power: 1 }),
  extreme: Object.freeze({ area: 1.22, width: 1.3, speed: 1.2, cooldown: -0.18, damage: 0.1, aftermath: ['skill1', 'skill2', 'ultimate'], power: 1.25 }),
});

const strike = (element, name, { delay, radius, lead = 0.6, zone, ...o }) => skill('skill1', {
  family: element, id: `boss_${element}`, name, pose: 'ground', kind: HIT_KIND.STRIKE, derived: true, windup: 0, active: 0, recovery: 0, height: 2, ai: [0, 0],
  reaction: 'light', knockback: 1, poise: 14, energyGain: 0, ...o, strike: { delay, radius, lead, ...(zone && { zone }) },
});
const zone = (element, name, z) => skill('skill1', { family: element, id: `boss_${element}_zone`, name, pose: 'self', kind: HIT_KIND.SELF, derived: true, windup: 0, active: 0, recovery: 0, ai: [0, 0], zone: { interval: 0.5, height: 0.9, ...z } });

/** 餘威：每種元素一種，都有落點預警，離開原地或閃避就能躲開 */
export const AFTERMATH = Object.freeze({
  fire: { name: '焦土', text: '落點燃燒 3 秒', hits: [strike('fire', '焦土', { delay: 0.9, radius: 2, multiplier: 0.3, zone: zone('fire', '焦土', { radius: 2, duration: 3, damage: 12 }) })] },
  wind: { name: '迴風', text: '把你往落點拉近再切開', hits: [strike('wind', '迴風', { delay: 1.1, radius: 2.4, multiplier: 0.45 })], pull: zone('wind', '迴風', { radius: 4, duration: 1.1, interval: 9, pull: 2.4, drag: false, height: 2 }) },
  thunder: { name: '追雷', text: '再追加兩道落雷', hits: [0.8, 1.2].map((delay) => strike('thunder', '追雷', { delay, radius: 1.6, lead: 0.8, multiplier: 0.26, height: 3 })) },
  water: { name: '潮滯', text: '落點留下減速水域', hits: [strike('water', '潮滯', { delay: 0.9, radius: 2.2, multiplier: 0.3, status: 'soaked', zone: zone('water', '潮滯', { radius: 2.4, duration: 3, damage: 6, status: 'soaked' }) })] },
  earth: { name: '地裂', text: '沉重的一擊，大幅削韌', hits: [strike('earth', '地裂', { delay: 1, radius: 2.4, multiplier: 0.42, reaction: 'heavy', poise: 36, height: 0.9 })] },
  physical: { name: '追斬', text: '同一處連斬兩次', hits: [0.8, 1.05].map((delay) => strike('physical', '追斬', { delay, radius: 1.8, multiplier: 0.26, poise: 18 })) },
});

const percent = (v) => `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)}%`;
/** 關卡資訊用的說明 */
export function describeBoost(characterId, difficulty) {
  const b = BOSS_BOOST[difficulty];
  if (!b) return [];
  const { name, text } = AFTERMATH[parseId(characterId).element];
  return [
    { icon: 'area', name: '技能擴張', text: '技能與大招的範圍', value: percent(b.area - 1) },
    { icon: 'clock', name: '連續施放', text: '技能冷卻時間', value: percent(b.cooldown) },
    { icon: 'spark', name: '技能威力', text: '技能與大招的傷害', value: percent(b.damage) },
    { icon: 'star', name: `餘威・${name}`, text: `${b.aftermath.includes('ultimate') ? '技能與大招' : '兩個技能'}施放後，${text}`, value: '追加' },
  ];
}

/** 放大一份技能資料。普攻沒有 slot，不受影響；已經放大過的不再重複 */
function createTuner({ area, width, speed }) {
  const cache = new WeakMap();
  return (def) => {
    if (!def.slot || def.boosted) return def;
    if (cache.has(def)) return cache.get(def);
    const grow = (o, ...keys) => ({ ...o, ...Object.fromEntries(keys.filter((k) => o[k]).map((k) => [k, o[k] * area])) });
    const tuned = {
      ...(def.kind === HIT_KIND.PROJECTILE ? def : { ...grow(def, 'radius', 'range'), ai: [def.ai[0], def.ai[1] * area] }), boosted: true, // 範圍變大，AI 也知道可以從更遠的地方放
      ...(def.strike && { strike: grow(def.strike, 'radius', 'growth') }),
      ...(def.zone && { zone: grow(def.zone, 'radius') }),
      ...(def.projectile && { projectile: { ...def.projectile, halfWidth: def.projectile.halfWidth * width, speed: def.projectile.speed * speed } }),
    };
    cache.set(def, tuned);
    return tuned;
  };
}

/** Boss 自己的加成；和玩家的 Buff、Debuff 完全分開 */
export function bossEffects(stageId, difficulty) {
  const b = BOSS_BOOST[difficulty];
  if (!b) return [];
  return [
    { id: `${stageId}:boss:skill`, stat: 'damage', attack: 'skill', value: b.damage },
    { id: `${stageId}:boss:ultimate`, stat: 'damage', attack: 'ultimate', value: b.damage },
    { id: `${stageId}:boss:cooldown`, stat: 'skillCooldown', value: b.cooldown },
  ];
}

/** 掛上範圍強化與餘威 */
export function boostBossSkills(simulation, difficulty) {
  const boost = BOSS_BOOST[difficulty];
  if (!boost) return;
  const { enemy: boss, player, events, combat } = simulation;
  boss.tune = createTuner(boost);
  for (const [slot, def] of Object.entries(boss.skills.skills)) boss.skills.skills[slot] = boss.tune(def);
  const { hits, pull } = AFTERMATH[boss.config.element];
  events.on('released', ({ character, attack, index }) => {
    if (character !== boss || index > 0 || !player.isAlive || !boost.aftermath.includes(attack.def.slot)) return;
    const { slot } = attack.def;
    for (const def of hits) combat.hazards.spawnStrike(boss, { ...def, slot, multiplier: def.multiplier * boost.power }, leadFrom(player, def.strike));
    if (pull) combat.hazards.spawnZone(boss, { ...pull, slot }, player.position);
  });
}

/** 依玩家目前的移動方向預判落點，和其他打擊的規則相同 */
function leadFrom({ position, velocity, stats }, { lead, delay }) {
  const speed = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z);
  if (speed < 0.1) return position;
  const scale = lead * delay * Math.min(1, stats.moveSpeed / speed);
  return { x: position.x + velocity.x * scale, z: position.z + velocity.z * scale };
}
