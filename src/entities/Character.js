import { DASH_ATTACK, ESCAPE, HIT_REACTIONS, MOVEMENT, POISE, RESOLVE } from '../config/balanceConfig.js';
import { PHYSICS } from '../config/gameConfig.js';
import { BURSTS, BURST_COST } from '../elements/elementDefinitions.js';
import { ElementResource } from '../combat/ElementResource.js';
import { AttackAction, ATTACK_PHASE } from '../combat/AttackAction.js';
import { CooldownManager } from '../combat/CooldownManager.js';
import { COMBAT_STATE as C, CombatStateMachine } from '../combat/CombatState.js';
import { clamp, turnTowards, yawOf } from '../core/math.js';
import { SKILL_SLOTS, SkillManager } from '../skills/SkillManager.js';
import { StatusEffects } from '../combat/StatusEffectSystem.js';
import { getWeapon } from '../weapons/weaponDefinitions.js';
import { cos, exp, hypot, sin } from '../core/exactMath.js';

/**
 * 控制器每步寫入的指令。玩家與 AI 使用完全相同的格式與規則。
 * heavy 為起手，heavyHold 為持續按住（蓄力）。
 */
export const createCommand = () => ({
  moveX: 0, moveZ: 0, faceYaw: null, attack: false, heavy: false, heavyHold: false, dodge: false, skill1: false, skill2: false, ultimate: false,
});

/**
 * 戰鬥角色（純模擬，不含任何渲染程式）。
 * 只透過 command 接受操作；能不能執行一律由這裡判斷。
 */
export class Character {
  constructor({ id, config, spawn, events }) {
    this.id = id;
    this.config = config;
    // 角色可用自己的連段取代武器的標準連段
    const weapon = getWeapon(config.weapon);
    this.weapon = config.combo ? { ...weapon, attacks: config.combo } : weapon;
    this.dodge = config.dodge;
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
    this.reelTo = null; // 被拉往的位置，只在這次受擊期間有效
    this.yaw = spawn.yaw;
    this.previousYaw = spawn.yaw;
    this.grounded = true;
    this.hp = this.stats.maxHp;
    /** HP 不會低於此值。只有真人對戰的畫面端會設為 1：死亡一律等伺服器裁定 */
    this.hpFloor = 0;
    /** @type {AttackAction|null} */
    this.attack = null;
    this.cooldowns = new CooldownManager();
    this.skills = new SkillManager(config.skills, this.cooldowns);
    this.resource = new ElementResource();
    /** 閃避結束後可接衝刺攻擊的剩餘時間 */
    this.dashTimer = 0;
    this.status = new StatusEffects();
    this.counterTimer = 0;
    /** 被動給予的命中加成，每步由 PassiveSystem 更新 */
    this.bonus = { damage: 1, poise: 1 };
    /** 試煉的關卡加成（見 Modifiers）；其他模式一律是 null */
    this.modifiers = null;
    this.healScale = 1;
    /** 放出招式前改寫範圍；只有試煉的 Boss 技能強化會設定 */
    this.tune = null;
    /** 下一次攻擊是連段的第幾段 */
    this.comboIndex = 0;
    this.comboTimer = 0;
    /** 目前的受擊反應名稱 */
    this.reaction = 'light';
    this.protection = 0;
    /** 韌性規則；試煉的 Boss 會換成 BOSS_POISE */
    this.poiseRule = POISE;
    this.poise = POISE.max;
    this.poiseDelay = 0;
    /** 連續被控的時間，以及最近一次脫離後自由活動的時間（見 RESOLVE） */
    this.controlTime = 0;
    this.freeTime = 0;
    /** 被大招定在原地的剩餘秒數：不能行動、掙脫或移動，也不計入連續被控 */
    this.bound = 0;
    this.dodgeDirection = { x: 0, z: 1 };
  }

  get isAlive() {
    return !this.state.is(C.DEFEATED);
  }

  /** 換成另一套韌性規則，並補滿 */
  usePoise(rule) {
    this.poiseRule = rule;
    this.poise = rule.max;
  }

