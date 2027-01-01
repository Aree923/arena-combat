import { Quaternion, Vector3 } from 'three';
import { READY } from './alderPoses.js';
import { reactionKeys } from './alderActs.js';
import { shotKeys, volleyKeys } from './ethanShots.js';
import { CARRY, GUARD, bowPose, draw, foot, pose } from './ethanPoses.js';
import { toDual } from './lisePoses.js';
import { solve } from './reachRig.js';

/** 雷羽・伊森的閃避、受擊、倒下與技能。時間全部取自平衡設定與技能定義，這裡只決定樣子 */
const FREE = { hold: [0], arrow: [0] };

// ── 閃避「電羽步」：蹬地滑開，弓提在外側，落腳後站直 ─────────────
const DIVE = bowPose(GUARD, {
  ...FREE, at: [0, -0.2, 0.06], hips: [0.5, -0.1, 0], spine: [0.14, 0, 0], chest: [0.02, 0, 0], look: [0, 0], grip: [0.36, 0.86, -0.16], aim: [0.55, -0.75, -0.3], up: [0.1, -0.3, 0.95],
  hand: [-0.2, -0.2, -0.3], blade: [-0.3, 0.2, -0.9], elbow: [-0.5, 0.5, -0.6], footL: foot(0.09, 0.46, 0, -0.1, 0.07), footR: foot(-0.09, -0.52, 0, 1.15, 0.13),
});
const DIVE_STOP = bowPose(GUARD, {
  ...FREE, at: [0, -0.11, -0.06], hips: [0.1, -0.4, 0], spine: [0.08, -0.06, 0], chest: [0.05, -0.08, 0], grip: [0.3, 1.0, 0.26], aim: [0.35, -0.6, 0.72], up: [-0.55, 0.45, 0.6],
  hand: [-0.26, -0.28, -0.02], blade: [-0.5, 0.1, 0.8], elbow: [-0.6, 0, -0.9], footL: foot(0.12, 0.36, 0.05), footR: foot(-0.14, -0.28, -0.7, 0.6),
});
const HOP = bowPose(GUARD, {
  ...FREE, at: [0, 0.01, -0.08], hips: [0.02, -0.3, 0], spine: [0.16, 0, 0], chest: [0.14, 0, 0], look: [0.04, 0], grip: [0.3, 1.08, 0.3], aim: [0.3, -0.35, 0.88], up: [-0.45, 0.75, 0.45],
  hand: [-0.3, -0.14, 0.16], blade: [-0.5, 0.5, 0.6], elbow: [-0.6, -0.8, -0.2], footL: foot(0.1, 0.34, 0, -0.2, 0.24), footR: foot(-0.1, 0.05, -0.2, 0.6, 0.22),
});
const HOP_STOP = bowPose(GUARD, {
  ...FREE, at: [0, -0.13, 0.02], hips: [0.2, -0.4, 0], spine: [0.14, -0.05, 0], chest: [0.08, -0.06, 0], grip: [0.26, 1.02, 0.36], aim: [0.3, -0.6, 0.74], up: [-0.6, 0.4, 0.6],
  hand: [-0.28, -0.24, 0.02], blade: [-0.5, 0.2, 0.8], elbow: [-0.7, 0, -0.8], footL: foot(0.13, 0.32, 0.05, 0.1), footR: foot(-0.15, -0.32, -0.7, 0.8),
});
/** 往左、往右：外側腳蹬地、身體側傾騰出去，內側腳落地壓住 */
const LEFT_LEAP = bowPose(GUARD, {
  ...FREE, at: [0.05, -0.1, 0], hips: [0.12, -0.2, -0.34], spine: [0.08, 0, -0.08], chest: [0.04, 0, -0.05], look: [0.02, 0.05], grip: [0.5, 1.08, 0.2], aim: [0.5, -0.55, 0.65], up: [-0.3, 0.6, 0.72],
  hand: [-0.3, -0.24, 0.02], blade: [-0.5, 0.3, 0.7], elbow: [-0.5, -0.6, -0.6], footL: foot(0.38, 0.12, 0.2, -0.1, 0.12), footR: foot(-0.3, -0.08, -0.2, 0.95, 0.08),
});
const LEFT_STOP = bowPose(GUARD, {
  ...FREE, at: [0.06, -0.15, 0], hips: [0.16, -0.3, 0.16], spine: [0.08, -0.05, 0.06], chest: [0.04, -0.06, 0.03], grip: [0.3, 1.0, 0.33], aim: [0.34, -0.6, 0.72], up: [-0.55, 0.45, 0.65],
  hand: [-0.26, -0.28, 0.02], blade: [-0.5, 0.2, 0.8], elbow: [-0.6, -0.2, -0.8], footL: foot(0.32, 0.12, 0.4), footR: foot(-0.26, -0.12, -0.6, 0.5),
});
const RIGHT_LEAP = bowPose(GUARD, {
  ...FREE, at: [-0.05, -0.1, 0], hips: [0.12, -0.35, 0.34], spine: [0.08, -0.03, 0.08], chest: [0.04, -0.04, 0.05], look: [0.02, 0], grip: [0.3, 1.1, 0.34], aim: [0.4, -0.45, 0.8], up: [-0.4, 0.68, 0.6],
  hand: [-0.33, -0.16, 0.06], blade: [-0.7, 0.4, 0.5], elbow: [-0.5, -0.8, -0.4], footR: foot(-0.38, 0.1, -0.3, -0.1, 0.12), footL: foot(0.3, -0.06, 0.2, 0.95, 0.08),
});
const RIGHT_STOP = bowPose(GUARD, {
  ...FREE, at: [-0.06, -0.15, 0], hips: [0.16, -0.5, -0.16], spine: [0.08, -0.08, -0.06], chest: [0.04, -0.08, -0.03], grip: [0.24, 1.0, 0.34], aim: [0.3, -0.6, 0.74], up: [-0.6, 0.4, 0.65],
  hand: [-0.26, -0.28, 0.02], blade: [-0.5, 0.2, 0.8], elbow: [-0.6, -0.2, -0.8], footR: foot(-0.32, 0.0, -0.7), footL: foot(0.25, 0.15, 0.1, 0.35),
});
const dodgeKeys = (d, leap, stop) => [[0, leap], [d * 0.2, leap], [d * 0.46, stop], [d * 0.66, pose(stop, { at: [stop.at[0] * 0.6, stop.at[1] + 0.04, stop.at[2]] })], [d, GUARD]];

