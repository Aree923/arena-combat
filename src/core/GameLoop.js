import { TIME } from '../config/gameConfig.js';

/**
 * 固定步長累加器。模擬永遠以 TIME.step 前進，渲染以 alpha 內插，
 * 因此移動速度、冷卻與攻擊判定不受 FPS 影響。
 */
export class FixedStepAccumulator {
  #pending = 0;

  constructor(step = TIME.step, maxFrame = TIME.maxFrame) {
    this.step = step;
    this.maxFrame = maxFrame;
  }

  /** @returns {number} 內插係數 0..1 */
  advance(delta, onStep) {
    this.#pending += Math.min(Math.max(delta, 0), this.maxFrame);
    while (this.#pending >= this.step - 1e-9) {
      onStep(this.step);
      this.#pending -= this.step;
    }
    return Math.max(0, this.#pending / this.step);
  }

  reset() {
    this.#pending = 0;
  }
}

/** requestAnimationFrame 迴圈，只負責提供 delta。 */
export class GameLoop {
  #handle = 0;
  #last = 0;

  constructor(onFrame) {
    this.onFrame = onFrame;
  }

  start() {
    if (this.#handle) return;
    this.#last = performance.now();
    const tick = (now) => {
      this.#handle = requestAnimationFrame(tick);
      const delta = Math.max(0, (now - this.#last) / 1000);
      this.#last = now;
      this.onFrame(delta);
    };
    this.#handle = requestAnimationFrame(tick);
  }

  stop() {
    cancelAnimationFrame(this.#handle);
    this.#handle = 0;
  }
}
