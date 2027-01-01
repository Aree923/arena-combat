import { RAD, TAU, foot, pose } from './alderPoses.js';
import { SPAN, axePose } from './axeRig.js';

export { RAD, TAU, axePose, foot, pose };

/** 戰歌・蕾雅各組動作共用的姿勢。戰斧很重：雙腳站開、重心低，身體先轉、斧頭後到。欄位說明見 reachRig.js 與 axeRig.js */
const BASE = { look: [0.02, 0], left: [0.3, 0.3, 0.3, 0.7], grab: [1], span: [SPAN], pole: [0.9, -0.42, 0.1], spin: [0], elbow: [-0.7, -0.7, -0.5] };

/** 備戰：側身站穩，雙手把斧頭斜舉在身前 */
export const READY = Object.freeze(axePose(BASE, {
  at: [0, -0.07, -0.01], hips: [0.07, -0.42, 0.01], spine: [0.04, -0.1, 0], chest: [0.02, -0.1, 0], look: [0.03, 0.03],
  grip: [-0.1, 1.02, 0.25], aim: [-0.46, 0.76, 0.46], cut: [-0.1, -0.3, 1],
  footL: foot(0.15, 0.22, 0.12), footR: foot(-0.17, -0.22, -0.8, 0.04),
}));

/** 水平方向 a（0 為正前、正值向左）、仰角 e 的單位方向 */
export const aimAt = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];

/**
 * 橫掃途中的一刻。a：斧頭相對於身體正前方的方向；way：1 由右向左、-1 由左向右；spin：整個人（連腳）已經轉了多少，斧頭實際朝向 a + spin
 * lead：身體領先斧頭多少；off：斧柄偏向揮去的那一側多少，柄尾才會從身側通過；r：手離身體多遠；h：手的高度
 */
export function sweep(a, e, way, { lead = 0.35, twist = 0.66, off = 0.09, r = 0.28, h = 1.1, lean = 0.2, drop = -0.16, spin = 0, ...rest } = {}) {
  const b = Math.max(-1.25, Math.min(1.25, a * twist + lead * way));
  const [s, c] = [Math.sin(a), Math.cos(a)];
  return axePose(BASE, {
    at: [0.02 * b, drop, 0.03], hips: [lean, b * 0.42, way * 0.04], spine: [0.07, b * 0.22, 0], chest: [0.05, b * 0.36, 0], look: [0.03, Math.max(-0.5, Math.min(0.5, a * 0.15))],
    grip: [way * c * off + s * r, h, -way * s * off + c * r], aim: aimAt(a, e), cut: [way * c, -0.12, -way * s], elbow: [-0.6, -0.9, -0.35], pole: [0.95, -0.28, 0.16], spin: [spin], ...rest,
  });
}

/** 斧頭在身體正前方的垂直面上。b 為斧柄的角度（90 度為正上方、大於 90 度往背後倒） */
export const chop = (b, change) => axePose(BASE, { hips: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], look: [0.1, 0], aim: [0, Math.sin(b), Math.cos(b)], cut: [0, -Math.cos(b), Math.sin(b)], elbow: [-0.9, -0.3, 0.1], ...change });

/** 扛在右肩：單手握柄，斧頭在肩後 */
export const CARRY = Object.freeze({ grip: [-0.2, 1.12, 0.24], aim: [-0.14, 0.76, -0.64], cut: [-0.1, -0.64, -0.76], elbow: [-0.5, -1, -0.1], grab: [0] });
/** 斧頭從左側收回右側時經過的姿勢：立在身體正前方 */
export const UPRIGHT = Object.freeze(axePose(READY, { at: [0, -0.1, 0], hips: [0.1, -0.1, 0], spine: [0.05, 0, 0], chest: [0.03, 0, 0], grip: [-0.03, 1.0, 0.3], aim: [0.12, 0.88, 0.45], cut: [0.1, -0.45, 0.9] }));
