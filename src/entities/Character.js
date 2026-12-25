import { DASH_ATTACK, DODGE, ESCAPE, GUARD, HIT_REACTIONS, MOVEMENT, POISE } from '../config/balanceConfig.js';
import { PHYSICS } from '../config/gameConfig.js';
import { BURSTS, BURST_COST } from '../elements/elementDefinitions.js';
import { ElementResource } from '../combat/ElementResource.js';
import { AttackAction, ATTACK_PHASE } from '../combat/AttackAction.js';
import { CooldownManager } from '../combat/CooldownManager.js';
import { COMBAT_STATE as C, CombatStateMachine } from '../combat/CombatState.js';
import { clamp, turnTowards, wrapAngle, yawOf } from '../core/math.js';
import { SKILL_SLOTS, SkillManager } from '../skills/SkillManager.js';
import { StatusEffects } from '../combat/StatusEffectSystem.js';
import { getWeapon } from '../weapons/weaponDefinitions.js';

/**
 * 控制器每步寫入的指令。玩家與 AI 使用完全相同的格式與規則。
 * heavy 為起手，heavyHold 為持續按住（蓄力）；guard 為按住防禦。
 */
export const createCommand = () => ({
  moveX: 0, moveZ: 0, faceYaw: null, attack: false, heavy: false, heavyHold: false, guard: false, dodge: false, skill1: false, ultimate: false,
});

/**
 * 戰鬥角色（純模擬，不含任何渲染程式）。
 * 只透過 command 接受操作；能不能執行一律由這裡判斷。
 */
export class Character {
  constructor({ id, config, spawn, events }) {
    this.id = id;
    this.config = config;
    this.weapon = getWeapon(config.weapon);
    this.stats = { ...config.stats, moveSpeed: config.stats.moveSpeed * this.weapon.moveSpeed };
    /** 外力位移（公尺/秒），每步由戰鬥系統寫入、移動後清除 */
    this.push = { x: 0, z: 0 };
    this.events = events;
    this.spawn = spawn;
    this.body = { radius: PHYSICS.capsuleRadius, height: PHYSICS.capsuleHeight };
    this.state = new CombatStateMachine();
    this.command = createCommand();
    this.position = { x: spawn.x, y: 0, z: spawn.z };
    this.previousPosition = { ...this.position };
    this.velocity = { x: 0, y: 0, z: 0 };
    this.yaw = spawn.yaw;
    this.previousYaw = spawn.yaw;
    this.grounded = true;
    this.hp = this.stats.maxHp;
    /** @type {AttackAction|null} */
    this.attack = null;
    this.cooldowns = new CooldownManager();
    this.skills = new SkillManager(config.skills, this.cooldowns);
    this.resource = new ElementResource();
    /** 閃避結束後可接衝刺攻擊的剩餘時間 */
    this.dashTimer = 0;
    this.status = new StatusEffects();
    this.counterTimer = 0;
    /** 下一次攻擊是連段的第幾段 */
    this.comboIndex = 0;
    this.comboTimer = 0;
    /** 目前的受擊反應名稱 */
    this.reaction = 'light';
    this.protection = 0;
    this.poise = POISE.max;
    this.poiseDelay = 0;
    this.dodgeDirection = { x: 0, z: 1 };
  }

  get isAlive() {
    return !this.state.is(C.DEFEATED);
  }

  get dodgeCooldown() {
    return this.cooldowns.remaining('dodge');
  }

  /** 被擊退或破防後的恢復保護（與閃避無敵分開計算） */
  get isProtected() {
    return this.protection > 0;
  }

  get isInvulnerable() {
    const t = this.state.time;
    return this.state.is(C.DODGING) && t >= DODGE.invulnerableFrom && t <= DODGE.invulnerableTo;
  }

