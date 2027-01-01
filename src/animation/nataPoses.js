import { foot } from './alderPoses.js';
import * as G from './dornPoses.js';

/**
 * 深淵・娜塔各組動作共用的姿勢與工具。握大劍的算法和多恩共用（dornPoses.js），姿勢是她自己的：
 * 懶得把劍舉起來，平常單手拖在右後方，劍尖快碰到地；要揮的時候才把左手搭上去，讓劍的重量帶著身體走
 */
const WIDE = [0]; // 標準肩寬
const FEET = { footL: foot(0.13, 0.2, 0.15), footR: foot(-0.16, -0.13, -0.6) };

export const two = (change) => G.two({ wide: WIDE, ...FEET, ...change });
export const sweep = (a, e, way, change) => G.sweep(a, e, way, { wide: WIDE, ...FEET, ...change });
export const fall = (b, change) => G.fall(b, { wide: WIDE, ...FEET, ...change });
export const { aim, clearWaist } = G;

const DRAG = -2.35; // 拖劍的方向：右後方
/** 單手拖著劍。a：劍指向哪裡；e：仰角，越負劍尖越低 */
export const trail = ({ a = DRAG, e = -0.47, ...change } = {}) => G.one({
  wide: WIDE, ...FEET, at: [-0.02, -0.035, 0], hips: [0.01, -0.28, 0.05], spine: [0.02, -0.03, -0.04], chest: [-0.02, -0.05, -0.03], look: [0.05, 0.03],
  hand: [-0.2, -0.38, -0.05], blade: aim(a, e), edge: [0, 1, 0], elbow: [-0.7, -0.3, -0.7], left: [0.05, 0.3, 0.3, 0.45], ...change,
});
/** 備戰：重心放在右腳、左手叉腰 */
export const AKIMBO = [-0.42, 0.78, 1.15, 1.5];
export const READY = Object.freeze(trail({ left: AKIMBO }));
