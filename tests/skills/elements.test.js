import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { STATUS_EFFECTS } from '../../src/config/balanceConfig.js';
import { COMBAT_STATE as C } from '../../src/combat/CombatState.js';
import { ELEMENTS, genericSkills } from '../../src/elements/elementDefinitions.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { createBattle, place, run, setCommand } from '../helpers.js';

beforeAll(initPhysics);
let sim;
let hits;
afterEach(() => sim.dispose());
const setup = (element, distance) => {
  sim = createBattle({ player: { element } });
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, distance, Math.PI);
  sim.player.skills.gainEnergy(100);
  hits = [];
  sim.events.on('hit', (e) => hits.push(e));
};
const cast = (slot, seconds) => run(sim, seconds, (i) => setCommand(sim.player, { [slot]: i === 0, faceYaw: 0 }));

it('六種屬性各有三個通用技能', () => {
  setup('fire', 5);
  const ids = Object.keys(ELEMENTS).flatMap((e) => Object.values(genericSkills(e)));
  expect(new Set(ids).size).toBe(18);
  for (const id of ids) expect(SKILLS[id]).toBeDefined();
});

describe('風', () => {
  it('御風提高移動速度並重置閃避', () => {
    setup('wind', 9);
    sim.player.cooldowns.start('dodge', 5);
    cast('skill2', 0.7);
    expect(sim.player.cooldowns.isReady('dodge')).toBe(true);
    run(sim, 0.5, () => setCommand(sim.player, { moveX: 1 }));
    expect(Math.hypot(sim.player.velocity.x, sim.player.velocity.z)).toBeCloseTo(sim.player.stats.moveSpeed * STATUS_EFFECTS.haste.speed, 1);
  });
  it('颶風把人往中心牽引，最後爆發擊退', () => {
    setup('wind', 6);
    cast('ultimate', 0.8);
    place(sim, sim.enemy, 3.5, 6);
    const [zone] = sim.combat.hazards.zones;
    const gap = () => Math.hypot(sim.enemy.position.x - zone.position.x, sim.enemy.position.z - zone.position.z);
    const before = gap();
    run(sim, 1);
    expect(sim.enemy.position.x).toBeLessThan(3); // 人被往中心拉
    expect(zone.position.x).toBeGreaterThan(0.5); // 颶風也會追人
    expect(gap()).toBeLessThan(before * 0.4);
    run(sim, 2);
    expect(hits.map((h) => h.attack.reaction)).toEqual(['knockback']);
  });
});

describe('雷', () => {
  it('落雷有預警時間，離開範圍即可避開', () => {
    setup('thunder', 7);
    cast('skill2', 0.4);
    expect(sim.combat.hazards.strikes).toHaveLength(1);
    place(sim, sim.enemy, 5, 7);
    run(sim, 1);
    expect(hits).toEqual([]);
  });
  it('命中附加麻痺並降低速度', () => {
    setup('thunder', 7);
    cast('skill2', 0.8);
    expect(sim.enemy.status.has('shock')).toBe(true);
    expect(sim.enemy.status.speedScale).toBe(STATUS_EFFECTS.shock.speed);
  });
  it('大招連續落下五道', () => {
    setup('thunder', 7);
    cast('ultimate', 3.2);
    expect(hits.length).toBe(5);
  });
});

describe('水', () => {
  it('漩流：牽引、減速並持續傷害，自身回復', () => {
    setup('water', 5);
    sim.player.hp -= 1000;
    const { hp } = sim.player;
    cast('skill2', 0.5);
    place(sim, sim.enemy, 2.4, 5);
    run(sim, 1.5);
    expect(sim.enemy.position.x).toBeLessThan(1);
    expect(sim.enemy.status.has('soaked')).toBe(true);
    expect(sim.enemy.hp).toBeLessThan(4500);
    expect(sim.player.hp).toBeGreaterThan(hp);
  });
  it('回復不會超過最大 HP', () => {
    setup('water', 9);
    sim.player.hp -= 10;
    cast('skill2', 5);
    expect(sim.player.hp).toBe(sim.player.stats.maxHp);
  });
});

describe('土', () => {
  it('岩突往前推進，同一目標只命中一次', () => {
    setup('earth', 4);
    cast('skill1', 1.2);
    expect(hits).toHaveLength(1);
  });
  it('地縛：預警後禁錮，期間幾乎無法移動', () => {
    setup('earth', 6);
    cast('skill2', 1.4);
    expect(sim.enemy.status.has('rooted')).toBe(true);
    const x = sim.enemy.position.x;
    run(sim, 0.5, () => setCommand(sim.enemy, { moveX: 1 }));
    expect(Math.abs(sim.enemy.position.x - x)).toBeLessThan(0.6);
  });
});

describe('物理', () => {
  it('旋刃三段、無雙六段，最後一段才擊退，且不附加狀態', () => {
    setup('physical', 1.6);
    cast('skill2', 1.4);
    expect(hits.map((h) => h.attack.reaction)).toEqual(['heavy', 'heavy', 'knockback']);
    sim.dispose();
    setup('physical', 1.8);
    cast('ultimate', 2.4);
    expect(hits).toHaveLength(6);
    expect(hits.at(-1).attack.reaction).toBe('knockback');
    expect(sim.enemy.status.ids).toEqual([]);
  });
});

describe('兩個主動技能', () => {
  it.each(Object.keys(ELEMENTS))('%s：Q 與 E 機制不同、可接連施放、冷卻互不影響', (element) => {
    setup(element, 5);
    const { skill1: q, skill2: e } = sim.player.skills.skills;
    const signature = (s) => JSON.stringify([s.kind, !!s.dash, !!s.zone, s.buffs, s.strike?.place, !!s.multiHit]);
    expect(signature(q)).not.toBe(signature(e));
    expect(q.sound).not.toEqual(e.sound);
    const used = [];
    sim.events.on('skillStarted', ({ skill }) => used.push(skill.slot));
    cast('skill1', 1.4);
    expect([sim.player.skills.isReady('skill1'), sim.player.skills.isReady('skill2')]).toEqual([false, true]);
    cast('skill2', 0.1);
    expect(used).toEqual(['skill1', 'skill2']);
    expect(sim.player.skills.remaining('skill1')).not.toBeCloseTo(sim.player.skills.remaining('skill2'), 1);
  });
});
