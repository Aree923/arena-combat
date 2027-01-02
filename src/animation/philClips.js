import { TAU } from './alderPoses.js';
import { CLIP_SPEED } from './animationClips.js';
import { bakeBow, bowPose } from './bowRig.js';
import { stride } from './gait.js';
import { philReactions, philSkills, shotKeys, volleyKeys } from './philActs.js';
import { CARRY, GUARD, draw, foot, pose } from './philPoses.js';
import { choreograph } from './reachRig.js';

/**
 * 鳳羽・菲爾的專屬動作：挺直、從容，手臂像翅膀一樣開合。閃避、受擊與技能在 philActs.js。
 * 只換畫面，時間讀自攻擊定義。
 */
const RAISE = { pull: 0.03, turned: 0.8, reach: 0.5, high: 1.3 };
const twin = (pull, i) => draw({ cant: -0.12 + i * 0.3, pull });
/** 第二段：弓反過來往右斜，往前輕踏一步 */
const twinB = (pull, i) => draw({ cant: 0.65 - i * 0.3, pull, at: [0, -0.02, 0.04], hips: [0.04, -0.6, 0.03], footL: foot(0.06, 0.22, -0.15), footR: foot(-0.08, -0.16, -0.9, 0.35), high: 1.385 });
/** 第三箭：弓放平在胸前，追蹤的火羽 */
const LEVEL = draw({ cant: -1.15, pull: 0.32, at: [0, -0.02, -0.03], hips: [-0.03, -0.72, 0], chest: [-0.07, -0.25, 0], footL: foot(0.05, 0.18, -0.25, -0.1), footR: foot(-0.08, -0.14, -1.1), high: 1.39 });
/** 第四箭、重攻擊：踮起後腳、胸口完全打開，拉到最滿；放箭後雙臂展開成翅膀 */
const DEEP = draw({ cant: 0.04, pull: 0.37, at: [0, -0.005, -0.04], hips: [-0.06, -0.8, 0], spine: [-0.07, -0.2, 0], chest: [-0.09, -0.27, 0], footL: foot(0.05, 0.22, -0.3), footR: foot(-0.08, -0.18, -1.2, 0.45), reach: 0.585 });
const WING = { hand: [-0.36, 0.2, -0.18], blade: [-0.75, 0.6, -0.2], edge: [0, 0.3, 1], elbow: [-0.4, -0.2, -0.8] };
const OPEN = { ...WING, at: [0, 0, -0.06], chest: [-0.14, -0.2, 0], look: [-0.05, 0] };

function idle(t) {
  const b = Math.sin((t / 3.2) * TAU);
  const s = Math.sin((t / 3.2) * TAU - 0.9);
  const g = GUARD;
  const add = (v, d) => v.map((x, i) => x + (d[i] ?? 0));
  return pose(g, { at: add(g.at, [s * 0.005, b * 0.005 - 0.003, 0]), spine: add(g.spine, [b * 0.01, 0, 0]), chest: add(g.chest, [b * 0.02, s * 0.01, 0]), look: add(g.look, [s * 0.01, b * 0.015]), hand: add(g.hand, [-0.012 - b * 0.014, b * 0.012, 0]) });
}

