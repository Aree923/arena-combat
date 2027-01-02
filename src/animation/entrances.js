import { COIL, READY, TAU, chop } from './alderPoses.js';
import { GUARD as AMY_GUARD, aimed, gunPose, kick } from './amyPoses.js';
import { keyed } from './animationClips.js';
import { bakeBow } from './bowRig.js';
import { READY as DORN_READY, clearWaist, fall, one, ready } from './dornPoses.js';
import { GUARD as ETHAN_GUARD, bowPose, draw, loose } from './ethanPoses.js';
import { CARRY, READY as LEIA_READY, axePose, chop as heave } from './leiaPoses.js';
import { CROSSED, GUARD as LISE_GUARD, OPEN, foot, pose } from './lisePoses.js';
import { GUARD as ELSA_GUARD, HOME, arrange, bakeElsa, formation, hexagon } from './elsaPoses.js';
import { KNEEL as ELSA_KNEEL } from './elsaActs.js';
import { EMBRACE, UNFOLD } from './philActs.js';
import { GUARD as PHIL_GUARD } from './philPoses.js';
import { SHOULDERED } from './kyleActs.js';
import { READY as KYLE_READY, arm, held } from './kylePoses.js';
import { READY as ALICE_READY, hang } from './alicePoses.js';
import { READY as NATA_READY, trail } from './nataPoses.js';
import * as P from './poses.js';
import { bakeReach, choreograph } from './reachRig.js';

/**
 * 登場演出：選角換人、看收藏或 Boss 時播一次，播完接回待機。只有畫面，不進入戰鬥模擬。
 * 每一段是 { clip, path, cues }：
 *   path：[秒, [x, y, z]]，整個人離站立點多遠（公尺），用來從空中落下或從旁邊滑進來；下降用加速，水平用減速
 *   cues：[秒, 力道]，落地或出招的瞬間，由特效噴出該角色的元素
 * 新模型在 OWN 登記自己的一段；沒有登記的依武器使用 BY_WEAPON。
 */
const GROUND = [0, 0, 0];

// ── 依武器共用（原本的模型）────────────────────────────
const inAir = (p) => ({ ...p, thighL: [-1.1, 0.1, 0.1], shinL: [1.5, 0, 0], footL: [0.3, 0, 0], thighR: [-0.35, -0.1, -0.12], shinR: [1.2, 0, 0], footR: [0.4, 0, 0] });
const CROUCH = P.SKID_POSE;
const TWIRL = { ...P.SPIN, at: [0, -0.05, 0] };
const BY_WEAPON = {
  sword: { path: [[0, [0, 2.3, -0.9]], [0.3, GROUND]], cues: [[0.3, 0.7], [0.84, 0.5]], keys: [[0, inAir(P.ATTACK1.windup)], [0.3, CROUCH], [0.5, CROUCH], [0.72, P.ATTACK1.windup], [0.84, P.ATTACK1.contact], [0.94, P.ATTACK1.finish], [1.24, P.ATTACK1.finish], [1.65, P.STANCE]] },
  greatsword: { path: [[0, [0, 2.5, -1]], [0.34, GROUND]], cues: [[0.36, 1.2]], keys: [[0, inAir(P.ATTACK3.windup)], [0.26, inAir(P.ATTACK3.windup)], [0.36, P.ATTACK3.contact], [0.46, P.ATTACK3.finish], [1.0, P.ATTACK3.finish], [1.6, P.STANCE]] },
  axe: { path: [[0, [1.3, 0, -1.2]], [0.5, GROUND]], cues: [[0.56, 0.8], [1.02, 1]], spins: [0.04, 0.56, 1], keys: [[0, TWIRL], [0.5, TWIRL], [0.84, P.ATTACK3.windup], [1.02, P.ATTACK3.contact], [1.12, P.ATTACK3.finish], [1.42, P.ATTACK3.finish], [1.9, P.STANCE]] },
  daggers: { path: [[0, [-2.6, 0, -0.9]], [0.24, GROUND]], cues: [[0.24, 0.5], [0.52, 0.4], [0.74, 0.5]], keys: [[0, P.DODGE_POSE], [0.22, P.DODGE_POSE], [0.44, P.ATTACK1.windup], [0.52, P.ATTACK1.contact], [0.58, P.ATTACK1.finish], [0.67, P.DAGGER2.windup], [0.74, P.DAGGER2.contact], [0.8, P.DAGGER2.finish], [1.08, P.DAGGER2.finish], [1.45, P.STANCE]] },
  bow: { path: [[0, [0, 1.5, 1]], [0.34, GROUND]], cues: [[0.34, 0.5], [1.02, 0.8]], keys: [[0, inAir(P.STANCE)], [0.34, CROUCH], [0.66, P.BOW1.windup], [1.0, P.BOW1.windup], [1.04, P.BOW1.contact], [1.34, P.BOW1.finish], [1.75, P.STANCE]] },
  pistol: { path: [[0, [1.9, 0, -0.7]], [0.4, GROUND]], cues: [[0.4, 0.4], [0.86, 0.6], [1.04, 0.6]], spins: [0, 0.5, 1], keys: [[0, P.STANCE], [0.42, P.STANCE], [0.68, P.PISTOL1.windup], [0.84, P.PISTOL1.windup], [0.87, P.PISTOL1.contact], [0.96, P.PISTOL1.finish], [1.04, P.PISTOL1.contact], [1.14, P.PISTOL1.finish], [1.4, P.PISTOL1.finish], [1.75, P.STANCE]] },
};

