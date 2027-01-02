import { SWING } from '../weapons/weaponDefinitions.js';
import { TAU, foot, pose } from './alderPoses.js';
import { aliceReactions, aliceSkills, aliceStabs } from './aliceActs.js';
import { COIL, DRAW, HIP, LUNGE, OPEN, PASS, READY, hang, held, slash } from './alicePoses.js';
import { stride } from './gait.js';
import { bakeReach, choreograph, solve } from './reachRig.js';

/**
 * 白銀・艾莉絲的專屬動作：待機、走、跑、五段普攻、重攻擊、衝刺攻擊。閃避、受擊與技能在 aliceActs.js。
 * 五段像寫一個字：挑、撇、點（直刺）、轉鋒一圈、最後一捺。水墨分身播的也是同一組普攻。
 * 只換畫面，前搖、有效、後搖全部讀自攻擊定義，揮劍角度由判定的扇形推導。
 */
const mix = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);

/** 一段橫斬：起手 → 判定區間內掃過扇形 → 餘勢 → 備戰。bow：途中往下兜的幅度 */
function strokeKeys(def, from, { wind, trail, rise, fall, bow = 0.2, feet, stepFeet, open = HIP, ...style }) {
  const way = def.swing === SWING.LEFT_TO_RIGHT ? -1 : 1;
  const { windup: w, active: v, recovery: r } = def;
  const half = (def.arc / 2) * way;
  const at = (u) => slash(-half + 2 * half * u, rise + (fall - rise) * u - Math.sin(u * Math.PI) * bow, way, { ...style, lag: 0.55 - 0.45 * u, extend: 0.86 + 0.11 * Math.min(1, u * 2), left: mix(HIP, open, u), ...feet });
  const after = (k) => slash(half + (trail + k) * way, fall * 1.1, way, { ...style, lag: 0.08, extend: 0.96, left: open, ...feet });
  return [
    [0, from], ...(from === READY ? [[w * 0.28, DRAW]] : []),
    [w * 0.58, slash(-half - wind * way, rise * 1.3, way, { ...style, lag: 0.55, sink: (style.sink ?? 0.45) + 0.1, extend: 0.72, lean: 0.03, drop: -0.07, ...stepFeet })],
    [w, at(0)], [w + v * 0.33, at(0.33)], [w + v * 0.66, at(0.66)], [w + v, at(1)],
    [w + v + 0.06, after(0)], [w + v + r * 0.42, after(0.05)], ...(way > 0 ? [[w + v + r * 0.74, PASS]] : []), [w + v + r, READY],
  ];
}
/** 第一筆「挑」：劍從左腰抽出來，由左下往右上 */
const FEET1 = { footR: foot(-0.1, 0.42, -0.1), footL: foot(0.11, -0.36, 0.6, 0.3) };
const PICK = { sink: 0.75, wind: 0.05, trail: 0.35, rise: -0.3, fall: 0.42, bow: 0, body: 0.62, feet: FEET1, stepFeet: { footR: foot(-0.1, 0.14, -0.2, 0.1, 0.08), footL: foot(0.11, -0.06, 0.3, 0.1) } };
const END1 = slash(-1.13 - 0.35, 0.46, -1, { lag: 0.08, extend: 0.96, body: 0.62, ...FEET1 });
/** 第二筆「撇」：左腳跟上，由右上往左下 */
const FEET2 = { footL: foot(0.11, 0.42, 0.1), footR: foot(-0.12, -0.34, -0.7, 0.35) };
const LEFTFALL = { sink: 0.52, wind: 0.45, trail: 0.4, rise: 0.5, fall: -0.42, bow: 0, body: 0.6, feet: FEET2, stepFeet: { footL: foot(0.11, 0.06, 0.2, 0.2, 0.08), footR: foot(-0.11, 0.08, -0.3) } };
const END2 = slash(1.13 + 0.4, -0.46, 1, { lag: 0.08, extend: 0.96, body: 0.6, ...FEET2 });
/** 第三筆「點」：弓步直刺；衝刺攻擊也用它，只是衝得更低 */
function dotKeys({ windup: w, active: v, recovery: r }, from, low = 0) {
  const deep = pose(LUNGE, { at: [0, -0.28 - low, 0.17], hips: [0.2 + low * 2, 0.5, 0] });
  return [[0, from], ...(low ? [] : [[w * 0.32, slash(0.15, -0.15, 1, { lag: 0.1, sink: 0.85, extend: 0.75, body: 0.5, drop: -0.1, lean: 0.04 })]]), [w * 0.68, COIL], [w + 0.03, LUNGE], [w + v + 0.03, deep], [w + v + r * 0.42, deep], [w + v + r, READY]];
}
/** 第四筆「轉鋒」：以右腳為軸往右轉一整圈，劍畫出一個大圓；兩下命中都在這一圈裡 */
function turnKeys(def, from) {
  const { windup: w, active: v, recovery: r, arc } = def;
  const at = (blade, rel, spin, change) => slash(rel, 0.05, -1, { lag: 0.2, sink: 0.38, body: 0.5, lean: 0.03, drop: -0.08, spin: [spin ?? blade - rel], left: [0, 1.15, 0, 0.2], ...change });
  const pivot = { footL: foot(0.08, 0.05, 0.2, 0.5, 0.05), footR: foot(-0.05, 0.02, -0.1, 0.35) };
  const end = at(0, -0.9, -TAU, { lag: 0.1, body: 0.62, drop: -0.18, left: OPEN, footL: foot(0.13, -0.3, 0.5, 0.35), footR: foot(-0.12, 0.34, -0.1) });
  const start = -TAU + arc / 2; // 判定開始時劍的方向：已經先轉了一段
  return [
    [0, pose(from, { spin: [0] })],
    [w * 0.5, at(0, 0.7, -1.5, { lag: 0.4, sink: 0.5, extend: 0.75, left: [0.5, 0.2, 0.5, 1.1], footL: foot(0.09, 0.1, 0.1, 0.1), footR: foot(-0.08, 0.02, -0.2, 0.4) })],
    [w, at(start, 0.45, undefined, pivot)], [w + v * 0.5, at(-TAU, 0, undefined, pivot)], [w + v, at(-TAU - arc / 2, -0.75, undefined, { ...pivot, lag: 0.1, body: 0.62 })],
    [w + v + 0.07, pose(end, { spin: [-TAU - 0.35] })], [w + v + r * 0.42, pose(end, { spin: [-TAU - 0.08] })], [w + v + r, pose(READY, { spin: [-TAU] })],
  ];
}
const END4 = slash(-0.9, 0.05, -1, { lag: 0.1, sink: 0.28, body: 0.62, lean: 0.03, drop: -0.18, left: OPEN, footL: foot(0.13, -0.3, 0.5, 0.35), footR: foot(-0.12, 0.34, -0.1) });
/** 第五筆「捺」：劍舉到右後方停一下，再用全身由右往左拖出最長的一筆 */
const PRESS = { sink: 0.52, wind: 0.25, trail: 0.3, rise: 0.55, fall: -0.3, bow: 0.1, body: 0.62, lean: 0.2, drop: -0.25, open: [-0.75, 0.6, 0, 0.15], feet: { footL: foot(0.13, 0.5, 0.1), footR: foot(-0.14, -0.44, -0.75, 0.5) }, stepFeet: { footL: foot(0.1, 0.16, 0.1, 0.1, 0.12), footR: foot(-0.11, -0.12, -0.6) } };

