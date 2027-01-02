import { SWING } from '../weapons/weaponDefinitions.js';
import { TAU, foot, pose } from './alderPoses.js';
import { stride } from './gait.js';
import { kyleReactions, kyleSkills } from './kyleActs.js';
import { OPEN, PIERCE, RAD, READY, SET, TUCK, cleave, slash } from './kylePoses.js';
import { bakeReach, choreograph, solve } from './reachRig.js';

/**
 * 嵐刃・凱爾的專屬動作：待機、走、跑、五段普攻、重攻擊、衝刺攻擊。閃避、受擊與技能在 kyleActs.js。
 * 每一段都帶著往前跑的勁：腳步大、身體高，第四段騰空旋轉，第五段在空中轉身再斬下。
 * 只換畫面，前搖、有效、後搖全部讀自攻擊定義，揮劍角度由判定的扇形推導。
 */
const mix = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);

/** 一段橫斬：起手 → 判定區間內掃過扇形 → 餘勢 → 備戰。bow：途中往下兜的幅度 */
function cutKeys(def, from, { wind, trail, rise, fall, bow = 0.34, feet, stepFeet, tuck = TUCK, open = OPEN, ...style }) {
  const way = def.swing === SWING.LEFT_TO_RIGHT ? -1 : 1;
  const { windup: w, active: v, recovery: r } = def;
  const half = (def.arc / 2) * way;
  const at = (u) => slash(-half + 2 * half * u, rise + (fall - rise) * u - Math.sin(u * Math.PI) * bow, way, { ...style, lag: 0.85 - 0.72 * u, extend: 0.88 + 0.1 * Math.min(1, u * 2), left: mix(tuck, open, u), ...feet });
  const after = (k, e, extend) => slash(half + (trail + k) * way, e, way, { ...style, lag: 0.15, sink: 0.42, extend, left: open, ...feet });
  return [
    [0, from],
    [w * 0.58, slash(-half - wind * way, rise * 1.3, way, { ...style, lag: 1.0, sink: 0.3, extend: 0.74, lean: 0.08, drop: -0.08, left: tuck, roll: 0.55, ...stepFeet })],
    [w, at(0)], [w + v * 0.33, at(0.33)], [w + v * 0.66, at(0.66)], [w + v, at(1)],
    [w + v + 0.06, after(0, fall * 1.1, 0.97)], [w + v + r * 0.42, after(0.05, fall * 1.15, 0.94)], [w + v + r, READY],
  ];
}
/** 第一段：右腳跨一大步，由右下往左上挑 */
const FEET1 = { footR: foot(-0.1, 0.44, -0.1), footL: foot(0.12, -0.4, 0.4, 0.75) };
const CUT1 = { wind: 0.7, trail: 0.4, rise: -0.34, fall: 0.42, bow: 0.1, feet: FEET1, stepFeet: { footR: foot(-0.11, 0.16, -0.2, 0.1, 0.12), footL: foot(0.12, -0.08, 0.3, 0.3) } };
const END1 = (def) => slash(def.arc / 2 + 0.45, 0.48, 1, { lag: 0.15, sink: 0.42, extend: 0.94, ...FEET1 });
/** 第二段：左腳接著跨，反手往右下斬回去 */
const FEET2 = { footL: foot(0.12, 0.44, 0.1), footR: foot(-0.14, -0.36, -0.6, 0.6) };
const CUT2 = { wind: 0.45, trail: 0.6, rise: 0.5, fall: -0.26, bow: 0.12, body: 0.55, feet: FEET2, tuck: [-0.3, 0.45, 0.1, 0.4], open: [0.35, 0.65, 0.1, 0.5], stepFeet: { footL: foot(0.12, 0.06, 0.2, 0.2, 0.12), footR: foot(-0.12, 0.1, -0.3, 0.1) } };
const END2 = (def) => slash(-def.arc / 2 - 0.65, -0.3, -1, { lag: 0.15, sink: 0.42, extend: 0.94, body: 0.55, left: CUT2.open, ...FEET2 });

