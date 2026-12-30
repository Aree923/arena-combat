import { SWING } from '../weapons/weaponDefinitions.js';
import { ARM, bakeReach, choreograph, solve } from './reachRig.js';

/**
 * 焰心・阿爾的專屬動作：待機、走、跑、五段普攻、重攻擊、衝刺攻擊。
 * 只換畫面。前搖、有效、後搖全部讀自攻擊定義，揮劍的角度也由判定的扇形推導，因此劍、刀光與判定同步。
 */
const RAD = Math.PI / 180;
const TAU = Math.PI * 2;
const foot = (x, z, yaw = 0, heel = 0, lift = 0) => [x, z, yaw, heel, lift];
const pose = (base, change) => ({ ...base, ...change });

/** 備戰：側身低架，劍斜指前方下方，左手自然護在身前 */
export const READY = Object.freeze({
  at: [0.01, -0.075, -0.01], hips: [0.1, -0.42, 0.02], spine: [0.06, -0.1, 0], chest: [0.05, -0.12, 0], look: [0.03, 0.04],
  hand: [-0.12, -0.35, 0.15], blade: [-0.22, -0.3, 0.92], edge: [0, 1, 0.3], elbow: [-0.45, -0.1, -1],
  left: [0.12, 0.4, 0.25, 0.58], grab: [0],
  footL: foot(0.13, 0.24, 0.05), footR: foot(-0.15, -0.23, -0.75, 0.12), spin: [0],
});

/** 水平方向 a（0 為正前、正值向左）、仰角 e 的單位方向 */
const aim = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];

const reach = (a, e, extend) => aim(a, e).map((v) => v * ARM * extend);

/**
 * 橫斬途中的一刻。a、e：劍的方向與仰角；way：1 由右向左、-1 由左向右
 * lag：劍落後手臂多少角度（起手大、揮出後變小，力量才像是由肩膀甩到劍尖）；sink：手臂比劍低多少；extend：手臂伸直的程度
 */
function slash(a, e, way, { lag = 0.3, sink = 0.5, extend = 0.96, body = 0.56, lean = 0.27, drop = -0.205, ...rest }) {
  const turnBody = a * body;
  return pose(READY, {
    at: [way * Math.sin(a) * -0.02, drop, 0.05], hips: [lean, turnBody * 0.5, way * 0.05], spine: [0.08, turnBody * 0.25, way * 0.04], chest: [0.06, turnBody * 0.45, -way * 0.03], look: [0.02, a * 0.08],
    hand: reach(a + lag * way, e * 0.8 - sink, extend), blade: aim(a, e),
    edge: [-way * Math.cos(a), 0.3, way * Math.sin(a)], elbow: [-0.35, -1, -0.15],
    left: LEFT_OUT,
    ...rest,
  });
}
/** 左手 [往前擺、往外張、往內收、手肘彎曲]：起手時護在身前，揮出後順勢擺到身後平衡 */
const LEFT_IN = [0.75, 0.2, 0.35, 0.95];
const LEFT_OUT = [-0.62, 0.42, 0.1, 0.42];

/** 一段橫斬：起手 → 判定區間內等速掃過扇形 → 餘勢 → 備戰。bow：途中往下兜的幅度，從背後才看得到弧面 */
function slashKeys(def, from, { wind, trail, rise, fall, bow = 0.42, feet, stepFeet, tuck = LEFT_IN, open = LEFT_OUT, ...style }) {
  const way = def.swing === SWING.LEFT_TO_RIGHT ? -1 : 1;
  const { windup: w, active: v, recovery: r } = def;
  const half = (def.arc / 2) * way;
  const mixTo = (from_, to, u) => from_.map((x, i) => x + (to[i] - x) * u);
  const at = (u) => slash(-half + 2 * half * u, rise + (fall - rise) * u - Math.sin(u * Math.PI) * bow, way, { ...style, lag: 0.95 - 0.8 * u, extend: 0.86 + 0.12 * Math.min(1, u * 2), left: mixTo(tuck, open, u), ...feet });
  return [
    [0, from],
    [w * 0.55, slash(-half - wind * way, rise * 1.4, way, { ...style, lag: 1.15, sink: 0.35, extend: 0.72, lean: 0.12, drop: -0.13, left: tuck, ...stepFeet })],
    [w, at(0)], [w + v * 0.33, at(0.33)], [w + v * 0.66, at(0.66)], [w + v, at(1)],
    [w + v + 0.07, slash(half + trail * way, fall * 1.15, way, { ...style, lag: 0.22, sink: 0.6, extend: 0.97, left: open, ...feet })],
    [w + v + r * 0.5, slash(half + (trail + 0.06) * way, fall * 1.2, way, { ...style, lag: 0.22, sink: 0.6, extend: 0.94, left: open, ...feet })],
    [w + v + r, READY],
  ];
}

