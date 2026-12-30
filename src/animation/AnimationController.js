import * as THREE from 'three';
import { POISE } from '../config/balanceConfig.js';
import { COMBAT_STATE as C } from '../combat/CombatState.js';
import { clamp, damp, wrapAngle, yawOf } from '../core/math.js';
import { getLook } from '../effects/skillLooks.js';
import { CLIP_SPEED, createClips } from './animationClips.js';
import { ClothFlow, applyFlow } from './ClothFlow.js';

const DAZE = { from: 0.22, to: 0.8 }; // 失衡動畫中，暈眩重複的那一段
const LOOPING = new Set(['idle', 'walk', 'run']);
const RUN_THRESHOLD = 3.6;
const UP = new THREE.Vector3(0, 1, 0);

/**
 * 依戰鬥狀態選擇片段。一次性動作的播放時間直接取自模擬狀態的時間，
 * 不自行計時，因此暫停、命中停頓與低 FPS 都不會讓動畫與判定脫節。
 */
export class AnimationController {
  #legYaw = 0;
  #quaternion = new THREE.Quaternion();
  #flow = new ClothFlow();
  #facing = null; // 上一幀臀部的朝向，供專屬動作計算轉身速度
  /** 混合器最後輸出的純動畫姿勢，不含之後加上的轉向與防穿模修正 */
  #pose = [];

  constructor(model, character) {
    this.model = model;
    this.character = character;
    this.mixer = new THREE.AnimationMixer(model.group);
    this.actions = {};
    const clips = createClips([...character.weapon.attacks, character.weapon.heavy, character.weapon.dash, ...character.skills.list.map((s) => (s.slot === 'ultimate' ? { ...s, ultimatePose: getLook(character.config.id).ultimate[3] } : s))], character.dodge);
    // 專屬動作：同名片段直接取代，時間仍由攻擊定義決定
    const own = new Map(model.createClips?.(character, CLIP_SPEED).map((clip) => [clip.name, clip]));
    for (const clip of clips.map((c) => own.get(c.name) ?? c)) {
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
    this.#pose = Object.values(model.bones).map((bone) => ({ bone, quaternion: bone.quaternion.clone(), position: bone.position.clone() }));
  }

  /** @returns {{name:string, time?:number, rate?:number, fade:number}} */
  #select() {
    const { state, attack, velocity } = this.character;
    switch (state.current) {
      case C.ATTACKING:
      case C.CASTING:
        return { name: attack.def.id, time: attack.elapsed, fade: 30 };
      case C.DODGING:
        return { name: 'dodge', time: state.time, fade: 35 };
      case C.HIT:
        return { name: `hit_${this.character.reaction}`, time: state.time, fade: 45 };
      case C.STUNNED:
        return { name: 'stunned', time: this.#dazed(state.time), fade: 30 };
      case C.DEFEATED:
        return { name: 'defeated', time: state.time, fade: 20 };
      default:
        return this.#selectGrounded(Math.hypot(velocity.x, velocity.z));
    }
  }

  /** 失衡比動畫長（Boss）時，中間的暈眩重複播放，最後才站穩 */
  #dazed(time) {
    const extra = this.character.poiseRule.staggerDuration - POISE.staggerDuration;
    if (extra <= 0 || time < DAZE.from) return time;
    if (time > DAZE.to + extra) return time - extra;
    return DAZE.from + ((time - DAZE.from) % (DAZE.to - DAZE.from));
  }