/** 第三段與衝刺攻擊：弓步直刺 */
function pierceKeys({ windup: w, active: v, recovery: r }, from) {
  return [[0, from], [w * 0.6, SET], [w + 0.03, PIERCE], [w + v + 0.04, pose(PIERCE, { at: [0, -0.255, 0.19], hips: [0.5, 0.52, 0] })], [w + v + r * 0.4, PIERCE], [w + v + r, READY]];
}

/** 第四段：蹬離地面，整個人橫著轉一圈，劍畫出一個大圓 */
function spiralKeys(def, from) {
  const { windup: w, active: v, recovery: r, arc } = def;
  const start = TAU - arc / 2; // 判定開始時劍的方向，已經先轉了大半圈
  const at = (blade, rel, spin, change) => slash(rel, 0.08, 1, { lag: 0.25, sink: 0.14, extend: 0.97, body: 0.5, lean: 0.1, spin: [spin ?? blade - rel], ...change });
  const jump = (y, change) => ({ drop: y, footL: foot(0.07, 0.06, 0, 0.5, Math.max(0, y + 0.16)), footR: foot(-0.08, -0.3, 0, 1.25, Math.max(0, y + 0.3)), left: [0.1, 1.2, 0, 0.15], ...change });
  const end = at(0, 0.8, TAU, { lag: 0.12, drop: -0.2, lean: 0.16, left: [-0.3, 0.9, 0, 0.3], footL: foot(0.14, 0.34, 0.1), footR: foot(-0.15, -0.28, -0.6, 0.45) });
  return [
    [0, pose(from, { spin: [0] })],
    [w * 0.42, at(0, -0.7, 1.4, { drop: -0.2, lag: 0.6, extend: 0.84, left: [0.4, 0.2, 0.5, 1.1], footL: foot(0.1, 0.06, 0.1, 0.35), footR: foot(-0.11, -0.06, -0.2, 0.5) })],
    [w, at(start, -0.5, undefined, jump(0.02, { lag: 0.4 }))],
    [w + v * 0.5, at(TAU, -0.05, undefined, jump(0.1))],
    [w + v, at(TAU + arc / 2, 0.75, undefined, jump(-0.05, { footL: foot(0.11, 0.16, 0, 0.2, 0.05), footR: foot(-0.12, -0.24, 0, 0.9, 0.1) }))],
    [w + v + 0.08, pose(end, { spin: [TAU + 0.4] })], [w + v + r * 0.45, pose(end, { spin: [TAU + 0.1] })], [w + v + r, pose(READY, { spin: [TAU] })],
  ];
}
const END4 = slash(0.8, 0.08, 1, { lag: 0.12, sink: 0.14, extend: 0.97, body: 0.5, drop: -0.2, footL: foot(0.14, 0.34, 0.1), footR: foot(-0.15, -0.28, -0.6, 0.45) });

