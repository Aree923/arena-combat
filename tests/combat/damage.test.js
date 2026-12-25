import { describe, expect, it } from 'vitest';
import { computeDamage } from '../../src/combat/DamageSystem.js';

describe('傷害公式', () => {
  it('攻擊力乘以倍率', () => expect(computeDamage({ attack: 88 })).toBe(88));
  it('倍率與傷害成正比', () => expect(computeDamage({ attack: 88, multiplier: 2 })).toBe(176));
  it('有最低傷害', () => expect(computeDamage({ attack: 1, multiplier: 0.01 })).toBe(1));
});