/** 第一段：右腳跨步，由右上斬向左下 */
const FEET1 = { footR: foot(-0.13, 0.42, -0.1), footL: foot(0.15, -0.38, 0.5, 0.55) };
const cut1 = (def) => slashKeys(def, READY, { wind: 0.85, trail: 0.45, rise: 0.6, fall: -0.32, feet: FEET1, stepFeet: { footR: foot(-0.14, 0.1, -0.2, 0.2, 0.1), footL: foot(0.14, -0.05, 0.3, 0.15) } });
const END1 = slash(65 * RAD + 0.51, -0.38, 1, { lag: 0.22, sink: 0.6, extend: 0.94, ...FEET1 });

/** 第二段：左腳跨步，反手由左斬回右側，身體整個打開 */
const FEET2 = { footL: foot(0.15, 0.42, 0.1), footR: foot(-0.19, -0.34, -0.7, 0.45) };
const cut2 = (def) => slashKeys(def, END1, { wind: 0.55, tuck: [-0.3, 0.38, 0.15, 0.55], open: [-0.3, 0.6, 0.1, 0.45], trail: 0.75, rise: -0.3, fall: 0.48, body: 0.55, feet: FEET2, stepFeet: { footL: foot(0.14, 0.02, 0.2, 0.2, 0.1), footR: foot(-0.15, 0.1, -0.3) } });
const END2 = slash(-65 * RAD - 0.81, 0.58, -1, { lag: 0.22, sink: 0.6, extend: 0.94, body: 0.55, left: [-0.3, 0.6, 0.1, 0.45], ...FEET2 });

/** 直刺：收劍到腰後，整個人弓步送出去 */
const COIL = pose(READY, {
  at: [0, -0.17, -0.09], hips: [0.16, -0.75, 0], spine: [0.05, -0.18, 0], chest: [0.04, -0.25, 0], look: [0.02, 0],
  hand: [-0.06, -0.24, -0.1], blade: [0.1, 0.06, 1], edge: [0, 1, 0], elbow: [-0.3, 0.1, -1],
  left: [1.15, 0.12, 0.1, 0.4], footL: foot(0.13, 0.12, 0.2), footR: foot(-0.16, -0.1, -0.6, 0.1, 0.06),
});
const STAB = pose(READY, {
  at: [0, -0.27, 0.14], hips: [0.36, 0.42, 0], spine: [0.1, 0.16, 0], chest: [0.0, 0.3, 0], look: [-0.02, 0],
  hand: [0.05, -0.12, 0.42], blade: [0.03, 0.04, 1], edge: [0, 1, 0], elbow: [-0.4, -1, 0],
  left: [-0.85, 0.4, 0.05, 0.3], footR: foot(-0.11, 0.5, -0.05), footL: foot(0.14, -0.34, 0.4, 0.5),
});
const PULL = pose(STAB, { at: [0, -0.24, 0.05], hips: [0.26, 0.05, 0], chest: [0, 0.02, 0], hand: [-0.02, -0.23, 0.14], elbow: [-0.3, -0.4, -1], left: [-0.35, 0.32, 0.2, 0.8] });
function thrustKeys(def, from) {
  const { windup: w, active: v, recovery: r, multiHit } = def;
  const keys = [[0, from], [w * 0.62, COIL]];
  const hits = multiHit ? Array.from({ length: multiHit.count }, (_, i) => w + i * multiHit.interval) : [w];
  hits.forEach((t, i) => {
    if (i) keys.push([t - 0.022, PULL]);
    keys.push([t + 0.035, STAB]);
  });
  const deep = pose(STAB, { at: [0, -0.285, 0.17], hand: [0.05, -0.12, 0.43] });
  return [...keys, [w + v + 0.03, deep], [w + v + r * 0.45, STAB], [w + v + r, READY]];
}

