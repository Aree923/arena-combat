import * as THREE from 'three';

/**
 * 真人做不做得出來：由骨架上的骨骼反算右手每個關節的角度（度）。反手握時拇指在柄尾那一側。
 * wrist：劍尖和前臂前方的夾角。拳頭自然握約 105，往小指側折到底約 145，鬆開手指約 160；小於 80 表示劍從前臂前面伸出去，反手做不到
 * roll：前臂旋轉，0 為拇指朝上臂那一側，正為手心朝下（旋前），負為手心朝上（旋後）；兩邊各約 85
 * twist：上臂旋轉，正為往內轉；往內約 90，橫過胸前時肩胛再讓出約 25；往外約 90
 * back：手肘往身體後方抬起的角度，約 60；cross：手肘越過胸前的角度，正前方為 0，約 45
 * bend：手肘彎曲，最多約 150
 */
export const LIMITS = Object.freeze({ wrist: [80, 160], roll: [-90, 90], twist: [-95, 115], back: [-999, 60], cross: [-999, 48], bend: [-1, 150] });
const deg = THREE.MathUtils.radToDeg, DOWN = new THREE.Vector3(0, -1, 0), AHEAD = new THREE.Vector3(0, 0, 1);
const at = (bone) => bone.getWorldPosition(new THREE.Vector3());
const axis = (bone, v) => v.clone().applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()));
const flat = (v, n) => v.clone().addScaledVector(n, -v.dot(n)).normalize();
const around = (from, to, n) => deg(Math.atan2(new THREE.Vector3().crossVectors(from, to).dot(n), from.dot(to)));

export function jointsOf(bones) {
  const upper = at(bones.foreR).sub(at(bones.armR)).normalize(), fore = at(bones.handR).sub(at(bones.foreR)).normalize();
  const fold = axis(bones.armR, AHEAD), thumb = axis(bones.handR, AHEAD); // 手肘彎過去的方向、拇指的方向
  const inv = bones.chest.getWorldQuaternion(new THREE.Quaternion()).invert();
  const u = upper.clone().applyQuaternion(inv), f = flat(fold.clone().applyQuaternion(inv), u);
  const rest = flat(AHEAD.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(DOWN, u)), u);
  const bend = upper.angleTo(fore), inner = fold.clone().multiplyScalar(Math.cos(bend)).addScaledVector(upper, -Math.sin(bend)); // 前臂朝上臂折過去的那一面
  return {
    wrist: deg(thumb.clone().negate().angleTo(fore)),
    roll: -around(flat(inner, fore), flat(thumb, fore), fore),
    twist: -around(rest, f, u),
    back: u.z < 0 ? deg(Math.asin(-u.z)) : 0,
    cross: u.z > 0 || u.x > 0 ? deg(Math.atan2(u.x, Math.max(u.z, 0.01))) * Math.min(1, Math.hypot(u.x, u.z) / 0.5) : 0,
    bend: deg(bend),
  };
}
