import * as THREE from 'three';

/**
 * 弓的綁定規格，模型（art/ethan/rig.py）與動作（bowRig.js）共用。
 * 弓身座標：原點在握把，-Y 為箭的方向、+Z 為弓的上端、弦在 +Y。握把在手骨下方 4.5 公分；
 * 弓相對於手掌往內轉 20 度，弦才會從前臂內側通過，不會穿過手臂。
 */
export const TILT = (20 * Math.PI) / 180;
export const GRIP = Object.freeze([0, -0.045, 0]);
export const BRACE = 0.172; // 沒拉弓時，弦到握把的距離
export const LIMB = Object.freeze([-0.05, 0.12]); // 弓臂開始彎曲的位置（弓身座標的 y、z）
export const TIP = Object.freeze([0.178, 0.655]); // 弓梢（弓身座標的 y、z）
export const REST = Object.freeze([-0.019, 0, 0.052]); // 箭靠在握把上方的位置

const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), TILT);
/** 弓身座標 → 左手骨座標 */
export const fromBow = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(tilt).add(new THREE.Vector3(...GRIP));

const HAND = [0.18, 0.86, 0];
const at = (...p) => fromBow(...p).toArray().map((v, i) => v + HAND[i]);
/** nock：弦的中點；shaft：搭在弦上的箭；limbU、limbD：上下弓臂 */
export const BOW_BONES = Object.freeze([
  ['nock', 'handL', at(0, BRACE, 0)],
  ['shaft', 'nock', at(0, BRACE, 0)],
  ['limbU', 'handL', at(0, LIMB[0], LIMB[1])],
  ['limbD', 'handL', at(0, LIMB[0], -LIMB[1])],
]);
