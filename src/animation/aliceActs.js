import { HIT_REACTIONS, POISE } from '../config/balanceConfig.js';
import { foot, pose } from './alderPoses.js';
import { COIL, DRAW, HIP, LUNGE, OPEN, READY, hang, held, slash } from './alicePoses.js';

/** 白銀・艾莉絲的閃避、受擊、倒下與技能。時間全部取自平衡設定與技能定義，這裡只決定樣子 */
const LOW = hang(0.1, 0.35, 0.55, 0.45, 0.3);
// ── 閃避「留白」：貼著地面滑開，上身維持直立 ─────────────────
const GLIDE = held({ ...hang(-1.18, 0.12, 0.06, 0.5, 0.34), at: [0, -0.16, 0.07], hips: [0.46, -0.1, 0], spine: [0.04, 0, 0], chest: [-0.04, 0, 0], look: [-0.04, 0], left: [-0.7, 0.3, 0, 0.15], footL: foot(0.07, 0.44, 0, -0.1, 0.07), footR: foot(-0.07, -0.5, 0, 1.1, 0.1) });
const GLIDE_STOP = held({ ...LOW, at: [0, -0.16, -0.1], hips: [-0.04, -0.4, 0], spine: [0.05, -0.06, 0], chest: [0.05, -0.06, 0], left: [0.35, 0.5, 0.1, 0.3], footL: foot(0.11, 0.36, 0.2, -0.12), footR: foot(-0.12, -0.18, -0.7, 0.2) });
const BACK = held({ ...LOW, at: [0, 0, -0.08], hips: [-0.1, -0.25, 0], spine: [0.1, 0, 0], chest: [0.06, 0, 0], left: [0.6, 0.4, 0.1, 0.3], footL: foot(0.09, 0.34, 0, -0.3, 0.13), footR: foot(-0.1, 0.0, -0.2, 0.45, 0.09) });
const BACK_STOP = held({ ...LOW, at: [0, -0.17, 0.02], hips: [0.22, -0.35, 0], spine: [0.08, -0.05, 0], chest: [0.02, -0.06, 0], left: [0.3, 0.4, 0.05, 0.25], footL: foot(0.11, 0.3, 0.1), footR: foot(-0.13, -0.3, -0.5, 0.6) });
const WIDE = hang(0.15, 0.35, 0.55, 0.6, 0.55);
const LEFT = held({ ...WIDE, at: [0.05, -0.12, 0], hips: [0.1, -0.05, -0.34], spine: [0.04, 0, 0.06], chest: [0.02, 0, 0.1], left: [0, 0.8, 0, 0.2], footL: foot(0.38, 0.1, 0.5, -0.1, 0.08), footR: foot(-0.32, -0.1, 0, 0.95, 0.08) });
const LEFT_STOP = held({ ...WIDE, at: [0.06, -0.16, 0], hips: [0.1, -0.2, 0.14], spine: [0.05, -0.05, 0.03], chest: [0.02, -0.05, -0.02], left: [0.2, 0.4, 0.1, 0.35], footL: foot(0.3, 0.12, 0.5), footR: foot(-0.18, -0.12, -0.5, 0.4) });
const RIGHT = held({ ...LOW, at: [-0.05, -0.12, 0], hips: [0.1, -0.4, 0.34], spine: [0.04, -0.04, -0.06], chest: [0.02, 0, -0.1], left: [-0.1, 0.7, 0, 0.2], footR: foot(-0.38, 0.08, -0.5, -0.1, 0.08), footL: foot(0.32, -0.08, 0, 0.95, 0.08) });
const RIGHT_STOP = held({ ...LOW, at: [-0.06, -0.16, 0], hips: [0.1, -0.5, -0.12], spine: [0.05, -0.06, -0.03], chest: [0.02, -0.06, 0.02], left: [0.1, 0.5, 0.1, 0.35], footR: foot(-0.3, 0.0, -0.7), footL: foot(0.18, 0.14, 0.2, 0.35) });
const step = (d, go, stop) => [[0, go], [d * 0.24, go], [d * 0.56, stop], [d * 0.66, stop], [d - 0.02, READY], [d, READY]];

