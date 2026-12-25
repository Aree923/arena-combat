import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { COMBAT_STATE as C } from '../../src/combat/CombatState.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { addAI, createBattle, place, run, setCommand } from '../helpers.js';

const kitOf = (id) => {
  const [element, weapon, gender] = id.split('_');
  return { element, weapon, gender };
};
let sim;
let hits;
beforeAll(initPhysics);
afterEach(() => sim?.dispose());
const setup = (id, distance) => {
  sim = createBattle({ player: kitOf(id) });
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, distance, Math.PI);
  sim.enemy.hp = 1e6;
  hits = [];
  sim.events.on('hit', (e) => e.attacker === sim.player && hits.push(e));
};
const cast = (slot, seconds) => run(sim, seconds, (i) => setCommand(sim.player, { [slot]: i === 0, faceYaw: 0 }));
const combo = (seconds) => run(sim, seconds, () => setCommand(sim.player, { attack: true, faceYaw: 0 }));
const wait = (seconds, enemy = {}) => run(sim, seconds, () => { setCommand(sim.player, { faceYaw: 0 }); setCommand(sim.enemy, enemy); });
const count = (id) => hits.filter((h) => h.attack.id === id).length;
const gap = () => Math.hypot(sim.enemy.position.x - sim.player.position.x, sim.enemy.position.z - sim.player.position.z);

describe('已完成的專屬角色', () => {
  const all = Object.values(CHARACTER_DATABASE);
  it('火屬性十二名全部完成；招式、連段、被動與閃避互不共用', () => {
    expect(all.map((c) => c.number)).toEqual([19, 8, 27, 40, 53, 72, 20, 21, 22, 23, 24, 55, 56, 57, 58, 59, 60]);
    expect(all.filter((c) => c.id.startsWith('fire_'))).toHaveLength(12);
    expect(new Set(all.map((c) => c.id)).size).toBe(all.length);
    expect(new Set(all.flatMap((c) => Object.values(c.skills))).size).toBe(all.length * 3);
    expect(new Set(all.flatMap((c) => c.combo.map((a) => a.id))).size).toBe(all.reduce((n, c) => n + c.combo.length, 0));
    for (const key of ['name', 'playstyle', 'role']) expect(new Set(all.map((c) => c[key])).size, key).toBe(all.length);
    expect(new Set(all.map((c) => c.passive.id)).size).toBe(all.length);
    expect(new Set(all.map((c) => c.dodge.name)).size).toBe(all.length);
    for (const c of all) for (const id of Object.values(c.skills)) expect(SKILLS[id].summary, id).toBeTruthy();
  });
  it.each(all)('$name：整套連段每一段都打得出來且命中', ({ id, combo: attacks }) => {
    setup(id, id.includes('bow') || id.includes('pistol') ? 4 : 1.5);
    const started = [];
    sim.events.on('attackStarted', (e) => started.push(e.attack.def.id));
    combo(4);
    expect(started.slice(0, attacks.length)).toEqual(attacks.map((a) => a.id));
    for (const a of attacks) expect(count(a.id), a.id).toBeGreaterThan(0);
  });
  it.each(all)('$name：AI 會用到兩個技能、終極、重攻擊與連段終結', ({ id, skills, combo: attacks }) => {
    sim = createBattle({ enemy: kitOf(id) });
    sim.player.hp = sim.enemy.hp = 1e6;
    addAI(sim, sim.enemy, sim.player, 4);
    addAI(sim, sim.player, sim.enemy, 9);
    const used = new Set();
    sim.events.on('skillStarted', (e) => e.character === sim.enemy && used.add(e.skill.id));
    sim.events.on('attackStarted', (e) => e.character === sim.enemy && used.add(e.attack.def.id));
    const wanted = [...Object.values(skills), sim.enemy.weapon.heavy.id, attacks.at(-1).id];
    for (let i = 0; i < 5 && !wanted.every((id) => used.has(id)); i++) run(sim, 60);
    for (const id of wanted) expect(used, id).toContain(id);
  });
});

