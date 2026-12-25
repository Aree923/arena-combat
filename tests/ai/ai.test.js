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

describe('攻防互動', () => {
  it('會閃避，但不是每次都成功', () => {
    let dodges = 0;
    addAI(sim, sim.enemy, sim.player, 3);
    sim.enemy.hp = sim.player.hp = 1e6;
    sim.events.on('dodged', ({ character }) => character === sim.enemy && (dodges += 1));
    run(sim, 60, () => {
      const dx = sim.enemy.position.x - sim.player.position.x;
      const dz = sim.enemy.position.z - sim.player.position.z;
      const d = Math.hypot(dx, dz);
      const move = d > 2 ? 1 : 0;
      setCommand(sim.player, { attack: d < 2.6, faceYaw: Math.atan2(dx, dz), moveX: (dx / d) * move, moveZ: (dz / d) * move });
    });
    expect(dodges).toBeGreaterThan(5);
    expect(sim.report.hits).toBeGreaterThan(5);
  });
  it('會使用兩個技能與大招，且遵守冷卻與能量', () => {
    const casts = [];
    addAI(sim, sim.enemy, sim.player, 9);
    sim.player.hp = 1e6;
    sim.events.on('skillStarted', ({ skill }) => casts.push([skill.slot, sim.elapsed]));
    run(sim, 90);
    expect(new Set(casts.map(([s]) => s))).toEqual(new Set(['skill1', 'skill2', 'ultimate']));
    const q = casts.filter(([s]) => s === 'skill1').map(([, t]) => t);
    for (let i = 1; i < q.length; i++) expect(q[i] - q[i - 1]).toBeGreaterThan(6.9);
  });
});

describe('基本 AI', () => {
  it('觀察→接近→攻擊→走位，並能實際傷害玩家', () => {
    const ai = addAI(sim, sim.enemy, sim.player);
    const visited = new Set();
    run(sim, 8, () => visited.add(ai.state));
    for (const s of [A.IDLE, A.APPROACH, A.ATTACK, A.MAINTAIN]) expect(visited).toContain(s);
    expect(sim.player.hp).toBeLessThan(4500);
  });

  it('不會瞬移：每步位移受角色速度限制', () => {
    addAI(sim, sim.enemy, sim.player);
    run(sim, 8, () => {
      const { position: p, previousPosition: q } = sim.enemy;
      const { attack } = sim.enemy;
      const acting = attack || !sim.enemy.canAct; // 突進、閃避與被擊退可以比走路快，但仍有上限
      expect(horizontalDistance(p, q)).toBeLessThan(acting ? 0.4 : 0.35);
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
