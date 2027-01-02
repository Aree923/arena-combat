import { TAU } from './alderPoses.js';
import { ethanReactions } from './ethanActs.js';
import { GUARD as ETHAN_GUARD } from './ethanPoses.js';
import { GUARD, OPEN_HAND, bowPose, draw, foot, loose, pose } from './philPoses.js';

/** 鳳羽・菲爾的閃避、受擊、倒下與技能。時間全部取自平衡設定與技能定義，這裡只決定樣子 */
const FREE = { hold: [0], arrow: [0] };

// ── 閃避「鳳翔」：雙臂往後展開，貼地滑翔一段，輕輕落下 ─────────────
const SOARING = bowPose(GUARD, {
  ...FREE, at: [0, 0.03, 0.05], hips: [0.72, 0, 0], spine: [0.1, 0, 0], chest: [-0.06, 0, 0], look: [-0.05, 0], grip: [0.5, 1.1, -0.1], aim: [0.75, -0.5, -0.4], up: [0.1, 0.1, 0.98],
  hand: [-0.34, -0.02, -0.26], blade: [-0.8, 0, -0.5], elbow: [-0.3, 0.5, -0.5], footL: foot(0.07, -0.4, 0, 1.3, 0.3), footR: foot(-0.07, -0.52, 0, 1.5, 0.4),
});
const ALIGHT = bowPose(GUARD, {
  ...FREE, at: [0, -0.07, -0.02], hips: [0.1, -0.2, 0], spine: [0.02, -0.02, 0], chest: [-0.02, -0.03, 0], grip: [0.46, 1.08, 0.12], aim: [0.6, -0.5, 0.6], up: [-0.2, 0.75, 0.62],
  hand: [-0.34, -0.2, 0.02], blade: [-0.7, -0.1, 0.6], elbow: [-0.5, -0.2, -0.8], footL: foot(0.08, 0.27, 0.05, -0.05), footR: foot(-0.09, -0.24, -0.4, 0.85),
});
const BACKWARD = bowPose(GUARD, {
  ...FREE, at: [0, 0.07, -0.06], hips: [-0.16, -0.1, 0], spine: [0.1, 0, 0], chest: [0.06, 0, 0], look: [0.05, 0], grip: [0.42, 1.2, 0.34], aim: [0.5, -0.1, 0.85], up: [-0.25, 0.93, 0.25],
  hand: [-0.3, 0.02, 0.26], blade: [-0.5, 0.5, 0.7], elbow: [-0.7, -0.5, -0.3], footL: foot(0.06, 0.3, 0, 0.5, 0.2), footR: foot(-0.06, 0.12, -0.1, 0.9, 0.26),
});
const SETTLE = bowPose(ALIGHT, { at: [0, -0.06, 0.02], hips: [0.08, -0.2, 0], grip: [0.42, 1.1, 0.26], aim: [0.5, -0.4, 0.76], up: [-0.2, 0.82, 0.52], hand: [-0.3, -0.24, 0.12], blade: [-0.6, 0, 0.8], footL: foot(0.08, 0.2, 0.05, 0.2), footR: foot(-0.09, -0.22, -0.4, 0.5) });
/** 往旁邊：身體像鳥傾斜轉彎，外側的手抬高 */
const tilt = (s) => bowPose(GUARD, {
  ...FREE, at: [0.04 * s, 0.04, 0], hips: [0.1, -0.15, -0.36 * s], spine: [0.02, 0, -0.06 * s], chest: [0, 0, -0.04 * s], look: [0.01, 0], grip: [s > 0 ? 0.54 : 0.48, s > 0 ? 0.98 : 1.4, 0.16], aim: [0.6, -0.3, 0.72], up: [-0.2, 0.86, 0.46],
  hand: s > 0 ? [-0.36, 0.14, 0.02] : [-0.34, -0.24, 0.04], blade: s > 0 ? [-0.8, 0.5, 0.3] : [-0.8, -0.2, 0.5], elbow: [-0.3, s > 0 ? 0 : -0.6, -0.7],
  footL: s > 0 ? foot(0.22, 0.02, 0.1, 0.4, 0.16) : foot(0.3, -0.1, 0.1, 1.1, 0.24), footR: s > 0 ? foot(-0.3, -0.1, -0.1, 1.1, 0.24) : foot(-0.22, 0.02, -0.1, 0.4, 0.16),
});
const aside = (s) => pose(SETTLE, { at: [0.04 * s, -0.07, 0], hips: [0.06, -0.24, 0.1 * s], footL: foot(s > 0 ? 0.24 : 0.14, 0.1, 0.2, s > 0 ? 0 : 0.5), footR: foot(s > 0 ? -0.15 : -0.25, -0.1, -0.5, s > 0 ? 0.5 : 0) });
const dodgeKeys = (d, air, land) => [[0, air], [d * 0.5, air], [d * 0.76, land], [d, GUARD]];

