import * as THREE from 'three';
import { shouldersOf } from './reachRig.js';

/**
 * 雙手握戰斧的姿勢：寫明右手握在哪裡、斧柄指向哪裡、主刃朝哪裡，再換算成右手的位置與手掌方向。
 * grip：右手握柄處；aim：斧頭的方向；cut：主刃的方向（都以角色腳底為原點，+Z 往前）
 * grab：左手握柄的程度，握在右手下方 SPAN 處。改動姿勢時由 grip、aim、cut 重新換算；給 hand 時改用一般的擺法
 */
export const SPAN = 0.125;
/** 戰斧自己一根骨骼，掛在右手：丟出去的時候把它縮到看不見，手上才不會多一把。座標和 art/leia/rig.py 相同 */
export const AXE_BONES = Object.freeze([['axe', 'handR', [-0.18, 0.815, 0]]]);
const PALM = Object.freeze([0, -0.045, 0]);
const vec = (a) => new THREE.Vector3(...a);

export function axePose(base, change = {}) {
  const p = { ...base, ...change };
  if (change.hand) p.grip = null;
  if (!p.grip) { delete p.palm; return p; }
  const z = vec(p.aim).normalize();
  const y = vec(p.cut).negate();
  y.addScaledVector(z, -y.dot(z)).normalize();
  const palm = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
  const wrist = vec(p.grip).sub(vec(PALM).applyQuaternion(palm));
  return Object.assign(p, { span: [SPAN], hand: wrist.sub(shouldersOf(p).R).toArray(), palm: palm.toArray(), blade: z.toArray(), edge: y.toArray() });
}
