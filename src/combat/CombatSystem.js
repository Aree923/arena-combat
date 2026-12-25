import { COUNTER, ENERGY, GUARD } from '../config/balanceConfig.js';
import { horizontalDistance } from '../core/math.js';
import { HIT_KIND, SKILLS } from '../skills/skillDefinitions.js';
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
      this.#release(attacker, attack, characters);
      const { kind } = attack.def;
      if (!attack.isHitting || (kind && kind !== HIT_KIND.MELEE && kind !== HIT_KIND.AREA)) continue;
      attack.advanceRound();
      for (const target of characters) {
        if (this.#reaches(attacker, target) && this.#connects(attacker, target, attack)) {
          hits.push({ attacker, target, def: attack.currentHit, record: attack, origin: attacker.position });
        }
      }
    }
    this.#updateHazards(dt, characters, hits);
    // 立即登記，讓投射物在本步就被移除
    for (const hit of hits) this.#resolve(hit);
    for (const c of characters) {
      if (c.isAlive) c.status.update(dt, (amount, source, id) => this.#statusTick(c, amount, source, id));
    }
  }

  #updateHazards(dt, characters, hits) {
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
      (zone, ticked) => this.#updateZone(zone, ticked, characters),
      (strike) => {
        this.events.emit('strikeLanded', { strike });
        for (const target of characters) {
          const inside = circleHits(strike.position, strike.radius, strike.def.height, target.position, target.body);
          if (inside && this.#connects(strike.owner, target, strike)) {
            hits.push({ attacker: strike.owner, target, def: strike.def, record: strike, origin: strike.position });
          }
        }
      },
    );
  }

  /** 前搖結束時生效；多波技能依間隔繼續放出 */
  #release(attacker, action, characters) {
    const { def } = action;
    const { count, interval } = def.waves ?? { count: 1, interval: 0 };
    if (action.releases >= count || action.elapsed < def.windup + action.releases * interval - 1e-9) return;
    const index = action.releases;
    action.releases += 1;
    const isEarly = def.early && def.waves && index < count - 1;
    const hit = action.empower(isEarly ? { ...def, ...def.early } : def);
    const target = characters.find((c) => c !== attacker && c.isAlive) ?? attacker;
    if (def.projectile) this.hazards.spawnProjectile(attacker, hit);
    if (def.strike) {
      this.hazards.spawnStrike(attacker, hit, this.#strikePoint(attacker, target, def.strike, index), def.shareHits ? action.hitIds : undefined);
    }
    if (index > 0) return;
    if (def.zone) this.hazards.spawnZone(attacker, action.empower(def), def.zone.place === 'target' ? target.position : attacker.position);
    const extra = (def.spend?.buffDuration ?? 0) * (action.spentRatio ?? 0);
    for (const id of def.buffs ?? []) attacker.status.apply(id, attacker, extra);
    if (def.refreshDodge) attacker.cooldowns.start('dodge', 0);
    if (def.slot || def.kind === HIT_KIND.AREA) this.events.emit('skillReleased', { character: attacker, skill: def });
  }

  #strikePoint(attacker, target, strike, index) {
    if (strike.place === 'target') return target.position;
    const reach = strike.spacing * (index + 1);
    const { x, z } = attacker.forward;
    return { x: attacker.position.x + x * reach, z: attacker.position.z + z * reach };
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
    if (!target.isAlive) return;
    const direction = this.#direction(attacker, target, origin, fallback);
    if (target.guards(direction)) {
      this.#resolveBlock({ attacker, target, def, direction, melee: record === attacker.attack });
      return;
    }
    const basic = !def.slot && !def.heavy;
    const counter = attacker.counterTimer > 0;
    attacker.counterTimer = 0;
    const raw = computeDamage({
      attack: attacker.stats.attack,
      multiplier: def.multiplier * (counter ? COUNTER.multiplier : 1) * (basic ? attacker.status.basicDamageScale : 1),
      defense: target.stats.defense,
    });
    const shielded = target.status.shield > 0;
    const reduced = Math.round(raw * target.status.damageTakenScale);
    const damage = Math.min(target.hp, target.status.absorb(reduced));
    const { knockback, reaction, poise } = def;
    const staggered = target.receiveHit({
      damage, direction, knockback, reaction, poise: poise * (counter ? COUNTER.multiplier : 1),
    });
    const status = def.status ?? (basic ? attacker.status.basicStatus : null);
    if (status && target.isAlive) target.status.apply(status, attacker);
    attacker.skills.gainEnergy(def.energyGain ?? ENERGY.onHit);
    target.skills.gainEnergy(ENERGY.onHurt);
    this.events.emit('hit', { attacker, target, damage, direction, attack: def.base && !def.burst && !def.heavy ? def.base : def, staggered, counter, blocked: shielded ? reduced - damage : 0 });
    if (staggered) this.events.emit('staggered', { attacker, target });
    this.#checkDefeated(target, attacker);
  }

  /** 防禦：一般防禦減傷並消耗韌性；完美防禦無傷，近戰攻擊者會被彈開 */
  #resolveBlock({ attacker, target, def, direction, melee }) {
    const perfect = target.isPerfectGuard;
    const raw = computeDamage({ attack: attacker.stats.attack, multiplier: def.multiplier, defense: target.stats.defense });
    const damage = perfect ? 0 : Math.min(target.hp, target.status.absorb(Math.round(raw * GUARD.damageTaken * target.status.damageTakenScale)));
    const broken = target.receiveBlock({ damage, direction, poise: def.poise * (def.heavy ? GUARD.heavyCrush : 1), perfect });
    target.skills.gainEnergy(perfect ? ENERGY.onPerfectBlock : ENERGY.onBlock);
    if (perfect) {
      target.counterTimer = COUNTER.window;
      if (melee && !attacker.attack?.hasArmor) {
        attacker.receiveHit({ damage: 0, direction: { x: -direction.x, z: -direction.z }, knockback: 3, reaction: 'heavy', poise: 25 });
      }
    }
    this.events.emit('blocked', { attacker, target, damage, perfect, attack: def });
    if (broken) this.events.emit('staggered', { attacker, target });
    this.#checkDefeated(target, attacker);
  }

  /** 火焰領域：每次跳動在敵人腳下引爆，結束時於中心附近終結 */
  #eruptZone(zone, ticked, characters) {
    const { eruption, finale } = zone.def.zone;
    if (!eruption && !finale) return;
    const target = characters.find((c) => c !== zone.owner && c.isAlive);
    if (!target) return;
    const inside = horizontalDistance(zone.position, target.position) <= zone.radius;
    const power = zone.def.multiplier / (zone.def.base ?? zone.def).multiplier;
    const spawn = (id) => this.hazards.spawnStrike(zone.owner, { ...SKILLS[id], multiplier: SKILLS[id].multiplier * power }, target.position);
    if (zone.remaining <= 1e-9) {
      if (finale && inside) spawn(finale);
    } else if (ticked && inside && eruption) spawn(eruption);
  }

  #updateZone(zone, ticked, characters) {
    this.#eruptZone(zone, ticked, characters);
    const { damage, height, pull } = zone.def.zone;
    for (const target of characters) {
      if (target === zone.owner || !target.isAlive || target.isProtected || target.isInvulnerable) continue;
      if (!circleHits(zone.position, zone.radius, height, target.position, target.body)) continue;
      if (pull) this.#pull(target, zone.position, pull);
      if (ticked) this.#damageOverTime(target, damage, zone.owner, 'zone');
    }
  }

  /** 牽引只加在位移上，不影響動作狀態；靠近中心時停止 */
  #pull(target, center, speed) {
    const distance = horizontalDistance(target.position, center);
    if (distance < 0.6) return;
    target.push.x += ((center.x - target.position.x) / distance) * speed;
    target.push.z += ((center.z - target.position.z) / distance) * speed;
  }

  #statusTick(target, amount, source, id) {
    if (amount >= 0) this.#damageOverTime(target, amount, source, id);
    else {
      const healed = target.heal(-amount);
      if (healed > 0) this.events.emit('healed', { target, amount: healed });
    }
  }

  /** 持續傷害：不受防禦影響、不造成硬直，但會被護盾與減傷抵銷 */
  #damageOverTime(target, amount, attacker, source) {
    if (!target.isAlive) return;
    const reduced = Math.round(amount * target.status.damageTakenScale);
    const damage = Math.min(target.hp, target.status.absorb(reduced));
    if (damage <= 0) return;
    target.receiveTick(damage);
    this.events.emit('tick', { attacker, target, damage, source });
    this.#checkDefeated(target, attacker);
  }

  #checkDefeated(target, attacker) {
    if (!target.isAlive) this.events.emit('defeated', { character: target, attacker });
  }
}
