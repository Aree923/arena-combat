import { ARENA } from '../config/gameConfig.js';
import { horizontalDistance } from '../core/math.js';

/** 投射物與地面區域的位置與生命週期。只負責「碰到了誰」，傷害由 CombatSystem 結算。 */
export class HazardSystem {
  #nextId = 1;

  constructor() {
    this.projectiles = [];
    this.zones = [];
  }

  spawnProjectile(owner, def) {
    const { x, z } = owner.forward;
    const d = def.projectile.spawnDistance;
    this.projectiles.push({
      id: this.#nextId++, owner, def, yaw: owner.yaw, direction: { x, z }, travelled: 0,
      position: { x: owner.position.x + x * d, y: owner.position.y, z: owner.position.z + z * d },
      hitIds: new Set(), evadedIds: new Set(),
    });
  }

  spawnZone(owner, def) {
    this.zones.push({
      id: this.#nextId++, owner, def, radius: def.radius, remaining: def.zone.duration,
      tick: def.zone.interval, position: { ...owner.position },
    });
  }

  /**
   * @param {(p:object, step:number)=>void} onProjectile 每步檢查；step 為本步移動距離
   * @param {(z:object)=>void} onZoneTick
   */
  update(dt, onProjectile, onZoneTick) {
    for (const p of this.projectiles) {
      const step = p.def.projectile.speed * dt;
      p.position.x += p.direction.x * step;
      p.position.z += p.direction.z * step;
      p.travelled += step;
      onProjectile(p, step);
    }
    this.projectiles = this.projectiles.filter(
      (p) => p.hitIds.size === 0 && p.travelled < p.def.projectile.range && Math.hypot(p.position.x, p.position.z) < ARENA.radius + 0.5,
    );
    for (const z of this.zones) {
      z.remaining -= dt;
      z.tick -= dt;
      if (z.tick <= 1e-9) {
        z.tick += z.def.zone.interval;
        onZoneTick(z);
      }
    }
    this.zones = this.zones.filter((z) => z.remaining > 1e-9);
  }

  clear() {
    this.projectiles.length = 0;
    this.zones.length = 0;
  }
}

/** 圓形範圍對膠囊：以邊緣接觸為準，並檢查垂直高度（跳起可避開地面攻擊） */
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