  get forward() {
    return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) };
  }

  get canAct() {
    return this.grounded && this.state.is(C.IDLE, C.MOVING, C.GUARDING);
  }

  get isGuarding() {
    return this.state.is(C.GUARDING);
  }

  get isPerfectGuard() {
    return this.isGuarding && this.state.time <= GUARD.perfectWindow;
  }

  /** 是否擋得下來自 direction（攻擊行進方向）的攻擊 */
  guards(direction) {
    if (!this.isGuarding) return false;
    return Math.abs(wrapAngle(yawOf(-direction.x, -direction.z) - this.yaw)) <= GUARD.arc / 2;
  }

  /** 可以起手，或正處於可接續下一段的後搖 */
  get canAttack() {
    return this.canAct || (this.grounded && !!this.attack?.canChain);
  }

  /** 受擊中掙脫連段；使用獨立冷卻，不受一般閃避冷卻影響 */
  get canEscape() {
    return (
      this.grounded &&
      this.state.is(C.HIT) &&
      this.reaction !== 'knockback' &&
      this.state.time >= ESCAPE.delay &&
      this.cooldowns.isReady('escape')
    );
  }

  get canDodge() {
    if (this.canEscape) return true;
    const cancellable = this.state.is(C.ATTACKING, C.CASTING) && (this.attack?.phase === ATTACK_PHASE.RECOVERY || this.attack?.charging);
    return this.grounded && this.cooldowns.isReady('dodge') && (this.canAct || cancellable);
  }

  /** 技能可在待機時施放，也可取消普通攻擊的後搖 */
  canCast(slot) {
    const cancel = this.state.is(C.ATTACKING) && this.attack?.phase === ATTACK_PHASE.RECOVERY;
    return this.skills.isReady(slot) && (this.canAct || (this.grounded && cancel));
  }

  /** 每步更新：先處理指令，再推進狀態，最後計算期望速度。 */
  update(dt) {
    this.previousPosition.x = this.position.x;
    this.previousPosition.y = this.position.y;
    this.previousPosition.z = this.position.z;
    this.previousYaw = this.yaw;

    this.#tickTimers(dt);
    this.state.tick(dt);
    if (this.isAlive) this.#handleActions();
    this.#updateState(dt);
    this.#updateFacing(dt);
    this.#updateHorizontalVelocity(dt);
    this.velocity.y -= PHYSICS.gravity * dt;
  }

  #tickTimers(dt) {
    this.cooldowns.tick(dt);
    this.protection = Math.max(0, this.protection - dt);
    this.counterTimer = Math.max(0, this.counterTimer - dt);
    this.dashTimer = Math.max(0, this.dashTimer - dt);
    if (!this.attack) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.comboIndex = 0;
    }
    this.poiseDelay = Math.max(0, this.poiseDelay - dt);
    if (this.poiseDelay === 0 && !this.isGuarding) this.poise = Math.min(POISE.max, this.poise + POISE.regenPerSecond * dt);
  }

  #resetCombo() {
    this.comboIndex = 0;
    this.comboTimer = 0;
  }

  #handleActions() {
    const { command } = this;
    const slot = SKILL_SLOTS.findLast((s) => command[s] && this.canCast(s));
    if (command.dodge && this.canDodge) this.#startDodge();
    else if (slot) this.#startSkill(slot);
    else if (command.heavy && this.canAttack) this.#startHeavy();
    else if (command.attack && this.canAttack) this.#startAttack();
    else this.#updateGuard(command.guard);
  }

  #updateGuard(wants) {
    if (this.isGuarding && !wants) {
      this.cooldowns.start('guard', GUARD.cooldown);
      this.state.change(C.IDLE);
    } else if (wants && !this.isGuarding && this.cooldowns.isReady('guard')) {
      const free = this.canAct || (this.state.is(C.ATTACKING) && this.attack?.phase === ATTACK_PHASE.RECOVERY);
      if (!free || !this.state.change(C.GUARDING)) return;
      this.attack = null;
      this.#resetCombo();
      this.events.emit('guardRaised', { character: this });
    }
  }

  #startHeavy() {
    if (!this.state.change(C.ATTACKING)) return;
    this.#resetCombo();
    this.attack = new AttackAction(this.weapon.heavy, this.stats.attackSpeed);
    this.events.emit('attackStarted', { character: this, attack: this.attack });
  }

  /** 放開蓄力的瞬間：滿蓄力且資源足夠就觸發屬性爆發 */
  #releaseHeavy() {
    if (this.attack.chargeRatio < 1 || !this.resource.canSpend(BURST_COST)) return;
    this.resource.drain(BURST_COST);
    const burst = BURSTS[this.config.element];
    this.attack.burst = burst;
    for (const id of burst.buffs ?? []) this.status.apply(id, this);
    if (burst.refreshDodge) this.cooldowns.start('dodge', 0);
    this.events.emit('burst', { character: this, burst });
  }

  #startAttack() {
    if (!this.state.change(C.ATTACKING)) return;
    const { attacks, comboWindow, dash } = this.weapon;
    const isDash = this.dashTimer > 0;
    this.dashTimer = 0;
    this.attack = new AttackAction(isDash ? dash : attacks[this.comboIndex], this.stats.attackSpeed);
    // 衝刺攻擊視為連段的第一段
    this.comboIndex = isDash ? 1 : (this.comboIndex + 1) % attacks.length;
    this.comboTimer = comboWindow;
    this.events.emit('attackStarted', { character: this, attack: this.attack });
  }

  #startSkill(slot) {
    if (!this.state.change(C.CASTING)) return;
    this.#resetCombo();
    this.attack = new AttackAction(this.skills.spend(slot));
    const { spend } = this.attack.def;
    if (spend) {
      this.attack.spentRatio = this.resource.drain(spend.max) / spend.max;
      this.attack.power = 1 + (spend.damage ?? 0) * this.attack.spentRatio;
    }
    this.events.emit('skillStarted', { character: this, skill: this.attack.def });
  }

  #startDodge() {
    const escaping = this.canEscape;
    if (!this.state.change(C.DODGING)) return;
    if (escaping) {
      this.cooldowns.start('escape', ESCAPE.cooldown);
      this.events.emit('escaped', { character: this });
    }
    this.attack = null;
    this.#resetCombo();
    const { moveX, moveZ } = this.command;
    const length = Math.hypot(moveX, moveZ);
    const forward = this.forward;
    // 沒有方向輸入時向後閃避
    this.dodgeDirection =
      length > 0.01 ? { x: moveX / length, z: moveZ / length } : { x: -forward.x, z: -forward.z };
    this.cooldowns.start('dodge', DODGE.cooldown);
    this.events.emit('dodged', { character: this });
  }

  #updateState(dt) {
    const { state } = this;
    if (this.attack) {
      const wasCharging = this.attack.charging;
      const before = this.attack.chargeRatio;
      this.attack.tick(dt, this.command.heavyHold);
      if (before < 1 && this.attack.chargeRatio >= 1) this.events.emit('charged', { character: this });
      if (wasCharging && !this.attack.charging) this.#releaseHeavy();
      if (this.attack.phase === ATTACK_PHASE.DONE) {
        this.attack = null;
        state.change(C.IDLE);
      }
    } else if (state.is(C.DODGING) && state.time >= DODGE.duration) {
      this.dashTimer = DASH_ATTACK.window;
      state.change(C.IDLE);
    } else if (state.is(C.HIT) && state.time >= HIT_REACTIONS[this.reaction].duration) {
      this.protection = HIT_REACTIONS[this.reaction].protection;
      state.change(C.IDLE);
    } else if (state.is(C.STUNNED) && state.time >= POISE.staggerDuration) {
      this.protection = POISE.protection;
      state.change(C.IDLE);
    }

    if (state.is(C.IDLE, C.MOVING)) {
      const wantsMove = Math.hypot(this.command.moveX, this.command.moveZ) > 0.01;
      if (wantsMove && state.is(C.IDLE)) state.change(C.MOVING);
      else if (!wantsMove && state.is(C.MOVING)) state.change(C.IDLE);
    }
  }

  #updateFacing(dt) {
    const { state, command } = this;
    const steering =
      state.is(C.IDLE, C.MOVING, C.GUARDING) || (this.attack &&
        (this.attack.phase === ATTACK_PHASE.WINDUP ||
          (this.attack.def.steerActive && this.attack.phase === ATTACK_PHASE.ACTIVE)));
    if (!steering) return;
    let target = command.faceYaw;
    if (target === null && Math.hypot(command.moveX, command.moveZ) > 0.01) {
      target = yawOf(command.moveX, command.moveZ);
    }
    if (target !== null) this.yaw = turnTowards(this.yaw, target, MOVEMENT.turnSpeed * dt);
  }

  #updateHorizontalVelocity(dt) {
    const { state, velocity } = this;
    if (state.is(C.DODGING)) {
      // 線性減速，積分後的總位移等於 DODGE.distance
      const progress = clamp(state.time / DODGE.duration, 0, 1);
      const speed = ((2 * DODGE.distance) / DODGE.duration) * (1 - progress);
      velocity.x = this.dodgeDirection.x * speed;
      velocity.z = this.dodgeDirection.z * speed;
      return;
    }
    if (state.is(C.HIT, C.STUNNED, C.DEFEATED)) {
      const keep = Math.exp(-HIT_REACTIONS[this.reaction].damping * dt);
      velocity.x *= keep;
      velocity.z *= keep;
      return;
    }
    if (this.attack?.def.moveScale) {
      this.#accelerate(dt, this.attack.def.moveScale);
      return;
    }
    if (this.attack?.charging && this.attack.chargeTime > 0) {
      velocity.x = velocity.z = 0; // 蓄力等待時站定，避免持續往前滑
      return;
    }
    if (this.attack) {
      const { lunge, windup, active, dash = 0 } = this.attack.def;
      const { phase } = this.attack;
      let speed = 0;
      if (phase === ATTACK_PHASE.WINDUP) speed = (lunge / windup) * this.attack.speed;
      else if (phase === ATTACK_PHASE.ACTIVE) speed = (dash / active) * this.attack.speed;
      const forward = this.forward;
      velocity.x = forward.x * speed;
      velocity.z = forward.z * speed;
      return;
    }
    this.#accelerate(dt, this.isGuarding ? GUARD.moveScale : 1);
  }

  #accelerate(dt, factor) {
    const { command, velocity } = this;
    const length = Math.hypot(command.moveX, command.moveZ);
    const scale = length > 1 ? 1 / length : 1; // 斜向移動不會比較快
    const speed = this.stats.moveSpeed * this.status.speedScale * factor;
    const goalX = command.moveX * scale * speed;
    const goalZ = command.moveZ * scale * speed;
    const rate = length > 0.01 ? MOVEMENT.groundAccel : MOVEMENT.groundDecel;
    const dx = goalX - velocity.x;
    const dz = goalZ - velocity.z;
    const gap = Math.hypot(dx, dz);
    const change = Math.min(gap, rate * dt);
    if (gap > 1e-6) {
      velocity.x += (dx / gap) * change;
      velocity.z += (dz / gap) * change;
    }
  }

  /** 物理移動後的著地處理 */
  applyGrounding(grounded) {
    this.grounded = grounded;
    if (grounded && this.velocity.y < 0) this.velocity.y = 0;
  }

  /**
   * 只應由 CombatSystem 呼叫。
   * @returns {boolean} 這一擊是否造成破防
   */
  receiveHit({ damage, direction, knockback, reaction = 'light', poise = 0 }) {
    if (!this.isAlive) return false;
    this.hp = Math.max(0, this.hp - damage);
    if (this.hp > 0 && (this.attack?.hasArmor || (this.status.hasArmor && !this.state.is(C.HIT, C.STUNNED)))) return false; // 霸體：只受傷，不中斷
    // 擊退途中被追打只受傷：若重設反應，恢復保護會失效而形成無限連段
    if (this.hp > 0 && this.state.is(C.HIT) && this.reaction === 'knockback') return false;
    this.attack = null;
    this.#resetCombo();
    this.reaction = reaction;
    this.velocity.x = direction.x * knockback;
    this.velocity.z = direction.z * knockback;
    if (this.hp <= 0) {
      this.#die();
      return false;
    }
    if (this.state.is(C.STUNNED)) {
      // 硬直中不再累計削韌，也不會被輕攻擊提早解除；只有擊退能結束硬直
      if (reaction === 'knockback') this.state.change(C.HIT);
      return false;
    }
    this.poiseDelay = POISE.regenDelay;
    this.poise = Math.max(0, this.poise - poise);
    if (this.poise > 0) {
      this.state.change(C.HIT);
      return false;
    }
    this.poise = POISE.max;
    this.state.change(C.STUNNED);
    return true;
  }

  /**
   * 防禦成功：扣少量 HP，以韌性承受；韌性歸零則破防。
   * @returns {boolean} 是否破防
   */
  receiveBlock({ damage, direction, poise, perfect }) {
    if (perfect) return false;
    this.hp = Math.max(0, this.hp - damage);
    if (this.hp <= 0) {
      this.#die();
      return false;
    }
    this.velocity.x = direction.x * GUARD.pushback;
    this.velocity.z = direction.z * GUARD.pushback;
    this.poiseDelay = POISE.regenDelay;
    this.poise = Math.max(0, this.poise - poise * GUARD.poiseCost);
    if (this.poise > 0) return false;
    this.poise = POISE.max;
    this.reaction = 'heavy';
    this.state.change(C.STUNNED);
    return true;
  }

  /** @returns {number} 實際回復量 */
  heal(amount) {
    const before = this.hp;
    this.hp = Math.min(this.stats.maxHp, this.hp + amount);
    return this.hp - before;
  }

  /** 持續傷害：不影響動作，但可以致死 */
  receiveTick(damage) {
    this.hp = Math.max(0, this.hp - damage);
    if (this.hp <= 0) this.#die();
  }

  #die() {
    this.attack = null;
    this.status.clear();
    this.state.change(C.DEFEATED);
  }
}
