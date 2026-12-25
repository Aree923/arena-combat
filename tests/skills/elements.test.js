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
/** heavy 為 true 時使用重型武器，取得該屬性的第二種通用技能 */
const setup = (element, distance, heavy = false) => {
  sim = createBattle({ player: { element, weapon: heavy ? 'greatsword' : 'sword' } });
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, distance, Math.PI);
  sim.player.skills.gainEnergy(100);
  hits = [];
  sim.events.on('hit', (e) => hits.push(e));
};
const cast = (slot, seconds) => run(sim, seconds, (i) => setCommand(sim.player, { [slot]: i === 0, faceYaw: 0 }));

it('六種屬性各有三個通用技能', () => {
  setup('fire', 5);
  const ids = Object.keys(ELEMENTS).flatMap((e) => [genericSkills(e, 'sword'), genericSkills(e, 'axe')].flatMap((k) => Object.values(k)));
  expect(new Set(ids).size).toBe(18);
  for (const id of ids) expect(SKILLS[id]).toBeDefined();
});

describe('風', () => {
  it('御風提高移動速度並重置閃避', () => {
    setup('wind', 9, true);
    sim.player.cooldowns.start('dodge', 5);
    cast('skill1', 0.7);
    expect(sim.player.cooldowns.isReady('dodge')).toBe(true);
    run(sim, 0.5, () => setCommand(sim.player, { moveX: 1 }));
    expect(Math.hypot(sim.player.velocity.x, sim.player.velocity.z)).toBeCloseTo(sim.player.stats.moveSpeed * STATUS_EFFECTS.haste.speed, 1);
  });
  it('颶風把人往中心牽引，最後爆發擊退', () => {
    setup('wind', 6);
    cast('ultimate', 0.8);
    place(sim, sim.enemy, 3.5, 6);
    run(sim, 1);
    expect(sim.enemy.position.x).toBeLessThan(1.5);
    run(sim, 2);
    expect(hits.map((h) => h.attack.reaction)).toEqual(['knockback']);
  });
});

describe('雷', () => {
  it('落雷有預警時間，離開範圍即可避開', () => {
    setup('thunder', 7, true);
    cast('skill1', 0.4);
    expect(sim.combat.hazards.strikes).toHaveLength(1);
    place(sim, sim.enemy, 5, 7);
    run(sim, 1);
    expect(hits).toEqual([]);
  });
  it('命中附加麻痺並降低速度', () => {
    setup('thunder', 7, true);
    cast('skill1', 0.8);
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
  it('水盾先吸收傷害且不被打斷，破盾後才扣血', () => {
    setup('water', 9, true);
    cast('skill1', 0.5);
    const { hp } = sim.player;
    expect(sim.player.status.absorb(100)).toBe(0);
    expect(sim.player.status.shield).toBe(STATUS_EFFECTS.shield.shield - 100);
    expect(sim.player.status.absorb(100)).toBe(200 - STATUS_EFFECTS.shield.shield);
    expect(sim.player.hp).toBe(hp);
  });
  it('回復不會超過最大 HP', () => {
    setup('water', 9, true);
    sim.player.hp -= 10;
    cast('skill1', 5);
    expect(sim.player.hp).toBe(sim.player.stats.maxHp);
  });
});

describe('土', () => {
  it('岩突往前推進，同一目標只命中一次', () => {
    setup('earth', 4);
    cast('skill1', 1.2);
    expect(hits).toHaveLength(1);
  });
  it('磐石減傷且受擊不中斷', () => {
    setup('earth', 1.8, true);
    cast('skill1', 0.7);
    run(sim, 0.4, (i) => setCommand(sim.enemy, { attack: i === 0 }));
    expect(sim.player.hp).toBe(4500 - Math.round(68 * STATUS_EFFECTS.guard.damageTaken));
    expect(sim.player.state.current).not.toBe(C.HIT);
  });
});

describe('物理', () => {
  it('旋刃三段、無雙六段，最後一段才擊退，且不附加狀態', () => {
    setup('physical', 1.6, true);
    cast('skill1', 1.4);
    expect(hits.map((h) => h.attack.reaction)).toEqual(['heavy', 'heavy', 'knockback']);
    sim.dispose();
    setup('physical', 1.8);
    cast('ultimate', 2.4);
    expect(hits).toHaveLength(6);
    expect(hits.at(-1).attack.reaction).toBe('knockback');
    expect(sim.enemy.status.ids).toEqual([]);
  });
});
