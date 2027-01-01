import { HIT_REACTIONS, POISE } from '../config/balanceConfig.js';
import { RAD, READY, axePose, chop, foot } from './leiaPoses.js';

/** 戰歌・蕾雅的閃避、受擊、倒下與技能。時間全部取自平衡設定與技能定義，這裡只決定樣子 */

// ── 閃避「迎擊步」：踏著重步滑出去，斧頭拖在後面，落腳時用體重煞住 ─────────────
const LOW = { grip: [-0.34, 0.74, 0.16], aim: [-0.55, 0.12, -0.8], cut: [-0.35, -0.9, 0.2], elbow: [-0.6, 0.1, -0.8] };
const DIVE = axePose(READY, { ...LOW, at: [0, -0.25, 0.06], hips: [0.5, -0.1, 0], spine: [0.14, 0, 0], chest: [0.06, 0, 0], look: [0, 0], grab: [0], left: [0.9, 0.35, 0.3, 0.9], footL: foot(0.12, 0.44, 0.05, -0.15, 0.07), footR: foot(-0.12, -0.46, -0.1, 1.05, 0.06) });
const DIVE_STOP = axePose(READY, { at: [0, -0.24, -0.06], hips: [0.16, -0.5, 0], spine: [0.1, -0.1, 0], chest: [0.06, -0.14, 0], grip: [-0.16, 0.9, 0.24], aim: [-0.66, 0.5, 0.45], footL: foot(0.17, 0.36, 0.15, -0.08), footR: foot(-0.19, -0.3, -0.8, 0.25) });
const HOP = axePose(READY, { at: [0, -0.08, -0.08], hips: [0.06, -0.3, 0], spine: [0.18, 0, 0], chest: [0.16, 0, 0], look: [0.05, 0], grip: [-0.1, 1.0, 0.24], aim: [-0.55, 0.5, 0.62], footL: foot(0.15, 0.34, 0.05, -0.3, 0.13), footR: foot(-0.16, 0.06, -0.3, 0.3, 0.1) });
const HOP_STOP = axePose(READY, { at: [0, -0.28, 0.0], hips: [0.28, -0.25, 0], spine: [0.14, -0.04, 0], chest: [0.08, -0.06, 0], pole: [1, -0.1, 0.25], grip: [-0.14, 0.94, 0.34], aim: [-0.62, 0.4, 0.66], footL: foot(0.19, 0.3, 0.12), footR: foot(-0.21, -0.34, -0.7, 0.5) });
const LEFT_LEAP = axePose(READY, { at: [0.05, -0.16, 0], hips: [0.16, -0.25, -0.34], spine: [0.08, 0, -0.08], chest: [0.05, 0, -0.05], grip: [-0.16, 0.98, 0.22], aim: [-0.8, 0.35, 0.35], footL: foot(0.38, 0.12, 0.2, -0.1, 0.09), footR: foot(-0.3, -0.1, -0.3, 0.85, 0.05) });
const LEFT_STOP = axePose(READY, { at: [0.07, -0.26, 0], hips: [0.24, -0.35, 0.16], spine: [0.1, -0.06, 0.06], chest: [0.06, -0.08, 0.03], grip: [-0.12, 0.9, 0.27], aim: [-0.55, 0.55, 0.5], footL: foot(0.36, 0.12, 0.5), footR: foot(-0.28, -0.14, -0.6, 0.4) });
const RIGHT_LEAP = axePose(READY, { at: [-0.05, -0.16, 0], hips: [0.16, -0.35, 0.32], spine: [0.08, -0.05, 0.08], chest: [0.05, -0.05, 0.05], grip: [-0.12, 1.0, 0.3], aim: [-0.2, 0.75, 0.55], footR: foot(-0.38, 0.06, -0.35, -0.1, 0.09), footL: foot(0.3, -0.06, 0.2, 0.85, 0.05) });
const RIGHT_STOP = axePose(READY, { at: [-0.07, -0.26, 0], hips: [0.24, -0.5, -0.16], spine: [0.1, -0.1, -0.06], chest: [0.06, -0.1, -0.03], grip: [-0.13, 0.94, 0.34], aim: [-0.5, 0.6, 0.5], footR: foot(-0.38, -0.02, -0.75), footL: foot(0.27, 0.16, 0.25, 0.3) });
const dodgeKeys = (d, leap, stop) => [[0, leap], [d * 0.24, leap], [d * 0.5, stop], [d * 0.7, axePose(stop, { at: [stop.at[0] * 0.6, stop.at[1] + 0.03, stop.at[2]] })], [d * 0.86, axePose(READY, { at: [0, -0.12, 0], hips: [0.12, -0.36, 0], grip: [-0.1, 1.04, 0.31], pole: [1, -0.2, 0.2] })], [d, READY]];

