import { SWING } from '../weapons/weaponDefinitions.js';
import { stride } from './gait.js';
import { AIRBORNE, DRIVE, FALL, IMPACT, LOAD, leiaReactions, leiaSkills, recoverFrom } from './leiaActs.js';
import { anthemKeys } from './leiaAnthem.js';
import { CARRY, READY, TAU, UPRIGHT, axePose, foot, pose, sweep } from './leiaPoses.js';
import { bakeReach, choreograph, solve } from './reachRig.js';

/**
 * 戰歌・蕾雅的專屬動作：大角度橫掃、帶著斧頭轉一整圈的雙旋斬、反掃、躍劈。閃避、受擊與技能在 leiaActs.js。
 * 只換畫面。時間讀自攻擊定義，揮斧的角度由判定的扇形推導，因此斧頭、刀光與判定同步。
 */
const skillKeys = (def) => (def.id === 'leia_anthem' ? anthemKeys(def) : leiaSkills(def));
const mix = (a, b, u) => a + (b - a) * u;

/** 一段橫掃：斧頭先沉到身後 → 判定區間掃過扇形 → 斧頭的重量把身體帶過去 → 收回 */
function sweepKeys(def, from, { rise = .16, fall = -.1, wind = 0.5, follow = 0.55, step, feet, pivot = 0.3, low = 0.94, ...style }) {
  const way = def.swing === SWING.LEFT_TO_RIGHT ? -1 : 1;
  const { windup: w, active: v, recovery: r } = def;
  const half = def.arc / 2;
  // heading 為斧頭實際的方向；turn 為連腳一起轉的角度
  const at = (heading, e, turn, change) => sweep((heading - turn) * 1, e, way, { ...style, spin: turn, ...change });
  const during = (u) => at(way * mix(-half, half, u), mix(rise, fall, u) - Math.sin(u * Math.PI) * 0.16, way * mix(-pivot, pivot, u), { ...feet, lead: mix(0.55, 0.25, u), r: mix(0.33, 0.39, u), off: mix(0.09, -0.05, u), h: mix(1.06, low, u) });
  const after = (k, h) => at(way * (half + follow * k), fall * (1 + k * 0.5), way * pivot * 1.25, { ...feet, lead: 0.2, r: 0.39, off: -0.06, h, drop: -0.2 });
  return [
    [0, from],
    [w * 0.58, at(-way * (half + wind), rise * 0.3, -way * pivot * 1.3, { lead: -0.05, h: style.r ? 1.08 : 1.02, r: style.r ?? 0.33, drop: -0.2, lean: 0.14, ...step })],
    [w, during(0)], [w + v * 0.25, during(0.25)], [w + v * 0.5, during(0.5)], [w + v * 0.75, during(0.75)], [w + v, during(1)],
    [w + v + 0.07, after(0.7, low - 0.02)], [w + v + r * 0.45, after(1, low - 0.04)], ...(way > 0 ? [[w + v + r * 0.62, sweep(1.15, 0.4, 1, { lead: 0.15, r: 0.36, off: -0.06, h: low + 0.02, spin: pivot * 0.6, drop: -0.16, ...feet })], [w + v + r * 0.8, UPRIGHT]] : []), [w + v + r, READY],
  ];
}
const tail = (def, o) => sweepKeys(def, READY, o).at(-2)[1];

const FEET_R = { footR: foot(-0.15, 0.3, -0.1), footL: foot(0.18, -0.28, 0.6, 0.35) };
const LIFT_R = { footR: foot(-0.16, 0.08, -0.3, 0.25, 0.08), footL: foot(0.17, -0.02, 0.3, 0.05) };
const FIRST = { step: LIFT_R, feet: FEET_R };
const THIRD = { r: 0.36, rise: -0.1, fall: 0.2, step: LIFT_R, feet: FEET_R };
const DASH = { rise: 0.05, fall: -0.1, wind: 0.35, drop: -0.24, low: 0.96, step: { ...LIFT_R, drop: -0.28 }, feet: { footR: foot(-0.16, 0.4, -0.1), footL: foot(0.18, -0.38, 0.5, 0.6) } };

/**
 * 雙旋斬：借斧頭的重量轉一整圈。第一次經過前方時斧頭舉高、從對手頭上繞過去，第二次壓低掃過正前方。
 * 判定的扇形在出招區間的正中間掃過正前方，兩擊都在那時命中，所以斧頭也在那一刻到達正前方。
 */
