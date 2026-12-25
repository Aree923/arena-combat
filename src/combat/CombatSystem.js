import { COUNTER, ENERGY } from '../config/balanceConfig.js';
import { horizontalDistance } from '../core/math.js';
import { HIT_KIND } from '../skills/skillDefinitions.js';
import { computeDamage } from './DamageSystem.js';
import { HazardSystem, circleHits, projectileHits } from './HazardSystem.js';
import { meleeArcHits } from './HitDetection.js';

/**
 * 命中結算的唯一入口：判定 → 保護與閃避檢查 → 傷害 → 受擊 → 狀態與能量。
 * 近戰、範圍、投射物共用同一條結算流程；玩家與 AI 規則相同。
 */
export class CombatSystem {
  constructor(events) {
    this.events = events;
    this.hazards = new HazardSystem();
  }

  update(dt, characters) {
    // 先收集再結算，讓同一步互砍時雙方都有效，不受陣列順序影響
    const hits = [];
    for (const attacker of characters) {
      const { attack } = attacker;
      if (!attack) continue;
      this.#release(attacker, attack);
      if (!attack.isHitting || attack.def.kind === HIT_KIND.PROJECTILE) continue;
      for (const target of characters) {
        if (this.#reaches(attacker, target) && this.#connects(attacker, target, attack)) {
          hits.push({ attacker, target, def: attack.def, record: attack, origin: attacker.position });
        }
      }
    }
    this.hazards.update(
      dt,
      characters,
      (p, step) => {
        for (const target of characters) {
          if (projectileHits(p, step, target.position, target.body) && this.#connects(p.owner, target, p)) {
            hits.push({ attacker: p.owner, target, def: p.def, record: p, origin: null, direction: p.direction });
          }
        }
      },
      (zone) => this.#tickZone(zone, characters),
    );
    // 立即登記，讓投射物在本步就被移除
    for (const hit of hits) this.#resolve(hit);
    for (const c of characters) {
      if (c.isAlive) c.status.update(dt, (damage, source, id) => this.#damageOverTime(c, damage, source, id));
    }
  }

  /** 前搖結束時放出地面區域或第一波投射物；多波技能依間隔繼續放出 */
  #release(attacker, action) {
    const { count, interval } = action.def.waves ?? { count: 1, interval: 0 };
    if (action.releases >= count || action.elapsed < action.def.windup + action.releases * interval - 1e-9) return;
    action.releases += 1;
    const isEarly = action.def.earlyWave && action.releases < count;
    const def = isEarly ? { ...action.def, ...action.def.earlyWave } : action.def;
    if (def.projectile) this.hazards.spawnProjectile(attacker, def);
    if (action.def.zone) this.hazards.spawnZone(attacker, action.def);
    if (action.def.slot) this.events.emit('skillReleased', { character: attacker, skill: action.def });
  }

  #reaches(attacker, target) {
    const { def, sweep } = attacker.attack;
    if (def.kind === HIT_KIND.AREA) {
      return circleHits(attacker.position, def.radius, def.height, target.position, target.body);
    }
    return meleeArcHits(attacker.position, attacker.yaw, def, target.position, target.body, sweep);
  }

  /** @param {{def:object, hitIds:Set, evadedIds:Set}} record 攻擊或投射物，用來避免重複結算 */
  #connects(attacker, target, record) {
    if (target === attacker || !target.isAlive || target.isProtected || record.hitIds.has(target.id)) return false;
    if (record.def.dodgeable && target.isInvulnerable) {
      if (!record.evadedIds.has(target.id)) {
        record.evadedIds.add(target.id);
        target.counterTimer = COUNTER.window;
        target.skills.gainEnergy(ENERGY.onEvade);
        this.events.emit('evaded', { attacker, target });
      }
      return false;
    }
    return true;
  }

  #direction(attacker, target, origin, fallback) {
    if (!origin) return fallback;
    const distance = horizontalDistance(origin, target.position);
    if (distance < 1e-4) return attacker.forward;
    return { x: (target.position.x - origin.x) / distance, z: (target.position.z - origin.z) / distance };
  }

  #resolve({ attacker, target, def, record, origin, direction: fallback }) {
    record.hitIds.add(target.id);
    const counter = attacker.counterTimer > 0;
    attacker.counterTimer = 0;
    const damage = Math.min(
      target.hp,
      computeDamage({
        attack: attacker.stats.attack,
        multiplier: def.multiplier * (counter ? COUNTER.multiplier : 1),
        defense: target.stats.defense,
      }),
    );
    const direction = this.#direction(attacker, target, origin, fallback);
    const { knockback, reaction, poise } = def;
    const staggered = target.receiveHit({
      damage, direction, knockback, reaction, poise: poise * (counter ? COUNTER.multiplier : 1),
    });
    if (def.status && target.isAlive) target.status.apply(def.status, attacker);
    attacker.skills.gainEnergy(def.energyGain ?? ENERGY.onHit);
    target.skills.gainEnergy(ENERGY.onHurt);
    this.events.emit('hit', { attacker, target, damage, direction, attack: def, staggered, counter });
    if (staggered) this.events.emit('staggered', { attacker, target });
    this.#checkDefeated(target, attacker);
  }

  #tickZone(zone, characters) {
    const { damage, height } = zone.def.zone;
    for (const target of characters) {
      if (target === zone.owner || !target.isAlive || target.isProtected || target.isInvulnerable) continue;
      if (circleHits(zone.position, zone.radius, height, target.position, target.body)) {
        this.#damageOverTime(target, damage, zone.owner, 'zone');
      }
    }
  }

  /** 持續傷害：不受防禦影響、不造成硬直 */
  #damageOverTime(target, amount, attacker, source) {
    if (!target.isAlive) return;
    const damage = Math.min(target.hp, amount);
    target.receiveTick(damage);
    this.events.emit('tick', { attacker, target, damage, source });
    this.#checkDefeated(target, attacker);
  }

  #checkDefeated(target, attacker) {
    if (!target.isAlive) this.events.emit('defeated', { character: target, attacker });
  }
}
