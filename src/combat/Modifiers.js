/**
 * 戰鬥加成。預設沒有（character.modifiers 為 null），所以 AI 練習與真人對戰的計算完全不變；
 * 只有試煉會依關卡資料替角色掛上。玩家與 Boss 各有一份，互不影響。
 *
 * 效果是純資料：{ id, stat, value, element?, weapon?, attack?, … }
 *   damage       造成的傷害（element／weapon 不符就完全不生效；attack 為 normal、skill、ultimate）
 *   resisted     對手對這種武器的抗性：最後獨立相乘，不會被傷害增益抵銷
 *   taken        受到的傷害
 *   energy       大招充能        healing     回復量
 *   moveSpeed    移動速度        dodgeCooldown／skillCooldown   冷卻時間
 *   poiseTaken   受到的削韌
 *   evadeDamage  成功閃避後 duration 秒內的傷害
 *   milestoneHeal 對手 HP 每減少 every（比例）就回復一次，value 為自己最大 HP 的比例
 * value 是增減的比例，例如 0.2 為 +20%、-0.15 為 -15%。同一種加成先相加再相乘一次；同一個 id 只算一次。
 */
export const MODIFIER_STATS = Object.freeze(['damage', 'resisted', 'taken', 'energy', 'healing', 'moveSpeed', 'dodgeCooldown', 'skillCooldown', 'poiseTaken', 'evadeDamage', 'milestoneHeal']);

/** 攻擊類型：普攻與重攻擊同屬 normal；持續傷害沒有類型 */
export const attackType = (def) => (!def ? null : def.slot === 'ultimate' ? 'ultimate' : def.slot ? 'skill' : 'normal');

/** 這個效果對這名角色是否有作用 */
export const appliesTo = (effect, config) => (!effect.element || effect.element === config.element) && (!effect.weapon || effect.weapon === config.weapon);

export class Modifiers {
  #effects;
  #evade = 0;
  #reached = 0;

  /** @param {import('../entities/Character.js').Character} character @param {object[]} effects */
  constructor(character, effects) {
    this.character = character;
    const unique = new Map(effects.map((e) => [e.id, e]));
    for (const { stat } of unique.values()) if (!MODIFIER_STATS.includes(stat)) throw new Error(`Unknown modifier: ${stat}`);
    this.#effects = [...unique.values()].filter((e) => appliesTo(e, character.config));
    this.#install();
  }

  /** 實際生效的效果 */
  get active() {
    return this.#effects;
  }

  #of(stat) {
    return this.#effects.filter((e) => e.stat === stat);
  }

  #scale(stat, match = () => true) {
    return this.#of(stat).reduce((sum, e) => (match(e) ? sum + e.value : sum), 1);
  }

  /** 整場固定的部分，掛上時套用一次 */
  #install() {
    const { character } = this;
    character.modifiers = this;
    character.stats.moveSpeed *= this.#scale('moveSpeed');
    character.healScale = this.#scale('healing');
    character.skills.energyScale = this.#scale('energy');
    character.dodge = { ...character.dodge, cooldown: character.dodge.cooldown * this.#scale('dodgeCooldown') };
    const cooldown = this.#scale('skillCooldown');
    for (const [slot, def] of Object.entries(character.skills.skills)) if (def.cooldown) character.skills.skills[slot] = { ...def, cooldown: def.cooldown * cooldown };
    this.poiseTaken = this.#scale('poiseTaken');
    this.taken = this.#scale('taken');
  }

  /** 這一擊的傷害倍率。def 為 null 代表持續傷害 */
  damage(def) {
    const type = attackType(def);
    let scale = this.#scale('damage', (e) => !e.attack || e.attack === type);
    if (this.#evade > 0) scale += this.#scale('evadeDamage') - 1;
    return scale * this.#scale('resisted');
  }

  /** 由 CombatSystem 在成功閃避時呼叫 */
  evaded() {
    this.#evade = Math.max(0, ...this.#of('evadeDamage').map((e) => e.duration));
  }

  /** 由 CombatSystem 在造成傷害後呼叫。@returns {number} 實際回復量 */
  dealt(target) {
    let healed = 0;
    for (const { every, value } of this.#of('milestoneHeal')) {
      // 最後一段等於擊倒，不再回復
      const reached = Math.min(Math.round(1 / every) - 1, Math.floor((1 - target.hp / target.stats.maxHp) / every + 1e-9));
      if (reached <= this.#reached) continue;
      healed += this.character.heal(this.character.stats.maxHp * value * (reached - this.#reached));
      this.#reached = reached;
    }
    return healed;
  }

  tick(dt) {
    this.#evade = Math.max(0, this.#evade - dt);
  }
}
