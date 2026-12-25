import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CHARGE, COUNTER, GUARD, POISE } from '../../src/config/balanceConfig.js';
import { COMBAT_STATE as C } from '../../src/combat/CombatState.js';
import { BURST_COST, RESOURCE_RULES } from '../../src/elements/elementDefinitions.js';
import { PlayerController } from '../../src/controllers/PlayerController.js';
import { LockOnSystem } from '../../src/combat/LockOnSystem.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { WEAPONS } from '../../src/weapons/weaponDefinitions.js';
import { createBattle, fakeInput, place, run, setCommand } from '../helpers.js';

const { heavy: HEAVY, attacks } = WEAPONS.sword;
let sim;
let hits;
let blocks;
const setup = (options) => {
  sim?.dispose();
  sim = createBattle(options);
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, 1.8, Math.PI);
  hits = [];
  blocks = [];
  sim.events.on('hit', (e) => hits.push(e));
  sim.events.on('blocked', (e) => blocks.push(e));
};
beforeAll(initPhysics);
beforeEach(() => setup());
afterEach(() => {
  sim.dispose();
  sim = null;
});
/** 按住 hold 秒後放開 */
const heavy = (hold, seconds = 2) =>
  run(sim, seconds, (i) => setCommand(sim.player, { heavy: i === 0, heavyHold: i / 60 < hold, faceYaw: 0 }));

describe('重攻擊與蓄力', () => {
  it('輕點直接出手；按住會停在前搖，放開才出手', () => {
    heavy(0, HEAVY.windup + 0.2);
    expect(hits).toHaveLength(1);
    setup();
    run(sim, HEAVY.windup + 0.3, (i) => setCommand(sim.player, { heavy: i === 0, heavyHold: true, faceYaw: 0 }));
    expect(hits).toHaveLength(0);
    expect(sim.player.attack.charging).toBe(true);
  });
  it('蓄力提高傷害，滿蓄力自動放出', () => {
    heavy(0);
    const base = hits[0].damage;
    setup();
    heavy(9);
    expect(hits[0].damage / base).toBeCloseTo(1 + CHARGE.damage, 1);
  });
  it('滿蓄力且資源足夠才觸發屬性爆發並消耗資源', () => {
    heavy(9);
    expect(hits[0].attack.burst).toBeUndefined();
    setup();
    sim.player.resource.gain(BURST_COST + 10);
    heavy(9);
    expect(hits[0].attack.burst).toBe('爆炎');
    expect(sim.enemy.status.has('burn')).toBe(true);
    expect(sim.player.resource.value).toBeCloseTo(10 + RESOURCE_RULES.fire.heavy);
  });
  it('蓄力中可以用閃避取消', () => {
    run(sim, 0.7, (i) => setCommand(sim.player, { heavy: i === 0, heavyHold: true, dodge: i === 35 }));
    expect(sim.player.state.current).toBe(C.DODGING);
  });
  it.each(Object.keys(WEAPONS))('%s 的重攻擊能命中', (weapon) => {
    setup({ player: { weapon } });
    heavy(0.2);
    expect(hits.map((h) => h.attack.id)).toContain(`${weapon}_heavy`);
  });
  it('弓的重攻擊貫穿後繼續飛行', () => {
    setup({ player: { weapon: 'bow' } });
    place(sim, sim.enemy, 0, 3);
    heavy(0, 0.72);
    expect(hits).toHaveLength(1);
    expect(sim.combat.hazards.projectiles).toHaveLength(1);
  });
});

describe('衝刺攻擊與移動射擊', () => {
  it('閃避後立刻攻擊會使出衝刺攻擊', () => {
    const starts = [];
    sim.events.on('attackStarted', ({ attack }) => starts.push(attack.def.id));
    run(sim, 0.6, (i) => setCommand(sim.player, { dodge: i === 0, attack: i > 5 }));
    expect(starts[0]).toBe('sword_dash');
  });
  it('遠程武器攻擊時仍可移動，近戰不行', () => {
    const drift = (weapon) => {
      setup({ player: { weapon } });
      place(sim, sim.enemy, 0, 9);
      run(sim, 0.4, (i) => setCommand(sim.player, { attack: i === 0, moveX: 1, faceYaw: 0 }));
      return sim.player.position.x;
    };
    expect(drift('pistol')).toBeGreaterThan(0.4);
    expect(Math.abs(drift('greatsword'))).toBeLessThan(0.1);
  });
});

