import { HIT_REACTIONS, POISE } from '../config/balanceConfig.js';
import { RAD, foot, pose } from './alderPoses.js';
import { READY, fall, one, ready, two } from './dornPoses.js';

/** 山嶽・多恩的閃避、受擊、倒下與技能。時間全部取自平衡設定與技能定義，這裡只決定樣子 */

// ── 閃避「踏岩」：不跳，重重踏一大步，落腳時整個人往下沉 ─────────────────
const FORWARD = two({
  at: [0, -0.2, 0.08], hips: [0.46, -0.3, 0], spine: [0.16, -0.1, 0], chest: [0.08, -0.1, 0], look: [0, 0], mid: [0.04, -0.27, 0.3], blade: [-0.45, 0.18, 0.87],
  footL: foot(0.18, 0.46, 0, -0.15, 0.05), footR: foot(-0.18, -0.44, -0.2, 1.0, 0.04),
});
const FORWARD_STOP = two({
  at: [0, -0.3, -0.06], hips: [0.2, -0.34, 0], spine: [0.14, -0.08, 0], chest: [0.1, -0.1, 0], look: [0.03, 0], mid: [0.05, -0.3, 0.28], blade: [-0.3, -0.04, 0.95],
  footL: foot(0.24, 0.42, 0.1), footR: foot(-0.25, -0.32, -0.6, 0.45),
});
const BACK = one({
  at: [0, -0.13, -0.08], hips: [0.1, -0.25, 0], spine: [0.2, 0, 0], chest: [0.16, 0, 0], look: [0.04, 0], hand: [-0.24, -0.26, 0.22], blade: [-0.5, -0.1, 0.85], elbow: [-0.6, -0.8, -0.3], left: [0.9, 0.4, 0.3, 0.8],
  footL: foot(0.2, 0.34, 0, -0.25, 0.1), footR: foot(-0.2, -0.05, -0.3, 0.2, 0.08),
});
const BACK_STOP = one({
  at: [0, -0.33, 0.02], hips: [0.42, -0.34, 0], spine: [0.22, -0.06, 0], chest: [0.14, -0.08, 0], look: [0, 0], hand: [-0.34, -0.22, 0.08], blade: [-0.86, -0.12, 0.45], elbow: [-0.5, -0.2, -0.8], left: [0.9, 0.35, 0.2, 0.5],
  footL: foot(0.24, 0.36, 0.1), footR: foot(-0.28, -0.32, -0.6, 0.4),
});
const LEFT = one({
  at: [0.05, -0.18, 0], hips: [0.2, -0.2, -0.26], spine: [0.1, 0, -0.08], chest: [0.06, 0, -0.04], look: [0.02, 0.04], hand: [-0.34, -0.24, 0.05], blade: [-0.9, -0.08, 0.4], elbow: [-0.3, -0.6, -0.7], left: [0.35, 0.6, 0.2, 0.7],
  footL: foot(0.42, 0.14, 0.2, -0.05, 0.06), footR: foot(-0.3, -0.1, -0.3, 0.8, 0.03),
});
const LEFT_STOP = one({
  at: [0.08, -0.31, 0], hips: [0.3, -0.24, 0.16], spine: [0.14, -0.05, 0.06], chest: [0.08, -0.06, 0.03], look: [0.02, 0], hand: [-0.3, -0.29, 0.1], blade: [-0.8, -0.18, 0.55], left: [0.55, 0.45, 0.2, 0.75],
  footL: foot(0.38, 0.16, 0.4), footR: foot(-0.3, -0.16, -0.55, 0.35),
});
const RIGHT = one({
  at: [-0.05, -0.18, 0], hips: [0.2, -0.34, 0.24], spine: [0.1, -0.05, 0.08], chest: [0.06, -0.05, 0.04], look: [0.02, 0], hand: [-0.26, -0.3, 0.12], blade: [-0.66, -0.14, 0.74], left: [0.05, 0.7, 0.15, 0.7],
  footR: foot(-0.42, 0.1, -0.4, -0.05, 0.06), footL: foot(0.3, -0.04, 0.2, 0.8, 0.03),
});
const RIGHT_STOP = one({
  at: [-0.08, -0.31, 0], hips: [0.3, -0.45, -0.16], spine: [0.14, -0.1, -0.06], chest: [0.08, -0.1, -0.03], look: [0.02, 0], hand: [-0.3, -0.28, 0.1], blade: [-0.74, -0.18, 0.64], left: [0.5, 0.75, 0.15, 0.7],
  footR: foot(-0.4, -0.04, -0.7), footL: foot(0.28, 0.2, 0.2, 0.3),
});
const step = (d, go, stop) => [[0, go], [d * 0.22, go], [d * 0.46, stop], [d * 0.68, stop], [d, READY]];

