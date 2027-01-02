import { SWING } from '../weapons/weaponDefinitions.js';
import { TAU, foot } from './alderPoses.js';
import { stride } from './gait.js';
import { kyleReactions, kyleSkills } from './kyleActs.js';
import { COCK, HOOK, OPEN, PASS, READY, TUCK, cleave, held, slash } from './kylePoses.js';
import { bakeReach, choreograph, solve } from './reachRig.js';

/**
 * 嵐刃・凱爾的專屬動作：待機、走、跑、五段普攻、重攻擊、衝刺攻擊。閃避、受擊與技能在 kyleActs.js。
 * 全程反手握劍：橫斬由手肘帶頭、轉腰甩出去，第三段由外往內勾刺，衝刺攻擊貼身橫切而過，第四段騰空旋轉，第五段轉身跳起、兩手往下釘。
 * 只換畫面，前搖、有效、後搖全部讀自攻擊定義，揮劍角度由判定的扇形推導。
 */
const mix = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);

/** 一段橫斬：起手 → 判定區間內掃過扇形 → 餘勢 → 備戰。bow：途中往下兜的幅度 */
function cutKeys(def, from, { wind, trail, rise, fall, bow = 0.34, feet, stepFeet, tuck = TUCK, open = OPEN, ...style }) {
  const way = def.swing === SWING.LEFT_TO_RIGHT ? -1 : 1;
  const { windup: w, active: v, recovery: r } = def;
  const half = (def.arc / 2) * way;
  const at = (u) => slash(-half + 2 * half * u, rise + (fall - rise) * u - Math.sin(u * Math.PI) * bow, way, { ...style, lag: 0.3 * (1 - u), left: mix(tuck, open, u), ...feet });
  const after = (k, e) => slash(half + (trail + k) * way, e, way, { ...style, left: open, ...feet });
  return [
    [0, from],
    [w * 0.58, slash(-half - wind * way, rise * 1.3, way, { ...style, lag: 0.3, lean: 0.08, drop: -0.08, left: tuck, ...stepFeet })],
    [w, at(0)], [w + v * 0.33, at(0.33)], [w + v * 0.66, at(0.66)], [w + v, at(1)],
    [w + v + 0.06, after(0, fall * 1.1)], [w + v + r * (way > 0 ? 0.3 : 0.36), after(0.02, fall * 1.1)], ...(way > 0 ? [[w + v + r * 0.46, slash(0.62, 0.15, way, { ...style, left: open, ...feet })], [w + v + r * 0.76, PASS]] : []), [w + v + r, READY],
  ];
}
/** 第一段：右腳跨一大步，由右下往左上挑 */
const FEET1 = { footR: foot(-0.1, 0.44, -0.1), footL: foot(0.12, -0.4, 0.4, 0.75) };
const CUT1 = { wind: 0.7, trail: 0.2, rise: -0.34, fall: 0.34, bow: 0.1, body: 0.72, feet: FEET1, stepFeet: { footR: foot(-0.11, 0.16, -0.2, 0.1, 0.12), footL: foot(0.12, -0.08, 0.3, 0.3) } };
const END1 = (def) => slash(def.arc / 2 + 0.25, 0.39, 1, { body: 0.72, ...FEET1 });
/** 第二段：左腳接著跨，反手往右下斬回去 */
const FEET2 = { footL: foot(0.12, 0.44, 0.1), footR: foot(-0.14, -0.36, -0.6, 0.6) };
const CUT2 = { wind: 0.25, trail: 0.6, rise: 0.32, fall: -0.26, bow: 0.12, body: 0.7, feet: FEET2, tuck: [-0.3, 0.45, 0.1, 0.4], open: [0.35, 0.65, 0.1, 0.5], stepFeet: { footL: foot(0.12, 0.06, 0.2, 0.2, 0.12), footR: foot(-0.12, 0.1, -0.3, 0.1) } };
const END2 = (def) => slash(-def.arc / 2 - 0.65, -0.3, -1, { body: 0.7, left: CUT2.open, ...FEET2 });

