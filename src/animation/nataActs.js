import { HIT_REACTIONS, POISE } from '../config/balanceConfig.js';
import { TAU, foot, pose } from './alderPoses.js';
import { READY, trail } from './nataPoses.js';

/** 深淵・娜塔的閃避、受擊、倒下與技能。時間全部取自平衡設定與技能定義，這裡只決定樣子 */

// ── 閃避「沉流」：身體往下一沉，被水流帶著滑過去，劍拖在後面 ─────────────────
const OUT = [-0.32, -0.3, 0]; // 劍指向側面時手要離開裙子，柄尾才不會插進去
const GLIDE = { at: [0, -0.2, 0.06], look: [0.04, 0], e: -0.3 };
const FORWARD = trail({ ...GLIDE, hips: [0.42, -0.35, 0], spine: [0.1, -0.05, 0], chest: [0.02, -0.06, 0], left: [-0.6, 0.45, 0.1, 0.35], footL: foot(0.1, 0.42, 0.05, -0.12, 0.02), footR: foot(-0.11, -0.44, -0.3, 0.95, 0.02) });
const FORWARD_STOP = trail({ at: [0, -0.24, -0.04], hips: [0.16, -0.4, 0], left: [0.5, 0.5, 0.2, 0.5], e: -0.32, footL: foot(0.15, 0.36, 0.1), footR: foot(-0.17, -0.28, -0.6, 0.35) });
const BACK = trail({ hand: OUT, at: [0, -0.16, -0.08], hips: [-0.16, -0.3, 0], spine: [0.08, 0, 0], chest: [0.1, 0, 0], look: [0.06, 0], a: -1.75, e: -0.3, left: [1.0, 0.5, 0.2, 0.5], footL: foot(0.12, 0.4, 0, -0.2, 0.05), footR: foot(-0.14, -0.12, -0.4, 0.3, 0.02) });
const BACK_STOP = trail({ hand: OUT, at: [0, -0.24, 0.02], hips: [0.24, -0.35, 0], a: -1.9, e: -0.26, left: [0.8, 0.4, 0.2, 0.5], footL: foot(0.15, 0.32, 0.1), footR: foot(-0.18, -0.26, -0.6, 0.3) });
const LEFT = trail({ hand: OUT, at: [0.05, -0.19, 0], hips: [0.1, -0.25, -0.3], spine: [0.04, 0, -0.06], chest: [0, 0, 0.04], a: -1.85, e: -0.16, left: [0.2, 1.0, 0.1, 0.3], footL: foot(0.36, 0.12, 0.3, -0.05, 0.04), footR: foot(-0.26, -0.1, -0.4, 0.7, 0.02) });
const LEFT_STOP = trail({ hand: OUT, at: [0.05, -0.23, 0], hips: [0.14, -0.3, 0.14], a: -1.9, e: -0.28, left: [0.4, 0.5, 0.2, 0.5], footL: foot(0.28, 0.14, 0.3), footR: foot(-0.22, -0.14, -0.55, 0.3) });
const RIGHT = trail({ at: [-0.05, -0.19, 0], hips: [0.1, -0.35, 0.28], spine: [0.04, 0, 0.06], chest: [0, 0, -0.04], a: -2.1, e: -0.4, left: [0.1, 0.9, 0.1, 0.3], footR: foot(-0.34, 0.06, -0.4, -0.05, 0.04), footL: foot(0.26, -0.04, 0.2, 0.7, 0.02) });
const RIGHT_STOP = trail({ at: [-0.06, -0.23, 0], hips: [0.14, -0.4, -0.12], a: -2.2, e: -0.34, left: [0.4, 0.55, 0.2, 0.5], footR: foot(-0.3, -0.04, -0.65), footL: foot(0.22, 0.16, 0.2, 0.25) });
const glide = (d, go, stop) => [[0, go], [d * 0.34, go], [d * 0.6, stop], [d * 0.7, stop], [d - 0.03, READY], [d, READY]];

