import { CLONE, COUNTER, ENERGY, PURSUIT } from '../config/balanceConfig.js';
import { ARENA } from '../config/gameConfig.js';
import { horizontalDistance } from '../core/math.js';
import { HIT_KIND, SKILLS } from '../skills/skillDefinitions.js';
import { clampToArena, separateCharacters } from '../physics/CollisionManager.js';
import { COMBAT_STATE } from './CombatState.js';
import { computeDamage } from './DamageSystem.js';
import { HazardSystem, circleHits, projectileHits } from './HazardSystem.js';
import { meleeArcHits } from './HitDetection.js';
import { atan2, cos, hypot, sin } from '../core/exactMath.js';

/** 預判落點：依目標目前的移動方向往前推；以跑速為上限，不會被閃避的瞬間高速騙走 */
function leadPoint(target, { lead = 0, delay }) {
  const { velocity, position, stats } = target;
  const speed = hypot(velocity.x, velocity.z);
  if (!lead || speed < 0.1) return position;
  const scale = lead * delay * Math.min(1, stats.moveSpeed / speed);
  return { x: position.x + velocity.x * scale, z: position.z + velocity.z * scale };
}

/**
 * 命中結算的唯一入口：判定 → 保護與閃避檢查 → 傷害 → 受擊 → 狀態與能量。
 * 近戰、範圍、投射物共用同一條結算流程；玩家與 AI 規則相同。
 */
export class CombatSystem {
  #clock = 0;
  #rolls = 0;

  constructor(events) {
    this.events = events;
    this.hazards = new HazardSystem();
  }