/** 第四段：順勢轉身一整圈，借旋轉把劍掃出去 */
function whirlKeys(def, from) {
  const { windup: w, active: v, recovery: r, arc } = def;
  const start = TAU - arc / 2; // 判定開始時劍的方向，已經先轉了大半圈
  const at = (blade, rel, spin, change) => slash(rel, 0.06, 1, { lag: 0.35, extend: 0.97, body: 0.7, lean: 0.2, drop: -0.21, spin: [spin ?? blade - rel], ...change });
  const tuck = { footL: foot(0.12, 0.05, 0.1, 0.2), footR: foot(-0.14, -0.08, -0.2, 0.5, 0.07), left: [0.5, 0.18, 0.5, 1.15], lag: 0.6, extend: 0.86 };
  const wide = { footL: foot(0.15, 0.2, 0.1), footR: foot(-0.18, -0.2, -0.5, 0.4, 0.02), left: [-0.25, 0.64, 0.1, 0.35] };
  const end = pose(at(0, 0.75, TAU, { lag: 0.15 }), { at: [0, -0.24, 0.05], footL: foot(0.17, 0.36, 0.1), footR: foot(-0.19, -0.29, -0.7, 0.3), look: [0.02, 0.05] });
  return [
    [0, pose(from, { spin: [0] })],
    [w * 0.45, at(0, -0.7, 1.5, tuck)],
    [w, at(start, -0.5, undefined, tuck)],
    [w + v * 0.5, at(TAU, -0.05, undefined, wide)],
    [w + v, at(TAU + arc / 2, 0.75, undefined, wide)],
    [w + v + 0.09, pose(end, { spin: [TAU + 0.5] })],
    [w + v + r * 0.5, pose(end, { spin: [TAU + 0.12] })],
    [w + v + r, pose(READY, { spin: [TAU] })],
  ];
}
const END4 = pose(slash(0.75, 0.06, 1, { lag: 0.15, extend: 0.97, body: 0.7, lean: 0.2 }), { at: [0, -0.24, 0.05], footL: foot(0.17, 0.36, 0.1), footR: foot(-0.19, -0.29, -0.7, 0.3) });