// ── 受擊：很難撼動，輕的只晃一下；重的才會退 ─────────────────
const JOLT = ready({ at: [0, -0.095, -0.02], spine: [0.0, -0.06, 0.02], chest: [-0.03, -0.06, 0.02], look: [-0.05, 0.1], mid: [0.04, -0.31, 0.27] });
const RECOIL = ready({ left: [0.8, 0.35, 1.2, 1.1], at: [0, -0.12, -0.07], hips: [-0.06, -0.2, 0], spine: [-0.12, 0.06, 0.04], chest: [-0.14, 0.12, 0.05], look: [-0.2, 0.25], mid: [0.04, -0.3, 0.3], blade: [-0.34, -0.06, 0.93], footL: foot(0.2, 0.18, 0.1), footR: foot(-0.23, -0.34, -0.75, 0.2) });
const REEL = one({
  at: [0.02, -0.18, -0.12], hips: [0.0, 0.3, 0.06], spine: [0.08, 0.2, 0.07], chest: [0.14, 0.24, 0.07], look: [0.12, 0.75], hand: [-0.34, -0.24, 0.12], blade: [-0.82, -0.22, 0.52], elbow: [-0.3, -1, -0.3], left: [0.5, 0.75, 0.0, 0.95],
  footL: foot(0.24, 0.16, 0.45, 0.1), footR: foot(-0.3, -0.28, -0.6, 0.2),
});
const REEL_LOW = pose(REEL, { at: [0.02, -0.25, -0.09], spine: [0.16, 0.16, 0.05], chest: [0.2, 0.16, 0.05], look: [0.2, 0.5], hand: [-0.28, -0.32, 0.1], blade: [-0.72, -0.24, 0.62], left: [0.35, 0.5, 0.1, 0.55] });
const LAUNCHED = one({
  at: [0, -0.12, -0.12], hips: [-0.34, 0, 0], spine: [0.22, 0, 0], chest: [0.22, 0, 0], look: [0.3, 0], hand: [-0.22, -0.06, 0.36], blade: [-0.6, 0.3, 0.74], elbow: [-0.5, -1, 0], left: [1.2, 0.4, 0.1, 0.4],
  footL: foot(0.18, 0.4, 0, -0.35, 0.16), footR: foot(-0.18, 0.22, 0, -0.2, 0.07),
});
/** 落地後把劍插在地上煞住 */
const SKID = one({
  at: [0, -0.4, -0.06], hips: [0.46, -0.3, 0], spine: [0.34, -0.05, 0], chest: [0.26, -0.05, 0], look: [0.02, 0], hand: [-0.28, -0.12, 0.28], blade: [-0.62, -0.28, 0.73], elbow: [-0.6, -0.4, -0.4], left: [1.1, 0.2, 0.1, 0.35],
  footL: foot(0.26, -0.36, 0.4, 0.75), footR: foot(-0.28, 0.3, -0.35),
});
const DAZED = one({
  at: [0, -0.18, 0], hips: [0.18, -0.12, 0.03], spine: [0.24, 0, 0.05], chest: [0.24, 0, 0.04], look: [0.6, -0.1], hand: [-0.14, -0.4, 0.12], blade: [-0.36, -0.4, 0.84], left: [0.55, 0.2, 0.1, 0.2],
  footL: foot(0.22, 0.18, 0.25), footR: foot(-0.23, -0.14, -0.45),
});
const DAZED_SWAY = pose(DAZED, { at: [0.025, -0.21, 0.01], spine: [0.28, 0.05, -0.02], chest: [0.27, 0.03, -0.03], look: [0.7, 0.12], left: [0.68, 0.18, 0.1, 0.25] });
const KNEEL = one({
  at: [0, -0.44, 0], hips: [0.12, -0.08, 0], spine: [0.28, 0, 0], chest: [0.26, 0, 0], look: [0.7, 0], hand: [-0.2, -0.33, 0.14], blade: [-0.56, -0.18, 0.81], left: [0.5, 0.2, 0.1, 0.2],
  footL: foot(0.15, -0.52, 0, 1.25), footR: foot(-0.15, -0.52, 0, 1.25),
});
const FALLEN = one({
  at: [0, -0.73, 0.22], hips: [1.48, 0, 0.04], spine: [0.02, 0, 0.04], chest: [-0.02, 0, 0], look: [1.25, 0.35], hand: [-0.22, 0.0, 0.34], blade: [-0.42, 0.02, 0.9], edge: [1, 0.2, 0], elbow: [-1, 0.2, 0], left: [-0.05, 0.6, 0, 0.15],
  footL: foot(0.18, -0.7, 0, 1.4, -0.03), footR: foot(-0.2, -0.68, 0, 1.4, -0.03),
});

