import { ARENA, PHYSICS } from '../config/gameConfig.js';
import { horizontalDistance } from '../core/math.js';
import { hypot } from '../core/exactMath.js';

const ITERATIONS = 8;

/** 圍牆碰撞之外的最後防線：任何情況都不允許離開有效區域 */
export function clampToArena(position) {
  const distance = hypot(position.x, position.z);
  if (distance > ARENA.radius) {
    position.x *= ARENA.radius / distance;
    position.z *= ARENA.radius / distance;
  }
  if (position.y < 0) position.y = 0;
}

function verticalOverlap(a, b) {
  return a.position.y < b.position.y + b.body.height && b.position.y < a.position.y + a.body.height;
}

/**
 * 角色對角色的分離。
 *
 * 不交給 Rapier 的角色控制器處理：它以對方「上一步」的位置查詢，
 * 雙方同時前進時會互相嵌入並穿透。這裡在雙方都移動後對稱推開，
 * 貼牆的一方推不動時，由另一方在後續迭代吸收剩餘位移。
 */
export function separateCharacters(a, b) {
  if (!a.isAlive || !b.isAlive || !verticalOverlap(a, b)) return;
  const minimum = PHYSICS.fighterSpacing;
  for (let i = 0; i < ITERATIONS; i++) {
    const distance = horizontalDistance(a.position, b.position);
    const overlap = minimum - distance;
    if (overlap <= 1e-5) return;
    const nx = distance > 1e-5 ? (b.position.x - a.position.x) / distance : 1;
    const nz = distance > 1e-5 ? (b.position.z - a.position.z) / distance : 0;
    a.position.x -= (nx * overlap) / 2;
    a.position.z -= (nz * overlap) / 2;
    b.position.x += (nx * overlap) / 2;
    b.position.z += (nz * overlap) / 2;
    clampToArena(a.position);
    clampToArena(b.position);
  }
}
