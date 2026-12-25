import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DODGE, HIT_REACTIONS, POISE } from '../../src/config/balanceConfig.js';
import { COMBAT_STATE as C } from '../../src/combat/CombatState.js';
import { CooldownManager } from '../../src/combat/CooldownManager.js';
import { meleeArcHits } from '../../src/combat/HitDetection.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { WEAPONS } from '../../src/weapons/weaponDefinitions.js';
import { addAI, createBattle, place, run, setCommand } from '../helpers.js';

const [A1, A2, , A4] = WEAPONS.sword.attacks;
let sim;
let log;
beforeAll(initPhysics);
beforeEach(() => {
  sim = createBattle();
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, 1.8, Math.PI);
  log = { starts: [], hits: [] };
  sim.events.on('attackStarted', ({ attack }) => log.starts.push(attack.def.id));
  sim.events.on('hit', ({ attack, damage }) => log.hits.push([attack.id, damage]));
});
afterEach(() => sim.dispose());
const hold = () => setCommand(sim.player, { attack: true, faceYaw: 0 });

describe('攻擊連段', () => {
  it('持續攻擊依序打出四段，每段只結算一次', () => {
    run(sim, 2.15, hold);
    expect(log.hits).toEqual([['sword_1', 68], ['sword_2', 79], ['sword_3', 76], ['sword_4', 134]]);
  });
  it('只按一次不會自動接下一段', () => {
    run(sim, 1.5, (i) => setCommand(sim.player, { attack: i === 0 }));
    expect(log.starts).toEqual(['sword_1']);
  });
  it('前搖與有效時間內不能接段', () => {
    run(sim, A1.windup + A1.active, hold);
    expect(log.starts).toEqual(['sword_1']);
  });
  it('超過連段時間後從第一段重新開始', () => {
    const wait = Math.round((A1.windup + A1.active + A1.recovery + WEAPONS.sword.comboWindow + 0.2) * 60);
    run(sim, 2, (i) => setCommand(sim.player, { attack: i === 0 || i === wait }));
    expect(log.starts).toEqual(['sword_1', 'sword_1']);
  });
  it('閃避取消後搖會重置連段', () => {
    const cancel = Math.round((A1.windup + A1.active + 0.02) * 60) + 6;
    run(sim, 1.4, (i) => setCommand(sim.player, { attack: i === 0 || i > cancel + 5, dodge: i > 5 && i <= cancel + 5 }));
    expect(log.starts.slice(0, 2)).toEqual(['sword_1', 'sword_dash']); // 閃避後接衝刺攻擊，而不是第二段
  });
  it('被打斷後連段歸零', () => {
    run(sim, 0.1, hold);
    sim.player.receiveHit({ damage: 1, direction: { x: 0, z: -1 }, knockback: 0 });
    expect(sim.player.comboIndex).toBe(0);
    expect(sim.player.attack).toBeNull();
  });
});

describe('揮砍方向', () => {
  const body = { radius: 0.38, height: 1.7 };
  const at = (def, x, z, sweep) => meleeArcHits({ x: 0, y: 0, z: 0 }, 0, def, { x, y: 0, z }, body, sweep);
  it('第二段先掃到左側', () => {
    expect(at(A2, 1.4, 1.4, 0.1)).toBe(true);
    expect(at(A2, -1.4, 1.4, 0.1)).toBe(false);
  });
  it('下劈落下過半才命中，且打不到側面', () => {
    expect(at(A4, 0, 2, 0.3)).toBe(false);
    expect(at(A4, 0, 2, 0.6)).toBe(true);
    expect(at(A4, 2, 0.4, 1)).toBe(false);
  });
});

