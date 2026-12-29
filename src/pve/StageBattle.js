import { createCharacterConfig } from '../characters/characterFactory.js';
import { BOSS_POISE } from '../config/balanceConfig.js';
import { TIME } from '../config/gameConfig.js';
import { AIController } from '../controllers/AIController.js';
import { createRng } from '../core/math.js';
import { attachPlayer } from '../net/playerStreams.js';
import { INPUT_BYTES, createInput, readInput, writeInput } from '../net/protocol.js';
import { Modifiers } from '../combat/Modifiers.js';
import { bossProfile } from './bossProfiles.js';
import { boostBossSkills, bossEffects } from './bossSkills.js';
import { stageEffects } from './stageEffects.js';
import { getStage, parseId } from './stages.js';

/**
 * 可以重現的 Boss 戰。玩家的瀏覽器與伺服器都用這一份：
 * 同樣的關卡、亂數種子與操作紀錄，會得到逐位元相同的戰鬥，
 * 所以伺服器只要重打一遍就能裁定勝負，不需要相信客戶端回報的結果。
 */
export const MAX_STEPS = 20 * 60 * 60; // 20 分鐘還沒分出勝負就停止記錄

/** @param {string} character 玩家的角色 */
export function stageFighters(stageId, character) {
  const boss = parseId(getStage(stageId).character);
  const mine = parseId(character);
  const same = (key) => boss[key] === mine[key];
  return {
    playerConfig: createCharacterConfig(mine),
    enemyConfig: createCharacterConfig({ ...boss, rival: true, mirror: same('element'), twin: ['gender', 'element', 'weapon'].every(same) }),
  };
}

export class StageBattle {
  /** @param {import('../combat/BattleSimulation.js').BattleSimulation} simulation 以 stageFighters() 建立 */
  constructor(simulation, { stageId, difficulty, seed }) {
    const { player, enemy } = simulation;
    this.simulation = simulation;
    const { buffs, debuffs } = stageEffects(stageId, difficulty);
    /** 玩家與 Boss 各自的加成；戰鬥結算時只看出手與受擊那一方自己的 */
    this.effects = { buffs, debuffs };
    new Modifiers(player, [...buffs, ...debuffs]);
    new Modifiers(enemy, bossEffects(stageId, difficulty));
    enemy.usePoise(BOSS_POISE);
    boostBossSkills(simulation, difficulty);
    this.stream = attachPlayer(simulation, player, enemy);
    this.ai = new AIController({ character: enemy, target: player, profile: bossProfile(getStage(stageId).character, difficulty), hazards: simulation.combat.hazards, random: createRng(seed) });
    simulation.controllers.push(this.ai);
    this.steps = 0;
  }

  get lockOn() {
    return this.stream.lockOn;
  }

  /** @param {DataView} view 一份操作；雙方都只使用編碼後的數值 */
  step(view, offset = 0) {
    this.stream.input.feed(readInput(view, offset));
    this.simulation.step(TIME.step);
    this.steps += 1;
  }
}

/** 把每一步的操作記下來，分批交給伺服器 */
export class StageRecorder {
  #bytes = new Uint8Array(INPUT_BYTES * 60 * 60);
  steps = 0;

  constructor(battle) {
    this.battle = battle;
  }

  step(input) {
    const at = this.steps * INPUT_BYTES;
    if (at + INPUT_BYTES > this.#bytes.length) {
      const larger = new Uint8Array(this.#bytes.length * 2);
      larger.set(this.#bytes);
      this.#bytes = larger;
    }
    const view = new DataView(this.#bytes.buffer);
    writeInput(view, at, input);
    this.battle.step(view, at);
    this.steps += 1;
  }

  /** 從第 from 步起的紀錄 */
  slice(from, limit = Infinity) {
    return this.#bytes.slice(from * INPUT_BYTES, Math.min(this.steps, from + limit) * INPUT_BYTES);
  }
}

const ACTIONS = ['attack', 'dodge', 'lock', 'skill1', 'skill2', 'ultimate'];
/** 從鍵盤、滑鼠或觸控取一份操作 */
export function sampleInput(input, yaw) {
  return { ...createInput(), ...input.axis(), yaw, pressed: new Set(ACTIONS.filter((a) => input.consume(a))), hold: input.isHeld('attack') };
}