// ── 受擊 ─────────────────
const JOLT = trail({ at: [0, -0.05, -0.02], chest: [-0.07, -0.03, 0.04], look: [-0.06, 0.14], left: [0.1, 0.5, 0.2, 0.9] });
const RECOIL = trail({ at: [0, -0.09, -0.07], hips: [-0.1, -0.15, 0], spine: [-0.1, 0.1, 0.05], chest: [-0.12, 0.14, 0.05], look: [-0.22, 0.3], a: -2.1, e: -0.4, left: [0.7, 0.6, 0.1, 0.6], footL: foot(0.13, 0.16, 0.1), footR: foot(-0.17, -0.3, -0.7, 0.2) });
const REEL = trail({ at: [0.02, -0.16, -0.12], hips: [0.04, 0.3, 0.07], spine: [0.1, 0.18, 0.07], chest: [0.16, 0.2, 0.07], look: [0.14, 0.75], a: -1.8, e: -0.35, left: [0.6, 0.7, 0, 0.9], footL: foot(0.16, 0.14, 0.45, 0.1), footR: foot(-0.2, -0.28, -0.5, 0.25) });
const REEL_LOW = pose(REEL, { at: [0.02, -0.22, -0.09], spine: [0.18, 0.14, 0.05], chest: [0.22, 0.14, 0.05], look: [0.24, 0.5], left: [0.35, 0.45, 0.1, 0.5] });
const LAUNCHED = trail({ at: [0, -0.1, -0.12], hips: [-0.36, 0, 0], spine: [0.22, 0, 0], chest: [0.24, 0, 0], look: [0.3, 0], hand: [-0.3, -0.16, 0.24], a: -1.1, e: 0.2, elbow: [-0.6, -0.9, -0.1], left: [1.3, 0.45, 0.1, 0.4], footL: foot(0.12, 0.4, 0, -0.35, 0.16), footR: foot(-0.12, 0.22, 0, -0.2, 0.06) });
/** 落地後把劍斜插在身旁煞住 */
const SKID = trail({ at: [0, -0.36, -0.04], hips: [0.4, -0.3, 0], spine: [0.28, -0.05, 0], chest: [0.2, -0.05, 0], look: [0.04, 0], hand: [-0.34, -0.14, 0.16], a: -1.25, e: -0.36, elbow: [-0.7, -0.2, -0.5], left: [0.9, 0.3, 0.1, 0.35], footL: foot(0.18, -0.36, 0.4, 0.75), footR: foot(-0.2, 0.28, -0.35) });
const DAZED = trail({ at: [0, -0.15, 0], hips: [0.14, -0.12, 0.03], spine: [0.22, 0, 0.05], chest: [0.22, 0, 0.04], look: [0.6, -0.1], a: -2.2, e: -0.4, left: [0.5, 0.2, 0.1, 0.2], footL: foot(0.14, 0.14, 0.25), footR: foot(-0.16, -0.12, -0.45) });
const DAZED_SWAY = pose(DAZED, { at: [0.025, -0.18, 0.01], spine: [0.26, 0.05, -0.02], chest: [0.25, 0.03, -0.03], look: [0.7, 0.12], left: [0.62, 0.18, 0.1, 0.25] });
const KNEEL = trail({ at: [0, -0.44, 0], hips: [0.1, -0.08, 0], spine: [0.24, 0, 0], chest: [0.24, 0, 0], look: [0.7, 0], hand: [-0.26, -0.34, 0.06], a: -1.5, e: -0.16, left: [0.45, 0.2, 0.1, 0.2], footL: foot(0.12, -0.52, 0, 1.25), footR: foot(-0.13, -0.52, 0, 1.25) });
const FALLEN = trail({ at: [0, -0.74, 0.22], hips: [1.48, 0, 0.04], spine: [0.02, 0, 0.04], chest: [-0.02, 0, 0], look: [1.25, 0.35], hand: [-0.3, 0.02, 0.3], a: -0.8, e: 0.01, edge: [1, 0.2, 0], elbow: [-1, 0.2, 0], left: [-0.05, 0.6, 0, 0.15], footL: foot(0.13, -0.7, 0, 1.4, -0.03), footR: foot(-0.14, -0.68, 0, 1.4, -0.03) });

