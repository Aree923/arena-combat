import { foot, pose } from './alderPoses.js';
import { bowPose } from './bowRig.js';

/** 鳳羽・菲爾各組動作共用的姿勢：端正溫柔，像站在神社前的巫女。弓很輕，完全不蹲。欄位說明見 reachRig.js 與 bowRig.js */
const STAND = {
  at: [0, -0.012, 0], hips: [0, -0.26, 0], spine: [-0.02, -0.03, 0], chest: [-0.04, -0.03, 0], look: [0.01, 0.01], left: [0, 0, 0, 0], grab: [0], spin: [0], hold: [0], arrow: [0],
  elbow: [-0.8, -0.35, -0.5], elbowL: [0.8, -0.4, -0.3], footL: foot(0.06, 0.09, 0.06), footR: foot(-0.07, -0.08, -0.5),
};
/** 右手空著、手心朝外微張 */
export const OPEN_HAND = { hand: [-0.2, -0.36, 0.1], blade: [-0.35, -0.35, 0.87], edge: [0, 1, 0.3], hold: [0], arrow: [0] };
/** 備戰：重心放在右腳，左腳放鬆往前點；右臂自然垂下，弓輕輕提在身側。肩與髖反向微斜 */
export const GUARD = Object.freeze(bowPose(STAND, {
  at: [-0.042, -0.016, 0], hips: [-0.01, -0.3, -0.07], spine: [-0.02, 0.03, 0.055], chest: [-0.04, 0.03, 0.05], look: [0.02, 0.08],
  hand: [-0.09, -0.44, 0.02], blade: [-0.35, -0.95, 0.75], edge: [0, 1, 0.3], hold: [0], arrow: [0], elbow: [-0.55, 0, -1], elbowL: [0.6, -0.1, -0.9],
  footL: foot(0.11, 0.13, 0.35, 0.12), footR: foot(-0.06, -0.05, -0.35), grip: [0.285, 0.85, 0.07], aim: [0.5, -0.42, 0.75], up: [-0.04, 0.87, 0.5],
}));

/** 側身拉滿：比伊森站得更直、兩腳更近，拉弦的手肘抬得高 */
export const draw = (change = {}) => {
  const { tip = 0, cant = -0.1, pull = 0.33, high = 1.4, reach = 0.575, line = -0.078, turned = 1, ...rest } = change;
  const aim = [0, Math.sin(tip), Math.cos(tip)];
  return bowPose(STAND, {
    at: [0, -0.016, -0.015], hips: [0, -0.7 * turned, 0], spine: [-0.03, -0.18 * turned, 0], chest: [-0.05, -0.25 * turned, 0], look: [-tip * 0.5, 0], elbow: [-0.6, 0.5, -0.8], elbowL: [0.7, -0.7, 0],
    footL: foot(0.05, 0.15, -0.2), footR: foot(-0.07, -0.14, -1.1, 0.05), arrow: [1], grip: [line, high + Math.sin(tip) * (reach - 0.05), 0.05 + Math.cos(tip) * (reach - 0.05)], aim, up: [-Math.sin(cant), Math.cos(cant) * Math.cos(tip), -Math.sin(tip) * Math.cos(cant)], pull, ...rest,
  });
};
/** 剛放箭：右手順著弦往後彈開，再像展翅一樣往外張 */
export const loose = (from, change = {}) => {
  const p = bowPose(from, { hand: [-0.2, 0.06, -0.16], blade: [-0.3, 0.9, 0.2], edge: [0, 0.2, 1], elbow: [-0.7, 0.1, -0.7], hold: [0], arrow: [0], ...change });
  return change.blade ? p : pose(p, { palm: from.palm });
};
/** 走路、跑步時弓直立提在身側 */
export const CARRY = { aim: [0.36, -0.55, 0.75], up: [0.26, 0.82, 0.5] };
export { foot, pose, bowPose };