/** 重攻擊「一豎」：劍筆直舉過頭，踏一步直劈到底 */
const stroke = (b, hand, change) => held({ blade: [0.03, Math.sin(b), Math.cos(b)], edge: [0, Math.cos(b), -Math.sin(b)], elbow: [-0.5, -1, 0], hand, look: [0.04, 0], left: HIP, ...change });
const RAISE = stroke(1.95, [0.0, 0.38, 0.17], { elbow: [-0.7, -0.5, 0.4], at: [0, 0.03, -0.03], hips: [-0.05, -0.35, 0], spine: [-0.05, -0.04, 0], chest: [-0.08, -0.06, 0], footL: foot(0.09, 0.13, 0.1, 0.9, 0.16), footR: foot(-0.1, -0.1, -0.6, 0.25) });
const LIFT = held({ hips: [0, -0.3, 0], hand: [-0.24, -0.2, 0.25], blade: [-0.3, 0.3, 0.9], edge: [0, 1, 0], elbow: [-0.8, -0.6, -0.5], left: [-0.25, 0.5, 0.6, 1.0] });
const BRINK = stroke(0.8, [0.06, 0.05, 0.37], { at: [0, -0.1, 0.07], hips: [0.12, 0.05, 0], spine: [0.05, 0.05, 0], chest: [0.02, 0.06, 0], footL: foot(0.11, 0.42, 0.05, 0, 0.03), footR: foot(-0.12, -0.3, -0.6, 0.5) });
const DOWN = stroke(-0.36, [0.06, -0.31, 0.3], { at: [0, -0.29, 0.13], hips: [0.3, 0.16, 0], spine: [0.1, 0.06, 0], chest: [0.04, 0.08, 0], left: [-0.75, 0.55, 0, 0.15], footL: foot(0.13, 0.52, 0.05), footR: foot(-0.14, -0.44, -0.7, 0.55) });
function pillarKeys({ windup: w, active: v, recovery: r }) {
  return [[0, READY], [w * 0.22, LIFT], [w * 0.5, RAISE], [w * 0.84, RAISE], [w + v * 0.3, BRINK], [w + v * 0.8, DOWN], [w + v + r * 0.42, DOWN], [w + v + r, READY]];
}

const IDLE_TIME = 3.2;
/** 待機：站得筆直，只有呼吸；劍尖在地面上方慢慢畫一道小弧 */
function idle(t) {
  const b = Math.sin((t / IDLE_TIME) * TAU), s = Math.sin((t / IDLE_TIME) * TAU - 0.9);
  const add = (v, d) => v.map((x, i) => x + (d[i] ?? 0));
  return { ...READY,
    at: add(READY.at, [s * 0.004, b * 0.004, 0]), chest: add(READY.chest, [b * 0.02, s * 0.01, 0]), spine: add(READY.spine, [0, s * 0.008, 0]),
    blade: add(READY.blade, [s * 0.05, 0, b * 0.02]), left: add(READY.left, [b * 0.02, b * 0.01, 0, b * 0.03]),
  };
}

