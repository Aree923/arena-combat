import { RAD, TAU, foot, pose } from './alderPoses.js';
import { stride } from './gait.js';
import { nataReactions, nataSkills } from './nataActs.js';
import { AKIMBO, READY, clearHilt, clearWaist, fall, sweep, trail } from './nataPoses.js';
import { bakeReach, choreograph as blend, solve } from './reachRig.js';

/**
 * 深淵・娜塔的專屬動作：待機、走、跑、三段普攻、重攻擊、衝刺攻擊。閃避、受擊與技能在 nataActs.js。
 * 她不使力，力氣都是劍的：一甩出去，身體就被劍拉著走，連段的每一下都接著上一下的慣性。
 * 只換畫面，前搖、有效、後搖全部讀自攻擊定義。
 */
const choreograph = (keys) => { const sample = blend(keys); return (t) => clearHilt(clearWaist(sample(t))); };
const turned = (spin, p) => pose(p, { spin: [spin] });

/** 判定區間內劍掃過整個扇形。way：1 由右向左、-1 由左向右 */
function arcKeys({ windup: w, active: v, arc }, way, { rise, low, feet, ...style }) {
  const at = (u) => sweep(way * arc * (u - 0.5), rise + (low - rise) * u - Math.sin(u * Math.PI) * 0.16, way, { ...style, lag: 0.8 - 0.7 * u, ...feet });
  return [0, 0.33, 0.66, 1].map((u) => [w + v * u, at(u)]);
}
/** 打完之後劍還往前衝，把身體帶過頭 */
const over = ({ arc }, way, k, { low, feet, ...style }) => sweep(way * (arc / 2 + k), low * 1.1, way, { ...style, lag: 0.05, ...feet });
/** 劍從左邊經過身體前面，拖回右後方 */
const CARRY = sweep(0.3, -0.36, 1, { lag: 0.05, lean: 0.1, drop: -0.1, high: -0.22, far: 0.36, lead: [0, -1, 0.2], footL: foot(0.14, 0.06, 0.2, 0.1, 0.02), footR: foot(-0.15, -0.02, -0.4, 0.1, 0.02) });
/** 左手放開，右手把劍從身體前方提過去 */
const ACROSS = trail({ a: -0.62, e: -0.34, hand: [-0.3, -0.12, 0.3], elbow: [-1, -0.2, 0], at: [0, -0.08, 0], hips: [0.06, -0.1, 0.02], left: [0.7, 0.3, 0.2, 0.7], footL: foot(0.13, 0.1, 0.15), footR: foot(-0.15, -0.06, -0.5, 0.06, 0.01) });
const ASIDE = trail({ a: -1.45, e: -0.42, hand: [-0.43, -0.12, 0.04], at: [-0.01, -0.07, 0], hips: [0.05, -0.2, 0.03], left: [-0.1, 0.6, 0.8, 1.15] });

/** 第一段：拖在後面的劍直接甩出來，由右往左 */
const CUT1 = { rise: -0.06, low: 0.02, drop: -0.15, lean: 0.16, feet: { footR: foot(-0.15, 0.32, -0.1), footL: foot(0.16, -0.26, 0.5, 0.4) } };
function cut1(def) {
  const { windup: w, active: v, recovery: r } = def;
  return [
    [0, READY],
    [w * 0.5, sweep(-def.arc / 2 - 0.55, -0.24, 1, { lag: 0.9, lean: 0.14, drop: -0.18, footL: foot(0.15, 0.1, 0.2), footR: foot(-0.16, 0.02, -0.4, 0.15, 0.04) })],
    [w * 0.78, sweep(-def.arc / 2 - 0.5, -0.2, 1, { lag: 0.95, lean: 0.18, drop: -0.2, footL: foot(0.15, 0.04, 0.3), footR: foot(-0.15, 0.16, -0.2, 0.05, 0.05) })],
    ...arcKeys(def, 1, CUT1), [w + v + 0.08, over(def, 1, 0.34, CUT1)], [w + v + r * 0.24, over(def, 1, 0.36, CUT1)], [w + v + r * 0.42, sweep(1.05, -0.16, 1, { lag: 0.05, body: 0.88, lean: 0.12, drop: -0.13, high: -0.25, far: 0.32, ...CUT1.feet })], [w + v + r * 0.55, CARRY], [w + v + r * 0.67, ACROSS], [w + v + r * 0.8, ASIDE], [w + v + r - 0.03, READY], [w + v + r, READY],
  ];
}