// ── 焰心・阿爾：從空中舉劍劈落，火焰炸開，起身甩劍歸位 ───────────────
const SKY_BLADE = chop(2.25, {
  at: [0, 0.08, 0], hips: [-0.16, -0.14, 0], spine: [-0.14, -0.05, 0], chest: [-0.14, -0.05, 0], hand: [0.06, 0.31, 0.12], left: [2.3, 0.1, 0.3, 0.9], grab: [1], look: [0.2, 0],
  footL: foot(0.12, 0.14, 0.05, 0.3, 0.34), footR: foot(-0.13, -0.3, -0.2, 0.9, 0.24), elbow: [-0.9, 0.1, 0.5],
});
const CRASH = chop(-0.46, {
  at: [0, -0.36, 0.1], hips: [0.56, 0.16, 0], spine: [0.24, 0.08, 0], chest: [0.14, 0.1, 0], hand: [0.12, -0.32, 0.27], left: [0.7, 0.15, 0.3, 0.5], grab: [1], look: [0.12, 0],
  footL: foot(0.17, 0.4, 0.08), footR: foot(-0.19, -0.36, -0.5, 0.7), elbow: [-0.6, 0, -0.8],
});
const LOOK_UP = pose(CRASH, { at: [0, -0.33, 0.09], look: [-0.06, 0], grab: [0], left: [-0.4, 0.5, 0.1, 0.5] });
const FLICK = pose(READY, { at: [0, -0.06, 0], hips: [0.02, -0.5, 0], chest: [-0.02, -0.2, 0], look: [0, 0.05], hand: [-0.36, -0.14, 0.04], blade: [-0.94, -0.12, 0.3], elbow: [-0.5, -0.4, -1], left: [-0.2, 0.5, 0.1, 0.4] });
const alder = () => ({
  bake: bakeReach, path: [[0, [0, 2.5, -1.1]], [0.34, GROUND]], cues: [[0.36, 1.3], [1.14, 0.5]],
  keys: [[0, SKY_BLADE], [0.24, SKY_BLADE], [0.37, CRASH], [0.66, LOOK_UP], [0.98, pose(COIL, { at: [0, -0.1, -0.02] })], [1.14, FLICK], [1.4, FLICK], [1.85, READY]],
});

