import { SWING } from '../weapons/weaponDefinitions.js';

export const define = (o) => Object.freeze({
  ...o, skills: Object.freeze(o.skills), passive: Object.freeze(o.passive), look: Object.freeze(o.look), dodge: Object.freeze(o.dodge),
  combo: Object.freeze(o.combo.map((a) => Object.freeze({ height: 1.9, dodgeable: true, ...a }))),
});

export const deg = (d) => (d * Math.PI) / 180;
const { RIGHT_TO_LEFT } = SWING;

/** 近戰與射擊連段的共用預設；每段只寫出不同的部分 */
export const slash = (o) => ({ swing: RIGHT_TO_LEFT, chainAfter: 0.08, reaction: 'light', knockback: 2, poise: 14, lunge: 0.5, ...o });
export const shot = (style) => ({ projectile, ...o }) => ({
  kind: 'projectile', animation: style === 'arrow' ? 'bow1' : 'pistol1', height: 1.8, range: projectile.range, chainAfter: 0.06,
  reaction: 'flinch', knockback: 1.5, poise: 8, lunge: 0, moveScale: 0.5, ...o,
  projectile: Object.freeze({ style, thickness: 0.3, spawnDistance: 0.7, halfWidth: 0.14, ...projectile }),
});
export const arrow = shot('arrow');
export const bullet = shot('bullet');
