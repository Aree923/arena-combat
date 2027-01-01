import { HIT_REACTIONS, POISE } from '../config/balanceConfig.js';
import { COIL, RAD, READY, STAB, TAU, chop, foot, pose } from './alderPoses.js';

/** 焰心・阿爾的閃避、受擊、倒下與技能。時間全部取自平衡設定與技能定義，這裡只決定樣子 */

// ── 閃避 ──────────────────────────────────────────────
// 閃避的速度一開始最快，之後一路減到零，所以動作也分成三拍：蹬出去（騰空伸展）→ 落腳煞住（身體往反方向抵住）→ 站穩。
// 上半身始終面向對手；劍維持在身體右側，不會繞到背後再繞回來。

/** 往前：壓低身體竄出去，再用前腳煞住 */
const DIVE = pose(READY, {
  at: [0, -0.27, 0.06], hips: [0.64, 0, 0], spine: [0.16, 0, 0], chest: [0.04, 0, 0], look: [0.0, 0],
  hand: [-0.26, -0.28, -0.18], blade: [-0.84, -0.12, -0.36], elbow: [-0.5, 0.3, -0.8], left: [-0.75, 0.42, 0.1, 0.3],
  footL: foot(0.1, 0.46, 0, -0.2, 0.09), footR: foot(-0.1, -0.5, 0, 1.15, 0.12),
});
const DIVE_STOP = pose(READY, {
  at: [0, -0.31, -0.12], hips: [0.12, -0.35, 0], spine: [0.12, -0.08, 0], chest: [0.1, -0.1, 0], look: [0.04, 0],
  hand: [-0.32, -0.26, 0.06], blade: [-0.8, -0.2, 0.4], left: [0.75, 0.5, 0.2, 0.55], footL: foot(0.15, 0.4, 0.1, -0.12), footR: foot(-0.17, -0.3, -0.7, 0.5),
});
/** 往後：蹬地後跳，身體蜷起；落地用腳尖煞住，壓得很低 */
const HOP = pose(READY, {
  at: [0, -0.03, -0.1], hips: [0.05, -0.2, 0], spine: [0.26, 0, 0], chest: [0.24, 0, 0], look: [0.06, 0],
  hand: [-0.28, -0.24, 0.18], blade: [-0.62, -0.1, 0.78], elbow: [-0.6, -0.8, -0.3], left: [0.95, 0.45, 0.15, 0.5], footL: foot(0.14, 0.36, 0, -0.35, 0.2), footR: foot(-0.14, 0.12, -0.2, 0.3, 0.16),
});
const HOP_STOP = pose(READY, {
  at: [0, -0.37, 0.02], hips: [0.5, -0.32, 0], spine: [0.24, -0.06, 0], chest: [0.16, -0.08, 0], look: [0.0, 0],
  hand: [-0.36, -0.18, -0.02], blade: [-0.88, 0.0, 0.3], elbow: [-0.4, 0, -0.9], left: [0.9, 0.3, 0.05, 0.2], footL: foot(0.18, 0.34, 0.1), footR: foot(-0.2, -0.34, -0.6, 0.7),
});
/** 往左、往右：外側腳蹬地，整個人側傾騰出去；內側腳落地後往反方向壓住 */
const LEFT_LEAP = pose(READY, {
  at: [0.05, -0.17, 0], hips: [0.2, -0.12, -0.4], spine: [0.1, 0, -0.1], chest: [0.06, 0, -0.06], look: [0.02, 0.05],
  hand: [-0.35, -0.2, 0.05], blade: [-0.86, 0.02, 0.4], elbow: [-0.3, -0.6, -0.7], left: [0.3, 0.75, 0.1, 0.45], footL: foot(0.4, 0.12, 0.2, -0.1, 0.12), footR: foot(-0.31, -0.08, -0.2, 0.95, 0.08),
});
const LEFT_STOP = pose(READY, {
  at: [0.08, -0.33, 0], hips: [0.34, -0.2, 0.2], spine: [0.14, -0.05, 0.08], chest: [0.08, -0.06, 0.04], look: [0.02, 0],
  hand: [-0.3, -0.29, 0.1], blade: [-0.76, -0.24, 0.58], left: [0.55, 0.4, 0.2, 0.75], footL: foot(0.36, 0.12, 0.5), footR: foot(-0.3, -0.12, -0.5, 0.5),
});
const RIGHT_LEAP = pose(READY, {
  at: [-0.05, -0.17, 0], hips: [0.2, -0.3, 0.38], spine: [0.1, -0.05, 0.1], chest: [0.06, -0.05, 0.06], look: [0.02, 0],
  hand: [-0.2, -0.33, 0.18], blade: [-0.5, -0.24, 0.8], left: [-0.3, 0.42, 0.05, 0.35], footR: foot(-0.4, 0.1, -0.3, -0.1, 0.12), footL: foot(0.3, -0.06, 0.2, 0.95, 0.08),
});
const RIGHT_STOP = pose(READY, {
  at: [-0.08, -0.33, 0], hips: [0.34, -0.45, -0.2], spine: [0.14, -0.1, -0.08], chest: [0.08, -0.1, -0.04], look: [0.02, 0],
  hand: [-0.3, -0.29, 0.08], blade: [-0.72, -0.26, 0.6], left: [0.45, 0.62, 0.1, 0.6], footR: foot(-0.38, 0.0, -0.7), footL: foot(0.26, 0.16, 0.2, 0.35),
});
const dodgeKeys = (d, leap, stop) => [[0, leap], [d * 0.2, leap], [d * 0.46, stop], [d * 0.66, pose(stop, { at: [stop.at[0] * 0.6, stop.at[1] + 0.03, stop.at[2]] })], [d, READY]];

