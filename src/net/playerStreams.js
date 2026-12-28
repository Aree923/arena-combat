import { LockOnSystem } from '../combat/LockOnSystem.js';
import { COMBAT_STATE as C } from '../combat/CombatState.js';
import { PlayerController } from '../controllers/PlayerController.js';
import { createInput } from './protocol.js';

/** 把一份份操作紀錄轉成 PlayerController 看得懂的輸入來源，介面和 InputController 相同 */
class StreamInput {
  #pressed = new Set();
  #now = createInput();

  feed(input) {
    this.#now = input;
    for (const action of input.pressed) this.#pressed.add(action);
  }

  axis() {
    return { x: this.#now.x, y: this.#now.y };
  }

  consume(action) {
    return this.#pressed.delete(action);
  }

  isHeld(action) {
    return action === 'attack' && this.#now.hold;
  }

  get yaw() {
    return this.#now.yaw;
  }
}

/** 讓一名角色由操作紀錄控制 */
export function attachPlayer(simulation, character, foe) {
  const input = new StreamInput();
  const lockOn = new LockOnSystem(character, () => [foe]);
  lockOn.acquireNearest();
  simulation.controllers.push(new PlayerController({ character, input, lockOn, getCameraYaw: () => input.yaw }));
  return { input, lockOn };
}

/**
 * 讓模擬中的兩名角色都由操作紀錄控制。伺服器與雙方瀏覽器都用這一份，
 * 相同的紀錄會得到相同的戰鬥；用的是單人模式同一個 PlayerController，所以操作規則也相同。
 */
export function attachStreams(simulation) {
  const { player, enemy } = simulation;
  const streams = [[player, enemy], [enemy, player]].map(([character, foe]) => attachPlayer(simulation, character, foe));
  return {
    lockOns: streams.map((s) => s.lockOn),
    feed: (inputs) => streams.forEach((s, i) => s.input.feed(inputs[i])),
  };
}

const TOLERANCE = 1e-3;

/**
 * 以伺服器的權威狀態校正畫面端。數值相同（一般情況）就完全不動；
 * 不同瀏覽器的數學函式最後幾位可能不同，累積出差異時才會拉回來。
 * @returns {number} 修正了幾個數值
 */
export function applyState(simulation, character, { values, state }) {
  const [x, y, z, yaw, vx, vz, hp, poise, energy, resource] = values;
  let fixed = 0;
  const fix = (object, key, value) => {
    if (Math.abs(object[key] - value) <= TOLERANCE) return;
    object[key] = value;
    fixed += 1;
  };
  const moved = fixed;
  fix(character.position, 'x', x);
  fix(character.position, 'y', y);
  fix(character.position, 'z', z);
  if (fixed > moved) simulation.physics.syncCharacter(character.id, character.position);
  fix(character, 'yaw', yaw);
  fix(character.velocity, 'x', vx);
  fix(character.velocity, 'z', vz);
  if (character.isAlive && hp > 0) fix(character, 'hp', hp);
  fix(character, 'poise', poise);
  fix(character.skills, 'energy', energy);
  fix(character.resource, 'value', resource);
  // 只有一邊還在受擊或出招時，讓畫面端回到伺服器的狀態；攻擊本身由操作紀錄重現
  const idle = [C.IDLE, C.MOVING];
  if (character.isAlive && idle.includes(state) && !idle.includes(character.state.current)) {
    character.attack = null;
    character.state.change(C.IDLE);
    fixed += 1;
  } else if (character.isAlive && (state === C.HIT || state === C.STUNNED) && character.state.current !== state) {
    character.attack = null;
    character.state.change(state);
    fixed += 1;
  }
  return fixed;
}
