import { HIT_REACTIONS, POISE } from '../config/balanceConfig.js';
import { TAU, foot, pose } from './alderPoses.js';
import { PIERCE, RAD, READY, SET, cleave, slash } from './kylePoses.js';

/** 嵐刃・凱爾的閃避、受擊、倒下與技能。時間全部取自平衡設定與技能定義，這裡只決定樣子 */

// ── 閃避「嵐步」：跑出去，不是跳出去 ─────────────────
const BEHIND = { hand: [-0.28, -0.3, -0.16], blade: [-0.5, -0.06, -0.86], elbow: [-0.7, -0.9, 0.1] }; // 劍拖在身後，像被風吹直
const SIDE = { hand: [-0.33, -0.25, 0.04], blade: [-0.86, -0.06, 0.45], elbow: [-0.5, -0.1, -0.9] };
const BOLT = pose(READY, { ...BEHIND, at: [0, -0.17, 0.08], hips: [0.72, 0, 0], spine: [0.1, 0, 0], chest: [-0.02, 0, 0], look: [-0.06, 0], left: [-1.1, 0.3, 0, 0.1], footL: foot(0.07, 0.46, 0, -0.1, 0.12), footR: foot(-0.07, -0.56, 0, 1.25, 0.2) });
const BOLT2 = pose(BOLT, { at: [0, -0.19, 0.06], hips: [0.64, 0, 0], left: [-0.9, 0.35, 0, 0.2], footL: foot(0.08, -0.5, 0, 1.2, 0.16), footR: foot(-0.08, 0.44, 0, -0.05, 0.05) });
const BOLT_STOP = pose(READY, { ...SIDE, hand: [-0.36, -0.22, -0.06], blade: [-0.94, 0.02, -0.3], elbow: [-0.7, -0.9, 0.0], at: [0, -0.22, -0.12], hips: [-0.02, -0.5, 0], spine: [0.1, -0.1, 0], chest: [0.1, -0.1, 0], look: [0.02, 0], left: [0.7, 0.75, 0.1, 0.35], footL: foot(0.13, 0.4, 0.3, -0.15), footR: foot(-0.14, -0.2, -0.7, 0.3) });
const BACKSTEP = pose(READY, { at: [0, 0.0, -0.08], hips: [-0.08, -0.25, 0], spine: [0.14, 0, 0], chest: [0.12, 0, 0], look: [0.04, 0], hand: [-0.2, -0.26, 0.26], blade: [-0.3, 0.3, 0.9], left: [0.9, 0.6, 0.1, 0.35], footL: foot(0.1, 0.34, 0, -0.3, 0.2), footR: foot(-0.11, 0.02, -0.2, 0.45, 0.13) });
const BACKSTEP_STOP = pose(READY, { ...SIDE, at: [0, -0.24, 0.03], hips: [0.4, -0.3, 0], spine: [0.14, -0.05, 0], chest: [0.06, -0.06, 0], look: [-0.02, 0], left: [0.5, 0.5, 0.05, 0.2], footL: foot(0.13, 0.34, 0.1), footR: foot(-0.15, -0.34, -0.5, 0.75) });
const LEFTWARD = pose(READY, { ...SIDE, at: [0.06, -0.14, 0], hips: [0.16, 0.1, -0.44], spine: [0.06, 0, -0.06], chest: [0.02, 0, 0.06], look: [0, 0.05], left: [-0.1, 1.15, 0, 0.2], footL: foot(0.4, 0.1, 0.5, -0.1, 0.12), footR: foot(-0.34, -0.1, 0, 1.0, 0.12) });
const LEFT_STOP = pose(READY, { ...SIDE, at: [0.06, -0.21, 0], hips: [0.18, -0.15, 0.18], spine: [0.08, -0.05, 0.06], chest: [0.04, -0.06, 0.02], left: [0.45, 0.45, 0.2, 0.7], footL: foot(0.34, 0.12, 0.5), footR: foot(-0.2, -0.12, -0.5, 0.45) });
const RIGHTWARD = pose(READY, { at: [-0.06, -0.14, 0], hips: [0.16, -0.5, 0.42], spine: [0.06, -0.05, 0.08], chest: [0.02, 0, -0.04], look: [0, 0], hand: [-0.24, -0.3, 0.16], blade: [-0.5, 0.0, 0.86], left: [-0.2, 0.95, 0, 0.25], footR: foot(-0.4, 0.08, -0.5, -0.1, 0.12), footL: foot(0.34, -0.08, 0, 1.0, 0.12) });
const RIGHT_STOP = pose(READY, { at: [-0.06, -0.21, 0], hips: [0.18, -0.5, -0.16], spine: [0.08, -0.08, -0.06], chest: [0.04, -0.08, -0.02], hand: [-0.24, -0.3, 0.14], blade: [-0.5, 0.05, 0.85], left: [0.2, 0.7, 0.1, 0.5], footR: foot(-0.33, 0.0, -0.7), footL: foot(0.2, 0.15, 0.2, 0.4) });
const step = (d, go, stop, more = []) => [[0, go], [d * 0.24, go], ...more, [d * 0.56, stop], [d * 0.66, stop], [d - 0.02, READY], [d, READY]];

