import { TAU } from './alderPoses.js';
import { stride } from './gait.js';
import { liseReactions, liseSkills } from './liseActs.js';
import { COILED, CROSSED, FANGS, GUARD, RAD, TRAIL, TUCK, cut, foot, mirror, mirrorKeys, pose } from './lisePoses.js';
import { bakeReach, choreograph, solve } from './reachRig.js';

/**
 * 幻風・莉絲的專屬動作：左右手輪流出刀，第三段轉身連掃，最後雙匕首齊刺。閃避、受擊與技能在 liseActs.js。
 * 只換畫面。時間讀自攻擊定義，揮刀的角度由判定的扇形推導。
 */
const mix = (a, b, u) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k].map((v, i) => v + (b[k][i] - v) * u)]));

/** 右手一刀：起手 → 判定區間掃過扇形 → 餘勢。回到下一段之前都留在餘勢，連段才會流暢 */
function cutKeys(def, from, { wind = 0.5, follow = 0.45, rise, fall, bow = 0.25, step, feet, ...style }) {
  const { windup: w, active: v, recovery: r } = def;
  const half = def.arc / 2;
  const at = (u) => cut(-half + 2 * half * u, rise + (fall - rise) * u - Math.sin(u * Math.PI) * bow, 1, { ...style, lag: 0.75 - 0.6 * u, extend: 0.84 + 0.14 * Math.min(1, u * 2), off: mix(TUCK, TRAIL, u), ...feet });
  const end = (k, e) => cut(half + follow * k, e, 1, { ...style, lag: 0.15, extend: 0.93, off: TRAIL, ...feet });
  return [
    [0, from],
    [w * 0.6, cut(-half - wind, rise * 1.35, 1, { ...style, lag: 0.9, sink: 0.2, extend: 0.7, lean: 0.07, drop: -0.05, off: TUCK, roll: 0.6, ...step })],
    [w, at(0)], [w + v * 0.5, at(0.5)], [w + v, at(1)], [w + v + 0.05, end(1, fall * 1.1)], [w + v + r * 0.5, end(1.1, fall * 1.15)], [w + v + r, GUARD],
  ];
}
/** 這一段之後的餘勢，作為下一段的起點 */
const tail = (def, o, swap) => { const p = cutKeys(def, GUARD, o).at(-2)[1]; return swap ? mirror(p) : p; };

const STEP_R = { footR: foot(-0.11, 0.3, -0.05, 0.03), footL: foot(0.12, -0.25, 0.4, 0.6) };
const LIFT_R = { footR: foot(-0.11, 0.08, -0.1, 0.35, 0.1), footL: foot(0.12, -0.06, 0.2, 0.3) };
const FIRST = { rise: 0.5, fall: -0.3, step: LIFT_R, feet: STEP_R }; // 右上往左下
const SECOND = { rise: 0.1, fall: 0.12, bow: 0.12, body: 0.6, step: LIFT_R, feet: STEP_R }; // 左手平掃
const FOURTH = { rise: -0.55, fall: 0.75, bow: 0, body: 0.6, lean: 0.09, drop: -0.05, step: { ...LIFT_R, at: [0, -0.12, 0.02] }, feet: STEP_R }; // 由下往上撩
const FIFTH = { rise: 0.85, fall: -0.45, bow: 0, lean: 0.2, drop: -0.08, step: { ...LIFT_R, at: [0, 0.04, 0] }, feet: STEP_R }; // 左手由上劈下