  update(dt, characters) {
    // 先收集再結算，讓同一步互砍時雙方都有效，不受陣列順序影響
    const hits = [];
    this.#clock += 1;
    for (const attacker of characters) {
      const { attack } = attacker;
      if (!attack) continue;
      this.#pursue(attacker, attack, characters, dt);
      this.#release(attacker, attack, characters);
      const { kind } = attack.def;
      if (!attack.isHitting || (kind && kind !== HIT_KIND.MELEE && kind !== HIT_KIND.AREA)) continue;
      // 多段範圍技能的每一段都有自己的特效與音效
      if (attack.advanceRound() && kind === HIT_KIND.AREA) this.events.emit('skillReleased', { character: attacker, skill: { ...attack.def, radius: attack.radiusAt(attack.round) } });
      for (const target of characters) {
        if (this.#reaches(attacker, target) && this.#connects(attacker, target, attack)) {
          hits.push({ attacker, target, def: attack.currentHit, record: attack, origin: attacker.position });
        }
      }
      this.#cut(attacker, attack, hits, { def: attack.currentHit, origin: attacker.position }, (clone) => this.#reaches(attacker, clone));
    }
    this.#updateClones(dt, characters, hits);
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
        this.#cut(p.owner, p, hits, { def: p.def, origin: null, direction: p.direction }, (clone) => projectileHits(p, step, clone.position, clone.body));
      },
      (zone, ticked) => this.#updateZone(zone, ticked, characters),
      (strike) => {
        const prey = strike.def.certain && characters.find((c) => c !== strike.owner && c.isAlive);
        if (prey) Object.assign(strike.position, { x: prey.position.x, z: prey.position.z }); // 必中：落點就是對手現在的位置
        this.events.emit('strikeLanded', { strike });
        if (strike.def.shatters) this.events.emit('iceBroken', { character: strike.owner, position: { ...strike.position }, radius: strike.radius });
        if (strike.def.strokes) this.events.emit('inkBurst', { character: strike.owner, position: { ...strike.position }, radius: strike.radius, strokes: strike.def.strokes });
        if (strike.def.strike.zone) this.hazards.spawnZone(strike.owner, typeof strike.def.strike.zone === 'string' ? SKILLS[strike.def.strike.zone] : strike.def.strike.zone, strike.position);
        for (const target of characters) {
          const inside = circleHits(strike.position, strike.radius, strike.def.height, target.position, target.body);
          if (inside && this.#connects(strike.owner, target, strike)) {
            hits.push({ attacker: strike.owner, target, def: strike.def, record: strike, origin: strike.position });
          }
        }
        this.#cut(strike.owner, strike, hits, { def: strike.def, origin: strike.position }, (clone) => circleHits(strike.position, strike.radius, strike.def.height, clone.position, clone.body));
      },
    );
  }

  /** 攻擊掃過對手的分身。分身不擋投射物，也不算「打中對手」：不給能量、資源，也不觸發被動 */
  #cut(attacker, record, hits, hit, reaches) {
    for (const clone of this.hazards.clones) {
      if (clone.owner === attacker || !clone.isAlive || record.cloneIds?.has(clone.id) || !reaches(clone)) continue;
      (record.cloneIds ??= new Set()).add(clone.id);
      hits.push({ attacker, target: clone, ...hit });
    }
  }

  /** 分身出手：判定和本體的普攻相同，打得到對手，也打得到對手的分身 */
  #updateClones(dt, characters, hits) {
    for (const clone of this.hazards.clones) {
      const { attack, owner } = clone;
      if (!attack) continue;
      const foe = characters.find((c) => c !== owner);
      this.#pursue(clone, attack, [foe], dt);
      if (!attack.isHitting) continue;
      attack.advanceRound();
      const def = attack.currentHit;
      if (foe.isAlive && !attack.hitIds.has(foe.id) && !foe.isProtected && !foe.isInvulnerable && this.#reaches(clone, foe) && !this.#shielded(owner, foe, attack)) {
        attack.hitIds.add(foe.id);
        hits.push({ attacker: owner, clone, target: foe, def, origin: clone.position });
      }
      this.#cut(owner, attack, hits, { def: { ...def, multiplier: def.multiplier * CLONE.damage }, origin: clone.position }, (other) => this.#reaches(clone, other));
    }
  }

  #hurtClone({ attacker, target: clone, def, origin, direction: fallback }) {
    if (!clone.isAlive) return;
    const direction = this.#direction(attacker, clone, origin, fallback);
    const damage = Math.min(clone.hp, CLONE.hp / CLONE.hits); // 算次數，不看威力
    clone.receiveHit({ damage, direction, knockback: def.knockback, reaction: def.reaction });
    this.events.emit('cloneHurt', { attacker, clone, damage, direction, attack: def });
  }

  /** 分身打中對手：只有傷害與少量削韌，不打斷動作，對手才不會被一群分身定在原地 */
  #cloneHit({ attacker, clone, target, def, origin }) {
    if (!target.isAlive) return;
    const direction = this.#direction(clone, target, origin);
    const damage = Math.min(target.hp, computeDamage({ attack: clone.stats.attack, multiplier: def.multiplier * CLONE.damage * attacker.bonus.damage * this.#modified(attacker, target, def) }));
    const staggered = target.receiveHit({ damage, direction, knockback: 0, reaction: 'graze', poise: CLONE.poise });
    attacker.skills.gainEnergy(CLONE.energy);
    this.events.emit('cloneHit', { attacker, clone, target, damage, direction, attack: def });
    if (staggered) this.events.emit('staggered', { attacker, target });
    this.#afterDamage(attacker, target);
    this.#checkDefeated(target, attacker);
  }

  /**
   * 普攻追擊：前搖期間對手稍微超出刀鋒，就多往前踏一點補上距離。
   * 只在面前時生效，而且有上限（weapon.pursuit），往旁邊閃避一樣躲得掉。
   */
  #pursue(attacker, attack, characters, dt) {
    const { def } = attack;
    const reach = def.range ?? def.radius;
    attack.surge = 0;
    const left = (def.windup - attack.elapsed) / attack.speed;
    if (attack.pursuit <= 0 || left <= 0) return;
    const target = characters.find((c) => c !== attacker && c.isAlive);
    if (!target) return;
    const { x, z } = this.#direction(attacker, target, attacker.position);
    const { forward } = attacker;
    if (x * forward.x + z * forward.z < PURSUIT.facing) return;
    const gap = horizontalDistance(attacker.position, target.position) - reach * PURSUIT.reach - (def.lunge ?? 0) * (1 - attack.elapsed / def.windup);
    if (gap <= 0) return;
    attack.surge = Math.min(PURSUIT.speed, Math.min(gap, attack.pursuit) / Math.max(left, dt));
    attack.pursuit -= attack.surge * dt;
  }

  /** 前搖結束時生效；多波技能依間隔繼續放出 */
  #release(attacker, action, characters) {
    const { def } = action;
    if (def.rush) this.#scatter(attacker, action, characters);
    if (def.encase) this.#crack(attacker, action);
    const { count, interval } = def.waves ?? { count: 1, interval: 0 };
    if (action.releases >= count || action.elapsed < def.windup + action.releases * interval - 1e-9) return;
    const index = action.releases;
    action.releases += 1;
    if (def.encore?.finale && index === count - 1) this.#sign(attacker, action, characters);
    const isEarly = def.early && def.waves && index < count - 1;
    const hit = action.empower(isEarly ? { ...def, ...def.early } : def);
    const target = characters.find((c) => c !== attacker && c.isAlive) ?? attacker;
    const from = { ...attacker.position };
    if (def.encore && index > 0) attacker.status.consume(def.encore.status);
    if (def.rush) {
      this.#teleport(attacker, target, this.#beside(target, from, def.rush.reach));
      this.events.emit('rushed', { character: attacker, from, to: { ...attacker.position }, stab: true });
    }
    if (def.blink && index === 0) this.#blink(attacker, target, def.blink);
    if (def.projectile) this.hazards.spawnProjectile(attacker, hit, def.projectile.spread?.[index]);
    if (def.strike) {
      const base = def.strike.skill ? action.empower(SKILLS[def.strike.skill]) : hit;
      const { growth } = def.strike;
      const strikeDef = growth ? { ...base, strike: { ...base.strike, radius: base.strike.radius + growth * index } } : base;
      this.hazards.spawnStrike(attacker, strikeDef, def.strike.place === 'trace' ? from : this.#strikePoint(attacker, target, def.strike, index), def.shareHits ? action.hitIds : undefined);
    }
    this.events.emit('released', { character: attacker, attack: action, index });
    if (index > 0) return;
    if (def.zone) this.hazards.spawnZone(attacker, action.empower(def), def.zone.place === 'target' ? target.position : attacker.position);
    const extra = (def.spend?.buffDuration ?? 0) * (action.spentRatio ?? 0);
    for (const id of def.buffs ?? []) attacker.status.apply(id, attacker, extra);
    if (def.refreshDodge) attacker.cooldowns.start('dodge', 0);
    if (def.slot || def.kind === HIT_KIND.AREA) this.events.emit('skillReleased', { character: attacker, skill: def });
  }

  /** 連刺大招：每一刺之後，瞬身到離對手一小段距離的隨機位置，下一刺從那裡出發 */
  #scatter(attacker, action, characters) {
    const { rush, windup, waves } = action.def;
    if (action.scatters >= action.releases || action.elapsed < windup + action.scatters * waves.interval + rush.hold) return;
    action.scatters += 1;
    const target = characters.find((c) => c !== attacker && c.isAlive);
    if (!target) return;
    const [near, far] = rush.scatter;
    const distance = near + (far - near) * this.#roll();
    const from = { ...attacker.position };
    this.#teleport(attacker, target, this.#around(target, from, distance, action));
    this.events.emit('rushed', { character: attacker, from, to: { ...attacker.position }, stab: false });
  }

  /** 從 from 繞著對手轉約 137 度（前後 20 度），所以連續幾刺會散在四周；會落到場外時改找場內最近的角度 */
  #around(target, from, distance, action) {
    action.turn ||= this.#roll() < 0.5 ? -1 : 1;
    const { x, z } = target.position;
    const start = atan2(from.x - x, from.z - z);
    const turn = start + action.turn * (2.4 + (this.#roll() - 0.5) * 0.7);
    for (let k = 0; k < 12; k++) {
      const angle = turn + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.26;
      const point = { x: x + sin(angle) * distance, z: z + cos(angle) * distance };
      if (hypot(point.x, point.z) < ARENA.radius - 0.6) return point;
    }
    return { x: x + sin(turn) * distance, z: z + cos(turn) * distance };
  }

  /** 收尾：最後一刺之後引爆留在空中的所有筆跡，刺得越多越痛 */
  #sign(attacker, action, characters) {
    const { finale } = action.def.encore;
    const target = characters.find((c) => c !== attacker && c.isAlive);
    if (!target) return;
    const base = SKILLS[finale.skill];
    const strokes = action.def.waves.count;
    this.hazards.spawnStrike(attacker, { ...base, strokes, multiplier: base.multiplier + finale.perWave * (strokes - 1), strike: { ...base.strike, delay: action.def.strike.delay + finale.after } }, target.position);
  }

  /** 0..1 的亂數。由走過的步數推算，伺服器與雙方畫面會得到同樣的結果 */
  #roll() {
    let t = (Math.imul(this.#clock, 0x9e3779b1) + Math.imul((this.#rolls += 1), 0x6d2b79f5)) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** 從 from 看過去，離目標 distance 公尺的位置；已經更近就留在原地 */
  #beside(target, from, distance) {
    const gap = horizontalDistance(from, target.position);
    if (gap <= distance || gap < 1e-4) return { x: from.x, z: from.z };
    return { x: target.position.x + ((from.x - target.position.x) / gap) * distance, z: target.position.z + ((from.z - target.position.z) / gap) * distance };
  }

  #teleport(attacker, target, { x, z }) {
    const { position } = attacker;
    Object.assign(position, { x, z });
    clampToArena(position);
    separateCharacters(attacker, target);
    Object.assign(attacker.previousPosition, position);
    attacker.yaw = attacker.previousYaw = atan2(target.position.x - position.x, target.position.z - position.z);
    this.onTeleport?.(attacker);
  }

  /** 瞬移到目標身後；超過距離時只往目標方向移動 */
  #blink(attacker, target, { distance: reach, behind }) {
    const { position } = attacker;
    const distance = horizontalDistance(position, target.position);
    const { x, z } = this.#direction(attacker, target, position);
    const step = Math.min(reach, distance + behind);
    this.events.emit('blinked', { character: attacker, from: { ...position } });
    position.x += x * step;
    position.z += z * step;
    clampToArena(position);
    separateCharacters(attacker, target); // 目標貼牆時身後沒有空間，落地當下就要分開
    Object.assign(attacker.previousPosition, position); // 畫面不做內插，避免看起來像滑行
    attacker.yaw = attacker.previousYaw = atan2(target.position.x - position.x, target.position.z - position.z);
    this.onTeleport?.(attacker);
  }

  #strikePoint(attacker, target, strike, index) {
    if (strike.place === 'target') return leadPoint(target, strike);
    if (strike.place === 'self') return attacker.position; // 突進時沿路落下
    const reach = strike.spacing * (index + 1);
    const { x, z } = attacker.forward;
    return { x: attacker.position.x + x * reach, z: attacker.position.z + z * reach };
  }

  #reaches(attacker, target) {
    const { def, sweep, round } = attacker.attack;
    if (def.kind === HIT_KIND.AREA) {
      return circleHits(attacker.position, attacker.attack.radiusAt(round), def.height, target.position, target.body);
    }
    return meleeArcHits(attacker.position, attacker.yaw, def, target.position, target.body, sweep);
  }

  /** @param {{def:object, hitIds:Set, evadedIds:Set}} record 攻擊或投射物，用來避免重複結算 */
  #connects(attacker, target, record) {
    if (target === attacker || !target.isAlive || record.hitIds.has(target.id)) return false;
    if (this.#shielded(attacker, target, record)) return false;
    if (record.def.certain || target.bound > 0) return true;
    if (target.isProtected) return false;
    if (record.def.dodgeable && target.isInvulnerable) {
      if (!record.evadedIds.has(target.id)) {
        record.evadedIds.add(target.id);
        target.counterTimer = target.dodge.counterWindow ?? COUNTER.window;
        target.resource.gain(target.dodge.evadeResource ?? 0);
        target.skills.gainEnergy(ENERGY.onEvade);
        target.modifiers?.evaded();
        this.events.emit('evaded', { attacker, target });
      }
      return false;
    }
    return true;
  }

  /** 冰封中的目標擋下一切，連必中也一樣。不算閃避，所以不給反擊與能量；投射物撞上冰就碎掉 */
  #shielded(attacker, target, record) {
    if (!target.isEncased) return false;
    if (record.direction && !record.def.projectile.pierce && !record.def.projectile.returns) record.caught = true;
    if (!record.evadedIds.has(target.id)) {
      record.evadedIds.add(target.id);
      this.events.emit('shielded', { attacker, target });
    }
    return true;
  }

  /** 冰封：起手的那一步結冰；提早放出破冰的預告，讓它剛好在冰封結束時炸開 */
  #crack(attacker, action) {
    const { encase, windup, active } = action.def;
    if (!action.encased) {
      action.encased = true;
      this.events.emit('encased', { character: attacker, seconds: windup + active });
    }
    const blast = SKILLS[encase];
    if (action.cracked || action.elapsed < windup + active - blast.strike.delay) return;
    action.cracked = true;
    this.hazards.spawnStrike(attacker, blast, attacker.position);
  }

  #direction(attacker, target, origin, fallback) {
    if (!origin) return fallback;
    const distance = horizontalDistance(origin, target.position);
    if (distance < 1e-4) return attacker.forward;
    return { x: (target.position.x - origin.x) / distance, z: (target.position.z - origin.z) / distance };
  }

  #resolve(hit) {
    if (hit.clone) return this.#cloneHit(hit);
    if (hit.target.owner) return this.#hurtClone(hit);
    return this.#resolveMain(hit);
  }

  #resolveMain({ attacker, target, def, record, origin, direction: fallback }) {
    record.hitIds.add(target.id);
    if (!target.isAlive) return;
    const direction = this.#direction(attacker, target, origin, fallback);
    const basic = !def.slot && !def.heavy;
    const counter = attacker.counterTimer > 0;
    attacker.counterTimer = 0;
    const damage = Math.min(
      target.hp,
      computeDamage({
        attack: attacker.stats.attack,
        multiplier: def.multiplier * (counter ? COUNTER.multiplier : 1) * (basic ? attacker.status.basicDamageScale : 1) * attacker.bonus.damage * this.#modified(attacker, target, def),
      }),
    );
    const { knockback, reaction, poise } = def;
    if (def.unbinds) target.bound = 0;
    const staggered = target.receiveHit({
      damage, direction, knockback, reaction, reelTo: def.reel ? this.#reelPoint(attacker, target, def.reel) : null, poise: poise * (counter ? COUNTER.multiplier : 1) * attacker.bonus.poise * (target.modifiers?.poiseTaken ?? 1),
    });
    if (def.rush) this.#catch(attacker, target, def.rush.bind);
    const status = def.status ?? (basic ? attacker.status.basicStatus : null);
    if (status && target.isAlive) target.status.apply(status, attacker);
    attacker.skills.gainEnergy(def.energyGain ?? ENERGY.onHit);
    target.skills.gainEnergy(ENERGY.onHurt);
    this.events.emit('hit', { attacker, target, damage, direction, attack: def.base && !def.burst && !def.heavy ? def.base : def, staggered, counter });
    if (staggered) this.events.emit('staggered', { attacker, target });
    this.#afterDamage(attacker, target);
    if (def.blast) this.#detonate(attacker, target, def);
    this.#checkDefeated(target, attacker);
  }

  /** 連刺打中：定住對手，直到引爆 */
  #catch(attacker, target, seconds) {
    const { attack } = attacker;
    if (!attack?.def.rush) return;
    if (!attack.caught) this.events.emit('caught', { attacker, target });
    attack.caught = true;
    target.bind(seconds);
  }

  /** 拉到施放者面前 reel 公尺處；已經更近就留在原地 */
  #reelPoint(attacker, target, reel) {
    const { x, z } = this.#direction(attacker, target, attacker.position);
    const gap = Math.min(reel, horizontalDistance(attacker.position, target.position));
    return { x: attacker.position.x + x * gap, z: attacker.position.z + z * gap };
  }

  /** 關卡加成；沒有加成的模式一律是 1 */
  #modified(attacker, target, def) {
    return (attacker.modifiers?.damage(def) ?? 1) * (target.modifiers?.taken ?? 1);
  }

  #afterDamage(attacker, target) {
    const healed = attacker.modifiers?.dealt(target) ?? 0;
    if (healed > 0) this.events.emit('healed', { target: attacker, amount: healed });
  }

  /** 命中引爆：爆炸威力隨原本的蓄力與資源加成一起放大 */
  #detonate(attacker, target, def) {
    const blast = SKILLS[def.blast];
    const power = def.power ?? 1;
    this.hazards.spawnStrike(attacker, { ...blast, multiplier: blast.multiplier * power }, target.position);
  }

  /** 火焰領域：每次跳動在敵人腳下引爆，結束時再補一次終結 */
  #eruptZone(zone, ticked, characters) {
    const { eruption, finale } = zone.def.zone;
    if (!eruption && !finale) return;
    const target = characters.find((c) => c !== zone.owner && c.isAlive);
    if (!target) return;
    const inside = horizontalDistance(zone.position, target.position) <= zone.radius;
    const power = zone.def.multiplier / (zone.def.base ?? zone.def).multiplier;
    const spawn = (id) => this.hazards.spawnStrike(zone.owner, { ...SKILLS[id], multiplier: SKILLS[id].multiplier * power }, leadPoint(target, SKILLS[id].strike));
    if (zone.remaining <= 1e-9) {
      if (finale && inside) spawn(finale);
    } else if (ticked && inside && eruption) spawn(eruption);
  }

  #updateZone(zone, ticked, characters) {
    this.#eruptZone(zone, ticked, characters);
    const { damage, height, pull, cage } = zone.def.zone;
    for (const target of characters) {
      if (target === zone.owner || !target.isAlive || target.isInvulnerable || target.isEncased) continue;
      if (cage) this.#confine(target, zone);
      if (target.isProtected || !circleHits(zone.position, zone.radius, height, target.position, target.body)) continue;
      if (pull) this.#pull(target, zone.position, pull);
      if (!ticked) continue;
      if (zone.def.zone.status) target.status.apply(zone.def.zone.status, zone.owner);
      if (damage) this.#damageOverTime(target, damage, zone.owner, 'zone', zone.def);
    }
    for (const clone of this.hazards.clones) {
      if (clone.owner === zone.owner || !clone.isAlive || !circleHits(zone.position, zone.radius, height, clone.position, clone.body)) continue;
      if (pull) this.#pull(clone, zone.position, pull);
      if (!ticked || !damage) continue;
      const lost = Math.min(clone.hp, CLONE.hp / CLONE.hits);
      clone.receiveTick(lost);
      this.events.emit('cloneHurt', { attacker: zone.owner, clone, damage: lost, direction: { x: 0, z: 0 }, attack: zone.def });
    }
  }

  /** 牢籠：走路與被擊退都出不去，但閃避可以從石柱間穿出 */
  #confine(target, { position, radius }) {
    const distance = horizontalDistance(target.position, position);
    if (target.state.is(COMBAT_STATE.DODGING) || distance > radius + 0.3 || distance < radius - 0.5) return;
    const x = (target.position.x - position.x) / distance;
    const z = (target.position.z - position.z) / distance;
    const outward = target.velocity.x * x + target.velocity.z * z;
    if (outward <= 0) return;
    target.velocity.x -= x * outward;
    target.velocity.z -= z * outward;
    target.push.x -= x * (outward * 0.25 + 1);
    target.push.z -= z * (outward * 0.25 + 1);
  }

  /** 牽引只加在位移上，不影響動作狀態；靠近中心時停止 */
  #pull(target, center, speed) {
    const distance = horizontalDistance(target.position, center);
    if (distance < 0.6) return;
    target.push.x += ((center.x - target.position.x) / distance) * speed;
    target.push.z += ((center.z - target.position.z) / distance) * speed;
  }

  #statusTick(target, amount, source, id) {
    if (amount >= 0 && target.isEncased) return; // 冰封中，身上的燃燒之類也傷不到
    if (amount >= 0) this.#damageOverTime(target, amount, source, id);
    else {
      const healed = target.heal(-amount);
      if (healed > 0) this.events.emit('healed', { target, amount: healed });
    }
  }

  /** 持續傷害：不造成硬直 */
  #damageOverTime(target, amount, attacker, source, def = null) {
    if (!target.isAlive) return;
    const scale = this.#modified(attacker, target, def);
    const damage = Math.min(target.hp, scale === 1 ? amount : Math.max(1, Math.round(amount * scale)));
    if (damage <= 0) return;
    target.receiveTick(damage);
    this.events.emit('tick', { attacker, target, damage, source });
    this.#afterDamage(attacker, target);
    this.#checkDefeated(target, attacker);
  }

  #checkDefeated(target, attacker) {
    if (!target.isAlive) this.events.emit('defeated', { character: target, attacker });
  }
}
