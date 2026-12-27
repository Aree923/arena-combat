import { ATTACK1, STANCE } from './poses.js';

/**
 * 大招的專屬姿勢。角度規則與 poses.js 相同；只換動作，時間仍由技能定義決定，因此判定不變。
 * 每組為 { windup 起勢, charged 蓄滿, contact 出手, finish 維持 }。
 */
const pose = (overrides) => ({ ...STANCE, ...overrides });
const LOW = { at: [0, -0.3, 0.02], thighL: [-1.35, 0.1, 0.14], shinL: [1.45, 0, 0], footL: [-0.3, 0, 0], thighR: [0.05, -0.1, -0.16], shinR: [1.2, 0, 0], footR: [0.15, 0, 0] };
const WIDE = { at: [0, -0.16, 0], hips: [0, 0, 0], thighL: [-0.5, 0.25, 0.3], shinL: [0.75, 0, 0], footL: [-0.25, 0, -0.1], thighR: [-0.2, -0.25, -0.3], shinR: [0.6, 0, 0], footR: [-0.4, 0, 0.1] };
const TALL = { at: [0, 0, 0], hips: [0, 0, 0], thighL: [-0.12, 0, 0.05], shinL: [0.14, 0, 0], footL: [0, 0, 0], thighR: [0.08, 0, -0.05], shinR: [0.1, 0, 0], footR: [-0.12, 0, 0] };
const AIRY = { at: [0, 0.2, 0], hips: [0.08, 0, 0], thighL: [-0.55, 0, 0.04], shinL: [0.95, 0, 0], footL: [0.6, 0, 0], thighR: [0.1, 0, -0.04], shinR: [0.45, 0, 0], footR: [0.7, 0, 0] };