/** 下劈：蹲低 → 雙腳離地舉劍過頭 → 全身砸下。b 為劍在垂直面上的角度（90° 為正上方） */
const chop = (b, change) => pose(READY, {
  blade: [0.04, Math.sin(b), Math.cos(b)], edge: [0, Math.cos(b), -Math.sin(b)], elbow: [-0.9, -0.2, 0.1], look: [0.08, 0], hips: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], ...change,
});
const CROUCH = chop(150 * RAD, {
  at: [0, -0.27, -0.04], hips: [0.32, -0.35, 0], spine: [0.12, -0.1, 0], chest: [0.08, -0.15, 0], hand: [-0.15, 0.0, 0.17], left: [0.95, 0.15, 0.5, 0.95], grab: [0],
  footL: foot(0.14, 0.18, 0.1), footR: foot(-0.16, -0.16, -0.4, 0.35), elbow: [-0.5, -1, -0.1],
});
const RAISED = chop(128 * RAD, {
  at: [0, 0.13, -0.02], hips: [-0.16, -0.14, 0], spine: [-0.16, -0.05, 0], chest: [-0.16, -0.05, 0], hand: [0.06, 0.31, 0.12], left: [2.3, 0.1, 0.3, 0.9], grab: [1], look: [0.22, 0],
  footL: foot(0.12, 0.16, 0.05, 0.3, 0.3), footR: foot(-0.13, -0.3, -0.2, 0.9, 0.26), elbow: [-0.9, 0.1, 0.5],
});
const DROP = chop(35 * RAD, {
  at: [0, -0.1, 0.08], hips: [0.3, 0.1, 0], spine: [0.16, 0.05, 0], chest: [0.12, 0.06, 0], hand: [0.1, 0.06, 0.38], left: [1.5, 0.05, 0.3, 0.4], grab: [1],
  footL: foot(0.15, 0.36, 0.05, 0, 0.03), footR: foot(-0.17, -0.32, -0.4, 0.6, 0.04), elbow: [-0.7, -0.8, 0],
});
const SMASH = chop(-26 * RAD, {
  at: [0, -0.36, 0.14], hips: [0.58, 0.16, 0], spine: [0.24, 0.08, 0], chest: [0.14, 0.1, 0], hand: [0.12, -0.32, 0.27], left: [0.7, 0.15, 0.3, 0.5], grab: [1], look: [0.1, 0],
  footL: foot(0.17, 0.46, 0.08), footR: foot(-0.19, -0.4, -0.5, 0.7), elbow: [-0.6, 0, -0.8],
});
const SETTLE = pose(SMASH, { at: [0, -0.31, 0.12], hips: [0.48, 0.14, 0], hand: [0.04, -0.34, 0.26], blade: [0.02, -0.4, 0.92], left: [0.0, 0.42, 0.15, 0.5], grab: [0] });
function chopKeys(def, from) {
  const { windup: w, active: v, recovery: r } = def;
  return [[0, from], [w * 0.36, CROUCH], [w * 0.82, RAISED], [w + v * 0.3, DROP], [w + v * 0.8, SMASH], [w + v + 0.05, SMASH], [w + v + r * 0.5, SETTLE], [w + v + r, READY]];
}

function idle(t) {
  const b = Math.sin((t / 2.8) * TAU);
  const s = Math.sin((t / 2.8) * TAU - 0.9);
  const add = (v, d) => v.map((x, i) => x + (d[i] ?? 0));
  return pose(READY, {
    at: add(READY.at, [0, b * 0.008, s * 0.004]), spine: add(READY.spine, [s * 0.012, 0, 0]), chest: add(READY.chest, [b * 0.03, s * 0.01, 0]),
    hand: add(READY.hand, [0, s * 0.012, b * 0.006]), blade: add(READY.blade, [0, s * 0.03, 0]), left: add(READY.left, [b * 0.02, s * 0.015, 0, s * 0.03]),
  });
}

/**
 * 步態：腳著地時以地面的速度往後退，因此不會滑步；離地時收腿、往前送。
 * @param {{duty:number, reach:number, lift:number, bounce:number, lean:number, drop:number, twist:number, arms:number, carry:number}} g duty 為著地時間的比例；reach 為前腳落點
 */