/** 第三段：踮腳轉一整圈，兩把匕首先後掃過前方。以由右向左設計，再鏡射成判定的方向 */
function whirlKeys(def, from) {
  const { windup: w, active: v, recovery: r, arc, multiHit } = def;
  const gap = multiHit?.interval ?? v / 2;
  const half = arc / 2;
  const [lead, other] = [-85 * RAD, 135 * RAD]; // 兩把匕首相對於身體的方向
  const start = -half - lead;
  const out = (spin, change) => ({
    ...cut(lead, 0.04, 1, { lag: 0.25, sink: 0.2, extend: 0.95, body: 0.12, lean: 0.06, drop: 0.045 }),
    handL: [0.36, -0.1, -0.16], bladeL: [Math.sin(other), 0.04, Math.cos(other)], edgeL: [0, 1, 0.1], elbowL: [0.4, -1, 0], spin: [spin],
    footL: foot(0.07, 0.06, 0.1, 0.75, 0.02), footR: foot(-0.09, -0.04, -0.1, 0.5, 0.12), ...change,
  });
  const turned = (k) => start + k * arc; // 每一擊身體轉過一個扇形
  const gather = out(turned(0) - 0.35, { footR: foot(-0.1, 0.05, -0.1, 0.4, 0.06) });
  const via = mix(from, gather, 0.4);
  via.hand = [Math.min(via.hand[0], -0.02) - 0.16, via.hand[1], via.hand[2]]; // 收在身後的手先往外繞，不會穿過腰
  Object.assign(via, { elbow: [-0.5, 0.2, -0.9], roll: 0.5 });
  return [
    [0, from], [w * 0.3, via], [w * 0.8, gather], [w, out(turned(0))], [w + gap, out(turned(1))], [w + 2 * gap, out(turned(2))],
    [w + v + r * 0.35, pose(out(TAU - 0.1), { footL: foot(0.13, 0.22, 0.1, 0.1), footR: foot(-0.14, -0.2, -0.4, 0.5), at: [0, -0.06, 0.02] })], [w + v + r, pose(GUARD, { spin: [TAU] })],
  ];
}
const AFTER_WHIRL = mirror(pose(CROSSED, {}));

/** 雙匕首齊刺 */
function fangKeys(def, from) {
  const { windup: w, active: v, recovery: r } = def;
  const deep = pose(FANGS, { at: [0, -0.17, 0.16] });
  return [[0, from], [w * 0.62, COILED], [w + 0.03, FANGS], [w + v + 0.03, deep], [w + v + r * 0.4, FANGS], [w + v + r, GUARD]];
}
/** 重攻擊：先轉身跳起，落下時雙匕首一起貫穿 */
function pounceKeys(def) {
  const { windup: w, active: v, recovery: r } = def;
  const up = pose(CROSSED, { at: [0, 0.1, 0], hips: [-0.05, 0, 0], look: [0.15, 0], hand: [-0.12, 0.12, 0.1], blade: [0.2, 0.75, 0.6], elbow: [-1, 0.2, 0.2], handL: [0.12, 0.12, 0.1], bladeL: [-0.2, 0.75, 0.6], elbowL: [1, 0.2, 0.2], footL: foot(0.1, 0.12, 0, 0.6, 0.28), footR: foot(-0.1, -0.24, 0, 1.1, 0.3) });
  return [[0, GUARD], [w * 0.38, COILED], [w * 0.78, up], [w + 0.03, FANGS], [w + v + 0.04, pose(FANGS, { at: [0, -0.2, 0.17] })], [w + v + r * 0.45, FANGS], [w + v + r, GUARD]];
}

function idle(t) {
  const b = Math.sin((t / 2.4) * TAU);
  const s = Math.sin((t / 2.4) * TAU - 0.9);
  const add = (v, d) => v.map((x, i) => x + (d[i] ?? 0));
  return pose(GUARD, {
    at: add(GUARD.at, [s * 0.006, b * 0.012, 0]), spine: add(GUARD.spine, [s * 0.012, 0, 0]), chest: add(GUARD.chest, [b * 0.03, s * 0.015, 0]),
    hand: add(GUARD.hand, [0, s * 0.012, b * 0.008]), handL: add(GUARD.handL, [0, s * 0.014, b * 0.006]), bladeL: add(GUARD.bladeL, [0, s * 0.05, 0]),
  });
}

/**
 * 走路與跑步：上身幾乎站直，手臂跟著對側的腳前後擺，匕首順著前臂垂在身側。
 * sink：單腳站立時身體是降低（跑步，正值）還是升高（走路，負值：腳打直把身體撐起來，兩腳都著地時才最低）
 */
