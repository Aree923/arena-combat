import { describe, expect, it } from 'vitest';
import { computeDamage } from '../../src/combat/DamageSystem.js';

describe('傷害公式（比例減傷）', () => {
  it('防禦 100 減傷 20%', () => expect(computeDamage({ attack: 110, defense: 100 })).toBe(88));
  it('倍率與傷害成正比', () => expect(computeDamage({ attack: 110, multiplier: 2, defense: 100 })).toBe(176));
  it('防禦有遞減效果，不會讓小傷害攻擊失效', () => {
    const at = (defense) => computeDamage({ attack: 100, multiplier: 0.3, defense });
    expect(at(80)).toBe(25);
    expect(at(400)).toBe(15);
  });
  it('防禦過高時仍有最低傷害', () => expect(computeDamage({ attack: 1, defense: 99999 })).toBe(1));
});
