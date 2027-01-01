import { READY, TAU } from './alderPoses.js';
import { reactionKeys } from './alderActs.js';
import { COILED, CROSSED, FANGS, GUARD, OPEN, RAD, TRAIL, cut, foot, mirror, mirrorKeys, pose, toDual } from './lisePoses.js';

/** 幻風・莉絲的閃避、受擊、倒下與技能。時間全部取自平衡設定與技能定義，這裡只決定樣子 */

// ── 閃避「幻步」：往前貼地竄出；往兩側踮腳轉一圈滑開；往後輕跳 ──────────
const DIVE = pose(GUARD, {
  at: [0, -0.3, 0.08], hips: [0.78, 0, 0], spine: [0.16, 0, 0], chest: [0.0, 0, 0], look: [-0.04, 0],
  hand: [-0.2, -0.16, -0.32], blade: [-0.4, 0.1, -0.9], elbow: [-0.5, 0.5, -0.6], handL: [0.2, -0.16, -0.32], bladeL: [0.4, 0.1, -0.9], elbowL: [0.5, 0.5, -0.6],
  footL: foot(0.08, 0.44, 0, -0.1, 0.07), footR: foot(-0.08, -0.56, 0, 1.2, 0.14),
});
const DIVE_STOP = pose(GUARD, {
  at: [0, -0.16, -0.06], hips: [0.16, -0.4, 0], spine: [0.14, -0.08, 0], chest: [0.1, -0.08, 0], look: [0.02, 0],
  hand: [-0.3, -0.2, -0.1], blade: [-0.85, -0.05, 0.3], handL: [0.02, -0.22, 0.26], bladeL: [-0.55, 0.2, 0.8], footL: foot(0.14, 0.38, 0.1), footR: foot(-0.16, -0.3, -0.6, 0.7),
});
const HOP = pose(GUARD, {
  at: [0, 0.0, -0.08], hips: [0.02, -0.15, 0], spine: [0.22, 0, 0], chest: [0.2, 0, 0], look: [0.04, 0],
  hand: [-0.34, -0.1, 0.16], blade: [-0.7, 0.25, 0.65], elbow: [-0.5, -0.9, -0.2], handL: [0.34, -0.1, 0.16], bladeL: [0.7, 0.25, 0.65], elbowL: [0.5, -0.9, -0.2],
  footL: foot(0.1, 0.34, 0, -0.2, 0.24), footR: foot(-0.1, 0.06, -0.1, 0.6, 0.22),
});
const HOP_STOP = pose(GUARD, {
  at: [0, -0.18, 0.02], hips: [0.28, -0.25, 0], spine: [0.22, -0.05, 0], chest: [0.14, -0.05, 0], look: [-0.02, 0],
  hand: [-0.34, -0.2, -0.06], blade: [-0.9, 0.05, 0.1], handL: [0.06, -0.24, 0.28], bladeL: [-0.35, 0.1, 0.92], footL: foot(0.15, 0.34, 0.1, 0.1), footR: foot(-0.17, -0.34, -0.5, 0.85),
});
/** 往左滑開：雙臂先收緊、身體轉一圈，再展開煞住 */
const PIVOT = pose(CROSSED, { at: [0.05, 0.03, 0], hips: [0.08, 0, -0.26], footL: foot(0.24, 0.05, 0.2, 0.5, 0.06), footR: foot(-0.16, -0.05, -0.1, 0.9, 0.1) });
const SLIDE = pose(OPEN, {
  at: [0.06, -0.14, 0], hips: [0.17, -0.1, 0.16], spine: [0.12, -0.05, 0.06], chest: [0.05, -0.05, 0.03], footL: foot(0.34, 0.12, 0.4), footR: foot(-0.26, -0.12, -0.4, 0.7), handL: [0.28, -0.2, 0.2], bladeL: [0.3, 0.1, 0.95],
});
const turnAside = (d, turn) => [[0, pose(PIVOT, { spin: [0] })], [d * 0.1, pose(PIVOT, { spin: [turn * 0.16] })], [d * 0.5, pose(SLIDE, { spin: [turn * 0.95] })], [d * 0.66, pose(SLIDE, { spin: [turn] })], [d, pose(GUARD, { spin: [turn] })]];
const straight = (d, leap, stop) => [[0, leap], [d * 0.2, leap], [d * 0.46, stop], [d * 0.66, pose(stop, { at: [stop.at[0], stop.at[1] + 0.03, stop.at[2]] })], [d, GUARD]];

/** 站得住的受擊與失衡不必跟著阿爾蹲那麼低；被擊飛與倒下維持原樣 */
const upright = (name, p) => (['hit_knockback', 'defeated'].includes(name) ? p : pose(p, { at: [p.at[0], p.at[1] * 0.5, p.at[2]] }));