/** 阿爾的受擊姿勢 → 左手改成握弓。站得住的受擊不必蹲那麼低 */
function withBow(name, p) {
  const dual = toDual(pose(p, { at: [p.at[0], p.at[1] * (['hit_knockback', 'defeated'].includes(name) ? 1 : 0.5), p.at[2]] }), FREE);
  const { left } = solve(dual);
  const palm = left.palm.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), name === 'defeated' ? 0 : 0.55)); // 弓往外轉開，不擋住臉
  return pose(dual, { palmL: palm.toArray() });
}

export function ethanReactions(dodge) {
  const d = dodge.duration;
  const shared = reactionKeys(dodge);
  const own = Object.fromEntries(['hit_flinch', 'hit_light', 'hit_heavy', 'hit_knockback', 'stunned', 'defeated'].map((name) => [name, shared[name].map(([t, p]) => [t, p === READY ? GUARD : withBow(name, p)])]));
  const fallen = own.defeated.at(-1); // 倒地時弓平放在身旁，不會插進地面
  fallen[1] = bowPose(fallen[1], { grip: [0.46, 0.1, 0.62], aim: [0.9, -0.02, 0.44], up: [-0.44, 0.02, 0.9], elbowL: [1, 0.2, 0] });
  return { dodge: dodgeKeys(d, DIVE, DIVE_STOP), dodge_back: dodgeKeys(d, HOP, HOP_STOP), dodge_left: dodgeKeys(d, LEFT_LEAP, LEFT_STOP), dodge_right: dodgeKeys(d, RIGHT_LEAP, RIGHT_STOP), ...own };
}

// ── 技能 ──────────────────────────────────────────────
/** E 羽躍：蹬地往後飄，人在空中連放三箭 */
const float = (pull) => draw({
  cant: 0.55, pull, reach: 0.49, at: [0, 0.07, -0.1], hips: [-0.16, -0.62, 0], spine: [0.06, -0.16, 0], chest: [0.05, -0.2, 0], high: 1.42, tip: -0.12,
  footL: foot(0.09, 0.34, -0.1, -0.15, 0.3), footR: foot(-0.1, 0.02, -0.5, 0.7, 0.2),
});
/**
 * 大招 追獵雷雲：踏一步轉一整圈 → 雷翼張開、輕輕浮起 → 在空中朝天拉滿，把雷箭射進雲裡 → 順著後座力飄落，右手往下一揮，喚雷落下
 */