  get dodgeCooldown() {
    return this.cooldowns.remaining('dodge');
  }

  /** 被擊退或失衡後的恢復保護（與閃避無敵分開計算） */
  get isProtected() {
    return this.protection > 0;
  }

  get isInvulnerable() {
    const t = this.state.time;
    return this.state.is(C.DODGING) && t >= this.dodge.invulnerableFrom && t <= this.dodge.invulnerableTo;
  }

  /** 大招把自己冰封的期間：什麼都傷不到，直到破冰（見技能的 encase） */
  get isEncased() {
    const { attack } = this;
    return !!attack?.def.encase && attack.phase !== ATTACK_PHASE.RECOVERY && attack.phase !== ATTACK_PHASE.DONE;
  }

  get forward() {
    return { x: sin(this.yaw), z: cos(this.yaw) };
  }

  get canAct() {
    return this.grounded && this.state.is(C.IDLE, C.MOVING);
  }

  /** 可以起手，或正處於可接續下一段的後搖 */
  get canAttack() {
    return this.canAct || (this.grounded && !!this.attack?.canChain);
  }

  /** 可以開始重攻擊：除了一般起手時機，也可把普攻的前搖改成蓄力（長按左鍵） */
  get canCharge() {
    return this.canAttack || (this.grounded && this.state.is(C.ATTACKING) && !this.attack.def.heavy && this.attack.phase === ATTACK_PHASE.WINDUP);
  }

  /** 受擊中掙脫連段；使用獨立冷卻，不受一般閃避冷卻影響 */
  get canEscape() {
    return (
      this.grounded &&
      this.bound === 0 &&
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
    this.modifiers?.tick(dt);
    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.bound = Math.max(0, this.bound - dt);
    if (this.bound === 0) this.#trackControl(dt);
    if (!this.attack) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.comboIndex = 0;
    }
    this.poiseDelay = Math.max(0, this.poiseDelay - dt);
    if (this.poiseDelay === 0) this.poise = Math.min(this.poiseRule.max, this.poise + this.poiseRule.regenPerSecond * dt);
  }