describe('08 雷羽・伊森', () => {
  const ID = 'thunder_bow_male';
  it('被動：箭矢疊加雷印，最多三層，時間到會消失', () => {
    setup(ID, 6);
    combo(1);
    expect(sim.enemy.status.stacks('thunder_mark')).toBeGreaterThanOrEqual(1);
    combo(4);
    expect(sim.enemy.status.stacks('thunder_mark')).toBe(3);
    wait(9);
    expect(sim.enemy.status.has('thunder_mark')).toBe(false);
  });
  it('Q：雷印越多傳導越多次，並消耗雷印', () => {
    const arcs = (marks) => {
      setup(ID, 6);
      for (let i = 0; i < marks; i++) sim.enemy.status.apply('thunder_mark', sim.player);
      cast('skill1', 2);
      expect(sim.enemy.status.stacks('thunder_mark')).toBe(0);
      const n = count('ethan_arc');
      sim.dispose();
      return n;
    };
    expect(arcs(0)).toBe(1);
    expect(arcs(3)).toBe(4);
    setup(ID, 6);
  });
  it('E：向後躍開並留下雷羽陣，踏入會麻痺', () => {
    setup(ID, 1.6);
    cast('skill2', 0.7);
    expect(gap()).toBeGreaterThan(5);
    expect(count('ethan_leap')).toBeGreaterThan(0);
    place(sim, sim.enemy, 0, 0);
    wait(0.8);
    expect(sim.enemy.status.has('shock')).toBe(true);
  });
  it('R：雷雲追人並連續降雷，最後審判擊退', () => {
    setup(ID, 6);
    sim.player.skills.gainEnergy(100);
    cast('ultimate', 7);
    expect(count('ethan_bolt')).toBeGreaterThanOrEqual(5);
    expect(hits.at(-1).attack).toMatchObject({ id: 'ethan_judgement', reaction: 'knockback' });
  });
  it('閃避成功會替對手加上雷印', () => {
    setup(ID, 1.6);
    run(sim, 0.8, (i) => {
      setCommand(sim.enemy, { attack: i === 0, faceYaw: Math.PI });
      setCommand(sim.player, { dodge: i === 9, moveX: 1 });
    });
    expect(sim.report.evades).toBe(1);
    expect(sim.enemy.status.stacks('thunder_mark')).toBe(1);
  });
});

describe('27 山嶽・多恩', () => {
  const ID = 'earth_greatsword_male';
  it('被動：HP 高於六成時傷害與削韌提高', () => {
    const first = (ratio) => {
      setup(ID, 1.8);
      sim.player.hp = sim.player.stats.maxHp * ratio;
      wait(0.1);
      combo(0.6);
      const { damage } = hits[0];
      sim.dispose();
      return damage;
    };
    expect(first(1) / first(0.5)).toBeCloseTo(1.12, 1);
    setup(ID, 1.8);
  });
  it('Q：石柱牢籠走不出去，閃避可以穿出', () => {
    const escape = (dodge) => {
      setup(ID, 5);
      cast('skill1', 1.4);
      const [cage] = sim.combat.hazards.zones;
      expect(cage.def.zone.cage).toBe(true);
      run(sim, 1.3, (i) => { setCommand(sim.player); setCommand(sim.enemy, { moveX: 1, dodge: dodge && i === 30 }); });
      const d = Math.hypot(sim.enemy.position.x - cage.position.x, sim.enemy.position.z - cage.position.z);
      sim.dispose();
      return d;
    };
    expect(escape(false)).toBeLessThan(2.9);
    expect(escape(true)).toBeGreaterThan(3.5);
    setup(ID, 5);
  });
  it('E：突進途中受擊不會中斷', () => {
    setup(ID, 6);
    cast('skill2', 0.4);
    sim.player.receiveHit({ damage: 50, direction: { x: 0, z: -1 }, knockback: 5 });
    expect(sim.player.state.current).toBe(C.CASTING);
    wait(0.5);
    expect(count('dorn_charge')).toBe(1);
    expect(hits[0].attack.reaction).toBe('knockback');
  });
  it('R：四根岩柱之後山崩', () => {
    setup(ID, 5);
    sim.player.skills.gainEnergy(100);
    cast('ultimate', 4);
    expect(count('dorn_colossus')).toBe(4);
    expect(hits.at(-1).attack.id).toBe('dorn_quake');
  });
  it('終結技震出餘震；閃避起步踏出震波', () => {
    setup(ID, 4.4);
    combo(0);
    sim.player.comboIndex = 2;
    sim.player.comboTimer = 1;
    run(sim, 1.4, (i) => setCommand(sim.player, { attack: i === 0, faceYaw: 0 }));
    expect(count('dorn_shock')).toBeGreaterThan(0);
    place(sim, sim.player, 0, 0, 0);
    place(sim, sim.enemy, 0, 1, Math.PI);
    wait(1);
    run(sim, 0.6, (i) => setCommand(sim.player, { dodge: i === 0, moveZ: -1 }));
    expect(count('dorn_step')).toBe(1);
  });
});

describe('40 幻風・莉絲', () => {
  const ID = 'wind_daggers_female';
  it('被動：閃避後的下一次普攻多一道風影，只觸發一次', () => {
    setup(ID, 1.5);
    combo(0.5);
    expect(count('lise_shadow')).toBe(0);
    wait(1);
    run(sim, 0.7, (i) => setCommand(sim.player, { dodge: i === 0, moveX: 1 }));
    expect(sim.player.status.has('wind_shadow')).toBe(true);
    place(sim, sim.player, 0, 0, 0);
    place(sim, sim.enemy, 0, 1.4, Math.PI);
    combo(0.9);
    expect(count('lise_shadow')).toBe(1);
    expect(sim.player.status.has('wind_shadow')).toBe(false);
  });
  it('Q：分身自行攻擊，本體同時可以行動', () => {
    setup(ID, 3);
    cast('skill1', 0.6);
    const { z } = sim.player.position;
    run(sim, 2.6, () => setCommand(sim.player, { moveZ: -1 }));
    expect(count('lise_twin')).toBeGreaterThanOrEqual(5);
    expect(sim.player.position.z).toBeLessThan(z - 5);
  });
  it('E：瞬移到目標背後攻擊；太遠時到不了，也不會離開場地', () => {
    setup(ID, 5);
    cast('skill2', 0.6);
    expect(sim.player.position.z).toBeGreaterThan(sim.enemy.position.z);
    expect(count('lise_blink')).toBe(1);
    wait(8);
    place(sim, sim.player, 0, -12, 0);
    place(sim, sim.enemy, 0, 12, Math.PI);
    cast('skill2', 0.5);
    expect(sim.player.position.z).toBeLessThan(-3);
    wait(8);
    place(sim, sim.player, 0, 9, 0);
    place(sim, sim.enemy, 0, 12.9, Math.PI);
    cast('skill2', 0.5);
    expect(Math.hypot(sim.player.position.x, sim.player.position.z)).toBeLessThanOrEqual(13.001);
  });
  it('R：九道殘影，最後一道擊退', () => {
    setup(ID, 3);
    sim.player.skills.gainEnergy(100);
    cast('ultimate', 3);
    expect(count('lise_myriad')).toBe(9);
    expect(hits.at(-1).attack.reaction).toBe('knockback');
  });
});