// ── 受擊：斧頭沒有脫手，靠它的重量撐住 ──────────────────────────────
const RECOIL = axePose(READY, { at: [0, -0.1, -0.07], hips: [-0.08, -0.25, 0], spine: [-0.15, 0.1, 0.04], chest: [-0.17, 0.18, 0.05], look: [-0.26, 0.28], grip: [-0.1, 1.04, 0.2], aim: [-0.35, 0.9, 0.2], footL: foot(0.15, 0.14, 0.15), footR: foot(-0.18, -0.34, -0.75, 0.2) });
const JOLT = axePose(READY, { at: [0, -0.085, -0.03], spine: [-0.05, -0.04, 0.02], chest: [-0.07, -0.02, 0.02], look: [-0.1, 0.12] });
const REEL = axePose(READY, { at: [0.02, -0.16, -0.1], hips: [0.04, 0.3, 0.06], spine: [0.1, 0.22, 0.07], chest: [0.14, 0.26, 0.07], look: [0.12, 0.85], grip: [-0.2, 0.96, 0.24], aim: [-0.8, 0.35, 0.45], grab: [0], left: [0.15, 0.75, 0, 0.45], footL: foot(0.21, 0.08, 0.5, 0.15), footR: foot(-0.21, -0.38, -0.5, 0.4) });
const REEL_LOW = axePose(REEL, { at: [0.02, -0.22, -0.08], spine: [0.16, 0.16, 0.05], chest: [0.18, 0.16, 0.05], look: [0.22, 0.6], grip: [-0.22, 0.86, 0.28], aim: [-0.75, 0.1, 0.6], left: [0.4, 0.5, 0.15, 0.6] });
const LAUNCHED = axePose(READY, { at: [0, -0.1, -0.12], hips: [-0.38, 0, 0], spine: [0.24, 0, 0], chest: [0.24, 0, 0], look: [0.3, 0], grip: [-0.24, 1.2, 0.3], aim: [-0.5, 0.55, 0.65], grab: [0], left: [1.3, 0.4, 0.1, 0.4], footL: foot(0.13, 0.42, 0, -0.4, 0.2), footR: foot(-0.13, 0.24, 0, -0.2, 0.09) });
/** 用斧頭卡住地面煞車 */
const SKID = axePose(READY, { at: [0, -0.36, -0.06], hips: [0.5, -0.3, 0], spine: [0.3, -0.05, 0], chest: [0.24, -0.05, 0], look: [0.02, 0], grip: [-0.2, 0.74, 0.34], aim: [-0.55, -0.34, 0.76], cut: [-0.2, -1, 0], grab: [0.0], left: [0.2, 0.7, 0.1, 0.5], footL: foot(0.22, 0.26, 0.25), footR: foot(-0.24, -0.38, -0.5, 0.75) });
/** 失衡：拄著斧頭，頭垂下來 */
const DAZED = axePose(READY, { at: [0, -0.16, 0.0], hips: [0.2, -0.15, 0.03], spine: [0.22, 0, 0.04], chest: [0.22, 0, 0.03], look: [0.6, -0.1], grip: [-0.2, 0.86, 0.3], aim: [-0.35, -0.58, 0.62], cut: [-0.3, -0.7, -0.5], grab: [0], left: [0.5, 0.18, 0.2, 0.3], footL: foot(0.18, 0.16, 0.3), footR: foot(-0.19, -0.14, -0.5) });
const DAZED_SWAY = axePose(DAZED, { at: [0.025, -0.19, 0.01], spine: [0.26, 0.05, -0.02], chest: [0.25, 0.03, -0.03], look: [0.7, 0.12], grip: [-0.19, 0.83, 0.31], left: [0.62, 0.16, 0.2, 0.35] });
const KNEEL = axePose(READY, { at: [0, -0.44, 0], hips: [0.12, -0.08, 0], spine: [0.26, 0, 0], chest: [0.24, 0, 0], look: [0.7, 0], grip: [-0.3, 0.56, 0.28], aim: [-0.5, -0.17, 0.8], cut: [-0.6, -0.8, 0], grab: [0], left: [0.5, 0.2, 0.15, 0.2], footL: foot(0.13, -0.52, 0, 1.25), footR: foot(-0.13, -0.52, 0, 1.25) });
const FALLEN = axePose(READY, { at: [0, -0.76, 0.22], hips: [1.48, 0, 0.04], spine: [0.02, 0, 0.04], chest: [-0.02, 0, 0], look: [1.25, 0.35], grip: [-0.48, 0.08, 0.62], aim: [-0.75, 0.01, 0.66], cut: [0.66, 0.05, 0.75], grab: [0], elbow: [-1, 0.2, 0], left: [-0.05, 0.55, 0, 0.12], footL: foot(0.16, -0.7, 0, 1.4, -0.03), footR: foot(-0.18, -0.68, 0, 1.4, -0.03) });