// ── 受擊 ─────────────────
const JOLT = pose(READY, { at: [0, -0.06, -0.03], spine: [-0.05, 0.02, 0.03], chest: [-0.08, 0.03, 0.03], look: [-0.1, 0.15], left: [0.2, 0.5, 0.15, 0.7] });
const RECOIL = pose(READY, { at: [0, -0.08, -0.09], hips: [-0.14, -0.1, 0], spine: [-0.16, 0.12, 0.05], chest: [-0.18, 0.2, 0.05], look: [-0.3, 0.3], hand: [-0.24, -0.24, 0.2], blade: [-0.55, 0.15, 0.8], left: [0.7, 0.75, 0, 0.4], footL: foot(0.11, 0.2, 0.05, -0.12), footR: foot(-0.14, -0.3, -0.6, 0.35) });
const REEL = pose(READY, { at: [0.02, -0.14, -0.12], hips: [0.02, 0.5, 0.07], spine: [0.08, 0.26, 0.08], chest: [0.14, 0.3, 0.08], look: [0.1, 0.9], hand: [-0.36, -0.2, 0.1], blade: [-0.85, -0.1, 0.5], elbow: [-0.3, -1, -0.3], left: [0.1, 0.95, 0, 0.3], footL: foot(0.18, 0.06, 0.5, 0.2), footR: foot(-0.17, -0.34, -0.4, 0.45) });
const REEL_LOW = pose(REEL, { at: [0.02, -0.19, -0.1], spine: [0.15, 0.2, 0.06], chest: [0.18, 0.2, 0.05], look: [0.2, 0.6], hand: [-0.28, -0.3, 0.1], blade: [-0.7, -0.2, 0.68], left: [0.35, 0.6, 0.1, 0.5] });
const LAUNCHED = pose(READY, { at: [0, -0.08, -0.12], hips: [-0.42, 0, 0], spine: [0.24, 0, 0], chest: [0.24, 0, 0], look: [0.3, 0], hand: [-0.14, 0.02, 0.4], blade: [-0.35, 0.5, 0.8], elbow: [-0.5, -1, 0], left: [1.45, 0.4, 0.05, 0.25], footL: foot(0.1, 0.44, 0, -0.4, 0.22), footR: foot(-0.1, 0.24, 0, -0.2, 0.1) });
/** 落地後單膝滑著煞住，劍往旁邊伸平衡 */
const SKID = pose(READY, { at: [0, -0.4, -0.06], hips: [0.5, -0.35, 0], spine: [0.34, -0.05, 0], chest: [0.28, -0.05, 0], look: [0.0, 0], hand: [-0.38, 0.05, -0.1], blade: [-0.9, 0.25, -0.1], elbow: [-0.4, 0.5, -0.7], left: [1.35, 0.08, 0.0, 0.06], footL: foot(0.2, -0.4, 0.45, 0.85), footR: foot(-0.2, 0.3, -0.3) });
const DAZED = pose(READY, { at: [0, -0.14, 0], hips: [0.16, -0.12, 0.03], spine: [0.24, 0, 0.05], chest: [0.26, 0, 0.04], look: [0.6, -0.1], hand: [-0.1, -0.41, 0.1], blade: [-0.25, -0.5, 0.82], left: [0.58, 0.12, 0.05, 0.12], footL: foot(0.14, 0.14, 0.25), footR: foot(-0.14, -0.12, -0.4) });
const DAZED_SWAY = pose(DAZED, { at: [0.03, -0.17, 0.01], spine: [0.28, 0.05, -0.03], chest: [0.28, 0.03, -0.04], look: [0.7, 0.14], left: [0.72, 0.12, 0.05, 0.18] });
const KNEEL = pose(READY, { at: [0, -0.44, 0], hips: [0.12, -0.08, 0], spine: [0.28, 0, 0], chest: [0.26, 0, 0], look: [0.7, 0], hand: [-0.16, -0.36, 0.12], blade: [-0.5, -0.22, 0.83], left: [0.5, 0.16, 0.1, 0.15], footL: foot(0.11, -0.52, 0, 1.25), footR: foot(-0.11, -0.52, 0, 1.25) });
const FALLEN = pose(READY, { at: [0, -0.76, 0.22], hips: [1.48, 0, 0.04], spine: [0.02, 0, 0.04], chest: [-0.02, 0, 0], look: [1.25, 0.35], hand: [-0.2, -0.03, 0.36], blade: [-0.35, 0.0, 0.94], edge: [1, 0.2, 0], elbow: [-1, 0.2, 0], left: [-0.05, 0.6, 0, 0.12], footL: foot(0.13, -0.7, 0, 1.4, -0.03), footR: foot(-0.14, -0.68, 0, 1.4, -0.03) });

