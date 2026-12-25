import { AI_STATE as A, AIStateMachine } from '../ai/AIStateMachine.js';
import { AIDecisionSystem } from '../ai/AIDecisionSystem.js';
import { ThreatSensor } from '../ai/ThreatSensor.js';
import { createCommand } from '../entities/Character.js';
import { ATTACK_PHASE } from '../combat/AttackAction.js';
import { COMBAT_STATE as C } from '../combat/CombatState.js';
import { clamp, horizontalDistance, yawOf } from '../core/math.js';

/**
 * 對戰 AI 的狀態流程：觀察 → 接近 → 出手或技能 → 走位／後撤；看見攻擊時嘗試閃避並反擊。
 * 要做什麼由 AIDecisionSystem 決定，威脅判斷由 ThreatSensor 負責。
 * 只能寫入 Character.command，因此與玩家受到完全相同的規則限制。
 */
export class AIController {
  constructor({ character, target, profile, hazards = null, random = Math.random }) {
    this.character = character;
    this.target = target;
    this.profile = profile;
    this.random = random;
    this.sensor = new ThreatSensor({ character, target, profile, hazards, random });
    this.decide = new AIDecisionSystem({ character, target, profile, random });
    this.skillSlot = null;
    this.strafeSign = 1;
    this.timer = 0;
    this.machine = new AIStateMachine(this.#createStates(), A.IDLE);
  }

  get state() {
    return this.machine.current;
  }

  /** 共用的進攻時機判斷：抓空檔優先，其次才是定期考慮技能 */
  #seekAttack(dt) {
    const opening = this.decide.considerOpening(dt, this.distance);
    if (opening === 'attack') return A.ATTACK;
    const slot = opening ?? this.decide.considerSkill(dt, this.distance);
    if (!slot) return undefined;
    this.skillSlot = slot;
    return A.SKILL;
  }

