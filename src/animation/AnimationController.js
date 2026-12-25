import * as THREE from 'three';
import { DODGE } from '../config/balanceConfig.js';
import { COMBAT_STATE as C } from '../combat/CombatState.js';
import { clamp, damp, wrapAngle, yawOf } from '../core/math.js';
import { CLIP_SPEED, LAND_DURATION, createClips } from './animationClips.js';

const LOOPING = new Set(['idle', 'walk', 'run']);
const RUN_THRESHOLD = 3.6;
const UP = new THREE.Vector3(0, 1, 0);

/**
 * 依戰鬥狀態選擇片段。一次性動作的播放時間直接取自模擬狀態的時間，
 * 不自行計時，因此暫停、命中停頓與低 FPS 都不會讓動畫與判定脫節。
 */
export class AnimationController {
  #legYaw = 0;
  #landTimer = 0;
  #quaternion = new THREE.Quaternion();
  #tail = { x: 0, v: 0, z: 0 };

  constructor(model, character) {
    this.model = model;
    this.character = character;
    this.mixer = new THREE.AnimationMixer(model.group);
    this.actions = {};
    for (const clip of createClips([...character.weapon.attacks, ...character.skills.list])) {
      const action = this.mixer.clipAction(clip);
      if (!LOOPING.has(clip.name)) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      action.play();
      action.setEffectiveWeight(clip.name === 'idle' ? 1 : 0);
      this.actions[clip.name] = action;
    }
    this.current = 'idle';
  }

  notifyLanded() {
    this.#landTimer = LAND_DURATION;
  }

  /** @returns {{name:string, time?:number, rate?:number, fade:number}} */
  #select() {
    const { state, attack, velocity } = this.character;
    switch (state.current) {
      case C.ATTACKING:
      case C.CASTING:
        return { name: attack.def.animation, time: attack.elapsed, fade: 30 };
      case C.DODGING:
        return { name: 'dodge', time: state.time, fade: 35 };
      case C.HIT:
        return { name: `hit_${this.character.reaction}`, time: state.time, fade: 45 };
      case C.STUNNED:
        return { name: 'stunned', time: state.time, fade: 30 };
      case C.DEFEATED:
        return { name: 'defeated', time: state.time, fade: 20 };
      case C.JUMPING:
        return velocity.y > 0
          ? { name: 'jump', time: state.time, fade: 25 }
          : { name: 'fall', time: Math.min(0.6, -velocity.y / 12), fade: 12 };
      default:
        return this.#selectGrounded(Math.hypot(velocity.x, velocity.z));
    }
  }

  #selectGrounded(speed) {
    if (speed > 0.4) {
      const name = speed > RUN_THRESHOLD ? 'run' : 'walk';
      return { name, rate: speed / CLIP_SPEED[name], fade: 12 };
    }
    if (this.#landTimer > 0) return { name: 'land', time: LAND_DURATION - this.#landTimer, fade: 30 };
    return { name: 'idle', rate: 1, fade: 11 };
  }

  update(dt) {
    const choice = this.#select();
    const heading = this.#localHeading();
    this.#landTimer = Math.max(0, this.#landTimer - dt);
    this.current = choice.name;

    const active = this.actions[choice.name];
    if (choice.time !== undefined) {
      active.paused = false;
      active.timeScale = 0;
      active.time = clamp(choice.time, 0, active.getClip().duration);
    } else active.timeScale = choice.rate * (heading.backwards ? -1 : 1);

    this.#blend(choice.name, damp(choice.fade, dt));
    this.mixer.update(dt);
    this.#turnLegs(heading.yaw, dt);
    this.#swayCloth(dt);
  }

  #blend(name, amount) {
    let total = 0;
    for (const [key, action] of Object.entries(this.actions)) {
      const goal = key === name ? 1 : 0;
      action.weight += (goal - action.weight) * amount;
      if (action.weight < 0.002) action.weight = 0;
      total += action.weight;
    }
    for (const action of Object.values(this.actions)) action.setEffectiveWeight(action.weight / total);
  }

  /** 移動方向相對於身體朝向；向後走時倒放步態 */
  #localHeading() {
    const { velocity, yaw, state } = this.character;
    const moving = state.is(C.MOVING, C.DODGING) && Math.hypot(velocity.x, velocity.z) > 0.4;
    if (!moving) return { yaw: 0, backwards: false };
    const angle = wrapAngle(yawOf(velocity.x, velocity.z) - yaw);
    const backwards = Math.abs(angle) > 1.9 && state.is(C.MOVING);
    return { yaw: backwards ? wrapAngle(angle + Math.PI) : angle, backwards };
  }

  /** 下半身朝移動方向、上半身保持面向敵人 */
  #turnLegs(target, dt) {
    this.#legYaw += wrapAngle(target - this.#legYaw) * damp(16, dt);
    if (Math.abs(this.#legYaw) < 1e-3) return;
    const { hips, spine } = this.model.bones;
    hips.quaternion.premultiply(this.#quaternion.setFromAxisAngle(UP, this.#legYaw));
    // 閃避時整個身體順著方向，移動時只轉下半身
    const counter = this.character.state.is(C.DODGING) ? 0.35 : 0.85;
    spine.quaternion.premultiply(this.#quaternion.setFromAxisAngle(UP, -this.#legYaw * counter));
  }

  /** 馬尾與衣襬的簡易彈簧，依區域速度擺動 */
  #swayCloth(dt) {
    const { velocity, forward } = this.character;
    const along = velocity.x * forward.x + velocity.z * forward.z;
    const across = velocity.x * forward.z - velocity.z * forward.x;
    const goal = clamp(along * 0.13 - velocity.y * 0.06, -0.35, 1.05);
    const t = this.#tail;
    const h = Math.min(dt, 1 / 30);
    t.v += ((goal - t.x) * 130 - t.v * 13) * h;
    t.x += t.v * h;
    t.z += (clamp(across * 0.07, -0.4, 0.4) - t.z) * damp(9, dt);
    const { pony1, pony2, tailL, tailR } = this.model.bones;
    pony1.rotation.set(t.x * 0.75, 0, -t.z);
    pony2.rotation.set(t.x * 0.5, 0, -t.z * 0.8);
    tailL.rotation.set(t.x * 0.8, 0, -t.z + 0.05);
    tailR.rotation.set(t.x * 0.8, 0, -t.z - 0.05);
  }

  /** 閃避時身體傾斜的方向（供外層套用） */
  get dodgeLean() {
    const { state } = this.character;
    return state.is(C.DODGING) ? Math.sin(clamp(state.time / DODGE.duration, 0, 1) * Math.PI) * 0.22 : 0;
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model.group);
  }
}
