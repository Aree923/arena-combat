import { foot, pose } from './alderPoses.js';

/**
 * 嵐刃・凱爾各組動作共用的姿勢與工具。欄位說明見 reachRig.js。
 * 他永遠反手握劍：刀身從小指那一側伸出去，平常順著前臂拖在身後。
 * 反手揮劍靠的是身體：前臂橫在胸前、手肘帶頭，轉腰把劍甩出去，手臂幾乎不伸直。
 * 反手時劍從前臂的側面或後面出去，真人沒辦法讓劍尖和前臂指同一邊，所以姿勢先決定上臂與前臂的方向（arm），再放劍；
 * 每個動作的關節角度由 art/kyle/joints.js 檢查，超出真人範圍測試就會失敗。
 * 重心高、腳步窄，像隨時要起跑
 */
export const RAD = Math.PI / 180;

/** 這裡的 blade 寫的是劍尖真正的方向；骨骼的手掌朝向相反（反手），所以存的時候反過來 */
export const held = (base, change) => pose(base, change.blade ? { ...change, blade: change.blade.map((v) => -v) } : change);

export const READY = Object.freeze(held({}, {
  at: [0, -0.06, 0.01], hips: [0.08, -0.42, 0.01], spine: [0.05, -0.1, 0], chest: [0.03, -0.12, 0], look: [0.0, 0.03],
  hand: [-0.1, -0.33, 0.14], blade: [-0.42, -0.3, -0.86], edge: [0, 1, 0.1], elbow: [-0.6, -0.1, -1],
  left: [0.72, 0.16, 0.28, 1.0], grab: [0], gap: [-0.1],
  footL: foot(0.095, 0.21, 0.05), footR: foot(-0.115, -0.18, -0.65, 0.22), spin: [0],
}));

/** 水平方向 a（0 為正前、正值向左）、仰角 e 的單位方向 */
export const aim = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
/** 跟著上半身一起轉 a 之後的位置或方向 */
export const around = ([x, y, z], a) => [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)];

/** 右臂：上臂與前臂各自指向哪裡（[水平角, 仰角]），換算成手的位置與手肘朝向。yaw：跟著上半身轉多少 */
const [UPPER, FORE] = [0.231, 0.22];
export function arm(upper, fore, yaw = 0) {
  const u = aim(upper[0] + yaw, upper[1]), f = aim(fore[0] + yaw, fore[1]);
  return { hand: u.map((v, i) => v * UPPER + f[i] * FORE), elbow: u.map((v, i) => v - f[i] * 0.3) };
}

/** 左手 [往前擺、往外張、往內收、手肘彎曲] */
export const TUCK = [0.55, 0.16, 0.4, 1.15];
export const OPEN = [-0.75, 0.55, 0.05, 0.25];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/**
 * 反手橫斬途中的一刻，像一記平勾拳：手心朝下、前臂橫在胸前，劍從小指側伸出去，身體一轉就掃過去。
 * a、e：劍的方向與仰角；way：1 由右向左、-1 由左向右；lag：劍落後拳頭多少；sink：手肘抬高或放低；body：身體跟著轉幾成；fold：前臂比劍多轉多少
 */
export function slash(a, e, way, { lag = 0, sink = 0, body = 0.62, lean = 0.16, drop = -0.12, fold = 1.8, ...rest } = {}) {
  const turn = a * body, yaw = turn * 1.2;
  const across = clamp(a - yaw + fold + lag * way * 0.5, 0.75, 1.62); // 前臂相對於胸口的方向：越大越往左肩收
  return held(READY, {
    at: [way * Math.sin(a) * -0.02, drop, 0.05], hips: [lean, turn * 0.5, way * 0.05], spine: [0.05, turn * 0.25, way * 0.05], chest: [0.02, turn * 0.45, -way * 0.03], look: [0, a * 0.08],
    ...arm([-0.97 + across * 0.6, -0.5 + across * 0.24 + sink], [across, -e * 0.55 + 0.12], yaw), blade: aim(a, e), edge: [0, 1, 0], left: OPEN, ...rest,
  });
}

/**
 * 雙手往下刺，像把木樁釘進地裡：兩手一上一下握住柄，劍尖永遠在拳頭的下方或前方。
 * u：上臂的仰角，f：前臂的仰角，b：劍尖的仰角；都在正前方的垂直面上
 */
export const cleave = (u, f, b, change) => held(READY, {
  ...arm([0.1, u], [0.42, f]), blade: [0.04, Math.sin(b), Math.cos(b)], edge: [0, 1, 0], look: [0.06, 0], hips: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], grab: [1], ...change,
});

/** 收在右腰後，像短跑選手蹲在起跑線上 */
export const SET = held(READY, {
  at: [0, -0.2, -0.07], hips: [0.34, -0.55, 0], spine: [0.1, -0.14, 0], chest: [0.04, -0.2, 0], look: [-0.04, 0],
  ...arm([-2.5, -0.85], [0.1, -0.5]), blade: [-0.5, -0.05, -0.86],
  left: [1.1, 0.1, 0.25, 0.5], footL: foot(0.11, 0.17, 0.05), footR: foot(-0.13, -0.24, -0.25, 0.6),
});
/** 勾刺的起手：手肘抬到肩膀旁邊，拳頭在耳朵旁，劍尖朝右前方 */
export const COCK = held(READY, {
  at: [0, -0.16, -0.05], hips: [0.16, -0.62, 0], spine: [0.04, -0.2, 0], chest: [0.0, -0.3, 0], look: [-0.02, 0],
  ...arm([-1.75, 0.1], [-0.2, 0.75]), blade: aim(-1.0, -0.5),
  left: [1.25, 0.1, 0.3, 0.5], footL: foot(0.11, 0.22, 0.05), footR: foot(-0.13, -0.2, -0.45, 0.4),
});
/** 勾刺：右腳跨一大步，整個人轉過去，從右上方往內、往下刺進去，像鉤拳打到底 */
export const HOOK = slash(0.12, -0.3, 1, { body: 2.6, lean: 0.34, drop: -0.24, fold: 1.62, sink: 0.3, left: [-0.55, 0.5, 0.1, 0.6], footR: foot(-0.09, 0.5, -0.05), footL: foot(0.12, -0.46, 0.5, 0.75) });
/** 劍在左邊和收在右後方之間的過渡：刀尖壓低，從身體前面繞過去，不會穿過自己 */
export const PASS = slash(-0.75, -0.42, -1, { sink: -0.25, body: 0.4, lean: 0.1, drop: -0.09, left: [0.45, 0.3, 0.25, 0.85], footL: foot(0.1, 0.23, 0.05), footR: foot(-0.12, -0.2, -0.6, 0.25) });
