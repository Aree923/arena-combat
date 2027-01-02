import { TAU } from './alderPoses.js';
import { ethanReactions } from './ethanActs.js';
import { GUARD as ETHAN_GUARD } from './ethanPoses.js';
import { ASIDE, GUARD, HOME, OPEN_HAND, arrange, bowPose, draw, foot, formation, hexagon, loose, pose } from './elsaPoses.js';

/** 水鏡・艾莎的閃避、受擊、倒下與技能。時間全部取自平衡設定與技能定義，這裡只決定樣子 */
const FREE = { hold: [0], arrow: [0] };

// ── 閃避「折光」：像光線一樣直直滑過去，到點就停，身體不晃 ─────────────
const GLIDE = bowPose(GUARD, {
  ...FREE, at: [0, -0.02, 0.05], hips: [0.34, -0.5, 0], spine: [0.06, 0, 0], chest: [-0.02, 0, 0], look: [-0.1, 0], grip: [0.36, 0.96, -0.12], aim: [0.5, -0.75, -0.2], up: [0.2, 0.25, 0.95],
  hand: [-0.16, -0.4, -0.12], blade: [-0.35, -0.85, 0.3], elbow: [-0.6, 0, -0.8], footL: foot(0.05, 0.22, 0, 0.2, 0.05), footR: foot(-0.05, -0.42, -0.3, 1.35, 0.14),
});
const STOP = bowPose(GUARD, { ...FREE, at: [0, -0.05, -0.02], hips: [0.02, -0.5, 0], spine: [-0.02, -0.03, 0], chest: [-0.05, -0.03, 0], grip: [0.36, 1.0, 0.1], aim: [0.5, -0.45, 0.74], up: [0.15, 0.9, 0.42], footL: foot(0.06, 0.24, 0, -0.05), footR: foot(-0.07, -0.2, -0.9, 0.3) });
const BACK = bowPose(GUARD, {
  ...FREE, at: [0, 0.01, -0.05], hips: [-0.14, -0.4, 0], spine: [0.06, 0, 0], chest: [0.04, 0, 0], look: [0.04, 0], grip: [0.36, 1.06, 0.28], aim: [0.4, -0.2, 0.9], up: [0.05, 0.96, 0.25],
  hand: [-0.18, -0.34, 0.16], blade: [-0.3, -0.4, 0.86], footL: foot(0.05, 0.32, 0, -0.3, 0.08), footR: foot(-0.05, 0.02, -0.6, 0.5, 0.1),
});
/** 往旁邊：整個人斜斜地平移，兩腳併著 */
const slide = (s) => bowPose(GUARD, {
  ...FREE, at: [0.03 * s, 0, 0], hips: [0.03, -0.3, -0.26 * s], spine: [0, 0, 0.03 * s], chest: [-0.03, 0, 0.05 * s], look: [-0.02, 0], grip: [0.4, s > 0 ? 0.98 : 1.1, 0.14], aim: [0.5, -0.35, 0.8], up: [0.1, 0.93, 0.35],
  hand: [-0.18, -0.38, 0.04], blade: [-0.5, -0.7, 0.4], footL: s > 0 ? foot(0.18, 0.05, 0.1, 0.2, 0.06) : foot(0.2, -0.04, 0.1, 0.9, 0.14), footR: s > 0 ? foot(-0.2, -0.04, -0.3, 0.9, 0.14) : foot(-0.18, 0.05, -0.2, 0.2, 0.06),
});
const aside = (s) => pose(STOP, { at: [0.03 * s, -0.05, 0], hips: [0.02, -0.36, 0.06 * s], footL: foot(s > 0 ? 0.2 : 0.1, 0.08, 0.1, s > 0 ? 0 : 0.4), footR: foot(s > 0 ? -0.1 : -0.2, -0.1, -0.7, s > 0 ? 0.4 : 0) });
const dodgeKeys = (d, move, stop) => [[0, move], [d * 0.56, move], [d * 0.74, stop], [d, GUARD]];
/** 被擊飛後落地滑行：上身不往前趴，長髮才不會翻到背上 */
const SKID = bowPose(GUARD, { ...FREE, at: [0, -0.36, -0.04], hips: [0.2, -0.3, 0], spine: [0.14, -0.05, 0], chest: [0.08, -0.05, 0], look: [0.04, 0], grip: [0.46, 0.8, 0.22], aim: [0.6, -0.5, 0.6], up: [0.3, 0.75, 0.6], hand: [-0.34, -0.14, -0.06], blade: [-0.6, -0.3, 0.5], elbow: [-0.4, 0.3, -0.8], footL: foot(0.14, 0.3, 0.2), footR: foot(-0.15, -0.28, -0.5, 1.1) });

