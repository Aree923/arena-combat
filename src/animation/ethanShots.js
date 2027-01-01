import { GUARD, bowPose, loose, pose } from './ethanPoses.js';

/** 雷羽・伊森放箭的節奏，普攻與技能共用。時間讀自攻擊定義：箭離弦的瞬間就是判定產生箭的瞬間 */
const SNAP = 0.014; // 放箭後弦多久彈回

/** 一箭：舉弓搭箭 → 拉滿停住 → 放箭彈開 → 餘勢 → 從腰後取下一支箭搭上 */
export function shotKeys(def, { full, from = GUARD, nock, after, settle }) {
  const { windup: w, active: v, recovery: r } = def;
  const out = loose(full, after);
  return [
    [0, from], [w * 0.3, nock], [w * 0.74, full], [w, pose(full, { at: [full.at[0], full.at[1], full.at[2] - 0.008] })],
    [w + SNAP, pose(out, { hand: full.hand, palm: full.palm, hold: [0], arrow: [0] })], [w + (after?.blade ? 0.12 : 0.06), out], [w + v + r * 0.36, pose(out, settle ?? {})], ...reload(w + v + r),
  ];
}
/** 右手伸到腰後的箭袋抽箭，再搭回弦上 */
const REACH = bowPose(GUARD, { grip: [0.14, 1.04, 0.33], aim: [0.2, -0.45, 0.85], up: [-0.55, 0.6, 0.45], hand: [-0.1, -0.24, -0.14], blade: [0.2, 0.6, -0.7], edge: [0, 0.3, 1], elbow: [-0.9, 0.2, -0.6], hold: [0], arrow: [0], hips: [0, -0.5, 0] });
const reload = (end) => [[end - 0.12, REACH], [end - 0.035, pose(GUARD, { arrow: [0.6], hold: [0.6] })], [end, GUARD]];

/** 連續多箭：放開的手彈到一半就勾回弦上再放。drawn：拉開多少 → 姿勢 */
export function volleyKeys(def, drawn, { from = GUARD, nock, long = 0.27, short = 0.15 }) {
  const { windup: w, active: v, recovery: r, waves } = def;
  const full = drawn(long);
  const out = loose(full, { hand: [-0.15, 0.05, -0.1] });
  const keys = [[0, from], [w * 0.3, nock], [w * 0.74, full], [w, full]];
  for (let i = 0; i < waves.count; i++) {
    const t = w + i * waves.interval;
    const last = i === waves.count - 1;
    if (i) keys.push([t - 0.012, drawn(short)]);
    keys.push([t + SNAP, pose(out, { hand: full.hand, palm: full.palm, hold: [0] })], [t + (last ? 0.06 : waves.interval * 0.5), out]);
  }
  return [...keys, [w + v + r * 0.36, out], ...reload(w + v + r)];
}
