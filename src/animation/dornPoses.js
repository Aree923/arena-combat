import * as THREE from 'three';
import { foot } from './alderPoses.js';
import { ARM, shouldersOf } from './reachRig.js';

/** 山嶽・多恩各組動作共用的姿勢與工具。大劍很重：重心低、腳站得寬，身體先動、劍最後才跟上 */
export const DORN_SHOULDER = 0.05; // 骨架每側加寬；必須和 art/dorn/export_game_data.mjs 相同
const GAP = 0.16; // 兩手握在劍柄上的間距

const UP = new THREE.Vector3(0, 1, 0);
const vec = (a) => new THREE.Vector3(...a);

const BASE = Object.freeze({
  at: [0, -0.085, 0], hips: [0.1, -0.34, 0], spine: [0.06, -0.1, 0], chest: [0.05, -0.12, 0], look: [0.03, 0.03],
  hand: [-0.1, -0.3, 0.1], blade: [-0.35, -0.42, 0.85], edge: [0, 1, 0.3], elbow: [-0.6, -0.5, -0.8],
  left: [0.1, 0.35, 0.2, 0.5], grab: [0], elbowL: [1, 0, 0.2], gap: [GAP], wide: [DORN_SHOULDER],
  footL: foot(0.2, 0.25, 0.12), footR: foot(-0.22, -0.23, -0.75), spin: [0],
});

/** 右手單手拿劍（跑步、閃避、受擊、撞擊），左手空著 */
export const one = (change) => ({ ...BASE, ...change });

/**
 * 雙手握劍。mid：兩手中點相對於兩肩中點的位置，跟著身體左右轉；blade：劍的方向（世界座標）
 * lead：刃口朝向的方向，也就是劍揮過去的方向
 */
export function two({ mid, blade, lead = [0, -1, 0.2], ...change }) {
  const p = { ...BASE, left: [0.9, 0.1, 0.3, 0.6], elbow: [-1, 0, 0.1], ...change, grab: [1], blade };
  const yaw = p.hips[1] + p.spine[1] + p.chest[1];
  const { L, R } = shouldersOf(p);
  const z = vec(blade).normalize();
  const grip = L.add(R).multiplyScalar(0.5).sub(R).add(vec(mid).applyAxisAngle(UP, yaw)).addScaledVector(z, GAP / 2);
  const y = vec(lead).normalize().negate();
  y.addScaledVector(z, -y.dot(z)).normalize();
  const palm = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
  return { ...p, hand: grip.clampLength(0, ARM * 0.985).toArray(), palm: palm.toArray() };
}

/** 備戰：兩手握在腰前，劍尖斜指地面，雙腳站寬踩實 */
export const ready = (change) => two({ mid: [-0.06, -0.24, 0.26], blade: [-0.38, -0.42, 0.83], ...change });
export const READY = Object.freeze(ready());

/** 水平方向 a（0 為正前、正值向左）、仰角 e 的單位方向 */
export const aim = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];

/** 橫斬途中的一刻。a、e：劍的方向與仰角；way：1 由右向左；lag：劍落後雙手多少；body：身體轉多少 */
export function sweep(a, e, way, { lag = 0.3, body = 0.62, lean = 0.24, drop = -0.19, high = -0.22, far = 0.25, ...rest }) {
  const yaw = a * body;
  const turn = Math.max(-0.95, Math.min(0.95, a + lag * way - yaw));
  return two({
    at: [way * Math.sin(a) * -0.03, drop, 0.05], hips: [lean, yaw * 0.5, way * 0.05], spine: [0.08, yaw * 0.25, way * 0.04], chest: [0.06, yaw * 0.25, -way * 0.03], look: [0.02, Math.max(-0.5, Math.min(0.5, a * 0.2))],
    mid: [Math.sin(turn) * far, high, Math.cos(turn) * far], blade: aim(a, e), lead: [way * Math.cos(a), -0.45, -way * Math.sin(a)], ...rest,
  });
}

/** 劍在垂直面上，b 為角度（90° 為正上方），side 往左偏多少 */
export const fall = (b, { side = 0.05, ...change }) => two({ blade: [side, Math.sin(b), Math.cos(b)], lead: [0, -Math.cos(b), Math.sin(b)], hips: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], elbow: [-0.9, -0.2, 0.1], ...change });
