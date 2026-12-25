import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CHARGE } from '../../src/config/balanceConfig.js';
import { COMBAT_STATE as C } from '../../src/combat/CombatState.js';
import { BURSTS, BURST_COST, RESOURCE_RULES } from '../../src/elements/elementDefinitions.js';
import { PlayerController } from '../../src/controllers/PlayerController.js';
import { LockOnSystem } from '../../src/combat/LockOnSystem.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { WEAPONS } from '../../src/weapons/weaponDefinitions.js';
import { createBattle, fakeInput, place, run, setCommand } from '../helpers.js';

const { heavy: HEAVY, attacks } = WEAPONS.sword;
let sim;
let hits;
const setup = (options) => {
  sim?.dispose();
  sim = createBattle(options);
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, 1.8, Math.PI);
  hits = [];
  sim.events.on('hit', (e) => hits.push(e));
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

describe('屬性資源', () => {
  it('普攻依屬性規則累積，且不超過上限', () => {
    run(sim, 0.5, (i) => setCommand(sim.player, { attack: i === 0 }));
    expect(sim.player.resource.value).toBe(RESOURCE_RULES.fire.basic);
    sim.player.resource.gain(9999);
    expect(sim.player.resource.value).toBe(100);
  });
  it('風靠移動、水靠閃避、土靠重攻擊、雷靠普攻、物理靠整套連段', () => {
    const measure = (element, script, seconds) => {
      setup({ player: { element } });
      run(sim, seconds, script);
      return sim.player.resource.value;
    };
    const rules = RESOURCE_RULES;
    expect(measure('wind', () => setCommand(sim.player, { moveX: 1 }), 2)).toBeGreaterThan(5);
    expect(measure('earth', (i) => setCommand(sim.player, { heavy: i === 0, faceYaw: 0 }), 1)).toBe(rules.earth.heavy);
    expect(measure('thunder', (i) => setCommand(sim.player, { attack: i === 0, faceYaw: 0 }), 0.5)).toBe(rules.thunder.basic);
    expect(measure('physical', () => setCommand(sim.player, { attack: true, faceYaw: 0 }), 2.1)).toBe(rules.physical.basic * 4 + rules.physical.combo);
    const water = measure('water', (i) => {
      setCommand(sim.enemy, { attack: i === 0 });
      setCommand(sim.player, { dodge: i === 8, moveZ: 1 });
    }, 0.5);
    expect(water).toBe(rules.water.evade);
  });
  it.each(Object.keys(BURSTS))('%s 的屬性爆發：消耗資源並產生對應效果', (element) => {
    setup({ player: { element } });
    sim.player.resource.gain(BURST_COST);
    sim.player.hp -= 500;
    let staggered = false;
    sim.events.on('staggered', () => (staggered = true));
    const { hp } = sim.player;
    heavy(9, 1.8);
    const burst = BURSTS[element];
    expect(hits[0].attack.burst).toBe(burst.name);
    if (burst.status) expect(sim.enemy.status.has(burst.status)).toBe(true);
    for (const id of burst.buffs ?? []) expect(sim.player.status.has(id)).toBe(true);
    if (element === 'water') expect(sim.player.hp).toBeGreaterThan(hp);
    if (element === 'physical') expect(staggered).toBe(true); // 滿韌性一擊打到失衡
  });
});

describe('滑鼠操作：左鍵點按普攻、長按重攻擊，右鍵大招', () => {
  let input;
  const player = () => sim.player.attack?.def.id;
  beforeEach(() => {
    input = fakeInput();
    sim.controllers.push(new PlayerController({ character: sim.player, input, lockOn: new LockOnSystem(sim.player, () => []), getCameraYaw: () => 0 }));
  });
  const press = () => { input.held.add('attack'); input.press('attack'); };
  it('點按立刻普攻，不會變成重攻擊', () => {
    press();
    run(sim, 0.05);
    expect(player()).toBe('sword_1');
    run(sim, 0.07);
    input.held.clear();
    run(sim, 0.3);
    expect(player()).toBe('sword_1');
  });
  it('長按改成蓄力，放開才出手；一次長按只出一次', () => {
    press();
    run(sim, 0.8);
    expect(player()).toBe('sword_heavy');
    expect(sim.player.attack.charging).toBe(true);
    input.held.clear();
    run(sim, 0.05);
    expect(sim.player.attack.charging).toBe(false);
    run(sim, 2);
    let heavies = 0;
    sim.events.on('attackStarted', (e) => e.character === sim.player && e.attack.def.heavy && (heavies += 1));
    press();
    run(sim, 5);
    expect(heavies).toBe(1);
  });
  it('連段途中長按，會在可接續時接上重攻擊', () => {
    input.press('attack');
    run(sim, 0.34); // 第一段已經揮出
    press();
    run(sim, 0.9);
    expect(player()).toBe('sword_heavy');
  });
  it('受擊中長按不會動作，恢復後才開始蓄力', () => {
    sim.player.receiveHit({ damage: 1, direction: { x: 0, z: -1 }, knockback: 1 });
    press();
    run(sim, 0.3);
    expect(sim.player.attack).toBeNull();
    run(sim, 0.5);
    expect(player()).toBe('sword_heavy');
  });
  it('右鍵大招要能量滿才施放；E 施放第二技能，指令中沒有防禦', () => {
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
    expect(player()).toBe('fire_2');
  });
});