/** @param {{duration:number}} dodge @returns {Record<string, [number, object][]>} 片段名稱 → 關鍵姿勢 */
export function dornReactions({ duration }) {
  const { flinch, light, heavy, knockback } = HIT_REACTIONS;
  const daze = POISE.staggerDuration;
  return {
    dodge: step(duration, FORWARD, FORWARD_STOP), dodge_back: step(duration, BACK, BACK_STOP), dodge_left: step(duration, LEFT, LEFT_STOP), dodge_right: step(duration, RIGHT, RIGHT_STOP),
    hit_flinch: [[0, READY], [0.045, JOLT], [flinch.duration, READY]],
    hit_light: [[0, JOLT], [0.06, RECOIL], [0.18, RECOIL], [light.duration, READY]],
    hit_heavy: [[0, RECOIL], [0.14, REEL], [0.26, REEL], [0.4, REEL_LOW], [heavy.duration, READY]],
    hit_knockback: [[0, RECOIL], [0.08, LAUNCHED], [0.27, LAUNCHED], [0.42, SKID], [0.6, SKID], [knockback.duration, READY]],
    stunned: [[0, RECOIL], [0.22, DAZED], [0.5, DAZED_SWAY], [0.8, DAZED], [daze - 0.22, DAZED], [daze, READY]], // 0.22～0.8 會被重複播放
    defeated: [[0, RECOIL], [0.45, KNEEL], [0.8, KNEEL], [1.25, FALLEN]],
  };
}

// ── 技能 ──────────────────────────────────────────────
/** Q 石柱牢籠：劍垂在身側，抬腳、舉拳 → 重踏並捶下 → 左手由下往上一抓，石柱升起 */
const TRAIL = { hand: [-0.26, -0.33, -0.02], blade: [-0.78, -0.3, 0.2], elbow: [-0.6, -0.2, -0.8] };
const LIFT = one({ ...TRAIL, at: [-0.05, -0.05, -0.04], hips: [-0.06, 0.14, 0.05], spine: [-0.06, 0.05, 0], chest: [-0.1, 0.1, 0], look: [0.04, 0], left: [2.1, 0.25, 0.25, 1.2], footL: foot(0.17, 0.22, 0.05, 0.1, 0.3), footR: foot(-0.18, -0.14, -0.6) });
const STOMP = one({ ...TRAIL, at: [0.02, -0.32, 0.08], hips: [0.44, 0.16, 0], spine: [0.2, 0.05, 0], chest: [0.14, 0.1, 0], look: [0.06, 0], hand: [-0.3, -0.26, -0.06], blade: [-0.86, -0.18, 0.1], left: [0.75, 0.15, 0.1, 0.25], footL: foot(0.24, 0.42, 0.1), footR: foot(-0.25, -0.34, -0.6, 0.5) });
const RAISE = one({ ...TRAIL, at: [0, -0.15, 0], hips: [0.02, 0.18, 0], spine: [-0.06, 0.06, 0], chest: [-0.1, 0.12, 0], look: [-0.08, 0], left: [1.75, 0.2, 0.15, 0.45], footL: foot(0.24, 0.4, 0.1), footR: foot(-0.25, -0.3, -0.6, 0.15) });