export function elsaReactions(dodge) {
  const d = dodge.duration;
  const own = Object.fromEntries(Object.entries(ethanReactions(dodge)).filter(([name]) => !name.startsWith('dodge')).map(([name, keys]) => [name, keys.map(([t, p], i) => [t, p === ETHAN_GUARD ? GUARD : name === 'hit_knockback' && i > 2 ? SKID : p])]));
  return { dodge: dodgeKeys(d, GLIDE, STOP), dodge_back: dodgeKeys(d, BACK, pose(STOP, { at: [0, -0.04, 0.02] })), dodge_left: dodgeKeys(d, slide(1), aside(1)), dodge_right: dodgeKeys(d, slide(-1), aside(-1)), ...own };
}
/** 閃避時水晶石排成一直線跟在身後；受擊時往外震開；倒下時掉到地上 */
const TRAIL = { dodge: [0, -1], dodge_back: [0, 1], dodge_left: [-1, 0], dodge_right: [1, 0] };
const SCATTER = (k) => formation((s, row, i, [x, y, z]) => [x + s * k * (1 + (i % 2) * 0.6), y + row * k * 0.8, z - k, s * k * 2.2 * (i % 2 ? 1 : -1)]);
const FALLEN = formation((s, row, i) => [s * (0.5 + (i % 3) * 0.17), 0.085, [-0.25, -0.5, 0.15][i % 3], s * (Math.PI / 2 - 0.1)]);
export function reactionStones(name, end) {
  if (TRAIL[name]) {
    const [sx, sz] = TRAIL[name];
    const line = formation((s, row, i, [x, y, z]) => [x * (sx ? 0.9 : 0.72) + sx * 0.28 * (1 + (i % 3) * 0.3), y, (sz ? z * 0.5 : z) + (sz > 0 ? -0.26 : sz * 0.32 * (1 + (i % 3) * 0.3)), sx * 0.5]);
    return arrange([[0, HOME], [end * 0.28, line], [end * 0.55, line], [end, HOME]]);
  }
  if (name === 'defeated') return arrange([[0, HOME], [end * 0.16, SCATTER(0.1)], [end * 0.5, FALLEN], [end, FALLEN]]);
  const k = name === 'hit_knockback' ? 0.22 : name === 'hit_heavy' ? 0.15 : 0.07;
  return arrange([[0, HOME], [Math.min(0.08, end * 0.3), SCATTER(k)], [end * 0.6, SCATTER(k * 0.5)], [end, HOME]]);
}