// ── 幻風・莉絲：旋轉著滑進來，雙匕首交叉再甩開 ─────────────────
const whirl = (spin, change) => pose(CROSSED, { at: [0, 0.02, 0], spin: [spin], footL: foot(0.06, 0.05, 0.1, 0.7, 0.03), footR: foot(-0.08, -0.05, -0.1, 0.8, 0.1), ...change });
const FLARE = pose(OPEN, { at: [0, -0.03, 0.02], spin: [TAU * 2], hips: [0, -0.2, 0], chest: [-0.12, 0, 0], look: [-0.02, 0.05], footL: foot(0.12, 0.16, 0.2), footR: foot(-0.12, -0.14, -0.4, 0.5) });
const lise = () => ({
  bake: bakeReach, path: [[0, [2.5, 0, -1.1]], [0.52, GROUND]], cues: [[0.5, 0.5], [0.92, 0.9]],
  keys: [[0, whirl(0)], [0.3, whirl(TAU * 1.15)], [0.58, whirl(TAU * 2, { at: [0, -0.07, 0.02] })], [0.76, pose(CROSSED, { spin: [TAU * 2], at: [0, -0.09, 0] })], [0.92, FLARE], [1.28, FLARE], [1.7, pose(LISE_GUARD, { spin: [TAU * 2] })]],
});

// ── 雷羽・伊森：像羽毛一樣輕輕落下，朝天拉滿弓，放箭引雷 ──────────────
const GLIDE = bowPose(ETHAN_GUARD, { at: [0, 0.02, -0.03], hips: [0.05, -0.4, 0], look: [0.18, 0], grip: [0.36, 1.25, 0.24], aim: [0.5, -0.5, 0.7], up: [-0.3, 0.75, 0.55], hand: [-0.34, 0.0, -0.08], blade: [-0.6, 0.5, 0.3], edge: [0, 1, 0.3], elbow: [-0.5, -0.6, -0.7], hold: [0], arrow: [0], footL: foot(0.08, 0.16, 0, 0.5, 0.2), footR: foot(-0.09, -0.18, -0.4, 1, 0.26) });
const SOFT = bowPose(ETHAN_GUARD, { at: [0, -0.15, -0.02], hips: [0.14, -0.44, 0], look: [0.06, 0], grip: [0.24, 0.92, 0.34], aim: [0.4, -0.6, 0.7], up: [-0.5, 0.5, 0.6], hand: [-0.26, -0.22, 0.0], blade: [-0.3, 0.2, 0.9], edge: [0, 1, 0.3], elbow: [-0.5, -0.2, -1], hold: [0], arrow: [0], footL: foot(0.1, 0.18, 0.02), footR: foot(-0.12, -0.2, -0.85, 0.3) });
const TO_SKY = { tip: 0.62, at: [0, -0.03, -0.05], hips: [-0.06, -0.74, 0], spine: [-0.06, -0.18, 0], reach: 0.56 };
const FULL = draw({ ...TO_SKY, pull: 0.35 });
const ethan = () => ({
  bake: bakeBow, path: [[0, [0, 1.9, -0.5]], [0.46, GROUND]], cues: [[0.46, 0.4], [1.17, 1]],
  keys: [[0, GLIDE], [0.4, GLIDE], [0.54, SOFT], [0.84, draw({ ...TO_SKY, pull: 0.03 })], [1.06, FULL], [1.15, FULL], [1.19, loose(FULL)], [1.48, loose(FULL, { at: [0, -0.02, -0.04] })], [1.95, ETHAN_GUARD]],
});

