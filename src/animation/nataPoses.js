import * as THREE from 'three';
import { foot } from './alderPoses.js';
import * as G from './dornPoses.js';
import { solve } from './reachRig.js';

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

const GIRTH = [0.215, 0.185]; // 裙甲上緣的半寬與半深
/** 劍從身體一側換到另一側時，柄尾會掃過腰：碰到就把手往外帶，多少隨深度連續變化 */
export function clearHilt(p) {
  let q = p;
  for (let round = 0; round < 4; round++) {
    const { grip, blade, waist } = solve({ ...q, spin: [0] });
    const back = waist.turn.clone().invert(), push = new THREE.Vector3();
    for (const z of [-0.12, -0.19, -0.26, -0.33]) {
      const v = grip.clone().addScaledVector(blade, z).sub(waist.at).applyQuaternion(back);
      if (v.y < -0.16 || v.y > 0.42) continue;
      const e = Math.hypot(v.x / GIRTH[0], v.z / GIRTH[1]);
      if (e >= 1) continue;
      const out = new THREE.Vector3(v.x, 0, v.z).multiplyScalar(1 / Math.max(e, 0.3) - 1).applyQuaternion(waist.turn);
      if (out.lengthSq() > push.lengthSq()) push.copy(out);
    }
    if (push.lengthSq() < 1e-8) break;
    q = { ...q, hand: q.hand.map((n, i) => n + push.getComponent(i) * 0.8) };
  }
  return q;
}