/** @param {{duration:number}} dodge @returns {Record<string, [number, object][]>} 片段名稱 → 關鍵姿勢 */
export function nataReactions({ duration }) {
  const { flinch, light, heavy, knockback } = HIT_REACTIONS;
  const daze = POISE.staggerDuration;
  return {
    dodge: glide(duration, FORWARD, FORWARD_STOP), dodge_back: glide(duration, BACK, BACK_STOP), dodge_left: glide(duration, LEFT, LEFT_STOP), dodge_right: glide(duration, RIGHT, RIGHT_STOP),
    hit_flinch: [[0, READY], [0.045, JOLT], [flinch.duration, READY]],
    hit_light: [[0, JOLT], [0.06, RECOIL], [0.18, RECOIL], [light.duration, READY]],
    hit_heavy: [[0, RECOIL], [0.14, REEL], [0.26, REEL], [0.4, REEL_LOW], [heavy.duration, READY]],
    hit_knockback: [[0, RECOIL], [0.08, LAUNCHED], [0.27, LAUNCHED], [0.42, SKID], [0.6, SKID], [knockback.duration, READY]],
    stunned: [[0, RECOIL], [0.22, DAZED], [0.5, DAZED_SWAY], [0.8, DAZED], [daze - 0.22, DAZED], [daze, READY]], // 0.22～0.8 會被重複播放
    defeated: [[0, RECOIL], [0.45, KNEEL], [0.8, KNEEL], [1.25, FALLEN]],
  };
}

// ── 技能：劍一直拖著，只動左手 ──────────────────────────────────────────────
/** Q 水壓牽引：左手往前一伸，水壓鋪過去；手往回一收，人就被拉過來 */
const REACH = trail({ at: [0, -0.1, 0.06], hips: [0.16, -0.62, 0], spine: [0.06, -0.1, 0], chest: [0.02, -0.12, 0], look: [0.02, 0], left: [1.5, 0.05, 0, 0.12], footL: foot(0.12, 0.34, 0.05), footR: foot(-0.17, -0.22, -0.7, 0.2) });
const YANK = trail({ at: [0, -0.13, -0.09], hips: [-0.06, 0.2, 0.04], spine: [-0.08, 0.1, 0], chest: [-0.1, 0.16, 0], look: [-0.02, 0], a: -1.95, left: [0.35, 0.35, 0.45, 2.1], footL: foot(0.13, 0.3, 0.05, -0.05), footR: foot(-0.18, -0.24, -0.7) });
/** E 深淵重壓：左手舉高，再慢慢往下按，像按住一個不聽話的東西 */
const LIFTED = trail({ at: [0, -0.005, -0.02], hips: [-0.05, -0.15, 0.04], spine: [-0.06, 0, 0.03], chest: [-0.12, 0.05, 0.04], look: [-0.22, 0.05], left: [2.75, 0.2, 0.1, 0.3] });
const PRESSING = trail({ at: [0, -0.07, 0.01], hips: [0.06, -0.25, 0], chest: [0, 0, 0], look: [0.06, 0.03], left: [1.6, 0.25, 0.1, 0.35] });
const PRESSED = trail({ at: [0, -0.13, 0.02], hips: [0.12, -0.3, 0], spine: [0.08, -0.03, 0], look: [0.12, 0.03], left: [1.15, 0.28, 0.05, 0.15], footL: foot(0.14, 0.24, 0.15), footR: foot(-0.17, -0.18, -0.6) });

/**
 * 大招 深淵漩渦：沉到最低、劍拖到最後面 → 拖著劍轉一整圈，把地上的水攪成漩渦 → 踮起腳、單手把劍指到天上，把深海叫下來
 * → 懶得再動手了：劍往身後一放，側過身打個呵欠，剩下的交給那隻水母
 */
