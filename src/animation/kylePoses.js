import { RAD, foot, pose } from './alderPoses.js';
import { ARM } from './reachRig.js';

/**
 * 嵐刃・凱爾各組動作共用的姿勢與工具。欄位說明見 reachRig.js。
 * 他的重心比阿爾高、腳步比較窄，像隨時要起跑：膝蓋微彎、劍尖朝前上方，不把劍壓低
 */
export const READY = Object.freeze({
  at: [0, -0.055, 0.01], hips: [0.07, -0.36, 0.01], spine: [0.04, -0.08, 0], chest: [0.02, -0.1, 0], look: [0.0, 0.03],
  hand: [-0.07, -0.335, 0.19], blade: [-0.16, 0.36, 0.92], edge: [0, 1, 0.1], elbow: [-0.5, -0.4, -1],
  left: [0.02, 0.24, 0.18, 0.5], grab: [0],
  footL: foot(0.095, 0.2, 0.05), footR: foot(-0.115, -0.17, -0.6, 0.22), spin: [0],
});

/** 水平方向 a（0 為正前、正值向左）、仰角 e 的單位方向 */
export const aim = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];

/** 左手 [往前擺、往外張、往內收、手肘彎曲] */
export const TUCK = [0.55, 0.16, 0.4, 1.15];
export const OPEN = [-0.75, 0.55, 0.05, 0.25];

/**
 * 橫斬途中的一刻。a、e：劍的方向與仰角；way：1 由右向左、-1 由左向右
 * lag：劍落後手臂多少角度；sink：手臂比劍低多少；extend：手臂伸直的程度；body：身體跟著轉幾成
 */
export function slash(a, e, way, { lag = 0.25, sink = 0.35, extend = 0.96, body = 0.6, lean = 0.16, drop = -0.12, ...rest } = {}) {
  const turn = a * body;
  return pose(READY, {
    at: [way * Math.sin(a) * -0.02, drop, 0.05], hips: [lean, turn * 0.5, way * 0.05], spine: [0.05, turn * 0.25, way * 0.05], chest: [0.02, turn * 0.45, -way * 0.03], look: [0, a * 0.08],
    hand: aim(a + lag * way, e * 0.8 - sink).map((v) => v * ARM * extend), blade: aim(a, e),
    edge: [-way * Math.cos(a), 0.3, way * Math.sin(a)], elbow: [-0.35, -1, -0.15], left: OPEN, ...rest,
  });
}

/** 劍在正前方的垂直面上。b 為劍在垂直面上的角度（90° 為正上方），斜一點點才有刀法的味道 */
export const cleave = (b, change) => pose(READY, {
  blade: [0.1 * Math.sin(b), Math.sin(b), Math.cos(b)], edge: [0, Math.cos(b), -Math.sin(b)], elbow: [-0.9, -0.2, 0.1], look: [0.06, 0], hips: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], ...change,
});

/** 收劍到腰後，像短跑選手蹲在起跑線上 */
export const SET = pose(READY, {
  at: [0, -0.2, -0.07], hips: [0.34, -0.55, 0], spine: [0.1, -0.14, 0], chest: [0.04, -0.2, 0], look: [-0.04, 0],
  hand: [-0.1, -0.24, -0.16], blade: [0.06, 0.05, 1], edge: [0, 1, 0], elbow: [-0.3, 0.2, -1],
  left: [1.0, 0.1, 0.2, 0.5], footL: foot(0.11, 0.17, 0.05), footR: foot(-0.13, -0.24, -0.25, 0.6),
});
/** 弓步直刺：後腿蹬直、左手往後甩開，全身成一條線 */
export const PIERCE = pose(READY, {
  at: [0, -0.24, 0.16], hips: [0.44, 0.5, 0], spine: [0.06, 0.2, 0], chest: [-0.08, 0.34, 0], look: [-0.02, 0],
  hand: [0.05, -0.03, 0.442], blade: [0.03, 0.02, 1], edge: [0, 1, 0], elbow: [-0.4, -1, 0],
  left: [-1.25, 0.35, 0, 0.08], footR: foot(-0.09, 0.5, -0.05), footL: foot(0.12, -0.46, 0.35, 0.75),
});
export { RAD };