/** 受擊與倒下：身體的反應和阿爾相同，換成雙手匕首；備戰姿勢換成她自己的 */
export function liseReactions(dodge) {
  const d = dodge.duration;
  const shared = reactionKeys(dodge);
  const own = Object.fromEntries(['hit_flinch', 'hit_light', 'hit_heavy', 'hit_knockback', 'stunned', 'defeated'].map((name) => [name, shared[name].map(([t, p]) => [t, p === READY ? GUARD : upright(name, toDual(p))])]));
  const fallen = own.defeated.at(-1);
  fallen[1] = pose(fallen[1], { bladeL: [0.94, 0.02, -0.34], edgeL: [0, 0, 1] }); // 倒地時匕首平放，不會插進地面
  for (const key of own.hit_knockback.slice(3, 5)) key[1] = pose(key[1], { look: [0.3, 0] }); // 她的後髮較長，頭抬太高會碰到背
  return { dodge: straight(d, DIVE, DIVE_STOP), dodge_back: straight(d, HOP, HOP_STOP), dodge_left: turnAside(d, TAU), dodge_right: mirrorKeys(turnAside(d, TAU), GUARD), ...own };
}

// ── 技能 ──────────────────────────────────────────────
/** Q 雙影隨行：踮腳收緊，轉身把兩道分身甩出去 */
const CALL = pose(OPEN, { at: [0, 0.07, 0.02], hips: [-0.04, 0, 0], chest: [-0.2, 0, 0], look: [-0.12, 0], hand: [-0.36, 0.06, 0.16], blade: [-0.7, 0.6, 0.35], handL: [0.36, 0.06, 0.16], bladeL: [0.7, 0.6, 0.35], footL: foot(0.07, 0.08, 0.1, 0.7), footR: foot(-0.08, -0.06, -0.1, 0.75) });

/** E 穿風：縮身消失，在對手背後現身反手橫斬 */
const VANISH = pose(CROSSED, { at: [0, -0.34, -0.02], hips: [0.5, -0.5, 0], spine: [0.24, -0.1, 0], chest: [0.2, -0.15, 0], look: [0.1, 0] });
/** 起跳前的蓄力，只壓低一瞬間 */
const CROUCH = pose(VANISH, { at: [0, -0.2, 0], hips: [0.28, -0.3, 0], spine: [0.14, -0.1, 0] });
/** 大招 千影亂舞：蓄力 → 躍起旋轉 → 在殘影之間連斬 → 雙匕首交叉收勢 */
const SOAR = pose(CROSSED, { at: [0, 0.2, 0], hips: [-0.05, 0, 0], spine: [-0.06, 0, 0], chest: [-0.1, 0, 0], look: [0.15, 0], footL: foot(0.06, 0.06, 0, 0.9, 0.36), footR: foot(-0.07, -0.16, 0, 1.2, 0.42) });
const BOW = pose(CROSSED, { at: [0, -0.14, 0.04], hips: [0.3, 0.1, 0], look: [-0.05, 0], hand: [0.2, -0.3, 0.2], blade: [0.8, -0.3, 0.5], handL: [-0.2, -0.33, 0.25], bladeL: [-0.8, -0.3, 0.5], footL: foot(0.15, 0.36, 0.1), footR: foot(-0.16, -0.34, -0.3, 0.9) });
const LAND = { footR: foot(-0.12, 0.3, -0.05, 0.1), footL: foot(0.13, -0.28, 0.4, 0.7) };
const strokes = { extend: 0.96, off: TRAIL, ...LAND };

const SKILLS = {
  lise_twins: ({ windup: w, active: v, recovery: r }) => [[0, GUARD], [w * 0.6, CROSSED], [w + 0.03, CALL], [w + v, CALL], [w + v + r, GUARD]],
  lise_blink: ({ windup: w, active: v, recovery: r, arc = 120 * RAD }) => {
    const half = Math.min(arc, 2.6) / 2;
    const at = (u) => cut(-half + 2 * half * u, 0.45 - 0.6 * u, 1, { ...strokes, lag: 0.6 - 0.5 * u });
    return [[0, GUARD], [w * 0.3, VANISH], [w * 0.4, VANISH], [w, at(0)], [w + v * 0.5, at(0.5)], [w + v, at(1)], [w + v + r * 0.45, at(1.15)], [w + v + r, GUARD]];
  },
  lise_myriad: ({ windup: w, active: v, recovery: r }) => {
    const beat = v / 5;
    const R = (a, e) => cut(a, e, 1, strokes);
    const L = (a, e) => mirror(R(a, e));
    const turned = (p) => pose(p, { spin: [TAU] });
    return [
      [0, GUARD], [w * 0.3, CROUCH], [w * 0.55, pose(SOAR, { spin: [0.6] })], [w * 0.88, pose(SOAR, { spin: [TAU - 0.5], at: [0, 0.1, 0] })], [w, turned(R(-1, 0.5))],
      [w + beat * 0.5, turned(R(1.1, -0.3))], [w + beat * 1.1, turned(L(-1, 0.4))], [w + beat * 1.7, turned(L(1.1, -0.2))], [w + beat * 2.4, turned(R(-1, -0.3))], [w + beat * 3, turned(R(1.1, 0.5))], [w + beat * 3.7, turned(COILED)], [w + beat * 4.3, turned(FANGS)],
      [w + v, turned(FANGS)], [w + v + r * 0.35, turned(BOW)], [w + v + r * 0.55, turned(BOW)], [w + v + r, turned(GUARD)],
    ];
  },
};
/** @returns {[number, object][] | undefined} 沒有專屬動作的技能回傳 undefined */
export const liseSkills = (def) => SKILLS[def.id]?.(def);
