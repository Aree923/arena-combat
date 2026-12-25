import { wrapAngle, yawOf } from '../core/math.js';

/**
 * 近戰扇形對直立膠囊體的重疊判定。
 * 同時檢查：垂直範圍、觸及距離、角度（依目標半徑放寬，避免擦邊落空）。
 *
 * @param {{x:number,y:number,z:number}} origin 攻擊者腳底位置
 * @param {number} yaw 攻擊者朝向
 * @param {{range:number, arc:number, height:number}} attack
 * @param {{x:number,y:number,z:number}} target 目標腳底位置
 * @param {{radius:number, height:number}} body 目標膠囊
 */
export function meleeArcHits(origin, yaw, attack, target, body) {
  const bottom = target.y;
  const top = target.y + body.height;
  if (top < origin.y || bottom > origin.y + attack.height) return false;

  const dx = target.x - origin.x;
  const dz = target.z - origin.z;
  const distance = Math.hypot(dx, dz);
  if (distance > attack.range + body.radius) return false;
  if (distance <= body.radius) return true; // 幾乎重疊，方向無意義

  const angularPadding = Math.asin(Math.min(1, body.radius / distance));
  const offset = Math.abs(wrapAngle(yawOf(dx, dz) - yaw));
  return offset <= attack.arc / 2 + angularPadding;
}
