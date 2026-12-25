import { AI_STATE as A, AIStateMachine } from '../ai/AIStateMachine.js';
import { ThreatSensor } from '../ai/ThreatSensor.js';
import { createCommand } from '../entities/Character.js';
import { COMBAT_STATE as C } from '../combat/CombatState.js';
import { clamp, horizontalDistance, lerp, yawOf } from '../core/math.js';

/**
 * 基本對戰 AI：觀察 → 接近 → 出手或技能 → 走位；看見攻擊時嘗試閃避並反擊。
 * 只能寫入 Character.command，因此與玩家受到完全相同的規則限制。
 */
export class AIController {
  constructor({ character, target, profile, hazards = null, random = Math.random }) {
    this.character = character;
    this.target = target;
    this.profile = profile;
    this.random = random;
    this.sensor = new ThreatSensor({ character, target, profile, hazards, random });
    this.skillTimer = profile.skillInterval;
    this.skillSlot = null;
    this.strafeSign = 1;
    this.timer = 0;
    this.machine = new AIStateMachine(this.#createStates(), A.IDLE);
  }

  get state() {
    return this.machine.current;
  }

  #between([lo, hi]) {
    return lerp(lo, hi, this.random());
  }

  #rollComboLength() {
    let roll = this.random();
    const index = this.profile.comboLength.findIndex((chance) => (roll -= chance) < 0);
    return index < 0 ? this.profile.comboLength.length : index + 1;
  }

  /** 依距離挑選合適的技能；不適合或沒準備好時回傳 null */
  #pickSkill() {
    const { skills } = this.character;
    const d = this.distance;
    if (skills.isReady('ultimate') && d > 2 && d < 9) return 'ultimate';
    if (skills.isReady('skill2') && d < 2.8) return 'skill2';
    if (skills.isReady('skill1') && d > 3 && d < 6) return 'skill1';
    return null;
  }

  /** 定期考慮施放技能，而不是一轉好就放 */
  #considerSkill(dt) {
    this.skillTimer -= dt;
    if (this.skillTimer > 0) return false;
    this.skillTimer = this.profile.skillInterval;
    this.skillSlot = this.#pickSkill();
    return this.skillSlot !== null && this.random() < this.profile.skillChance;
  }

  #createStates() {
    const { profile, character } = this;
    const attackRange = character.weapon.preferredRange;
    return {
      [A.IDLE]: {
        update: () => (this.target.isAlive && this.machine.time >= profile.openingDelay ? A.APPROACH : undefined),
      },
      [A.APPROACH]: {
        enter: () => {
          this.timer = this.#between(profile.reaction);
        },
        update: (dt) => {
          if (this.#considerSkill(dt)) return A.SKILL;
          if (this.distance > attackRange) {
            this.#move(1, 0);
            return undefined;
          }
          this.timer -= dt;
          return this.timer <= 0 ? A.ATTACK : undefined;
        },
      },
      [A.ATTACK]: {
        enter: () => {
          this.didAttack = false;
          this.comboGoal = this.#rollComboLength();
        },
        update: () => {
          if (character.attack) {
            this.didAttack = true;
            // comboIndex 為下一段的索引；0 代表已打完最後一段
            const { comboIndex } = character;
            character.command.attack = comboIndex > 0 && comboIndex < this.comboGoal && this.distance < attackRange * 1.6;
            return undefined;
          }
          if (this.didAttack) {
            this.didAttack = false;
            return A.MAINTAIN;
          }
          if (this.distance > attackRange * 1.4) return A.APPROACH;
          character.command.attack = true;
          return undefined;
        },
      },
      [A.MAINTAIN]: {
        enter: () => {
          this.timer = this.#between(profile.rest);
          this.strafeSign = this.random() < 0.5 ? -1 : 1;
        },
        update: (dt) => {
          if (this.#considerSkill(dt)) return A.SKILL;
          const radial = clamp(this.distance - profile.keepDistance, -1, 1);
          this.#move(radial * 0.8, this.strafeSign * profile.strafeSpeed);
          this.timer -= dt;
          return this.timer <= 0 ? A.APPROACH : undefined;
        },
      },
      [A.SKILL]: {
        enter: () => {
          this.didCast = false;
        },
        update: () => {
          if (character.attack) {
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
          this.timer = this.#between(profile.dodgeReaction);
        },
        // 被連續壓制時有機會搶在玩家下一劍之前反擊，讓無腦連打有風險
        update: () => {
          if (character.state.is(C.HIT)) {
            if (!this.willEscape || !character.canEscape || character.state.time < this.timer) return undefined;
            this.#dodge();
            return A.DODGE;
          }
          return this.random() < profile.counterChance ? A.ATTACK : A.MAINTAIN;
        },
      },
      [A.STUNNED]: {
        update: () => (character.state.is(C.STUNNED) ? undefined : A.MAINTAIN),
      },
      [A.DEFEATED]: {},
    };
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
    if (this.sensor.update(dt) && character.canDodge) {
      this.#dodge();
      machine.change(A.DODGE);
      return;
    }
    machine.update(dt);
    this.#leaveFire();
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
