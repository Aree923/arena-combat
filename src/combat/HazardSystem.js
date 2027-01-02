import { ARENA } from '../config/gameConfig.js';
import { clamp, horizontalDistance, turnTowards, yawOf } from '../core/math.js';
import { SKILLS } from '../skills/skillDefinitions.js';
import { cos, hypot, sin } from '../core/exactMath.js';

const STRIKE_LOCK = 0.3;

/**
 * 往兩側張開的投射物要在目標處匯合，近距離必須轉得更急，否則會從兩旁飛過。
 * 發射時依距離決定一次，之後不再改變；上限為原本的四倍。
 */
function convergingTurnRate({ def, angle }, distance) {
  const { turnRate, speed } = def.projectile;
  if (Math.abs(angle) < 0.3) return turnRate;
  const needed = (2.5 * speed * sin(Math.abs(angle))) / Math.max(distance, 0.5);
  return clamp(needed, turnRate, turnRate * 4);
}

/** 投射物與地面區域的位置與生命週期。只負責「碰到了誰」，傷害由 CombatSystem 結算。 */
export class HazardSystem {
  #nextId = 1;

  constructor() {
    this.projectiles = [];
    this.zones = [];
    this.strikes = [];
    /** 場上的分身，由 CloneSystem 管理；沒有人會畫分身時一直是空的 */
    this.clones = [];
  }

  /** @param {number} [angle] 相對面向的偏角，用於扇形射擊 */
  spawnProjectile(owner, original, angle = 0) {
    const def = owner.tune?.(original) ?? original;
    const yaw = owner.yaw + angle;
    const x = sin(yaw);
    const z = cos(yaw);
    const d = def.projectile.spawnDistance;
    this.projectiles.push({
      id: this.#nextId++, owner, def, yaw, angle, turnRate: null, direction: { x, z }, travelled: 0, returning: false,
      position: { x: owner.position.x + x * d, y: owner.position.y, z: owner.position.z + z * d },
      hitIds: new Set(), evadedIds: new Set(),
    });
  }

  /** @param {{x:number,y:number,z:number}} center */
  spawnZone(owner, original, center) {
    const def = owner.tune?.(original) ?? original;
    this.zones.push({
      id: this.#nextId++, owner, def, radius: def.zone.radius ?? def.radius, remaining: def.zone.duration,
      tick: def.zone.interval, position: { ...center, y: 0 },
    });
  }

  /** @param {Set} [hitIds] 與同一次施放的其他打擊共用，避免重複命中 */
  spawnStrike(owner, original, center, hitIds = new Set()) {
    const def = owner.tune?.(original) ?? original;
    this.strikes.push({
      id: this.#nextId++, owner, def, radius: def.strike.radius, delay: def.strike.delay, remaining: def.strike.delay,
      position: { x: center.x, y: 0, z: center.z }, hitIds, evadedIds: new Set(),
    });
  }

