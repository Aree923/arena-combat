import { READY } from './alderPoses.js';
import { reactionKeys } from './alderActs.js';
import { GUARD, aimed, foot, gunPose, kick, pose } from './amyPoses.js';
import { gunKeys } from './amyShots.js';
import { toDual } from './lisePoses.js';

/** 雨星・艾米的閃避、受擊、倒下與技能。時間全部取自平衡設定與技能定義，這裡只決定樣子 */

// ── 閃避「滑水」：像踩著水面滑出去，張開雙手保持平衡，落腳後站直 ─────────────
const WINGS = { handL: [0.34, -0.14, -0.12], bladeL: [0.3, 0.6, 0.7], elbowL: [0.4, -0.6, -0.7] };
const GLIDE = gunPose(GUARD, { ...WINGS, at: [0, -0.17, 0.05], hips: [0.34, 0.1, 0], spine: [0.1, 0, 0], chest: [0, 0, 0], look: [0, 0], grip: [-0.44, 1.06, 0.06], aim: [-0.55, -0.45, 0.6], top: [0.2, 0.8, 0.5], elbow: [-0.3, -0.5, -0.8], footL: foot(0.08, 0.42, 0, -0.1, 0.03), footR: foot(-0.09, -0.46, -0.2, 1.05, 0.1) });
const GLIDE_STOP = gunPose(GUARD, { ...WINGS, at: [0, -0.09, -0.05], hips: [0.02, -0.2, 0], spine: [0.05, 0, 0], grip: [-0.25, 1.06, 0.26], aim: [0, -0.3, 0.95], handL: [0.24, -0.24, 0.02], footL: foot(0.11, 0.33, 0.05, -0.05), footR: foot(-0.12, -0.22, -0.5, 0.5) });
const HOP = gunPose(GUARD, { ...WINGS, at: [0, 0.01, -0.08], hips: [0.02, -0.1, 0], spine: [0.14, 0, 0], chest: [0.1, 0, 0], look: [0.04, 0], grip: [-0.13, 1.17, 0.4], aim: [0.06, -0.08, 1], both: false, handL: [0.31, -0.08, 0.04], footL: foot(0.09, 0.3, 0, -0.2, 0.2), footR: foot(-0.09, 0.04, -0.2, 0.6, 0.24) });
const HOP_STOP = gunPose(GUARD, { ...WINGS, at: [0, -0.1, 0.02], hips: [0.14, -0.15, 0], spine: [0.1, 0, 0], chest: [0.05, 0, 0], grip: [-0.12, 1.12, 0.38], aim: [0.06, -0.15, 1], handL: [0.24, -0.22, 0.03], footL: foot(0.12, 0.26, 0.1, 0.1), footR: foot(-0.13, -0.28, -0.5, 0.75) });
const LEFT_LEAP = gunPose(GUARD, { ...WINGS, at: [0.05, -0.09, 0], hips: [0.08, -0.08, -0.32], spine: [0.06, 0, -0.06], chest: [0.03, 0, -0.04], look: [0.02, 0.05], grip: [-0.3, 1.16, 0.28], aim: [-0.15, -0.3, 0.9], handL: [0.34, 0.0, 0.04], footL: foot(0.37, 0.1, 0.2, -0.1, 0.1), footR: foot(-0.3, -0.06, -0.2, 0.95, 0.07) });
const LEFT_STOP = gunPose(GUARD, { ...WINGS, at: [0.05, -0.12, 0], hips: [0.12, -0.12, 0.15], spine: [0.06, 0, 0.06], chest: [0.03, 0, 0.03], grip: [-0.18, 1.06, 0.31], aim: [0.05, -0.3, 0.95], handL: [0.26, -0.2, 0.02], footL: foot(0.3, 0.1, 0.4), footR: foot(-0.25, -0.1, -0.5, 0.5) });
const RIGHT_LEAP = gunPose(GUARD, { ...WINGS, at: [-0.05, -0.09, 0], hips: [0.08, -0.1, 0.32], spine: [0.06, 0, 0.06], chest: [0.03, 0, 0.04], look: [0.02, 0], grip: [-0.44, 1.2, 0.2], aim: [-0.35, -0.15, 0.85], handL: [0.28, -0.22, 0.02], footR: foot(-0.37, 0.1, -0.3, -0.1, 0.1), footL: foot(0.3, -0.06, 0.2, 0.95, 0.07) });
const RIGHT_STOP = gunPose(GUARD, { ...WINGS, at: [-0.05, -0.12, 0], hips: [0.12, -0.2, -0.15], spine: [0.06, 0, -0.06], chest: [0.03, 0, -0.03], grip: [-0.24, 1.08, 0.3], aim: [0, -0.3, 0.95], handL: [0.24, -0.2, 0.04], footR: foot(-0.3, 0.02, -0.6), footL: foot(0.25, 0.1, 0.2, 0.35) });
const dodgeKeys = (d, leap, stop) => [[0, leap], [d * 0.24, leap], [d * 0.5, stop], [d * 0.68, gunPose(stop, { at: [stop.at[0] * 0.6, stop.at[1] + 0.035, stop.at[2]] })], [d, GUARD]];