function whirlKeys(def, from) {
  const { windup: w, active: v, recovery: r } = def;
  const begin = w * 0.25 - w, front = v * 0.47; // 以判定開始為 0
  // 斧頭的方向：從左前方一路往右轉，front 時正好轉滿一圈回到正前方，之後才慢下來
  const heading = (t) => (t <= front ? mix(1.25, -TAU, (t - begin) / (front - begin)) : -TAU - 1.75 * (1 - (1 - (t - front) / (v - front)) ** 1.6));
  const spun = (t) => mix(0.25, -TAU, Math.min(1, Math.max(0, (t - begin) / (front - begin))));
  const wide = (k) => ({ footL: foot(0.15, 0.14 - 0.1 * k, 0.1, 0.35 * k), footR: foot(-0.17, -0.12 + 0.06 * k, -0.4, 0.5 * k, 0.05 * k) });
  const at = (t, e, change) => sweep(heading(t) - spun(t), e, -1, { spin: spun(t), h: 1.15, drop: -0.13, lean: 0.12, r: 0.37, ...change });
  const end = at(v, 0.02, { ...wide(0), footL: foot(0.17, 0.26, 0.15), footR: foot(-0.2, -0.26, -0.7, 0.25), lead: 0.1, drop: -0.19 });
  const n = 12;
  return [
    [0, pose(from, { spin: [from.spin[0]] })],
    ...Array.from({ length: n + 1 }, (_, i) => {
      const u = i / n, t = mix(begin, v, u), near = Math.min(1, u * 2);
      return [w + t, i === n ? end : at(t, 0.5 * Math.max(0, 1 - u / 0.45), { ...wide(Math.sin(u * Math.PI)), lead: u < 0.3 ? mix(-0.2, 0.4, u / 0.3) : mix(0.4, 0.1, (u - 0.3) / 0.7), h: mix(1.02, 1.12, near), r: mix(0.42, 0.37, near) })];
    }),
    [w + v + 0.08, pose(end, { spin: [-TAU - 0.3] })], [w + v + r * 0.4, pose(end, { spin: [-TAU - 0.24] })],
    [w + v + r * 0.62, sweep(-1.2, 0.3, -1, { spin: -TAU - 0.12, h: 1, r: 0.32, off: -0.02, lead: 0, drop: -0.14, cut: [-0.9, -0.5, 0], footL: foot(0.16, 0.24, 0.15), footR: foot(-0.19, -0.24, -0.75, 0.1) })],
    [w + v + r * 0.82, axePose(READY, { spin: [-TAU], aim: [-0.72, 0.58, 0.4], cut: [-0.5, -0.6, 0.6], grip: [-0.14, 0.99, 0.26] })], [w + v + r, pose(READY, { spin: [-TAU] })],
  ];
}
const AFTER_WHIRL = (def) => { const p = whirlKeys(def, READY).at(-4)[1]; return pose(p, { spin: [p.spin[0] + TAU] }); };

/** 躍劈與重攻擊：斧頭沉到身後，借力掄過頭頂，整個人跟著落下 */
function leapKeys(def, from) {
  const { windup: w, active: v, recovery: r } = def;
  return [[0, from], ...(from === READY ? [] : [[w * 0.2, UPRIGHT]]), [w * 0.42, LOAD], [w * 0.8, AIRBORNE], [w + v * 0.2, FALL], [w + v * 0.5, DRIVE], [w + v * 0.8, IMPACT], [w + v + 0.06, IMPACT], ...recoverFrom(IMPACT, w + v, w + v + r)];
}

function idle(t) {
  const b = Math.sin((t / 3.2) * TAU);
  const s = Math.sin((t / 3.2) * TAU - 0.9);
  const add = (v, d) => v.map((x, i) => x + (d[i] ?? 0));
  return axePose(READY, {
    at: add(READY.at, [s * 0.006, b * 0.009, 0]), spine: add(READY.spine, [s * 0.012, 0, 0]), chest: add(READY.chest, [b * 0.03, s * 0.01, 0]),
    grip: add(READY.grip, [0, b * 0.01 + s * 0.006, 0]), aim: add(READY.aim, [s * 0.02, 0, s * 0.03]),
  });
}