/** 走路與跑步：上身挺直，弓直立提著；右手往外張、擺幅小，衣袖的羽翼順著風往後 */
function gait(phase, speed, period, g) {
  const { s, up, footL, footR } = stride(phase, speed, period, g);
  const at = ([a, b], k) => a + (b - a) * (k * 0.5 + 0.5);
  return bowPose(GUARD, {
    at: [Math.sin((phase - g.duty * 0.5) * TAU + Math.PI / 2) * 0.012, g.drop - up * g.sink, 0], hips: [g.lean, -s * g.twist, s * 0.03], spine: [g.lean * 0.2, s * g.twist * 0.9, 0], chest: [-0.03, s * g.twist * 1.1, 0], look: [0.01, 0],
    grip: [g.wide, g.grip - up * g.sink, g.ahead - s * g.carry], ...CARRY,
    hand: [-at(g.out, s), at(g.height, s), at(g.swing, s)], blade: [-0.35, at(g.tip, s), 0.8], edge: [0, 1, 0.3], elbow: [-0.55, 0, -1], elbowL: [0.7, -0.1, -0.8], hold: [0], arrow: [0], footL, footR,
  });
}
const RUN = { duty: 0.24, reach: 0.28, roll: 1.65, strike: 0.9, kick: 0.3, fold: 0.75, lift: 0.26, sink: 0.022, lean: 0.12, drop: -0.028, twist: 0.1, width: 0.058, wide: 0.37, grip: 1.03, ahead: 0.16, carry: 0.05, out: [0.23, 0.18], height: [-0.27, -0.24], swing: [-0.24, 0.1], tip: [-0.35, 0.0] };
const WALK = { duty: 0.5, reach: 0.3, roll: 1.25, strike: 0.9, kick: 0.02, fold: 0.25, lift: 0.04, sink: -0.026, lean: 0, drop: -0.03, twist: 0.07, width: 0.055, wide: 0.24, grip: 0.85, ahead: 0.035, carry: 0.06, out: [0.085, 0.075], height: [-0.435, -0.435], swing: [-0.1, 0.1], tip: [-0.95, -0.9] };
const RUN_TIME = 0.56;
const WALK_TIME = 0.56;
/** 邊走邊射箭時的腳步，見 Footwork.js */
export const PHIL_STEPS = Object.freeze({ gait: WALK, period: WALK_TIME, speed: CLIP_SPEED.walk, side: -1.1 });

function moves({ attacks, heavy, dash }) {
  const [a, b, c, d] = attacks;
  const HIGH = draw({ tip: 0.95, pull: 0.08, at: [0, 0, -0.02], hips: [-0.05, -0.6, 0], reach: 0.5, high: 1.43, look: [-0.25, 0] });
  // 衝刺攻擊：滑翔後前腳點地，身體微微前傾放箭，後腳往後抬起
  const DASH = draw({ cant: 0.05, pull: 0.3, at: [0, -0.03, 0.05], hips: [0.08, -0.6, 0.04], footL: foot(0.06, 0.24, -0.1), footR: foot(-0.08, -0.36, -0.7, 1.1, 0.12), high: 1.36 });
  return [
    [a, volleyKeys(a, twin, { nock: draw(RAISE) })],
    [b, volleyKeys(b, twinB, { nock: draw({ ...RAISE, cant: 0.5 }) })],
    [c, shotKeys(c, { full: LEVEL, nock: draw({ ...RAISE, cant: -0.8 }) })],
    [d, shotKeys(d, { full: DEEP, nock: HIGH, after: OPEN })],
    [heavy, shotKeys(heavy, { full: DEEP, nock: HIGH, after: OPEN })],
    [dash, shotKeys(dash, { full: DASH, nock: draw({ ...RAISE, at: [0, -0.02, 0.03] }) })],
  ].map(([def, keys]) => [def, choreograph(keys)]);
}

/** @returns {import('three').AnimationClip[]} 與原本片段同名，用來取代它們 */
export function createPhilClips({ weapon, skills, dodge }, { run, walk, scale }) {
  const whole = (def) => def.windup + def.active + def.recovery;
  return [
    bakeBow('idle', 3.2, idle),
    bakeBow('walk', WALK_TIME, (t) => gait(t / WALK_TIME, walk / scale, WALK_TIME, WALK)),
    bakeBow('run', RUN_TIME, (t) => gait(t / RUN_TIME, run / scale, RUN_TIME, RUN)),
    ...Object.entries(philReactions(dodge)).map(([name, keys]) => bakeBow(name, keys.at(-1)[0], choreograph(keys))),
    ...skills.list.filter(philSkills).map((def) => bakeBow(def.id, whole(def), choreograph(philSkills(def)))),
    ...moves(weapon).map(([def, sample]) => bakeBow(def.id, whole(def), sample)),
  ];
}