/** 阿爾的受擊姿勢 → 右手改成握手槍。站得住的受擊不必蹲那麼低 */
const withGun = (name, p) => {
  const down = ['hit_knockback', 'defeated'].includes(name);
  return toDual(pose(p, { at: [p.at[0], p.at[1] * (down ? 1 : 0.5), p.at[2]], hand: down ? p.hand : [p.hand[0] - 0.05, p.hand[1], p.hand[2] + 0.05] })); // 槍順著前臂往下指，手要離腿遠一點
};

export function amyReactions(dodge) {
  const d = dodge.duration;
  const shared = reactionKeys(dodge);
  const own = Object.fromEntries(['hit_flinch', 'hit_light', 'hit_heavy', 'hit_knockback', 'stunned', 'defeated'].map((name) => [name, shared[name].map(([t, p]) => [t, p === READY ? GUARD : withGun(name, p)])]));
  for (const key of own.defeated.slice(1, -1)) key[1] = gunPose(key[1], { grip: [-0.34, 0.42, 0.34], aim: [-0.55, -0.35, 0.75], top: [0.2, 0.8, 0.5], both: false, elbow: [-1, -0.2, -0.3] }); // 跪下時槍提在膝旁
  const fallen = own.defeated.at(-1); // 倒地時槍平放在手邊，不會插進地面
  fallen[1] = gunPose(fallen[1], { grip: [-0.46, 0.09, 0.6], aim: [-0.9, 0.03, 0.44], top: [0.44, 0.1, 0.9], both: false, elbow: [-1, 0.2, 0] });
  return { dodge: dodgeKeys(d, GLIDE, GLIDE_STOP), dodge_back: dodgeKeys(d, HOP, HOP_STOP), dodge_left: dodgeKeys(d, LEFT_LEAP, LEFT_STOP), dodge_right: dodgeKeys(d, RIGHT_LEAP, RIGHT_STOP), ...own };
}

// ── 技能 ──────────────────────────────────────────────
/** 槍口朝天：把雨星射上去。另一隻手張開迎接雨 */
const sky = (change = {}) => gunPose(GUARD, {
  at: [0, -0.006, -0.01], hips: [-0.05, 0.12, 0.02], spine: [-0.06, 0.04, 0], chest: [-0.1, 0.06, 0], look: [-0.45, 0.05], both: false,
  grip: [-0.2, 1.66, 0.14], aim: [0.02, 1, 0.12], top: [0, 0.12, -1], elbow: [-0.9, -0.2, 0.4], handL: [0.3, 0.0, 0.16], bladeL: [0.2, 0.3, -0.9], edgeL: [0, 1, 0], elbowL: [0.5, -0.9, -0.2],
  footL: foot(0.1, 0.1, 0.25), footR: foot(-0.1, -0.1, -0.35, 0.1), ...change,
});
const SKILLS = {
  // Q 雨星水域：往前上方拋射一發，落下來鋪成水域
  amy_pool: (def) => gunKeys(def, { full: aimed({ both: false, tip: 0.85, push: 0.36, high: 1.34, line: -0.12, hips: [-0.03, 0.3, 0], spine: [-0.03, 0.06, 0], chest: [-0.05, 0.1, 0], handL: [0.3, -0.12, 0.12], bladeL: [0.3, 0.4, 0.8], elbowL: [0.5, -0.8, -0.4] }), power: 1 }),
  // E 囚星泡：雙手把槍往前送，慢慢吹出一顆大水泡
  amy_bubble: (def) => gunKeys(def, { raise: aimed({ push: 0.26, high: 1.2, at: [0, -0.02, -0.02] }), full: aimed({ push: 0.45, high: 1.22, at: [0, -0.03, 0.04], hips: [0.09, 0, 0], footL: foot(0.1, 0.2, 0.05), footR: foot(-0.11, -0.17, -0.4, 0.3) }), power: 0.5 }),
  // 大招 星墜暴雨：低頭蓄水 → 槍舉向天 → 開槍，雨落下來
  amy_downpour: (def) => {
    const { windup: w, active: v, recovery: r } = def;
    const end = w + v + r;
    const low = aimed({ push: 0.25, high: 1.1, tip: -0.35, at: [0, -0.07, 0], hips: [0.08, -0.1, 0], spine: [0.08, 0, 0], chest: [0.06, 0, 0], look: [0.25, 0], footL: foot(0.1, 0.1, 0.2), footR: foot(-0.11, -0.1, -0.35) });
    const up = sky();
    const wide = sky({ handL: [0.38, 0.1, 0.06], chest: [-0.13, 0.05, 0], look: [-0.55, 0.05], at: [0, 0, -0.01], footR: foot(-0.1, -0.1, -0.35, 0.2) });
    return [[0, GUARD], [w * 0.34, low], [w * 0.7, up], [w, wide], [w + 0.04, kick(wide, 0.35)], [w + 0.2, wide], [end - 0.2, up], [end, GUARD]];
  },
};
/** @returns {[number, object][] | undefined} 沒有專屬動作的技能回傳 undefined */
export const amySkills = (def) => SKILLS[def.id]?.(def);
