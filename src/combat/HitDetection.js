import { SWING } from '../weapons/weaponDefinitions.js';
import { clamp, wrapAngle, yawOf } from '../core/math.js';
import { asin, hypot } from '../core/exactMath.js';

/**
 * 近戰揮砍對直立膠囊體的重疊判定。
 * 橫斬的扇形依揮砍方向隨 sweep 展開；下劈則在刀鋒落下過半時整片生效。
 * 因此刀鋒實際掃到目標的那一刻才會命中。
 * 同時檢查：垂直範圍、觸及距離、角度（依目標半徑放寬，避免擦邊落空）。
 *
 * @param {{x:number,y:number,z:number}} origin 攻擊者腳底位置
 * @param {number} yaw 攻擊者朝向
 * @param {{range:number, arc:number, height:number, swing?:string}} attack
 * @param {{x:number,y:number,z:number}} target 目標腳底位置
 * @param {{radius:number, height:number}} body 目標膠囊
 * @param {number} [sweep] 已掃過的比例 0..1
 */
export function meleeArcHits(origin, yaw, attack, target, body, sweep = 1) {
  const bottom = target.y;
  const top = target.y + body.height;
  if (top < origin.y || bottom > origin.y + attack.height) return false;

  const dx = target.x - origin.x;
  const dz = target.z - origin.z;
  const distance = hypot(dx, dz);
  if (distance > attack.range + body.radius) return false;
  if (distance <= body.radius) return sweep > 0; // 幾乎重疊，方向無意義

  const angularPadding = asin(Math.min(1, body.radius / distance));
  const offset = wrapAngle(yawOf(dx, dz) - yaw); // 負值為攻擊者右側
  if (attack.swing === SWING.OVERHEAD) return sweep >= 0.5 && Math.abs(offset) <= attack.arc / 2 + angularPadding;
  if (attack.swing === SWING.THRUST) return sweep > 0 && Math.abs(offset) <= attack.arc / 2 + angularPadding;
  const along = attack.swing === SWING.LEFT_TO_RIGHT ? -offset : offset; // 沿揮砍方向的角度
  const start = -attack.arc / 2;
  const blade = start + attack.arc * clamp(sweep, 0, 1);
  return along >= start - angularPadding && along <= blade + angularPadding;
}
