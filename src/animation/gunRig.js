import * as THREE from 'three';
import { shouldersOf } from './reachRig.js';

/**
 * 拿手槍的姿勢：寫明握把在哪裡、槍口指向哪裡，再換算成右手的位置與手掌方向。
 * grip：握把的位置；aim：槍口的方向；top：槍頂朝哪裡（都以角色腳底為原點，+Z 往前）
 * both：左手托住握把（雙手持槍）；false 時左手用 handL/bladeL/edgeL/elbowL 自由擺放（見 reachRig.js）
 * 改動姿勢時一律由 grip、aim 重新換算，所以轉動身體不會讓槍口跟著跑掉。給 hand 時改用一般的擺法
 */
const vec = (a) => new THREE.Vector3(...a);
/** 握把與槍口在右手骨座標裡的位置，和 art/amy/rig.py 相同 */
export const GRIP = Object.freeze([0, -0.045, 0]);
export const MUZZLE = Object.freeze([0, -0.388, 0.056]);
const CUP = vec([0.03, -0.062, -0.03]); // 左手托住的位置（右手骨座標）
const PALM = vec([0, -0.045, 0]); // 左手掌心（左手骨座標）

/** 手骨的方向：-Y 朝 down，+Z 盡量朝 z */
function facing(down, z) {
  const y = vec(down).normalize().negate();
  const k = vec(z).addScaledVector(y, -y.dot(vec(z))).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, k), y, k));
}

export function gunPose(base, change = {}) {
  const p = { ...base, ...change };
  if (change.hand) p.grip = null;
  if (!p.grip) { delete p.palm; delete p.palmL; return p; }
  const { L, R } = shouldersOf(p);
  const palm = facing(p.aim, p.top);
  const wrist = vec(p.grip).sub(vec(GRIP).applyQuaternion(palm));
  Object.assign(p, { hand: wrist.clone().sub(R).toArray(), palm: palm.toArray(), blade: p.top, edge: [0, 1, 0] });
  if (!p.both) { delete p.palmL; return p; }
  // 左手由左下方包住右手，指尖朝右前方
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(palm);
  const left = facing(vec(p.aim).normalize().addScaledVector(side, -0.75).toArray(), p.top);
  const at = CUP.clone().applyQuaternion(palm).add(wrist).sub(PALM.clone().applyQuaternion(left));
  return Object.assign(p, { handL: at.sub(L).toArray(), palmL: left.toArray(), bladeL: p.top, edgeL: [0, 1, 0], elbowL: [0.55, -1, -0.1] });
}