describe('防禦', () => {
  const strike = (guardFrom, facing = Math.PI) => {
    sim.enemy.yaw = facing;
    run(sim, 0.6, (i) => {
      setCommand(sim.player, { attack: i === 0, faceYaw: 0 });
      setCommand(sim.enemy, { guard: i >= guardFrom, faceYaw: facing });
    });
  };
  it('提早舉起：減傷、不受硬直、消耗韌性', () => {
    run(sim, 0.4, () => setCommand(sim.enemy, { guard: true, faceYaw: Math.PI }));
    strike(0);
    expect(hits).toHaveLength(0);
    expect(blocks[0].perfect).toBe(false);
    expect(4500 - sim.enemy.hp).toBe(Math.round(68 * GUARD.damageTaken));
    expect(sim.enemy.poise).toBeLessThan(POISE.max);
    expect(sim.enemy.isGuarding).toBe(true);
  });
  it('完美防禦：無傷、彈開近戰攻擊者、獲得反擊強化', () => {
    strike(9);
    expect(blocks[0].perfect).toBe(true);
    expect(sim.enemy.hp).toBe(4500);
    expect(sim.player.state.current).toBe(C.HIT);
    expect(sim.enemy.counterTimer).toBeGreaterThan(COUNTER.window - 0.5);
  });
  it('擋不住背後', () => {
    run(sim, 0.4, () => setCommand(sim.enemy, { guard: true, faceYaw: 0 }));
    strike(0, 0);
    expect(hits).toHaveLength(1);
  });
  it('韌性被削光會破防', () => {
    sim.enemy.poise = 10;
    run(sim, 0.4, () => setCommand(sim.enemy, { guard: true, faceYaw: Math.PI }));
    sim.enemy.poise = 10;
    strike(0);
    expect(sim.enemy.state.current).toBe(C.STUNNED);
  });
  it('放開後有間隔，不能連點取得完美防禦', () => {
    let raised = 0;
    sim.events.on('guardRaised', () => (raised += 1));
    run(sim, 1, (i) => setCommand(sim.enemy, { guard: i % 4 < 2 }));
    expect(raised).toBeLessThanOrEqual(4);
  });
  it('防禦中移動變慢，且可接攻擊', () => {
    run(sim, 0.6, () => setCommand(sim.player, { guard: true, moveX: 1 }));
    expect(Math.abs(sim.player.velocity.x)).toBeCloseTo(sim.player.stats.moveSpeed * GUARD.moveScale, 1);
    run(sim, 0.05, () => setCommand(sim.player, { guard: true, attack: true }));
    expect(sim.player.state.current).toBe(C.ATTACKING);
  });
});

describe('屬性資源', () => {
  it('普攻、整套連段、防禦依屬性規則累積，且不超過上限', () => {
    run(sim, 0.5, (i) => setCommand(sim.player, { attack: i === 0 }));
    expect(sim.player.resource.value).toBe(RESOURCE_RULES.fire.basic);
    sim.player.resource.gain(9999);
    expect(sim.player.resource.value).toBe(100);
  });
  it('風屬性靠移動累積，土屬性靠防禦累積', () => {
    setup({ player: { element: 'wind' }, enemy: { element: 'earth' } });
    run(sim, 2, () => setCommand(sim.player, { moveX: 1 }));
    expect(sim.player.resource.value).toBeGreaterThan(5);
    place(sim, sim.player, 0, 0, 0);
    run(sim, 0.4, () => setCommand(sim.enemy, { guard: true, faceYaw: Math.PI }));
    run(sim, 0.5, (i) => {
      setCommand(sim.player, { attack: i === 0, faceYaw: 0 });
      setCommand(sim.enemy, { guard: true, faceYaw: Math.PI });
    });
    expect(sim.enemy.resource.value).toBe(RESOURCE_RULES.earth.block);
  });
});

it('右鍵與 E 的按住狀態會傳到角色指令', () => {
  const input = fakeInput();
  sim.controllers.push(new PlayerController({ character: sim.player, input, lockOn: new LockOnSystem(sim.player, () => []), getCameraYaw: () => 0 }));
  input.held.add('guard');
  run(sim, 0.1);
  expect(sim.player.isGuarding).toBe(true);
  input.held.clear();
  input.held.add('heavy');
  input.press('heavy');
  run(sim, 0.6);
  expect(sim.player.attack.def.id).toBe('sword_heavy');
  expect(sim.player.attack.charging).toBe(true);
  expect(attacks).toHaveLength(4);
});