const RUN = { duty: 0.23, reach: 0.27, roll: 2.1, strike: 1.1, kick: 0.34, fold: 0.8, lift: 0.27, bounce: 0.026, lean: 0.24, drop: -0.08, twist: 0.17, width: 0.055 };
const WALK = { duty: 0.58, reach: 0.27, roll: 1.4, strike: 1.1, kick: 0.01, fold: 0.3, lift: 0.06, bounce: 0.012, lean: 0, drop: -0.04, twist: 0.08, width: 0.06 };
const RUN_TIME = 0.58;
const WALK_TIME = 0.76;
/** 走路：挺胸，兩手自然垂著前後擺 */
function walk(phase, speed) {
  const { s, up, footL, footR } = stride(phase, speed, WALK_TIME, WALK);
  return held({
    at: [Math.sin((phase - WALK.duty * 0.5) * TAU + Math.PI / 2) * 0.01, WALK.drop - up * WALK.bounce, 0], hips: [WALK.lean, -s * WALK.twist, s * 0.02], spine: [0, s * WALK.twist * 0.8, 0], chest: [-0.03, s * WALK.twist * 1.1, 0], look: [0, 0],
    ...hang(-0.04 + s * 0.24, 0.16 + Math.max(0, s) * 0.12, 0.66 - s * 0.24), left: [0.02 - s * 0.38, 0.11, 0.06, 0.18 + Math.max(0, -s) * 0.16], footL, footR,
  });
}
/** 跑步：劍順著手臂拖在右後方，像蘸飽墨的筆 */
function run(phase, speed) {
  const { s, up, footL, footR } = stride(phase, speed, RUN_TIME, RUN);
  return held({
    at: [0, RUN.drop - up * RUN.bounce, 0], hips: [RUN.lean, -s * RUN.twist, s * 0.03], spine: [RUN.lean * 0.25, s * RUN.twist * 0.8, 0], chest: [-0.02, s * RUN.twist * 1.2, 0], look: [0, 0],
    ...hang(-1.0 + s * 0.1, 0.1 + s * 0.04, 0.06, 0.45, 0.34), left: [-0.05 - s * 0.9, 0.14, 0.1 + Math.max(0, -s) * 0.25, 1.15 - s * 0.25], footL, footR,
  });
}

/** 每一段攻擊的動作：由定義產生關鍵姿勢，再變成時間的函式 */
export const _keys = ({ attacks: [a, b, c, d, e], heavy, dash }) => [[a, strokeKeys(a, READY, PICK)], [b, strokeKeys(b, END1, LEFTFALL)], [c, dotKeys(c, END2)], [d, turnKeys(d, LUNGE)], [e, strokeKeys(e, END4, PRESS)], [heavy, pillarKeys(heavy)], [dash, dotKeys(dash, READY, 0.05)]];
const moves = (weapon) => _keys(weapon).map(([def, keys]) => [def, choreograph(keys, { lead: 0.5 })]);

/** 刀光用：某一招在時間 t 時握劍的位置與劍的方向（已含模型放大倍率）；沒有專屬動作的招式回傳 undefined */
export function createAliceBlades(weapon, scale, skills = []) {
  const step = skills.filter((def) => def.id === 'alice_e').map((def) => [def, choreograph(aliceSkills(def), { lead: 0.5 })]); // 銀流步也沿著劍畫
  const paths = new Map([...moves(weapon), ...step].map(([def, sample]) => [def.id, (t) => { const { grip, blade } = solve(sample(t)); return { grip: grip.multiplyScalar(scale), blade }; }]));
  return (id) => paths.get(id);
}

/** @returns {import('three').AnimationClip[]} 與原本片段同名，用來取代它們 */
export function createAliceClips({ weapon, skills, dodge }, { run: fast, walk: slow, scale }) {
  const whole = (def) => def.windup + def.active + def.recovery;
  const ult = skills.list.find((def) => def.rush);
  const rest = ult ? ult.active + ult.recovery : 0.62; // 最後一刺之後還有多久
  return [
    bakeReach('idle', IDLE_TIME, idle),
    bakeReach('walk', WALK_TIME, (t) => walk(t / WALK_TIME, slow / scale)),
    bakeReach('run', RUN_TIME, (t) => run(t / RUN_TIME, fast / scale)),
    ...Object.entries(aliceReactions(dodge)).map(([name, keys]) => bakeReach(name, keys.at(-1)[0], choreograph(keys))),
    ...skills.list.filter(aliceSkills).map((def) => bakeReach(def.id, whole(def), choreograph(aliceSkills(def), { lead: 0.5 }))),
    ...Object.entries(aliceStabs(rest)).map(([name, keys]) => bakeReach(name, keys.at(-1)[0], choreograph(keys))),
    ...moves(weapon).map(([def, sample]) => bakeReach(def.id, whole(def), sample)),
  ];
}