  #trackControl(dt) {
    if (this.state.is(C.HIT, C.STUNNED)) {
      if (this.reaction !== 'knockback') this.controlTime += dt;
      this.freeTime = 0;
    } else {
      this.freeTime += dt;
      if (this.freeTime >= RESOLVE.gap) this.controlTime = 0;
    }
  }

  /** 被控太久：恢復行動，並在短時間內不受打斷 */
  #resolve() {
    this.controlTime = 0;
    this.status.apply('resolve', this);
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
    else if (command.heavy && this.canCharge) this.#startHeavy();
    else if (command.attack && this.canAttack) this.#startAttack();
  }

  #startHeavy() {
    if (!this.state.change(C.ATTACKING)) return;
    this.#resetCombo();
    this.attack = new AttackAction(this.weapon.heavy, this.stats.attackSpeed);
    this.events.emit('attackStarted', { character: this, attack: this.attack });
  }

  /** 放開蓄力的瞬間：滿蓄力且資源足夠就觸發屬性爆發 */
  #releaseHeavy() {
    this.events.emit('heavyReleased', { character: this });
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
    if (!isDash) this.attack.pursuit = this.weapon.pursuit ?? 0;
    // 衝刺攻擊視為連段的第一段
    this.comboIndex = isDash ? 1 : (this.comboIndex + 1) % attacks.length;
    this.comboTimer = comboWindow;
    this.events.emit('attackStarted', { character: this, attack: this.attack });
  }

  #startSkill(slot) {
    if (!this.state.change(C.CASTING)) return;
    this.#resetCombo();
    this.attack = new AttackAction(this.#encored(this.skills.spend(slot)));
    const { spend } = this.attack.def;
    if (spend) {
      this.attack.spentRatio = this.resource.drain(spend.max) / spend.max;
      this.attack.power = 1 + (spend.damage ?? 0) * this.attack.spentRatio;
    }
    this.events.emit('skillStarted', { character: this, skill: this.attack.def });
  }

  /** 依身上的層數追加波數：每一層多一波，實際扣層在每一波放出時（CombatSystem） */
  #encored(def) {
    if (!def.encore) return def;
    const { status, interval } = def.encore;
    const extra = this.status.stacks(status);
    return { ...def, waves: { count: 1 + extra, interval }, active: def.active + extra * interval };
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
    const length = hypot(moveX, moveZ);
    const forward = this.forward;
    // 沒有方向輸入時向後閃避
    this.dodgeDirection =
      length > 0.01 ? { x: moveX / length, z: moveZ / length } : { x: -forward.x, z: -forward.z };
    this.cooldowns.start('dodge', this.dodge.cooldown);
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
    } else if (state.is(C.DODGING) && state.time >= this.dodge.duration) {
      this.dashTimer = DASH_ATTACK.window;
      state.change(C.IDLE);
    } else if (this.bound === 0 && state.is(C.HIT) && state.time >= HIT_REACTIONS[this.reaction].duration) {
      this.protection = HIT_REACTIONS[this.reaction].protection;
      state.change(C.IDLE);
      if (this.controlTime >= RESOLVE.limit) this.#resolve();
    } else if (state.is(C.STUNNED) && state.time >= this.poiseRule.staggerDuration) {
      this.protection = this.poiseRule.protection;
      state.change(C.IDLE);
      if (this.controlTime >= RESOLVE.limit) this.#resolve();
    }

    if (state.is(C.IDLE, C.MOVING)) {
      const wantsMove = hypot(this.command.moveX, this.command.moveZ) > 0.01;
      if (wantsMove && state.is(C.IDLE)) state.change(C.MOVING);
      else if (!wantsMove && state.is(C.MOVING)) state.change(C.IDLE);
    }
  }

  #updateFacing(dt) {
    const { state, command } = this;
    const steering =
      state.is(C.IDLE, C.MOVING) || (this.attack &&
        (this.attack.phase === ATTACK_PHASE.WINDUP ||
          (this.attack.def.steerActive && this.attack.phase === ATTACK_PHASE.ACTIVE)));
    if (!steering) return;
    let target = command.faceYaw;
    if (target === null && hypot(command.moveX, command.moveZ) > 0.01) {
      target = yawOf(command.moveX, command.moveZ);
    }
    if (target !== null) this.yaw = turnTowards(this.yaw, target, MOVEMENT.turnSpeed * dt);
  }

  #updateHorizontalVelocity(dt) {
    const { state, velocity } = this;
    if (state.is(C.DODGING)) {
      // 線性減速，積分後的總位移等於 dodge.distance
      const progress = clamp(state.time / this.dodge.duration, 0, 1);
      const speed = ((2 * this.dodge.distance) / this.dodge.duration) * (1 - progress);
      velocity.x = this.dodgeDirection.x * speed;
      velocity.z = this.dodgeDirection.z * speed;
      return;
    }
    if (this.bound > 0) {
      velocity.x = velocity.z = 0;
      return;
    }
    if (state.is(C.HIT, C.STUNNED, C.DEFEATED)) {
      const keep = exp(-HIT_REACTIONS[this.reaction].damping * dt);
      if (this.reelTo && this.isAlive) { // 每一步都朝目的地修正，所以不論多遠都停在同一處
        velocity.x = ((this.reelTo.x - this.position.x) * (1 - keep)) / dt;
        velocity.z = ((this.reelTo.z - this.position.z) * (1 - keep)) / dt;
        return;
      }
      velocity.x *= keep;
      velocity.z *= keep;
      return;
    }
    this.reelTo = null;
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
      if (phase === ATTACK_PHASE.WINDUP) speed = (lunge / windup) * this.attack.speed + this.attack.surge;
      else if (phase === ATTACK_PHASE.ACTIVE) speed = (dash / active) * this.attack.speed;
      const forward = this.forward;
      velocity.x = forward.x * speed;
      velocity.z = forward.z * speed;
      return;
    }
    this.#accelerate(dt, 1);
  }

  #accelerate(dt, factor) {
    const { command, velocity } = this;
    const length = hypot(command.moveX, command.moveZ);
    const scale = length > 1 ? 1 / length : 1; // 斜向移動不會比較快
    const speed = this.stats.moveSpeed * this.status.speedScale * factor;
    const goalX = command.moveX * scale * speed;
    const goalZ = command.moveZ * scale * speed;
    const rate = length > 0.01 ? MOVEMENT.groundAccel : MOVEMENT.groundDecel;
    const dx = goalX - velocity.x;
    const dz = goalZ - velocity.z;
    const gap = hypot(dx, dz);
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
   * @returns {boolean} 這一擊是否造成失衡
   */
  receiveHit({ damage, direction, knockback, reaction = 'light', poise = 0, reelTo = null }) {
    if (!this.isAlive) return false;
    this.hp = Math.max(this.hpFloor, this.hp - damage);
    if (this.bound > 0 && this.hp > 0) return false; // 定住期間只受傷，反應等引爆時再算
    if (reaction === 'graze' && this.hp > 0) { // 分身的普攻：不打斷動作，韌性扣光才會失衡
      this.poiseDelay = this.poiseRule.regenDelay;
      const steady = this.poise > poise || this.attack?.hasArmor || this.status.has('resolve') || this.state.is(C.STUNNED);
      if (steady) {
        this.poise = Math.max(1, this.poise - poise);
        return false;
      }
    }
    if (this.hp > 0 && (this.attack?.hasArmor || this.status.has('resolve'))) return false; // 霸體與不屈：只受傷，不中斷
    // 快速連打會一直重設受擊，永遠等不到它結束，所以在挨打的當下也要檢查
    if (this.hp > 0 && this.state.is(C.HIT) && this.controlTime >= RESOLVE.limit) {
      this.state.change(C.IDLE);
      this.#resolve();
      return false;
    }
    // 普通射擊打不斷正在出的招，但韌性照扣，扣光一樣失衡
    if (reaction === 'flinch' && this.attack && this.hp > 0 && this.poise > poise) {
      this.poiseDelay = this.poiseRule.regenDelay;
      this.poise -= poise;
      return false;
    }
    // 擊退途中被追打只受傷：若重設反應，恢復保護會失效而形成無限連段
    if (this.hp > 0 && this.state.is(C.HIT) && this.reaction === 'knockback') return false;
    this.attack = null;
    this.#resetCombo();
    this.reaction = reaction === 'graze' ? 'light' : reaction;
    this.reelTo = reelTo;
    this.velocity.x = direction.x * knockback;
    this.velocity.z = direction.z * knockback;
    if (this.hp <= 0) {
      this.#die();
      return false;
    }
    if (this.state.is(C.STUNNED)) {
      // 硬直中不再累計削韌，也不會被輕攻擊提早解除；只有擊退能結束硬直
      if (reaction === 'knockback' && !this.poiseRule.steadfast) this.state.change(C.HIT);
      return false;
    }
    this.poiseDelay = this.poiseRule.regenDelay;
    this.poise = Math.max(0, this.poise - poise);
    if (this.poise > 0) {
      this.state.change(C.HIT);
      return false;
    }
    this.poise = this.poiseRule.max;
    this.state.change(C.STUNNED);
    return true;
  }

  /** 定在原地 seconds 秒，中斷任何動作，包括霸體、不屈與閃避 */
  bind(seconds) {
    if (!this.isAlive) return;
    this.attack = null;
    this.#resetCombo();
    this.reaction = 'light';
    this.reelTo = null;
    this.velocity.x = this.velocity.z = 0;
    this.state.change(C.HIT);
    this.bound = seconds;
  }

  /** @returns {number} 實際回復量 */
  heal(amount) {
    const before = this.hp;
    this.hp = Math.min(this.stats.maxHp, this.hp + amount * this.healScale);
    return this.hp - before;
  }

  /** 持續傷害：不影響動作，但可以致死 */
  receiveTick(damage) {
    this.hp = Math.max(this.hpFloor, this.hp - damage);
    if (this.hp <= 0) this.#die();
  }

  #die() {
    this.attack = null;
    this.bound = 0;
    this.status.clear();
    this.state.change(C.DEFEATED);
  }
}