/** 第五段與重攻擊：蹬地跳起，空中轉一圈，借著轉勁單手斬下 */
const GATHER = pose(SET, { at: [0, -0.26, -0.03], hips: [0.34, -0.7, 0], hand: [-0.04, -0.12, 0.32], blade: [0.2, 0.78, 0.5], elbow: [-0.7, -0.8, -0.2], left: [0.9, 0.25, 0.4, 0.8] });
const ALOFT = cleave(112 * RAD, { at: [0, 0.2, -0.02], hips: [-0.16, -0.12, 0], spine: [-0.14, -0.05, 0], chest: [-0.16, -0.06, 0], look: [0.24, 0], hand: [0.0, 0.34, 0.1], left: [0.9, 0.9, 0.1, 0.3], footL: foot(0.08, 0.2, 0, 0.3, 0.44), footR: foot(-0.09, -0.3, 0, 1.3, 0.38), elbow: [-0.9, 0.1, 0.5] });
const BRINK = cleave(30 * RAD, { at: [0, -0.02, 0.1], hips: [0.3, 0.16, 0], spine: [0.14, 0.06, 0], chest: [0.1, 0.08, 0], hand: [0.05, 0.05, 0.43], left: [-0.1, 0.9, 0, 0.2], footL: foot(0.1, 0.38, 0.05, 0, 0.08), footR: foot(-0.12, -0.36, -0.3, 0.9, 0.12), elbow: [-0.7, -0.8, 0] });
const LANDED = cleave(-27 * RAD, { at: [0, -0.33, 0.14], hips: [0.54, 0.3, 0], spine: [0.18, 0.12, 0], chest: [0.08, 0.16, 0], hand: [0.1, -0.26, 0.34], left: [-1.2, 0.45, 0, 0.1], look: [0.02, 0], footL: foot(0.14, 0.46, 0.08), footR: foot(-0.15, -0.42, -0.4, 0.85), elbow: [-0.6, -0.3, -0.7] });
const RISING = pose(LANDED, { at: [0, -0.24, 0.1], hips: [0.34, 0.1, 0], hand: [0.02, -0.3, 0.3], blade: [0.0, -0.22, 0.97], left: [-0.5, 0.5, 0.05, 0.25] });
function fallKeys({ windup: w, active: v, recovery: r }, from) {
  const turn = (spin, y, change) => pose(READY, { spin: [-spin], at: [0, y, 0], hips: [0.06, -0.1, 0.06], hand: [-0.3, 0.02, 0.1], blade: [-0.55, 0.6, -0.55], elbow: [-0.4, -0.9, -0.1], left: [0.7, 0.35, 0.4, 0.9], footL: foot(0.07, 0.1, 0, 0.5, Math.max(0, y + 0.2)), footR: foot(-0.07, -0.18, 0, 1.2, Math.max(0, y + 0.24)), ...change });
  return [[0, pose(from, { spin: [0] })], [w * 0.22, GATHER], [w * 0.52, turn(TAU * 0.48, 0.06)], [w * 0.84, pose(ALOFT, { spin: [-TAU] })], ...[[w + v * 0.3, BRINK], [w + v * 0.8, LANDED], [w + v + r * 0.2, LANDED], [w + v + r * 0.5, RISING], [w + v + r, READY]].map(([t, p]) => [t, pose(p, { spin: [-TAU] })])];
}

/** 待機：踮著腳輕輕彈，站不住的樣子 */
const IDLE_TIME = 2.4;
function idle(t) {
  const b = Math.sin((t / IDLE_TIME) * TAU * 2), s = Math.sin((t / IDLE_TIME) * TAU - 0.9);
  const add = (v, d) => v.map((x, i) => x + (d[i] ?? 0));
  return pose(READY, {
    at: add(READY.at, [s * 0.008, b * 0.009, 0]), spine: add(READY.spine, [0, s * 0.015, 0]), chest: add(READY.chest, [b * 0.018, s * 0.012, 0]),
    hand: add(READY.hand, [0, b * 0.007, s * 0.006]), blade: add(READY.blade, [s * 0.02, s * 0.03, 0]), left: add(READY.left, [b * 0.03, s * 0.015, 0, b * 0.04]),
    footR: add(READY.footR, [0, 0, 0, b * 0.05]),
  });
}

