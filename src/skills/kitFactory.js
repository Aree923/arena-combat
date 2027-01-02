import { RANGED_REACH } from '../config/balanceConfig.js';
import { SWING } from '../weapons/weaponDefinitions.js';
import { HIT_KIND, arrow, skill, wave } from './skillFactory.js';

/**
 * 專屬技能組的共用寫法。每名角色寫成一組：
 *   Q / E / U   第一技能、第二技能、大招：(名稱, 說明, 樣板, 覆寫)
 *   hit         延遲落下的衍生打擊；area 衍生區域；shot 衍生投射物：(代號, 名稱, 所屬技能, 設定)
 * 樣板只提供手感的預設值；代號會自動加上角色前綴，因此技能之間以代號互相引用。
 */
const { MELEE, AREA, PROJECTILE, STRIKE, SELF } = HIT_KIND;
const SLOTS = { Q: 'skill1', E: 'skill2', U: 'ultimate' };
const PITCH = { Q: 1, E: 0.94, U: 0.85 };

const TEMPLATES = {
  dash: { pose: 'dash', kind: MELEE, swing: SWING.THRUST, windup: 0.2, active: 0.24, recovery: 0.34, range: 2.2, arc: 2, reaction: 'heavy', knockback: 3, poise: 24, dash: 5.4, cooldown: 8.5, ai: [2, 6.8] },
  sweep: { pose: 'slam', kind: MELEE, swing: SWING.OVERHEAD, windup: 0.36, active: 0.14, recovery: 0.42, range: 4.2, arc: 1.9, height: 2, reaction: 'heavy', knockback: 5, poise: 40, cooldown: 8.5, ai: [0, 3.9] },
  flurry: { pose: 'flurry', kind: MELEE, swing: SWING.THRUST, windup: 0.2, active: 0.6, recovery: 0.28, range: 2.5, arc: 2.2, reaction: 'heavy', knockback: 1.5, poise: 14, steerActive: true, cooldown: 8.5, ai: [0, 3.4] },
  spin: { pose: 'spin', kind: AREA, windup: 0.22, active: 0.6, recovery: 0.3, radius: 2.6, height: 1.9, reaction: 'knockback', knockback: 8, poise: 18, steerActive: true, cooldown: 9, ai: [0, 3.2] },
  quake: { pose: 'slam', kind: AREA, windup: 0.42, active: 0.12, recovery: 0.44, radius: 3.4, height: 0.9, reaction: 'knockback', knockback: 9, poise: 42, armor: true, cooldown: 9.5, ai: [0, 3.2] },
  pulse: { pose: 'self', kind: AREA, windup: 0.24, active: 0.1, recovery: 0.24, radius: 2.8, height: 1.9, reaction: 'light', knockback: 3, poise: 16, cooldown: 11, ai: [0, 3.8] },
  leap: { pose: 'slam', kind: STRIKE, windup: 0.3, active: 0.4, recovery: 0.42, height: 1.4, reaction: 'knockback', knockback: 9, poise: 46, dash: 5.2, armor: true, steerActive: true, cooldown: 10.5, ai: [2.6, 7.5] },
  drop: { pose: 'cast', kind: STRIKE, windup: 0.3, active: 0.08, recovery: 0.34, height: 2.4, reaction: 'heavy', knockback: 2, poise: 26, cooldown: 10, ai: [1, 10] },
  row: { pose: 'ground', kind: STRIKE, windup: 0.32, active: 0.44, recovery: 0.4, height: 2, reaction: 'heavy', knockback: 3, poise: 36, shareHits: true, cooldown: 8.5, ai: [1, 7] },
  shot: { kind: PROJECTILE, windup: 0.3, active: 0.06, recovery: 0.34, height: 1.8, reaction: 'light', knockback: 1.5, poise: 14, cooldown: 8, ai: [2, 11] },
  wave: { pose: 'cast', kind: PROJECTILE, windup: 0.28, active: 0.1, recovery: 0.36, height: 1.8, reaction: 'heavy', knockback: 4, poise: 24, cooldown: 8, ai: [1.8, 8.5] },
  self: { pose: 'self', kind: SELF, windup: 0.2, active: 0.08, recovery: 0.18, cooldown: 12, ai: [0, 6] },
  field: { pose: 'cast', kind: SELF, windup: 0.3, active: 0.1, recovery: 0.32, cooldown: 12, ai: [1, 9] },
  // 大招
  domain: { pose: 'waves1', kind: SELF, windup: 0.75, active: 0.12, recovery: 0.45, ai: [0, 11] },
  rain: { pose: 'waves1', kind: STRIKE, windup: 0.75, active: 1.3, recovery: 0.45, height: 3, reaction: 'knockback', knockback: 12, poise: 45, ai: [0, 11] },
  tide: { pose: 'waves', kind: PROJECTILE, windup: 0.8, active: 0.9, recovery: 0.5, height: 2.4, reaction: 'knockback', knockback: 12, poise: 45, steerActive: true, ai: [1.5, 9.5] },
  crush: { pose: 'slam', kind: AREA, windup: 0.8, active: 0.9, recovery: 0.55, radius: 4, height: 1.9, reaction: 'knockback', knockback: 13, poise: 55, ai: [0, 5] },
};
const DERIVED = { derived: true, windup: 0, active: 0, recovery: 0, ai: [0, 0] };