// ── 受擊 ──────────────────────────────────────────────
/** 上身被打得往後仰，頭甩開 */
const RECOIL = pose(READY, {
  at: [0, -0.11, -0.08], hips: [-0.12, -0.12, 0], spine: [-0.18, 0.14, 0.05], chest: [-0.2, 0.22, 0.06], look: [-0.28, 0.3],
  hand: [-0.24, -0.31, 0.14], blade: [-0.6, -0.3, 0.74], left: [0.6, 0.52, 0.1, 0.72], footL: foot(0.14, 0.14, 0.1), footR: foot(-0.16, -0.34, -0.7, 0.25),
});
const JOLT = pose(READY, { at: [0, -0.09, -0.03], spine: [-0.06, 0.02, 0.02], chest: [-0.08, 0.02, 0.03], look: [-0.1, 0.14], left: [0.3, 0.45, 0.2, 0.7] });
/** 重擊：整個人被打得轉過去，踉蹌退一步 */
const REEL = pose(READY, {
  at: [0.02, -0.17, -0.12], hips: [0.02, 0.42, 0.07], spine: [0.1, 0.26, 0.08], chest: [0.16, 0.3, 0.08], look: [0.12, 0.9],
  hand: [-0.36, -0.2, 0.12], blade: [-0.8, -0.2, 0.5], elbow: [-0.3, -1, -0.3], left: [0.15, 0.78, 0.0, 0.42], footL: foot(0.2, 0.08, 0.5, 0.15), footR: foot(-0.2, -0.38, -0.4, 0.45),
});
const REEL_LOW = pose(REEL, { at: [0.02, -0.23, -0.1], spine: [0.16, 0.2, 0.06], chest: [0.2, 0.2, 0.05], look: [0.22, 0.65], hand: [-0.28, -0.32, 0.1], blade: [-0.7, -0.35, 0.6], left: [0.35, 0.55, 0.1, 0.5] });
/** 擊飛：身體對折往後飛，手腳被甩在前面 */
const LAUNCHED = pose(READY, {
  at: [0, -0.1, -0.12], hips: [-0.42, 0, 0], spine: [0.26, 0, 0], chest: [0.26, 0, 0], look: [0.3, 0],
  hand: [-0.12, 0.02, 0.4], blade: [-0.35, 0.5, 0.8], elbow: [-0.5, -1, 0], left: [1.35, 0.35, 0.1, 0.35], footL: foot(0.12, 0.42, 0, -0.4, 0.2), footR: foot(-0.12, 0.24, 0, -0.2, 0.09),
});
/** 落地後左手撐地煞住 */
const SKID = pose(READY, {
  at: [0, -0.43, -0.08], hips: [0.56, -0.3, 0], spine: [0.46, -0.05, 0], chest: [0.4, -0.05, 0], look: [0.05, 0],
  hand: [-0.36, 0.06, -0.16], blade: [-0.86, 0.3, -0.2], elbow: [-0.4, 0.6, -0.6], left: [1.42, 0.06, 0.0, 0.06], footL: foot(0.22, -0.4, 0.45, 0.8), footR: foot(-0.24, 0.28, -0.35),
});
/** 失衡：垂頭喪氣，劍尖快碰到地 */
const DAZED = pose(READY, {
  at: [0, -0.17, 0], hips: [0.18, -0.12, 0.03], spine: [0.26, 0, 0.05], chest: [0.26, 0, 0.04], look: [0.62, -0.1],
  hand: [-0.1, -0.41, 0.12], blade: [-0.25, -0.52, 0.82], left: [0.6, 0.14, 0.1, 0.16], footL: foot(0.17, 0.17, 0.25), footR: foot(-0.17, -0.12, -0.4),
});
const DAZED_SWAY = pose(DAZED, { at: [0.025, -0.2, 0.01], spine: [0.3, 0.05, -0.02], chest: [0.29, 0.03, -0.03], look: [0.72, 0.12], left: [0.74, 0.12, 0.1, 0.22] });
/** 倒下：跪地，再往前趴倒 */
const KNEEL = pose(READY, {
  at: [0, -0.44, 0], hips: [0.12, -0.08, 0], spine: [0.3, 0, 0], chest: [0.28, 0, 0], look: [0.72, 0],
  hand: [-0.16, -0.36, 0.12], blade: [-0.5, -0.24, 0.83], left: [0.5, 0.16, 0.1, 0.15], footL: foot(0.12, -0.52, 0, 1.25), footR: foot(-0.12, -0.52, 0, 1.25),
});
const FALLEN = pose(READY, {
  at: [0, -0.76, 0.22], hips: [1.48, 0, 0.04], spine: [0.02, 0, 0.04], chest: [-0.02, 0, 0], look: [1.25, 0.35],
  hand: [-0.2, -0.03, 0.36], blade: [-0.35, 0.0, 0.94], edge: [1, 0.2, 0], elbow: [-1, 0.2, 0], left: [-0.05, 0.55, 0, 0.12], footL: foot(0.15, -0.7, 0, 1.4, -0.03), footR: foot(-0.17, -0.68, 0, 1.4, -0.03),
});