/** @param {{duration:number}} dodge @returns {Record<string, [number, object][]>} 片段名稱 → 關鍵姿勢 */
export function leiaReactions({ duration: d }) {
  const { flinch, light, heavy, knockback } = HIT_REACTIONS;
  const daze = POISE.staggerDuration;
  return {
    dodge: dodgeKeys(d, DIVE, DIVE_STOP), dodge_back: dodgeKeys(d, HOP, HOP_STOP), dodge_left: dodgeKeys(d, LEFT_LEAP, LEFT_STOP), dodge_right: dodgeKeys(d, RIGHT_LEAP, RIGHT_STOP),
    hit_flinch: [[0, READY], [0.05, JOLT], [flinch.duration, READY]],
    hit_light: [[0, JOLT], [0.06, RECOIL], [0.17, RECOIL], [light.duration, READY]],
    hit_heavy: [[0, RECOIL], [0.09, REEL], [0.22, REEL], [0.38, REEL_LOW], [heavy.duration, READY]],
    hit_knockback: [[0, RECOIL], [0.08, LAUNCHED], [0.27, LAUNCHED], [0.42, SKID], [0.6, SKID], [knockback.duration, READY]],
    stunned: [[0, RECOIL], [0.22, DAZED], [0.5, DAZED_SWAY], [0.8, DAZED], [daze - 0.22, DAZED], [daze, READY]], // 0.22～0.8 會被重複播放
    defeated: [[0, RECOIL], [0.45, KNEEL], [0.8, KNEEL], [1.25, FALLEN]],
  };
}

