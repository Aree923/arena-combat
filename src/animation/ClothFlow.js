const STEP = 1 / 60;
const HISTORY = 48;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** 飄動的手感。角度為弧度，速度為公尺／秒 */
export const FLOW = Object.freeze({
  lift: 0.115, // 每 1 m/s 往後揚起的角度
  maxLift: 0.95,
  minLift: -0.3, // 後退時衣襬會貼向腿部，超過就會穿過腿
  side: 0.07,
  stiffness: 120,
  damping: 13,
  lag: 0.075, // 每一節比上一節晚多少秒反應
  idleWave: 0.02,
  wave: 0.034, // 每 1 m/s 增加的波幅
  maxWave: 0.24,
  waveRate: 5.5,
  waveRatePerSpeed: 1.25,
  waveDelay: 1.15, // 相鄰兩節的相位差，波才會由根部傳向末端
});

/**
 * 衣襬、飄帶、長髮共用的飄動：依移動速度往後揚起，後面的骨節較晚反應，並有由根部傳向末端的波浪。
 * 固定以 60 Hz 推進，因此結果與畫面更新率無關。純運算，不依賴 Three.js。
 */
export class ClothFlow {
  #left = 0;
  #speed = 0;
  #phase = 0;
  #x = 0;
  #v = 0;
  #z = 0;
  #at = 0;
  #pastX = new Float32Array(HISTORY);
  #pastZ = new Float32Array(HISTORY);

  /** 以角色自身方向表示的速度：along 往前、across 往左、up 往上 */
  update(dt, { along = 0, across = 0, up = 0 } = {}) {
    this.#left = Math.min(this.#left + dt, 0.25);
    const goalX = clamp(along * FLOW.lift - up * 0.06, FLOW.minLift, FLOW.maxLift);
    const goalZ = clamp(across * FLOW.side, -0.4, 0.4);
    const speed = Math.hypot(along, across);
    while (this.#left >= STEP) {
      this.#left -= STEP;
      this.#speed += (speed - this.#speed) * 0.12;
      this.#phase += (FLOW.waveRate + this.#speed * FLOW.waveRatePerSpeed) * STEP;
      this.#v += ((goalX - this.#x) * FLOW.stiffness - this.#v * FLOW.damping) * STEP;
      this.#x += this.#v * STEP;
      this.#z += (goalZ - this.#z) * 0.14;
      this.#at = (this.#at + 1) % HISTORY;
      this.#pastX[this.#at] = this.#x;
      this.#pastZ[this.#at] = this.#z;
    }
  }

  get speed() { return this.#speed; }
  get phase() { return this.#phase; }

  /** 第 link 節相對於垂直方向的總角度 */
  #total(link, offset) {
    const back = (this.#at - Math.round((link * FLOW.lag) / STEP) + HISTORY * 4) % HISTORY;
    const amplitude = Math.min(FLOW.maxWave, FLOW.idleWave + this.#speed * FLOW.wave) * (0.35 + link * 0.5);
    const turn = this.#phase - link * FLOW.waveDelay + offset;
    return {
      x: Math.max(FLOW.minLift, this.#pastX[back] + Math.sin(turn) * amplitude),
      z: this.#pastZ[back] + Math.sin(turn * 0.83 + 1.7) * amplitude * 0.4,
    };
  }

  /**
   * 骨鏈中第 link 節的局部旋轉（相對於父骨節）
   * @param {number} link 由根部算起，從 0 開始
   * @param {number} [offset] 波浪相位，讓左右兩側不會完全同步
   */
  bend(link, offset = 0) {
    const own = this.#total(link, offset);
    if (link === 0) return own;
    const parent = this.#total(link - 1, offset);
    return { x: own.x - parent.x, z: own.z - parent.z };
  }
}

/** 將飄動套到骨鏈上；splay 為靜止時往外張開的角度，gain 為整體幅度 */
export function applyFlow(flow, bones, { offset = 0, splay = 0, gain = 1 } = {}) {
  bones.forEach((bone, link) => {
    const { x, z } = flow.bend(link, offset);
    bone.rotation.set(x * gain, 0, -z * gain + (link ? 0 : splay));
  });
}