// ── 放箭的節奏，普攻與技能共用。箭離弦的瞬間就是判定產生箭的瞬間 ────────────────
const SNAP = 0.014; // 放箭後弦多久彈回
/** 結束動作：姿勢停住不動，像在檢查箭有沒有準 */
const HOLD = { hand: [-0.24, 0.04, -0.2], blade: [-0.45, 0.8, 0.1], edge: [0, 0.3, 1], elbow: [-0.6, 0.05, -0.8] };
export function shotKeys(def, { full, nock, after = HOLD, settle, from = GUARD }) {
  const { windup: w, active: v, recovery: r } = def;
  const out = loose(full);
  const wide = loose(full, after);
  const end = w + v + r;
  return [
    [0, from], [w * 0.34, nock], [w * 0.7, full], [w, full],
    [w + SNAP, pose(out, { hand: full.hand, palm: full.palm })], [w + 0.05, out], [w + v + r * 0.16, wide], [w + v + r * 0.5, pose(wide, settle ?? {})], [end, GUARD],
  ];
}
/** 連續多箭：放開的手彈到一半就勾回弦上再放。drawn(拉開多少, 第幾箭) → 姿勢 */
export function volleyKeys(def, drawn, { nock, long = 0.3, short = 0.21, after = HOLD, from = GUARD }) {
  const { windup: w, active: v, recovery: r, waves = { count: 1, interval: 1 } } = def;
  const keys = [[0, from], [w * 0.34, nock], [w * 0.72, drawn(long, 0)], [w, drawn(long, 0)]];
  const last = waves.interval < 0.04 ? 0 : waves.count - 1; // 幾乎同時的多箭：一次放開
  for (let i = 0; i <= last; i++) {
    const t = w + i * waves.interval;
    const full = drawn(i ? short : long, i);
    if (i) keys.push([t - 0.01, full]);
    const out = loose(full, { hand: [-0.16, 0.05, -0.12] });
    keys.push([t + SNAP, pose(out, { hand: full.hand, palm: full.palm })]);
    if (i < last) keys.push([t + Math.min(0.045, waves.interval * 0.5), out]);
    else keys.push([t + 0.05, out], [Math.max(t + 0.1, w + v + r * 0.16), loose(full, after)], [Math.max(t + 0.14, w + v + r * 0.5), loose(full, after)]);
  }
  return [...keys, [w + v + r, GUARD]];
}
/** 普攻時的水晶石：往外讓開 → 放箭的瞬間一起往後一震 → 回位 */
export function shotStones(def, k = 1) {
  const { windup: w, active: v, recovery: r } = def;
  const kick = formation((s, row, i) => { const [x, y, z, roll] = ASIDE[i]; return [x + 0.07 * k * s, y + 0.05 * k * row, z - 0.12 * k, roll - 0.25 * k * s * (row || 0.6)]; });
  return arrange([[0, HOME], [w * 0.6, ASIDE], [w, ASIDE], [w + 0.06, kick], [w + v + r * 0.45, ASIDE], [w + v + r, HOME]], { stagger: 0 });
}

// ── 技能 ──────────────────────────────────────────────
/** Q 折光五矢：六塊水晶石在箭前排成稜鏡，一箭穿過去，從另一邊折成五道 */
const LENS = [0, 1.39, 0.98];
const prism = (pull) => draw({ cant: 0, pull, at: [0, -0.06, -0.03], hips: [0.02, -0.78, 0], footL: foot(0.06, 0.28, -0.1), footR: foot(-0.07, -0.24, -1.35), high: 1.36 });
function prismStones({ windup: w, active: v, recovery: r }) {
  return arrange([[0, HOME], [w * 0.5, hexagon(LENS, 0.46, 0.4, 0.8)], [w * 0.84, hexagon(LENS, 0.34, 1.05, 0.72)], [w, hexagon(LENS, 0.34, 1.05, 0.72)], [w + 0.07, hexagon([0, 1.39, 1.06], 0.62, 1.5, 0.85)], [w + v + r * 0.35, hexagon([0, 1.39, 0.9], 0.66, 1.7, 0.85)], [w + v + r, HOME]], { stagger: 0 });
}