/** 第二段：接著左邊的慣性甩回右邊，停下來時劍剛好又在右後方 */
const CUT2 = { rise: 0.1, low: -0.08, drop: -0.14, lean: 0.14, feet: { footL: foot(0.15, 0.32, 0.1), footR: foot(-0.17, -0.24, -0.6, 0.3) } };
function cut2(def) {
  const { windup: w, active: v, recovery: r } = def;
  return [
    [0, over(def, 1, 0.34, CUT1)],
    [w * 0.55, sweep(def.arc / 2 + 0.45, 0.12, -1, { lag: 0.6, lean: 0.1, drop: -0.12, footR: foot(-0.16, 0.14, -0.3), footL: foot(0.15, 0.02, 0.3, 0.2, 0.05) })],
    ...arcKeys(def, -1, CUT2), [w + v + 0.08, over(def, -1, 0.35, CUT2)], [w + v + r * 0.45, trail({ at: [-0.02, -0.11, 0], hips: [0.1, -0.5, 0], a: -2.1, e: -0.34, left: [0.5, 0.4, 0.3, 0.7], ...CUT2.feet })], [w + v + r, READY],
  ];
}

/** 下劈：舉過頭頂 → 放手讓它掉下去 */
const TOWER = fall(124 * RAD, { at: [0, -0.02, -0.07], hips: [-0.12, -0.08, 0], spine: [-0.14, -0.03, 0], chest: [-0.14, -0.03, 0], look: [0.05, 0], mid: [0, 0.3, 0.1], footL: foot(0.12, 0.16, 0.05, 0.1, 0.05), footR: foot(-0.14, -0.24, -0.5, 0.15) });
const MIDFALL = fall(38 * RAD, { at: [0, -0.15, 0.08], hips: [0.24, 0.05, 0], spine: [0.12, 0.03, 0], chest: [0.08, 0.03, 0], mid: [0, -0.06, 0.34], footL: foot(0.15, 0.36, 0.08), footR: foot(-0.16, -0.3, -0.5, 0.45) });
const SMASH = fall(-22 * RAD, { at: [0, -0.31, 0.12], hips: [0.48, 0.1, 0], spine: [0.2, 0.05, 0], chest: [0.12, 0.05, 0], look: [0.08, 0], mid: [0, -0.3, 0.28], footL: foot(0.17, 0.42, 0.08), footR: foot(-0.18, -0.36, -0.5, 0.6) });
const LEAN = fall(-21 * RAD, { at: [0, -0.24, 0.08], hips: [0.34, 0.06, 0], spine: [0.16, 0.03, 0], chest: [0.1, 0.03, 0], look: [0.04, 0], mid: [0, -0.31, 0.28], footL: foot(0.16, 0.38, 0.08), footR: foot(-0.17, -0.32, -0.5, 0.45) });
function smashTail({ windup: w, active: v, recovery: r }, spin = 0) {
  return [[w + v * 0.22, MIDFALL], [w + v * 0.72, SMASH], [w + v + r * 0.2, SMASH], [w + v + r * 0.4, LEAN], [w + v + r * 0.6, ACROSS], [w + v + r * 0.78, ASIDE], [w + v + r, READY]].map(([t, p]) => [t, turned(spin, p)]);
}
/** 第三段：停不下來，乾脆順著轉一圈，把劍從背後甩到頭頂再砸下 */
function spun(def) {
  const { windup: w } = def;
  const whirl = (spin, e, change) => turned(spin, trail({ at: [0, -0.15, 0], hips: [0.12, -0.1, 0.05], a: -1.75, e, hand: [-0.42, -0.1, 0.02], elbow: [-0.3, -0.7, -0.6], left: [0.4, 0.9, 0, 0.5], look: [0.04, -0.3], footL: foot(0.14, 0.1, 0.1, 0.3, 0.02), footR: foot(-0.14, -0.08, -0.2, 0.3, 0.01), ...change }));
  return [[0, trail({ at: [-0.02, -0.12, 0], hips: [0.1, -0.5, 0], a: -2.1, e: -0.3, left: [0.5, 0.4, 0.3, 0.7] })], [w * 0.28, whirl(-TAU * 0.22, -0.2)], [w * 0.5, whirl(-TAU * 0.68, 0.1, { at: [0, -0.1, 0] })], [w * 0.74, turned(-TAU, TOWER)], [w * 0.92, turned(-TAU, TOWER)], ...smashTail(def, -TAU)];
}
const dashed = (def) => [[0, READY], [def.windup * 0.22, trail({ at: [0, -0.1, 0.03], hips: [0.1, -0.5, 0], a: -2.6, e: -0.1, hand: [-0.3, -0.25, -0.14], left: [1.2, 0.2, 0.3, 0.8] })], [def.windup * 0.8, TOWER], [def.windup * 0.94, TOWER], ...smashTail(def)];