// ── 雨星・艾米：踩著水花跳兩步、轉一圈，朝天開一槍，收槍 ──────────────
const WINGS = { handL: [0.34, -0.1, -0.04], bladeL: [0.3, 0.6, 0.7], elbowL: [0.4, -0.6, -0.7], both: false };
const skip = (spin, left, change) => gunPose(AMY_GUARD, {
  ...WINGS, at: [0, 0.03, 0], hips: [0.02, -0.1, left ? 0.08 : -0.08], look: [-0.02, 0], grip: [-0.42, 1.12, 0.12], aim: [-0.5, -0.3, 0.7], top: [0.2, 0.9, 0.3], elbow: [-0.4, -0.6, -0.7], spin: [spin],
  footL: left ? foot(0.07, 0.1, 0, 0.3, 0.3) : foot(0.08, -0.02, 0.1, 0.5, 0.02), footR: left ? foot(-0.08, -0.02, -0.1, 0.5, 0.02) : foot(-0.07, 0.1, 0, 0.3, 0.3), ...change,
});
const UPWARD = gunPose(AMY_GUARD, { at: [0, -0.01, 0], hips: [-0.03, 0.12, 0.03], chest: [-0.08, 0.06, 0], look: [-0.16, 0.05], both: false, grip: [-0.22, 1.64, 0.14], aim: [-0.08, 1, 0.1], top: [0, 0.12, -1], elbow: [-0.9, -0.2, 0.4], handL: [0.2, -0.24, 0.08], bladeL: [-0.6, 0.2, 0.7], elbowL: [0.9, -0.2, -0.5], spin: [TAU], footL: foot(0.1, 0.1, 0.2), footR: foot(-0.1, -0.08, -0.35, 0.1) });
const amy = () => ({
  bake: bakeReach, path: [[0, [-1.9, 0, -0.5]], [0.14, [-1.35, 0.26, -0.36]], [0.3, [-0.8, 0, -0.2]], [0.46, [-0.35, 0.3, -0.1]], [0.66, GROUND]], cues: [[0.3, 0.3], [0.66, 0.5], [1.0, 0.9]], even: true,
  keys: [[0, skip(0, true)], [0.3, skip(0.5, false)], [0.66, skip(TAU, true, { at: [0, -0.06, 0], footL: foot(0.1, 0.1, 0.1), footR: foot(-0.1, -0.08, -0.3, 0.3) })], [0.92, UPWARD], [0.99, UPWARD], [1.04, kick(UPWARD, 0.8)], [1.2, UPWARD], [1.42, pose(aimed({ both: false, push: 0.3, high: 1.3, line: -0.1, tip: 0.5, cant: 0.2, ...WINGS, handL: [0.12, -0.3, 0.12] }), { spin: [TAU], look: [0, 0.1] })], [1.9, pose(AMY_GUARD, { spin: [TAU] })]],
});

// ── 山嶽・多恩：像巨石一樣直直砸下來，單拳撐地，起身後把巨劍插進地面，站定 ─────────
const SIDE_BLADE = { hand: [-0.34, -0.22, 0.02], blade: [-0.9, -0.06, 0.1], elbow: [-0.6, -0.2, -0.8] };
const BOULDER = one({ ...SIDE_BLADE, at: [0, 0.02, 0], hips: [0.16, 0.1, 0], spine: [0.1, 0, 0], chest: [0.06, 0, 0], look: [0.12, 0], left: [1.9, 0.3, 0.3, 1.3], footL: foot(0.19, 0.14, 0.1, 0.1, 0.24), footR: foot(-0.2, -0.14, -0.3, 0.5, 0.2) });
const CRATER = one({ ...SIDE_BLADE, at: [0.02, -0.5, 0.04], hips: [0.8, 0.12, -0.12], spine: [0.36, 0.05, -0.08], chest: [0.24, 0.06, -0.06], look: [0.12, 0], left: [1.35, 0.06, 0.05, 0.05], footL: foot(0.28, 0.36, 0.3), footR: foot(-0.27, -0.34, -0.6, 0.7) });
const STAND = { footL: foot(0.23, 0.16, 0.25), footR: foot(-0.24, -0.12, -0.45) };
const upright = (high, change) => fall(-1.5, { side: 0.02, lead: [0, 0, 1], elbow: [-0.9, 0.1, 0.2], mid: [0, high, 0.32], ...STAND, ...change });
const HEFT = upright(0.34, { at: [0, -0.03, -0.03], hips: [-0.08, 0, 0], spine: [-0.1, 0, 0], chest: [-0.12, 0, 0], look: [0.06, 0] });
const PLANT = upright(-0.38, { at: [0, -0.2, 0.03], hips: [0.24, 0, 0], spine: [0.1, 0, 0], chest: [0.08, 0, 0], look: [0.04, 0] });
const MONUMENT = upright(-0.33, { at: [0, -0.07, 0], hips: [0.02, 0, 0], spine: [-0.03, 0, 0], chest: [-0.06, 0, 0], look: [-0.03, 0] });
const dorn = () => ({
  bake: bakeReach, fit: clearWaist, path: [[0, [0, 2.5, -0.3]], [0.28, GROUND]], cues: [[0.28, 1.6], [1.06, 1]],
  keys: [[0, BOULDER], [0.2, BOULDER], [0.31, CRATER], [0.54, CRATER], [0.88, HEFT], [0.94, HEFT], [1.06, PLANT], [1.3, MONUMENT], [1.56, MONUMENT], [1.8, ready({ at: [0, -0.1, 0], mid: [-0.01, -0.2, 0.36], blade: [-0.3, -0.5, 0.8] })], [2, DORN_READY]],
});

