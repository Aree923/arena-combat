import { RAD, TAU, foot, pose } from './alderPoses.js';
import { dornReactions, dornSkills } from './dornActs.js';
import { DORN_SHOULDER, READY, clearWaist, fall, ready, sweep, two } from './dornPoses.js';
import { stride } from './gait.js';
import { bakeReach, choreograph as blend, solve } from './reachRig.js';

export { DORN_SHOULDER };

/** 換腳位時把腳提起來再踩下，不在地上拖；移動越遠抬越高 */
function stepping(keys, p, t) {
  const i = keys.findIndex(([at]) => at > t);
  if (i < 1) return p;
  const [[from, a], [to, b]] = [keys[i - 1], keys[i]];
  const rise = Math.sin(((t - from) / (to - from)) * Math.PI) ** 2;
  const lifted = (side) => {
    const [u, v] = [a[side], b[side]];
    const far = Math.hypot(u[0] - v[0], u[1] - v[1]);
    return far < 0.02 || Math.max(u[4], v[4]) > 0.025 ? p[side] : p[side].with(4, p[side][4] + Math.min(0.045, 0.015 + far * 0.16) * rise);
  };
  return { ...p, footL: lifted('footL'), footR: lifted('footR') };
}
const choreograph = (keys) => { const sample = blend(keys); return (t) => clearWaist(stepping(keys, sample(t), t)); };

/**
 * 山嶽・多恩的專屬動作：待機、走、跑、三段普攻、重攻擊、衝刺攻擊。閃避、受擊與技能在 dornActs.js。
 * 重量來自三件事：起手時身體先轉、劍拖在後面；打到之後劍還會往前帶一段、身體被拉住；收招時慢慢把劍提回來。
 * 只換畫面，前搖、有效、後搖全部讀自攻擊定義。
 */

/** 劍從左邊提回右邊的途中：兩手離開身體、從前面繞過去，護臂才不會刮過肚子 */
const CARRY = sweep(0.25, -0.34, 1, { lag: 0.05, lean: 0.12, drop: -0.13, high: -0.28, far: 0.28, lead: [0, -1, 0.2], footL: foot(0.21, 0.1, 0.25, 0.1, 0.03), footR: foot(-0.21, 0, -0.5, 0.1, 0.03) });

/** 橫斬：沉下去把劍拖到身後 → 判定區間內掃過扇形 → 劍的重量把身體帶過頭 → 提回來 */
function sweepKeys(def, from, { wind, trail, rise, fall: low, feet, stepFeet, ...style }) {
  const { windup: w, active: v, recovery: r } = def;
  const half = def.arc / 2;
  const at = (u) => sweep(-half + 2 * half * u, rise + (low - rise) * u - Math.sin(u * Math.PI) * 0.2, 1, { ...style, lag: 0.85 - 0.75 * u, ...feet });
  const over = (k, change) => sweep(half + trail * k, low * 1.1, 1, { ...style, lag: 0.05, ...feet, ...change });
  return [
    [0, from],
    [w * 0.6, sweep(-half - wind, rise * 0.9, 1, { ...style, lag: 1.0, lean: 0.14, drop: -0.23, ...stepFeet })],
    [w * 0.82, sweep(-half - wind * 0.8, rise, 1, { ...style, lag: 1.0, lean: 0.2, drop: -0.24, ...stepFeet })],
    [w, at(0)], [w + v * 0.33, at(0.33)], [w + v * 0.66, at(0.66)], [w + v, at(1)],
    [w + v + 0.09, over(1)],
    [w + v + r * 0.42, over(1.12, { drop: (style.drop ?? -0.19) - 0.03 })],
    [w + v + r * 0.62, sweep(1.05, -0.2, 1, { lag: 0.05, body: 0.88, lean: 0.14, drop: -0.17, high: -0.27, far: 0.3, ...feet })], // 身體先不轉回來，握把才不會頂到肚子
    [w + v + r * 0.8, CARRY],
    [w + v + r, READY],
  ];
}
/** 第一段：右腳往前踏穩，由右往左整個掃開 */
const FEET1 = { footR: foot(-0.19, 0.4, -0.15), footL: foot(0.22, -0.34, 0.55, 0.4) };
const STEP1 = { footR: foot(-0.2, 0.05, -0.3, 0.2, 0.1), footL: foot(0.2, -0.06, 0.25) };
const cut1 = (def) => sweepKeys(def, READY, { wind: 0.5, trail: 0.3, rise: 0.16, fall: -0.1, feet: FEET1, stepFeet: STEP1 });
const END1 = sweep(90 * RAD + 0.34, -0.11, 1, { lag: 0.05, drop: -0.22, ...FEET1 });

