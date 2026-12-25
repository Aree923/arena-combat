import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { COUNTER, ENERGY, STATUS_EFFECTS } from '../../src/config/balanceConfig.js';
import { COMBAT_STATE as C } from '../../src/combat/CombatState.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { createBattle, place, run, setCommand } from '../helpers.js';

const { fire_1: DASH, fire_2: RING, fire_3: WAVE } = SKILLS;
let sim;
let hits;
let ticks;
beforeAll(initPhysics);
beforeEach(() => {
  sim = createBattle();
  hits = [];
  ticks = [];
  sim.events.on('hit', (e) => hits.push(e));
  sim.events.on('tick', (e) => ticks.push(e));
});
afterEach(() => sim.dispose());
const setup = (distance) => {
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, distance, Math.PI);
};
const cast = (slot, seconds) => run(sim, seconds, (i) => setCommand(sim.player, { [slot]: i === 0 }));

describe('Q 焰突', () => {
  it('突進後命中一次並附加燃燒', () => {
    setup(5);
    cast('skill1', 0.6);
    expect(hits.map((h) => h.attack.id)).toEqual(['fire_1']);
    expect(sim.player.position.z).toBeGreaterThan(3);
    expect(sim.enemy.status.has('burn')).toBe(true);
  });
  it('冷卻期間不能再用', () => {
    setup(12);
    let casts = 0;
    sim.events.on('skillStarted', () => (casts += 1));
    run(sim, DASH.cooldown - 0.1, () => setCommand(sim.player, { skill1: true }));
    expect(casts).toBe(1);
    run(sim, 0.3, () => setCommand(sim.player, { skill1: true }));
    expect(casts).toBe(2);
  });
  it('前搖被打斷：不出招，冷卻照算', () => {
    setup(5);
    cast('skill1', 0.1);
    sim.player.receiveHit({ damage: 1, direction: { x: 0, z: -1 }, knockback: 0 });
    run(sim, 0.8, () => setCommand(sim.player));
    expect(hits).toEqual([]);
    expect(sim.player.skills.isReady('skill1')).toBe(false);
  });
});

describe('熾環（重型武器的通用技能）', () => {
  beforeEach(() => {
    sim.dispose();
    sim = createBattle({ player: { weapon: 'axe' } });
    hits = [];
    ticks = [];
    sim.events.on('hit', (e) => hits.push(e));
    sim.events.on('tick', (e) => ticks.push(e));
  });
  it('範圍命中，包含背後', () => {
    setup(-3);
    cast('skill1', 0.7);
    expect(hits).toHaveLength(1);
  });
  it('抓準時機閃避可以避開衝擊', () => {
    setup(2);
    const dodgeAt = Math.round((RING.windup - 0.08) * 60);
    run(sim, RING.windup + RING.active + 0.02, (i) => {
      setCommand(sim.player, { skill1: i === 0 });
      setCommand(sim.enemy, { dodge: i === dodgeAt, moveZ: 1 });
    });
    expect(hits).toEqual([]);
  });
  it('地面火焰持續傷害，時間到後消失', () => {
    setup(10);
    cast('skill1', 0.7);
    place(sim, sim.enemy, 0, 2);
    run(sim, 1.1);
    const zone = ticks.filter((t) => t.source === 'zone');
    expect(zone.length).toBe(2);
    expect(sim.enemy.state.current).toBe(C.IDLE);
    run(sim, RING.zone.duration);
    expect(sim.combat.hazards.zones).toHaveLength(0);
  });
});

