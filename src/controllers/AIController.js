import { AI_STATE as A, AIStateMachine } from '../ai/AIStateMachine.js';
import { AIDecisionSystem } from '../ai/AIDecisionSystem.js';
import { ThreatSensor } from '../ai/ThreatSensor.js';
import { createCommand } from '../entities/Character.js';
import { ATTACK_PHASE } from '../combat/AttackAction.js';
import { COMBAT_STATE as C } from '../combat/CombatState.js';
import * as exact from '../core/exactMath.js';
import { clamp, horizontalDistance, yawOf } from '../core/math.js';

const CHASE_THINK = 0.4; // 追擊時每隔多久考慮一次往前閃避
const CLONE_NEAR = 3; // 分身多近時值得先處理
const CROWDED = 3; // 遠程角色覺得被貼身的距離
const INTERCEPT = 0.45; // 追擊時預判對手移動多久之後的位置（秒）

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
    this.chaseTimer = 0;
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
    return this.decide.shouldRetreat(this.#outranged) ? A.RETREAT : A.MAINTAIN;
  }

  #createStates() {
    const { profile, character } = this;
    const { preferredRange: attackRange, keepDistance = profile.keepDistance, pursuit = 0 } = character.weapon;
    const strikeRange = attackRange + pursuit * 0.6; // 普攻會往前追一步，不必走到貼身才出手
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
          if (this.#breakAway(dt)) return A.DODGE;
          if (character.weapon.keepDistance) this.#kite();
          if (this.distance > strikeRange) {
            if (this.#rushIn(dt)) return A.DODGE;
            this.#close();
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
      [A.ATTACK]: {
        enter: () => {
          this.didAttack = false;
          this.comboSkill = undefined;
          this.comboGoal = this.decide.comboLength();
        },
        update: (dt) => {
          if (character.attack) {
            this.didAttack = true;
            if (this.#cancelIntoSkill()) return A.SKILL;
            if (this.#breakAway(dt)) return A.DODGE;
            if (character.weapon.keepDistance) this.#kite();
            // comboIndex 為下一段的索引；0 代表已打完最後一段
            const { comboIndex } = character;
            character.command.attack = comboIndex > 0 && comboIndex < this.comboGoal && this.distance < attackRange * 1.6 + pursuit * 0.6;
            return undefined;
          }
          if (this.didAttack) {
            this.didAttack = false;
            return this.#regroup();
          }
          if (this.distance > attackRange * 1.4 + pursuit * 0.6) return A.APPROACH;
          character.command.attack = true;
          return undefined;
        },
      },
      [A.MAINTAIN]: {
        enter: () => {
          this.timer = this.decide.between(profile.rest);
          this.chasing = this.random() < profile.pressure;
          this.strafeSign = this.random() < 0.5 ? -1 : 1;
        },
        update: (dt) => {
          const next = this.#seekAttack(dt);
          if (next) return next;
          if (this.chasing && this.#outranged) return A.APPROACH;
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
          if (this.distance < attackRange * 1.8 && this.random() < profile.punishChance) return A.ATTACK;
          return this.#outranged ? A.APPROACH : A.MAINTAIN;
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
    const sin = exact.sin(this.yaw);
    const cos = exact.cos(this.yaw);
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

    const { position } = this.#nearestClone() ?? target;
    this.distance = horizontalDistance(character.position, position);
    if (this.distance > 0.2) {
      this.yaw = yawOf(position.x - character.position.x, position.z - character.position.z);
    }
    character.command.faceYaw = this.yaw ?? character.yaw;
    if (this.sensor.update(dt) && character.canDodge) {
      this.#dodge();
      machine.change(A.DODGE);
    }
    this.decide.tick(dt);
    if (!character.command.dodge) {
      machine.update(dt);
      this.#leaveFire();
    }
  }

  /** 對手的分身貼到身邊、本體卻還在遠處時，先轉頭清掉最近的分身 */
  #nearestClone() {
    const { character, target } = this;
    if (character.weapon.keepDistance) return null; // 射擊會穿過分身，遠程角色照樣瞄準本體
    const reach = Math.min(character.weapon.preferredRange * 1.2, CLONE_NEAR);
    if (horizontalDistance(character.position, target.position) < reach + 1) return null;
    let near = null;
    let best = reach;
    for (const clone of this.sensor.hazards?.clones ?? []) {
      const gap = clone.owner === character ? Infinity : horizontalDistance(character.position, clone.position);
      if (gap < best) [near, best] = [clone, gap];
    }
    return near;
  }

  /** 近戰被遠程拉開：在對方的射程內、自己卻打不到。這時停在原地或後退都只是挨打 */
  get #outranged() {
    const { character, target } = this;
    return !character.weapon.keepDistance && !!target.weapon.keepDistance && this.distance > character.weapon.preferredRange * 1.4;
  }

  /** 追擊時往對手移動的前方走，繞著場邊跑的人才追得上 */
  #close() {
    if (!this.#outranged) { this.#move(1, 0); return; }
    const { character, target } = this;
    const lead = INTERCEPT * this.profile.pressure;
    const x = target.position.x + target.velocity.x * lead - character.position.x;
    const z = target.position.z + target.velocity.z * lead - character.position.z;
    const length = exact.hypot(x, z) || 1;
    character.command.moveX = x / length;
    character.command.moveZ = z / length;
  }

  /** 用閃避拉近距離。和玩家一樣要付出閃避冷卻，之後短時間內躲不掉攻擊 */
  #rushIn(dt) {
    this.chaseTimer -= dt;
    if (!this.#outranged || this.distance < this.character.weapon.preferredRange + 2.2 || this.chaseTimer > 0) return false;
    this.chaseTimer = CHASE_THINK;
    if (!this.character.canDodge || this.random() >= this.profile.chase) return false;
    this.#close();
    this.character.command.dodge = true;
    return true;
  }

  /** 遠程角色邊退邊打：太近就後退，同時橫向移動；射擊中的移動速度由招式決定 */
  #kite() {
    const { keepDistance } = this.character.weapon;
    const back = clamp((this.distance - keepDistance) / 2, -1, 0);
    this.#move(back, this.strafeSign * this.profile.strafeSpeed);
  }

  /** 遠程角色被近戰貼身時，主動閃開拉出距離 */
  #breakAway(dt) {
    const { character, target } = this;
    if (!character.weapon.keepDistance || target.weapon.keepDistance || this.distance > CROWDED) return false;
    this.chaseTimer -= dt;
    if (this.chaseTimer > 0) return false;
    this.chaseTimer = CHASE_THINK;
    if (!character.canDodge || this.random() >= this.profile.spacing) return false;
    this.#move(-1, this.strafeSign * 0.7);
    character.command.dodge = true;
    return true;
  }

  /** 往側面閃避並稍微後退；被遠程拉開時改往斜前方，一邊躲一邊逼近 */
  #dodge() {
    const side = this.random() < 0.5 ? -1 : 1;
    const chasing = this.#outranged && this.random() < this.profile.pressure;
    this.#move(chasing ? 1 : -0.35, chasing ? side * 0.6 : side);
    this.character.command.dodge = true;
  }

  /** 站在敵方火焰中時，走位改為離開火圈 */
  #leaveFire() {
    const zone = this.sensor.hostileZone();
    if (!zone || !this.character.canAct) return;
    const { position, command } = this.character;
    const dx = position.x - zone.position.x;
    const dz = position.z - zone.position.z;
    const length = exact.hypot(dx, dz) || 1;
    command.moveX = dx / length;
    command.moveZ = dz / length;
  }
}
