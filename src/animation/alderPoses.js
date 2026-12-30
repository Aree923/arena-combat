/** 焰心・阿爾各組動作共用的姿勢與工具。欄位說明見 reachRig.js */
export const RAD = Math.PI / 180;
export const TAU = Math.PI * 2;
export const foot = (x, z, yaw = 0, heel = 0, lift = 0) => [x, z, yaw, heel, lift];
export const pose = (base, change) => ({ ...base, ...change });

/** 備戰：側身低架，劍斜指前方下方，左手自然護在身前 */
export const READY = Object.freeze({
  at: [0.01, -0.075, -0.01], hips: [0.1, -0.42, 0.02], spine: [0.06, -0.1, 0], chest: [0.05, -0.12, 0], look: [0.03, 0.04],
  hand: [-0.12, -0.35, 0.15], blade: [-0.44, -0.36, 0.82], edge: [0, 1, 0.3], elbow: [-0.45, -0.1, -1],
  left: [0.12, 0.4, 0.25, 0.58], grab: [0],
  footL: foot(0.13, 0.24, 0.05), footR: foot(-0.15, -0.23, -0.75, 0.12), spin: [0],
});

/** 直刺：收劍到腰後，整個人弓步送出去 */
export const COIL = pose(READY, {
  at: [0, -0.17, -0.09], hips: [0.16, -0.75, 0], spine: [0.05, -0.18, 0], chest: [0.04, -0.25, 0], look: [0.02, 0],
  hand: [-0.06, -0.24, -0.1], blade: [0.1, 0.06, 1], edge: [0, 1, 0], elbow: [-0.3, 0.1, -1],
  left: [1.15, 0.12, 0.1, 0.4], footL: foot(0.13, 0.12, 0.2), footR: foot(-0.16, -0.1, -0.6, 0.1, 0.06),
});
export const STAB = pose(READY, {
  at: [0, -0.27, 0.14], hips: [0.36, 0.42, 0], spine: [0.1, 0.16, 0], chest: [0.0, 0.3, 0], look: [-0.02, 0],
  hand: [0.05, -0.12, 0.42], blade: [0.03, 0.04, 1], edge: [0, 1, 0], elbow: [-0.4, -1, 0],
  left: [-0.85, 0.4, 0.05, 0.3], footR: foot(-0.11, 0.5, -0.05), footL: foot(0.14, -0.34, 0.4, 0.5),
});

/** 劍在正前方的垂直面上。b 為劍在垂直面上的角度（90° 為正上方） */
export const chop = (b, change) => pose(READY, {
  blade: [0.04, Math.sin(b), Math.cos(b)], edge: [0, Math.cos(b), -Math.sin(b)], elbow: [-0.9, -0.2, 0.1], look: [0.08, 0], hips: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], ...change,
});