// ── 戰歌・蕾雅：扛著戰斧大步走上場，站定後單手把斧頭斜指天空，張開手臂高唱 ─────────────
const march = (left, pass, change) => axePose(LEIA_READY, {
  ...CARRY, at: [0, pass ? -0.02 : -0.08, 0.02], hips: [0.12, left ? -0.16 : 0.16, 0], spine: [0.03, 0, 0], chest: [0, left ? 0.12 : -0.12, 0], look: [-0.02, 0], left: left ? [-0.5, 0.25, 0.1, 0.5] : [0.6, 0.25, 0.2, 0.6],
  footL: left ? foot(0.1, 0.36, 0.05, -0.15) : foot(0.1, -0.36, 0.05, 0.7), footR: left ? foot(-0.1, -0.36, -0.05, 0.7) : foot(-0.1, 0.36, -0.05, -0.15), ...change,
});
const HALT = march(true, false, { at: [0, -0.15, 0], hips: [0.14, -0.3, 0], look: [0.02, 0.05], left: [0.1, 0.5, 0.2, 0.6], footL: foot(0.17, 0.26, 0.15), footR: foot(-0.19, -0.18, -0.6) });
const SONG = heave(1.6, { aim: [-0.62, 0.68, 0.3], cut: [-0.6, -0.72, 0.4], at: [0, -0.02, -0.01], hips: [-0.08, 0.05, 0], spine: [-0.1, 0, 0], chest: [-0.14, 0, 0], look: [-0.34, 0], grip: [-0.42, 1.42, 0.24], elbow: [-0.6, -0.8, 0], grab: [0], left: [0.9, 1.15, 0, 0.7], footL: foot(0.17, 0.22, 0.2), footR: foot(-0.19, -0.16, -0.5) });
const CHORUS = axePose(SONG, { at: [0, 0.005, -0.015], chest: [-0.18, 0, 0], look: [-0.4, 0], grip: [-0.46, 1.45, 0.24], left: [1, 1.3, 0, 0.55] });
const leia = () => ({
  bake: bakeReach, even: true, path: [[0, [0.25, 0, -1.5]], [0.27, [0.13, 0, -0.78]], [0.54, [0, 0, -0.08]], [0.64, GROUND]], cues: [[0.27, 0.25], [0.56, 0.5], [1.06, 1.1]],
  keys: [
    [0, march(true)], [0.14, march(false, true, { footL: foot(0.1, 0, 0.05), footR: foot(-0.1, 0.02, -0.05, 0.3, 0.14) })], [0.27, march(false)],
    [0.41, march(true, true, { footR: foot(-0.1, 0, -0.05), footL: foot(0.1, 0.02, 0.05, 0.3, 0.14) })], [0.54, march(true)], [0.68, HALT], [0.8, HALT], [1.06, SONG], [1.22, CHORUS], [1.5, CHORUS], [1.95, LEIA_READY],
  ],
});

