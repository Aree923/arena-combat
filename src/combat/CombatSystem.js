import { computeDamage } from './DamageSystem.js';
import { meleeArcHits } from './HitDetection.js';
import { horizontalDistance } from '../core/math.js';

/** 命中結算的唯一入口：判定 → 閃避檢查 → 傷害 → 受擊。玩家與 AI 共用。 */
export class CombatSystem {
  constructor(events) {
    this.events = events;
  }

  update(characters) {
    // 先收集再結算，讓同一步互砍時雙方都有效，不受陣列順序影響
    const hits = [];
    for (const attacker of characters) {
      if (!attacker.attack?.isHitting) continue;
      for (const target of characters) {
        if (this.#connects(attacker, target)) hits.push({ attacker, target, attack: attacker.attack });
      }
    }
    for (const hit of hits) this.#resolve(hit);
  }

  #connects(attacker, target) {
    const { attack } = attacker;
    if (target === attacker || !target.isAlive || target.isProtected || attack.hitIds.has(target.id)) return false;
    if (!meleeArcHits(attacker.position, attacker.yaw, attack.def, target.position, target.body, attack.sweep)) return false;
    if (attack.def.dodgeable && target.isInvulnerable) {
      if (!attack.evadedIds.has(target.id)) {
        attack.evadedIds.add(target.id);
        this.events.emit('evaded', { attacker, target });
      }
      return false;
    }
    return true;
  }

  #resolve({ attacker, target, attack }) {
    attack.hitIds.add(target.id);
    const damage = Math.min(
      target.hp,
      computeDamage({
        attack: attacker.stats.attack,
        multiplier: attack.def.multiplier,
        defense: target.stats.defense,
      }),
    );
    const distance = horizontalDistance(attacker.position, target.position);
    const direction =
      distance > 1e-4
        ? {
            x: (target.position.x - attacker.position.x) / distance,
            z: (target.position.z - attacker.position.z) / distance,
          }
        : attacker.forward;
    const { knockback, reaction, poise } = attack.def;
    const staggered = target.receiveHit({ damage, direction, knockback, reaction, poise });
    this.events.emit('hit', { attacker, target, damage, direction, attack: attack.def, staggered });
    if (staggered) this.events.emit('staggered', { attacker, target });
    if (!target.isAlive) this.events.emit('defeated', { character: target, attacker });
  }
}
