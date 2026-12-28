import { BattleSimulation } from '../../src/combat/BattleSimulation.js';
import { DIFFICULTY } from '../../src/ai/difficultyProfiles.js';
import { AIController } from '../../src/controllers/AIController.js';
import { createCommand } from '../../src/entities/Character.js';
import { createRng, yawOf } from '../../src/core/math.js';
import { createInput } from '../../src/net/protocol.js';
import { StageBattle, StageRecorder, stageFighters } from '../../src/pve/StageBattle.js';

/** 自動化程式扮演的玩家（不是真人）：用 AI 決定要做什麼，再換算成玩家能送出的操作 */
export function createBot(simulation, { seed = 7, profile = 'hard' } = {}) {
  const { player, enemy } = simulation;
  const ai = new AIController({ character: player, target: enemy, profile: { ...DIFFICULTY[profile], heavyChance: 0 }, hazards: simulation.combat.hazards, random: createRng(seed) });
  return () => {
    if (simulation.hitStop > 0) return createInput();
    ai.update(1 / 60);
    const c = { ...player.command };
    Object.assign(player.command, createCommand());
    const yaw = yawOf(enemy.position.x - player.position.x, enemy.position.z - player.position.z);
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    return { x: c.moveZ * sin - c.moveX * cos, y: c.moveX * sin + c.moveZ * cos, yaw, hold: false, pressed: new Set(['attack', 'dodge', 'skill1', 'skill2', 'ultimate'].filter((a) => c[a])) };
  };
}

/** 打完一場，回傳結果與操作紀錄 */
export function playStage({ stageId, difficulty = 'normal', character, seed = 1, bot, limit = 60 * 60 * 6, onStep }) {
  const simulation = new BattleSimulation(stageFighters(stageId, character));
  const recorder = new StageRecorder(new StageBattle(simulation, { stageId, difficulty, seed }));
  const next = (bot ?? createBot)(simulation);
  while (!simulation.outcome && recorder.steps < limit) {
    recorder.step(next());
    onStep?.(simulation);
  }
  const result = { outcome: simulation.outcome, steps: recorder.steps, hp: simulation.player.hp, bossHp: simulation.enemy.hp, bossMax: simulation.enemy.stats.maxHp, report: { ...simulation.report }, record: recorder.slice(0) };
  simulation.dispose();
  return result;
}
