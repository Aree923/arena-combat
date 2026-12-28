import { ATTACK_PHASE } from '../combat/AttackAction.js';
import { COMBAT_STATE as C } from '../combat/CombatState.js';
import { POISE } from '../config/balanceConfig.js';
import { HIT_KIND } from '../skills/skillDefinitions.js';
import { BURST_COST } from '../elements/elementDefinitions.js';
import { lerp } from '../core/math.js';

const RETREAT_COOLDOWN = 7;
const LOW_HP = 0.35;
const LOW_POISE = 0.35;
const CORNERED = 3.6; // 遠程角色覺得被貼近的距離
const MIN_OPENING = 0.2; // 空檔剩餘時間太短就不冒險

/** AI 的選擇：打幾段、放什麼技能、何時抓空檔、何時後撤。不直接操作角色。 */
export class AIDecisionSystem {
  #seenOpenings = new WeakSet();
  #opening = null;
  #skillTimer;
  #retreatCooldown = 0;

  constructor({ character, target, profile, random }) {
    Object.assign(this, { character, target, profile, random });
    this.#skillTimer = profile.skillInterval;
  }

  chance(probability) {
    return this.random() < probability;
  }

  between([lo, hi]) {
    return lerp(lo, hi, this.random());
  }

  tick(dt) {
    this.#retreatCooldown = Math.max(0, this.#retreatCooldown - dt);
  }

  comboLength() {
    let roll = this.random();
    const { comboLength } = this.profile;
    const index = comboLength.findIndex((chance) => (roll -= chance) < 0);
    const steps = index < 0 ? comboLength.length : index + 1;
    // 比例換算成該武器的段數（各武器段數不同）
    return Math.max(1, Math.round((this.character.weapon.attacks.length * steps) / comboLength.length));
  }

  get #targetIsVulnerable() {
    const { state, attack } = this.target;
    return state.is(C.STUNNED) || attack?.phase === ATTACK_PHASE.RECOVERY;
  }

  /** 依距離挑選合適的技能；不適合或沒準備好時回傳 null */
  pickSkill(distance) {
    const { skills } = this.character;
    const holdUltimate = this.profile.savesUltimate && !this.#targetIsVulnerable;
    const usable = (slot) => skills.isReady(slot) && this.#inRange(slot, distance);
    if (!holdUltimate && usable('ultimate')) return 'ultimate';
    const options = ['skill1', 'skill2'].filter((slot) => usable(slot) && this.#worthSpending(slot));
    return options.length ? options[Math.floor(this.random() * options.length)] : null;
  }

  /** 消耗型技能：懂得資源管理的 AI 會等資源累積過半 */
  #worthSpending(slot) {
    const { spend, wants } = this.character.skills.skills[slot];
    // 需要先疊層的技能：懂得資源管理的 AI 會等層數足夠
    if (wants && this.target.status.stacks(wants.status) < wants.stacks) return !this.chance(this.profile.resourceSense);
    if (!spend || this.character.resource.value >= spend.max * 0.5) return true;
    return !this.chance(this.profile.resourceSense);
  }

  /**
   * 是否改用重攻擊；回傳蓄力秒數，不用則為 null。
   * 對手失衡時來不及躲，最適合蓄滿。
   */
  considerHeavy() {
    const { target, profile, character } = this;
    const stunned = target.state.is(C.STUNNED);
    const chance = stunned ? 0.25 + profile.resourceSense * 0.5 : profile.heavyChance;
    if (!this.chance(chance)) return null;
    const wantsBurst = character.resource.canSpend(BURST_COST) && this.chance(profile.resourceSense);
    return stunned || wantsBurst ? 2 : this.between([0, 0.4]);
  }

  #inRange(slot, distance) {
    const [min, max] = this.character.skills.skills[slot].ai;
    return distance >= min && distance <= max;
  }

  /** 遠程角色被貼近時，優先用會往後退的技能拉開 */
  #backstep(distance) {
    if (!this.character.weapon.keepDistance || distance > CORNERED) return null;
    return ['skill1', 'skill2'].find((slot) => this.character.skills.skills[slot].dash < 0 && this.character.skills.isReady(slot)) ?? null;
  }

  /** 定期考慮施放技能，而不是一轉好就放 */
  considerSkill(dt, distance) {
    this.#skillTimer -= dt;
    if (this.#skillTimer > 0) return null;
    this.#skillTimer = this.profile.skillInterval;
    const away = this.#backstep(distance);
    if (away && this.chance(this.profile.escapeChance)) return away;
    const slot = this.pickSkill(distance);
    return slot && this.chance(this.profile.skillChance) ? slot : null;
  }

  /** 連段打中後要不要接技能 */
  comboSkill(distance) {
    const { skills } = this.character;
    if (this.profile.comboUltimate && skills.isReady('ultimate') && this.#inRange('ultimate', distance)) return 'ultimate';
    if (!this.chance(this.profile.comboSkillChance)) return null;
    const options = ['skill1', 'skill2'].filter((slot) => {
      const { kind, ai } = skills.skills[slot];
      if (!skills.isReady(slot) || kind === HIT_KIND.SELF) return false;
      // 連段後雙方貼近，突進與投射類不必顧慮最短距離
      return this.#inRange(slot, kind === HIT_KIND.AREA ? distance : Math.max(distance, ai[0]));
    });
    return options.length ? options[Math.floor(this.random() * options.length)] : null;
  }

  /**
   * 抓空檔：玩家進入後搖或原地蓄力時判斷一次，經過反應時間後才出手。
   * @returns {'attack'|'skill1'|'skill2'|null}
   */
  considerOpening(dt, distance) {
    const { attack } = this.target;
    const exposed = attack?.phase === ATTACK_PHASE.RECOVERY || (attack?.charging && attack.chargeTime > 0.12);
    if (exposed && !this.#seenOpenings.has(attack)) {
      this.#seenOpenings.add(attack);
      if (this.chance(this.profile.openingChance)) {
        this.#opening = { attack, delay: this.between(this.profile.openingReaction) };
      }
    }
    if (!this.#opening) return null;
    this.#opening.delay -= dt;
    if (this.#opening.delay > 0) return null;
    const { attack: seen } = this.#opening;
    this.#opening = null;
    if (seen !== attack || seen.duration - seen.elapsed < MIN_OPENING) return null;
    if (distance < this.character.weapon.preferredRange + 1.3) return 'attack';
    return ['skill1', 'skill2'].find((slot) => this.character.skills.isReady(slot) && this.#inRange(slot, distance)) ?? null;
  }

  /** 處於劣勢且沒有脫身可用時，拉開距離等韌性與冷卻回復 */
  shouldRetreat() {
    const { character, profile } = this;
    const weak = character.hp / character.stats.maxHp < LOW_HP || character.poise / POISE.max < LOW_POISE;
    if (!weak || this.#retreatCooldown > 0 || character.cooldowns.isReady('escape')) return false;
    if (!this.chance(profile.retreat)) return false;
    this.#retreatCooldown = RETREAT_COOLDOWN;
    return true;
  }
}
