import * as THREE from 'three';
import { RAD, foot, pose } from './alderPoses.js';
import { ARM, solve } from './reachRig.js';

/** 幻風・莉絲各組動作共用的姿勢與工具：雙手各一把匕首，重心在腳尖。欄位說明見 reachRig.js */
const flip = ([x, y, z]) => [-x, y, z];
const flipTurn = ([x, y, z]) => [x, -y, -z];
const flipFoot = ([x, z, yaw, heel, lift]) => [-x, z, -yaw, heel, lift];

/** 左右對調：只設計右手那一邊的動作，左手的由這裡產生 */
export const mirror = (p) => ({
  ...p, at: flip(p.at), hips: flipTurn(p.hips), spine: flipTurn(p.spine), chest: flipTurn(p.chest), look: [p.look[0], -p.look[1]], spin: [-p.spin[0]],
  hand: flip(p.handL), blade: flip(p.bladeL), edge: flip(p.edgeL), elbow: flip(p.elbowL), handL: flip(p.hand), bladeL: flip(p.blade), edgeL: flip(p.edge), elbowL: flip(p.elbow),
  footL: flipFoot(p.footR), footR: flipFoot(p.footL),
});
/** 整段左右對調；last：最後一定要回到的姿勢（備戰姿勢不對稱，不能跟著鏡射） */
export const mirrorKeys = (keys, last) => keys.map(([t, p], i) => [t, last && i === keys.length - 1 ? pose(last, { spin: [-p.spin[0]] }) : mirror(p)]);

/** 阿爾的姿勢（左手用角度）→ 左手也用位置指定，才能和雙匕首的動作接在一起 */
export function toDual(p, change = {}) {
  const { rotation: r } = solve(p);
  const chest = r.hips.clone().multiply(r.spine).multiply(r.chest);
  const upper = chest.clone().multiply(r.armL);
  const lower = upper.clone().multiply(r.foreL);
  const hand = lower.clone().multiply(r.handL);
  const at = (q, v) => new THREE.Vector3(...v).applyQuaternion(q).toArray();
  const wrist = at(upper, [0.02, -0.23, 0]).map((v, i) => v + at(lower, [0.01, -0.22, 0])[i]);
  return pose(p, { handL: wrist, bladeL: at(hand, [0.25, 0.1, 1]), edgeL: [0, 1, 0.2], elbowL: [0.45, -0.4, -1], ...change });
}
/** 備戰：站直、重心輕，前後腳只錯開一點，左手匕首護在胸前，右手匕首壓低在身側 */
export const GUARD = Object.freeze({
  at: [0.01, -0.014, 0], hips: [0.03, -0.42, 0.02], spine: [0.03, -0.06, 0], chest: [0.03, -0.04, 0], look: [0.03, 0.04],
  hand: [-0.15, -0.29, 0.1], blade: [-0.42, -0.12, 0.9], edge: [0, 1, 0.3], elbow: [-0.55, 0.1, -1],
  handL: [-0.02, -0.19, 0.27], bladeL: [-0.5, 0.34, 0.8], edgeL: [0, 1, 0.1], elbowL: [0.5, -0.9, -0.3],
  left: [0, 0, 0, 0], grab: [0], footL: foot(0.09, 0.13, 0.08, 0.02), footR: foot(-0.11, -0.13, -0.65, 0.2), spin: [0],
});

