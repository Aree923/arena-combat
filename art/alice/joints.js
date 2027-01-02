import * as THREE from 'three';
import { LIMITS as SHARED, jointsOf as measure } from '../kyle/joints.js';

/**
 * 真人做不做得出來：關節的量法與凱爾相同（說明見 art/kyle/joints.js），只有手腕不同，因為她是一般的正手握。
 * wrist：劍尖和前臂前方的夾角。直刺時手腕往小指側壓，約 10；自然握約 75；往拇指側折到底約 115
 * roll：直刺時拇指和前臂幾乎同方向，改由手腕的轉軸推算，才不會亂跳
 */
export const LIMITS = Object.freeze({ ...SHARED, wrist: [-1, 118] });
const at = (bone) => bone.getWorldPosition(new THREE.Vector3());
const axis = (bone, x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()));
const flat = (v, n) => v.addScaledVector(n, -v.dot(n)).normalize();

export function jointsOf(bones) {
  const all = measure(bones), upper = at(bones.foreR).sub(at(bones.armR)).normalize(), fore = at(bones.handR).sub(at(bones.foreR)).normalize();
  const bend = THREE.MathUtils.degToRad(all.bend);
  const inner = flat(axis(bones.armR, 0, 0, 1).multiplyScalar(Math.cos(bend)).addScaledVector(upper, -Math.sin(bend)), fore);
  const thumb = flat(fore.clone().cross(axis(bones.handR, 1, 0, 0)), fore);
  return { ...all, wrist: 180 - all.wrist, roll: -THREE.MathUtils.radToDeg(Math.atan2(inner.clone().cross(thumb).dot(fore), inner.dot(thumb))) };
}