/** @param {{duration:number}} dodge @returns {Record<string, [number, object][]>} 片段名稱 → 關鍵姿勢 */
export function kyleReactions({ duration: d }) {
  const { flinch, light, heavy, knockback } = HIT_REACTIONS;
  const daze = POISE.staggerDuration;
  return {
    dodge: [[0, BOLT], [d * 0.12, BOLT], [d * 0.36, BOLT2], [d * 0.6, BOLT_STOP], [d * 0.7, BOLT_STOP], [d - 0.02, READY], [d, READY]],
    dodge_back: step(d, BACKSTEP, BACKSTEP_STOP), dodge_left: step(d, LEFTWARD, LEFT_STOP), dodge_right: step(d, RIGHTWARD, RIGHT_STOP),
    hit_flinch: [[0, READY], [0.045, JOLT], [flinch.duration, READY]],
    hit_light: [[0, JOLT], [0.05, RECOIL], [0.17, RECOIL], [light.duration, READY]],
    hit_heavy: [[0, RECOIL], [0.1, REEL], [0.24, REEL], [0.38, REEL_LOW], [heavy.duration, READY]],
    hit_knockback: [[0, RECOIL], [0.08, LAUNCHED], [0.27, LAUNCHED], [0.42, SKID], [0.6, SKID], [knockback.duration, READY]],
    stunned: [[0, RECOIL], [0.22, DAZED], [0.5, DAZED_SWAY], [0.8, DAZED], [daze - 0.22, DAZED], [daze, READY]], // 0.22～0.8 會被重複播放
    defeated: [[0, RECOIL], [0.45, KNEEL], [0.8, KNEEL], [1.25, FALLEN]],
  };
}

// ── 技能 ──────────────────────────────────────────────
/** Q 嵐牙突進：起跑 → 身體幾乎和地面平行，劍尖在最前面 → 穿過去之後側身滑停，劍往旁邊一甩 */
const FANG = pose(PIERCE, { at: [0, -0.22, 0.12], hips: [0.86, 0.34, 0], spine: [0.04, 0.14, 0], chest: [-0.2, 0.28, 0], look: [-0.06, 0], hand: [0.05, -0.1, 0.43], left: [-1.3, 0.25, 0, 0.05], footR: foot(-0.08, 0.3, 0, 0.1, 0.1), footL: foot(0.08, -0.62, 0.1, 1.35, 0.2) });
const SLIDE = pose(READY, { at: [0, -0.33, -0.06], hips: [0.16, -0.85, 0], spine: [0.12, -0.2, 0], chest: [0.08, -0.22, 0], look: [0, -0.1], hand: [-0.42, -0.1, -0.02], blade: [-0.95, 0.05, -0.1], elbow: [-0.3, -0.9, -0.3], left: [1.15, 0.35, 0.05, 0.2], footL: foot(0.16, 0.42, 0.2, -0.05), footR: foot(-0.18, -0.28, -0.95, 0.15) });

/** E 迴嵐刃：劍收到左腰後，整個人轉開，反手把風甩出去 */
const FURL = slash(1.65, -0.1, -1, { lag: 1.0, sink: 0.35, extend: 0.74, body: 0.55, lean: 0.24, drop: -0.18, left: [0.2, 0.35, 0.3, 0.9], footR: foot(-0.13, 0.26, -0.1, 0.1), footL: foot(0.14, -0.2, 0.5, 0.35) });
const HURL = (a, e, lag = 0.15) => slash(a, e, -1, { lag, sink: 0.12, extend: 0.97, body: 0.5, lean: 0.12, drop: -0.14, left: [-0.2, 1.1, 0, 0.2], footR: foot(-0.15, 0.3, -0.35), footL: foot(0.15, -0.28, 0.35, 0.5) });

