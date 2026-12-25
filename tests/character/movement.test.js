import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ARENA, LOCK_ON, PHYSICS } from '../../src/config/gameConfig.js';
import { COMBAT_STATE as C } from '../../src/combat/CombatState.js';
import { LockOnSystem } from '../../src/combat/LockOnSystem.js';
import { PlayerController } from '../../src/controllers/PlayerController.js';
import { FixedStepAccumulator } from '../../src/core/GameLoop.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { createBattle, fakeInput, place, run, setCommand } from '../helpers.js';

let sim;
beforeAll(initPhysics);
beforeEach(() => {
  sim = createBattle();
});
afterEach(() => sim.dispose());

const radius = (c) => Math.hypot(c.position.x, c.position.z);

describe('移動', () => {
  it('斜向移動不會比直線快', () => {
    run(sim, 1, () => setCommand(sim.player, { moveX: 1, moveZ: 1 }));
    expect(Math.hypot(sim.player.velocity.x, sim.player.velocity.z)).toBeCloseTo(sim.player.stats.moveSpeed, 2);
  });

  it('不論更新率，移動距離相同', () => {
    const travel = (fps) => {
      const s = createBattle();
      const acc = new FixedStepAccumulator();
      setCommand(s.player, { moveX: 1 });
      for (let i = 0; i < fps; i++) acc.advance(1 / fps, (dt) => s.step(dt));
      const x = s.player.position.x;
      s.dispose();
      return x;
    };
    const reference = travel(60);
    expect(reference).toBeGreaterThan(4);
    for (const fps of [24, 30, 144]) expect(Math.abs(travel(fps) - reference)).toBeLessThan(0.1);
  });

  it.each([0, 45, 100, 215])('朝 %i 度狂奔與閃避都無法離開場地', (deg) => {
    const a = (deg * Math.PI) / 180;
    place(sim, sim.enemy, -11, 0);
    run(sim, 8, () => {
      setCommand(sim.player, { moveX: Math.sin(a), moveZ: Math.cos(a), dodge: true, jump: true });
      expect(radius(sim.player)).toBeLessThanOrEqual(ARENA.radius + 1e-6);
    });
    expect(radius(sim.player)).toBeGreaterThan(ARENA.radius - 0.5);
  });

  it('把對手擠到牆邊也不會重疊或擠出場外', () => {
    place(sim, sim.player, 0, 9);
    place(sim, sim.enemy, 0, 12.8);
    run(sim, 2, () => setCommand(sim.player, { moveZ: 1 }));
    expect(radius(sim.enemy)).toBeLessThanOrEqual(ARENA.radius + 1e-6);
    const gap = Math.hypot(sim.enemy.position.x - sim.player.position.x, sim.enemy.position.z - sim.player.position.z);
    expect(gap).toBeGreaterThan(PHYSICS.capsuleRadius * 2 - 0.05);
  });

  it('角色之間不會互相穿透', () => {
    place(sim, sim.player, 0, -3);
    place(sim, sim.enemy, 0, 0);
    let closest = Infinity;
    const track = () => {
      const { position: p } = sim.player;
      const { position: e } = sim.enemy;
      closest = Math.min(closest, Math.hypot(e.x - p.x, e.z - p.z));
    };
    // 正面互推最終會沿著彼此滑開，因此檢查全程最短距離，而不是最後的前後順序
    run(sim, 2, (i) => {
      track();
      setCommand(sim.player, { moveZ: 1, dodge: i % 60 === 20 });
      setCommand(sim.enemy, { moveZ: -1, dodge: i % 60 === 20 });
    });
    track();
    expect(closest).toBeLessThan(0.8);
    expect(closest).toBeGreaterThan(PHYSICS.capsuleRadius * 2 - 0.01);
  });
});

describe('跳躍', () => {
  it('起跳、落地，且按住不會在空中再次起跳', () => {
    let jumps = 0;
    let lands = 0;
    let peak = 0;
    sim.events.on('jumped', () => (jumps += 1));
    sim.events.on('landed', () => (lands += 1));
    run(sim, 0.5, () => {
      setCommand(sim.player, { jump: true });
      peak = Math.max(peak, sim.player.position.y);
    });
    expect(jumps).toBe(1);
    expect(sim.player.state.current).toBe(C.JUMPING);
    run(sim, 0.5, () => setCommand(sim.player));
    expect(peak).toBeGreaterThan(1);
    expect(lands).toBe(1);
    expect(sim.player.position.y).toBeLessThan(0.05);
    expect(sim.player.state.current).toBe(C.IDLE);
  });
  it('站立時狀態穩定，不會抖動成空中', () => {
    run(sim, 2, () => expect(sim.player.grounded).toBe(true));
  });
});

describe('鎖定', () => {
  const setup = () => {
    const lock = new LockOnSystem(sim.player, () => [sim.enemy]);
    const input = fakeInput();
    sim.controllers.push(new PlayerController({ character: sim.player, input, lockOn: lock, getCameraYaw: () => 0 }));
    return { lock, input };
  };

  it('Tab 鎖定、再按解除', () => {
    const { lock, input } = setup();
    input.press('lock');
    run(sim, 0.02);
    expect(lock.target).toBe(sim.enemy);
    input.press('lock');
    run(sim, 0.02);
    expect(lock.target).toBeNull();
  });

  it('橫移會繞行目標並持續面向目標', () => {
    const { lock, input } = setup();
    lock.acquireNearest();
    place(sim, sim.player, 0, 0);
    place(sim, sim.enemy, 0, 4);
    input.x = 1;
    run(sim, 1.5);
    const dx = sim.enemy.position.x - sim.player.position.x;
    const dz = sim.enemy.position.z - sim.player.position.z;
    expect(Math.hypot(dx, dz)).toBeGreaterThan(3.7);
    expect(Math.hypot(dx, dz)).toBeLessThan(4.8);
    expect(sim.player.position.x).toBeLessThan(-2.5); // 面向 +Z 時右側為 -X
    const facing = sim.player.forward.x * dx + sim.player.forward.z * dz;
    expect(facing / Math.hypot(dx, dz)).toBeGreaterThan(0.97);
  });

  it('目標死亡後自動解除', () => {
    const { lock } = setup();
    lock.acquireNearest();
    sim.enemy.receiveHit({ damage: 9999, direction: { x: 0, z: 1 }, knockback: 0 });
    run(sim, 0.02);
    expect(lock.target).toBeNull();
    expect(lock.acquireNearest()).toBeNull();
  });

  it('距離過遠時解除', () => {
    const { lock } = setup();
    lock.acquireNearest();
    sim.enemy.position.z = LOCK_ON.breakRange + 10;
    lock.update();
    expect(lock.target).toBeNull();
  });

  it('多目標時依序切換', () => {
    const mk = (z) => ({ isAlive: true, position: { x: 0, y: 0, z } });
    const [a, b] = [mk(2), mk(5)];
    const lock = new LockOnSystem({ position: { x: 0, y: 0, z: 0 } }, () => [b, a]);
    expect(lock.cycle()).toBe(a);
    expect(lock.cycle()).toBe(b);
    expect(lock.cycle()).toBe(a);
  });

  it('後搖末段預先按下的攻擊會接續執行', () => {
    const { input } = setup();
    let starts = 0;
    sim.events.on('attackStarted', () => (starts += 1));
    run(sim, 1, (i) => {
      if (i === 0 || i === 30) input.press('attack');
    });
    expect(starts).toBe(2);
  });
});