/** 重攻擊：劍先扛上右肩蓄力，再轉腰掃過超過半圈 */
const SHOULDERED = sweep(-2.2, 0.75, 1, { lag: 1.1, body: 0.4, lean: 0.02, drop: -0.13, high: -0.08, far: 0.26, footL: foot(0.22, 0.2, 0.15), footR: foot(-0.24, -0.26, -0.9) });
function heavyKeys(def) {
  const keys = sweepKeys(def, READY, { wind: 0.35, trail: 0.25, rise: 0.34, fall: -0.16, body: 0.66, drop: -0.24, feet: { footR: foot(-0.2, 0.46, -0.1), footL: foot(0.24, -0.38, 0.6, 0.5) }, stepFeet: { footR: foot(-0.22, -0.05, -0.5, 0.25, 0.08), footL: foot(0.22, 0.12, 0.2) } });
  keys.splice(1, 1, [def.windup * 0.18, sweep(-1, 0.05, 1, { lag: 0.2, lean: 0.06, drop: -0.11, high: -0.24, far: 0.3, footL: foot(0.2, 0.23, 0.12), footR: foot(-0.23, -0.24, -0.8) })], [def.windup * 0.42, SHOULDERED], [def.windup * 0.54, pose(SHOULDERED, { at: [0, -0.19, -0.03] })]);
  return keys;
}

/** 下劈：沉腰 → 舉過頭頂（雙腳不離地）→ 全身砸下 → 劍壓在地上 → 拔起來 */
const WOUND = fall(118 * RAD, {
  at: [0, -0.1, -0.06], hips: [-0.1, -0.16, 0], spine: [-0.14, -0.05, 0], chest: [-0.14, -0.05, 0], look: [0.16, 0], mid: [0.0, 0.25, 0.13],
  footL: foot(0.19, 0.12, 0.1, 0.1, 0.05), footR: foot(-0.22, -0.3, -0.6, 0.15),
});
/** 從左邊的收招位置把劍帶回正面 */
const LEAVE = sweep(1.15, 0.05, 1, { lag: 0.05, body: 0.9, drop: -0.19, high: -0.24, far: 0.31, footR: foot(-0.2, 0.2, -0.3, 0.1, 0.03), footL: foot(0.22, -0.16, 0.4, 0.3) });
/** 劍還在左前方，但已經離開身側 */
const BRINGING = sweep(0.6, 0.3, 1, { lag: 0.05, body: 0.8, drop: -0.17, high: -0.22, far: 0.34, footR: foot(-0.21, -0.1, -0.5, 0.1, 0.03), footL: foot(0.21, 0.05, 0.2, 0.1, 0.03) });
/** 舉劍途中：劍尖朝前，兩手從身體前面往上 */
const HOIST = fall(30 * RAD, { at: [0, -0.15, 0], hips: [0.1, -0.02, 0], spine: [0.02, 0, 0], chest: [0, 0, 0], look: [0.05, 0], mid: [0, -0.13, 0.31], footL: foot(0.2, 0.2, 0.1, 0.1, 0.03), footR: foot(-0.22, -0.26, -0.6, 0.1) });
const MIDFALL = fall(38 * RAD, {
  at: [0, -0.17, 0.08], hips: [0.26, 0.06, 0], spine: [0.14, 0.04, 0], chest: [0.1, 0.04, 0], mid: [0.0, -0.06, 0.34],
  footL: foot(0.21, 0.4, 0.08), footR: foot(-0.22, -0.34, -0.55, 0.45),
});
const SMASH = fall(-20 * RAD, {
  at: [0, -0.32, 0.12], hips: [0.5, 0.12, 0], spine: [0.22, 0.06, 0], chest: [0.12, 0.06, 0], look: [0.08, 0], mid: [0.0, -0.31, 0.27],
  footL: foot(0.22, 0.44, 0.08), footR: foot(-0.23, -0.4, -0.5, 0.6),
});
const PRESSED = fall(-19 * RAD, { at: [0, -0.28, 0.1], hips: [0.42, 0.08, 0], spine: [0.2, 0.04, 0], chest: [0.12, 0.04, 0], look: [0.02, 0], mid: [0.0, -0.31, 0.27], footL: foot(0.22, 0.42, 0.08), footR: foot(-0.23, -0.38, -0.5, 0.5) });
function smashKeys(def, from, { high = WOUND, hit = SMASH } = {}) {
  const { windup: w, active: v, recovery: r } = def;
  return [[0, from], ...(from === READY ? [[w * 0.18, HOIST]] : [[w * 0.14, LEAVE], [w * 0.3, BRINGING], [w * 0.46, HOIST]]), [w * (from === READY ? 0.56 : 0.68), high], [w * 0.8, pose(high, { at: [high.at[0], high.at[1] + 0.02, high.at[2] - 0.02] })], [w + v * 0.25, MIDFALL], [w + v * 0.78, hit], [w + v + 0.05, hit], [w + v + r * 0.5, PRESSED], [w + v + r, READY]];
}