// ── 鳳羽・菲爾：張開雙翼盤旋著降下來，落地低頭把火抱進懷裡，再踮腳把翅膀整個打開 ───────────
const soar = (spin, change) => bowPose(UNFOLD, { at: [0, 0.06, 0], hips: [0.16, 0, 0.16], spine: [-0.02, 0, 0], chest: [-0.1, 0, 0], look: [-0.05, 0], spin: [spin], footL: foot(0.06, -0.08, 0, 1.2, 0.26), footR: foot(-0.06, -0.18, 0, 1.35, 0.34), ...change });
const phil = () => ({
  bake: bakeBow, path: [[0, [0.9, 2, -0.9]], [0.5, GROUND]], cues: [[0.5, 0.4], [1.14, 1.1]],
  keys: [[0, soar(0)], [0.24, soar(TAU * 0.5)], [0.42, soar(TAU * 0.92, { hips: [0.06, 0, 0.05] })], [0.6, bowPose(EMBRACE, { spin: [TAU] })], [0.88, bowPose(EMBRACE, { at: [0, -0.18, 0], spin: [TAU] })], [1.14, UNFOLD], [1.5, bowPose(UNFOLD, { at: [0, 0.035, 0] })], [1.95, bowPose(PHIL_GUARD, { spin: [TAU] })]],
});

// ── 深淵・娜塔：像在水裡一樣慢慢沉下來，劍先碰地；站定後打個呵欠，把劍拖回身後 ─────────────
const SINKING = (k) => trail({ at: [0, 0.02, 0], hips: [-0.12 + k * 0.06, -0.3, 0.06], spine: [-0.06, 0, 0], chest: [-0.06, 0, 0], look: [0.14, 0.05], hand: [-0.36, -0.2, 0.04], a: -1.7, e: -0.6, elbow: [-0.6, -0.6, -0.5], left: [0.5, 1.1 - k * 0.2, 0, 0.35], footL: foot(0.09, 0.14, 0.05, 0.6, 0.26 - k * 0.1), footR: foot(-0.1, -0.12, -0.3, 1, 0.16 - k * 0.1) });
const SETTLE = trail({ at: [0, -0.17, 0], hips: [0.14, -0.35, 0.03], look: [0.12, 0.05], a: -1.9, e: -0.34, hand: [-0.32, -0.3, 0], left: [0.3, 0.6, 0.1, 0.5] });
const SLEEPY = trail({ at: [-0.02, -0.02, -0.01], hips: [-0.03, -0.45, 0.06], spine: [-0.06, -0.05, -0.03], chest: [-0.08, -0.05, -0.02], look: [-0.1, -0.1], a: -2.4, e: -0.44, left: [1.15, 0.05, 0.75, 2.15] });
const nata = () => ({
  bake: bakeReach, even: true, path: [[0, [0, 1.7, -0.5]], [0.62, GROUND]], cues: [[0.6, 1]],
  keys: [[0, SINKING(0)], [0.34, SINKING(1)], [0.54, SINKING(1)], [0.68, SETTLE], [0.84, SETTLE], [1.12, SLEEPY], [1.55, SLEEPY], [1.95, NATA_READY]],
});

