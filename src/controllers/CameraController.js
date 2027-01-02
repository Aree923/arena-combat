import * as THREE from 'three';
import { CAMERA } from '../config/gameConfig.js';
import { clamp, damp, horizontalDistance, lerp, wrapAngle, yawOf } from '../core/math.js';

/** 第三人稱鎖定鏡頭。鎖定時自動對準目標，滑鼠仍可暫時偏移並緩慢回正。 */
export class CameraController {
  #pivot = new THREE.Vector3();
  #look = new THREE.Vector3();
  #lockOffset = 0;
  #shoulder = 0;
  #shake = 0;
  #time = 0;
  #zoom = 0;
  #zoomGoal = 0;
  #zoomRate = 6;

  constructor(camera) {
    this.camera = camera;
    this.yaw = 0;
    this.pitch = CAMERA.defaultPitch;
  }

  /** 開場或重開時直接就位，不做平滑 */
  snap(player, target) {
    this.yaw = target ? yawOf(target.x - player.x, target.z - player.z) : 0;
    this.pitch = CAMERA.defaultPitch;
    this.#lockOffset = 0;
    this.#shake = 0;
    this.#zoom = this.#zoomGoal = 0;
    this.#applyZoom();
    this.#shoulder = target ? CAMERA.shoulder : 0;
    this.#pivot.copy(player);
    this.#place(this.#pivot);
  }

  /**
   * 大招鏡頭：amount 為正時拉近、為負時瞬間拉遠。只改視角寬度，不移動也不轉動鏡頭，因此不影響瞄準與操作。
   */
  punch(amount, rate = 6) {
    if (amount === this.#zoomGoal) return;
    this.#zoomGoal = amount;
    this.#zoomRate = rate;
  }

  shake(amount) {
    this.#shake = Math.max(this.#shake, amount);
  }

  /**
   * @param {{x:number,y:number}} look 本幀滑鼠位移（像素 × 靈敏度倍率）
   * @param {boolean} [steady] 有人正在連續瞬身：鏡頭不跟著轉，否則畫面會一直甩
   */
  update(dt, { player, target, look, steady = false }) {
    const dx = -look.x * CAMERA.sensitivity;
    this.pitch = clamp(this.pitch + look.y * CAMERA.sensitivity, CAMERA.minPitch, CAMERA.maxPitch);
    if (steady) this.yaw = wrapAngle(this.yaw + dx);
    else if (target) this.#followTarget(dt, player, target, dx);
    else {
      this.yaw = wrapAngle(this.yaw + dx);
      this.#lockOffset = 0;
    }
    this.#shoulder += ((target ? CAMERA.shoulder : 0) - this.#shoulder) * damp(5, dt);
    const follow = damp(CAMERA.positionDamping, dt);
    this.#pivot.x += (player.x - this.#pivot.x) * follow;
    this.#pivot.z += (player.z - this.#pivot.z) * follow;
    this.#time += dt;
    this.#shake *= 1 - damp(11, dt);
    this.#zoom += (this.#zoomGoal - this.#zoom) * damp(this.#zoomRate, dt);
    if (this.#zoomGoal < 0 && this.#zoom < this.#zoomGoal * 0.85) this.#zoomGoal = 0; // 拉遠只是一瞬間，隨即回復
    this.#applyZoom();
    this.#place(this.#pivot);
  }

  #followTarget(dt, player, target, dx) {
    this.#lockOffset = clamp(this.#lockOffset + dx, -CAMERA.maxLockOffset, CAMERA.maxLockOffset);
    this.#lockOffset *= 1 - damp(CAMERA.offsetReturn, dt);
    const distance = horizontalDistance(player, target);
    if (distance < 0.3) return;
    const desired = yawOf(target.x - player.x, target.z - player.z) + this.#lockOffset;
    // 貼身時方向變化劇烈，降低追蹤速度以免鏡頭甩動
    const rate = lerp(2.5, CAMERA.yawDamping, clamp((distance - 0.8) / 2, 0, 1));
    this.yaw = wrapAngle(this.yaw + wrapAngle(desired - this.yaw) * damp(rate, dt));
  }

  #applyZoom() {
    const fov = CAMERA.fov - this.#zoom;
    if (Math.abs(this.camera.fov - fov) < 0.01) return;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  #place(pivot) {
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const flat = Math.cos(this.pitch);
    const jitterX = Math.sin(this.#time * 71) * this.#shake;
    const jitterY = Math.cos(this.#time * 83) * this.#shake;
    const p = this.camera.position;
    p.set(
      pivot.x - sin * flat * CAMERA.distance - cos * (this.#shoulder + jitterX),
      pivot.y + CAMERA.height + Math.sin(this.pitch) * CAMERA.distance + jitterY,
      pivot.z - cos * flat * CAMERA.distance + sin * (this.#shoulder + jitterX),
    );
    this.#look.set(p.x + sin * flat, p.y - Math.sin(this.pitch), p.z + cos * flat);
    p.y = Math.max(p.y, CAMERA.minGroundClearance);
    this.camera.lookAt(this.#look);
  }
}