function gait(phase, speed, period, g) {
  const { s, up, footL, footR } = stride(phase, speed, period, g);
  const arm = (side, swing) => {
    const front = swing * 0.5 + 0.5;
    const at = (a, b) => a + (b - a) * front; // a：擺到後面，b：擺到前面
    const hand = [side * at(...g.out), at(...g.height), at(...g.swing)];
    const blade = [side * 0.3, at(...g.tip), 0.85];
    return side < 0 ? { hand, blade, edge: [0, 1, 0.3], elbow: [-0.35, 0, -1] } : { handL: hand, bladeL: blade, edgeL: [0, 1, 0.3], elbowL: [0.35, 0, -1] };
  };
  return pose(GUARD, {
    at: [Math.sin((phase - g.duty * 0.5) * TAU + Math.PI / 2) * 0.014, g.drop - up * g.sink, 0], hips: [g.lean, -s * g.twist, s * 0.03], spine: [g.lean * 0.3, s * g.twist * 0.9, 0], chest: [g.lean * 0.1, s * g.twist * 1.1, 0], look: [0.02, 0],
    ...arm(-1, s), ...arm(1, -s), footL, footR,
  });
}
const RUN = { duty: 0.24, reach: 0.27, roll: 1.65, strike: 0.9, kick: 0.3, fold: 0.75, lift: 0.26, sink: 0.022, lean: 0.17, drop: -0.03, twist: 0.16, width: 0.055, out: [0.13, 0.03], height: [-0.3, -0.2], swing: [-0.17, 0.25], tip: [-0.5, 0.1] };
const WALK = { duty: 0.5, reach: 0.3, roll: 1.25, strike: 0.9, kick: 0.02, fold: 0.25, lift: 0.04, sink: -0.028, lean: 0.02, drop: -0.034, twist: 0.1, width: 0.05, out: [0.1, 0.06], height: [-0.39, -0.37], swing: [-0.13, 0.17], tip: [-0.75, -0.5] };
const RUN_TIME = 0.54;
const WALK_TIME = 0.52;

/** 每一段攻擊：[定義, 關鍵姿勢, 每一擊由哪隻手出刀] */
function moves({ attacks, heavy, dash }) {
  const [a, b, c, d, e, f] = attacks;
  const left = (def, from, o) => mirrorKeys(cutKeys(def, mirror(from), o), GUARD);
  const two = tail(b, SECOND, true);
  return [
    [a, cutKeys(a, GUARD, FIRST), ['right']],
    [b, left(b, tail(a, FIRST), SECOND), ['left']],
    [c, mirrorKeys(whirlKeys(c, mirror(two)), GUARD), ['left', 'right']],
    [d, cutKeys(d, AFTER_WHIRL, FOURTH), ['right']],
    [e, left(e, tail(d, FOURTH), FIFTH), ['left']],
    [f, fangKeys(f, tail(e, FIFTH, true)), ['right']],
    [heavy, pounceKeys(heavy), ['right']],
    [dash, fangKeys(dash, GUARD), ['right']],
  ].map(([def, keys, hands]) => [def, choreograph(keys), hands]);
}

/** 刀光用：某一招第 round 擊在時間 t 時，出刀那隻手的位置與刀尖方向（已含模型放大倍率） */
export function createLiseBlades(weapon, scale) {
  const paths = new Map(moves(weapon).map(([def, sample, hands]) => [def.id, (round = 0) => {
    const side = hands[Math.min(round, hands.length - 1)];
    return (t) => { const pose_ = solve(sample(t)); const { grip, blade } = side === 'left' ? pose_.left : pose_; return { grip: grip.multiplyScalar(scale), blade }; };
  }]));
  return (id, round) => paths.get(id)?.(round);
}

/** @returns {import('three').AnimationClip[]} 與原本片段同名，用來取代它們 */
export function createLiseClips({ weapon, skills, dodge }, { run, walk, scale }) {
  const whole = (def) => def.windup + def.active + def.recovery;
  return [
    bakeReach('idle', 2.4, idle),
    bakeReach('walk', WALK_TIME, (t) => gait(t / WALK_TIME, walk / scale, WALK_TIME, WALK)),
    bakeReach('run', RUN_TIME, (t) => gait(t / RUN_TIME, run / scale, RUN_TIME, RUN)),
    ...Object.entries(liseReactions(dodge)).map(([name, keys]) => bakeReach(name, keys.at(-1)[0], choreograph(keys))),
    ...skills.list.filter(liseSkills).map((def) => bakeReach(def.id, whole(def), choreograph(liseSkills(def)))),
    ...moves(weapon).map(([def, sample]) => bakeReach(def.id, whole(def), sample)),
  ];
}