/** @param {{duration:number}} dodge @returns {Record<string, [number, object][]>} 片段名稱 → 關鍵姿勢 */
export function reactionKeys({ duration }) {
  const { flinch, light, heavy, knockback } = HIT_REACTIONS;
  const daze = POISE.staggerDuration;
  return {
    dodge: dodgeKeys(duration, DIVE, DIVE_STOP), dodge_back: dodgeKeys(duration, HOP, HOP_STOP), dodge_left: dodgeKeys(duration, LEFT_LEAP, LEFT_STOP), dodge_right: dodgeKeys(duration, RIGHT_LEAP, RIGHT_STOP),
    hit_flinch: [[0, READY], [0.045, JOLT], [flinch.duration, READY]],
    hit_light: [[0, JOLT], [0.05, RECOIL], [0.17, RECOIL], [light.duration, READY]],
    hit_heavy: [[0, RECOIL], [0.08, REEL], [0.22, REEL], [0.38, REEL_LOW], [heavy.duration, READY]],
    hit_knockback: [[0, RECOIL], [0.08, LAUNCHED], [0.27, LAUNCHED], [0.42, SKID], [0.6, SKID], [knockback.duration, READY]],
    stunned: [[0, RECOIL], [0.22, DAZED], [0.5, DAZED_SWAY], [0.8, DAZED], [daze - 0.22, DAZED], [daze, READY]], // 0.22～0.8 會被重複播放
    defeated: [[0, RECOIL], [0.45, KNEEL], [0.8, KNEEL], [1.25, FALLEN]],
  };
}

