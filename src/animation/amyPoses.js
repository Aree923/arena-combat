import { foot, pose } from './alderPoses.js';
import { gunPose } from './gunRig.js';

/** 雨星・艾米各組動作共用的姿勢：手槍輕，站直、膝蓋放鬆，正面對著目標。欄位說明見 reachRig.js 與 gunRig.js */
const EASY = { handL: [0.13, -0.38, 0.06], bladeL: [-0.1, 0.1, 1], edgeL: [0, 1, 0.3], elbowL: [0.5, -0.2, -1] }; // 左手自然垂在身側，微微張開
const STAND = {
  at: [0.01, -0.005, 0], hips: [0, -0.16, 0.015], spine: [0, -0.03, 0], chest: [-0.02, -0.03, 0], look: [0.02, 0.02], left: [0, 0, 0, 0], grab: [0], spin: [0],
  ...EASY, elbow: [-0.7, -0.6, -0.6], top: [0, 1, 0], both: false, footL: foot(0.085, 0.07, 0.14), footR: foot(-0.09, -0.07, -0.35),
};
/** 備戰：槍提在腰前，槍口朝前下方，左手虛扶在旁邊 */
export const GUARD = Object.freeze(gunPose(STAND, { grip: [-0.12, 1.02, 0.3], aim: [0.16, -0.36, 0.92], top: [0.1, 0.9, 0.35], handL: [0.05, -0.3, 0.17], bladeL: [-0.45, 0.3, 0.85], elbowL: [0.7, -0.5, -0.8] }));

/** 雙手平舉，準星對著正前方。tip 槍口上揚、cant 槍身側傾、push 手臂伸出多少、high 握把高度 */
export const aimed = ({ tip = 0, cant = 0, push = 0.43, high = 1.27, line = -0.035, ...rest } = {}) => gunPose(STAND, {
  at: [0, -0.014, 0.02], hips: [0.03, -0.1, 0], spine: [0.02, -0.02, 0], chest: [0.01, 0, 0], look: [0.03 - tip * 0.3, 0], elbow: [-0.75, -0.9, 0], both: true,
  footL: foot(0.095, 0.13, 0.1), footR: foot(-0.1, -0.12, -0.4, 0.06), grip: [line, high + Math.sin(tip) * 0.12, push], aim: [0, Math.sin(tip), Math.cos(tip)], top: [Math.sin(cant), Math.cos(cant) * Math.cos(tip), -Math.sin(tip)], ...rest,
});
/** 單手側身：右肩往前送，左手往後張開保持平衡 */
export const reach = (change = {}) => aimed({
  both: false, push: 0.5, high: 1.29, line: -0.07, at: [-0.01, -0.02, 0.03], hips: [0.04, 0.42, 0], spine: [0.02, 0.1, 0], chest: [0, 0.16, 0], elbow: [-0.8, -0.7, 0], handL: [0.25, -0.2, -0.17], bladeL: [0.4, 0.5, 0.7], elbowL: [0.5, -0.3, -0.9],
  footR: foot(-0.07, 0.17, -0.1), footL: foot(0.09, -0.16, 0.6, 0.15), ...change,
});
/** 後座：槍往後頂、槍口上跳；k 為力道 */
export const kick = (p, k = 1) => gunPose(p, {
  grip: [p.grip[0], p.grip[1] + 0.022 * k, p.grip[2] - 0.045 * k], aim: [p.aim[0], p.aim[1] + 0.3 * k, p.aim[2]], top: [p.top[0], p.top[1], p.top[2] - 0.3 * k],
  at: [p.at[0], p.at[1], p.at[2] - 0.012 * k], chest: [p.chest[0] - 0.035 * k, p.chest[1], p.chest[2]], look: [p.look[0] + 0.02 * k, p.look[1]],
});
export { foot, gunPose, pose };
