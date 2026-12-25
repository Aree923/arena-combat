import * as THREE from 'three';

/**
 * 以骨骼為軸的身體體積（膠囊），半徑取自角色網格。
 * 用途：讓衣襬不穿過腿、讓近身的兩名角色不疊在一起，以及量測穿模。只影響畫面，不參與命中判定。
 * [名稱, 起點骨骼, 起點偏移, 終點骨骼, 終點偏移, 半徑]
 */
const VOLUMES = [
  ['pelvis', 'hips', [0, -0.02, 0], 'spine', [0, 0.02, 0], 0.115],
  ['chest', 'spine', [0, 0.08, 0], 'chest', [0, 0.12, 0], 0.11],
  ['head', 'head', [0, 0.1, 0.01], 'head', [0, 0.15, 0], 0.125],
  ...['L', 'R'].flatMap((s) => [
    [`arm${s}`, `arm${s}`, [0, -0.02, 0], `fore${s}`, [0, 0, 0], 0.045],
    [`fore${s}`, `fore${s}`, [0, 0, 0], `hand${s}`, [0, 0, 0], 0.043],
    [`hand${s}`, `hand${s}`, [0, 0, 0], `hand${s}`, [0, -0.07, 0], 0.034],
    [`thigh${s}`, `thigh${s}`, [0, -0.04, 0], `shin${s}`, [0, 0, 0], 0.066],
    [`shin${s}`, `shin${s}`, [0, 0, 0], `foot${s}`, [0, 0, 0], 0.05],
  ]),
];

/** 近戰武器從握把到末端的線段：[手, 起點, 終點]，為手骨的區域座標 */
export const BLADES = Object.freeze({
  sword: [['R', [0, -0.045, 0.16], [0, -0.045, 1.1]]],
  greatsword: [['R', [0, -0.045, 0.2], [0, -0.045, 1.6]]],
  daggers: [['R', [0, -0.045, 0.1], [0, -0.045, 0.5]], ['L', [0, -0.045, 0.1], [0, -0.045, 0.5]]],
  axe: [['R', [0, -0.045, 0.16], [0, -0.045, 1.24]]],
  bow: [],
  pistol: [],
});

/** 鞋底的腳跟與腳尖，為腳骨的區域座標 */
export const SOLE = Object.freeze([[0, -0.09, -0.06], [0, -0.09, 0.15]]);

export function createBodyVolumes(bones) {
  return VOLUMES.map(([name, from, a, to, b, radius]) => ({
    name, radius, from: bones[from], to: bones[to], a: new THREE.Vector3(...a), b: new THREE.Vector3(...b), p: new THREE.Vector3(), q: new THREE.Vector3(),
  }));
}

/** 依目前姿勢更新世界座標；呼叫前骨骼的 matrixWorld 必須是最新的 */
export function updateBodyVolumes(volumes) {
  for (const v of volumes) {
    v.p.copy(v.a).applyMatrix4(v.from.matrixWorld);
    v.q.copy(v.b).applyMatrix4(v.to.matrixWorld);
  }
}

const d1 = new THREE.Vector3();
const d2 = new THREE.Vector3();
const r = new THREE.Vector3();
const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** 兩線段最近點；結果寫入 outA、outB，回傳距離 */
export function closestPoints(p1, q1, p2, q2, outA, outB) {
  d1.subVectors(q1, p1);
  d2.subVectors(q2, p2);
  r.subVectors(p1, p2);
  const a = d1.lengthSq();
  const e = d2.lengthSq();
  const f = d2.dot(r);
  let s = 0;
  let t = 0;
  if (a <= 1e-9) t = e <= 1e-9 ? 0 : clamp01(f / e);
  else {
    const c = d1.dot(r);
    if (e <= 1e-9) s = clamp01(-c / a);
    else {
      const b = d1.dot(d2);
      const denominator = a * e - b * b;
      s = denominator > 1e-9 ? clamp01((b * f - c * e) / denominator) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp01(-c / a); } else if (t > 1) { t = 1; s = clamp01((b - c) / a); }
    }
  }
  outA.copy(p1).addScaledVector(d1, s);
  outB.copy(p2).addScaledVector(d2, t);
  return outA.distanceTo(outB);
}
