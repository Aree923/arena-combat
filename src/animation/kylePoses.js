import { foot, pose } from './alderPoses.js';

/**
 * 嵐刃・凱爾各組動作共用的姿勢與工具。欄位說明見 reachRig.js。
 * 他永遠反手握劍：刀身從小指那一側伸出去，平常順著前臂拖在身後。
 * 反手揮劍靠的是身體：前臂橫在胸前、手肘帶頭，轉腰把劍甩出去，手臂幾乎不伸直。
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

/** 左手 [往前擺、往外張、往內收、手肘彎曲] */
export const TUCK = [0.55, 0.16, 0.4, 1.15];
export const OPEN = [-0.75, 0.55, 0.05, 0.25];

/**
 * 反手橫斬途中的一刻。a、e：劍的方向與仰角；way：1 由右向左、-1 由左向右
 * lag：劍落後手臂多少角度；sink：手的高度；reach：手離胸口多遠；body：身體跟著轉幾成
 */
export function slash(a, e, way, { lag = 0, sink = -0.1, reach = 0.35, body = 0.62, lean = 0.16, drop = -0.12, ...rest } = {}) {
  const turn = a * body, whole = turn * 1.2 + lag * way;
  return held(READY, {
    at: [way * Math.sin(a) * -0.02, drop, 0.05], hips: [lean, turn * 0.5, way * 0.05], spine: [0.05, turn * 0.25, way * 0.05], chest: [0.02, turn * 0.45, -way * 0.03], look: [0, a * 0.08],
    hand: around([0.1, sink, reach], whole), blade: aim(a, e), edge: [0, 1, 0], elbow: around([-1, -0.35, 0.25], whole), left: OPEN, ...rest,
  });
}

/** 由上往下刺。b 為劍在正前方垂直面上的角度（90° 為正上方）；兩手一起壓，左掌頂著柄尾 */
export const cleave = (b, change) => held(READY, {
  blade: [0.04, Math.sin(b), Math.cos(b)], edge: [0, 1, 0], elbow: [-1, -0.3, 0.4], look: [0.06, 0], hips: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], grab: [1], ...change,
});

/** 收在右腰後，像短跑選手蹲在起跑線上 */
export const SET = held(READY, {
  at: [0, -0.2, -0.07], hips: [0.34, -0.55, 0], spine: [0.1, -0.14, 0], chest: [0.04, -0.2, 0], look: [-0.04, 0],
  hand: [-0.16, -0.26, -0.04], blade: [-0.55, 0.05, -0.83], elbow: [-0.6, 0.1, -1],
  left: [1.1, 0.1, 0.25, 0.5], footL: foot(0.11, 0.17, 0.05), footR: foot(-0.13, -0.24, -0.25, 0.6),
});
/** 反手突刺：前臂橫在胸前、左掌頂住柄尾，整個人撞出去 */
export const PIERCE = held(READY, {
  at: [0, -0.24, 0.16], hips: [0.42, 0.12, 0], spine: [0.06, 0.05, 0], chest: [-0.1, 0.08, 0], look: [-0.02, 0],
  hand: [0.13, -0.08, 0.37], blade: [0.02, 0.03, 1], elbow: [-1, -0.25, 0.2],
  left: [1.0, 0.2, 0.5, 1.1], grab: [1], footR: foot(-0.09, 0.5, -0.05), footL: foot(0.12, -0.46, 0.35, 0.75),
});
/** 劍在左邊和收在右後方之間的過渡：刀尖壓低，從身體前面繞過去，不會穿過自己 */
export const PASS = slash(-0.75, -0.42, -1, { sink: -0.2, reach: 0.38, body: 0.4, lean: 0.1, drop: -0.09, left: [0.45, 0.3, 0.25, 0.85], footL: foot(0.1, 0.23, 0.05), footR: foot(-0.12, -0.2, -0.6, 0.25) });
