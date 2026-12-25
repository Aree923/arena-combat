import { describe, expect, it } from 'vitest';
import { COMBAT_STATE as C, CombatStateMachine } from '../../src/combat/CombatState.js';

describe('戰鬥狀態機', () => {
  it('受擊中不能攻擊或施放技能', () => {
    const m = new CombatStateMachine();
    m.change(C.HIT);
    expect(m.change(C.ATTACKING)).toBe(false);
    expect(m.change(C.CASTING)).toBe(false);
    expect(m.current).toBe(C.HIT);
  });
  it('閃避中不能攻擊', () => {
    const m = new CombatStateMachine();
    m.change(C.DODGING);
    expect(m.can(C.ATTACKING)).toBe(false);
  });
  it('死亡是終止狀態', () => {
    const m = new CombatStateMachine();
    m.change(C.DEFEATED);
    for (const s of Object.values(C)) expect(m.can(s)).toBe(false);
  });
});
