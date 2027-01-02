import { foot, pose } from './alderPoses.js';
import { ARM } from './reachRig.js';

/**
 * 白銀・艾莉絲各組動作共用的姿勢與工具。欄位說明見 reachRig.js。
 * 軍人的站姿加上書法家的運筆：上身永遠挺直，劍尖走圓弧、一筆接一筆，力量來自轉腰。
 * 平常兩手自然垂下；出劍時左手握拳收在左腰，是軍刀術的老規矩。
 * 每個動作的關節角度由 art/alice/joints.js 檢查，超出真人範圍測試就會失敗
 */
/** 左手 [往前擺、往外張、往內收、手肘彎曲]：叉腰、起手、揮開 */
export const HIP = [-0.42, 0.74, 1.05, 1.62];
export const OPEN = [-0.55, 0.5, 0.1, 0.3];

/** 手臂垂下來的方向。swing：往前擺的角度，out：往外張 */
const ray = (swing, out) => { const n = Math.hypot(1, out); return [-out / n, -Math.cos(swing) / n, Math.sin(swing) / n]; };
/** 右臂自然垂著提劍。bend：手肘彎多少，tip：劍尖比前臂往前抬多少（負數往後拖），out：劍往外張 */
export function hang(swing, bend, tip, out = 0.14, arm = 0.14) {
  const u = ray(swing, arm), f = ray(swing + bend, arm * 0.8);
  return { hand: u.map((v, i) => v * 0.231 + f[i] * 0.219), elbow: [-0.35, 0, -1], blade: ray(swing + bend + tip, out), edge: [0, 0.2, 1] };
}

/** 備戰：腳跟靠近、站得筆直，劍尖朝前下方輕輕提著 */
export const READY = Object.freeze({
  at: [0, -0.02, 0], hips: [0, -0.3, 0], spine: [-0.02, -0.03, 0], chest: [-0.03, -0.04, 0], look: [0.02, 0.02],
  ...hang(0.0, 0.2, 0.62, 0.2), left: [0.0, 0.12, 0.08, 0.2], grab: [0],
  footL: foot(0.085, 0.1, 0.12), footR: foot(-0.095, -0.07, -0.6), spin: [0],
});
export const held = (change) => pose(READY, change);

/** 水平方向 a（0 為正前、正值向左）、仰角 e 的單位方向 */
export const aim = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];

/**
 * 橫斬途中的一刻，像用整條手臂運筆。a、e：劍的方向與仰角；way：1 由右向左、-1 由左向右
 * lag：劍尖落後手臂多少；sink：手比劍低多少；extend：手臂伸直幾成；body：身體跟著轉幾成
 */
export function slash(a, e, way, { lag = 0.3, sink = 0.45, extend = 0.95, body = 0.6, lean = 0.12, drop = -0.13, ...rest } = {}) {
  const turn = a * body;
  return held({
    at: [way * Math.sin(a) * -0.02, drop, 0.05], hips: [lean, turn * 0.5, way * 0.03], spine: [0.03, turn * 0.25, way * 0.03], chest: [0, turn * 0.45, -way * 0.02], look: [0.01, a * 0.06],
    hand: aim(a + lag * way, e * 0.7 - sink).map((v) => v * ARM * extend), blade: aim(a, e), edge: [0.5 * -way * Math.cos(a), 1, 0.5 * way * Math.sin(a)], elbow: [-0.45, -1, -0.1], left: HIP, ...rest,
  });
}

/** 弓步直刺：收劍到右腰，再把整條手臂送直，劍與前臂成一直線 */
export const COIL = held({
  at: [0, -0.1, -0.07], hips: [0.05, -0.8, 0], spine: [0.02, -0.14, 0], chest: [0, -0.18, 0], look: [0.02, 0],
  hand: [-0.1, -0.2, 0.06], blade: [0.12, 0.1, 1], edge: [0, 1, 0], elbow: [-0.3, -0.2, -1], left: HIP, footL: foot(0.1, 0.1, 0.2), footR: foot(-0.12, 0.04, -0.5, 0.1, 0.06),
});
export const LUNGE = held({
  at: [0, -0.26, 0.14], hips: [0.16, 0.5, 0], spine: [0.06, 0.16, 0], chest: [0.02, 0.28, 0], look: [-0.02, 0],
  hand: [0.06, -0.13, 0.42], blade: [0.03, 0.06, 1], edge: [0, 1, 0], elbow: [-0.5, -1, 0], left: [-0.95, 0.34, 0, 0.12], footR: foot(-0.09, 0.54, -0.03), footL: foot(0.12, -0.42, 0.7, 0.25),
});
/** 收劍途中：劍尖壓低，從身體前面繞回右側 */
export const PASS = slash(-0.55, -0.55, -1, { lag: 0.1, sink: 0.55, body: 0.4, lean: 0.05, drop: -0.06, left: [-0.1, 0.35, 0.3, 0.7], footL: foot(0.1, 0.18, 0.1), footR: foot(-0.11, -0.14, -0.6, 0.15) });
/** 從右側提到左腰的途中：手先抬到身前，劍尖才不會翻面 */
export const DRAW = held({ at: [0, -0.05, 0.01], hips: [0.02, -0.1, 0], hand: [-0.04, -0.33, 0.19], blade: [0.3, -0.2, 0.93], edge: [0, 1, 0.3], left: [-0.2, 0.4, 0.5, 0.9] });