/** E 水鏡牆：不拉弓。右手由下往上畫一道直線，掌心立起，鏡子就從對手腳下立起來 */
const MEASURE = bowPose(GUARD, { ...FREE, at: [0, -0.1, 0], hips: [0.1, 0.16, 0], spine: [0.08, 0.1, 0], chest: [0.06, 0.12, 0], look: [0.12, 0.05], grip: [0.44, 0.98, -0.02], aim: [0.7, -0.5, 0.2], up: [0.1, 0.5, 0.85], hand: [0.02, -0.28, 0.3], blade: [0.1, -0.1, 1], edge: [0, 1, 0], elbow: [-0.8, -0.5, 0.1], footL: foot(0.07, 0.12, 0.1), footR: foot(-0.08, -0.12, -0.5, 0.35) });
const RAISE_WALL = bowPose(GUARD, { ...FREE, at: [0, 0.012, 0], hips: [-0.03, 0.1, 0], spine: [-0.05, 0.05, 0], chest: [-0.08, 0.06, 0], look: [-0.1, 0], grip: [0.46, 1.04, -0.06], aim: [0.75, -0.5, 0.1], up: [0.1, 0.4, 0.9], hand: [0.03, 0.14, 0.4], blade: [0, 1, 0.1], edge: [0, 0.1, -1], elbow: [-0.85, -0.5, 0], footL: foot(0.05, 0.08, 0.1), footR: foot(-0.05, -0.1, -0.5, 0.3) });
function wallKeys({ windup: w, active: v, recovery: r }) {
  const end = w + v + r;
  return [[0, GUARD], [w * 0.5, MEASURE], [w * 0.62, MEASURE], [w, RAISE_WALL], [w + v + r * 0.5, pose(RAISE_WALL, { look: [-0.12, 0] })], [end, GUARD]];
}
function wallStones({ windup: w, active: v, recovery: r }) {
  const low = formation((s, row, i) => [s * (0.3 + 0.28 * (i % 3)), 0.3, 0.55 - 0.16 * (i % 3), 0]);
  const high = formation((s, row, i) => [s * (0.3 + 0.28 * (i % 3)), 1.5 - 0.1 * (i % 3), 0.62 - 0.16 * (i % 3), 0, 1.15]);
  return arrange([[0, HOME], [w * 0.52, low], [w * 0.62, low], [w, high], [w + v + r * 0.45, high], [w + v + r, HOME]], { stagger: 0.02 });
}

/** 登場落地時的單膝跪姿 */
export const KNEEL = bowPose(GUARD, { ...FREE, at: [0, -0.45, 0.02], hips: [0.22, -0.2, 0], spine: [0.2, 0, 0], chest: [0.14, 0, 0], look: [0.5, 0], grip: [0.3, 0.78, 0.38], aim: [0.1, -0.35, 0.93], up: [0.85, 0.5, 0.1], hand: [0.1, -0.24, 0.34], blade: [0.8, 0.35, 0.3], edge: [0, 0.5, -1], elbow: [-0.8, -0.4, 0.2], footL: foot(0.1, 0.25, 0.1), footR: foot(-0.11, -0.22, -0.3, 1.25) });

/**
 * 大招 萬鏡箭雨：按下的瞬間冰從腳底往上把她整個封住（無敵），背後六塊水晶石飛去對手身後立成鏡陣，
 * 光從冰的尖端射出去自己折；每折中一下冰就多一道裂痕，最後一擊之後破冰，往四周炸開
 */
