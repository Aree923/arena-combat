import { RAD, READY, TAU, axePose, chop, foot, sweep } from './leiaPoses.js';
import { DRIVE, FALL, IMPACT, LOAD } from './leiaActs.js';

/**
 * 大招「終章・萬軍」：單手拖斧壓到最低 → 大開雙臂舉斧高唱 → 三記越來越重的重劈 → 單膝跪地定格。
 * 第一記躍劈、第二記轉一整圈再劈、第三記跳到最高。落地的時刻都取自技能定義，這裡只決定樣子。
 */
const COIL = axePose(LOAD, { at: [-0.03, -0.36, -0.05], hips: [0.36, -0.85, 0], spine: [0.12, -0.24, 0], chest: [0.05, -0.3, 0], look: [-0.02, 0.1], grip: [-0.36, 0.74, 0.0], aim: [-0.62, -0.02, -0.78], grab: [0], left: [1.3, 0.3, 0.1, 0.2], footL: foot(0.22, 0.42, 0.1), footR: foot(-0.28, -0.36, -0.9) });
/** 從地面往上掄的途中 */
const HOIST = axePose(READY, { at: [0, -0.16, 0], hips: [0.1, -0.35, 0], spine: [0, -0.1, 0], chest: [-0.06, -0.1, 0], look: [-0.15, 0], grip: [-0.34, 1.25, 0.3], aim: [-0.45, 0.45, 0.77], cut: [-0.2, 0.8, -0.5], elbow: [-0.8, -0.4, 0], grab: [0], left: [0.5, 0.7, 0.1, 0.5], footL: foot(0.3, 0.24, 0.3), footR: foot(-0.32, -0.22, -0.6) });
const ROAR = chop(92 * RAD, { at: [0, -0.1, -0.02], hips: [-0.1, 0.05, 0], spine: [-0.16, 0, 0], chest: [-0.2, 0, 0], look: [-0.46, 0], grip: [-0.15, 1.6, 0.1], elbow: [-0.9, 0, 0.4], grab: [0], left: [0.25, 1.5, 0, 0.35], footL: foot(0.34, 0.12, 0.4), footR: foot(-0.34, -0.14, -0.55) });
const ROAR_UP = axePose(ROAR, { at: [0, -0.06, -0.03], chest: [-0.24, 0, 0], look: [-0.54, 0], grip: [-0.15, 1.67, 0.09], left: [0.3, 1.62, 0, 0.2] });
const LEAP = chop(128 * RAD, { at: [0, 0.2, 0], hips: [-0.18, 0, 0], spine: [-0.16, 0, 0], chest: [-0.18, 0, 0], look: [0.24, 0], grip: [-0.02, 1.8, 0.1], elbow: [-0.9, 0.1, 0.5], footL: foot(0.18, 0.2, 0.05, 0.4, 0.38), footR: foot(-0.2, -0.34, -0.2, 1.0, 0.34) });
const DEEP = axePose(IMPACT, { at: [0, -0.37, 0.13], hips: [0.55, 0, 0], grip: [-0.01, 0.7, 0.54] });
/** 第二記：從地上拖起斧頭，整個人向左轉一圈 */
const WIDE = { footL: foot(0.22, 0.1, 0.1, 0.3, 0.02), footR: foot(-0.24, -0.06, -0.3, 0.4, 0.04) };
const RIP = sweep(-1.0, -0.06, 1, { spin: 0.4, drop: -0.3, h: 0.86, r: 0.4, lead: 0.1, lean: 0.34, ...WIDE });
const TURN = sweep(-0.7, 0.35, 1, { spin: 3.3, drop: -0.16, h: 1.14, r: 0.38, lead: 0.1, ...WIDE });
const CREST = chop(74 * RAD, { at: [0, -0.02, 0.02], hips: [0, 0.1, 0], spine: [0, 0, 0], chest: [-0.06, 0, 0], grip: [-0.02, 1.44, 0.34], elbow: [-0.9, -0.2, 0.2], spin: [5.5], footL: foot(0.19, 0.3, 0.1, 0.2, 0.08), footR: foot(-0.21, -0.32, -0.4, 0.6, 0.05) });
/** 第三記：跳到最高，斧頭整個甩到背後 */
const GATHER = chop(36 * RAD, { at: [0, -0.3, 0.02], hips: [0.34, 0, 0], spine: [0.1, 0, 0], chest: [0.02, 0, 0], grip: [-0.02, 1.0, 0.46], elbow: [-0.9, -0.4, 0], footL: foot(0.19, 0.34, 0.1), footR: foot(-0.21, -0.34, -0.5, 0.4) });
const SKY = chop(146 * RAD, { at: [0, 0.46, 0], hips: [-0.3, 0, 0], spine: [-0.2, 0, 0], chest: [-0.2, 0, 0], look: [0.42, 0], grip: [-0.02, 2.06, 0.02], elbow: [-0.9, 0.2, 0.5], footL: foot(0.18, 0.16, 0.05, 0.9, 0.74), footR: foot(-0.2, -0.36, -0.1, 1.4, 0.66) });
const PLUNGE = chop(50 * RAD, { at: [0, 0.14, 0.08], hips: [0.24, 0, 0], spine: [0.12, 0, 0], chest: [0.1, 0, 0], look: [0.2, 0], grip: [-0.01, 1.52, 0.44], footL: foot(0.19, 0.42, 0.05, 0, 0.26), footR: foot(-0.21, -0.38, -0.3, 0.9, 0.22) });
/** 收尾定格：單膝跪地，斧頭嵌在地裡，抬頭看著對手 */
const SMASH = chop(-27 * RAD, { pole: [0.97, -0.2, 0.18], at: [0, -0.47, 0.1], hips: [0.5, 0, 0], spine: [0.18, 0, 0], chest: [0.1, 0, 0], look: [0.04, 0], grip: [-0.01, 0.62, 0.54], elbow: [-0.85, -0.1, -0.4], footL: foot(0.24, 0.5, 0.15), footR: foot(-0.26, -0.42, -0.4, 1.0) });
const STARE = axePose(SMASH, { at: [0, -0.49, 0.11], chest: [0.02, 0, 0], look: [-0.14, 0] });
const RISE = axePose(READY, { at: [0, -0.24, 0.04], hips: [0.26, -0.24, 0], spine: [0.08, -0.06, 0], grip: [-0.06, 0.94, 0.5], aim: [-0.2, 0.2, 0.95], cut: [-0.1, -0.95, 0.2], pole: [0.97, -0.2, 0.18] });