/** 重攻擊：整個人轉到背對、劍拖到最後面，甩出超過半圈；劍停不住，帶著她再轉一圈 */
const WIDEST = { rise: -0.02, low: 0.06, body: 0.66, drop: -0.2, lean: 0.2, feet: { footR: foot(-0.17, 0.4, -0.1), footL: foot(0.18, -0.32, 0.6, 0.45) } };
function heavyKeys(def) {
  const { windup: w, active: v, recovery: r, arc } = def;
  const wound = (k) => sweep(-arc / 2 - 0.6, -0.2, 1, { lag: 1.0, body: 0.56, lean: 0.2 + k * 0.06, drop: -0.24 - k * 0.04, footL: foot(0.17, 0.14, 0.1), footR: foot(-0.18, -0.16, -0.9, 0.1) });
  return [
    [0, READY], [w * 0.4, wound(0)], [w * 0.74, wound(1)], ...arcKeys(def, 1, WIDEST), [w + v + 0.07, over(def, 1, 0.3, WIDEST)],
    [w + v + r * 0.36, turned(TAU * 0.34, sweep(1.2, -0.12, 1, { lag: 0.05, body: 0.8, lean: 0.12, drop: -0.15, far: 0.3, footL: foot(0.15, -0.04, 0.3, 0.3, 0.02), footR: foot(-0.15, 0.1, -0.2, 0.2, 0.01) }))],
    [w + v + r * 0.58, turned(TAU * 0.76, CARRY)], [w + v + r * 0.68, turned(TAU * 0.9, ACROSS)], [w + v + r * 0.82, turned(TAU, ASIDE)], [w + v + r, turned(TAU, READY)],
  ];
}

/** 待機：慢慢換重心，偶爾頭歪一下 */
function idle(t) {
  const b = Math.sin((t / 4) * TAU), s = Math.sin((t / 4) * TAU - 0.9);
  return trail({ left: [AKIMBO[0] + b * 0.015, AKIMBO[1] + b * 0.02, AKIMBO[2], AKIMBO[3]], at: [-0.02 + s * 0.006, -0.035 + b * 0.005, 0], hips: [0.01, -0.28, 0.05 + s * 0.008], chest: [-0.02 + b * 0.02, -0.05, -0.03 - s * 0.01], look: [0.05 - b * 0.012, 0.03 + s * 0.03], e: -0.47 + s * 0.008 });
}
const WALK = { duty: 0.6, reach: 0.27, roll: 1.2, strike: 1.0, kick: 0.01, fold: 0.3, lift: 0.06, sink: 0.014, lean: 0.03, drop: -0.05, twist: 0.13, width: 0.075 };
const RUN = { duty: 0.27, reach: 0.27, roll: 1.9, strike: 1.0, kick: 0.26, fold: 0.7, lift: 0.2, sink: 0.028, lean: 0.24, drop: -0.085, twist: 0.17, width: 0.08 };
const WALK_TIME = 0.8;
const RUN_TIME = 0.64;
/** 走與跑：劍一直拖在右後方，左手隨步伐擺；拖劍的那一側肩膀被往後拉著 */
function step(phase, speed, period, g, running) {
  const { s, up, footL, footR } = stride(phase, speed, period, g);
  const sway = Math.sin((phase - g.duty * 0.5) * TAU + Math.PI / 2);
  return trail({
    at: [sway * 0.022, g.drop - up * g.sink, 0], hips: [g.lean, -s * g.twist - 0.12, sway * (running ? 0.03 : -0.06)], spine: [g.lean * 0.3, s * g.twist * 0.7 - 0.06, sway * 0.03], chest: [g.lean * 0.15, s * g.twist * 0.5 - 0.08, 0], look: [0.03, 0],
    hand: running ? [-0.25, -0.33, -0.12] : [-0.21, -0.37, -0.08], a: -2.5 + s * 0.03, e: (running ? -0.38 : -0.46) - up * 0.012, left: [-s * (running ? 0.6 : 0.3) + 0.1, 0.28, 0.2, running ? 0.9 : 0.4], footL, footR,
  });
}

function moves({ attacks: [a, b, c], heavy, dash }) {
  return [[a, cut1(a)], [b, cut2(b)], [c, spun(c)], [heavy, heavyKeys(heavy)], [dash, dashed(dash)]].map(([def, keys]) => [def, choreograph(keys)]);
}

/** 刀光用：某一招在時間 t 時握劍的位置與劍的方向（已含模型放大倍率） */
export function createNataBlades(weapon, scale) {
  const paths = new Map(moves(weapon).map(([def, sample]) => [def.id, (t) => { const { grip, blade } = solve(sample(t)); return { grip: grip.multiplyScalar(scale), blade }; }]));
  return (id) => paths.get(id);
}

/** @returns {import('three').AnimationClip[]} 與原本片段同名，用來取代它們 */
export function createNataClips({ weapon, skills, dodge }, { run: fast, walk: slow, scale }) {
  const whole = (def) => def.windup + def.active + def.recovery;
  return [
    bakeReach('idle', 4, idle),
    bakeReach('walk', WALK_TIME, (t) => step(t / WALK_TIME, slow / scale, WALK_TIME, WALK, false)),
    bakeReach('run', RUN_TIME, (t) => step(t / RUN_TIME, fast / scale, RUN_TIME, RUN, true)),
    ...Object.entries(nataReactions(dodge)).map(([name, keys]) => bakeReach(name, keys.at(-1)[0], choreograph(keys))),
    ...skills.list.filter(nataSkills).map((def) => bakeReach(def.id, whole(def), choreograph(nataSkills(def)))),
    ...moves(weapon).map(([def, sample]) => bakeReach(def.id, whole(def), sample)),
  ];
}