/** 冰封的起訖（秒）與破冰的範圍（公尺）：讀自技能定義，動作與特效共用 */
export const encased = ({ windup: w, active: v, recovery: r, encase = {} }) => ({ to: w + v + r - 0.45, radius: 4, warn: 0.6, ...encase });
const GATHER = bowPose(GUARD, { ...FREE, at: [0, -0.1, 0], hips: [0.12, -0.1, 0], spine: [0.1, 0, 0], chest: [0.1, 0, 0], look: [0.3, 0], grip: [0.2, 1.02, 0.28], aim: [0.55, -0.2, 0.8], up: [0.3, 0.93, 0.05], hand: [0.02, -0.2, 0.26], blade: [0.6, 0.6, 0.3], edge: [0, 0.3, -1], elbow: [-0.8, -0.5, 0.1], elbowL: [0.8, -0.5, 0.1], footL: foot(0.05, 0.05, 0.05), footR: foot(-0.06, -0.06, -0.3, 0.3) });
/** 冰裡：抱著弓，腳尖朝下浮著，低頭閉目，完全不動 */
const FROZEN = bowPose(GUARD, { ...FREE, at: [0, 0.13, 0], hips: [0.02, 0, 0], spine: [0.03, 0, 0], chest: [0.02, 0, 0], look: [0.3, 0], grip: [0.09, 1.25, 0.24], aim: [0.75, 0.1, 0.65], up: [0.28, 0.95, -0.1], hand: [0.12, -0.14, 0.24], blade: [0.75, 0.6, 0.15], edge: [0, 0.2, -1], elbow: [-0.7, -0.75, 0.1], elbowL: [0.7, -0.75, 0.1], footL: foot(0.035, 0.0, 0, 1.25, 0.2), footR: foot(-0.035, -0.05, 0, 1.3, 0.22) });
/** 破冰：兩臂往外一推，胸口打開 */
const SHATTER = bowPose(GUARD, { ...FREE, at: [0, 0.03, 0], hips: [-0.06, -0.15, 0], spine: [-0.08, 0, 0], chest: [-0.14, 0, 0], look: [-0.08, 0], grip: [0.56, 1.34, 0.12], aim: [0.9, 0.05, 0.4], up: [0.25, 0.96, -0.1], hand: [-0.44, 0.08, 0.08], blade: [-0.8, 0.55, 0.2], edge: [0, 0.2, 1], elbow: [-0.3, -0.5, -0.7], elbowL: [0.3, -0.5, -0.7], footL: foot(0.07, 0.12, 0.1, 0.5), footR: foot(-0.08, -0.14, -0.4, 0.7, 0.02) });
function arrayKeys(def) {
  const end = def.windup + def.active + def.recovery;
  const to = Math.min(encased(def).to, end - 0.1);
  const left = end - to;
  return [[0, GUARD], [0.09, GATHER], [0.24, FROZEN], [to - 0.1, FROZEN], [to, pose(FROZEN, { at: [0, 0.1, 0], look: [0.36, 0] })], [to + Math.min(0.07, left * 0.3), SHATTER], [to + left * 0.55, pose(SHATTER, { at: [0, 0, 0] })], [end, GUARD]];
}
/** 按下的瞬間在她四周排成一圈，接著交給大招場景（縮到看不見）；破冰時從碎冰裡飛出來，再回到原位 */
export const HANDOVER = 0.8; // 起手的幾成時，六塊水晶石離開她
function arrayStones(def) {
  const { windup: w } = def;
  const end = w + def.active + def.recovery;
  const to = Math.min(encased(def).to, end - 0.1);
  const tiny = (list) => list.map(([x, y, z, roll]) => [x, y, z, roll, 0.001]);
  const ring = hexagon([0, 1.5, -0.12], 0.78, 1.2);
  const wide = formation((s, row, i, [x, y, z]) => [x * 1.9, y + row * 0.25, z - 0.25, s * row * -0.5]);
  return arrange([[0, HOME], [0.14, hexagon([0, 1.25, -0.1], 0.95, 0.5)], [w * HANDOVER - 0.02, ring], [w * HANDOVER, tiny(ring)], [w * HANDOVER + 0.02, tiny(HOME)], [to, tiny(HOME)], [to + (end - to) * 0.35, wide], [end, HOME]], { stagger: 0 });
}

const SKILLS = {
  Q: [(def) => volleyKeys(def, prism, { nock: draw({ pull: 0.04, turned: 0.8, reach: 0.5, high: 1.26 }), long: 0.34 }), prismStones],
  E: [wallKeys, wallStones],
  ULT: [arrayKeys, arrayStones],
};
/** 技能定義 → [姿勢關鍵格, 水晶石取樣]；沒有專屬動作的回傳 undefined */
export const elsaSkills = (def) => { const own = SKILLS[{ skill1: 'Q', skill2: 'E', ultimate: 'ULT' }[def.slot]]; return own && [own[0](def), own[1](def)]; };
export { OPEN_HAND };
