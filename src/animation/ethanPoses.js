import { foot, pose } from './alderPoses.js';
import { bowPose } from './bowRig.js';

/** 雷羽・伊森各組動作共用的姿勢：側身站直、重心略後，弓不重所以不蹲。欄位說明見 reachRig.js 與 bowRig.js */
const STAND = {
  at: [0, -0.02, -0.01], hips: [0, -0.44, 0], spine: [0, -0.06, 0], chest: [-0.02, -0.08, 0], look: [0.02, 0.02], left: [0, 0, 0, 0], grab: [0], spin: [0], hold: [0], arrow: [0],
  elbow: [-0.7, -0.5, -0.7], elbowL: [0.6, -0.7, -0.4], footL: foot(0.085, 0.13, 0.02), footR: foot(-0.1, -0.13, -0.85),
};
/** 備戰：弓斜橫在身前、箭已搭上弦、指向左前方的地面 */
export const GUARD = Object.freeze(bowPose(STAND, { grip: [0.13, 1.0, 0.33], aim: [0.28, -0.62, 0.73], up: [-0.75, 0.35, 0.56], pull: 0, fingers: [0.75, -0.3, 0.6], thumb: [-0.3, 0.9, 0.4], arrow: [1] }));

/** 側身拉滿：左肩朝前，弦拉到下顎旁，箭與兩肩成一直線 */
const LINE = -0.078; // 箭通過臉的右側
export const draw = (change = {}) => {
  const { tip = 0, cant = 0.12, pull = 0.33, high = 1.395, reach = 0.575, line = LINE, turned = 1, ...rest } = change;
  const aim = [0, Math.sin(tip), Math.cos(tip)];
  return bowPose(STAND, {
    at: [0, -0.03, -0.02], hips: [0, -0.72 * turned, 0], spine: [-0.02, -0.18 * turned, 0], chest: [-0.03, -0.25 * turned, 0], look: [-tip * 0.5, 0], elbow: [-0.6, 0.3, -0.8], elbowL: [0.7, -0.7, 0],
    footL: foot(0.07, 0.2, -0.25), footR: foot(-0.09, -0.19, -1.1, 0.05), arrow: [1], grip: [line, high + Math.sin(tip) * (reach - 0.05), 0.05 + Math.cos(tip) * (reach - 0.05)], aim, up: [-Math.sin(cant), Math.cos(cant) * Math.cos(tip), -Math.sin(tip) * Math.cos(cant)], pull, ...rest,
  });
};
/** 剛放箭：右手順著弦的方向往後彈開，弓往前送 */
export const loose = (from, change = {}) => {
  const p = bowPose(from, { hand: [-0.17, 0.05, -0.16], blade: [-0.2, 0.95, 0.2], edge: [0, 0.2, 1], elbow: [-0.7, 0, -0.7], hold: [0], arrow: [0], ...change });
  return change.blade ? p : pose(p, { palm: from.palm }); // 手腕維持拉弓時的方向，只有手臂彈開
};

/** 走路、跑步時弓提在身側，弓身順著前進的方向 */
export const CARRY = { aim: [0.36, -0.93, 0.05], up: [0.04, 0.16, 0.98] };
export { foot, pose, bowPose };