  /** 地面區域與打擊朝目標移動；速度低於跑速，持續往外跑可以甩開 */
  #chase(hazard, speed, dt, characters) {
    const target = speed && characters.find((c) => c !== hazard.owner && c.isAlive);
    if (!target) return;
    const { position } = hazard;
    const distance = horizontalDistance(position, target.position);
    if (distance < 1e-4) return;
    const step = Math.min(distance, speed * dt) / distance;
    position.x += (target.position.x - position.x) * step;
    position.z += (target.position.z - position.z) * step;
  }

  /** 有限度追蹤：只能緩慢轉向，越過目標後就不再回頭 */
  #steer(p, dt, characters) {
    const { turnRate = 0 } = p.def.projectile;
    const target = characters.find((c) => c !== p.owner && c.isAlive);
    if (!turnRate || !target || p.returning) return;
    const dx = target.position.x - p.position.x;
    const dz = target.position.z - p.position.z;
    p.turnRate ??= convergingTurnRate(p, hypot(dx, dz));
    if (dx * p.direction.x + dz * p.direction.z <= 0) return;
    p.yaw = turnTowards(p.yaw, yawOf(dx, dz), p.turnRate * dt);
    p.direction = { x: sin(p.yaw), z: cos(p.yaw) };
  }

  /** 飛回型投射物：到達最遠處或場地邊緣後折返，回程可再命中一次 */
  #turnBack(p) {
    const { returns, range } = p.def.projectile;
    if (!returns) return;
    const edge = hypot(p.position.x, p.position.z) > ARENA.radius - 0.2;
    if (!p.returning && (p.travelled >= range || edge)) {
      p.returning = true;
      p.travelled = 0;
      p.hitIds.clear();
      p.cloneIds = null;
      p.evadedIds.clear();
    }
    if (!p.returning) return;
    const dx = p.owner.position.x - p.position.x;
    const dz = p.owner.position.z - p.position.z;
    p.yaw = yawOf(dx, dz);
    p.direction = { x: sin(p.yaw), z: cos(p.yaw) };
    p.caught = hypot(dx, dz) < 0.7;
  }

  /** 投射物沿路留下區域 */
  #leaveTrail(p, step) {
    const { trail } = p.def.projectile;
    if (!trail) return;
    p.sinceTrail = (p.sinceTrail ?? 0) + step;
    if (p.sinceTrail < trail.spacing || hypot(p.position.x, p.position.z) > ARENA.radius) return;
    p.sinceTrail = 0;
    this.spawnZone(p.owner, SKILLS[trail.skill], p.position);
  }

  /**
   * @param {(p:object, step:number)=>void} onProjectile 每步檢查；step 為本步移動距離
   * @param {(z:object, ticked:boolean)=>void} onZone 每步呼叫；ticked 表示本步造成傷害
   * @param {(s:object)=>void} onStrike 打擊落下的那一步呼叫一次
   */
  update(dt, characters, onProjectile, onZone, onStrike) {
    for (const p of this.projectiles) {
      this.#steer(p, dt, characters);
      this.#turnBack(p);
      const step = p.def.projectile.speed * dt;
      p.position.x += p.direction.x * step;
      p.position.z += p.direction.z * step;
      p.travelled += step;
      this.#leaveTrail(p, step);
      onProjectile(p, step);
    }
    this.projectiles = this.projectiles.filter(
      (p) => !p.caught && (p.def.projectile.pierce || p.hitIds.size === 0) && (p.travelled < p.def.projectile.range || (p.def.projectile.returns && (!p.returning || p.travelled < p.def.projectile.range * 2)))
        && hypot(p.position.x, p.position.z) < ARENA.radius + 0.5,
    );
    for (const z of this.zones) {
      if (z.def.zone.attach) Object.assign(z.position, { x: z.owner.position.x, z: z.owner.position.z });
      else this.#chase(z, z.def.zone.follow, dt, characters);
      z.remaining -= dt;
      z.tick -= dt;
      const ticked = z.tick <= 1e-9;
      if (ticked) z.tick += z.def.zone.interval;
      onZone(z, ticked);
    }
    for (const s of this.strikes) {
      // 落下前最後一刻固定落點，留下看清並閃避的時間
      if (s.remaining > STRIKE_LOCK) this.#chase(s, s.def.strike.follow, dt, characters);
      s.remaining -= dt;
      if (s.remaining <= 1e-9) onStrike(s);
    }
    this.strikes = this.strikes.filter((s) => s.remaining > 1e-9);
    this.zones = this.zones.filter((z) => z.remaining > 1e-9);
  }

  clear() {
    this.projectiles.length = 0;
    this.zones.length = 0;
    this.strikes.length = 0;
  }
}

/** 圓形範圍對膠囊：以邊緣接觸為準，並檢查垂直高度 */
export function circleHits(center, radius, height, target, body) {
  if (target.y > center.y + height || target.y + body.height < center.y) return false;
  return horizontalDistance(center, target) <= radius + body.radius;
}

/** 橫向寬幅投射物對膠囊；把本步掃過的距離納入，避免高速穿透 */
export function projectileHits(p, step, target, body) {
  if (target.y > p.position.y + p.def.height) return false;
  const dx = target.x - p.position.x;
  const dz = target.z - p.position.z;
  const along = dx * p.direction.x + dz * p.direction.z;
  const across = Math.abs(dx * p.direction.z - dz * p.direction.x);
  const { halfWidth, thickness } = p.def.projectile;
  return across <= halfWidth + body.radius && along <= thickness + body.radius && along >= -thickness - body.radius - step;
}
