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
function keyed(name, keys) {
  const duration = keys.at(-1)[0];
  return bake(name, duration, (t) => {
    const next = Math.max(1, keys.findIndex(([time]) => time >= t - 1e-6));
    const [t0, from] = keys[next - 1];
    const [t1, to, ease = smooth] = keys[next];
    return mix(from, to, ease(Math.min(1, Math.max(0, (t - t0) / (t1 - t0)))));
  });
}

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

/** 多波大招：下劈、右斬、左斬，每一劍都落在該波放出的時刻 */
function waveClip({ animation, windup, active, recovery, waves }) {
  const { interval } = waves;
  const second = windup + interval;
  const third = second + interval;
  const end = windup + active;
  return keyed(animation, [
    [0, P.STANCE],
    [windup * 0.6, P.ULTIMATE.windup, easeOut],
    [windup - 0.08, P.ULTIMATE.charged],
    [windup, P.ULTIMATE.contact, easeIn],
    [windup + 0.08, P.ULTIMATE.finish, easeOut],
    [second - 0.1, P.ATTACK1.windup],
    [second, P.ATTACK1.contact, easeIn],
    [second + 0.08, P.ATTACK1.finish, easeOut],
    [third - 0.1, P.ATTACK2.windup],
    [third, P.ATTACK2.contact, easeIn],
    [third + 0.08, P.ATTACK2.finish, easeOut],
    [end + recovery * 0.4, P.ATTACK2.finish],
    [end + recovery, P.STANCE],
  ]);
}

export const LAND_DURATION = 0.22;
export const CLIP_SPEED = Object.freeze({ walk: 2.6, run: 5.2 }); // 播放速率 1 時對應的移動速度

/** @param {import('../weapons/weaponDefinitions.js').AttackDef[]} attacks */
export function createClips(attacks) {
  const attackPoses = { attack1: P.ATTACK1, attack2: P.ATTACK2, attack3: P.ATTACK3, skill1: P.SKILL1, skill2: P.SKILL2, ultimate: P.ULTIMATE };
  const { light, heavy, knockback } = HIT_REACTIONS;
  return [
    bake('idle', 2.4, breathing),
    bake('walk', 0.86, (t) => gait(t / 0.86, WALK)),
    bake('run', 0.62, (t) => gait(t / 0.62, RUN)),
    keyed('jump', [[0, P.LAND_POSE], [0.14, P.JUMP_POSE, easeOut], [0.4, P.JUMP_POSE]]),
    keyed('fall', [[0, P.JUMP_POSE], [0.25, P.FALL_POSE], [0.6, P.FALL_POSE]]),
    keyed('land', [[0, P.LAND_POSE], [LAND_DURATION, P.STANCE]]),
    keyed('dodge', [[0, P.STANCE], [0.07, P.DODGE_POSE, easeOut], [DODGE.duration * 0.7, P.DODGE_POSE], [DODGE.duration, P.STANCE]]),
    keyed('hit_light', [[0, P.STANCE], [0.05, P.HIT_POSE, easeOut], [0.16, P.HIT_POSE], [light.duration, P.STANCE]]),
    keyed('hit_heavy', [[0, P.HIT_POSE], [0.06, P.HEAVY_HIT_POSE, easeOut], [0.3, P.HEAVY_HIT_POSE], [heavy.duration, P.STANCE]]),
    keyed('hit_knockback', [[0, P.HIT_POSE], [0.07, P.LAUNCHED_POSE, easeOut], [0.28, P.LAUNCHED_POSE], [0.42, P.SKID_POSE], [0.6, P.SKID_POSE], [knockback.duration, P.STANCE]]),
    keyed('stunned', [[0, P.HIT_POSE], [0.22, P.DAZED_POSE], [0.5, { ...P.DAZED_POSE, head: [0.4, 0, -0.12], at: [0, -0.23, 0] }], [0.8, P.DAZED_POSE], [POISE.staggerDuration - 0.2, P.DAZED_POSE], [POISE.staggerDuration, P.STANCE]]),
    keyed('defeated', [[0, P.HIT_POSE], [0.45, P.KNEEL_POSE], [0.8, P.KNEEL_POSE], [1.25, P.FALLEN_POSE, easeIn]]),
    ...attacks.map((def) => def.waves ? waveClip(def) : attackClip(def, attackPoses[def.animation])),
  ];
}