  /** 普通攻擊或重攻擊 */
  #chooseStrike() {
    this.chargeGoal = this.decide.considerHeavy();
    return this.chargeGoal === null ? A.ATTACK : A.HEAVY;
  }

  /** 攻擊或受擊告一段落後的去向 */
  #regroup() {
    return this.decide.shouldRetreat() ? A.RETREAT : A.MAINTAIN;
  }

  #createStates() {
    const { profile, character } = this;
    const { preferredRange: attackRange, keepDistance = profile.keepDistance } = character.weapon;
    return {
      [A.IDLE]: {
        update: () => (this.target.isAlive && this.machine.time >= profile.openingDelay ? A.APPROACH : undefined),
      },
      [A.APPROACH]: {
        enter: () => {
          this.timer = this.decide.between(profile.reaction);
        },
        update: (dt) => {
          const next = this.#seekAttack(dt);
          if (next) return next;
          if (this.distance > attackRange) {
            this.#move(1, 0);
            return undefined;
          }
          this.timer -= dt;
          return this.timer <= 0 ? this.#chooseStrike() : undefined;
        },
      },
      [A.HEAVY]: {
        enter: () => {
          this.didAttack = false;
          this.timer = this.chargeGoal;
        },
        update: (dt) => {
          if (character.attack) {
            this.didAttack = true;
            this.timer -= character.attack.chargeTime > 0 ? dt : 0;
            character.command.heavyHold = this.timer > 0;
            return undefined;
          }
          if (this.didAttack) return this.#regroup();
          if (this.distance > attackRange * 1.4) return A.APPROACH;
          character.command.heavy = true;
          character.command.heavyHold = this.timer > 0;
          return undefined;
        },
      },
      [A.GUARD]: {
        enter: () => {
          this.timer = 0.35 + this.random() * 0.25;
        },
        update: (dt) => {
          this.timer -= dt;
          const threatened = this.target.attack && this.target.attack.phase !== ATTACK_PHASE.RECOVERY;
          if (this.timer <= 0 && !threatened) return this.random() < profile.punishChance && this.distance < attackRange * 1.5 ? A.ATTACK : A.MAINTAIN;
          character.command.guard = true;
          return undefined;
        },
      },
      [A.ATTACK]: {
        enter: () => {
          this.didAttack = false;
          this.comboSkill = undefined;
          this.comboGoal = this.decide.comboLength();
        },
        update: () => {
          if (character.attack) {
            this.didAttack = true;
            if (this.#cancelIntoSkill()) return A.SKILL;
            // comboIndex 為下一段的索引；0 代表已打完最後一段
            const { comboIndex } = character;
            character.command.attack = comboIndex > 0 && comboIndex < this.comboGoal && this.distance < attackRange * 1.6;
            return undefined;
          }
          if (this.didAttack) {
            this.didAttack = false;
            return this.#regroup();
          }
          if (this.distance > attackRange * 1.4) return A.APPROACH;
          character.command.attack = true;
          return undefined;
        },
      },
      [A.MAINTAIN]: {
        enter: () => {
          this.timer = this.decide.between(profile.rest);
          this.strafeSign = this.random() < 0.5 ? -1 : 1;
        },
        update: (dt) => {
          const next = this.#seekAttack(dt);
          if (next) return next;
          const radial = clamp(this.distance - keepDistance, -1, 1);
          this.#move(radial * 0.8, this.strafeSign * profile.strafeSpeed);
          this.timer -= dt;
          return this.timer <= 0 ? A.APPROACH : undefined;
        },
      },
      [A.RETREAT]: {
        enter: () => {
          this.timer = 1.6;
          this.strafeSign = this.random() < 0.5 ? -1 : 1;
        },
        update: (dt) => {
          this.timer -= dt;
          this.#move(-1, this.strafeSign * 0.5);
          return this.timer <= 0 || this.distance > 7 ? A.MAINTAIN : undefined;
        },
      },
      [A.SKILL]: {
        enter: () => {
          this.didCast = false;
        },
        update: () => {
          if (character.attack?.def.slot) {
            this.didCast = true;
            return undefined;
          }
          if (this.didCast || !character.canCast(this.skillSlot)) return A.MAINTAIN;
          character.command[this.skillSlot] = true;
          return undefined;
        },
      },
      [A.DODGE]: {
        update: () => {
          if (character.state.is(C.DODGING)) return undefined;
          return this.distance < attackRange * 1.8 && this.random() < profile.punishChance ? A.ATTACK : A.MAINTAIN;
        },
      },
      [A.HIT]: {
        enter: () => {
          this.willEscape = this.random() < profile.escapeChance;
          this.timer = this.decide.between(profile.dodgeReaction);
        },
        // 被連續壓制時有機會搶在玩家下一劍之前反擊，讓無腦連打有風險
        update: () => {
          if (character.state.is(C.HIT)) {
            if (!this.willEscape || !character.canEscape || character.state.time < this.timer) return undefined;
            this.#dodge();
            return A.DODGE;
          }
          return this.random() < profile.counterChance ? A.ATTACK : this.#regroup();
        },
      },
      [A.STUNNED]: {
        update: () => (character.state.is(C.STUNNED) ? undefined : this.#regroup()),
      },
      [A.DEFEATED]: {},
    };
  }

  /** 連段命中後的取消接技；每次進攻只決定一次 */
  #cancelIntoSkill() {
    const { attack, comboIndex } = this.character;
    const landed = attack.hitIds.size > 0 && attack.phase === ATTACK_PHASE.RECOVERY;
    if (!landed || comboIndex !== this.comboGoal % this.character.weapon.attacks.length) return false;
    if (this.comboSkill === undefined) this.comboSkill = this.decide.comboSkill(this.distance);
    if (!this.comboSkill) return false;
    this.skillSlot = this.comboSkill;
    return true;
  }

  /** @param {number} radial 朝向目標為正 @param {number} side 繞行方向 */
  #move(radial, side) {
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    this.character.command.moveX = sin * radial + cos * side;
    this.character.command.moveZ = cos * radial - sin * side;
  }

  #clearCommand() {
    Object.assign(this.character.command, createCommand());
  }

  update(dt) {
    const { character, target, machine } = this;
    this.#clearCommand();
    if (!character.isAlive) {
      machine.change(A.DEFEATED);
      return;
    }
    if (!target.isAlive) {
      machine.change(A.IDLE);
      return;
    }
    if (character.state.is(C.HIT)) {
      machine.change(A.HIT);
    } else if (character.state.is(C.STUNNED)) machine.change(A.STUNNED);

    this.distance = horizontalDistance(character.position, target.position);
    if (this.distance > 0.2) {
      this.yaw = yawOf(target.position.x - character.position.x, target.position.z - character.position.z);
    }
    character.command.faceYaw = this.yaw ?? character.yaw;
    if (this.sensor.update(dt)) this.#react();
    this.decide.tick(dt);
    if (!character.command.dodge) {
      machine.update(dt);
      this.#leaveFire();
    }
  }

  /** 看見攻擊後的應對：防禦或閃避 */
  #react() {
    const { character, machine } = this;
    if (this.decide.prefersGuard()) {
      if (character.canAct) machine.change(A.GUARD);
    } else {
      this.#dodge();
      machine.change(A.DODGE);
    }
  }

  /** 往側面閃避，並稍微後退 */
  #dodge() {
    const side = this.random() < 0.5 ? -1 : 1;
    this.#move(-0.35, side);
    this.character.command.dodge = true;
  }

  /** 站在敵方火焰中時，走位改為離開火圈 */
  #leaveFire() {
    const zone = this.sensor.hostileZone();
    if (!zone || !this.character.canAct) return;
    const { position, command } = this.character;
    const dx = position.x - zone.position.x;
    const dz = position.z - zone.position.z;
    const length = Math.hypot(dx, dz) || 1;
    command.moveX = dx / length;
    command.moveZ = dz / length;
  }
}