/** 第三段：往後仰到底，踏步砸地；之後三道餘震，每一道再往下壓一次 */
const TOWER = fall(132 * RAD, {
  at: [0, -0.05, -0.1], hips: [-0.2, -0.1, 0], spine: [-0.18, -0.03, 0], chest: [-0.18, -0.03, 0], look: [0.05, 0], mid: [0.0, 0.29, 0.1],
  footL: foot(0.19, 0.2, 0.05, 0.1, 0.26), footR: foot(-0.22, -0.26, -0.6),
});
const QUAKE = fall(-21 * RAD, {
  at: [0, -0.4, 0.14], hips: [0.56, 0.08, 0], spine: [0.24, 0.04, 0], chest: [0.14, 0.04, 0], look: [0.1, 0], mid: [-0.03, -0.27, 0.3],
  footL: foot(0.25, 0.46, 0.1), footR: foot(-0.29, -0.34, -0.6, 0.6),
});
function quakeKeys(def, from) {
  const { windup: w, active: v, recovery: r, waves } = def;
  const keys = [[0, from], [w * 0.24, HOIST], [w * 0.52, TOWER], [w * 0.78, TOWER], [w * 0.92, MIDFALL], [w + 0.02, QUAKE]];
  for (let i = 1; i < waves.count; i++) {
    const t = w + i * waves.interval;
    keys.push([t - 0.035, pose(QUAKE, { at: [0, -0.37, 0.13], hips: [0.5, 0.08, 0] })], [t + 0.02, pose(QUAKE, { at: [0, -0.415, 0.15] })]);
  }
  return [...keys, [w + v, QUAKE], [w + v + r * 0.45, PRESSED], [w + v + r, READY]];
}

function idle(t) {
  const b = Math.sin((t / 3.4) * TAU);
  const s = Math.sin((t / 3.4) * TAU - 0.9);
  // 呼吸慢而深，劍尖跟著微微起落
  return ready({ at: [s * 0.005, -0.085 + b * 0.007, 0], spine: [0.06 + s * 0.01, -0.06, 0], chest: [0.05 + b * 0.028, -0.06 + s * 0.008, 0], mid: [0.04, -0.32 + b * 0.006, 0.25], blade: [-0.2, -0.14 + s * 0.016, 0.97] });
}

