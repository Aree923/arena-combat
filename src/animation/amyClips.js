import { TAU } from './alderPoses.js';
import { amyReactions, amySkills } from './amyActs.js';
import { GUARD, aimed, foot, gunPose, reach } from './amyPoses.js';
import { gunKeys } from './amyShots.js';
import { CLIP_SPEED } from './animationClips.js';
import { stride } from './gait.js';
import { bakeReach, choreograph } from './reachRig.js';

/**
 * 雨星・艾米的專屬動作：站直、雙手持槍，開槍的瞬間就是判定產生子彈的瞬間。閃避、受擊與技能在 amyActs.js。
 * 只換畫面，時間讀自攻擊定義。
 */
const add = (v, d) => v.map((x, i) => x + (d[i] ?? 0));

function idle(t) {
  const b = Math.sin((t / 2.6) * TAU);
  const s = Math.sin((t / 2.6) * TAU - 0.9);
  const g = GUARD;
  return gunPose(g, { at: add(g.at, [s * 0.008, b * 0.003 - 0.002, 0]), hips: add(g.hips, [0, 0, s * 0.012]), spine: add(g.spine, [b * 0.01, 0, -s * 0.01]), chest: add(g.chest, [b * 0.02, s * 0.014, 0]), look: add(g.look, [s * 0.012, b * 0.025]), grip: add(g.grip, [0, b * 0.006, 0]) });
}

/** 走路與跑步：上身站直，腳步輕。右手提槍、擺幅小；左手自然前後擺 */
function gait(phase, speed, period, g) {
  const { s, up, footL, footR } = stride(phase, speed, period, g);
  const at = ([a, b], k) => a + (b - a) * (k * 0.5 + 0.5);
  return gunPose(GUARD, {
    at: [Math.sin((phase - g.duty * 0.5) * TAU + Math.PI / 2) * 0.014, g.drop - up * g.sink, 0], hips: [g.lean, -s * g.twist, s * 0.035], spine: [g.lean * 0.3, s * g.twist * 0.9, -s * 0.02], chest: [g.lean * 0.1, s * g.twist * 1.1, 0], look: [0.02, 0],
    grip: [g.grip[0], g.grip[1] - up * g.sink + s * 0.012, g.grip[2] + s * g.carry], aim: g.aim, top: [0.1, 0.5, 0.8], elbow: [-0.45, -0.1, -1],
    handL: [at(g.out, s), at(g.height, s), at(g.swing, s)], bladeL: [-0.2, at(g.tip, s), 0.9], edgeL: [0, 1, 0.3], elbowL: [0.3, 0, -1], footL, footR,
  });
}
const RUN = { duty: 0.24, reach: 0.28, roll: 1.6, strike: 0.8, kick: 0.28, fold: 0.75, lift: 0.25, sink: 0.022, lean: 0.11, drop: -0.028, twist: 0.13, width: 0.066, grip: [-0.24, 1.03, 0.2], carry: 0.07, aim: [0.12, -0.55, 0.85], out: [0.02, 0.1], height: [-0.2, -0.3], swing: [0.25, -0.2], tip: [0.35, -0.3] };
const WALK = { duty: 0.5, reach: 0.3, roll: 1.2, strike: 0.85, kick: 0.02, fold: 0.25, lift: 0.045, sink: -0.026, lean: 0, drop: -0.032, twist: 0.07, width: 0.074, grip: [-0.24, 0.97, 0.16], carry: 0.035, aim: [0.1, -0.75, 0.65], out: [0.05, 0.09], height: [-0.38, -0.41], swing: [0.15, -0.13], tip: [0.1, -0.4] };
const RUN_TIME = 0.54;
const WALK_TIME = 0.54;
/** 邊走邊開槍時的腳步，見 Footwork.js */
export const AMY_STEPS = Object.freeze({ gait: WALK, period: WALK_TIME, speed: CLIP_SPEED.walk, side: -0.12, twist: 1.15, spread: 0.14, swing: 11 });

function moves({ attacks, heavy, dash }) {
  const [a, b, c, d, e] = attacks;
  const first = aimed();
  const second = aimed({ cant: -0.18, hips: [0.03, -0.24, 0], chest: [0.01, 0.06, 0.03], at: [0.015, -0.016, 0.03] });
  const third = reach();
  const pair = (i) => aimed({ cant: i ? 0.25 : 0.1, hips: [0.05, 0.08, 0], at: [-0.01, -0.018, 0.03], tip: i * 0.03, push: 0.44 });
  // 水彈：先把槍收到胸前蓄水，再整個人往前送
  const gather = aimed({ push: 0.27, high: 1.2, tip: 0.12, at: [0, -0.025, -0.02], hips: [0.02, -0.2, 0], chest: [-0.03, -0.05, 0] });
  const burst = aimed({ push: 0.45, tip: 0.04, at: [0, -0.035, 0.05], hips: [0.08, -0.06, 0], footL: foot(0.1, 0.22, 0.05), footR: foot(-0.11, -0.18, -0.4, 0.3) });
  const charge = aimed({ push: 0.3, high: 1.24, tip: 0.32, at: [0, -0.028, -0.03], hips: [0, -0.26, 0], chest: [-0.05, -0.06, 0] });
  const blast = aimed({ push: 0.45, at: [0, -0.038, 0.05], hips: [0.08, -0.08, 0], footL: foot(0.1, 0.24, 0.05), footR: foot(-0.12, -0.22, -0.5, 0.25) });
  const glide = reach({ at: [-0.02, -0.08, 0.06], hips: [0.14, 0.36, -0.05], footR: foot(-0.08, 0.28, -0.1), footL: foot(0.1, -0.28, 0.5, 0.6) });
  return [
    [a, gunKeys(a, { full: first })],
    [b, gunKeys(b, { full: second, ready: first })],
    [c, gunKeys(c, { full: third, ready: second, power: 0.75 })],
    [d, gunKeys(d, { full: pair, ready: third, power: 0.55 })],
    [e, gunKeys(e, { full: burst, ready: pair(1), raise: gather, power: 1.25 })],
    [heavy, gunKeys(heavy, { full: blast, raise: charge, power: 1.5 })],
    [dash, gunKeys(dash, { full: glide, ready: glide, power: 0.8 })],
  ].map(([def, keys]) => [def, choreograph(keys)]);
}

/** @returns {import('three').AnimationClip[]} 與原本片段同名，用來取代它們 */
export function createAmyClips({ weapon, skills, dodge }, { run, walk, scale }) {
  const whole = (def) => def.windup + def.active + def.recovery;
  return [
    bakeReach('idle', 2.6, idle),
    bakeReach('walk', WALK_TIME, (t) => gait(t / WALK_TIME, walk / scale, WALK_TIME, WALK)),
    bakeReach('run', RUN_TIME, (t) => gait(t / RUN_TIME, run / scale, RUN_TIME, RUN)),
    ...Object.entries(amyReactions(dodge)).map(([name, keys]) => bakeReach(name, keys.at(-1)[0], choreograph(keys))),
    ...skills.list.filter(amySkills).map((def) => bakeReach(def.id, whole(def), choreograph(amySkills(def)))),
    ...moves(weapon).map(([def, sample]) => bakeReach(def.id, whole(def), sample)),
  ];
}