// ── 受擊 ─────────────────
const JOLT = held({ at: [0, -0.04, -0.03], spine: [-0.06, 0.02, 0.02], chest: [-0.08, 0.02, 0.03], look: [-0.1, 0.14], left: [0.2, 0.3, 0.1, 0.45] });
const RECOIL = held({ ...hang(0.35, 0.5, 0.5, 0.5, 0.35), at: [0, -0.06, -0.08], hips: [-0.13, -0.1, 0], spine: [-0.16, 0.12, 0.05], chest: [-0.18, 0.2, 0.05], look: [-0.28, 0.3], left: [0.6, 0.6, 0, 0.4], footL: foot(0.1, 0.2, 0.05, -0.12), footR: foot(-0.13, -0.28, -0.6, 0.35) });
const REEL = held({ ...hang(0.2, 0.5, 0.5, 0.7, 0.7), at: [0.02, -0.12, -0.1], hips: [0.02, 0.45, 0.07], spine: [0.08, 0.26, 0.08], chest: [0.14, 0.3, 0.08], look: [0.1, 0.9], left: [0.1, 0.8, 0, 0.35], footL: foot(0.17, 0.06, 0.5, 0.2), footR: foot(-0.16, -0.34, -0.4, 0.45) });
const REEL_LOW = pose(REEL, { ...LOW, at: [0.02, -0.16, -0.08], spine: [0.15, 0.2, 0.06], chest: [0.18, 0.2, 0.05], look: [0.2, 0.6], left: [0.35, 0.5, 0.1, 0.45] });
const LAUNCHED = held({ at: [0, -0.08, -0.12], hips: [-0.42, 0, 0], spine: [0.24, 0, 0], chest: [0.24, 0, 0], look: [0.3, 0], hand: [-0.14, 0.0, 0.41], blade: [-0.5, 0.45, 0.75], edge: [0, 1, 0], elbow: [-0.6, -0.9, 0], left: [1.4, 0.35, 0.05, 0.25], footL: foot(0.1, 0.44, 0, -0.4, 0.2), footR: foot(-0.1, 0.24, 0, -0.2, 0.09) });
/** 落地後單膝滑著煞住，左手撐地 */
const SKID = held({ at: [0, -0.4, -0.06], hips: [0.5, -0.35, 0], spine: [0.34, -0.05, 0], chest: [0.28, -0.05, 0], look: [0, 0], hand: [-0.3, -0.24, 0.16], blade: [-0.75, 0.15, 0.6], edge: [0, 1, 0], elbow: [-0.5, -0.5, -0.8], left: [1.35, 0.08, 0, 0.06], footL: foot(0.2, -0.4, 0.45, 0.85), footR: foot(-0.2, 0.3, -0.3) });
const DAZED = held({ ...hang(0.35, 0.1, 0.5, 0.3, 0.16), at: [0, -0.11, 0], hips: [0.14, -0.12, 0.03], spine: [0.2, 0, 0.05], chest: [0.22, 0, 0.04], look: [0.55, -0.1], left: [0.5, 0.12, 0.05, 0.12], footL: foot(0.12, 0.13, 0.25), footR: foot(-0.13, -0.1, -0.4) });
const SWAY = pose(DAZED, { at: [0.03, -0.14, 0.01], spine: [0.24, 0.05, -0.03], chest: [0.24, 0.03, -0.04], look: [0.65, 0.14], left: [0.62, 0.12, 0.05, 0.18] });
/** 單膝跪下，劍尖撐在地上；最後側身倒下 */
const KNEEL = held({ at: [0, -0.44, 0], hips: [0.12, -0.08, 0], spine: [0.26, 0, 0], chest: [0.24, 0, 0], look: [0.65, 0], hand: [-0.16, -0.32, 0.23], blade: [-0.42, -0.22, 0.85], edge: [0, 1, 0], elbow: [-0.6, -0.5, -0.8], left: [0.5, 0.16, 0.1, 0.15], footL: foot(0.11, -0.52, 0, 1.25), footR: foot(-0.11, -0.52, 0, 1.25) });
const FALLEN = held({ at: [0, -0.76, 0.22], hips: [1.48, 0, 0.04], spine: [0.02, 0, 0.04], chest: [-0.02, 0, 0], look: [1.25, 0.35], hand: [-0.12, -0.06, 0.36], blade: [0.35, 0.08, 0.9], edge: [0, 1, 0], elbow: [-1, 0.2, 0], left: [-0.05, 0.6, 0, 0.12], footL: foot(0.13, -0.7, 0, 1.4, -0.03), footR: foot(-0.14, -0.68, 0, 1.4, -0.03) });