/** 走路時雙手斜持戰斧；跑步時單手扛在右肩，左手擺動。步伐沉、重心低 */
function gait(phase, speed, period, g) {
  const { s, up, footL, footR } = stride(phase, speed, period, g);
  const body = {
    at: [Math.sin((phase - g.duty * 0.5) * TAU + Math.PI / 2) * -g.rock, g.drop - up * g.bounce, 0], hips: [g.lean, g.side - s * g.twist, s * 0.035], spine: [g.lean * 0.3, s * g.twist * 0.9, 0], chest: [g.lean * 0.1, s * g.twist * 0.7 + g.side * 0.3, 0], look: [0.02, 0],
    footL, footR,
  };
  if (!g.carry) return axePose(READY, { ...body, grip: [READY.grip[0], READY.grip[1] - up * 0.012, READY.grip[2] + 0.01], aim: [READY.aim[0], READY.aim[1] + up * 0.02, READY.aim[2]] });
  const [x, y, z] = CARRY.grip;
  return axePose(READY, { ...body, ...CARRY, grip: [x, y + g.drop + 0.06 - up * (g.bounce + 0.006), z + 0.05 + s * 0.015], aim: [CARRY.aim[0], CARRY.aim[1] + up * 0.015, CARRY.aim[2]], left: [0.15 - s * 0.75, 0.22, 0.25 + Math.max(0, -s) * 0.25, 1.15 - s * 0.2] });
}
const RUN = { duty: 0.26, reach: 0.27, roll: 1.9, strike: 1.1, kick: 0.3, fold: 0.7, lift: 0.22, bounce: 0.032, rock: 0.016, lean: 0.24, drop: -0.09, twist: 0.16, width: 0.085, side: 0, carry: true };
const WALK = { duty: 0.58, reach: 0.28, roll: 1.35, strike: 1.1, kick: 0.02, fold: 0.3, lift: 0.055, bounce: 0.014, rock: 0.02, lean: 0.06, drop: -0.07, twist: 0.08, width: 0.1, side: -0.2, carry: false };
const RUN_TIME = 0.62;
const WALK_TIME = 0.74;

/** 每一段攻擊的動作：由定義產生關鍵姿勢，再變成時間的函式 */
function moves({ attacks, heavy, dash }) {
  const [a, b, c, d] = attacks;
  return [[a, sweepKeys(a, READY, FIRST)], [b, whirlKeys(b, tail(a, FIRST))], [c, sweepKeys(c, AFTER_WHIRL(b), THIRD)], [d, leapKeys(d, tail(c, THIRD))], [heavy, leapKeys(heavy, READY)], [dash, sweepKeys(dash, READY, DASH)]]
    .map(([def, keys]) => [def, choreograph(keys)]);
}

/** 刀光用：某一招在時間 t 時握斧的位置與斧柄的方向（已含模型放大倍率）；Q 與大招也沿著斧頭畫 */
export function createLeiaBlades(weapon, scale, skills = []) {
  const cry = skills.filter(({ id }) => id === 'leia_warcry' || id === 'leia_anthem').map((def) => [def, choreograph(skillKeys(def))]);
  const paths = new Map([...moves(weapon), ...cry].map(([def, sample]) => [def.id, (t) => { const { grip, blade } = solve(sample(t)); return { grip: grip.multiplyScalar(scale), blade }; }]));
  return (id) => paths.get(id);
}

/** @returns {import('three').AnimationClip[]} 與原本片段同名，用來取代它們 */
export function createLeiaClips({ weapon, skills, dodge }, { run, walk, scale }) {
  const whole = (def) => def.windup + def.active + def.recovery;
  return [
    bakeReach('idle', 3.2, idle),
    bakeReach('walk', WALK_TIME, (t) => gait(t / WALK_TIME, walk / scale, WALK_TIME, WALK)),
    bakeReach('run', RUN_TIME, (t) => gait(t / RUN_TIME, run / scale, RUN_TIME, RUN)),
    ...Object.entries(leiaReactions(dodge)).map(([name, keys]) => bakeReach(name, keys.at(-1)[0], choreograph(keys))),
    ...skills.list.filter(skillKeys).map((def) => bakeReach(def.id, whole(def), choreograph(skillKeys(def)))),
    ...moves(weapon).map(([def, sample]) => bakeReach(def.id, whole(def), sample)),
  ];
}