// ── 技能 ──────────────────────────────────────────────
/** Q 焰心附刃：劍橫在胸前，左手貼近劍身點燃，再往右下甩開 */
const KINDLE = pose(READY, {
  at: [0, -0.12, -0.02], hips: [0.06, 0.12, 0], spine: [0.04, 0.05, 0], chest: [0.06, 0.08, 0], look: [0.12, 0.12],
  hand: [0.04, -0.17, 0.27], blade: [0.8, 0.34, 0.42], edge: [0, 1, 0], elbow: [-0.8, -0.8, 0], left: [0.92, 0.16, 0.42, 1.05], footL: foot(0.13, 0.16, 0.1), footR: foot(-0.14, -0.14, -0.4),
});
const LIT = pose(KINDLE, { at: [0, -0.07, 0], look: [0.0, 0.05], hand: [0.02, -0.08, 0.34], blade: [0.3, 0.86, 0.42], left: [0.8, 0.3, 0.3, 0.95] });
const FLARE = pose(READY, {
  at: [0, -0.16, 0.02], hips: [0.06, -0.42, 0], spine: [-0.02, -0.12, 0], chest: [-0.1, -0.2, 0], look: [-0.04, 0],
  hand: [-0.35, -0.24, 0.09], blade: [-0.78, -0.3, 0.55], elbow: [-0.3, -1, -0.3], left: [-0.15, 0.7, 0.05, 0.35], footL: foot(0.17, 0.3, 0.1), footR: foot(-0.19, -0.26, -0.7, 0.2),
});

/** E 焰影突襲：整個人像箭一樣貼地刺出，再低身煞住 */
const LANCE = pose(STAB, {
  at: [0, -0.3, 0.12], hips: [0.62, 0.36, 0], spine: [0.1, 0.16, 0], chest: [-0.06, 0.3, 0], look: [-0.04, 0], hand: [0.05, -0.08, 0.43],
  left: [-0.95, 0.35, 0.05, 0.22], footR: foot(-0.1, 0.42, 0, -0.1, 0.06), footL: foot(0.12, -0.5, 0.2, 1.1, 0.1),
});
const BRAKE = pose(STAB, {
  at: [0, -0.33, 0.0], hips: [0.34, -0.1, 0], spine: [0.12, -0.05, 0], chest: [0.06, -0.12, 0], look: [0, 0], hand: [-0.3, -0.2, 0.25], blade: [-0.66, -0.12, 0.74],
  left: [0.1, 0.62, 0.1, 0.4], footR: foot(-0.15, 0.44, -0.1), footL: foot(0.17, -0.34, 0.5, 0.55),
});

/**
 * 大招 烈焰領域：壓低身體、左手抹過劍身點火 → 轉一整圈在地上畫出火環 → 雙手舉劍跳到最高 → 單膝跪地把劍插進地面，抬頭定格。
 * 之後的火劍陣與終焰由 FlameStage 演出
 */