// ── 重劈：第四段、重攻擊、Q 與大招共用 ──────────────────────────────
/** 蓄力：壓低，斧頭沉到右後方 */
export const LOAD = axePose(READY, { pole: [0.97, -0.2, 0.18], at: [-0.01, -0.24, -0.05], hips: [0.26, -0.62, 0], spine: [0.1, -0.18, 0], chest: [0.06, -0.24, 0], look: [0.02, 0.05], grip: [-0.24, 0.86, 0.02], aim: [-0.62, -0.1, -0.76], cut: [-0.2, -1, -0.1], elbow: [-0.4, -0.2, -0.9], footL: foot(0.16, 0.24, 0.1), footR: foot(-0.2, -0.24, -0.8) });
/** 舉過頭頂；站著不離地 */
export const RAISED = chop(118 * RAD, { at: [0, 0.0, -0.03], hips: [-0.12, -0.08, 0], spine: [-0.13, 0, 0], chest: [-0.15, 0, 0], look: [0.16, 0], grip: [-0.02, 1.64, 0.1], elbow: [-0.9, 0.1, 0.5], footL: foot(0.14, 0.2, 0.08), footR: foot(-0.16, -0.2, -0.5, 0.35) });
/** 跳起來舉過頭頂 */
export const AIRBORNE = chop(126 * RAD, { at: [0, 0.14, -0.02], hips: [-0.16, -0.05, 0], spine: [-0.14, 0, 0], chest: [-0.16, 0, 0], look: [0.24, 0], grip: [-0.02, 1.76, 0.1], elbow: [-0.9, 0.1, 0.5], footL: foot(0.14, 0.18, 0.05, 0.3, 0.3), footR: foot(-0.15, -0.3, -0.2, 0.9, 0.26) });
export const FALL = chop(40 * RAD, { at: [0, -0.1, 0.06], hips: [0.24, 0, 0], spine: [0.12, 0, 0], chest: [0.1, 0, 0], grip: [-0.01, 1.3, 0.42], footL: foot(0.16, 0.34, 0.05, 0, 0.02), footR: foot(-0.18, -0.34, -0.4, 0.6, 0.03) });
export const DRIVE = chop(4 * RAD, { pole: [0.97, -0.2, 0.18], at: [0, -0.22, 0.09], hips: [0.38, 0, 0], spine: [0.16, 0, 0], chest: [0.11, 0, 0], look: [0.08, 0], grip: [-0.01, 1.05, 0.54], elbow: [-0.85, -0.3, -0.2], footL: foot(0.175, 0.39, 0.08, 0, 0.01), footR: foot(-0.195, -0.37, -0.45, 0.62, 0.01) });
/** 劈進地面，全身的重量壓在柄上 */
export const IMPACT = chop(-34 * RAD, { pole: [0.97, -0.2, 0.18], at: [0, -0.34, 0.12], hips: [0.52, 0, 0], spine: [0.2, 0, 0], chest: [0.12, 0, 0], look: [0.06, 0], grip: [-0.01, 0.72, 0.5], elbow: [-0.8, -0.2, -0.5], footL: foot(0.19, 0.44, 0.1), footR: foot(-0.21, -0.4, -0.5, 0.65) });
export const HEAVE = axePose(IMPACT, { at: [0, -0.28, 0.08], hips: [0.4, -0.1, 0], spine: [0.16, -0.04, 0], grip: [-0.05, 0.83, 0.52] });
/** 從地上拔起來 */
const PULL = axePose(READY, { left: [0.3, 0.45, 0.2, 0.7], pole: [0.97, -0.2, 0.18], at: [0, -0.18, 0.02], hips: [0.2, -0.3, 0], spine: [0.06, -0.08, 0], grip: [-0.08, 1.04, 0.48], aim: [-0.3, 0.3, 0.9], cut: [-0.1, -0.9, 0.3] });
export const recoverFrom = (from, t0, t1) => [[t0 + (t1 - t0) * 0.42, HEAVE], [t0 + (t1 - t0) * 0.7, PULL], [t1, READY]];

