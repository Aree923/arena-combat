import { RANGED_REACH } from '../config/balanceConfig.js';
import { SWING } from '../weapons/weaponDefinitions.js';

export const define = (o) => Object.freeze({
  ...o, skills: Object.freeze(o.skills), passive: Object.freeze(o.passive), look: Object.freeze(o.look), dodge: Object.freeze(o.dodge),
  combo: Object.freeze(o.combo.map((a) => Object.freeze({ height: 1.9, dodgeable: true, ...a }))),
});

export const deg = (d) => (d * Math.PI) / 180;
const { RIGHT_TO_LEFT } = SWING;

/** 近戰與射擊連段的共用預設；每段只寫出不同的部分 */
export const slash = (o) => ({ swing: RIGHT_TO_LEFT, chainAfter: 0.08, reaction: 'light', knockback: 2, poise: 14, lunge: 0.5, ...o });
export const shot = (style) => ({ projectile: raw, ...o }) => {
  const projectile = { ...raw, range: raw.range * RANGED_REACH[style === 'arrow' ? 'bow' : 'pistol'] };
  return {
    kind: 'projectile', animation: style === 'arrow' ? 'bow1' : 'pistol1', height: 1.8, range: projectile.range, chainAfter: 0.06,
    reaction: 'flinch', knockback: 1.5, poise: 8, lunge: 0, moveScale: 0.5, ...o,
    projectile: Object.freeze({ style, thickness: 0.3, spawnDistance: 0.7, halfWidth: 0.14, ...projectile }),
  };
};
export const arrow = shot('arrow');
export const bullet = shot('bullet');

/** 動作片段對應的揮砍方向 */
const SWINGS = { attack1: RIGHT_TO_LEFT, attack2: SWING.LEFT_TO_RIGHT, attack3: SWING.OVERHEAD, lunge: SWING.THRUST, dagger2: SWING.LEFT_TO_RIGHT, dagger4: RIGHT_TO_LEFT, dagger5: SWING.THRUST };
/** 各武器每段普攻的手感預設；最後一段另外覆寫 */
const FEEL = {
  sword: [{ knockback: 1.6, poise: 14, chainAfter: 0.06, lunge: 0.6 }, { reaction: 'knockback', knockback: 10, poise: 38, lunge: 0.9 }],
  greatsword: [{ reaction: 'heavy', knockback: 3, poise: 38, chainAfter: 0.12, lunge: 1 }, { reaction: 'knockback', knockback: 11, poise: 56, armor: true, lunge: 1.1 }],
  daggers: [{ knockback: 1.3, poise: 9, chainAfter: 0.03, lunge: 0.5 }, { reaction: 'heavy', knockback: 5, poise: 25, lunge: 1.2 }],
  axe: [{ reaction: 'heavy', knockback: 2.4, poise: 29, chainAfter: 0.1, lunge: 0.8 }, { reaction: 'knockback', knockback: 10, poise: 44, armor: true, lunge: 0.9 }],
};
/**
 * 近戰連段。每段為 [動作, 傷害倍率, 前搖, 有效, 後搖, 距離, 角度, 覆寫]；
 * 動作為 'slam' 時改為以自身為中心的範圍，距離即半徑。
 */
export function melee(id, weapon, rows) {
  const [common, last] = FEEL[weapon];
  return rows.map(([move, multiplier, windup, active, recovery, reach, arc, o], i) => {
    const end = i === rows.length - 1;
    const area = move === 'slam';
    const animation = area ? 'attack3' : move;
    return slash({ id: `${id}_${i + 1}`, animation, swing: SWINGS[animation], multiplier, windup, active, recovery, ...common, ...(end && { ...last, chainAfter: null }), ...(area ? { kind: 'area', radius: reach, height: 0.9 } : { range: reach, arc: deg(arc) }), ...(animation === 'attack3' && !area && { height: 2.4 }), ...o });
  });
}
/** 射擊連段。每段為 [傷害倍率, 前搖, 有效, 後搖, 彈速, 射程, 覆寫]；覆寫中的 projectile 會合併 */
export function volley(id, weapon, rows) {
  const make = weapon === 'bow' ? arrow : bullet;
  return rows.map(([multiplier, windup, active, recovery, speed, range, { projectile, ...o } = {}], i) => {
    const end = i === rows.length - 1;
    return make({ id: `${id}_${i + 1}`, multiplier, windup, active, recovery, ...(end && { chainAfter: null, moveScale: 0.3, reaction: 'heavy', knockback: 5, poise: 25 }), ...(o.waves && { energyGain: 3 }), ...o, projectile: { speed, range, ...(end && { halfWidth: 0.24 }), ...projectile } });
  });
}
const COLOURS = ['hair', 'hairDark', 'coat', 'coatTrim', 'inner', 'legs', 'boots', 'metal', 'accent'];
/** 外觀：colours 依序為 髮、深髮、外衣、飾邊、內搭、腿、靴、金屬、點綴 的色碼 */
export const look = (design, eyes, colours, { face, ...o } = {}) => ({ design, eyes, ...Object.fromEntries(colours.split(' ').map((c, i) => [COLOURS[i], parseInt(c, 16)])), ...(face && { face }), ...o });
/** 專屬角色的精簡寫法：技能與被動依代號自動連結 */
export const entry = (id, code, number, name, o) => define({
  id, number, name, skills: { skill1: `${code}_q`, skill2: `${code}_e`, ultimate: `${code}_u` }, ...o,
});
