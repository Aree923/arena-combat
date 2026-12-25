import { BattleSimulation } from '../src/combat/BattleSimulation.js';
import { createCharacterConfig } from '../src/characters/characterFactory.js';
import { TIME } from '../src/config/gameConfig.js';
import { AIController } from '../src/controllers/AIController.js';
import { DIFFICULTY } from '../src/ai/difficultyProfiles.js';
import { createRng } from '../src/core/math.js';
import { createCommand } from '../src/entities/Character.js';

/** 測試基準：屬性通用技能的火＋單手劍 */
const DEFAULT_CHOICE = { gender: 'female', element: 'fire', weapon: 'sword' };

/** 沒有完整指定性別、屬性與武器時，一律使用通用版本，測試不會隨角色完成度改變 */
const resolve = (c) => ({ generic: !(c.gender && c.element && c.weapon), ...DEFAULT_CHOICE, ...c });

export function createBattle(options = {}) {
  const { player = {}, enemy = {} } = options;
  return new BattleSimulation({
    playerConfig: createCharacterConfig(resolve(player)),
    enemyConfig: createCharacterConfig({ ...resolve(enemy), rival: true }),
  });
}

export function run(sim, seconds, onStep) {
  const steps = Math.round(seconds / TIME.step);
  for (let i = 0; i < steps; i++) {
    onStep?.(i);
    sim.step(TIME.step);
  }
}

export function setCommand(character, partial = {}) {
  Object.assign(character.command, createCommand(), partial);
}

/** 直接擺放角色（同步物理剛體） */
export function place(sim, character, x, z, yaw = character.yaw) {
  Object.assign(character.position, { x, z });
  character.yaw = yaw;
  sim.physics.syncCharacter(character.id, character.position);
  sim.physics.step();
}

export function addAI(sim, character, target, seed = 1, difficulty = 'normal') {
  const ai = new AIController({ character, target, profile: DIFFICULTY[difficulty], hazards: sim.combat.hazards, random: createRng(seed) });
  sim.controllers.push(ai);
  return ai;
}

export function fakeInput() {
  const queue = new Set();
  const held = new Set();
  return {
    x: 0,
    y: 0,
    press: (a) => queue.add(a),
    axis() {
      return { x: this.x, y: this.y };
    },
    consume: (a) => queue.delete(a),
    held,
    isHeld: (a) => held.has(a),
  };
}
