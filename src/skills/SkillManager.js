import { ENERGY } from '../config/balanceConfig.js';
import { SKILLS } from './skillDefinitions.js';

export const SKILL_SLOTS = Object.freeze(['skill1', 'skill2', 'ultimate']);

/** 技能的使用條件、冷卻與大招能量。玩家與 AI 各持有一份，規則相同。 */
export class SkillManager {
  /** @param {{skill1:string, skill2:string, ultimate:string}} skillIds */
  constructor(skillIds, cooldowns) {
    this.cooldowns = cooldowns;
    this.energy = 0;
    /** 充能倍率，只有試煉的加成會改變 */
    this.energyScale = 1;
    this.skills = Object.fromEntries(
      SKILL_SLOTS.map((slot) => {
        const def = SKILLS[skillIds[slot]];
        if (!def) throw new Error(`Unknown skill: ${skillIds[slot]}`);
        return [slot, def];
      }),
    );
  }

  get list() {
    return Object.values(this.skills);
  }

  remaining(slot) {
    return this.cooldowns.remaining(slot);
  }

  isReady(slot) {
    return this.cooldowns.isReady(slot) && this.energy >= (this.skills[slot].energyCost ?? 0);
  }

  /** 扣除能量並開始冷卻；施放後即使被打斷也不退還 */
  spend(slot) {
    if (!this.isReady(slot)) return null;
    const skill = this.skills[slot];
    this.energy -= skill.energyCost ?? 0;
    this.cooldowns.start(slot, skill.cooldown);
    return skill;
  }

  gainEnergy(amount) {
    this.energy = Math.min(ENERGY.max, this.energy + amount * this.energyScale);
  }
}