function gait(phase, speed, period, g) {
  const travel = speed * period * g.duty;
  const step = (offset) => {
    const p = (((phase + offset) % 1) + 1) % 1;
    if (p < g.duty) {
      const u = p / g.duty;
      return { z: g.reach - travel * u, heel: Math.max(0, u - 0.45) ** 1.3 * g.roll, lift: 0, toe: Math.max(0, 0.18 - u) * g.strike };
    }
    const u = (p - g.duty) / (1 - g.duty);
    const s = u * u * (3 - 2 * u);
    return { z: g.reach - travel + travel * s - Math.sin(u * Math.PI) * g.kick * (1 - u), heel: g.roll * 0.46 * (1 - u) ** 1.5 + Math.sin(u * Math.PI) * g.fold, lift: Math.sin(Math.min(1, u * 1.12) * Math.PI) * g.lift * (1.15 - 0.45 * u), toe: Math.max(0, u - 0.75) * g.strike * 0.7 };
  };
  const L = step(0);
  const R = step(0.5);
  const s = Math.cos((phase - g.duty * 0.4) * TAU); // 左腳在前時為正
  const up = Math.cos((phase - g.duty * 0.5) * 2 * TAU); // 著地中點最低
  const f = ({ z, heel, lift, toe }, side) => foot(side * g.width, z, -side * 0.02, heel - toe, lift);
  return pose(READY, {
    at: [Math.sin((phase - g.duty * 0.5) * TAU + Math.PI / 2) * -0.012, g.drop - up * g.bounce, 0], hips: [g.lean, -s * g.twist, s * 0.03], spine: [g.lean * 0.35, s * g.twist * 0.8, 0], chest: [g.lean * 0.2, s * g.twist * 1.3 - g.carry * 0.16, 0], look: [0.02, 0],
    hand: [-0.13 - g.carry * 0.03, -0.35 + up * 0.012, 0.12 - g.carry * 0.3 + s * g.arms * 0.1], blade: [-0.3 - g.carry * 0.06, -0.42 + g.carry * 0.18 + up * 0.03, 0.86 - g.carry * 1.72 - s * 0.06], edge: [0, 1, 0.3 - g.carry * 0.6], elbow: [-0.6, 0.3, -0.8],
    left: [0.12 * g.arms - s * g.arms * 0.8, 0.2, 0.2 + Math.max(0, -s) * 0.25 * g.arms, 0.5 + g.arms * (0.85 - s * 0.2)],
    footL: f(L, 1), footR: f(R, -1),
  });
}
const RUN = { duty: 0.235, reach: 0.27, roll: 2.1, strike: 1.2, kick: 0.34, fold: 0.75, lift: 0.27, bounce: 0.028, lean: 0.27, drop: -0.09, twist: 0.2, arms: 1, carry: 1, width: 0.075 };
const WALK = { duty: 0.56, reach: 0.26, roll: 1.5, strike: 1.2, kick: 0.02, fold: 0.35, lift: 0.07, bounce: 0.012, lean: 0.08, drop: -0.06, twist: 0.1, arms: 0.4, carry: 0, width: 0.09 };
const RUN_TIME = 0.6;
const WALK_TIME = 0.72;

/** 每一段攻擊的動作：由定義產生關鍵姿勢，再變成時間的函式 */
function moves({ attacks, heavy, dash }) {
  const [a, b, c, d, e] = attacks;
  const list = [[a, cut1(a)], [b, cut2(b)], [c, thrustKeys(c, END2)], [d, whirlKeys(d, STAB)], [e, chopKeys(e, END4)], [heavy, chopKeys(heavy, READY)], [dash, thrustKeys(dash, READY)]];
  return list.map(([def, keys]) => [def, choreograph(keys)]);
}

/** 刀光用：某一招在時間 t 時握劍的位置與劍的方向（已含模型放大倍率）；沒有專屬動作的招式回傳 undefined */
export function createBladePath(weapon, scale) {
  const paths = new Map(moves(weapon).map(([def, sample]) => [def.id, (t) => { const { grip, blade } = solve(sample(t)); return { grip: grip.multiplyScalar(scale), blade }; }]));
  return (id) => paths.get(id);
}

/**
 * @param {import('../entities/Character.js').Character} character
 * @param {{run:number, walk:number, scale:number}} speed 片段以播放速率 1 對應的移動速度；scale 為模型放大倍率
 * @returns {import('three').AnimationClip[]} 與原本片段同名，用來取代它們
 */
export function createAlderClips({ weapon }, { run, walk, scale }) {
  return [
    bakeReach('idle', 2.8, idle),
    bakeReach('walk', WALK_TIME, (t) => gait(t / WALK_TIME, walk / scale, WALK_TIME, WALK)),
    bakeReach('run', RUN_TIME, (t) => gait(t / RUN_TIME, run / scale, RUN_TIME, RUN)),
    ...moves(weapon).map(([def, sample]) => bakeReach(def.id, def.windup + def.active + def.recovery, sample)),
  ];
}
