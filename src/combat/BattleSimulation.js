import { DODGE, HIT_REACTIONS } from '../config/balanceConfig.js';
import { ARENA } from '../config/gameConfig.js';
import { EventBus } from '../core/EventBus.js';
import { Character } from '../entities/Character.js';
import { separateCharacters } from '../physics/CollisionManager.js';
import { PhysicsWorld } from '../physics/PhysicsWorld.js';
import { PassiveSystem } from '../characters/passives.js';
import { CombatSystem } from './CombatSystem.js';

export const OUTCOME = Object.freeze({ VICTORY: 'victory', DEFEAT: 'defeat' });

/**
 * 一場戰鬥的完整模擬，不依賴 DOM 與 Three.js：
 * 可在 Node 中測試，未來也可直接作為伺服器權威模擬使用。
 */
export class BattleSimulation {
  /** @param {{playerConfig:object, enemyConfig:object}} options */
  constructor({ playerConfig, enemyConfig }) {
    this.events = new EventBus();
    this.physics = new PhysicsWorld();
    this.combat = new CombatSystem(this.events);
    this.player = new Character({ id: 'player', config: playerConfig, spawn: ARENA.spawns.player, events: this.events });
    this.enemy = new Character({ id: 'enemy', config: enemyConfig, spawn: ARENA.spawns.enemy, events: this.events });
    this.characters = [this.player, this.enemy];
    for (const c of this.characters) this.physics.addCharacter(c.id, c.position);
    this.physics.step(); // 建立查詢結構

    /** @type {{update:(dt:number)=>void}[]} */
    this.controllers = [];
    this.elapsed = 0;
    this.hitStop = 0;
    this.outcome = null;
    this.report = { damageDealt: 0, damageTaken: 0, hits: 0, evades: 0, perfectBlocks: 0 };
    this.#listen();
    this.passives = new PassiveSystem(this.events, this.characters, this.combat.hazards);
  }

  #listen() {
    this.events.on('hit', ({ attacker, damage, attack }) => {
      this.hitStop = HIT_REACTIONS[attack.reaction].hitStop;
      if (attacker === this.player) {
        this.report.damageDealt += damage;
        this.report.hits += 1;
      } else this.report.damageTaken += damage;
    });
    this.events.on('blocked', ({ attacker, target, damage, perfect }) => {
      this.hitStop = perfect ? DODGE.evadePause : HIT_REACTIONS.flinch.hitStop;
      if (attacker === this.player) this.report.damageDealt += damage;
      else this.report.damageTaken += damage;
      if (perfect && target === this.player) this.report.perfectBlocks += 1;
    });
    this.events.on('tick', ({ attacker, damage }) => {
      if (attacker === this.player) this.report.damageDealt += damage;
      else this.report.damageTaken += damage;
    });
    this.events.on('battleEnded', () => this.combat.hazards.clear());
    this.events.on('evaded', ({ target }) => {
      this.hitStop = DODGE.evadePause;
      if (target === this.player) this.report.evades += 1;
    });
  }

  step(dt) {
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      for (const c of this.characters) {
        Object.assign(c.previousPosition, c.position);
        c.previousYaw = c.yaw;
      }
      return;
    }
    if (!this.outcome) this.elapsed += dt;
    for (const controller of this.controllers) controller.update(dt);
    for (const c of this.characters) c.update(dt);
    for (const c of this.characters) {
      const { x: vx, y, z: vz } = c.velocity;
      const x = vx + c.push.x;
      const z = vz + c.push.z;
      c.push.x = c.push.z = 0;
      c.applyGrounding(this.physics.moveCharacter(c.id, c.position, { x: x * dt, y: y * dt, z: z * dt }));
    }
    separateCharacters(this.player, this.enemy);
    for (const c of this.characters) this.physics.syncCharacter(c.id, c.position);
    this.physics.step();
    if (!this.outcome) {
      this.combat.update(dt, this.characters);
      this.passives.update(dt);
    }
    this.#checkOutcome();
  }

  #checkOutcome() {
    if (this.outcome) return;
    // 同歸於盡時判玩家落敗，避免出現沒有結果的對戰
    if (!this.player.isAlive) this.outcome = OUTCOME.DEFEAT;
    else if (!this.enemy.isAlive) this.outcome = OUTCOME.VICTORY;
    if (this.outcome) this.events.emit('battleEnded', { outcome: this.outcome });
  }

  dispose() {
    this.controllers.length = 0;
    this.events.clear();
    this.physics.dispose();
  }
}