/** @param {{duration:number}} dodge @returns {Record<string, [number, object][]>} 片段名稱 → 關鍵姿勢 */
export function aliceReactions({ duration: d }) {
  const { flinch, light, heavy, knockback } = HIT_REACTIONS;
  const daze = POISE.staggerDuration;
  return {
    dodge: step(d, GLIDE, GLIDE_STOP), dodge_back: step(d, BACK, BACK_STOP), dodge_left: step(d, LEFT, LEFT_STOP), dodge_right: step(d, RIGHT, RIGHT_STOP),
    hit_flinch: [[0, READY], [0.045, JOLT], [flinch.duration, READY]],
    hit_light: [[0, JOLT], [0.05, RECOIL], [0.17, RECOIL], [light.duration, READY]],
    hit_heavy: [[0, RECOIL], [0.1, REEL], [0.24, REEL], [0.38, REEL_LOW], [heavy.duration, READY]],
    hit_knockback: [[0, RECOIL], [0.08, LAUNCHED], [0.27, LAUNCHED], [0.42, SKID], [0.6, SKID], [knockback.duration, READY]],
    stunned: [[0, RECOIL], [0.22, DAZED], [0.5, SWAY], [0.8, DAZED], [daze - 0.22, DAZED], [daze, READY]], // 0.22～0.8 會被重複播放
    defeated: [[0, RECOIL], [0.45, KNEEL], [0.8, KNEEL], [1.25, FALLEN]],
  };
}

// ── 技能 ─────────────────
/** Q 群墨：劍尖壓到地上蘸墨，整條手臂往上畫一個大圓，最後往前一點，分身就從那一點跑出來 */
const DIP = slash(0.5, -0.55, -1, { lag: 0.2, sink: 0.8, extend: 0.9, body: 0.5, lean: 0.24, drop: -0.24, look: [0.16, 0.1], left: [-0.5, 0.4, 0.1, 0.35], footL: foot(0.12, 0.3, 0.1), footR: foot(-0.13, -0.26, -0.6, 0.4) });
const SCOOP = held({ at: [0, -0.1, 0.02], hand: [0.05, -0.16, 0.38], blade: [0.3, 0.3, 0.9], edge: [0, 1, 0], elbow: [-0.5, -1, 0], left: [-0.1, 0.7, 0, 0.25], footL: foot(0.11, 0.22, 0.1, 0.2), footR: foot(-0.12, -0.2, -0.55, 0.45) });
const SWOOP = held({ at: [0, 0.02, 0], hips: [-0.04, -0.25, 0], spine: [-0.05, -0.05, 0], chest: [-0.1, -0.1, 0], look: [-0.06, 0], hand: [-0.16, 0.34, 0.2], blade: [-0.35, 0.88, 0.1], edge: [1, 0.3, 0], elbow: [-0.15, -1, 0.2], left: [0.3, 0.9, 0, 0.2], footL: foot(0.09, 0.14, 0.1, 0.5), footR: foot(-0.1, -0.1, -0.5, 0.5) });
const DOT = held({ at: [0, -0.1, 0.04], hips: [0.06, 0.1, 0], spine: [0.02, 0.05, 0], chest: [0, 0.12, 0], look: [0, 0], hand: [0.03, -0.05, 0.42], blade: [0.03, 0.14, 1], edge: [0, 1, 0], elbow: [-0.1, -1, 0], left: [-0.5, 1.0, 0, 0.12], footR: foot(-0.1, 0.24, -0.05), footL: foot(0.11, -0.2, 0.7) });

/** E 銀流步：壓低上身貼著地滑過去，劍先往右一撇、再往左一捺，一筆連著寫 */
const SKATE = { lean: 0.3, drop: -0.27, body: 0.5, left: OPEN, footR: foot(-0.09, 0.46, -0.05), footL: foot(0.1, -0.5, 0.4, 0.9, 0.03) };
const SKATE2 = { ...SKATE, footR: foot(-0.1, -0.46, -0.4, 0.9, 0.03), footL: foot(0.1, 0.46, 0.05) };
const HALT = held({ ...hang(0.3, 0.3, 0.5, 0.5, 0.4), at: [0, -0.17, -0.08], hips: [0, -0.35, 0], spine: [0.05, -0.05, 0], chest: [0.02, -0.06, 0], left: [0.3, 0.45, 0.1, 0.3], footL: foot(0.12, 0.34, 0.2, -0.1), footR: foot(-0.13, -0.2, -0.7, 0.2) });

/**
 * 大招 萬筆歸一：單膝跪地，劍尖點在地上蘸滿墨 → 緩緩站起，劍身直立舉到面前（執筆）→ 劍尖往前一沉。
 * 每一刺 STAB_TIME 秒：現身、刺到底、收回；三種刺法輪流。最後一刺停住，再側身一甩，把劍上的墨甩乾淨
 */