/** E 負岳突進：左肩的山朝前，雙手把巨劍平端在身體前面，整個人頂著往前撞 */
const LEVEL = { mid: [0.06, -0.27, 0.31], blade: [-0.4, 0.16, 0.9] };
const LOAD = two({ ...LEVEL, at: [0, -0.27, -0.12], hips: [0.16, -0.42, -0.04], spine: [0.1, -0.12, -0.03], chest: [0.06, -0.14, -0.03], look: [0.04, 0], mid: [0.05, -0.27, 0.3], footL: foot(0.2, 0.22, -0.1), footR: foot(-0.22, -0.32, -1.0) });
const RAM = two({ ...LEVEL, at: [0, -0.24, 0.14], hips: [0.34, -0.46, -0.16], spine: [0.1, -0.12, -0.08], chest: [0.06, -0.14, -0.06], look: [0.02, 0], footL: foot(0.18, 0.44, -0.1), footR: foot(-0.2, -0.5, -0.7, 0.9, 0.02) });
const RAM2 = pose(RAM, { at: [0, -0.2, 0.14], footL: foot(0.18, -0.3, 0, 0.8, 0.02), footR: foot(-0.19, 0.36, -0.3, 0, 0.05) });
const BRACE = two({ ...LEVEL, at: [0, -0.32, 0.02], hips: [0.26, -0.38, -0.04], spine: [0.12, -0.1, -0.02], chest: [0.08, -0.12, 0], look: [0.02, 0], mid: [0.05, -0.29, 0.3], blade: [-0.3, -0.06, 0.97], footL: foot(0.22, 0.44, 0.05), footR: foot(-0.25, -0.36, -0.7, 0.4) });

/**
 * 大招 擎天群岳：雙腳先踩實，把巨劍高高提起，左腳重踏的同時直插進地裡。
 * 之後雙腳與劍都釘住不動，四根岩柱每拔起一根，身體就再往下沉一點、不彈回來；最後腿一蹬，把劍從地裡掀起來，山跟著崩
 */
