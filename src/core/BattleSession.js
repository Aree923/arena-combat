import { getDifficulty } from '../ai/difficultyProfiles.js';
import { BattleSimulation } from '../combat/BattleSimulation.js';
import { LockOnSystem } from '../combat/LockOnSystem.js';
import { FighterSpacing } from '../animation/BodyClearance.js';
import { AIController } from '../controllers/AIController.js';
import { PlayerController } from '../controllers/PlayerController.js';
import { InkClones } from '../effects/InkClones.js';
import { VFXManager } from '../effects/VFXManager.js';
import { CharacterView } from '../entities/CharacterView.js';

/** 目標倒地時自動改鎖定最近的另一名敵人；玩家自己解除鎖定則不會重新鎖上 */
export function createLockOn(owner, getCandidates) {
  let previous = null;
  const lockOn = new LockOnSystem(owner, getCandidates, (target) => {
    const fallen = !target && previous && !previous.isAlive;
    previous = target;
    if (fallen) lockOn.acquireNearest();
  });
  return lockOn;
}

/**
 * 一場戰鬥的組裝與生命週期：模擬、控制器、角色畫面與特效。
 * 重新開始＝dispose 後建立新的 session，因此不可能殘留上一場的狀態。
 */
export class BattleSession {
  /** @param {{side?:'player'|'enemy', difficulty?:string|object}} options difficulty 為練習難度，或 Boss 自己的設定；side 為畫面這一側操作的角色；真人對戰的第二位玩家是 enemy */
  constructor({ scene, input, camera, playerConfig, enemyConfig, difficulty, side = 'player' }) {
    this.difficulty = typeof difficulty === 'object' ? difficulty : getDifficulty(difficulty);
    this.simulation = new BattleSimulation({ playerConfig, enemyConfig, viewpoint: side });
    const { events, player, enemy } = this.simulation;
    [this.local, this.foe] = side === 'player' ? [player, enemy] : [enemy, player];
    /** 固定為 [自己, 對手] */
    this.views = [this.local, this.foe].map((c) => new CharacterView(c, scene));
    this.spacing = new FighterSpacing(...this.views);
    this.vfx = new VFXManager(scene, events, this.views, this.simulation.combat.hazards);
    this.inkClones = new InkClones(scene, this.simulation, this.views);
    /**
     * 場上所有角色，以 ID 辨識；HUD、鎖定與鏡頭都從這裡取得，不假設只有兩個人。
     * faction 以本機玩家的角度區分：self 自己、ally 隊友、enemy 敵人
     * @type {{id:string, faction:'self'|'ally'|'enemy', character:object, view:CharacterView}[]}
     */
    this.roster = this.views.map((view) => ({ id: view.character.id, faction: view.character === this.local ? 'self' : 'enemy', character: view.character, view }));
    this.lockOn = createLockOn(this.local, () => this.roster.filter((e) => e.faction === 'enemy').map((e) => e.character));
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

  /** 展示角色時的登場演出；只有畫面，不推進模擬 */
  introduce() {
    this.views[0].enter((power) => this.vfx.arrive(this.local, power));
  }

  viewOf(character) {
    return this.roster.find((e) => e.character === character)?.view ?? null;
  }

  updateViews(dt, alpha) {
    for (const view of this.views) view.update(dt, alpha);
    this.spacing.update(dt);
    this.inkClones.update(dt, alpha, this.cameraController?.camera);
  }

  dispose() {
    this.vfx.dispose();
    this.inkClones.dispose();
    for (const view of this.views) view.dispose();
    this.simulation.dispose();
  }
}
