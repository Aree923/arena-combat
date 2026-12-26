import { getDifficulty } from '../ai/difficultyProfiles.js';
import { BattleSimulation } from '../combat/BattleSimulation.js';
import { LockOnSystem } from '../combat/LockOnSystem.js';
import { FighterSpacing } from '../animation/BodyClearance.js';
import { AIController } from '../controllers/AIController.js';
import { PlayerController } from '../controllers/PlayerController.js';
import { VFXManager } from '../effects/VFXManager.js';
import { CharacterView } from '../entities/CharacterView.js';

/**
 * 一場戰鬥的組裝與生命週期：模擬、控制器、角色畫面與特效。
 * 重新開始＝dispose 後建立新的 session，因此不可能殘留上一場的狀態。
 */
export class BattleSession {
  /** @param {{side?:'player'|'enemy'}} options side 為畫面這一側操作的角色；真人對戰的第二位玩家是 enemy */
  constructor({ scene, input, camera, playerConfig, enemyConfig, difficulty, side = 'player' }) {
    this.difficulty = getDifficulty(difficulty);
    this.simulation = new BattleSimulation({ playerConfig, enemyConfig, viewpoint: side });
    const { events, player, enemy } = this.simulation;
    [this.local, this.foe] = side === 'player' ? [player, enemy] : [enemy, player];
    /** 固定為 [自己, 對手] */
    this.views = [this.local, this.foe].map((c) => new CharacterView(c, scene));
    this.spacing = new FighterSpacing(...this.views);
    this.vfx = new VFXManager(scene, events, this.views, this.simulation.combat.hazards);
    this.lockOn = new LockOnSystem(this.local, () => [this.foe]);
    this.input = input;
    this.cameraController = camera;
  }

  /** 啟動操作與 AI。啟動前角色只會待機（用於主選單背景）。 */
  start() {
    const { player, enemy } = this.simulation;
    this.simulation.controllers.push(
      new PlayerController({
        character: player,
        input: this.input,
        lockOn: this.lockOn,
        getCameraYaw: () => this.cameraController.yaw,
      }),
      (this.ai = new AIController({ character: enemy, target: player, profile: this.difficulty, hazards: this.simulation.combat.hazards })),
    );
    this.lockOn.acquireNearest();
  }

  updateViews(dt, alpha) {
    for (const view of this.views) view.update(dt, alpha);
    this.spacing.update(dt);
  }

  dispose() {
    this.vfx.dispose();
    for (const view of this.views) view.dispose();
    this.simulation.dispose();
  }
}
