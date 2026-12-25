import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { HIT_REACTIONS } from '../../src/config/balanceConfig.js';
import { allChoices, createCharacterConfig } from '../../src/characters/characterFactory.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { WEAPONS } from '../../src/weapons/weaponDefinitions.js';
import { addAI, createBattle, place, run, setCommand } from '../helpers.js';

beforeAll(initPhysics);
let sim;
afterEach(() => sim?.dispose());

const setup = (weapon, distance, enemy = {}) => {
  sim = createBattle({ player: { weapon }, enemy });
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, distance, Math.PI);
  sim.enemy.hp = 1e6;
  const hits = [];
  sim.events.on('hit', (e) => e.attacker === sim.player && hits.push(e));
  return hits;
};
const hold = () => setCommand(sim.player, { attack: true, faceYaw: 0 });
const comboTime = (w) => w.attacks.reduce((t, a) => t + a.windup + a.active + (a.chainAfter ?? a.recovery), 0);

describe('武器資料', () => {
  it.each(Object.values(WEAPONS).map((w) => [w.name, w]))('%s：數值完整，受擊反應有效', (_, w) => {
    for (const a of [...w.attacks, w.heavy, w.dash]) {
      expect(HIT_REACTIONS[a.reaction]).toBeDefined();
      for (const key of ['multiplier', 'windup', 'active', 'recovery', 'poise']) expect(a[key]).toBeGreaterThan(0);
    }
    expect(w.attacks.at(-1).chainAfter).toBeNull();
  });
  it('節奏有實際差異：匕首每段最快、大劍單擊最重、弓射程最遠', () => {
    const first = (id) => WEAPONS[id].attacks[0];
    expect(first('daggers').windup).toBeLessThan(first('sword').windup);
    expect(first('greatsword').windup).toBeGreaterThan(first('sword').windup);
    expect(first('greatsword').multiplier).toBeGreaterThan(first('sword').multiplier * 1.5);
    expect(first('bow').projectile.range).toBeGreaterThan(first('pistol').projectile.range);
  });
});

describe('武器行為', () => {
  it.each(['sword', 'greatsword', 'daggers', 'axe'])('%s 完整連段逐段命中', (id) => {
    const weapon = WEAPONS[id];
    const hits = setup(id, 1.3);
    run(sim, comboTime(weapon) + 0.25, hold);
    expect(hits.slice(0, weapon.attacks.length).map((h) => h.attack.id)).toEqual(weapon.attacks.map((a) => a.id));
  });
  it.each(['bow', 'pistol'])('%s 從近戰打不到的距離以投射物命中', (id) => {
    const hits = setup(id, 8);
    run(sim, 0.25, hold);
    expect(hits).toHaveLength(0);
    run(sim, 1, hold);
    expect(hits.length).toBeGreaterThan(0);
  });
  it('手槍射程有限', () => {
    const hits = setup('pistol', 11.9);
    place(sim, sim.player, 0, -6, 0);
    run(sim, 1.5, hold);
    expect(hits).toHaveLength(0);
  });
  it('遠程普通射擊不會連續鎖住目標', () => {
    setup('pistol', 5);
    let locked = 0;
    let longest = 0;
    run(sim, 6, () => {
      hold();
      locked = sim.enemy.canAct ? 0 : locked + 1 / 60;
      longest = Math.max(longest, locked);
    });
    expect(longest).toBeLessThan(0.8);
  });
  it('戰斧終結技打得到背後', () => {
    const hits = setup('axe', 1.5);
    sim.player.comboIndex = 2;
    sim.player.comboTimer = 1;
    place(sim, sim.enemy, 0, -1.5);
    run(sim, 0.7, (i) => setCommand(sim.player, { attack: i === 0, faceYaw: 0 }));
    expect(hits.map((h) => h.attack.id)).toEqual(['axe_3']);
  });
  it('武器影響移動速度', () => {
    const speed = (weapon) => {
      setup(weapon, 5);
      const { moveSpeed } = sim.player.stats;
      sim.dispose();
      return moveSpeed;
    };
    expect(speed('daggers')).toBeGreaterThan(speed('sword'));
    expect(speed('bow')).toBeLessThan(speed('sword'));
    sim = null;
  });
});

describe('72 種組合', () => {
  it('同屬性同武器的男女是兩名不同的角色：名字、招式、連段、被動與閃避都不同', () => {
    for (const { gender, element, weapon } of allChoices().filter((c) => c.gender === 'female')) {
      const [a, b] = [gender, 'male'].map((g) => createCharacterConfig({ gender: g, element, weapon }));
      expect(a.name).not.toBe(b.name);
      expect(a.passive.id).not.toBe(b.passive.id);
      expect(a.dodge).not.toEqual(b.dodge);
      expect(Object.values(a.skills).filter((id) => Object.values(b.skills).includes(id))).toEqual([]);
      expect(a.combo.map(({ multiplier, windup }) => [multiplier, windup])).not.toEqual(b.combo.map(({ multiplier, windup }) => [multiplier, windup]));
    }
    sim = null;
  });
  it('全部可建立，AI 都能用它造成傷害並施放技能', { timeout: 60_000 }, () => {
    const choices = allChoices();
    expect(new Set(choices.map((c) => createCharacterConfig(c).id)).size).toBe(72);
    for (const [i, choice] of choices.entries()) {
      sim = createBattle({ enemy: choice });
      sim.player.hp = 1e6;
      let casts = 0;
      sim.enemy.hp = 1e6;
      sim.events.on('skillStarted', ({ character }) => character === sim.enemy && (casts += 1));
      addAI(sim, sim.enemy, sim.player, i + 1);
      addAI(sim, sim.player, sim.enemy, i + 500);
      run(sim, 45);
      expect(sim.report.damageTaken, JSON.stringify(choice)).toBeGreaterThan(200);
      expect(casts, JSON.stringify(choice)).toBeGreaterThan(0);
      sim.dispose();
    }
    sim = null;
  });
});
