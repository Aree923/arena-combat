import { TAU } from './alderPoses.js';
import { CLIP_SPEED } from './animationClips.js';
import { stride } from './gait.js';
import { elsaReactions, elsaSkills, reactionStones, shotKeys, shotStones, volleyKeys } from './elsaActs.js';
import { CARRY, GUARD, HOME, bakeElsa, bowPose, draw, foot, formation, pose } from './elsaPoses.js';
import { choreograph } from './reachRig.js';

/**
 * 水鏡・艾莎的專屬動作：角度只用直立、四十五度、水平三種，放箭後定住。六塊水晶石跟著每個動作換隊形。
 * 閃避、受擊與技能在 elsaActs.js。只換畫面，時間讀自攻擊定義。
 */
const RAISE = { pull: 0.03, turned: 0.72, reach: 0.5, high: 1.28 };
const FIRST = draw({});
/** 第二段：弓斜四十五度，往前踏一小步，兩箭一左一右 */
const SECOND = (pull) => draw({ cant: Math.PI / 4, pull, at: [0, -0.02, 0.03], hips: [0.03, -0.7, 0], footL: foot(0.05, 0.22, -0.1), footR: foot(-0.06, -0.16, -1.2, 0.3), high: 1.385 });
/** 第三段：弓完全水平 */
const THIRD = draw({ cant: -Math.PI / 2, pull: 0.32, at: [0, -0.02, -0.02], hips: [-0.02, -0.76, 0], footL: foot(0.05, 0.18, -0.15), footR: foot(-0.06, -0.15, -1.35), high: 1.37 });
/** 第四段、重攻擊：後腳踮起、拉到最滿；五支箭同時離弦 */
const DEEP = draw({ cant: 0, pull: 0.37, at: [0, -0.002, -0.03], hips: [-0.05, -0.84, 0], spine: [-0.06, -0.19, 0], chest: [-0.07, -0.25, 0], footL: foot(0.04, 0.23, -0.15), footR: foot(-0.06, -0.19, -1.4, 0.45), reach: 0.59 });
const OPEN = { hand: [-0.34, 0.1, -0.22], blade: [-0.7, 0.55, -0.3], edge: [0, 0.3, 1], elbow: [-0.5, 0, -0.85], at: [0, 0, -0.05], chest: [-0.12, -0.22, 0], look: [-0.04, 0] };

function idle(t) {
  const b = Math.sin((t / 3.2) * TAU);
  const s = Math.sin((t / 3.2) * TAU - 0.9);
  const g = GUARD;
  const add = (v, d) => v.map((x, i) => x + (d[i] ?? 0));
  return pose(g, { at: add(g.at, [s * 0.005, b * 0.005 - 0.003, 0]), spine: add(g.spine, [b * 0.01, 0, 0]), chest: add(g.chest, [b * 0.02, s * 0.01, 0]), look: add(g.look, [s * 0.01, b * 0.015]), hand: add(g.hand, [-b * 0.006, b * 0.006, 0]) });
}

/** 走路與跑步：上身挺直，弓直立提著；右手往外張、擺幅小，手臂自然下垂 */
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
export const ELSA_STEPS = Object.freeze({ gait: WALK, period: WALK_TIME, speed: CLIP_SPEED.walk, side: -1.1 });

/** 待機時六塊水晶石輪流上下浮動；走路時跟在後面，跑步時往後拖 */
const hover = (period) => (t) => HOME.map(([x, y, z, , size], i) => { const a = (t / period) * TAU + (i % 3) * 1.2 + (i > 2 ? Math.PI : 0); return [x, y + Math.sin(a) * 0.018, z, Math.sin(a + 1) * 0.05, size]; });
const drift = (period, back) => { const line = formation((s, row, i, [x, y, z]) => [x * (1 - back * 0.5), y, z - back, 0]); return (t) => line.map(([x, y, z, , size], i) => { const a = (t / period) * TAU + (i % 3) * 0.9; return [x, y + Math.sin(a) * 0.014, z + Math.cos(a) * 0.01, -Math.sign(x) * back * 0.8, size]; }); };

function moves({ attacks, heavy, dash }) {
  const [a, b, c, d] = attacks;
  const HIGH = draw({ tip: 0.95, pull: 0.08, at: [0, 0, -0.02], hips: [-0.04, -0.66, 0], reach: 0.5, high: 1.42, look: [-0.22, 0] });
  // 衝刺攻擊：前腳直直釘住，上身不晃
  const DASH = draw({ pull: 0.3, at: [0, -0.05, 0.04], hips: [0.05, -0.68, 0], footL: foot(0.06, 0.3, -0.05), footR: foot(-0.07, -0.32, -1.1, 0.8, 0.05), high: 1.35 });
  return [
    [a, shotKeys(a, { full: FIRST, nock: draw({ ...RAISE, turned: 1, hips: [0, -0.8, 0] }) }), 0.8],
    [b, volleyKeys(b, SECOND, { nock: draw({ ...RAISE, cant: Math.PI / 4 }) }), 0.9],
    [c, shotKeys(c, { full: THIRD, nock: draw({ ...RAISE, cant: -1.1 }) }), 1],
    [d, volleyKeys(d, () => DEEP, { nock: HIGH, after: OPEN }), 1.7],
    [heavy, shotKeys(heavy, { full: DEEP, nock: HIGH, after: OPEN }), 1.9],
    [dash, shotKeys(dash, { full: DASH, nock: draw({ ...RAISE, at: [0, -0.03, 0.03] }) }), 1],
  ].map(([def, keys, power]) => [def, choreograph(keys), power]);
}

/** @returns {import('three').AnimationClip[]} 與原本片段同名，用來取代它們 */
export function createElsaClips({ weapon, skills, dodge }, { run, walk, scale }) {
  const whole = (def) => def.windup + def.active + def.recovery;
  return [
    bakeElsa('idle', 3.2, idle, hover(3.2)),
    bakeElsa('walk', WALK_TIME, (t) => gait(t / WALK_TIME, walk / scale, WALK_TIME, WALK), drift(WALK_TIME, 0.03)),
    bakeElsa('run', RUN_TIME, (t) => gait(t / RUN_TIME, run / scale, RUN_TIME, RUN), drift(RUN_TIME, 0.15)),
    ...Object.entries(elsaReactions(dodge)).map(([name, keys]) => bakeElsa(name, keys.at(-1)[0], choreograph(keys), reactionStones(name, keys.at(-1)[0]))),
    ...skills.list.filter(elsaSkills).map((def) => { const [keys, stones] = elsaSkills(def); return bakeElsa(def.id, whole(def), choreograph(keys), stones); }),
    ...moves(weapon).map(([def, sample, power]) => bakeElsa(def.id, whole(def), sample, shotStones(def, power))),
  ];
}