const SINK = trail({ at: [-0.03, -0.37, -0.02], hips: [0.34, -0.75, 0], spine: [0.12, -0.15, 0], chest: [0.08, -0.16, 0], look: [0.05, 0], a: -2.7, e: -0.16, hand: [-0.24, -0.34, -0.12], left: [1.0, 0.15, 0.2, 0.4], footL: foot(0.2, 0.34, 0.1), footR: foot(-0.22, -0.3, -0.8, 0.45) });
const stir = (spin, k) => trail({ spin: [spin], at: [0, -0.3 + k * 0.16, 0], hips: [0.2 - k * 0.1, 0.05, 0.04], spine: [0.06, 0.06, 0], chest: [0.02, 0.1, 0], look: [0.04, 0.3], a: -1.62, e: -0.2 + k * 0.12, hand: [-0.42, -0.1, 0.02], elbow: [-0.3, -0.7, -0.6], left: [0.3, 1.05, 0, 0.3], footL: foot(0.15, 0.1, 0.2, 0.25, 0.01), footR: foot(-0.15, -0.1, -0.3, 0.5, 0.02) });
const SUMMON = trail({ spin: [TAU], at: [0, 0.02, 0], hips: [-0.06, -0.1, 0.03], spine: [-0.08, 0, 0], chest: [-0.14, 0.02, -0.04], look: [-0.3, 0.05], hand: [-0.13, 0.39, 0.06], a: 0.5, e: 1.4, edge: [0, 0.2, -1], elbow: [-0.9, 0.1, 0.35], left: [0.1, 1.15, 0, 0.25], footL: foot(0.1, 0.1, 0.15, 0.4), footR: foot(-0.11, -0.08, -0.35, 0.5) });
const LOWER = trail({ spin: [TAU], at: [0, -0.06, 0], hips: [0, -0.2, 0], hand: [-0.42, 0.02, 0.0], a: -1.55, e: 0.35, elbow: [-0.2, -0.9, -0.3], left: [0.8, 0.6, 0.3, 1.1] });
/** 側過身，手背掩著嘴打呵欠 */
const YAWN = trail({ spin: [TAU], at: [-0.03, -0.03, -0.01], hips: [-0.03, -0.55, 0.06], spine: [-0.06, -0.05, -0.03], chest: [-0.08, -0.05, -0.02], look: [-0.1, -0.25], a: -2.5, e: -0.44, left: [1.15, 0.05, 0.75, 2.15] });
const AGAIN = pose(READY, { spin: [TAU] });

const SKILLS = {
  nata_q: ({ windup: w, active: v, recovery: r, strike }) => [[0, READY], [w * 0.8, REACH], [w + strike.delay, REACH], [w + strike.delay + 0.16, YANK], [w + v + r * 0.25, YANK], [w + v + r, READY]],
  nata_e: ({ windup: w, active: v, recovery: r }) => [[0, READY], [w * 0.62, LIFTED], [w * 0.95, LIFTED], [w + v, PRESSING], [w + v + r * 0.4, PRESSED], [w + v + r * 0.5, PRESSED], [w + v + r - 0.03, READY], [w + v + r, READY]],
  nata_u: ({ windup: w, active: v, recovery: r }) => [[0, READY], [w * 0.24, SINK], [w * 0.32, SINK], [w * 0.46, stir(TAU * 0.3, 0)], [w * 0.62, stir(TAU * 0.8, 0.7)], [w * 0.72, stir(TAU, 1)], [w * 0.9, SUMMON], [w + v, SUMMON], [w + v + r * 0.22, LOWER], [w + v + r * 0.42, YAWN], [w + v + r * 0.7, YAWN], [w + v + r - 0.03, AGAIN], [w + v + r, AGAIN]],
};
/** @returns {[number, object][] | undefined} 沒有專屬動作的技能回傳 undefined */
export const nataSkills = (def) => SKILLS[def.id]?.(def);