/** 被擊飛後落地滑行：單膝壓低，上身不往前趴，及腰長髮才不會整束翻到背上 */
const SKID = bowPose(GUARD, { ...FREE, at: [0, -0.4, -0.04], hips: [0.24, -0.25, 0], spine: [0.16, -0.05, 0], chest: [0.1, -0.05, 0], look: [0.06, 0], grip: [0.5, 0.78, 0.22], aim: [0.6, -0.5, 0.6], up: [0.3, 0.75, 0.6], hand: [-0.36, -0.1, -0.1], blade: [-0.7, -0.2, 0.5], elbow: [-0.4, 0.3, -0.8], footL: foot(0.16, 0.3, 0.3), footR: foot(-0.16, -0.3, -0.4, 1.15) });

export function philReactions(dodge) {
  const d = dodge.duration;
  const own = Object.fromEntries(Object.entries(ethanReactions(dodge)).filter(([name]) => !name.startsWith('dodge')).map(([name, keys]) => [name, keys.map(([t, p], i) => [t, p === ETHAN_GUARD ? GUARD : name === 'hit_knockback' && i > 2 ? SKID : p])]));
  return { dodge: dodgeKeys(d, SOARING, ALIGHT), dodge_back: dodgeKeys(d, BACKWARD, SETTLE), dodge_left: dodgeKeys(d, tilt(1), aside(1)), dodge_right: dodgeKeys(d, tilt(-1), aside(-1)), ...own };
}

// ── 放箭的節奏，普攻與技能共用。箭離弦的瞬間就是判定產生箭的瞬間 ────────────────
const SNAP = 0.014; // 放箭後弦多久彈回
/** 火箭由掌心點燃，不必從箭袋抽：舉弓的同時右手勾上弦 */
export function shotKeys(def, { full, nock, after = SPREAD_OUT, settle, from = GUARD }) {
  const { windup: w, active: v, recovery: r } = def;
  const out = loose(full);
  const wide = loose(full, after);
  const end = w + v + r;
  return [
    [0, from], [w * 0.36, nock], [w * 0.76, full], [w, pose(full, { at: [full.at[0], full.at[1], full.at[2] - 0.008] })],
    [w + SNAP, pose(out, { hand: full.hand, palm: full.palm })], [w + 0.05, out], [w + v + r * 0.2, wide], [w + v + r * 0.46, pose(wide, settle ?? {})], [end, GUARD],
  ];
}
const SPREAD_OUT = { hand: [-0.33, 0.06, -0.2], blade: [-0.8, 0.25, -0.2], edge: [0, 0.4, 1], elbow: [-0.4, 0, -0.9] };
/** 連續多箭：放開的手彈到一半就勾回弦上再放。drawn(拉開多少, 第幾箭) → 姿勢 */
export function volleyKeys(def, drawn, { nock, long = 0.28, short = 0.2, after = SPREAD_OUT, from = GUARD }) {
  const { windup: w, active: v, recovery: r, waves = { count: 1, interval: 1 } } = def;
  const keys = [[0, from], [w * 0.36, nock], [w * 0.76, drawn(long, 0)], [w, drawn(long, 0)]];
  for (let i = 0; i < waves.count; i++) {
    const t = w + i * waves.interval;
    const full = drawn(i ? short : long, i);
    if (i) keys.push([t - 0.01, full]);
    const out = loose(full, { hand: [-0.16, 0.05, -0.1] });
    keys.push([t + SNAP, pose(out, { hand: full.hand, palm: full.palm })]);
    if (i < waves.count - 1) keys.push([t + Math.min(0.045, waves.interval * 0.5), out]);
    else keys.push([t + 0.05, out], [Math.max(t + 0.1, w + v + r * 0.2), loose(full, after)], [Math.max(t + 0.14, w + v + r * 0.46), loose(full, after)]);
  }
  return [...keys, [w + v + r, GUARD]];
}