/** 三次落地的時刻 */
export const poundTimes = ({ windup, strike, waves }) => Array.from({ length: waves.count }, (_, i) => windup + strike.delay + i * waves.interval);

export function anthemKeys(def) {
  const { windup: w, active, recovery } = def;
  const [a, b, c] = poundTimes(def);
  const end = w + active + recovery;
  const round = (pose) => axePose(pose, { spin: [pose.spin[0] + TAU] }); // 第二記轉完一圈之後
  return [
    [0, READY], [w * 0.34, COIL], [w * 0.5, COIL], [w * 0.7, HOIST], [w * 0.9, ROAR], [a - 0.27, ROAR_UP],
    [a - 0.15, LEAP], [a - 0.07, FALL], [a - 0.035, DRIVE], [a, IMPACT], [a + 0.06, DEEP],
    [a + 0.12, RIP], [a + 0.21, TURN], [b - 0.07, CREST], [b - 0.03, round(DRIVE)], [b, round(IMPACT)], [b + 0.05, round(DEEP)],
    [b + 0.1, round(GATHER)], [b + 0.2, round(SKY)], [c - 0.07, round(PLUNGE)], [c - 0.03, round(DRIVE)], [c, round(SMASH)], [c + 0.07, round(STARE)], [c + 0.17, round(STARE)],
    [c + 0.17 + (end - c - 0.17) * 0.5, round(RISE)], [end, round(READY)],
  ];
}
