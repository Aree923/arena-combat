import * as THREE from 'three';
import { foot, pose } from './alderPoses.js';
import { bakeBow, bowPose } from './bowRig.js';
import { STONES } from '../models/designs/elsaBones.js';

/** 水鏡・艾莎各組動作共用的姿勢：挺直、精準，每個角度都像量過；放箭後定住不動。弓很輕，完全不蹲。欄位說明見 reachRig.js 與 bowRig.js */
const STAND = {
  at: [0, -0.012, 0], hips: [0, -0.28, 0], spine: [-0.03, -0.05, 0], chest: [-0.05, -0.04, 0], look: [-0.02, 0], left: [0, 0, 0, 0], grab: [0], spin: [0], hold: [0], arrow: [0],
  elbow: [-0.7, -0.5, -0.5], elbowL: [0.8, -0.4, -0.3], footL: foot(0.045, 0.1, 0.1), footR: foot(-0.055, -0.07, -0.75),
};
/** 右手空著、自然垂在身側 */
export const OPEN_HAND = { hand: [-0.13, -0.42, 0.04], blade: [-0.25, -0.7, 0.66], edge: [0, 1, 0.3], hold: [0], arrow: [0] };
/** 備戰：兩手自然垂下，弓直立提在左側，和身體平行 */
export const GUARD = Object.freeze(bowPose(STAND, { ...OPEN_HAND, elbowL: [0.6, -0.1, -0.9], grip: [0.275, 0.86, 0.06], aim: [0.5, -0.38, 0.78], up: [-0.02, 0.9, 0.44] }));

/** 側身拉滿：兩腳成直角、背打直，弦貼著下顎。cant 只用整齊的角度：直立、四十五度、水平 */
export const draw = (change = {}) => {
  const { tip = 0, cant = 0, pull = 0.33, high = 1.4, reach = 0.58, line = -0.078, turned = 1, ...rest } = change;
  const aim = [0, Math.sin(tip), Math.cos(tip)];
  return bowPose(STAND, {
    at: [0, -0.014, -0.01], hips: [0, -0.76 * turned, 0], spine: [-0.03, -0.17 * turned, 0], chest: [-0.04, -0.23 * turned, 0], look: [-tip * 0.5, 0], elbow: [-0.6, 0.35, -0.8], elbowL: [0.7, -0.7, 0],
    footL: foot(0.04, 0.16, -0.1), footR: foot(-0.05, -0.15, -1.35), arrow: [1], grip: [line, high + Math.sin(tip) * (reach - 0.05), 0.05 + Math.cos(tip) * (reach - 0.05)], aim, up: [-Math.sin(cant), Math.cos(cant) * Math.cos(tip), -Math.sin(tip) * Math.cos(cant)], pull, ...rest,
  });
};
/** 剛放箭：右手沿著箭的直線往後滑開，停在耳後 */
export const loose = (from, change = {}) => {
  const p = bowPose(from, { hand: [-0.2, 0.05, -0.18], blade: [-0.3, 0.9, 0.2], edge: [0, 0.2, 1], elbow: [-0.7, 0.1, -0.7], hold: [0], arrow: [0], ...change });
  return change.blade ? p : pose(p, { palm: from.palm });
};
/** 走路、跑步時弓直立提在身側 */
export const CARRY = { aim: [0.36, -0.5, 0.78], up: [0.2, 0.86, 0.46] };
export { foot, pose, bowPose };

// ── 六塊水晶石 ─────────────────────────────────────────
/** 隊形：六塊各自的 [x, y, z, 左右傾, 大小]，以角色腳底為原點，不跟著腰轉。順序同 STONES：左上、左中、左下、右上、右中、右下 */
export const HOME = Object.freeze(STONES.map(({ at }) => Object.freeze([...at, 0, 1])));
const SIDE = STONES.map(({ at }) => Math.sign(at[0]));
const ROW = [1, 0, -1, 1, 0, -1]; // 上、中、下
/** 由 (左右, 上下排, 第幾塊) 排出隊形 */
export const formation = (fn) => HOME.map((home, i) => { const [x, y, z, roll = 0, size = 1] = fn(SIDE[i], ROW[i], i, home); return [x, y, z, roll, size]; });
/** 在 center 排成正六角形，尖端朝外。turn：整個轉多少 */
export const hexagon = ([cx, cy, cz], radius, turn = 0, size = 1) => formation((s, row, i) => {
  const a = [0.5, 1.5, 2.5, -0.5, -1.5, -2.5][i] * (Math.PI / 3) + turn;
  return [cx + Math.sin(a) * radius, cy + Math.cos(a) * radius, cz, -a, size];
});
/** 拉弓時往外往後讓開，手肘才不會碰到 */
export const ASIDE = formation((s, row, i, [x, y, z]) => [x + 0.1 * s, y + (row ? 0.1 * row : -0.03), z - 0.12, -0.12 * s * row]);

const FRONT = new THREE.Vector3(0, 0, 1);
const smooth = (u) => u * u * (3 - 2 * u);
/** 關鍵隊形 [秒, 隊形] → 取樣函式；每塊依序慢一點點動，像被線牽著 */
export function arrange(keys, { stagger = 0.018 } = {}) {
  const end = keys.at(-1)[0];
  return (t) => HOME.map((_, i) => {
    const at = Math.min(end, Math.max(0, t - stagger * i * Math.sin(Math.PI * Math.min(1, t / Math.max(end, 1e-3)))));
    const k = Math.max(1, keys.findIndex(([when]) => when >= at));
    const [[t0, a], [t1, b]] = [keys[k - 1] ?? keys[0], keys[k] ?? keys[0]];
    const u = smooth(Math.min(1, Math.max(0, (at - t0) / Math.max(1e-4, t1 - t0))));
    return a[i].map((v, c) => v + (b[i][c] - v) * u);
  });
}

/** 弓的片段加上六塊水晶石的軌道。stones(t) → 隊形 */
export function bakeElsa(name, duration, sample, stones = () => HOME) {
  const clip = bakeBow(name, duration, sample);
  const track = (k) => clip.tracks.find((t) => t.name === k);
  const [hipsAt, hipsQ] = [track('hips.position'), track('hips.quaternion')];
  const { times } = hipsAt;
  const out = STONES.map(() => ({ position: [], quaternion: [], scale: [] }));
  const [p, inverse, q, turn] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
  times.forEach((t, f) => {
    inverse.fromArray(hipsQ.values, f * 4).invert();
    stones(t).forEach(([x, y, z, roll, size], i) => {
      p.set(x, y, z).sub(new THREE.Vector3().fromArray(hipsAt.values, f * 3)).applyQuaternion(inverse);
      q.copy(inverse).multiply(turn.setFromAxisAngle(FRONT, roll));
      const { position, quaternion, scale } = out[i];
      const n = quaternion.length;
      if (n && q.x * quaternion[n - 4] + q.y * quaternion[n - 3] + q.z * quaternion[n - 2] + q.w * quaternion[n - 1] < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      position.push(...p.toArray());
      quaternion.push(...q.toArray());
      scale.push(size, size, size);
    });
  });
  STONES.forEach(({ name: bone }, i) => clip.tracks.push(
    new THREE.VectorKeyframeTrack(`${bone}.position`, times, out[i].position), new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, out[i].quaternion), new THREE.VectorKeyframeTrack(`${bone}.scale`, times, out[i].scale),
  ));
  return clip;
}
