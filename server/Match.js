import { BattleSimulation } from '../src/combat/BattleSimulation.js';
import { createCharacterConfig } from '../src/characters/characterFactory.js';
import { TIME } from '../src/config/gameConfig.js';
import { attachStreams } from '../src/net/playerStreams.js';
import { SYNC_EVERY, captureState, createInput, encodeEntry, encodeTicks, readInput } from '../src/net/protocol.js';

const MAX_CATCH_UP = 6; // 伺服器短暫卡頓後，一次最多補幾步
/** 編碼再解碼，伺服器用的數值才會和雙方瀏覽器收到的完全一樣 */
const quantize = (entry, i) => readInput(new DataView(entry.buffer), i * 5);

/**
 * 一場對戰的權威模擬。HP、傷害、冷卻、距離、死亡與勝負全部在這裡計算；
 * 客戶端只能提供操作，而且操作要通過和單人模式相同的規則才會生效。
 */
export class Match {
  #pending = 0;

  /** @param {{picks:string[], onTick:(message:Uint8Array)=>void, onEnd:(result:object)=>void}} options picks 為雙方的角色 id */
  constructor({ picks, onTick, onEnd }) {
    const [playerConfig, enemyConfig] = picks.map((id) => {
      const [element, weapon, gender] = id.split('_');
      return createCharacterConfig({ element, weapon, gender });
    });
    this.simulation = new BattleSimulation({ playerConfig, enemyConfig });
    this.streams = attachStreams(this.simulation);
    this.inputs = [createInput(), createInput()];
    this.onTick = onTick;
    this.onEnd = onEnd;
    this.tick = 0;
    this.history = [];
    this.running = false;
    this.ended = false;
    /** 開戰倒數剩幾秒；數完才走第一步 */
    this.countdown = 0;
  }

  /** 按鍵累積到下一步才消耗，兩步之間連續收到多份也不會漏掉 */
  setInput(side, input) {
    const now = this.inputs[side];
    for (const action of now.pressed) input.pressed.add(action);
    this.inputs[side] = input;
  }

  /** 斷線時放開所有按鍵 */
  releaseInput(side) {
    this.inputs[side] = createInput();
  }

  advance(seconds) {
    if (!this.running || this.ended) return;
    if (this.countdown > 0) {
      this.countdown -= seconds;
      for (const input of this.inputs) input.pressed = new Set(); // 倒數時按的不算
      return;
    }
    this.#pending = Math.min(this.#pending + seconds, TIME.step * MAX_CATCH_UP);
    while (this.#pending >= TIME.step && !this.ended) {
      this.#pending -= TIME.step;
      this.#step();
    }
  }

  #step() {
    const { simulation, tick } = this;
    const raw = encodeEntry(tick % SYNC_EVERY === 0 ? 1 : tick, this.inputs);
    const inputs = [quantize(raw, 0), quantize(raw, 1)];
    for (const input of this.inputs) input.pressed = new Set();
    this.streams.feed(inputs);
    simulation.step(TIME.step);
    const states = tick % SYNC_EVERY === 0 ? simulation.characters.map(captureState) : null;
    const entry = encodeEntry(tick, inputs, states);
    this.history.push(entry);
    this.tick += 1;
    if (simulation.outcome) {
      this.ended = true;
      const [a, b] = simulation.characters.map((c) => c.isAlive);
      this.onEnd({ tick, winner: a === b ? null : a ? 0 : 1, reason: 'ko' }); // 先告知結果，再送出最後一步
    }
    this.onTick(encodeTicks(tick, [entry]));
  }

  /** 重新連線用：從第一步到目前的完整紀錄 */
  replay() {
    return encodeTicks(0, this.history);
  }

  dispose() {
    this.ended = true;
    this.running = false;
    this.simulation.dispose();
  }
}
