import { CHARGE } from '../config/balanceConfig.js';

export const ATTACK_PHASE = Object.freeze({
  WINDUP: 'windup',
  ACTIVE: 'active',
  RECOVERY: 'recovery',
  DONE: 'done',
});

/** 一次攻擊的執行個體：保存進度與已命中目標，確保單段攻擊只結算一次。 */
export class AttackAction {
  constructor(definition, speed = 1) {
    this.def = definition;
    this.speed = speed;
    this.previous = 0;
    this.elapsed = 0;
    this.hitIds = new Set();
    this.evadedIds = new Set();
    /** 已打中的分身；和 hitIds 分開，「有沒有打中對手」才不會算到分身 */
    this.cloneIds = null;
    /** 連刺大招：已經瞬身離開幾次 */
    this.scatters = 0;
    /** 連刺大招：繞行方向，以及對手是否已被定住 */
    this.turn = 0;
    this.caught = false;
    /** 冰封大招：是否已結冰、是否已放出破冰的預告 */
    this.encased = false;
    this.cracked = false;
    /** 已放出的波數（投射物、打擊） */
    this.releases = 0;
    /** 多段命中目前的段次 */
    this.round = 0;
    /** 重攻擊蓄力：按住時停在前搖等待 */
    this.charging = !!definition.heavy;
    this.chargeTime = 0;
    /** 滿蓄力觸發的屬性爆發資料 */
    this.burst = null;
    /** 普攻追擊：剩餘可以多踏的距離，以及目前多出來的速度（由 CombatSystem 依目標位置決定） */
    this.pursuit = 0;
    this.surge = 0;
    /** 施放時消耗資源得到的傷害倍率 */
    this.power = 1;
  }

  get chargeRatio() {
    return Math.min(1, this.chargeTime / CHARGE.maxTime);
  }

  get duration() {
    const { windup, active, recovery } = this.def;
    return windup + active + recovery;
  }

  get phase() {
    const { windup, active } = this.def;
    if (this.elapsed < windup) return ATTACK_PHASE.WINDUP;
    if (this.elapsed < windup + active) return ATTACK_PHASE.ACTIVE;
    if (this.elapsed < this.duration) return ATTACK_PHASE.RECOVERY;
    return ATTACK_PHASE.DONE;
  }

  /** 多段命中：進入下一段時允許再次命中同一目標；回傳是否剛進入新的一段 */
  advanceRound() {
    const { multiHit, windup } = this.def;
    if (!multiHit) return false;
    const round = Math.min(multiHit.count - 1, Math.floor((this.elapsed - windup) / multiHit.interval + 1e-6));
    if (round <= this.round) return false;
    this.round = round;
    this.hitIds.clear();
    this.cloneIds = null;
    this.evadedIds.clear();
    return true;
  }

  /** 範圍技能第 round 段的半徑 */
  radiusAt(round) {
    return this.def.radius + round * (this.def.multiHit?.growth ?? 0);
  }

  /** 目前這一段的命中資料；最後一段之前套用 early 覆寫 */
  get currentHit() {
    const { multiHit, early } = this.def;
    return this.empower(multiHit && early && this.round < multiHit.count - 1 ? { ...this.def, ...early } : this.def);
  }

  /** 套用蓄力、屬性爆發與資源加成；沒有加成時回傳原資料 */
  empower(def) {
    const charge = this.chargeRatio;
    if (charge === 0 && !this.burst && this.power === 1) return def;
    const { multiplier = 1, poiseScale = 1, status = def.status } = this.burst ?? {};
    return {
      ...def,
      base: this.def,
      charge,
      power: (1 + CHARGE.damage * charge) * multiplier * this.power,
      multiplier: def.multiplier * (1 + CHARGE.damage * charge) * multiplier * this.power,
      poise: def.poise * (1 + CHARGE.poise * charge) * poiseScale,
      status,
      burst: this.burst?.name,
    };
  }

  /** 霸體：受擊不會中斷 */
  get hasArmor() {
    return !!this.def.armor && this.elapsed < this.def.windup + this.def.active;
  }

  /** 是否已進入可接續下一段的後搖時間 */
  get canChain() {
    const { windup, active, chainAfter } = this.def;
    return chainAfter !== null && this.elapsed >= windup + active + chainAfter;
  }

  /** @param {boolean} [holding] 是否仍按住重攻擊 */
  tick(dt, holding = false) {
    this.previous = this.elapsed;
    this.elapsed += dt * this.speed;
    if (!this.charging) return;
    const hold = this.def.windup * CHARGE.holdPoint;
    if (this.elapsed < hold) return;
    if (holding && this.chargeTime < CHARGE.maxTime) {
      this.elapsed = hold;
      this.chargeTime += dt;
    } else this.charging = false;
  }

  /** 刀鋒已掃過的比例，同時供判定與刀光使用 */
  get sweep() {
    return Math.min(1, Math.max(0, (this.elapsed - this.def.windup) / this.def.active));
  }

  /** 本次步進區間是否與有效判定時間重疊（不會因步長過大而跳過判定） */
  get isHitting() {
    const start = this.def.windup;
    const end = start + this.def.active;
    return this.elapsed > start && this.previous < end;
  }
}