// ── 嵐刃・凱爾：一路衝過來、跑過頭才煞住，舉手道歉鞠躬，再反手把劍一轉擺好架勢 ─────────────
const SPRINT = (left) => held(KYLE_READY, { at: [0, -0.14, 0.06], hips: [0.62, 0, 0], spine: [0.1, 0, 0], chest: [0, 0, 0], look: [-0.06, 0], ...arm([-2.6, -0.75], [-0.1, -0.75]), blade: [-0.4, 0.0, -0.9], left: left ? [0.9, 0.1, 0.2, 1.2] : [-1.1, 0.2, 0, 0.9], ...(left ? { footL: foot(0.06, -0.5, 0, 1.2, 0.18), footR: foot(-0.06, 0.4, 0, -0.05, 0.08) } : { footL: foot(0.06, 0.4, 0, -0.05, 0.08), footR: foot(-0.06, -0.5, 0, 1.2, 0.18) }) });
const BRAKED = held(KYLE_READY, { at: [0, -0.25, -0.13], hips: [-0.1, -0.75, 0], spine: [0.1, -0.15, 0], chest: [0.1, -0.16, 0], look: [0.03, 0], hand: [-0.36, -0.2, -0.05], blade: [-0.55, 0.1, -0.83], elbow: [-0.4, -0.2, -0.9], left: [0.9, 0.8, 0, 0.25], footL: foot(0.13, 0.42, 0.5, -0.12), footR: foot(-0.14, -0.2, -0.95, 0.2) });
/** 左手舉在面前道歉，劍藏在右臂後面 */
const SORRY = (k) => held(KYLE_READY, { at: [0, -0.03 - k * 0.03, -0.02 - k * 0.04], hips: [0.06 + k * 0.3, -0.1, 0], spine: [0.04 + k * 0.14, 0, 0], chest: [k * 0.12, 0, 0], look: [0.05 + k * 0.5, 0], hand: [-0.19, -0.37, 0.0], blade: [-0.34, 0.5 - k * 0.3, -0.8], elbow: [-0.6, 0.1, -0.8], left: [1.1, 0, 0.62, 1.95], footL: foot(0.07, 0.03, 0.2), footR: foot(-0.08, -0.03, -0.2) });
const kyle = () => ({
  bake: bakeReach, path: [[0, [0.5, 0, -3.4]], [0.56, [0, 0, 0.35]], [0.8, GROUND]], cues: [[0.5, 0.9]],
  keys: [[0, SPRINT(true)], [0.14, SPRINT(false)], [0.28, SPRINT(true)], [0.44, BRAKED], [0.66, BRAKED], [0.86, SORRY(0)], [1.0, SORRY(1)], [1.2, SORRY(1)], [1.4, SHOULDERED], [1.62, SHOULDERED], [1.95, KYLE_READY]],
});

// ── 水鏡・艾莎：六塊水晶石先到、轉成一圈，她筆直地從中間降下來；站定後水晶石一起歸位，抬手扶正頭冠 ─────────
const DESCEND = bowPose(ELSA_GUARD, { at: [0, 0.05, 0], hips: [0.02, -0.05, 0], spine: [-0.03, 0, 0], chest: [-0.06, 0, 0], look: [0.12, 0], footL: foot(0.035, 0.0, 0, 1.25, 0.14), footR: foot(-0.035, -0.06, 0, 1.3, 0.16) });
const CROWN = bowPose(ELSA_GUARD, { at: [0, 0.005, 0], hips: [0, -0.3, 0], look: [-0.06, 0.1], hand: [0.03, 0.27, 0.2], blade: [0.35, 0.9, 0], edge: [0, 0, 1], elbow: [-0.9, -0.3, 0.2], hold: [0], arrow: [0] });
const elsa = () => {
  const wide = (turn) => hexagon([0, 1.35, -0.1], 0.95, turn, 1.05);
  return {
    bake: (name, duration, sample) => bakeElsa(name, duration, sample, arrange([[0, wide(0)], [0.5, wide(1.6)], [0.72, formation((s, row, i, [x, y, z]) => [x * 1.35, y + row * 0.12, z - 0.1])], [0.95, HOME], [duration, HOME]])),
    path: [[0, [0, 1.6, 0]], [0.55, GROUND]], cues: [[0.55, 0.7], [0.95, 0.5]],
    keys: [[0, DESCEND], [0.42, DESCEND], [0.66, bowPose(ELSA_KNEEL, { at: [0, -0.2, 0], look: [0.24, 0] })], [0.98, ELSA_GUARD], [1.2, CROWN], [1.55, bowPose(CROWN, { look: [-0.1, 0.04] })], [1.95, ELSA_GUARD]],
  };
};

