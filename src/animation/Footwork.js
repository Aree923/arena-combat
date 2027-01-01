import * as THREE from 'three';
import { clamp, damp, wrapAngle } from '../core/math.js';
import { stride } from './gait.js';
import { HIPS_HEIGHT, solveLegs } from './reachRig.js';

/**
 * 邊移動邊出手：上半身照攻擊動作，雙腳換成朝移動方向走的步伐。
 * 瞄準方向不變（胸口以上的世界方向與原本的攻擊動作完全相同），只改臀部以下。只影響畫面。
 */
const LEGS = ['thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const TWIST = 1; // 臀部最多與胸口差多少（弧度），再多腰會擰在一起
const SPREAD = 0.09; // 腳步與臀部不同方向時，兩腳左右多分開的距離，才不會互相絆到
const SWING = 14; // 改變移動方向時，步伐轉過去的快慢
const UP = new THREE.Vector3(0, 1, 0);
const yawOfTurn = (q) => Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.x * q.x + q.y * q.y));

export class Footwork {
  #bones;
  #steps;
  #weight = 0;
  #phase = 0;
  #axis = null; // 步伐所沿的直線方向（相對於角色朝向）
  #back = false; // 沿著這條線倒退走
  #q = new THREE.Quaternion();
  #hips = new THREE.Quaternion();
  #spine = new THREE.Quaternion();
  #chest = new THREE.Quaternion();
  #at = new THREE.Vector3();

  /** @param {{gait:object, period:number, speed:number, side:number, scale:number}} steps speed：播放速率 1 時的移動速度（公尺／秒）；side：瞄準時胸口的朝向，決定往哪些方向要倒退走；twist、spread、swing：可改寫檔案開頭的 TWIST、SPREAD、SWING；scale：模型的顯示倍率 */
  constructor(bones, { scale, ...steps }) {
    this.#bones = bones;
    this.#steps = { ...steps, ground: steps.speed / scale };
  }

  /** 走路動作播到哪裡（0～1），接著出手時從同一步繼續 */
  follow(phase) {
    this.#phase = phase;
    this.#weight = 1;
    this.#axis = null;
  }

  /** 沒有在走路、也沒有邊走邊出手 */
  rest() {
    this.#weight = 0;
    this.#axis = null;
  }

  get phase() { return ((this.#phase % 1) + 1) % 1; }

  /** 在攻擊動作寫入骨骼之後呼叫。@param {number} speed 移動速度 @param {number} heading 移動方向，相對於角色朝向 */
  update(dt, speed, heading) {
    const moving = speed > 0.4;
    this.#weight += ((moving ? 1 : 0) - this.#weight) * damp(moving ? 18 : 12, dt);
    if (this.#weight < 0.01) { this.rest(); return; }
    const { hips, spine, chest } = this.#bones;
    const { gait, period, twist = TWIST } = this.#steps;
    const facing = yawOfTurn(hips.quaternion);

    // 臀部轉向步伐的方向，但不能離胸口太遠；胸口的方向不變
    this.#spine.copy(hips.quaternion).multiply(spine.quaternion);
    this.#chest.copy(this.#spine).multiply(chest.quaternion);
    const { side } = this.#steps;
    if (moving) this.#aim(heading, side, dt);
    this.#axis ??= side;
    const front = side + wrapAngle(yawOfTurn(this.#chest) - side) * 0.5; // 收招時胸口會轉回正面，臀部只跟一半，腳步才不會跟著扭
    this.#phase += (dt * (speed / this.#steps.speed) * (this.#back ? -1 : 1)) / period;
    const yaw = front + clamp(wrapAngle(this.#axis - front), -twist, twist);
    const turn = wrapAngle(yaw - facing) * this.#weight;
    this.#hips.setFromAxisAngle(UP, turn).multiply(hips.quaternion);
    this.#spine.premultiply(this.#q.setFromAxisAngle(UP, turn * 0.45));

    const { footL, footR, up } = stride(this.phase, this.#steps.ground, period, gait);
    this.#at.copy(hips.position);
    this.#at.y += (Math.min(hips.position.y, HIPS_HEIGHT + gait.drop) - up * gait.sink - hips.position.y) * this.#weight;
    const goal = solveLegs({ footL: this.#place(footL, yaw, 1), footR: this.#place(footR, yaw, -1) }, this.#hips, this.#at);

    hips.position.copy(this.#at);
    hips.quaternion.copy(this.#hips);
    spine.quaternion.copy(this.#q.copy(this.#hips).invert()).multiply(this.#spine);
    chest.quaternion.copy(this.#q.copy(this.#spine).invert()).multiply(this.#chest);
    for (const name of LEGS) this.#bones[name].quaternion.slerp(goal[name], this.#weight);
  }

  /** 前進或倒退，選離胸口較近的那一種，臀部才轉得過去、兩腿不會交叉；方向改變時平順地轉過去 */
  #aim(heading, front, dt) {
    const gap = Math.abs(wrapAngle(heading - front));
    // 剛好橫著走時會在兩種走法之間搖擺，所以要明顯超過一半才換
    this.#back = this.#axis === null ? gap > Math.PI / 2 : gap > Math.PI / 2 + (this.#back ? -0.15 : 0.15);
    const goal = wrapAngle(heading + (this.#back ? Math.PI : 0));
    this.#axis = this.#axis === null ? goal : wrapAngle(this.#axis + wrapAngle(goal - this.#axis) * damp(this.#steps.swing ?? SWING, dt));
  }

  /** 把往前走的腳步轉到移動方向；腳尖介於臀部與移動方向之間 */
  #place([x, z, out, heel, lift], yaw, side) {
    const [s, c] = [Math.sin(this.#axis), Math.cos(this.#axis)];
    const { spread = SPREAD } = this.#steps;
    const gap = wrapAngle(this.#axis - yaw);
    const wide = side * (0.02 + spread * Math.abs(Math.sin(gap)));
    return [x * c + z * s + wide * Math.cos(yaw), -x * s + z * c - wide * Math.sin(yaw), yaw + gap * 0.5 + out, heel, lift];
  }
}