// ── 技能 ──────────────────────────────────────────────
/** Q 鳳羽：弓身一箭一箭由左傾轉到右傾，三枚火羽像扇子一樣撒開 */
const fan = (pull, i) => draw({ cant: [-0.7, -0.05, 0.5][i], pull, at: [0.02 * (1 - i), -0.03, 0.03], hips: [0.03, -0.7, 0.04 * (i - 1)], footL: foot(0.06, 0.24, -0.2), footR: foot(-0.08, -0.2, -1, 0.3), high: 1.38 });

/** E 浴火：低頭把火焰抱進懷裡，再踮腳轉一圈、雙臂像翅膀一樣張開 */
export const EMBRACE = bowPose(GUARD, { ...FREE, at: [0, -0.16, 0], hips: [0.2, 0.35, 0], spine: [0.16, 0.08, 0], chest: [0.16, 0.08, 0], look: [0.42, 0.1], grip: [0.05, 1.05, 0.34], aim: [-0.5, -0.3, 0.8], up: [0.3, 0.85, 0.42], hand: [0.2, -0.16, 0.24], blade: [0.75, 0.5, 0.3], edge: [0, 0.5, -1], elbow: [-0.7, -0.5, 0.2], footL: foot(0.08, 0.12, 0.2), footR: foot(-0.09, -0.12, -0.4, 0.6) });
const WINGS = { grip: [0.58, 1.5, 0.05], aim: [0.9, 0.3, 0.2], up: [-0.3, 0.8, -0.35], hand: [-0.38, 0.2, 0.03], blade: [0.3, 0.75, -0.6], edge: [0, 0.3, 1], elbow: [-0.3, -0.5, -0.7], elbowL: [0.3, -0.5, -0.7] };
export const UNFOLD = bowPose(GUARD, { ...FREE, ...WINGS, at: [0, 0.045, 0], hips: [-0.04, 0, 0], spine: [-0.07, 0, 0], chest: [-0.12, 0, 0], look: [-0.12, 0], spin: [TAU], footL: foot(0.05, 0.05, 0.05, 0.65), footR: foot(-0.05, -0.07, -0.3, 0.9) });
function bathKeys({ windup: w, active: v, recovery: r }) {
  const end = w + v + r;
  const half = pose(UNFOLD, { at: [0, -0.02, 0], spin: [TAU * 0.6], chest: [-0.02, 0, 0], look: [0.05, 0], footR: foot(-0.06, -0.09, -0.3, 1.1, 0.06) });
  const held = pose(EMBRACE, { spin: [TAU * 0.2] });
  return [[0, GUARD], [w * 0.42, held], [w * 0.84, half], [w + v * 0.8, UNFOLD], [w + v + r * 0.5, pose(UNFOLD, { at: [0, 0.035, 0] })], [end, pose(GUARD, { spin: [TAU] })]];
}

/**
 * 大招 鳳凰降臨：單膝跪下、雙臂收攏低頭，像一團將熄的火 → 轉身沖天而起，雙臂完全展開，鳳凰從背後飛出 →
 * 在最高點停住 → 緩緩飄落，右手往前一指，命鳳凰俯衝
 */