describe('受擊反應', () => {
  it('終結技把對手擊退得明顯更遠，並給予恢復保護', () => {
    const push = (reaction, knockback) => {
      const s = createBattle();
      place(s, s.enemy, 0, 0);
      s.enemy.receiveHit({ damage: 1, direction: { x: 0, z: 1 }, knockback, reaction });
      run(s, HIT_REACTIONS[reaction].duration + 0.05);
      const result = { z: s.enemy.position.z, safe: s.enemy.isProtected };
      s.dispose();
      return result;
    };
    const light = push('light', A1.knockback);
    const launch = push('knockback', A4.knockback);
    expect(light.z).toBeLessThan(0.4);
    expect(launch.z).toBeGreaterThan(1.8);
    expect([light.safe, launch.safe]).toEqual([false, true]);
  });
  it('保護期間不會被命中，也不算閃避成功', () => {
    let evades = 0;
    sim.events.on('evaded', () => (evades += 1));
    sim.enemy.protection = 1;
    run(sim, 0.5, hold);
    expect(log.hits).toEqual([]);
    expect(evades).toBe(0);
  });
  it('韌性歸零進入硬直，期間無法行動，結束後韌性全滿', () => {
    const hit = () => sim.enemy.receiveHit({ damage: 1, direction: { x: 0, z: 1 }, knockback: 0, poise: POISE.max / 2 });
    expect(hit()).toBe(false);
    expect(hit()).toBe(true);
    expect(sim.enemy.state.current).toBe(C.STUNNED);
    run(sim, POISE.staggerDuration - 0.1, () => setCommand(sim.enemy, { attack: true, dodge: true, moveX: 1 }));
    expect(sim.enemy.state.current).toBe(C.STUNNED);
    run(sim, 0.2, () => setCommand(sim.enemy));
    expect(sim.enemy.state.current).toBe(C.IDLE);
    expect(sim.enemy.poise).toBe(POISE.max);
  });
  it('硬直中輕攻擊不延長也不解除，擊退可結束硬直', () => {
    const base = { damage: 1, direction: { x: 0, z: 1 }, knockback: 0 };
    sim.enemy.receiveHit({ ...base, poise: POISE.max });
    run(sim, 0.5);
    const { time } = sim.enemy.state;
    expect(sim.enemy.receiveHit({ ...base, poise: 100 })).toBe(false);
    expect(sim.enemy.state.time).toBe(time);
    sim.enemy.receiveHit({ ...base, reaction: 'knockback' });
    expect(sim.enemy.state.current).toBe(C.HIT);
  });
  it('擊退途中被追打不會重設反應，恢復保護仍然有效', () => {
    const base = { damage: 1, direction: { x: 0, z: 1 }, knockback: 0 };
    sim.enemy.receiveHit({ ...base, reaction: 'knockback' });
    run(sim, 0.5);
    sim.enemy.receiveHit({ ...base, reaction: 'light' });
    run(sim, 0.4);
    expect(sim.enemy.isProtected).toBe(true);
  });
  it('沒受擊一段時間後韌性回復', () => {
    sim.enemy.receiveHit({ damage: 1, direction: { x: 0, z: 1 }, knockback: 0, poise: POISE.max - 40 });
    run(sim, POISE.regenDelay - 0.1);
    expect(sim.enemy.poise).toBe(40);
    run(sim, 6);
    expect(sim.enemy.poise).toBe(POISE.max);
  });
});

describe('沒有無限連段', () => {
  it('持續追打時，對手在任何 4 秒內都有可行動的時間', () => {
    sim.enemy.hp = 1e6;
    let locked = 0;
    let longest = 0;
    run(sim, 30, () => {
      const dz = sim.enemy.position.z - sim.player.position.z;
      const dx = sim.enemy.position.x - sim.player.position.x;
      const d = Math.hypot(dx, dz) || 1;
      setCommand(sim.player, { attack: d < 2.6, moveX: dx / d, moveZ: dz / d, faceYaw: Math.atan2(dx, dz) });
      setCommand(sim.enemy);
      locked = sim.enemy.canAct ? 0 : locked + 1 / 60;
      longest = Math.max(longest, locked);
    });
    expect(log.hits.length).toBeGreaterThan(10);
    expect(longest).toBeLessThan(4);
  });
});

describe('冷卻管理', () => {
  it('各項冷卻獨立倒數', () => {
    const c = new CooldownManager();
    c.start('a', 1);
    c.start('b', 2);
    c.tick(1);
    expect([c.isReady('a'), c.isReady('b'), c.remaining('b')]).toEqual([true, false, 1]);
  });
  it('閃避使用同一套冷卻', () => {
    run(sim, 0.02, () => setCommand(sim.player, { dodge: true }));
    expect(sim.player.dodgeCooldown).toBeCloseTo(DODGE.cooldown, 1);
  });
});

it('AI 會使用長度不一的連段', () => {
  const seen = new Set();
  sim.events.on('attackStarted', ({ character, attack }) => character === sim.enemy && seen.add(attack.def.id));
  addAI(sim, sim.enemy, sim.player, 5);
  sim.player.hp = 1e6;
  run(sim, 40);
  for (const id of ['sword_1', 'sword_2', 'sword_3', 'sword_4', 'sword_heavy']) expect(seen).toContain(id);
});