const SMEAR = pose(READY, {
  at: [0, -0.31, -0.06], hips: [0.34, -0.9, 0], spine: [0.12, -0.2, 0], chest: [0.06, -0.24, 0], look: [-0.02, 0.06],
  hand: [-0.16, -0.16, -0.06], blade: [0.5, 0.1, 0.86], edge: [0, 1, 0.1], elbow: [-0.7, 0.3, -0.8], left: [0.95, 0.1, 0.75, 1.15],
  footL: foot(0.2, 0.4, 0.15), footR: foot(-0.22, -0.32, -0.9, 0.3),
});
const WIPED = pose(SMEAR, { at: [0, -0.34, -0.08], hand: [-0.22, -0.13, -0.14], blade: [0.3, 0.02, 0.95], left: [1.25, 0.5, 0.1, 0.25] });
/** 轉圈：劍貼著地面拖一整圈。a 為劍相對於身體的方向 */
const ring = (a, spin, change) => pose(READY, {
  at: [0, -0.24, 0.02], hips: [0.24, a * 0.2, 0.05], spine: [0.1, a * 0.14, 0.03], chest: [0.06, a * 0.22, 0], look: [0.05, a * 0.1],
  hand: [Math.sin(a - 0.3) * 0.4, -0.2, Math.cos(a - 0.3) * 0.38], blade: [Math.sin(a) * 0.96, -0.28, Math.cos(a) * 0.96], edge: [-Math.cos(a), 0.3, Math.sin(a)], elbow: [-0.35, -1, -0.15],
  left: [-0.35, 0.85, 0.1, 0.3], spin: [spin], footL: foot(0.2, 0.12, 0.1, 0.3, 0.02), footR: foot(-0.22, -0.1, -0.4, 0.5, 0.03), ...change,
});
const turned = (p) => pose(p, { spin: [TAU] });
const SKYWARD = chop(96 * RAD, {
  at: [0, -0.16, 0], hips: [0.06, -0.05, 0], spine: [-0.06, 0, 0], chest: [-0.1, 0, 0], look: [-0.3, 0], hand: [0.09, 0.28, 0.2], left: [2.3, 0.1, 0.3, 0.7], grab: [1], elbow: [-0.9, 0, 0.5],
  footL: foot(0.17, 0.16, 0.1), footR: foot(-0.18, -0.2, -0.3, 0.4),
});
const LEAP = chop(128 * RAD, {
  at: [0, 0.44, 0], hips: [-0.26, 0, 0], spine: [-0.2, 0, 0], chest: [-0.2, 0, 0], look: [0.4, 0], hand: [0.09, 0.33, 0.06], left: [2.5, 0.1, 0.3, 0.8], grab: [1], elbow: [-0.9, 0.1, 0.5],
  footL: foot(0.15, 0.16, 0.05, 0.9, 0.7), footR: foot(-0.16, -0.36, -0.1, 1.4, 0.62),
});
const PLUNGE = chop(10 * RAD, {
  at: [0, 0.16, 0.05], hips: [0.24, 0, 0], spine: [0.14, 0, 0], chest: [0.1, 0, 0], look: [0.3, 0], hand: [0.11, 0.1, 0.4], left: [1.8, 0.1, 0.3, 0.5], grab: [1], elbow: [-0.9, -0.3, 0.2],
  footL: foot(0.18, 0.36, 0.05, 0, 0.26), footR: foot(-0.2, -0.38, -0.3, 0.9, 0.22),
});
const PLANT = chop(-86 * RAD, {
  at: [0, -0.46, 0.06], hips: [0.42, 0, 0], spine: [0.16, 0, 0], chest: [0.1, 0, 0], look: [0.24, 0], hand: [0.13, -0.1, 0.38], edge: [0, 0, -1], left: [1.2, 0.1, 0.3, 0.4], grab: [1], elbow: [-0.9, -0.5, 0],
  footL: foot(0.22, 0.46, 0.15), footR: foot(-0.22, -0.4, -0.35, 1.0),
});
const STARE = pose(PLANT, { at: [0, -0.44, 0.05], hips: [0.34, 0, 0], chest: [0.02, 0, 0], look: [-0.14, 0], hand: [0.13, -0.14, 0.38] });
const DRAWN = pose(PLANT, { at: [0, -0.22, 0], hips: [0.2, -0.2, 0], look: [0, 0], hand: [-0.06, -0.2, 0.34], blade: [-0.12, -0.55, 0.82], left: [0.5, 0.3, 0.25, 0.6], grab: [0], elbow: [-0.6, -1, 0], roll: 0.5, footL: foot(0.17, 0.34, 0.1), footR: foot(-0.18, -0.3, -0.5, 0.5) });

const SKILLS = {
  ember_edge: ({ windup: w, active: v, recovery: r }) => [[0, READY], [w * 0.55, KINDLE], [w * 0.9, LIT], [w + 0.05, FLARE], [w + v + r * 0.35, FLARE], [w + v + r, READY]],
  ember_rush: ({ windup: w, active: v, recovery: r }) => [[0, READY], [w * 0.65, pose(COIL, { at: [0, -0.24, -0.08] })], [w + 0.035, LANCE], [w + v * 0.85, LANCE], [w + v + 0.07, BRAKE], [w + v + r * 0.5, BRAKE], [w + v + r, READY]],
  blazing_domain: ({ windup: w, active: v, recovery: r }) => [
    [0, READY], [w * 0.17, SMEAR], [w * 0.29, WIPED], [w * 0.4, ring(-0.9, 1.0)], [w * 0.49, ring(-0.2, 3.2)], [w * 0.58, ring(0.7, 5.2, { left: [0.5, 0.5, 0.25, 0.8] })], [w * 0.68, turned(SKYWARD)],
    [w * 0.84, turned(LEAP)], [w * 0.94, turned(PLUNGE)], [w + 0.01, turned(PLANT)], [w + 0.1, turned(STARE)], [w + v + r * 0.46, turned(STARE)], [w + v + r * 0.72, turned(DRAWN)], [w + v + r, turned(READY)],
  ],
};
/** @returns {[number, object][] | undefined} 沒有專屬動作的技能回傳 undefined */
export const skillKeys = (def) => SKILLS[def.id]?.(def);