// ── 白銀・艾莉絲：照著走路的步伐走進來，併攏腳跟立正，行一個舉劍禮，再把劍斜斜一甩放下 ─────────────
const MARCH = (left) => pose(ALICE_READY, { at: [0, -0.05, 0], hips: [0, left ? -0.06 : 0.06, 0], spine: [0, 0, 0], ...hang(left ? 0.2 : -0.24, left ? 0.26 : 0.16, left ? 0.5 : 0.85), left: left ? [-0.34, 0.11, 0.06, 0.18] : [0.4, 0.11, 0.06, 0.34], ...(left ? { footL: foot(0.06, 0.27, 0, -0.12), footR: foot(-0.06, -0.3, 0, 0.75, 0.03) } : { footR: foot(-0.06, 0.27, 0, -0.12), footL: foot(0.06, -0.3, 0, 0.75, 0.03) }) });
const ATTENTION = pose(ALICE_READY, { at: [0, -0.004, 0], hips: [0, 0, 0], spine: [-0.02, 0, 0], chest: [-0.04, 0, 0], look: [-0.02, 0], footL: foot(0.05, 0, 0.3), footR: foot(-0.05, 0, -0.3) });
/** 護手舉到下巴前，劍身垂直 */
const SALUTE = pose(ATTENTION, { hand: [0.12, 0.03, 0.27], blade: [-0.02, 0.99, 0.1], edge: [0, 0, -1], elbow: [-0.7, -0.9, 0.1] });
const SWEPT = pose(ATTENTION, { hand: [-0.2, -0.28, 0.27], blade: [-0.5, -0.35, 0.8], edge: [0, 1, 0], elbow: [-0.6, -0.7, -0.5] });
const alice = () => ({
  bake: bakeReach, even: true, path: [[0, [0, 0, -1.5]], [0.72, GROUND]], cues: [[0.74, 0.5]],
  keys: [[0, MARCH(true)], [0.27, MARCH(false)], [0.54, MARCH(true)], [0.76, ATTENTION], [0.84, ATTENTION], [1.08, SALUTE], [1.38, SALUTE], [1.58, SWEPT], [1.68, SWEPT], [1.95, ALICE_READY]],
});

const OWN = { alder, lise, ethan, amy, dorn, leia, phil, nata, elsa, kyle, alice };

/** 沿路徑的位置。下降段越來越快（落下），其餘先快後慢（煞住）；even 為等速，用在連續小跳 */
function follow(path, even) {
  return (t) => {
    const i = path.findIndex(([at]) => at > t);
    if (i < 0) return GROUND;
    const [[t0, a], [t1, b]] = [path[i - 1], path[i]];
    const u = (t - t0) / (t1 - t0);
    const out = even ? u : 1 - (1 - u) ** 2;
    return [a[0] + (b[0] - a[0]) * out, a[1] + (b[1] - a[1]) * (b[1] < a[1] ? u * u : 1 - (1 - u) ** 2), a[2] + (b[2] - a[2]) * out];
  };
}

/** 依武器共用的片段裡，身體在 [開始, 結束] 之間轉幾圈 */
const turned = (keys, [from, to, turns]) => keys.flatMap(([t, p], i) => {
  const at = (time) => Math.min(1, Math.max(0, (time - from) / (to - from))) * turns * TAU - turns * TAU;
  const face = (q, time) => ({ ...q, hips: [q.hips[0], q.hips[1] + at(time), q.hips[2]] });
  const next = keys[i + 1];
  return next && t < to && p === next[1] ? [[t, face(p, t)], ...[0.25, 0.5, 0.75].map((u) => { const time = t + (next[0] - t) * u; return [time, face(p, time), (x) => x]; })] : [[t, face(p, t)]];
});

/** fit：逐格修正取樣出來的姿勢，例如多恩的厚護臂要避開腰 */
const sampled = (keys, fit) => { const sample = choreograph(keys); return (t) => fit(sample(t)); };

/**
 * @param {string} weapon 武器種類
 * @param {string|undefined} design 正在使用的正式模型；原本的模型不給
 * @returns {{clip:import('three').AnimationClip, duration:number, offset:(t:number)=>number[], cues:[number, number][]}}
 */
export function createEntrance(weapon, design) {
  const { bake, fit = (p) => p, keys, path, cues, even, spins } = OWN[design]?.() ?? BY_WEAPON[weapon] ?? BY_WEAPON.sword;
  const duration = keys.at(-1)[0];
  const clip = bake ? bake('entrance', duration, sampled(keys, fit)) : keyed('entrance', spins ? turned(keys, spins) : keys);
  return { clip, duration, offset: follow(path, even), cues };
}
