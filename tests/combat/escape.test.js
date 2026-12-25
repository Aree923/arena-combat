import { beforeAll, describe, expect, it } from 'vitest';
import { COMBAT_STATE as C } from '../../src/combat/CombatState.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { createBattle, run, setCommand } from '../helpers.js';

beforeAll(initPhysics);
const hit = (c, reaction) => c.receiveHit({ damage: 1, direction: { x: 0, z: 1 }, knockback: 0, reaction });

describe('脫身', () => {
  it('輕擊與重擊中可以閃避掙脫，之後進入冷卻', () => {
    const sim = createBattle();
    hit(sim.enemy, 'heavy');
    run(sim, 0.2, () => setCommand(sim.enemy, { dodge: true }));
    expect(sim.enemy.state.current).toBe(C.DODGING);
    run(sim, 1, () => setCommand(sim.enemy));
    hit(sim.enemy, 'heavy');
    run(sim, 0.2, () => setCommand(sim.enemy, { dodge: true }));
    expect(sim.enemy.state.current).toBe(C.HIT);
    sim.dispose();
  });
  it('被擊退時不能脫身', () => {
    const sim = createBattle();
    hit(sim.enemy, 'knockback');
    run(sim, 0.4, () => setCommand(sim.enemy, { dodge: true }));
    expect(sim.enemy.state.current).toBe(C.HIT);
    sim.dispose();
  });
});
