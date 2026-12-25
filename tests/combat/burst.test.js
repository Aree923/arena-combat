import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BURSTS, BURST_COST, RESOURCE_RULES } from '../../src/elements/elementDefinitions.js';
import { PlayerController } from '../../src/controllers/PlayerController.js';
import { LockOnSystem } from '../../src/combat/LockOnSystem.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { WEAPONS } from '../../src/weapons/weaponDefinitions.js';
import { createBattle, fakeInput, place, run, setCommand } from '../helpers.js';

let sim;
let hits;
const setup = (options) => {
  sim?.dispose();
  sim = createBattle(options);
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, 1.8, Math.PI);
  sim.enemy.hp = 1e6;
  hits = [];
  sim.events.on('hit', (e) => e.attacker === sim.player && hits.push(e));
};
beforeAll(initPhysics);
beforeEach(() => setup());
afterEach(() => {
  sim.dispose();
  sim = null;
});
/** 直接從連段最後一段開始出手 */
const finisher = (seconds = 1.6) => {
  const { player } = sim;
  player.comboIndex = player.weapon.attacks.length - 1;
  player.comboTimer = 1;
  run(sim, seconds, (i) => setCommand(player, { attack: i === 0, faceYaw: 0 }));
};

describe('沒有重攻擊', () => {
  it('武器、指令與 AI 都沒有重攻擊或蓄力', () => {
    for (const w of Object.values(WEAPONS)) expect(w.heavy).toBeUndefined();
    expect(Object.keys(sim.player.command).join()).not.toMatch(/heavy|charge/i);
  });
});

describe('屬性爆發：整套連段的最後一擊', () => {
  it('資源足夠才觸發並消耗；不足時是普通終結技', () => {
    finisher();
    expect(hits[0].burst).toBeUndefined();
    const base = hits[0].damage;
    setup();
    sim.player.resource.gain(BURST_COST + 10);
    finisher();
    expect(hits[0].burst).toBe('爆炎');
    expect(hits[0].damage / base).toBeCloseTo(BURSTS.fire.multiplier, 1);
    expect(sim.enemy.status.has('burn')).toBe(true);
    expect(sim.player.resource.value).toBeCloseTo(10 + RESOURCE_RULES.fire.basic + RESOURCE_RULES.fire.combo);
  });
  it('連段的前幾段不會觸發', () => {
    sim.player.resource.gain(100);
    run(sim, 0.5, (i) => setCommand(sim.player, { attack: i === 0, faceYaw: 0 }));
    expect(hits[0].burst).toBeUndefined();
  });
  it('起手被打斷時不消耗資源', () => {
    sim.player.resource.gain(60);
    sim.player.comboIndex = 3;
    sim.player.comboTimer = 1;
    run(sim, 0.1, (i) => setCommand(sim.player, { attack: i === 0, faceYaw: 0 }));
    sim.player.receiveHit({ damage: 1, direction: { x: 0, z: -1 }, knockback: 1 });
    run(sim, 0.5, () => setCommand(sim.player));
    expect(sim.player.resource.value).toBeGreaterThanOrEqual(60);
  });
  it('自己有資源用法的角色不觸發共用爆發', () => {
    setup({ player: { element: 'fire', weapon: 'sword', gender: 'male' } });
    sim.player.resource.gain(100);
    finisher();
    expect(hits[0].burst).toBeUndefined();
    expect(sim.player.resource.value).toBeGreaterThan(90);
  });
  it.each(Object.keys(BURSTS))('%s 的屬性爆發有對應效果', (element) => {
    setup({ player: { element } });
    sim.player.resource.gain(BURST_COST);
    sim.player.hp -= 500;
    const { hp } = sim.player;
    const { poise } = sim.enemy;
    finisher();
    const burst = BURSTS[element];
    expect(hits[0].burst).toBe(burst.name);
    if (burst.status) expect(sim.enemy.status.has(burst.status)).toBe(true);
    for (const id of burst.buffs ?? []) expect(sim.player.status.has(id)).toBe(true);
    if (element === 'water') expect(sim.player.hp).toBeGreaterThan(hp);
    if (element === 'physical') expect(poise - sim.enemy.poise).toBeGreaterThan(70); // 削韌加倍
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

describe('屬性資源', () => {
  it('普攻依屬性規則累積，且不超過上限', () => {
    run(sim, 0.5, (i) => setCommand(sim.player, { attack: i === 0 }));
    expect(sim.player.resource.value).toBe(RESOURCE_RULES.fire.basic);
    sim.player.resource.gain(9999);
    expect(sim.player.resource.value).toBe(100);
  });
  it('風靠移動、水靠閃避、雷靠普攻、土與物理靠整套連段', () => {
    const measure = (element, script, seconds) => {
      setup({ player: { element } });
      run(sim, seconds, script);
      return sim.player.resource.value;
    };
    const rules = RESOURCE_RULES;
    expect(measure('wind', () => setCommand(sim.player, { moveX: 1 }), 2)).toBeGreaterThan(5);
    expect(measure('thunder', (i) => setCommand(sim.player, { attack: i === 0, faceYaw: 0 }), 0.5)).toBe(rules.thunder.basic);
    for (const id of ['earth', 'physical']) expect(measure(id, () => setCommand(sim.player, { attack: true, faceYaw: 0 }), 2.1)).toBe(rules[id].basic * 4 + rules[id].combo);
    const water = measure('water', (i) => {
      setCommand(sim.enemy, { attack: i === 0 });
      setCommand(sim.player, { dodge: i === 8, moveZ: 1 });
    }, 0.5);
    expect(water).toBe(rules.water.evade);
  });
});

it('滑鼠右鍵對應大招：能量滿才施放；E 施放第二技能，指令中沒有防禦', () => {
  const input = fakeInput();
  sim.controllers.push(new PlayerController({ character: sim.player, input, lockOn: new LockOnSystem(sim.player, () => []), getCameraYaw: () => 0 }));
  expect(Object.keys(sim.player.command)).not.toContain('guard');
  input.press('ultimate');
  run(sim, 0.1);
  expect(sim.player.attack).toBeNull();
  sim.player.skills.gainEnergy(100);
  input.press('ultimate');
  run(sim, 0.1);
  expect(sim.player.attack.def.slot).toBe('ultimate');
  run(sim, 3);
  input.press('skill2');
  run(sim, 0.1);
  expect(sim.player.attack.def.id).toBe('fire_2');
});
