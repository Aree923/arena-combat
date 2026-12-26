import { TIME } from '../config/gameConfig.js';
import { clamp } from '../core/math.js';
import { applyState, attachStreams } from './playerStreams.js';
import { createInput } from './protocol.js';

const MIN_BUFFER = 1; // 至少留幾步緩衝
const MAX_BUFFER = 9;
const CALM_SECONDS = 4; // 這麼久沒有斷糧就試著減少緩衝，降低延遲
const FAST_FORWARD = 30; // 落後超過這麼多步（切換分頁、重新連線）就直接追上
const CATCH_UP_STEPS = 400; // 追趕時每幀最多幾步，避免畫面整個停住

/**
 * 依序重現伺服器送來的每一步。
 * 封包到達時間不平均，所以保留幾步緩衝，並微調播放速度讓緩衝維持在目標附近：
 * 不夠就慢一點、太多就快一點，畫面用前後兩步內插，看起來是連續的。
 */
export class OnlinePlayback {
  #queue = [];
  #pending = 0;
  #calm = 0;
  #starving = 0;

  /** @param {import('../combat/BattleSimulation.js').BattleSimulation} simulation */
  constructor(simulation) {
    this.simulation = simulation;
    this.streams = attachStreams(simulation);
    this.target = 2;
    this.tick = 0;
    /** 由權威狀態修正過的數值個數；同樣的瀏覽器引擎應該一直是 0 */
    this.corrections = 0;
    this.result = null;
    for (const c of simulation.characters) c.hpFloor = 1; // 死亡等伺服器裁定
  }

  /**
   * 重新連線時伺服器會從頭補上整場，已經有的略過。
   * @returns {boolean} 紀錄是否連續；中間有缺就不能播下去，必須重新同步
   */
  push(entries) {
    for (const entry of entries) {
      const expected = this.tick + this.#queue.length;
      if (entry.tick > expected) return false;
      if (entry.tick === expected) this.#queue.push(entry);
    }
    return true;
  }

  /** 伺服器裁定的結果；播放到那一步時才結束 */
  finish(result) {
    this.result = result;
  }

  get buffered() {
    return this.#queue.length;
  }

  /** 距離上次有資料可播過了多久（秒） */
  get starving() {
    return this.#starving;
  }

  get isCatchingUp() {
    return this.#queue.length > FAST_FORWARD;
  }

  #step() {
    const { simulation, result } = this;
    const entry = this.#queue.shift();
    const last = result?.reason === 'ko' && entry.tick === result.tick;
    if (last) for (const c of simulation.characters) c.hpFloor = 0;
    this.streams.feed(entry.inputs);
    simulation.step(TIME.step);
    this.tick = entry.tick + 1;
    if (entry.states) simulation.characters.forEach((c, i) => (this.corrections += applyState(simulation, c, entry.states[i])));
    if (last) this.#settle(result);
  }

  /** 最後一步之後雙方的生死必須和伺服器相同 */
  #settle({ outcome, you }) {
    this.simulation.characters.forEach((c, i) => {
      const dead = outcome === 'draw' || (outcome === 'defeat') === (i === you);
      if (dead && c.isAlive) c.receiveTick(c.hp);
    });
  }

  /** 勝負已分：不再有新的紀錄，放開所有操作讓倒地動作播完 */
  get isOver() {
    return !!this.result && (this.result.reason !== 'ko' || this.tick > this.result.tick);
  }

  /** @returns {number} 內插係數 0..1 */
  advance(dt) {
    if (this.isOver) {
      this.streams.feed([createInput(), createInput()]);
      this.#pending += dt;
      while (this.#pending >= TIME.step) {
        this.#pending -= TIME.step;
        this.simulation.step(TIME.step);
      }
      return this.#pending / TIME.step;
    }
    if (this.isCatchingUp) {
      for (let i = 0; i < CATCH_UP_STEPS && this.#queue.length > this.target; i++) this.#step();
      this.#pending = 0;
      return 1;
    }
    const drift = this.#queue.length - this.target;
    this.#pending += dt * (1 + clamp(drift * 0.04, -0.12, 0.3));
    while (this.#pending >= TIME.step && this.#queue.length > 0) {
      this.#pending -= TIME.step;
      this.#step();
    }
    if (this.#queue.length > 0 || this.#pending < TIME.step) {
      this.#starving = 0;
      this.#calm += dt;
      if (this.#calm > CALM_SECONDS && this.target > MIN_BUFFER) {
        this.target -= 1;
        this.#calm = 0;
      }
    } else {
      // 沒有資料可播：停在最後一步，不猜測對手的動作，並多留一點緩衝
      if (this.#starving === 0) this.target = Math.min(MAX_BUFFER, this.target + 1);
      this.#starving += dt;
      this.#calm = 0;
      this.#pending = TIME.step;
    }
    return clamp(this.#pending / TIME.step, 0, 1);
  }
}

const SEND_EVERY = 0.1; // 沒有變化時的重送間隔（秒）
const ACTIONS = ['attack', 'dodge', 'lock', 'skill1', 'skill2', 'ultimate'];

/** 把本機的輸入取樣成操作送出：有變化就送，最多每 1/60 秒一次 */
export class InputSampler {
  #last = null;
  #since = 0;
  #pressed = new Set();

  constructor(input, send) {
    this.input = input;
    this.send = send;
  }

  /** 立刻送出「全部放開」 */
  release() {
    this.#last = null;
    this.#pressed = new Set();
    this.send(createInput());
  }

  update(dt, cameraYaw) {
    const { input } = this;
    this.#since += dt;
    for (const action of ACTIONS) if (input.consume(action)) this.#pressed.add(action);
    if (this.#since < TIME.step * 0.9) return;
    const { x, y } = input.axis();
    const hold = input.isHeld('attack');
    const key = `${x.toFixed(2)}|${y.toFixed(2)}|${cameraYaw.toFixed(2)}|${hold}`;
    if (key === this.#last && this.#pressed.size === 0 && this.#since < SEND_EVERY) return;
    this.#last = key;
    this.#since = 0;
    this.send({ x, y, yaw: cameraYaw, pressed: this.#pressed, hold });
    this.#pressed = new Set();
  }
}