const plunge = (high, change) => fall(-86 * RAD, { side: 0.02, lead: [0, 0, 1], elbow: [-0.9, 0.1, 0.2], mid: [0, high, 0.3], ...change });
const ROOT_R = foot(-0.27, -0.25, -0.6);
const ROOT_L = foot(0.27, 0.3, 0.3);
/** 沉到最低，把整座山的重量攬進劍裡 */
const GATHER = fall(-34 * RAD, { side: -0.12, at: [-0.01, -0.3, -0.04], hips: [0.36, -0.12, 0], spine: [0.14, -0.04, 0], chest: [0.08, -0.04, 0], look: [0.12, 0], mid: [0.02, -0.3, 0.3], footL: foot(0.235, 0.28, 0.2), footR: ROOT_R });
/** 頂天立地：全身拉直、劍尖朝下舉過頭頂 */
const HEFT = plunge(0.29, { mid: [0, 0.29, 0.25], at: [-0.03, -0.04, -0.07], hips: [-0.1, -0.05, 0], spine: [-0.15, 0, 0], chest: [-0.18, 0, 0], look: [-0.3, 0], footL: foot(0.23, 0.27, 0.2), footR: ROOT_R });
const HEFT_STEP = pose(HEFT, { at: [-0.055, -0.03, -0.08], look: [-0.12, 0], footL: foot(0.24, 0.28, 0.2, 0.05, 0.17) });
const DRIVEN = plunge(-0.2, { at: [0, -0.3, 0.02], hips: [0.3, 0, 0], spine: [0.12, 0, 0], chest: [0.08, 0, 0], look: [0.06, 0], footL: ROOT_L, footR: ROOT_R });
/** k：已經拔起幾根岩柱 */
const press = (k) => pose(DRIVEN, { at: [0, -0.3 - k * 0.018, 0.02], hips: [0.3 + k * 0.02, 0, 0] });
/** 拔劍上撩：腿先蹬、劍由地裡一路掀到頭頂，停住 */
const HAUL = fall(-40 * RAD, { side: 0.0, lead: [0, 0.4, 1], elbow: [-0.9, 0, 0.1], mid: [0, -0.22, 0.36], at: [0, -0.25, 0.02], hips: [0.24, -0.02, 0], spine: [0.08, 0, 0], chest: [0.04, 0, 0], look: [0.04, 0], footL: ROOT_L, footR: ROOT_R });
const HEAVE = fall(28 * RAD, { side: 0.0, elbow: [-0.9, -0.1, 0.1], mid: [0, 0.02, 0.38], at: [0, -0.15, 0], hips: [0.04, 0, 0], spine: [0, 0, 0], chest: [-0.04, 0, 0], look: [0, 0], footL: ROOT_L, footR: ROOT_R });
const SUMMIT = fall(98 * RAD, { side: 0.0, elbow: [-0.9, -0.1, 0.1], mid: [0, 0.27, 0.24], at: [0, -0.1, -0.04], hips: [-0.1, 0, 0], spine: [-0.12, 0, 0], chest: [-0.14, 0, 0], look: [0.04, 0], footL: ROOT_L, footR: ROOT_R });
/** 拔出來之後兩腳輪流收回備戰的位置，不在地上拖 */
const REST_L = ready({ at: [-0.03, -0.1, 0], footL: foot(0.235, 0.275, 0.2, 0.05, 0.06), footR: ROOT_R });

const SKILLS = {
  dorn_pillars: ({ windup: w, active: v, recovery: r }) => [[0, READY], [w * 0.6, LIFT], [w, STOMP], [w + v, STOMP], [w + v + r * 0.35, RAISE], [w + v + r * 0.6, RAISE], [w + v + r, READY]],
  dorn_charge: ({ windup: w, active: v, recovery: r }) => [[0, READY], [w * 0.6, LOAD], [w * 0.88, LOAD], [w + 0.05, RAM], [w + v * 0.5, RAM2], [w + v * 0.95, RAM], [w + v + 0.15, BRACE], [w + v + r * 0.5, BRACE], [w + v + r, READY]],
  dorn_colossus: ({ windup: w, active: v, recovery: r, waves }) => {
    const { count = 4, interval = v / 4 } = waves ?? {};
    const pulses = Array.from({ length: count - 1 }, (_, i) => w + (i + 1) * interval).filter((t) => t < w + v - 0.03);
    return [[0, READY], [w * 0.28, GATHER], [w * 0.64, HEFT], [w * 0.81, HEFT_STEP], [w, DRIVEN], ...pulses.flatMap((t, i) => [[t - 0.05, press(i)], [t + 0.05, press(i + 1)]]), [w + v, press(pulses.length)], [w + v + r * 0.2, press(pulses.length)], [w + v + r * 0.28, HAUL], [w + v + r * 0.36, HEAVE], [w + v + r * 0.46, SUMMIT], [w + v + r * 0.64, SUMMIT], [w + v + r * 0.84, REST_L], [w + v + r, READY]];
  },
};
/** @returns {[number, object][] | undefined} 沒有專屬動作的技能回傳 undefined */
export const dornSkills = (def) => SKILLS[def.id]?.(def);