/** 第三段：弓步勾刺。拳頭從耳朵旁邊繞進來，由外往內、由上往下刺 */
function hookKeys({ windup: w, active: v, recovery: r }, from) {
  const deep = held(HOOK, { at: [0, -0.27, 0.15], spine: [0.1, 0.12, 0.05] });
  return [[0, from], [w * 0.62, COCK], [w + 0.03, HOOK], [w + v + 0.04, deep], [w + v + r * 0.36, deep], [w + v + r * 0.7, PASS], [w + v + r, READY]];
}
/** 衝刺攻擊：貼身衝過去，前臂擋在胸前，劍橫著拉過對手的腰 */
function rushKeys({ windup: w, active: v, recovery: r }) {
  const low = { lean: 0.5, drop: -0.25, left: [-0.9, 0.35, 0, 0.2], look: [-0.04, 0] };
  const lead = { footR: foot(-0.09, 0.48, -0.05), footL: foot(0.12, -0.46, 0.35, 0.8) };
  const done = slash(-1.55, 0.02, -1, { ...low, lean: 0.4, body: 0.5, ...lead });
  return [[0, READY], [w * 0.72, slash(-0.15, -0.1, -1, { ...low, left: [0.5, 0.2, 0.4, 1], footL: foot(0.1, 0.3, 0.05), footR: foot(-0.12, -0.34, -0.3, 0.8) })], [w, slash(-0.1, -0.05, -1, { ...low, ...lead })], [w + v * 0.6, slash(-0.65, 0, -1, { ...low, ...lead })], [w + v + 0.05, done], [w + v + r * 0.36, done], [w + v + r, READY]];
}

/** 第四段：蹬離地面，整個人橫著轉一圈，劍畫出一個大圓 */
function spiralKeys(def, from) {
  const { windup: w, active: v, recovery: r, arc } = def;
  const start = TAU - arc / 2; // 判定開始時劍的方向，已經先轉了大半圈
  const at = (blade, rel, spin, change) => slash(rel, 0.08, 1, { body: 0.5, lean: 0.1, spin: [spin ?? blade - rel], ...change });
  const jump = (y, change) => ({ drop: y, footL: foot(0.07, 0.06, 0, 0.5, Math.max(0, y + 0.16)), footR: foot(-0.08, -0.3, 0, 1.25, Math.max(0, y + 0.3)), left: [0.1, 1.2, 0, 0.15], ...change });
  const end = at(0, 0.8, TAU, { body: 0.72, drop: -0.2, lean: 0.16, left: [-0.3, 0.9, 0, 0.3], footL: foot(0.14, 0.34, 0.1), footR: foot(-0.15, -0.28, -0.6, 0.45) });
  return [
    [0, held(from, { spin: [0] })],
    [w * 0.42, at(0, -0.7, 1.4, { drop: -0.2, left: [0.4, 0.2, 0.5, 1.1], footL: foot(0.1, 0.06, 0.1, 0.35), footR: foot(-0.11, -0.06, -0.2, 0.5) })],
    [w, at(start, -0.5, undefined, jump(0.02))],
    [w + v * 0.5, at(TAU, -0.05, undefined, jump(0.1))],
    [w + v, at(TAU + arc / 2, 0.75, undefined, jump(-0.05, { body: 0.68, footL: foot(0.11, 0.16, 0, 0.2, 0.05), footR: foot(-0.12, -0.24, 0, 0.9, 0.1) }))],
    [w + v + 0.08, held(end, { spin: [TAU + 0.4] })], [w + v + r * 0.42, held(end, { spin: [TAU + 0.1] })], [w + v + r * 0.74, held(PASS, { spin: [TAU] })], [w + v + r, held(READY, { spin: [TAU] })],
  ];
}
const END4 = slash(0.8, 0.08, 1, { body: 0.72, drop: -0.2, footL: foot(0.14, 0.34, 0.1), footR: foot(-0.15, -0.28, -0.6, 0.45) });

