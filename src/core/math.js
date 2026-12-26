import { atan2, exp, hypot } from './exactMath.js';
export const TAU = Math.PI * 2;

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/** 將角度正規化到 (-PI, PI] */
export function wrapAngle(a) {
  let r = a % TAU;
  if (r > Math.PI) r -= TAU;
  if (r <= -Math.PI) r += TAU;
  return r;
}

export const lerpAngle = (a, b, t) => a + wrapAngle(b - a) * t;

/** 以固定角速度轉向目標角度 */
export function turnTowards(current, target, maxDelta) {
  const diff = wrapAngle(target - current);
  return wrapAngle(current + clamp(diff, -maxDelta, maxDelta));
}

/** 與影格率無關的指數平滑係數 */
export const damp = (rate, dt) => 1 - exp(-rate * dt);

/** 水平方向角：yaw=0 面向 +Z */
export const yawOf = (x, z) => atan2(x, z);

export const horizontalDistance = (a, b) => hypot(b.x - a.x, b.z - a.z);

/** 可重現的亂數（mulberry32），供 AI 與測試使用 */
export function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