describe('53 雨星・艾米', () => {
  const ID = 'water_pistol_female';
  it('被動：對手在自己的水域中時傷害提高 20%', () => {
    setup(ID, 5);
    combo(0.35);
    const dry = hits[0].damage;
    wait(1);
    cast('skill1', 0.8);
    hits.length = 0;
    combo(0.35);
    expect(hits[0].damage / dry).toBeCloseTo(1.2, 1);
    expect(sim.enemy.status.has('soaked')).toBe(true);
  });
  it('E：水泡緩慢追蹤，命中後禁錮', () => {
    setup(ID, 6);
    cast('skill2', 0.4);
    place(sim, sim.enemy, 1.6, 6);
    wait(1.4);
    expect(count('amy_bubble')).toBe(1);
    expect(sim.enemy.status.has('rooted')).toBe(true);
  });
  it('R：暴雨追人並回復自身', () => {
    setup(ID, 5);
    sim.player.skills.gainEnergy(100);
    sim.player.hp -= 500;
    const { hp } = sim.player;
    cast('ultimate', 7);
    expect(count('amy_drop')).toBeGreaterThanOrEqual(5);
    expect(count('amy_burst')).toBe(1);
    expect(sim.player.hp).toBeGreaterThan(hp);
  });
  it('閃避留下水窪，也算自己的水域', () => {
    setup(ID, 8);
    run(sim, 0.2, (i) => setCommand(sim.player, { dodge: i === 0, moveX: 1 }));
    expect(sim.combat.hazards.zones[0].def.id).toBe('amy_puddle');
    place(sim, sim.player, 0, 0, 0);
    wait(0.05);
    expect(sim.player.bonus.damage).toBe(1.2);
    wait(3);
    expect(sim.player.bonus.damage).toBe(1);
  });
});

describe('72 戰歌・蕾雅', () => {
  const ID = 'physical_axe_female';
  it('被動：重攻擊大量累積戰意，達 50 後削韌提高', () => {
    setup(ID, 1.8);
    run(sim, 1.6, (i) => setCommand(sim.player, { heavy: i === 0, faceYaw: 0 }));
    expect(sim.player.resource.value).toBeGreaterThanOrEqual(30);
    expect(sim.player.bonus.poise).toBe(1);
    sim.player.resource.value = 60;
    wait(0.1);
    expect(sim.player.bonus.poise).toBe(1.25);
  });
  it('Q：戰意越多傷害越高，並消耗戰意', () => {
    const damage = (will) => {
      setup(ID, 2.5);
      sim.player.resource.value = will;
      cast('skill1', 1);
      expect(sim.player.resource.value).toBeLessThan(20);
      const total = hits[0].damage;
      sim.dispose();
      return total;
    };
    expect(damage(60) / damage(0)).toBeCloseTo(1.8, 1);
    setup(ID, 2.5);
  });
  it('E：飛斧去程與回程各命中一次，然後回到手上', () => {
    setup(ID, 5);
    cast('skill2', 2.4);
    expect(count('leia_throw')).toBe(2);
    expect(sim.combat.hazards.projectiles).toHaveLength(0);
  });
  it('飛斧到達場地邊緣會折返', () => {
    setup(ID, 5);
    place(sim, sim.player, 0, 8, 0);
    place(sim, sim.enemy, 10, 0, 0);
    cast('skill2', 0.75);
    expect(sim.combat.hazards.projectiles[0]?.returning).toBe(true);
    wait(1.2);
    expect(sim.combat.hazards.projectiles).toHaveLength(0);
  });
  it('R：把人拉近後三重衝擊；戰意歸零', () => {
    setup(ID, 5);
    sim.player.skills.gainEnergy(100);
    sim.player.resource.value = 100;
    cast('ultimate', 1.15);
    expect(gap()).toBeLessThan(4.3);
    wait(1.6);
    expect(count('leia_anthem')).toBe(3);
    expect(hits.at(-1).attack.reaction).toBe('knockback');
  });
});
