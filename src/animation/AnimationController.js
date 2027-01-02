import * as THREE from 'three';
import { POISE } from '../config/balanceConfig.js';
import { COMBAT_STATE as C } from '../combat/CombatState.js';
import { clamp, damp, wrapAngle, yawOf } from '../core/math.js';
import { getLook } from '../effects/skillLooks.js';
import { CLIP_SPEED, createClips } from './animationClips.js';
import { ClothFlow, applyFlow } from './ClothFlow.js';
import { createEntrance } from './entrances.js';
import { SWING } from '../weapons/weaponDefinitions.js';
import { Footwork } from './Footwork.js';
import { Settle } from './Settle.js';

const DAZE = { from: 0.22, to: 0.8 }; // 失衡動畫中，暈眩重複的那一段
const LOOPING = new Set(['idle', 'walk', 'run']);
/** 專屬動作切換時，舊姿勢多久完全讓給新姿勢（秒）。都短於前搖，打到人的時候已經是完整的新動作 */
const SETTLE_TIME = { [C.ATTACKING]: 0.12, [C.CASTING]: 0.14, [C.DODGING]: 0.09, [C.HIT]: 0.07, [C.STUNNED]: 0.12, [C.DEFEATED]: 0.15 };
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
  #dodgeTime = 0;
  #dodgeTurn = 0; // 閃避方向與最接近的四個正方向之間的差
  #lastTime = 0;
  #stepping = false; // 正在邊走邊出手
  #entrance = null; // 正在播的登場演出
  #part = 0; // 閃避時下襬往兩側分開的程度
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
    const extra = [...own.values()].filter((clip) => !clips.some((c) => c.name === clip.name)); // 原本沒有的片段，例如分方向的閃避
    for (const clip of [...clips.map((c) => own.get(c.name) ?? c), ...extra]) {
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
    this.footwork = model.steps ? new Footwork(model.bones, model.steps) : null;
    this.settle = own.size ? new Settle(Object.values(model.bones)) : null;
    this.#pose = Object.values(model.bones).map((bone) => ({ bone, quaternion: bone.quaternion.clone(), position: bone.position.clone(), scale: bone.scale.clone() }));
  }

  /** 播一次登場演出，播完接回待機。只用在展示角色的畫面；一旦角色開始行動就立刻讓開 */
  enter() {
    const entrance = createEntrance(this.character.weapon.id, this.model.createClips && this.character.config.appearance.design);
    const action = this.mixer.clipAction(entrance.clip);
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    action.setEffectiveWeight(0);
    this.actions.entrance = action;
    this.#entrance = { ...entrance, time: 0, next: 0 };
  }

  /** 登場演出中，整個人離站立點多遠（公尺）；沒有演出時為 null */
  get entranceOffset() {
    return this.#entrance?.offset(this.#entrance.time) ?? null;
  }

  /** 這一幀經過的落地或出招瞬間，回傳力道；沒有時為 0 */
  takeCue() {
    const e = this.#entrance;
    if (!e || e.next >= e.cues.length || e.time < e.cues[e.next][0]) return 0;
    return e.cues[e.next++][1];
  }

  #advanceEntrance(dt) {
    if (!this.#entrance) return;
    this.#entrance.time += Math.min(dt, 0.05); // 剛換角色的那一幀可能很久，不能讓它吃掉開頭
    if (this.#entrance.time < this.#entrance.duration && this.character.state.is(C.IDLE)) return;
    this.#entrance = null;
    this.actions.idle.time = 0; // 從待機的第一格接下去
  }

  /** @returns {{name:string, time?:number, rate?:number, fade:number}} */
  #select() {
    if (this.#entrance) return { name: 'entrance', time: this.#entrance.time, fade: 1e3 };
    const { state, attack, velocity } = this.character;
    switch (state.current) {
      case C.ATTACKING:
      case C.CASTING:
        if (attack.def.rush && attack.releases > 0) return this.#stab(attack);
        return { name: attack.def.id, time: attack.elapsed, fade: 30 };
      case C.DODGING:
        return { name: this.#dodgeClip(state.time), time: state.time, fade: 35 };
      case C.HIT:
        return { name: `hit_${this.character.reaction}`, time: this.character.bound > 0 ? Math.min(state.time, 0.12) : state.time, fade: 45 };
      case C.STUNNED:
        return { name: 'stunned', time: this.#dazed(state.time), fade: 30 };
      case C.DEFEATED:
        return { name: 'defeated', time: state.time, fade: 20 };
      default:
        return this.#selectGrounded(Math.hypot(velocity.x, velocity.z));
    }
  }

  /** 連刺大招：每一刺都播一次刺擊，瞬身離開後立刻收劍蓄勢，下一刺剛好刺到底 */
  #stab({ def, elapsed }) {
    const clip = this.character.weapon.attacks.find((a) => a.swing === SWING.THRUST) ?? this.character.weapon.attacks[0];
    const { interval, count } = def.waves;
    const wave = Math.min(count - 1, Math.floor((elapsed - def.windup) / interval + 1e-6));
    const since = elapsed - def.windup - wave * interval;
    const last = wave === count - 1;
    const own = last ? `${def.id}_end` : def.id.replace(/_u$/, '_stab'); // 專屬動作：每一刺一段，最後一刺接收尾
    const turn = `${own}${(wave % 3) + 1}`; // 有準備好幾種刺法時輪流用，才不會每一刺都一樣
    if (!last && this.actions[turn]) return { name: turn, time: since, fade: 60 };
    if (this.actions[own]) return { name: own, time: since, fade: 60 };
    const reach = clip.windup + clip.active * 0.6;
    const land = def.strike.delay; // 現身後多久刺到
    if (since < land) return { name: clip.id, time: clip.windup * 0.6 + (reach - clip.windup * 0.6) * (since / land), fade: 60 };
    if (since < def.rush.hold || last) return { name: clip.id, time: reach + (since - land) * (last ? 1 : 0.3), fade: 60 };
    return { name: clip.id, time: clip.windup * (0.35 + 0.65 * ((since - def.rush.hold) / (interval - def.rush.hold))), fade: 60 };
  }

  /** 閃避開始時決定往哪個方向，整段不再改變。沒有分方向動作的角色一律用原本的片段 */
  #dodgeClip(time) {
    if (!this.actions.dodge_back) return 'dodge';
    if (this.current.startsWith('dodge') && time >= this.#dodgeTime) {
      this.#dodgeTime = time;
      return this.current;
    }
    this.#dodgeTime = time;
    const { x, z } = this.character.dodgeDirection;
    const angle = wrapAngle(yawOf(x, z) - this.character.yaw);
    const side = Math.abs(angle) < Math.PI / 4 ? 0 : Math.abs(angle) > Math.PI * 0.75 ? 2 : 1;
    this.#dodgeTurn = side === 0 ? angle : side === 2 ? wrapAngle(angle + Math.PI) : angle - Math.sign(angle) * (Math.PI / 2);
    return ['dodge', angle > 0 ? 'dodge_left' : 'dodge_right', 'dodge_back'][side];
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
    this.#advanceEntrance(dt);
    const choice = this.#select();
    const heading = this.#localHeading();
    // 換動作，或同一個動作從頭再來（連續受擊）
    const changed = choice.name !== this.current || (choice.time !== undefined && choice.time < this.#lastTime - 1e-4);
    this.#lastTime = choice.time ?? 0;
    this.current = choice.name;

    const active = this.actions[choice.name];
    if (choice.time !== undefined) {
      active.paused = false;
      active.timeScale = 0;
      active.time = clamp(choice.time, 0, active.getClip().duration);
    } else {
      if (changed && this.footwork && this.#stepping) active.time = this.footwork.phase * active.getClip().duration; // 出手後繼續走，從同一步接下去
      active.timeScale = choice.rate * (heading.backwards ? -1 : 1);
    }

    this.#blend(choice.name, this.settle ? 1 : damp(choice.fade, dt));
    this.#restorePose();
    this.mixer.update(dt);
    this.#savePose();
    this.#walkWhileAttacking(dt, active);
    this.settle?.update(dt, changed && choice.name !== 'entrance' ? SETTLE_TIME[this.character.state.current] ?? 0.18 : 0);
    this.#turnLegs(heading.yaw, dt);
    this.#swayCloth(dt);
  }

  /** 攻擊中仍可移動的招式：上半身出手，雙腳照移動方向走 */
  #walkWhileAttacking(dt, active) {
    if (!this.footwork) return;
    const { velocity, yaw, attack, state } = this.character;
    this.#stepping = false;
    if (state.is(C.ATTACKING, C.CASTING) && attack?.def.moveScale) {
      const speed = Math.hypot(velocity.x, velocity.z);
      this.#stepping = speed > 0.4;
      this.footwork.update(dt, speed, wrapAngle(yawOf(velocity.x, velocity.z) - yaw));
    } else if (this.current === 'walk' || this.current === 'run') this.footwork.follow(active.time / active.getClip().duration);
    else this.footwork.rest();
  }

  /**
   * AnimationMixer 在數值與上一幀相同時不會寫入骨骼。若不先還原，
   * 上一幀加上的轉向與修正會留在骨骼上，並一幀一幀疊加，頭與上半身就會越來越歪。
   */
  #restorePose() {
    for (const { bone, quaternion, position, scale } of this.#pose) {
      bone.quaternion.copy(quaternion);
      bone.position.copy(position);
      bone.scale.copy(scale);
    }
  }

  #savePose() {
    for (const { bone, quaternion, position, scale } of this.#pose) {
      quaternion.copy(bone.quaternion);
      position.copy(bone.position);
      scale.copy(bone.scale);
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
    if (this.actions.dodge_back && state.is(C.DODGING)) return { yaw: this.#dodgeTurn, backwards: false };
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
    const counter = this.character.state.is(C.DODGING) && !this.actions.dodge_back ? 0.35 : 0.85;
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
      this.#part += ((this.current.startsWith('dodge') ? 1 : this.#stepping ? 0.55 : 0) - this.#part) * damp(this.current.startsWith('dodge') ? 40 : 8, dt);
      fling = Math.max(fling, this.#part * (this.current === 'dodge' ? 0 : this.current === 'dodge_back' ? 0.16 : 0.42)); // 側跳時腿張得很開，下襬跟著往兩側分
      motion.across = clamp(motion.across, -2.5, 2.5) + clamp(spin * 0.3, -6, 6); // 側向閃避的速度很高，不限制的話下襬會被推進腿裡
      motion.along += Math.min(3, Math.abs(spin) * 0.22);
    }
    if (this.#stepping) motion.along = Math.max(motion.along, 0); // 倒退射箭時風從背後來，會把後襬推進腿裡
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
    if (this.actions.dodge_back) return 0; // 分方向的閃避已經包含傾斜
    return state.is(C.DODGING) ? Math.sin(clamp(state.time / this.character.dodge.duration, 0, 1) * Math.PI) * 0.22 : 0;
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model.group);
  }
}