/** 大招落在目標附近的打擊：跟著對手的去路，恰好閃過一次也躲不掉全部 */
export const CHASE = Object.freeze({ place: 'target', follow: 4, radius: 5.4, duration: 3.4, interval: 0.45, height: 2.4, hidden: true });

/** 遠程角色的其他投射物也跟著縮短射程 */
const freezeProjectile = (weapon, { style, range = 20, ...o }) => (style === 'arrow' || style === 'bullet' ? arrow({ style, range, ...o }) : wave({ style, range: range * (RANGED_REACH[weapon] ?? 1), ...o }));

/**
 * @param {string} id 角色代號
 * @param {string} family 屬性
 * @param {string} weapon 武器；決定射擊姿勢
 * @param {(tools:object)=>object[]} build
 */
export function kit(id, family, weapon, build) {
  const own = (key) => (key ? `${id}_${key}` : key);
  const link = (o) => {
    const { blast, encase, strike, zone, projectile } = o;
    return {
      ...o,
      ...(blast && { blast: own(blast) }),
      ...(encase && { encase: own(encase) }),
      ...(strike && { strike: { ...strike, ...(strike.skill && { skill: own(strike.skill) }), ...(strike.zone && { zone: own(strike.zone) }) } }),
      ...(zone && { zone: { ...zone, ...(zone.eruption && { eruption: own(zone.eruption) }), ...(zone.finale && { finale: own(zone.finale) }) } }),
      ...(projectile && { projectile: freezeProjectile(weapon, { ...projectile, ...(projectile.trail && { trail: { ...projectile.trail, skill: own(projectile.trail.skill) } }) }) }),
    };
  };
  const make = (slot, key, name, o) => {
    const linked = link(o);
    return skill(SLOTS[slot], { family, id: own(key), name, sound: Object.freeze({ cast: `${id}_${slot.toLowerCase()}`, impact: `${family}_impact`, pitch: PITCH[slot] }), ...linked, ...(linked.projectile && { range: linked.projectile.range }) });
  };
  const active = (slot) => (name, summary, template, o = {}) => {
    const base = TEMPLATES[template];
    if (!base) throw new Error(`Unknown skill template: ${template}`);
    const aim = template === 'shot' ? { animation: weapon === 'pistol' ? 'pistol1' : 'bow1' } : {};
    return make(slot, slot.toLowerCase(), name, { summary, ...base, ...aim, ...o });
  };
  return build({
    Q: active('Q'), E: active('E'), U: active('U'),
    hit: (key, name, slot, { delay = 0.12, radius = 1.5, lead, phantom, zone, ...o }) => make(slot, key, name, {
      pose: 'ground', kind: STRIKE, ...DERIVED, reaction: 'light', knockback: 1, poise: 10, height: 2.2, energyGain: slot === 'U' ? 0 : 2, ...o,
      strike: { delay, radius, ...(lead && { lead }), ...(phantom && { phantom }), ...(zone && { zone }) },
    }),
    area: (key, name, slot, zone) => make(slot, key, name, { pose: 'self', kind: SELF, ...DERIVED, zone: { interval: 0.5, height: 0.9, ...zone } }),
    shot: (key, name, slot, { projectile, ...o }) => make(slot, key, name, { pose: 'cast', kind: PROJECTILE, ...DERIVED, reaction: 'flinch', knockback: 0.8, poise: 7, energyGain: 1, height: 1.9, ...o, projectile }),
  });
}
