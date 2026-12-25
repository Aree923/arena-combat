import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AI_STATE as A } from '../../src/ai/AIStateMachine.js';
import { horizontalDistance } from '../../src/core/math.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { addAI, createBattle, place, run, setCommand } from '../helpers.js';

let sim;
beforeAll(initPhysics);
beforeEach(() => {
  sim = createBattle();
});
afterEach(() => sim.dispose());

describe('基本 AI', () => {
  it('觀察→接近→攻擊→走位，並能實際傷害玩家', () => {
    const ai = addAI(sim, sim.enemy, sim.player);
    const visited = new Set();
    run(sim, 8, () => visited.add(ai.state));
    for (const s of [A.IDLE, A.APPROACH, A.ATTACK, A.MAINTAIN]) expect(visited).toContain(s);
    expect(sim.player.hp).toBeLessThan(1000);
  });

  it('不會瞬移：每步位移受角色速度限制', () => {
    addAI(sim, sim.enemy, sim.player);
    run(sim, 8, () => {
      const { position: p, previousPosition: q } = sim.enemy;
      expect(horizontalDistance(p, q)).toBeLessThan(0.1);
    });
  });

  it('受擊後進入 Hit，結束後回到戰鬥', () => {
    const ai = addAI(sim, sim.enemy, sim.player);
    place(sim, sim.player, 0, 0, 0);
    place(sim, sim.enemy, 0, 1.8, Math.PI);
    const visited = [];
    run(sim, 1.2, (i) => {
      setCommand(sim.player, { attack: i === 0 });
      visited.push(ai.state);
    });
    expect(visited).toContain(A.HIT);
    expect(ai.state).not.toBe(A.HIT);
  });

  it('死亡後停止行動；玩家死亡後停止攻擊', () => {
    const ai = addAI(sim, sim.enemy, sim.player);
    sim.player.hp = 1;
    run(sim, 10);
    expect(sim.player.isAlive).toBe(false);
    expect(ai.state).toBe(A.IDLE);
    sim.enemy.receiveHit({ damage: 9999, direction: { x: 0, z: 1 }, knockback: 0 });
    run(sim, 1);
    expect(ai.state).toBe(A.DEFEATED);
    expect(sim.enemy.attack).toBeNull();
  });
});