  #selectGrounded(speed) {
    if (speed > 0.4) {
      const name = speed > RUN_THRESHOLD ? 'run' : 'walk';
      return { name, rate: speed / CLIP_SPEED[name], fade: 12 };
    }
    return { name: 'idle', rate: 1, fade: 11 };
  }

  update(dt) {
    const choice = this.#select();
    const heading = this.#localHeading();
    this.current = choice.name;

    const active = this.actions[choice.name];
    if (choice.time !== undefined) {
      active.paused = false;
      active.timeScale = 0;
      active.time = clamp(choice.time, 0, active.getClip().duration);
    } else active.timeScale = choice.rate * (heading.backwards ? -1 : 1);

    this.#blend(choice.name, damp(choice.fade, dt));
    this.#restorePose();
    this.mixer.update(dt);
    this.#savePose();
    this.#turnLegs(heading.yaw, dt);
    this.#swayCloth(dt);
  }

  /**
   * AnimationMixer 在數值與上一幀相同時不會寫入骨骼。若不先還原，
   * 上一幀加上的轉向與修正會留在骨骼上，並一幀一幀疊加，頭與上半身就會越來越歪。
   */
  #restorePose() {
    for (const { bone, quaternion, position } of this.#pose) {
      bone.quaternion.copy(quaternion);
      bone.position.copy(position);
    }
  }

  #savePose() {
    for (const { bone, quaternion, position } of this.#pose) {
      quaternion.copy(bone.quaternion);
      position.copy(bone.position);
    }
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
    // 不取最短方向：target 介於 ±π，直接趨近才會一律經過正面。
    // 若繞過背後，角度會累積成一整圈，而上半身只抵銷 85%，頭就會永遠歪著
    this.#legYaw += (target - this.#legYaw) * damp(16, dt);
    if (Math.abs(this.#legYaw) < 1e-3) return;
    const { hips, spine } = this.model.bones;
    hips.quaternion.premultiply(this.#quaternion.setFromAxisAngle(UP, this.#legYaw));
    // 閃避時整個身體順著方向，移動時只轉下半身
    const counter = this.character.state.is(C.DODGING) ? 0.35 : 0.85;
    spine.quaternion.premultiply(this.#quaternion.setFromAxisAngle(UP, -this.#legYaw * counter));
  }

  /** 馬尾、衣襬與飄帶：依角色自身方向的速度往後飄 */
  #swayCloth(dt) {
    const { velocity, forward } = this.character;
    const motion = {
      along: velocity.x * forward.x + velocity.z * forward.z,
      across: velocity.x * forward.z - velocity.z * forward.x,
      up: velocity.y,
    };
    let fling = 0;
    if (this.model.sway && dt > 0) {
      const spin = this.#spin(dt);
      this.model.sway.update(dt, { ...motion, spin });
      fling = Math.min(0.5, Math.abs(spin) * 0.03); // 轉身越快，衣襬甩得越開
      motion.across += clamp(spin * 0.3, -6, 6);
      motion.along += Math.min(3, Math.abs(spin) * 0.22);
    }
    this.#flow.update(dt, motion);
    const b = this.model.bones;
    applyFlow(this.#flow, [b.pony1, b.pony2], { offset: 0.6 });
    applyFlow(this.#flow, [b.tailL, b.tailL2, b.tailL3], { splay: 0.05 + fling });
    applyFlow(this.#flow, [b.tailR, b.tailR2, b.tailR3], { splay: -0.05 - fling, offset: 0.9 });
    for (const { bones, ...options } of this.model.flow) applyFlow(this.#flow, bones.map((name) => b[name]), options);
  }

  /** 臀部這一幀繞垂直軸轉得多快（弧度／秒），包含動作本身的轉身 */
  #spin(dt) {
    const q = this.model.bones.hips.quaternion;
    const facing = Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.x * q.x + q.y * q.y));
    const rate = this.#facing === null ? 0 : wrapAngle(facing - this.#facing) / dt;
    this.#facing = facing;
    return clamp(rate, -26, 26);
  }

  /** 閃避時身體傾斜的方向（供外層套用） */
  get dodgeLean() {
    const { state } = this.character;
    return state.is(C.DODGING) ? Math.sin(clamp(state.time / this.character.dodge.duration, 0, 1) * Math.PI) * 0.22 : 0;
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model.group);
  }
}
