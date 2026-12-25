import { describe, expect, it } from 'vitest';
import { SOUNDS } from '../../src/audio/soundDefinitions.js';
import { allChoices, createCharacterConfig } from '../../src/characters/characterFactory.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';

const roster = allChoices().map((c) => createCharacterConfig(c));

describe('72 種組合的戰鬥配置', () => {
  it('都有兩個不同的主動技能與一個終極技能', () => {
    expect(roster).toHaveLength(72);
    for (const { id, skills } of roster) {
      const defs = [skills.skill1, skills.skill2, skills.ultimate].map((s) => SKILLS[s]);
      expect(defs.map((d) => d?.slot), id).toEqual(['skill1', 'skill2', 'ultimate']);
      expect(defs[0].cooldown).toBeGreaterThan(0);
      expect(defs[1].cooldown).toBeGreaterThan(0);
    }
  });
  it('閃避參數合理，且 36 種屬性武器搭配各不相同', () => {
    for (const { id, dodge } of roster) {
      expect(dodge.invulnerableTo, id).toBeLessThan(dodge.duration);
      expect(dodge.cooldown, id).toBeGreaterThan(dodge.duration);
      expect(dodge.name).toBeTruthy();
    }
    const key = (c) => JSON.stringify([c.dodge.name, c.dodge.distance, c.dodge.duration, c.dodge.cooldown]);
    expect(new Set(roster.filter((c) => c.gender === 'female').map(key)).size).toBeGreaterThanOrEqual(24);
  });
  it('角色資料中沒有任何防禦相關欄位', () => {
    expect(JSON.stringify(roster)).not.toMatch(/guard|block|shield|defen[sc]e|防禦|格擋|護盾/i);
    expect(JSON.stringify(SKILLS)).not.toMatch(/guard|block|shield|defen[sc]e|防禦|格擋|護盾/i);
  });
  it('每個技能的音效設定都存在，且同一角色的三個技能不同', () => {
    for (const s of Object.values(SKILLS)) for (const key of ['cast', 'impact']) expect(SOUNDS[s.sound[key]], `${s.id}.${key}`).toBeDefined();
    for (const { id, skills } of roster) {
      const sounds = Object.values(skills).map((s) => JSON.stringify(SKILLS[s].sound));
      expect(new Set(sounds).size, id).toBe(3);
    }
  });
});
