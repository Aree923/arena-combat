import { describe, expect, it } from 'vitest';
import { computeDamage } from '../../src/combat/DamageSystem.js';

describe('傷害公式', () => {
  it('攻擊力扣除防禦', () => expect(computeDamage({ attack: 110, defense: 20 })).toBe(90));
  it('倍率在扣防禦之前套用', () => expect(computeDamage({ attack: 100, multiplier: 1.5, defense: 20 })).toBe(130));
  it('防禦過高時仍有最低傷害', () => expect(computeDamage({ attack: 10, defense: 999 })).toBe(1));
});