/** 第五段與重攻擊：蹬地跳起，空中轉一圈，兩手把劍舉過頭，整個人壓下來釘進地裡 */
const GATHER = slash(-0.3, -0.1, 1, { lean: 0.34, drop: -0.25, left: [0.9, 0.25, 0.4, 0.8], footL: foot(0.11, 0.17, 0.05), footR: foot(-0.13, -0.24, -0.25, 0.6) });
const ALOFT = cleave(0.95, 1.5, -0.12, { at: [0, 0.2, -0.02], hips: [-0.16, -0.05, 0], spine: [-0.14, -0.03, 0], chest: [-0.16, -0.03, 0], look: [0.24, 0], left: [2.2, 0.1, 0.3, 0.9], footL: foot(0.08, 0.2, 0, 0.3, 0.44), footR: foot(-0.09, -0.3, 0, 1.3, 0.38) });
const BRINK = cleave(0.3, 0.75, -0.75, { at: [0, -0.04, 0.08], hips: [0.3, 0.05, 0], spine: [0.14, 0.03, 0], chest: [0.1, 0.02, 0], left: [1.6, 0.1, 0.3, 0.6], footL: foot(0.1, 0.38, 0.05, 0, 0.08), footR: foot(-0.12, -0.36, -0.3, 0.9, 0.12) });
const LANDED = cleave(-0.45, 0.3, -1.12, { at: [0, -0.35, 0.1], hips: [0.46, 0.05, 0], spine: [0.2, 0.03, 0], chest: [0.12, 0.02, 0], left: [1.1, 0.1, 0.3, 0.6], look: [0.02, 0], footL: foot(0.14, 0.46, 0.08), footR: foot(-0.15, -0.42, -0.4, 0.85) });
const RISING = slash(-0.5, -0.5, -1, { body: 0.3, lean: 0.34, drop: -0.22, sink: -0.2, left: [0.9, 0.3, 0.2, 0.8], footL: LANDED.footL, footR: foot(-0.14, -0.36, -0.5, 0.6) });
function fallKeys({ windup: w, active: v, recovery: r }, from) {
  const turn = (spin, y, change) => slash(-0.2, -0.15, 1, { spin: [spin], at: [0, y, 0], lean: 0.06, body: 0.5, sink: 0.3, left: [1.2, 0.3, 0.4, 0.9], footL: foot(0.07, 0.1, 0, 0.5, Math.max(0, y + 0.2)), footR: foot(-0.07, -0.18, 0, 1.2, Math.max(0, y + 0.24)), ...change });
  return [[0, held(from, { spin: [0] })], [w * 0.2, GATHER], [w * 0.52, turn(TAU * 0.5, 0.06)], [w * 0.84, held(ALOFT, { spin: [TAU] })], ...[[w + v * 0.3, BRINK], [w + v * 0.8, LANDED], [w + v + r * 0.24, LANDED], [w + v + r * 0.52, RISING], [w + v + r, READY]].map(([t, p]) => [t, held(p, { spin: [TAU] })])];
}

/** 待機：踮著腳輕輕彈，站不住的樣子 */
const IDLE_TIME = 2.4;
function idle(t) {
  const b = Math.sin((t / IDLE_TIME) * TAU * 2), s = Math.sin((t / IDLE_TIME) * TAU - 0.9);
  const add = (v, d) => v.map((x, i) => x + (d[i] ?? 0));
  return { ...READY,
    at: add(READY.at, [s * 0.008, b * 0.009, 0]), spine: add(READY.spine, [0, s * 0.015, 0]), chest: add(READY.chest, [b * 0.018, s * 0.012, 0]),
    hand: add(READY.hand, [0, b * 0.007, s * 0.006]), blade: add(READY.blade, [s * 0.02, s * 0.03, 0]), left: add(READY.left, [b * 0.03, s * 0.015, 0, b * 0.04]),
    footR: add(READY.footR, [0, 0, 0, b * 0.05]),
  };
}