/** 走路：雙手持劍，一步一步踩實，每一步身體都往下沉。跑步：雙手把劍端在身體前面，劍尖斜向前上方，隨步伐沉重地起落 */
function walk(phase, speed, period) {
  const g = WALK;
  const { s, up, footL, footR } = stride(phase, speed, period, g);
  const sway = Math.sin((phase - g.duty * 0.5) * TAU + Math.PI / 2);
  return ready({
    at: [sway * 0.024, g.drop - up * g.sink, 0], hips: [g.lean, -s * g.twist - 0.06, sway * -0.03], spine: [0.05, s * g.twist * 0.7 - 0.06, sway * 0.02], chest: [0.05, s * g.twist * 0.7 - 0.08, 0], look: [0.02, 0],
    mid: [0.04, -0.32 - up * 0.006, 0.25], blade: [-0.24, -0.16 - up * 0.02, 0.96], footL, footR,
  });
}
function run(phase, speed, period) {
  const g = RUN;
  const { s, up, footL, footR } = stride(phase, speed, period, g);
  const sway = Math.sin((phase - g.duty * 0.5) * TAU + Math.PI / 2);
  return two({
    at: [sway * 0.018, g.drop - up * g.sink, 0], hips: [g.lean, -s * g.twist - 0.12, s * 0.03], spine: [g.lean * 0.4, s * g.twist * 0.8 - 0.06, 0], chest: [g.lean * 0.2, s * g.twist * 0.6 - 0.06, 0], look: [0.02, 0],
    mid: [0.01 - s * 0.012, -0.27 - up * 0.014, 0.28], blade: [-0.52 - s * 0.025, 0.3 - up * 0.04, 0.8], footL, footR,
  });
}
const WALK = { duty: 0.6, reach: 0.27, roll: 1.2, strike: 1.0, kick: 0.01, fold: 0.3, lift: 0.07, sink: 0.018, lean: 0.09, drop: -0.075, twist: 0.12, width: 0.13 };
const RUN = { duty: 0.27, reach: 0.27, roll: 1.9, strike: 1.0, kick: 0.26, fold: 0.7, lift: 0.22, sink: 0.032, lean: 0.27, drop: -0.1, twist: 0.17, width: 0.11 };
const WALK_TIME = 0.8;
const RUN_TIME = 0.64;

function moves({ attacks: [a, b, c], heavy, dash }) {
  const keys = [[a, cut1(a)], [b, smashKeys(b, END1)], [c, quakeKeys(c, PRESSED)], [heavy, heavyKeys(heavy)], [dash, smashKeys(dash, READY)]];
  return keys.map(([def, list]) => [def, choreograph(list)]);
}

/** 刀光用：某一招在時間 t 時握劍的位置與劍的方向（已含模型放大倍率） */
export function createDornBlades(weapon, scale, skills = []) {
  const ultimate = skills.filter(({ id }) => id === 'dorn_colossus').map((def) => [def, choreograph(dornSkills(def))]);
  const paths = new Map([...moves(weapon), ...ultimate].map(([def, sample]) => [def.id, (t) => { const { grip, blade } = solve(sample(t)); return { grip: grip.multiplyScalar(scale), blade }; }]));
  return (id) => paths.get(id);
}

/** @returns {import('three').AnimationClip[]} 與原本片段同名，用來取代它們 */
export function createDornClips({ weapon, skills, dodge }, { run: fast, walk: slow, scale }) {
  const whole = (def) => def.windup + def.active + def.recovery;
  return [
    bakeReach('idle', 3.4, (t) => clearWaist(idle(t))),
    bakeReach('walk', WALK_TIME, (t) => clearWaist(walk(t / WALK_TIME, slow / scale, WALK_TIME))),
    bakeReach('run', RUN_TIME, (t) => clearWaist(run(t / RUN_TIME, fast / scale, RUN_TIME))),
    ...Object.entries(dornReactions(dodge)).map(([name, keys]) => bakeReach(name, keys.at(-1)[0], choreograph(keys))),
    ...skills.list.filter(dornSkills).map((def) => bakeReach(def.id, whole(def), choreograph(dornSkills(def)))),
    ...moves(weapon).map(([def, sample]) => bakeReach(def.id, whole(def), sample)),
  ];
}
