import { TAU } from './alderPoses.js';
import { CLIP_SPEED } from './animationClips.js';
import { bakeBow, bowPose } from './bowRig.js';
import { ethanReactions, ethanSkills } from './ethanActs.js';
import { CARRY, GUARD, draw, foot, pose } from './ethanPoses.js';
import { shotKeys, volleyKeys } from './ethanShots.js';
import { stride } from './gait.js';
import { choreograph } from './reachRig.js';

/**
 * 雷羽・伊森的專屬動作：側身拉弓，放箭的瞬間就是判定產生箭的瞬間。閃避、受擊與技能在 ethanActs.js。
 * 只換畫面，時間讀自攻擊定義。
 */
const RAISE = { pull: 0.03, turned: 0.8, reach: 0.5, high: 1.3 };
/** 第二箭：弓往右斜，往前踏一步補射 */
const CANTED = draw({ cant: 0.75, at: [0, -0.035, 0.05], hips: [0.06, -0.6, 0.03], footL: foot(0.08, 0.27, -0.15), footR: foot(-0.09, -0.19, -0.9, 0.35), high: 1.375, pull: 0.29 });
/** 第三段雙箭：弓放平，上身略往後仰 */
const flat = (pull) => draw({ cant: 1.2, at: [0, -0.03, -0.05], hips: [-0.05, -0.7, 0], spine: [-0.05, -0.18, 0], footL: foot(0.07, 0.24, -0.25, -0.12), footR: foot(-0.09, -0.16, -1.1), high: 1.385, pull });
/** 第四箭、重攻擊：拉到最滿，胸口打開，後腳撐住 */
const DEEP = draw({ cant: 0.06, pull: 0.37, at: [0, -0.05, -0.06], hips: [-0.06, -0.8, 0], spine: [-0.06, -0.2, 0], chest: [-0.06, -0.27, 0], footL: foot(0.07, 0.28, -0.3), footR: foot(-0.1, -0.24, -1.2), reach: 0.585 });
const OPEN = { hand: [-0.24, 0.08, -0.34], blade: [-0.2, 0.95, 0.2], elbow: [-0.6, 0.2, -0.7], at: [0, -0.045, -0.1] };

function idle(t) {
  const b = Math.sin((t / 2.8) * TAU);
  const s = Math.sin((t / 2.8) * TAU - 0.9);
  const g = GUARD;
  const add = (v, d) => v.map((x, i) => x + (d[i] ?? 0));
  return pose(g, { at: add(g.at, [s * 0.006, b * 0.006 - 0.004, 0]), spine: add(g.spine, [b * 0.012, 0, 0]), chest: add(g.chest, [b * 0.022, s * 0.012, 0]), look: add(g.look, [s * 0.012, b * 0.02]) });
}

/** 走路與跑步：上身站直。左手提弓、擺幅小；右手自然前後擺 */
function gait(phase, speed, period, g) {
  const { s, up, footL, footR } = stride(phase, speed, period, g);
  const at = ([a, b], k) => a + (b - a) * (k * 0.5 + 0.5);
  return bowPose(GUARD, {
    at: [Math.sin((phase - g.duty * 0.5) * TAU + Math.PI / 2) * 0.014, g.drop - up * g.sink, 0], hips: [g.lean, -s * g.twist, s * 0.03], spine: [g.lean * 0.3, s * g.twist * 0.9, 0], chest: [g.lean * 0.1, s * g.twist * 1.1, 0], look: [0.02, 0],
    grip: [0.29, g.grip - up * g.sink, 0.05 - s * g.carry], ...CARRY,
    hand: [-at(g.out, s), at(g.height, s), at(g.swing, s)], blade: [0.3, at(g.tip, s), 0.85], edge: [0, 1, 0.3], elbow: [-0.3, 0, -1], elbowL: [0.5, 0, -1], hold: [0], arrow: [0], footL, footR,
  });
}
const RUN = { duty: 0.24, reach: 0.28, roll: 1.65, strike: 0.9, kick: 0.3, fold: 0.75, lift: 0.26, sink: 0.022, lean: 0.14, drop: -0.03, twist: 0.13, width: 0.06, grip: 0.9, carry: 0.07, out: [0.1, 0.0], height: [-0.3, -0.2], swing: [-0.2, 0.25], tip: [-0.5, 0.1] };
const WALK = { duty: 0.5, reach: 0.3, roll: 1.25, strike: 0.9, kick: 0.02, fold: 0.25, lift: 0.04, sink: -0.028, lean: 0.0, drop: -0.034, twist: 0.08, width: 0.055, grip: 0.86, carry: 0.04, out: [0.07, 0.03], height: [-0.41, -0.39], swing: [-0.12, 0.15], tip: [-0.75, -0.5] };
const RUN_TIME = 0.56;
const WALK_TIME = 0.56;
/** 邊走邊射箭時的腳步，見 Footwork.js */
export const ETHAN_STEPS = Object.freeze({ gait: WALK, period: WALK_TIME, speed: CLIP_SPEED.walk, side: -1.1 });

function moves({ attacks, heavy, dash }) {
  const [a, b, c, d] = attacks;
  const spread = { at: [0, -0.03, 0.03] };
  const HIGH = draw({ tip: 0.95, pull: 0.1, at: [0, -0.02, -0.03], hips: [-0.06, -0.6, 0], reach: 0.5, high: 1.42, look: [-0.25, 0] });
  // 衝刺攻擊：跑動中側身放箭，重心在前腳
  const DASH = draw({ cant: 0.5, pull: 0.26, at: [0, -0.07, 0.06], hips: [0.1, -0.62, 0.04], footL: foot(0.08, 0.34, -0.1), footR: foot(-0.1, -0.3, -0.8, 0.7), high: 1.34 });
  return [
    [a, shotKeys(a, { full: draw(), nock: draw(RAISE), settle: spread })],
    [b, shotKeys(b, { full: CANTED, nock: draw({ ...RAISE, cant: 0.5 }) })],
    [c, volleyKeys(c, flat, { nock: draw({ ...RAISE, cant: 0.9 }) })],
    [d, shotKeys(d, { full: DEEP, nock: HIGH, after: OPEN })],
    [heavy, shotKeys(heavy, { full: DEEP, nock: HIGH, after: OPEN })],
    [dash, shotKeys(dash, { full: DASH, nock: draw({ ...RAISE, cant: 0.4, at: [0, -0.06, 0.04] }) })],
  ].map(([def, keys]) => [def, choreograph(keys)]);
}

/** @returns {import('three').AnimationClip[]} 與原本片段同名，用來取代它們 */
export function createEthanClips({ weapon, skills, dodge }, { run, walk, scale }) {
  const whole = (def) => def.windup + def.active + def.recovery;
  return [
    bakeBow('idle', 2.8, idle),
    bakeBow('walk', WALK_TIME, (t) => gait(t / WALK_TIME, walk / scale, WALK_TIME, WALK)),
    bakeBow('run', RUN_TIME, (t) => gait(t / RUN_TIME, run / scale, RUN_TIME, RUN)),
    ...Object.entries(ethanReactions(dodge)).map(([name, keys]) => bakeBow(name, keys.at(-1)[0], choreograph(keys))),
    ...skills.list.filter(ethanSkills).map((def) => bakeBow(def.id, whole(def), choreograph(ethanSkills(def)))),
    ...moves(weapon).map(([def, sample]) => bakeBow(def.id, whole(def), sample)),
  ];
}