const RUN = { duty: 0.215, reach: 0.27, roll: 2.2, strike: 1.0, kick: 0.38, fold: 0.85, lift: 0.3, bounce: 0.03, lean: 0.36, drop: -0.085, twist: 0.2, width: 0.06 };
const WALK = { duty: 0.58, reach: 0.27, roll: 1.4, strike: 1.1, kick: 0.01, fold: 0.3, lift: 0.06, bounce: 0.014, lean: 0.02, drop: -0.045, twist: 0.1, width: 0.07 };
const RUN_TIME = 0.56;
const WALK_TIME = 0.74;
/** 手臂垂在身體右側、劍拖在後面。swing：上臂往前擺的角度，bend：手肘彎多少，wrist：劍和前臂的夾角；劍跟著前臂一起擺，手腕不動 */
function hang(swing, bend, wrist = 1.75, out = 0.16) {
  const ray = (t, out) => { const n = Math.hypot(1, out); return [-out / n, -Math.cos(t) / n, Math.sin(t) / n]; };
  const [u, f] = [ray(swing, out), ray(swing + bend, out * 0.75)];
  return { hand: u.map((v, i) => v * 0.231 + f[i] * 0.22), elbow: [-0.3, 0, -1], blade: ray(swing + bend - wrist, 0.3) };
}
/** 走路：兩手自然垂著擺，反手的劍斜拖在身後 */
function walk(phase, speed) {
  const { s, up, footL, footR } = stride(phase, speed, WALK_TIME, WALK);
  return held(READY, {
    at: [Math.sin((phase - WALK.duty * 0.5) * TAU + Math.PI / 2) * 0.012, WALK.drop - up * WALK.bounce, 0], hips: [WALK.lean, -s * WALK.twist, s * 0.02], spine: [0.01, s * WALK.twist * 0.8, 0], chest: [-0.02, s * WALK.twist * 1.1, 0], look: [0, 0],
    ...hang(-0.06 + s * 0.3, 0.2 + Math.max(0, s) * 0.14), edge: [0, 1, 0.3],
    left: [0.04 - s * 0.38, 0.12, 0.08, 0.2 + Math.max(0, -s) * 0.14], footL, footR,
  });
}
/** 跑步：身體壓得很前面，劍被風拉在身後 */
function run(phase, speed) {
  const { s, up, footL, footR } = stride(phase, speed, RUN_TIME, RUN);
  return held(READY, {
    at: [0, RUN.drop - up * RUN.bounce, 0], hips: [RUN.lean, -s * RUN.twist, s * 0.03], spine: [RUN.lean * 0.3, s * RUN.twist * 0.8, 0], chest: [RUN.lean * 0.1, s * RUN.twist * 1.2, 0], look: [-0.02, 0],
    ...hang(-0.62 + s * 0.16, 0.95 + s * 0.1, 1.9, 0.42), edge: [0, 1, 0.3],
    left: [-0.05 - s * 0.95, 0.16, 0.1 + Math.max(0, -s) * 0.3, 1.25 - s * 0.25], footL, footR,
  });
}

/** 每一段攻擊的動作：由定義產生關鍵姿勢，再變成時間的函式 */
export const _keys = ({ attacks: [a, b, c, d, e], heavy, dash }) => [[a, cutKeys(a, READY, CUT1)], [b, cutKeys(b, END1(a), CUT2)], [c, hookKeys(c, END2(b))], [d, spiralKeys(d, HOOK)], [e, fallKeys(e, END4)], [heavy, fallKeys(heavy, READY)], [dash, rushKeys(dash)]];
const moves = (weapon) => _keys(weapon).map(([def, keys]) => [def, choreograph(keys, { lead: 0.5 })]);

/** 刀光用：某一招在時間 t 時握劍的位置與劍的方向（已含模型放大倍率）；沒有專屬動作的招式回傳 undefined */
export function createKyleBlades(weapon, scale, skills = []) {
  const rush = skills.filter((def) => def.id === 'kyle_q').map((def) => [def, choreograph(kyleSkills(def), { lead: 0.5 })]); // 突進也沿著劍畫
  const paths = new Map([...moves(weapon), ...rush].map(([def, sample]) => [def.id, (t) => { const { grip, blade } = solve(sample(t)); return { grip: grip.multiplyScalar(scale), blade: blade.negate() }; // 反手：劍尖和手掌朝向相反
     }]));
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
    ...skills.list.filter(kyleSkills).map((def) => bakeReach(def.id, whole(def), choreograph(kyleSkills(def), { lead: 0.5 }))),
    ...moves(weapon).map(([def, sample]) => bakeReach(def.id, whole(def), sample)),
  ];
}
