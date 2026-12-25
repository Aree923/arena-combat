import * as THREE from 'three';
import { DODGE, HIT_REACTIONS, POISE } from '../config/balanceConfig.js';
import { TAU } from '../core/math.js';
import { HIPS_HEIGHT } from '../models/skeleton.js';
import * as P from './poses.js';

const FPS = 60;
const BONES = Object.keys(P.STANCE).filter((k) => k !== 'at');

const smooth = (t) => t * t * (3 - 2 * t);
const easeIn = (t) => t * t;
const easeOut = (t) => 1 - (1 - t) ** 3;

function mix(a, b, t) {
  const out = {};
  for (const key of Object.keys(P.STANCE)) out[key] = a[key].map((v, i) => v + (b[key][i] - v) * t);
  return out;
}

/** 將取樣函式烘焙成 AnimationClip */
function bake(name, duration, sample) {
  const frames = Math.max(2, Math.round(duration * FPS) + 1);
  const times = new Float32Array(frames);
  const rotations = Object.fromEntries(BONES.map((b) => [b, new Float32Array(frames * 4)]));
  const hips = new Float32Array(frames * 3);
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const q = new THREE.Quaternion();
  for (let i = 0; i < frames; i++) {
    const t = (i / (frames - 1)) * duration;
    times[i] = t;
    const pose = sample(t);
    for (const bone of BONES) q.setFromEuler(euler.set(...pose[bone])).toArray(rotations[bone], i * 4);
    hips.set([pose.at[0], HIPS_HEIGHT + pose.at[1], pose.at[2]], i * 3);
  }
  const tracks = BONES.map((b) => new THREE.QuaternionKeyframeTrack(`${b}.quaternion`, times, rotations[b]));
  tracks.push(new THREE.VectorKeyframeTrack('hips.position', times, hips));
  return new THREE.AnimationClip(name, duration, tracks);
}

/** @param {[number, object, ((t:number)=>number)?][]} keys [時間, 姿勢, 進入此姿勢的緩動] */
function keyFrames(keys) {
  return (t) => {
    const found = keys.findIndex(([time]) => time >= t - 1e-6);
    const next = Math.max(1, found < 0 ? keys.length - 1 : found);
    const [t0, from] = keys[next - 1];
    const [t1, to, ease = smooth] = keys[next];
    return mix(from, to, ease(Math.min(1, Math.max(0, (t - t0) / Math.max(1e-6, t1 - t0)))));
  };
}

const keyed = (name, keys) => bake(name, keys.at(-1)[0], keyFrames(keys));

function breathing(t) {
  const b = Math.sin((t / 2.4) * TAU);
  const add = (v, x) => [v[0] + x, v[1], v[2]];
  const S = P.STANCE;
  return {
    ...S,
    at: [S.at[0], S.at[1] + b * 0.006, S.at[2]],
    chest: add(S.chest, b * 0.025),
    head: add(S.head, -b * 0.015),
    armR: add(S.armR, b * 0.03),
    armL: add(S.armL, b * 0.03),
  };
}

/** 步態：phase 0..1，stride 為腿部擺幅 */
function gait(phase, { stride, knee, bounce, lean, trail }) {
  const a = phase * TAU;
  const leg = (offset) => {
    const s = Math.sin(a + offset);
    const lift = Math.max(0, Math.cos(a + offset));
    return { thigh: -s * stride - lean, shin: 0.18 + lift * knee, foot: -0.1 + s * 0.2 + lift * 0.3 };
  };
  const L = leg(0);
  const R = leg(Math.PI);
  const twist = Math.sin(a) * stride * 0.18;
  return {
    ...P.STANCE,
    at: [0, -0.05 + Math.cos(a * 2) * bounce, 0],
    hips: [lean, -twist, 0],
    spine: [lean * 0.6, twist, 0],
    chest: [lean * 0.4, twist * 1.4, 0],
    neck: [-lean, 0, 0],
    head: [-lean * 0.8, -twist, 0],
    armL: [Math.sin(a) * stride * 0.85, 0, 0.2],
    foreL: [-0.9 - stride * 0.3, 0, 0],
    armR: [0.15 + trail * 0.35 - Math.sin(a) * stride * 0.35, 0, -0.3],
    foreR: [-0.5, 0, 0],
    handR: [0.95 + trail * 1.6, 0, 0],
    thighL: [L.thigh, 0, 0.03],
    shinL: [L.shin, 0, 0],
    footL: [L.foot, 0, 0],
    thighR: [R.thigh, 0, -0.03],
    shinR: [R.shin, 0, 0],
    footR: [R.foot, 0, 0],
  };
}

