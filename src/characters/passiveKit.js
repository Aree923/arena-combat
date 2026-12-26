import { SKILLS } from '../skills/skillDefinitions.js';
import { hypot } from '../core/exactMath.js';

/** 被動共用的判斷與動作。介面說明見 passives.js */
export const isBasic = (def) => !def.slot;
export const isFinisher = (owner, def) => def === owner.weapon.attacks.at(-1);
/** 重攻擊與連段終結技 */
export const isWeighty = (owner, def) => !!def.heavy || isFinisher(owner, def);
export const isMoving = (c, speed = 2) => hypot(c.velocity.x, c.velocity.z) > speed;
/** 普攻、技能本體；不含衍生打擊 */
export const isDirect = (def) => !def.derived;

/** 在某處引爆衍生打擊 */
export function strikeAt(hazards, owner, id, at, { power = 1, delay = 0, radius = 0 } = {}) {
  const def = SKILLS[id];
  hazards.spawnStrike(owner, { ...def, multiplier: def.multiplier * power, strike: { ...def.strike, delay: def.strike.delay + delay, radius: def.strike.radius + radius } }, at);
}
/** 接連引爆數次 */
export function chainAt(hazards, owner, id, at, count, interval = 0.12, o = {}) {
  for (let i = 0; i < count; i++) strikeAt(hazards, owner, id, at, { ...o, delay: (o.delay ?? 0) + i * interval });
}
export const shoot = (hazards, owner, id, angle = 0) => hazards.spawnProjectile(owner, SKILLS[id], angle);

/** 疊到 max 層時清空並回傳 true */
export function fill(who, id, source, max) {
  who.status.apply(id, source);
  if (who.status.stacks(id) < max) return false;
  who.status.remove(id);
  return true;
}

/**
 * 強化下一個技能：施放技能時消耗狀態，持續到該技能的後續打擊都結束。
 * @returns {{update:(ctx:{owner:object, dt:number})=>void}}
 */
export function empowerNext(id, power, linger = 1.6) {
  let time = 0;
  let current = null;
  return {
    update({ owner, dt }) {
      const { attack } = owner;
      if (attack?.def.slot && attack !== current) {
        current = attack;
        if (owner.status.remove(id)) time = attack.duration + linger;
      }
      time = Math.max(0, time - dt);
      owner.bonus.damage = time > 0 ? power : 1;
    },
  };
}