// ── 技能 ──────────────────────────────────────────────
/** E 迴旋戰斧：斧頭拉到身後，轉身甩出去，手停在放手的方向，再接回來 */
const COCK = axePose(READY, { at: [-0.02, -0.2, -0.06], hips: [0.16, -0.85, 0], spine: [0.05, -0.22, 0], chest: [0.02, -0.3, 0], look: [0, 0.1], grip: [-0.36, 1.06, -0.2], aim: [-0.55, 0.2, -0.8], cut: [-0.8, -0.1, 0.55], elbow: [-0.3, -0.4, -1], grab: [0], left: [1.15, 0.2, 0.15, 0.3], footL: foot(0.15, 0.24, 0.1), footR: foot(-0.19, -0.26, -0.9) });
const RELEASE = axePose(READY, { at: [0, -0.2, 0.1], hips: [0.24, 0.4, 0], spine: [0.08, 0.16, 0], chest: [0.02, 0.3, 0], look: [0, -0.02], grip: [-0.06, 1.16, 0.56], aim: [-0.1, 0.1, 1], cut: [1, 0, 0.1], elbow: [-0.6, -1, 0], grab: [0], left: [-0.7, 0.5, 0.05, 0.5], footR: foot(-0.15, 0.3, -0.15), footL: foot(0.17, -0.3, 0.5, 0.5) });
const FOLLOW = axePose(RELEASE, { at: [0, -0.24, 0.08], hips: [0.28, 0.6, 0], chest: [0.04, 0.42, 0], grip: [0.22, 1.02, 0.42], aim: [0.75, 0.05, 0.65], cut: [0.65, -0.1, -0.75] });
/** 大招：舉斧向天高唱，再像擂鼓一樣連劈三下 */
const ROAR = chop(92 * RAD, { at: [0, -0.02, -0.01], hips: [-0.08, 0.05, 0], spine: [-0.12, 0, 0], chest: [-0.16, 0, 0], look: [-0.4, 0], grip: [-0.1, 1.66, 0.14], elbow: [-0.9, 0.0, 0.4], grab: [0], left: [1.0, 1.15, 0.0, 0.9], footL: foot(0.18, 0.14, 0.2), footR: foot(-0.2, -0.16, -0.45) });
const ROAR_UP = axePose(ROAR, { at: [0, 0.005, -0.015], chest: [-0.2, 0, 0], look: [-0.46, 0], grip: [-0.1, 1.69, 0.13], left: [1.1, 1.3, 0.0, 0.75] });
const REARM = chop(62 * RAD, { at: [0, -0.2, 0.04], hips: [0.2, 0, 0], spine: [0.08, 0, 0], chest: [0, 0, 0], look: [0.08, 0], grip: [-0.02, 1.28, 0.4], elbow: [-0.9, -0.4, 0], footL: foot(0.19, 0.44, 0.1), footR: foot(-0.21, -0.4, -0.5, 0.5) });
const DEEP = axePose(IMPACT, { at: [0, -0.38, 0.13], hips: [0.55, 0, 0], grip: [-0.01, 0.7, 0.54] });
/** 一記重劈的關鍵姿勢：hit 為斧頭落地的時刻 */
const pound = (hit) => [[hit - 0.13, REARM], [hit - 0.06, FALL_LOW], [hit, IMPACT], [hit + 0.07, DEEP]];
const FALL_LOW = chop(22 * RAD, { pole: [0.97, -0.2, 0.18], at: [0, -0.26, 0.09], hips: [0.36, 0, 0], spine: [0.14, 0, 0], chest: [0.06, 0, 0], grip: [-0.01, 1.1, 0.53], footL: foot(0.19, 0.44, 0.1), footR: foot(-0.21, -0.4, -0.5, 0.58) });

const SKILLS = {
  leia_warcry: ({ windup: w, active: v, recovery: r }) => [[0, READY], [w * 0.38, LOAD], [w * 0.78, RAISED], [w + v * 0.25, FALL], [w + v * 0.52, DRIVE], [w + v * 0.8, IMPACT], [w + v + 0.06, IMPACT], ...recoverFrom(IMPACT, w + v, w + v + r)],
  leia_throw: ({ windup: w, active: v, recovery: r }) => [[0, READY], [w * 0.62, COCK], [w, RELEASE], [w + v + 0.06, FOLLOW], [w + v + r * 0.5, FOLLOW], [w + v + r, READY]],
  leia_anthem: (def) => {
    const { windup: w, active: v, recovery: r, strike, waves } = def;
    const first = w + strike.delay, end = w + v + r, last = first + (waves.count - 1) * waves.interval;
    return [[0, READY], [w * 0.28, LOAD], [w * 0.7, ROAR], [w * 1.0, ROAR_UP], [first - 0.17, AIRBORNE], [first - 0.07, FALL], [first - 0.035, DRIVE], [first, IMPACT], [first + 0.07, DEEP],
      ...Array.from({ length: waves.count - 1 }, (_, i) => pound(first + (i + 1) * waves.interval)).flat(), [last + (end - last) * 0.6, PULL], [end, READY]];
  },
};
/** @returns {[number, object][] | undefined} */
export const leiaSkills = (def) => SKILLS[def.id]?.(def);