const RUN = { duty: 0.215, reach: 0.27, roll: 2.2, strike: 1.0, kick: 0.38, fold: 0.85, lift: 0.3, bounce: 0.03, lean: 0.36, drop: -0.085, twist: 0.2, width: 0.06 };
const WALK = { duty: 0.58, reach: 0.27, roll: 1.4, strike: 1.1, kick: 0.01, fold: 0.3, lift: 0.06, bounce: 0.014, lean: 0.02, drop: -0.045, twist: 0.1, width: 0.07 };
const RUN_TIME = 0.56;
const WALK_TIME = 0.74;
/** 走路：兩手自然垂著擺，劍尖斜向前下方 */
function walk(phase, speed) {
  const { s, up, footL, footR } = stride(phase, speed, WALK_TIME, WALK);
  return pose(READY, {
    at: [Math.sin((phase - WALK.duty * 0.5) * TAU + Math.PI / 2) * 0.012, WALK.drop - up * WALK.bounce, 0], hips: [WALK.lean, -s * WALK.twist, s * 0.02], spine: [0.01, s * WALK.twist * 0.8, 0], chest: [-0.02, s * WALK.twist * 1.1, 0], look: [0, 0],
    hand: [-0.13, -0.425 + Math.abs(s) * 0.012, 0.01 + s * 0.09], blade: [-0.2, -0.5 + s * 0.06, 0.85], edge: [0, 1, 0.3], elbow: [-0.5, 0.1, -1],
    left: [0.04 - s * 0.38, 0.12, 0.08, 0.2 + Math.max(0, -s) * 0.14], footL, footR,
  });
}
/** 跑步：身體壓得很前面，劍被風拉在身後 */
function run(phase, speed) {
  const { s, up, footL, footR } = stride(phase, speed, RUN_TIME, RUN);
  return pose(READY, {
    at: [0, RUN.drop - up * RUN.bounce, 0], hips: [RUN.lean, -s * RUN.twist, s * 0.03], spine: [RUN.lean * 0.3, s * RUN.twist * 0.8, 0], chest: [RUN.lean * 0.1, s * RUN.twist * 1.2, 0], look: [-0.02, 0],
    hand: [-0.2, -0.34 + up * 0.012, -0.17 + s * 0.05], blade: [-0.42, -0.2 + up * 0.02, -0.88], edge: [0, 1, 0.3], elbow: [-0.8, -0.7, -0.1],
    left: [-0.05 - s * 0.95, 0.16, 0.1 + Math.max(0, -s) * 0.3, 1.25 - s * 0.25], footL, footR,
  });
}

/** 每一段攻擊的動作：由定義產生關鍵姿勢，再變成時間的函式 */
export const _keys = ({ attacks: [a, b, c, d, e], heavy, dash }) => [[a, cutKeys(a, READY, CUT1)], [b, cutKeys(b, END1(a), CUT2)], [c, pierceKeys(c, END2(b))], [d, spiralKeys(d, PIERCE)], [e, fallKeys(e, END4)], [heavy, fallKeys(heavy, READY)], [dash, pierceKeys(dash, READY)]];
const moves = (weapon) => _keys(weapon).map(([def, keys]) => [def, choreograph(keys)]);

/** 刀光用：某一招在時間 t 時握劍的位置與劍的方向（已含模型放大倍率）；沒有專屬動作的招式回傳 undefined */
export function createKyleBlades(weapon, scale, skills = []) {
  const rush = skills.filter((def) => def.id === 'kyle_q').map((def) => [def, choreograph(kyleSkills(def))]); // 突進也沿著劍畫
  const paths = new Map([...moves(weapon), ...rush].map(([def, sample]) => [def.id, (t) => { const { grip, blade } = solve(sample(t)); return { grip: grip.multiplyScalar(scale), blade }; }]));
  return (id) => paths.get(id);
}

/** @returns {import('three').AnimationClip[]} 與原本片段同名，用來取代它們 */
export function createKyleClips({ weapon, skills, dodge }, { run: fast, walk: slow, scale }) {
  const whole = (def) => def.windup + def.active + def.recovery;
  return [
    bakeReach('idle', IDLE_TIME, idle),
    bakeReach('walk', WALK_TIME, (t) => walk(t / WALK_TIME, slow / scale)),
    bakeReach('run', RUN_TIME, (t) => run(t / RUN_TIME, fast / scale)),
    ...Object.entries(kyleReactions(dodge)).map(([name, keys]) => bakeReach(name, keys.at(-1)[0], choreograph(keys))),
    ...skills.list.filter(kyleSkills).map((def) => bakeReach(def.id, whole(def), choreograph(kyleSkills(def)))),
    ...moves(weapon).map(([def, sample]) => bakeReach(def.id, whole(def), sample)),
  ];
}
