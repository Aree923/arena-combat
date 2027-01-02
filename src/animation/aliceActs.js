import { HIT_REACTIONS, POISE } from '../config/balanceConfig.js';
import { foot, pose } from './alderPoses.js';
import { READY, hang, held } from './alicePoses.js';

/** 白銀・艾莉絲的閃避、受擊、倒下。時間全部取自平衡設定，這裡只決定樣子。技能等新技能組定案後加在這裡 */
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