const aim = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
/** 右手匕首揮到水平方向 a（0 為正前、正值向左）、仰角 e 的一刻；另一手收在身側。way：1 由右向左、-1 由左向右 */
export function cut(a, e, way, { lag = 0.2, sink = 0.28, extend = 0.96, body = 0.5, lean = 0.15, drop = -0.06, off, ...rest } = {}) {
  const turned = a * body;
  return pose(GUARD, {
    at: [way * Math.sin(a) * -0.02, drop, 0.05], hips: [lean, turned * 0.5, way * 0.05], spine: [0.07, turned * 0.3, way * 0.05], chest: [0.05, turned * 0.5, -way * 0.03], look: [0.02, a * 0.08],
    hand: aim(a + lag * way, e * 0.85 - sink).map((v) => v * ARM * extend), blade: aim(a, e), edge: [-way * Math.cos(a), 0.3, way * Math.sin(a)], elbow: [-0.35, -1, -0.15],
    ...(off ?? TUCK), ...rest,
  });
}
/** 另一手：縮在胸側蓄勢／往身後甩開平衡 */
export const TUCK = Object.freeze({ handL: [0.07, -0.25, 0.13], bladeL: [-0.25, 0.25, 0.95], edgeL: [0, 1, 0], elbowL: [0.6, -0.2, -1] });
export const TRAIL = Object.freeze({ handL: [0.19, -0.27, -0.2], bladeL: [0.75, -0.1, -0.5], edgeL: [0, 1, 0.2], elbowL: [0.5, 0.3, -0.9] });

/** 雙匕首齊刺：收在腰兩側 → 整個人貼地送出去 */
export const COILED = pose(GUARD, {
  at: [0, -0.11, -0.08], hips: [0.22, -0.1, 0], spine: [0.14, -0.05, 0], chest: [0.1, -0.05, 0], look: [-0.06, 0],
  hand: [-0.1, -0.2, -0.14], blade: [0.12, 0.02, 1], elbow: [-0.5, 0.3, -1], handL: [0.1, -0.2, -0.14], bladeL: [-0.12, 0.02, 1], elbowL: [0.5, 0.3, -1],
  footL: foot(0.12, 0.14, 0.1, 0.2), footR: foot(-0.14, -0.16, -0.4, 0.5),
});
export const FANGS = pose(GUARD, {
  at: [0, -0.15, 0.13], hips: [0.36, 0.1, 0], spine: [0.1, 0.04, 0], chest: [-0.06, 0.06, 0], look: [-0.04, 0],
  hand: [0.1, -0.04, 0.42], blade: [0.14, 0.03, 1], elbow: [-0.7, -0.8, 0], handL: [-0.08, -0.12, 0.41], bladeL: [-0.14, 0.05, 1], elbowL: [0.7, -0.8, 0],
  footL: foot(0.12, 0.42, 0.02), footR: foot(-0.13, -0.36, -0.2, 0.9),
});
/** 雙臂交叉在胸前 */
export const CROSSED = pose(GUARD, {
  at: [0, -0.055, 0], hips: [0.12, 0, 0], spine: [0.14, 0, 0], chest: [0.12, 0, 0], look: [0.05, 0],
  hand: [0.16, -0.12, 0.25], blade: [0.72, 0.6, 0.35], edge: [0, 0, -1], elbow: [-0.9, -0.5, 0.2], handL: [-0.16, -0.15, 0.29], bladeL: [-0.72, 0.6, 0.35], edgeL: [0, 0, -1], elbowL: [0.9, -0.5, 0.2],
  footL: foot(0.12, 0.14, 0.15, 0.2), footR: foot(-0.13, -0.12, -0.3, 0.45),
});
/** 雙臂往外甩開 */
export const OPEN = pose(GUARD, {
  at: [0, -0.04, 0.03], hips: [0.02, 0, 0], spine: [-0.06, 0, 0], chest: [-0.14, 0, 0], look: [-0.06, 0],
  hand: [-0.38, -0.16, 0.12], blade: [-0.85, 0.05, 0.5], edge: [0, 1, 0.2], elbow: [-0.3, -1, -0.4], handL: [0.38, -0.16, 0.12], bladeL: [0.85, 0.05, 0.5], edgeL: [0, 1, 0.2], elbowL: [0.3, -1, -0.4],
  footL: foot(0.13, 0.26, 0.1, 0.1), footR: foot(-0.14, -0.22, -0.4, 0.5),
});
export { RAD, foot, pose };