describe('R 緋焰天墜與能量', () => {
  it('能量不足不能施放；施放後歸零', () => {
    setup(6);
    cast('ultimate', 0.1);
    expect(sim.player.state.current).toBe(C.IDLE);
    sim.player.skills.gainEnergy(999);
    expect(sim.player.skills.energy).toBe(ENERGY.max);
    cast('ultimate', 0.1);
    expect(sim.player.state.current).toBe(C.CASTING);
    expect(sim.player.skills.energy).toBe(0);
  });
  it('三波依序放出，每波只結算一次，最後一波才擊退', () => {
    setup(7);
    sim.player.skills.gainEnergy(100);
    cast('ultimate', WAVE.windup + 0.1);
    expect(hits).toEqual([]);
    expect(sim.combat.hazards.projectiles).toHaveLength(1);
    run(sim, 2);
    expect(hits.map((h) => h.attack.reaction)).toEqual(['heavy', 'heavy', 'knockback']);
    expect(sim.combat.hazards.projectiles).toHaveLength(0);
  });
  it('單次閃避躲不掉全部', () => {
    setup(5);
    sim.player.skills.gainEnergy(100);
    let dodged = false;
    run(sim, 3, (i) => {
      setCommand(sim.player, { ultimate: i === 0, faceYaw: Math.atan2(sim.enemy.position.x, sim.enemy.position.z - sim.player.position.z) });
      const wave = sim.combat.hazards.projectiles[0];
      const near = wave && Math.hypot(sim.enemy.position.x - wave.position.x, sim.enemy.position.z - wave.position.z) < 2.2;
      const dodge = !!near && !dodged;
      setCommand(sim.enemy, { dodge, moveX: dodge ? 1 : 0 });
      if (near) dodged = true;
    });
    expect(dodged).toBe(true);
    expect(hits.length).toBeGreaterThanOrEqual(1);
    expect(hits.length).toBeLessThan(3);
  });
  it('追蹤有上限：遠處持續橫移並越過後不會回頭', () => {
    setup(9);
    sim.player.skills.gainEnergy(100);
    cast('ultimate', WAVE.windup + 0.05);
    const [wave] = sim.combat.hazards.projectiles;
    place(sim, sim.enemy, 6, -3);
    const { yaw } = wave;
    run(sim, 0.3);
    expect(wave.yaw).toBe(yaw);
  });
  it('投射物打不到背後的目標，並會在場地邊緣消失', () => {
    setup(-6);
    sim.player.skills.gainEnergy(100);
    cast('ultimate', 3);
    expect(hits).toEqual([]);
    expect(sim.combat.hazards.projectiles).toHaveLength(0);
  });
  it('蓄力時有霸體：受傷但不中斷', () => {
    setup(9);
    sim.player.skills.gainEnergy(100);
    cast('ultimate', 0.3);
    const { hp } = sim.player;
    sim.player.receiveHit({ damage: 50, direction: { x: 0, z: -1 }, knockback: 5 });
    expect(sim.player.hp).toBe(hp - 50);
    expect(sim.player.state.current).toBe(C.CASTING);
  });
  it('造成與受到傷害都會累積能量', () => {
    setup(1.8);
    run(sim, 0.5, (i) => setCommand(sim.player, { attack: i === 0 }));
    expect(sim.player.skills.energy).toBe(ENERGY.onHit);
    expect(sim.enemy.skills.energy).toBe(ENERGY.onHurt);
  });
});

describe('反擊與燃燒', () => {
  it('成功閃避後，下一擊傷害提高，且只有一次', () => {
    setup(1.8);
    sim.player.counterTimer = COUNTER.window;
    run(sim, 0.9, () => setCommand(sim.player, { attack: true }));
    expect(hits[0].counter).toBe(true);
    expect(hits[0].damage).toBeGreaterThan(68 * 1.5);
    expect(hits[1].counter).toBe(false);
  });
  it('燃燒總傷害固定，重複附加只刷新時間', () => {
    const { duration, interval, damage } = STATUS_EFFECTS.burn;
    sim.enemy.status.apply('burn', sim.player);
    run(sim, duration + 0.5);
    expect(ticks).toHaveLength(duration / interval);
    expect(sim.enemy.hp).toBe(4500 - (duration / interval) * damage);
  });
  it('燃燒可以致死並正確結束戰鬥', () => {
    sim.enemy.hp = 5;
    sim.enemy.status.apply('burn', sim.player);
    run(sim, 1);
    expect(sim.outcome).toBe('victory');
    expect(sim.report.damageDealt).toBe(5);
  });
});
