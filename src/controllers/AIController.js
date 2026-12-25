import { AI_STATE as A, AIStateMachine } from '../ai/AIStateMachine.js';
import { COMBAT_STATE as C } from '../combat/CombatState.js';
import { clamp, horizontalDistance, lerp, yawOf } from '../core/math.js';

/**
 * 基本對戰 AI：觀察 → 接近 → 出手 → 走位 → 再接近。
 * 只能寫入 Character.command，因此與玩家受到完全相同的規則限制。
 */
export class AIController {
  constructor({ character, target, profile, random = Math.random }) {
    this.character = character;
    this.target = target;
    this.profile = profile;
    this.random = random;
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
          const radial = clamp(this.distance - profile.keepDistance, -1, 1);
          this.#move(radial * 0.8, this.strafeSign * profile.strafeSpeed);
          this.timer -= dt;
          return this.timer <= 0 ? A.APPROACH : undefined;
        },
      },
      [A.HIT]: {
        // 被連續壓制時有機會搶在玩家下一劍之前反擊，讓無腦連打有風險
        update: () => {
          if (character.state.is(C.HIT)) return undefined;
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
    Object.assign(this.character.command, {
      moveX: 0, moveZ: 0, faceYaw: null, attack: false, dodge: false, jump: false,
    });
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
    machine.update(dt);
  }
}