export const ULTIMATE_POSES = Object.freeze({
  /** 仰天：單手把武器指向天空，另一手向後 */
  sky: {
    windup: pose({ ...LOW, spine: [0.3, 0, 0], chest: [0.2, 0, 0], armR: [-0.6, 0.1, -0.35], foreR: [-0.9, 0, 0], handR: [1.6, 0, 0], armL: [-0.7, 0, 0.35], foreL: [-1, 0, 0] }),
    contact: pose({ ...TALL, spine: [-0.18, 0, 0], chest: [-0.24, 0, 0], neck: [-0.1, 0, 0], head: [-0.32, 0, 0], armR: [-2.95, 0, -0.18], foreR: [-0.08, 0, 0], handR: [1.4, 0, 0], armL: [0.45, 0, 0.75], foreL: [-0.35, 0, 0] }),
  },
  /** 結印：單膝跪地，左掌按地，武器橫在身側 */
  seal: {
    windup: pose({ ...TALL, armR: [-0.3, 0, -0.7], foreR: [-0.8, 0, 0], handR: [1.2, 0, 0], armL: [-2.5, 0, 0.2], foreL: [-0.4, 0, 0], chest: [-0.15, 0, 0] }),
    contact: pose({ ...LOW, at: [0, -0.46, 0.08], hips: [0.5, 0, 0], spine: [0.35, 0, 0], chest: [0.2, 0, 0], neck: [-0.35, 0, 0], head: [-0.4, 0, 0], thighL: [-1.85, 0, 0.16], shinL: [1.7, 0, 0], thighR: [-0.25, 0, -0.16], shinR: [1.8, 0, 0], footR: [0.5, 0, 0], armL: [-1.15, 0, 0.12], foreL: [-0.05, 0, 0], armR: [0.35, 0, -0.95], foreR: [-0.35, 0, 0], handR: [1.3, 0, 0] }),
  },
  /** 展翼：雙臂向兩側大開，挺胸 */
  spread: {
    windup: pose({ ...LOW, spine: [0.32, 0, 0], chest: [0.3, 0, 0], neck: [0.1, 0, 0], head: [0.15, 0, 0], armR: [-0.75, 0, -0.3], foreR: [-1.3, 0, 0], handR: [1.4, 0, 0], armL: [-0.75, 0, 0.3], foreL: [-1.4, 0, 0] }),
    contact: pose({ ...TALL, spine: [-0.16, 0, 0], chest: [-0.28, 0, 0], head: [-0.24, 0, 0], armR: [-0.1, 0, -1.6], foreR: [-0.12, 0, 0], handR: [0.8, 0, 0], armL: [-0.1, 0, 1.6], foreL: [-0.12, 0, 0] }),
  },
  /** 解放：沉身蓄力後雙臂向斜下方甩開 */
  cross: {
    windup: pose({ ...WIDE, at: [0, -0.24, 0], spine: [0.25, 0, 0], chest: [0.22, 0, 0], armR: [-1.15, 0, -0.25], foreR: [-1.2, 0, 0], handR: [1.1, 0, 0], armL: [-1.15, 0, 0.25], foreL: [-1.3, 0, 0], head: [0.12, 0, 0] }),
    contact: pose({ ...WIDE, spine: [-0.05, 0, 0], chest: [-0.2, 0, 0], head: [-0.12, 0, 0], armR: [0.35, 0, -0.95], foreR: [-0.1, 0, 0], handR: [1.5, 0, 0], armL: [0.35, 0, 0.95], foreL: [-0.1, 0, 0] }),
  },
  /** 指令：側身，左手筆直指向對手，武器收在身後 */
  point: {
    windup: pose({ ...TALL, hips: [0, -0.45, 0], chest: [0, -0.2, 0], head: [0, 0.5, 0], armL: [-2.2, 0, 0.3], foreL: [-1.1, 0, 0], armR: [0.3, 0, -0.45], foreR: [-0.5, 0, 0], handR: [1.6, 0, 0] }),
    contact: pose({ ...TALL, at: [0, -0.08, 0.04], hips: [0.05, -0.6, 0], spine: [0.05, -0.1, 0], chest: [0, -0.15, 0], neck: [0, 0.35, 0], head: [-0.05, 0.4, 0], thighL: [-0.55, 0.2, 0.08], shinL: [0.55, 0, 0], thighR: [0.4, -0.2, -0.12], shinR: [0.3, 0, 0], armL: [-1.6, 0.45, 0.05], foreL: [-0.02, 0, 0], armR: [0.6, 0, -0.55], foreR: [-0.3, 0, 0], handR: [1.9, 0, 0] }),
  },
  /** 指揮：武器高舉劃過頭頂，左手平壓 */
  conduct: {
    windup: pose({ ...TALL, hips: [0, 0.3, 0], chest: [0, 0.25, 0], head: [0, -0.4, 0], armR: [-1.6, 0.1, -0.4], foreR: [-0.7, 0, 0], handR: [0.9, 0, 0], armL: [-1.7, 0, 0.9], foreL: [-0.5, 0, 0] }),
    contact: pose({ ...TALL, at: [0, -0.06, 0], hips: [0, -0.25, 0], spine: [-0.05, 0, 0.08], chest: [-0.12, -0.1, 0.06], head: [-0.1, 0.25, 0], armR: [-2.55, 0, -0.65], foreR: [-0.25, 0, 0], handR: [0.9, 0, 0], armL: [-0.75, 0, 0.85], foreL: [-0.15, 0, 0], thighL: [-0.4, 0.1, 0.12], shinL: [0.4, 0, 0] }),
  },
  /** 浮空：腳尖離地，雙手微張向下 */
  float: {
    windup: pose({ ...LOW, spine: [0.2, 0, 0], armR: [-0.3, 0, -0.45], foreR: [-0.6, 0, 0], handR: [1.2, 0, 0], armL: [-0.3, 0, 0.45], foreL: [-0.7, 0, 0] }),
    contact: pose({ ...AIRY, spine: [-0.1, 0, 0], chest: [-0.2, 0, 0], head: [-0.2, 0, 0], armR: [0.1, 0, -1.05], foreR: [-0.25, 0, 0], handR: [1.4, 0, 0], armL: [0.1, 0, 1.05], foreL: [-0.25, 0, 0] }),
  },
  /** 居合：深蹲、武器收在腰後，再一閃橫揮 */
  draw: {
    windup: pose({ ...ATTACK1.windup, ...LOW, hips: [0.25, -0.55, 0], spine: [0.2, -0.2, 0], chest: [0.1, -0.2, 0], neck: [-0.1, 0.4, 0], head: [-0.1, 0.5, 0], armR: [0.35, -0.3, -0.5], foreR: [-0.5, 0, 0], handR: [1.8, 0, 0], armL: [-0.9, 0, 0.25], foreL: [-1, 0, 0] }),
    contact: ATTACK1.contact, finish: ATTACK1.finish,
  },
  /** 祈願：武器立於身前，左手貼近胸前，低頭後抬首 */
  clasp: {
    windup: pose({ ...TALL, spine: [0.12, 0, 0], chest: [0.12, 0, 0], neck: [0.15, 0, 0], head: [0.3, 0, 0], armR: [-0.95, 0.1, -0.2], foreR: [-1.05, 0, 0], handR: [0.35, 0, 0], armL: [-0.9, -0.1, 0.2], foreL: [-1.35, 0, 0] }),
    contact: pose({ ...TALL, spine: [-0.12, 0, 0], chest: [-0.16, 0, 0], head: [-0.28, 0, 0], armR: [-1.55, 0, -0.4], foreR: [-0.35, 0, 0], handR: [0.25, 0, 0], armL: [-1.55, 0, 0.4], foreL: [-0.4, 0, 0] }),
  },
});
/** raise 沿用原本的舉劍下劈，由 poses.js 的 ULTIMATE 提供 */
export const ULTIMATE_POSE_IDS = Object.freeze(['raise', ...Object.keys(ULTIMATE_POSES)]);