export const PEAK = 0.62; // 最高點離地多高
const EMBER = bowPose(GUARD, { ...FREE, at: [0, -0.46, 0.02], hips: [0.34, 0.1, 0], spine: [0.34, 0, 0], chest: [0.3, 0, 0], look: [0.85, 0], grip: [0.14, 0.72, 0.42], aim: [-0.35, -0.45, 0.82], up: [0.85, 0.3, 0.44], hand: [0.16, -0.26, 0.28], blade: [0.8, 0.3, 0.4], edge: [0, 0.5, -1], elbow: [-0.8, -0.4, 0.2], footL: foot(0.1, 0.26, 0.1), footR: foot(-0.11, -0.22, -0.2, 1.25) });
const IGNITE = pose(EMBER, { at: [0, -0.5, 0.02], look: [0.95, 0], chest: [0.36, 0, 0] });
const ASCEND = bowPose(GUARD, { ...FREE, at: [0, 0.26, 0], hips: [0.04, 0, 0], spine: [-0.04, 0, 0], chest: [-0.06, 0, 0], look: [-0.2, 0], grip: [0.34, 1.02, 0.2], aim: [0.55, -0.7, 0.4], up: [-0.1, 0.45, 0.88], hand: [-0.2, -0.34, 0.02], blade: [-0.5, -0.8, 0.2], elbow: [-0.6, -0.2, -0.7], spin: [TAU * 0.55], footL: foot(0.05, 0.02, 0, 1.2, 0.34), footR: foot(-0.05, -0.05, 0, 1.3, 0.28) });
const PHOENIX = bowPose(GUARD, { ...FREE, at: [0, PEAK, -0.02], hips: [-0.12, 0, 0], spine: [-0.14, 0, 0], chest: [-0.2, 0, 0], look: [-0.34, 0], grip: [0.56, 1.72 + PEAK, -0.02], aim: [0.78, 0.5, 0.15], up: [-0.5, 0.78, -0.3], hand: [-0.36, 0.28, -0.02], blade: [0.5, 0.6, -0.6], edge: [0, 0.3, 1], elbow: [-0.5, -0.3, -0.6], elbowL: [0.5, -0.3, -0.6], spin: [TAU], footL: foot(0.05, -0.04, 0, 1.25, PEAK + 0.02), footR: foot(-0.06, -0.16, -0.1, 1.45, PEAK + 0.16) });
const DESCEND = bowPose(PHOENIX, { at: [0, 0.16, -0.02], hips: [0, -0.1, 0], spine: [-0.04, 0, 0], chest: [-0.06, 0, 0], look: [-0.1, 0], grip: [0.54, 1.5, 0.08], aim: [0.8, 0, 0.6], up: [-0.3, 0.92, 0.26], hand: [-0.16, 0.36, 0.14], blade: [-0.1, 0.9, 0.4], elbow: [-0.9, 0.2, -0.2], footL: foot(0.06, 0.1, 0, 0.9, 0.12), footR: foot(-0.07, -0.14, -0.2, 1.2, 0.22) });
const DECREE = bowPose(PHOENIX, { at: [0, -0.05, 0.03], hips: [0.06, 0.02, 0], spine: [0.02, 0.06, 0], chest: [0, 0.12, 0], look: [0.0, -0.03], grip: [0.5, 1.16, -0.06], aim: [0.8, -0.5, 0.1], up: [0, 0.3, 0.95], hand: [0, 0.0, 0.43], blade: [0.05, 0.05, 1], elbow: [-0.9, -0.5, 0], elbowL: [0.5, -0.2, -0.8], footL: foot(0.08, 0.24, 0.05), footR: foot(-0.09, -0.2, -0.5, 0.7) });
function phoenixKeys({ windup: w, active: v, recovery: r }) {
  const end = w + v + r;
  return [[0, GUARD], [w * 0.26, EMBER], [w * 0.46, IGNITE], [w * 0.68, ASCEND], [w * 0.94, PHOENIX], [w + v, pose(PHOENIX, { at: [0, PEAK + 0.02, -0.02] })], [w + v + r * 0.3, DESCEND], [w + v + r * 0.52, DECREE], [w + v + r * 0.74, DECREE], [end, pose(GUARD, { spin: [TAU] })]];
}

const SKILLS = {
  phil_plumes: (def) => volleyKeys(def, fan, { nock: draw({ cant: -0.6, pull: 0.04, turned: 0.8, reach: 0.5, high: 1.28 }), long: 0.3, short: 0.22 }),
  phil_bath: bathKeys,
  phil_phoenix: phoenixKeys,
};
/** @returns {[number, object][] | undefined} 沒有專屬動作的技能回傳 undefined */
export const philSkills = (def) => SKILLS[def.id]?.(def);