const INKWELL = held({ at: [0, -0.4, 0], hips: [0.3, -0.1, 0], spine: [0.22, 0, 0], chest: [0.2, 0, 0], look: [0.5, 0], hand: [-0.08, -0.3, 0.31], blade: [0.1, -0.55, 0.83], edge: [0, 1, 0], elbow: [-0.7, -0.5, -0.5], left: HIP, footL: foot(0.12, 0.3, 0.1), footR: foot(-0.12, -0.42, 0, 1.2) });
const BRUSH = held({ at: [0, 0.035, 0], hips: [-0.04, -0.05, 0], spine: [-0.05, 0, 0], chest: [-0.09, 0, 0], look: [-0.06, 0], hand: [0.13, 0.1, 0.3], blade: [0.0, 1, 0.06], edge: [0, 0, -1], elbow: [-0.7, -0.9, 0.1], left: HIP, footL: foot(0.06, 0.04, 0.15, 0.55), footR: foot(-0.06, -0.05, -0.25, 0.6) });
/** 從高處往下刺、從低處往上刺 */
const HIGH_COIL = pose(COIL, { at: [0, 0, -0.06], hand: [-0.16, 0.0, 0.06], blade: [0.12, 0.08, 1], elbow: [-0.5, 0.0, -1] });
const HIGH = pose(LUNGE, { at: [0, -0.14, 0.16], hand: [0.06, -0.05, 0.43], blade: [0.03, 0.12, 1], left: [-0.8, 0.9, 0, 0.1] });
const LOW_COIL = pose(COIL, { at: [0, -0.24, -0.06], hips: [0.2, -0.7, 0], hand: [-0.12, -0.32, 0.1], blade: [0.12, 0.25, 1] });
const DEEP = pose(LUNGE, { at: [0, -0.33, 0.17], hips: [0.24, 0.5, 0], hand: [0.06, -0.12, 0.42], blade: [0.03, 0.16, 1], left: [-1.1, 0.25, 0, 0.1] });
/** 甩墨：側身站直，劍往右下方甩開 */
const FLICK = held({ at: [0, -0.03, -0.02], hips: [0, -0.75, 0], spine: [-0.03, -0.08, 0], chest: [-0.05, -0.12, 0], look: [-0.04, 0.05], hand: [-0.34, -0.25, 0.14], blade: [-0.75, -0.35, 0.5], edge: [0, 1, 0], elbow: [-0.5, -0.5, -0.6], left: HIP, footL: foot(0.1, 0.16, 0.1), footR: foot(-0.11, -0.12, -0.9) });
export const STAB_TIME = 0.22;
const HIT_AT = 0.08;
/** 最後一刺之後多久甩劍：空中所有筆畫在這一刻引爆 */
export const FLICK_AT = 0.45;
const TAU = Math.PI * 2;
const away = (p) => pose(p, { spin: [Math.PI] }); // 背對對手
const stab = (coil, hit, next) => [[0, coil], [HIT_AT, hit], [0.13, hit], [STAB_TIME, next]];

const SKILLS = {
  alice_q: ({ windup: w, active: v, recovery: r }) => [[0, READY], [w * 0.16, DRAW], [w * 0.36, DIP], [w * 0.46, DIP], [w * 0.62, SCOOP], [w * 0.82, SWOOP], [w + 0.02, DOT], [w + v + r * 0.4, DOT], [w + v + r, READY]],
  alice_e: ({ windup: w, active: v, recovery: r }) => [[0, READY], [w * 0.5, slash(0.5, -0.15, -1, { lag: 0.25, sink: 0.65, extend: 0.8, drop: -0.14 })], [w, slash(0.95, -0.12, -1, { ...SKATE, lag: 0.3 })], [w + v * 0.3, slash(-1.0, 0.05, -1, { ...SKATE, lag: 0.1 })], [w + v * 0.52, slash(-0.85, 0.1, 1, { ...SKATE2, lag: 0.3 })], [w + v * 0.85, slash(0.9, -0.15, 1, { ...SKATE2, lag: 0.1 })], [w + v + r * 0.3, HALT], [w + v + r * 0.5, HALT], [w + v + r, READY]],
  alice_u: ({ windup: w, active: v, recovery: r }) => [[0, READY], [w * 0.26, INKWELL], [w * 0.44, INKWELL], [w * 0.72, BRUSH], [w * 0.86, BRUSH], [w, COIL], [w + v + r, READY]],
};
/** @returns {[number, object][] | undefined} 沒有專屬動作的技能回傳 undefined */
export const aliceSkills = (def) => SKILLS[def.id]?.(def);
/** 大招的每一刺與收尾，不是招式定義，由大招的進度決定播哪一段。rest：最後一刺之後還有多久 */
export const aliceStabs = (rest) => ({
  alice_stab: stab(COIL, LUNGE, HIGH_COIL), alice_stab2: stab(HIGH_COIL, HIGH, LOW_COIL), alice_stab3: stab(LOW_COIL, DEEP, COIL),
  alice_u_end: [[0, COIL], [HIT_AT, DEEP], [0.15, DEEP], [0.29, away(BRUSH)], [0.38, away(BRUSH)], [FLICK_AT, away(FLICK)], [rest - 0.18, away(FLICK)], [rest, pose(READY, { spin: [TAU] })]],
});