const WALK = { stride: 0.48, knee: 0.75, bounce: 0.014, lean: 0.05, trail: 0 };
const RUN = { stride: 0.88, knee: 1.35, bounce: 0.04, lean: 0.2, trail: 1 };

/** 攻擊片段直接由武器定義的三階段時間產生，因此動畫與判定必然同步 */
function attackClip({ animation, windup, active, recovery }, poses) {
  return keyed(animation, [
    [0, P.STANCE],
    [windup * 0.7, poses.windup, easeOut],
    [windup, poses.charged ?? poses.windup],
    [windup + active * 0.5, poses.contact, easeIn],
    [windup + active, poses.finish, easeOut],
    [windup + active + recovery * 0.4, poses.finish],
    [windup + active + recovery, P.STANCE],
  ]);
}

/** 依節奏連續揮砍；times 為每一劍的命中時刻，第一劍可用下劈 */
function sequenceClip({ animation, windup, active, recovery }, times, { overhead, lead, snap }) {
  const end = windup + active;
  const swings = [P.ATTACK1, P.ATTACK2];
  const keys = [[0, P.STANCE], [windup * 0.6, P.ULTIMATE.windup, easeOut]];
  let last = P.STANCE;
  times.forEach((t, i) => {
    const set = overhead && i === 0 ? P.ULTIMATE : swings[(overhead ? i + 1 : i) % 2];
    keys.push([t - lead, set.charged ?? set.windup], [t, set.contact, easeIn], [t + snap, set.finish, easeOut]);
    last = set.finish;
  });
  return keyed(animation, [...keys, [Math.max(end, keys.at(-1)[0] + 0.01) + recovery * 0.35, last], [end + recovery, P.STANCE]]);
}

const every = (start, { count, interval }) => Array.from({ length: count }, (_, i) => start + i * interval);

function spinClip({ animation, windup, active, recovery, multiHit }) {
  const total = windup + active + recovery;
  const turns = multiHit.count;
  const at = keyFrames([[0, P.STANCE], [windup, P.SPIN, easeOut], [windup + active, P.SPIN], [total, P.STANCE]]);
  return bake(animation, total, (t) => {
    const pose = at(t);
    const k = Math.min(1, Math.max(0, (t - windup) / active));
    return { ...pose, hips: [pose.hips[0], pose.hips[1] + k * turns * TAU, pose.hips[2]] };
  });
}

/** 出招後維持姿勢直到有效時間結束（持續召喚類） */
const holdClip = (def, poses) => {
  const { windup, active, recovery } = def;
  return keyed(def.animation, [
    [0, P.STANCE], [windup * 0.7, poses.windup, easeOut], [windup, poses.charged ?? poses.windup],
    [windup + 0.07, poses.contact, easeIn], [windup + 0.15, poses.finish, easeOut],
    [windup + Math.max(active, 0.16) + recovery * 0.4, poses.finish], [windup + Math.max(active, 0.16) + recovery, P.STANCE],
  ]);
};