/**
 * 大招 嵐獄千斬：劍收到左腰，壓到最低 → 像陀螺一樣越轉越高，風跟著捲上來 → 在空中把劍舉到最高
 * → 落地的同時朝對手一指，兩條風巾飛出去把人捲住 → 轉過身把劍扛上肩膀，剩下的交給風
 */
const turned = (p, spin = TAU * 2) => pose(p, { spin: [spin] });
const LOW = pose(FURL, { at: [0, -0.34, -0.04], hips: [0.44, 0.5, 0], spine: [0.14, 0.2, 0], chest: [0.08, 0.26, 0], look: [-0.04, 0.05], footR: foot(-0.16, 0.34, -0.1), footL: foot(0.18, -0.34, 0.45, 0.8) });
const twist = (spin, y, a, e, way = -1) => slash(a, e, way, { spin: [spin], elbow: [-0.9, -0.2, 0.4], lag: 0.45, sink: 0.35 - e * 0.5, extend: 0.9, body: 0.25, lean: 0.04, drop: y, left: [0.1, 1.25, 0, 0.1], footL: foot(0.06, 0.03, 0.1, 0.75, Math.max(0, y + 0.1)), footR: foot(-0.06, -0.05, -0.1, 0.95, Math.max(0, y + 0.16)) });
const APEX = cleave(100 * RAD, { spin: [TAU * 2], at: [0, 0.34, 0], hips: [-0.16, 0, 0], spine: [-0.12, 0, 0], chest: [-0.16, 0, 0], look: [0.15, 0], hand: [0.06, 0.4, 0.06], elbow: [-0.9, 0.2, 0.4], left: [-0.3, 0.9, 0, 0.2], footL: foot(0.08, 0.14, 0, 0.7, 0.56), footR: foot(-0.09, -0.24, 0, 1.3, 0.44) });
const COMMAND = pose(PIERCE, { spin: [TAU * 2], at: [0, -0.25, 0.08], hips: [0.24, 0.34, 0], spine: [0.06, 0.14, 0], chest: [-0.06, 0.26, 0], look: [-0.02, 0], hand: [0.04, 0.02, 0.44], blade: [0.02, 0.1, 1], left: [-0.9, 0.7, 0, 0.15] });
/** 劍扛在右肩、左手叉腰，側過身看一眼 */
export const SHOULDERED = pose(READY, { at: [-0.02, -0.02, -0.01], hips: [-0.03, -0.5, 0.04], spine: [-0.03, -0.06, -0.02], chest: [-0.06, -0.06, -0.02], look: [-0.06, 0.05], hand: [-0.12, -0.16, 0.22], blade: [-0.12, 0.62, -0.78], edge: [0, 0.8, 0.6], elbow: [-0.7, -0.9, 0], left: [-0.42, 0.78, 1.15, 1.5], footL: foot(0.11, 0.13, 0.25), footR: foot(-0.12, -0.08, -0.55) });

const SKILLS = {
  kyle_q: ({ windup: w, active: v, recovery: r }) => [[0, READY], [w * 0.7, SET], [w + 0.03, FANG], [w + v * 0.85, FANG], [w + v + r * 0.28, SLIDE], [w + v + r * 0.52, SLIDE], [w + v + r, READY]],
  kyle_e: ({ windup: w, active: v, recovery: r }) => [[0, READY], [w * 0.68, FURL], [w * 0.86, HURL(1.1, -0.04, 0.6)], [w, HURL(0.35, 0.02, 0.35)], [w + v * 0.6, HURL(-0.9, 0.12)], [w + v + r * 0.1, HURL(-1.45, 0.16)], [w + v + r * 0.4, HURL(-1.5, 0.16)], [w + v + r, READY]],
  kyle_u: ({ windup: w, active: v, recovery: r }) => [
    [0, READY], [w * 0.2, LOW], [w * 0.3, LOW], [w * 0.4, twist(TAU * 0.5, -0.14, 0.9, 0)], [w * 0.53, twist(TAU * 1.08, 0.05, 0.2, 0.3)], [w * 0.69, twist(TAU * 1.64, 0.24, -0.1, 0.8, 1)], [w * 0.82, APEX], [w * 0.89, APEX],
    [w + 0.02, COMMAND], [w + v + r * 0.24, COMMAND], [w + v + r * 0.62, turned(SHOULDERED)], [w + v + r * 0.74, turned(SHOULDERED)], [w + v + r, turned(READY)],
  ],
};
/** @returns {[number, object][] | undefined} 沒有專屬動作的技能回傳 undefined */
export const kyleSkills = (def) => SKILLS[def.id]?.(def);
