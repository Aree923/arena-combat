import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DODGE } from '../../src/config/balanceConfig.js';
import { COMBAT_STATE as C } from '../../src/combat/CombatState.js';
import { OUTCOME } from '../../src/combat/BattleSimulation.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { createBattle, place, run, setCommand } from '../helpers.js';

let sim;
beforeAll(initPhysics);
beforeEach(() => {
  sim = createBattle();
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, 1.8, Math.PI);
});
afterEach(() => sim.dispose());

/** 只在第一步按下，之後放開 */
const tap = (character, partial) => (i) => setCommand(character, i === 0 ? partial : {});

describe('攻擊結算', () => {
  it('一次揮砍只結算一次傷害', () => {
    let hits = 0;
    sim.events.on('hit', () => (hits += 1));
    run(sim, 1, tap(sim.player, { attack: true }));
    expect(hits).toBe(1);
    expect(sim.enemy.hp).toBe(4432);
    expect(sim.report.damageDealt).toBe(68);
  });

  it('前搖期間不會造成傷害', () => {
    const { windup } = sim.player.weapon.attacks[0];
    run(sim, windup - 0.02, tap(sim.player, { attack: true }));
    expect(sim.player.state.current).toBe(C.ATTACKING);
    expect(sim.enemy.hp).toBe(4500);
  });

  it('命中造成受擊狀態與擊退，之後恢復', () => {
    const start = sim.enemy.position.z;
    run(sim, 0.4, tap(sim.player, { attack: true }));
    expect(sim.enemy.state.current).toBe(C.HIT);
    expect(sim.enemy.position.z).toBeGreaterThan(start + 0.1);
    run(sim, 0.6);
    expect(sim.enemy.state.current).toBe(C.IDLE);
  });

  it('受擊會中斷對方正在進行的攻擊', () => {
    run(sim, 0.12, tap(sim.player, { attack: true }));
    run(sim, 0.5, tap(sim.enemy, { attack: true }));
    expect(sim.player.hp).toBe(4500);
    expect(sim.enemy.hp).toBe(4432);
  });

  it('同一步互砍時雙方都受傷', () => {
    run(sim, 0.6, (i) => {
      setCommand(sim.player, { attack: i === 0 });
      setCommand(sim.enemy, { attack: i === 0 });
    });
    expect(sim.player.hp).toBe(4432);
    expect(sim.enemy.hp).toBe(4432);
  });

  it('按住攻擊不能跳過後搖無限連打', () => {
    let starts = 0;
    sim.events.on('attackStarted', () => (starts += 1));
    place(sim, sim.enemy, 0, 12);
    run(sim, 3.1, () => setCommand(sim.player, { attack: true }));
    expect(starts).toBeLessThanOrEqual(7); // 一套四段約 2.1 秒
  });
});

describe('閃避', () => {
  it('無敵時間內完全迴避，且只回報一次', () => {
    let evades = 0;
    sim.events.on('evaded', () => (evades += 1));
    place(sim, sim.enemy, 0, 1.2, Math.PI);
    const { windup } = sim.player.weapon.attacks[0];
    const dodgeStep = Math.round((windup - 0.08) * 60);
    run(sim, 0.4, (i) => {
      setCommand(sim.player, { attack: i === 0 });
      // 朝攻擊者方向閃避會被擋住而留在範圍內，單純驗證無敵時間
      setCommand(sim.enemy, { dodge: i === dodgeStep, moveZ: -1 });
    });
    expect(sim.enemy.hp).toBe(4500);
    expect(evades).toBe(1);
  });

  it('保護時間只涵蓋閃避的一部分', () => {
    const seen = [];
    run(sim, DODGE.duration, (i) => {
      setCommand(sim.enemy, { dodge: i === 0 });
      if (i > 0) seen.push(sim.enemy.isInvulnerable);
    });
    expect(seen).toContain(true);
    expect(seen.at(-1)).toBe(false);
    const protectedTime = seen.filter(Boolean).length / 60;
    expect(protectedTime).toBeCloseTo(DODGE.invulnerableTo - DODGE.invulnerableFrom, 1);
  });

  it('冷卻期間不能再次閃避', () => {
    let dodges = 0;
    sim.events.on('dodged', () => (dodges += 1));
    run(sim, DODGE.cooldown - 0.05, () => setCommand(sim.enemy, { dodge: true }));
    expect(dodges).toBe(1);
    run(sim, 0.1, () => setCommand(sim.enemy, { dodge: true }));
    expect(dodges).toBe(2);
  });

  it('位移距離符合設定', () => {
    place(sim, sim.enemy, 0, 5, 0);
    run(sim, DODGE.duration, tap(sim.enemy, { dodge: true, moveX: 1 }));
    expect(sim.enemy.position.x).toBeGreaterThan(DODGE.distance * 0.93);
    expect(sim.enemy.position.x).toBeLessThan(DODGE.distance * 1.07);
  });
});

describe('死亡與勝負', () => {
  it('HP 歸零後死亡、停止行動並判定勝利', () => {
    sim.enemy.hp = 50;
    let ended = 0;
    sim.events.on('battleEnded', () => (ended += 1));
    run(sim, 0.6, tap(sim.player, { attack: true }));
    expect(sim.enemy.hp).toBe(0);
    expect(sim.enemy.state.current).toBe(C.DEFEATED);
    expect(sim.outcome).toBe(OUTCOME.VICTORY);
    run(sim, 1, () => setCommand(sim.enemy, { attack: true, dodge: true, moveX: 1 }));
    expect(sim.enemy.state.current).toBe(C.DEFEATED);
    expect(sim.enemy.attack).toBeNull();
    expect(ended).toBe(1);
  });
  it('屍體不會再被命中', () => {
    sim.enemy.hp = 1;
    run(sim, 2.5, () => setCommand(sim.player, { attack: true }));
    expect(sim.report.hits).toBe(1);
  });
  it('玩家死亡判定失敗', () => {
    sim.player.hp = 1;
    run(sim, 0.6, tap(sim.enemy, { attack: true }));
    expect(sim.outcome).toBe(OUTCOME.DEFEAT);
  });
});