/** 技能姿勢與武器無關，因此六種武器都能使用六種元素 */
const SKILL_CLIPS = {
  dash: (def) => attackClip(def, P.SKILL1),
  ground: (def) => holdClip(def, P.SKILL2),
  cast: (def) => holdClip(def, P.CAST),
  self: (def) => holdClip(def, P.SELF),
  slam: (def) => holdClip(def, P.ATTACK3),
  waves1: (def) => holdClip(def, P.ULTIMATE),
  waves: (def) => sequenceClip(def, every(def.windup, def.waves), { overhead: true, lead: 0.1, snap: 0.08 }),
  flurry: (def) => sequenceClip(def, every(def.windup + 0.05, def.multiHit), { overhead: false, lead: 0.05, snap: 0.05 }),
  spin: spinClip,
};

const ATTACK_POSES = {
  attack1: P.ATTACK1, attack2: P.ATTACK2, attack3: P.ATTACK3,
  lunge: P.LUNGE, dagger2: P.DAGGER2, dagger4: P.DAGGER4, dagger5: P.DAGGER5, bow1: P.BOW1, pistol1: P.PISTOL1,
};

/** 同一個動畫可被多段攻擊使用但時間不同，因此片段以攻擊 id 命名 */
function actionClip(def) {
  const named = { ...def, animation: def.id };
  if (def.pose) return SKILL_CLIPS[def.pose](named);
  return attackClip(named, ATTACK_POSES[def.animation]);
}

export const CLIP_SPEED = Object.freeze({ walk: 2.6, run: 5.2 }); // 播放速率 1 時對應的移動速度

/** @param {import('../weapons/weaponDefinitions.js').AttackDef[]} attacks */
export function createClips(attacks) {
  const { flinch, light, heavy, knockback } = HIT_REACTIONS;
  return [
    bake('idle', 2.4, breathing),
    bake('walk', 0.86, (t) => gait(t / 0.86, WALK)),
    bake('run', 0.62, (t) => gait(t / 0.62, RUN)),
    keyed('dodge', [[0, P.STANCE], [0.07, P.DODGE_POSE, easeOut], [DODGE.duration * 0.7, P.DODGE_POSE], [DODGE.duration, P.STANCE]]),
    keyed('guard', [[0, P.STANCE], [0.08, P.GUARD_POSE, easeOut], [0.5, P.GUARD_POSE]]),
    bake('guard_walk', 1.1, (t) => {
      // 腿部走路、上半身維持格擋
      const g = gait(t / 1.1, WALK);
      const legs = Object.fromEntries(['thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'].map((k) => [k, g[k]]));
      return { ...P.GUARD_POSE, ...legs };
    }),
    keyed('hit_flinch', [[0, P.STANCE], [0.04, mix(P.STANCE, P.HIT_POSE, 0.6), easeOut], [flinch.duration, P.STANCE]]),
    keyed('hit_light', [[0, P.STANCE], [0.05, P.HIT_POSE, easeOut], [0.16, P.HIT_POSE], [light.duration, P.STANCE]]),
    keyed('hit_heavy', [[0, P.HIT_POSE], [0.06, P.HEAVY_HIT_POSE, easeOut], [0.3, P.HEAVY_HIT_POSE], [heavy.duration, P.STANCE]]),
    keyed('hit_knockback', [[0, P.HIT_POSE], [0.07, P.LAUNCHED_POSE, easeOut], [0.28, P.LAUNCHED_POSE], [0.42, P.SKID_POSE], [0.6, P.SKID_POSE], [knockback.duration, P.STANCE]]),
    keyed('stunned', [[0, P.HIT_POSE], [0.22, P.DAZED_POSE], [0.5, { ...P.DAZED_POSE, head: [0.4, 0, -0.12], at: [0, -0.23, 0] }], [0.8, P.DAZED_POSE], [POISE.staggerDuration - 0.2, P.DAZED_POSE], [POISE.staggerDuration, P.STANCE]]),
    keyed('defeated', [[0, P.HIT_POSE], [0.45, P.KNEEL_POSE], [0.8, P.KNEEL_POSE], [1.25, P.FALLEN_POSE, easeIn]]),
    ...attacks.map(actionClip),
  ];
}