const ROUND = Math.PI * 2;
const WIND = bowPose(GUARD, { ...CARRY, ...FREE, at: [0, -0.14, 0], hips: [0.16, -1.0, 0], spine: [0.08, -0.2, 0], chest: [0.04, -0.24, 0], look: [0.04, 0.5], grip: [-0.1, 0.96, 0.34], aim: [-0.5, -0.5, 0.7], up: [-0.6, 0.6, 0.4], hand: [-0.28, -0.3, -0.06], blade: [-0.4, 0, 0.9], elbow: [-0.6, 0, -0.9], footL: foot(0.1, 0.2, -0.3), footR: foot(-0.12, -0.2, -1.0, 0.3) });
const TWIRL = bowPose(GUARD, { ...CARRY, ...FREE, at: [0, 0.05, 0], hips: [0, -0.3, 0], spine: [-0.03, 0, 0], chest: [-0.05, 0.05, 0], look: [-0.05, 0.1], grip: [0.5, 1.2, 0.16], aim: [0.75, -0.35, 0.5], up: [-0.2, 0.9, 0.35], hand: [-0.42, -0.1, 0.02], blade: [-0.8, 0.3, 0.4], elbow: [-0.3, -0.8, -0.5], spin: [ROUND * 0.52], footL: foot(0.07, 0.08, 0, 0.5, 0.1), footR: foot(-0.07, -0.1, -0.3, 1.1, 0.2) });
const SKY = { tip: 1.2, pull: 0.3, cant: 0.05, at: [0, -0.03, -0.05], hips: [-0.16, -0.66, 0], spine: [-0.16, -0.16, 0], chest: [-0.16, -0.2, 0], reach: 0.43, high: 1.41, line: -0.1, look: [-0.72, 0] };
const HIGH = 0.34; // 浮起多高
const AIR = { footL: foot(0.08, 0.1, -0.2, 0.75, HIGH + 0.06), footR: foot(-0.11, -0.3, -0.6, 1.35, HIGH + 0.2), spin: [ROUND] };
const SOAR = draw({ ...SKY, ...AIR, at: [0, HIGH, -0.05], high: 1.41 + HIGH });
const LIFT = draw({ ...SKY, ...AIR, tip: 0.5, pull: 0.06, at: [0, HIGH * 0.7, -0.03], high: 1.3 + HIGH * 0.7, hips: [-0.04, -0.5, 0], spine: [-0.04, -0.12, 0], chest: [-0.06, -0.14, 0], look: [-0.3, 0], footL: foot(0.08, 0.14, -0.2, 0.6, HIGH * 0.75), footR: foot(-0.1, -0.24, -0.5, 1.2, HIGH) });
/** 落地：前腳先點地，右手由頭上往前一揮 */
const CALL = bowPose(GUARD, { ...FREE, at: [0, 0.02, -0.06], hips: [0, -0.3, 0], spine: [-0.06, -0.02, 0], chest: [-0.08, 0.06, 0], look: [-0.1, 0], grip: [0.36, 1.12, 0.12], aim: [0.6, -0.6, 0.5], up: [-0.3, 0.6, 0.72], hand: [-0.2, 0.44, 0.12], blade: [-0.1, 0.9, 0.3], elbow: [-0.9, 0.2, -0.2], spin: [ROUND], footL: foot(0.1, 0.24, 0, 0.35, 0.05), footR: foot(-0.1, -0.2, -0.6, 1.0, 0.14) });
const COMMAND = bowPose(GUARD, { ...FREE, at: [0, -0.12, 0.03], hips: [0.14, -0.1, 0], spine: [0.06, 0.08, 0], chest: [0.04, 0.16, 0], look: [-0.06, -0.05], grip: [0.4, 1.0, -0.06], aim: [0.6, -0.7, -0.2], up: [0.1, -0.1, 0.98], hand: [-0.04, -0.06, 0.48], blade: [0, -0.1, 1], elbow: [-0.9, -0.4, 0], spin: [ROUND], footL: foot(0.12, 0.32, 0.05), footR: foot(-0.13, -0.28, -0.7, 0.6) });
function stormKeys(def) {
  const { windup: w, active: v, recovery: r } = def;
  const end = w + v + r;
  const shot = shotKeys(def, { full: SOAR, nock: LIFT, after: { hand: [-0.26, 0.02, -0.26], elbow: [-0.7, 0, -0.7] } });
  const turned = (p) => pose(p, { spin: [ROUND] });
  return [[0, GUARD], [w * 0.16, WIND], [w * 0.36, TWIRL], [w * 0.54, LIFT], ...shot.filter(([t]) => t > w * 0.7 && t < w + v), [w + v + r * 0.12, CALL], [w + v + r * 0.36, COMMAND], [w + v + r * 0.58, COMMAND], ...shot.slice(-3).map(([t, p]) => [t, turned(p)])].filter(([t], i, all) => i === 0 || t > all[i - 1][0]);
}
/** Q 傳雷箭：踏出一步，弓放平，把弦上的雷壓到最滿 */
const CHAIN = draw({ cant: -0.45, pull: 0.34, at: [0, -0.06, 0.05], hips: [0.06, -0.74, 0.02], footL: foot(0.07, 0.34, -0.2), footR: foot(-0.1, -0.26, -1, 0.35), high: 1.36 });

const SKILLS = {
  ethan_chain: (def) => shotKeys(def, { full: CHAIN, nock: draw({ cant: -0.7, pull: 0.06, turned: 0.8, reach: 0.5, high: 1.25 }) }),
  ethan_leap: (def) => {
    const keys = volleyKeys(def, float, { nock: bowPose(GUARD, { ...CARRY, grip: [0.08, 1.2, 0.49], aim: [0.1, -0.35, 0.9], up: [-0.5, 0.7, 0.4], pull: 0.04, arrow: [1], at: [0, -0.09, 0.02], hips: [0.06, -0.5, 0] }), long: 0.22, short: 0.15 });
    const end = def.windup + def.active + def.recovery;
    return [...keys.filter(([t]) => t <= def.windup + def.active), [end - 0.14, HOP_STOP], [end, GUARD]];
  },
  ethan_storm: stormKeys,
};
/** @returns {[number, object][] | undefined} 沒有專屬動作的技能回傳 undefined */
export const ethanSkills = (def) => SKILLS[def.id]?.(def);
