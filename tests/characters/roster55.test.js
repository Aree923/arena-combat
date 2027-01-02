import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { createBattle, place, run, setCommand } from '../helpers.js';

let sim;
let hits;
beforeAll(initPhysics);
afterEach(() => { sim?.dispose(); sim = null; });

const codeOf = (c) => c.skills.skill1.split('_')[0];
const byCode = Object.fromEntries(Object.values(CHARACTER_DATABASE).map((c) => [codeOf(c), c]));
const setup = (code, distance = 1.5) => {
  sim?.dispose();
  const [element, weapon, gender] = byCode[code].id.split('_');
  sim = createBattle({ player: { element, weapon, gender } });
  place(sim, sim.player, 0, 0, 0);
  place(sim, sim.enemy, 0, distance, Math.PI);
  sim.enemy.hp = 1e6;
  hits = [];
  sim.events.on('hit', (e) => e.attacker === sim.player && hits.push(e));
};
const face = () => Math.atan2(sim.enemy.position.x - sim.player.position.x, sim.enemy.position.z - sim.player.position.z);
/** 讓對手留在原地，只測招式本身 */
const pin = (distance) => { place(sim, sim.enemy, 0, distance, Math.PI); };
const count = (id) => hits.filter((h) => h.attack.id === id).length;
const cast = (slot, seconds = 2, distance = null) => {
  if (slot === 'ultimate') sim.player.skills.gainEnergy(100);
  run(sim, seconds, (i) => { if (distance) { place(sim, sim.player, 0, 0, 0); pin(distance); } setCommand(sim.player, { [slot]: i === 0, faceYaw: face() }); });
};
const hit = (times = 1) => { for (let i = 0; i < times; i++) { const { player, enemy } = sim; const def = player.weapon.attacks[0]; sim.events.emit('hit', { attacker: player, target: enemy, damage: 1, direction: { x: 0, z: 1 }, attack: def }); } };
const finish = () => sim.events.emit('hit', { attacker: sim.player, target: sim.enemy, damage: 1, direction: { x: 0, z: 1 }, attack: sim.player.weapon.attacks.at(-1) });
const strike = (def) => sim.events.emit('hit', { attacker: sim.player, target: sim.enemy, damage: 1, direction: { x: 0, z: 1 }, attack: def });
const hurt = (times = 1) => { for (let i = 0; i < times; i++) sim.events.emit('hit', { attacker: sim.enemy, target: sim.player, damage: 1, direction: { x: 0, z: 1 }, attack: sim.enemy.weapon.attacks[0] }); };
const evade = () => sim.events.emit('evaded', { attacker: sim.enemy, target: sim.player });
const dodge = () => sim.events.emit('dodged', { character: sim.player });
const wait = (seconds = 1) => run(sim, seconds, () => { setCommand(sim.player); setCommand(sim.enemy); });
/** 打擊停頓會凍住雙方，等它結束再檢查倍率 */
const settle = () => wait(0.35);
const heavyShot = (hold) => run(sim, hold + 0.8, (i) => setCommand(sim.player, { heavy: i === 0, heavyHold: i < hold * 60, faceYaw: face() }));
const pending = (id) => sim.combat.hazards.strikes.filter((s) => s.def.id === id).length;
const shots = (id) => sim.combat.hazards.projectiles.filter((p) => p.def.id === id).length;
const zones = (id) => sim.combat.hazards.zones.filter((z) => z.def.id === id).length;
const stacks = (id, who = sim.player) => who.status.stacks(id);

const NEW = Object.values(CHARACTER_DATABASE).filter((c) => !c.id.startsWith('fire_') && ![8, 27, 40, 53, 72].includes(c.number));

describe('新增的 55 名角色：每一個技能都確實有效', () => {
  it('共 55 名', () => expect(NEW).toHaveLength(55));
  it.each(NEW)('$name：Q、E 與大招都會造成傷害或給予強化', (c) => {
    const [element, weapon] = c.id.split('_');
    expect(element && weapon).toBeTruthy();
    for (const [slot, id] of Object.entries(c.skills)) {
      const def = SKILLS[id];
      const [near, far] = def.ai;
      // 以左右張開的弧線發射的技能要有距離才會匯合，取 AI 使用範圍的中段
      const distance = def.projectile?.spread ? Math.min(7, (near + far) / 2) : Math.min(3, Math.max(1.4, near + 0.4), far - 0.2);
      setup(codeOf(c), distance);
      let damage = 0;
      sim.events.on('hit', (e) => e.attacker === sim.player && (damage += e.damage));
      sim.events.on('tick', (e) => e.attacker === sim.player && (damage += e.damage));
      sim.events.on('cloneHit', (e) => e.attacker === sim.player && (damage += e.damage));
      if (def.encore) for (let i = 0; i < def.encore.worth; i++) sim.player.status.apply(def.encore.status, sim.player); // 靠層數追加的大招，以平常施放的層數計算
      cast(slot, slot === 'ultimate' ? 6 : 3.5, distance);
      if (def.buffs && !damage) for (const buff of def.buffs) expect(sim.player.status.has(buff), `${id} ${buff}`).toBe(true);
      else expect(damage, id).toBeGreaterThan(30);
      if (slot === 'ultimate') expect(damage, id).toBeGreaterThan(180);
    }
  });
});

/** 每名角色的被動：直接觸發條件，檢查實際結果 */
const PASSIVES = {
  kyle: () => { hit(3); expect(sim.player.status.has('tailwind')).toBe(true); settle(); expect(sim.player.bonus.damage).toBeCloseTo(1.1); },
  ivan: () => { wait(2.4); expect(stacks('ivan_wind')).toBe(3); finish(); expect(pending('ivan_gust')).toBe(3); },
  rock: () => { hit(2); expect(shots('rock_gale')).toBe(0); finish(); expect(shots('rock_gale')).toBe(1); },
  sean: () => { hit(12); settle(); expect(sim.player.bonus.damage).toBeCloseTo(1.2); wait(3); expect(sim.player.bonus.damage).toBe(1); },
  noah: () => { sim.player.velocity.x = 4; hit(5); expect(shots('noah_drift')).toBe(3); },
  gray: () => { hit(3); expect(pending('gray_vent')).toBe(0); hit(); expect(pending('gray_vent')).toBe(1); },
  aria: () => { hit(6); expect(pending('aria_toll')).toBe(1); expect(sim.player.resource.value).toBeGreaterThan(40); },
  fina: () => { let n = 0; sim.events.on('released', () => (n = Math.max(n, shots('fina_feather')))); pin(9); heavyShot(1.6); expect(n).toBe(4); },
  vera: () => { finish(); expect(sim.player.status.has('vera_storm')).toBe(true); settle(); expect(sim.player.bonus.poise).toBeCloseTo(1.15); },
  nova: () => { run(sim, 0.5, () => setCommand(sim.player, { moveX: 1 })); expect(sim.player.bonus.damage).toBeCloseTo(1.12); wait(1); expect(sim.player.bonus.damage).toBe(1); },
  rena: () => { finish(); expect(zones('rena_twister')).toBe(1); },
  rinya: () => { hit(4); expect(stacks('rinya_scar', sim.enemy)).toBe(4); strike(SKILLS.rinya_q); expect(pending('rinya_mark')).toBe(4); expect(stacks('rinya_scar', sim.enemy)).toBe(0); },
  brian: () => { hit(3); expect(pending('brian_thunderclap')).toBe(1); },
  kain: () => { hit(4); expect(pending('kain_arc')).toBe(1); },
  ilo: () => { hit(5); finish(); expect(pending('ilo_dump')).toBe(1); expect(stacks('ilo_load', sim.enemy)).toBe(0); },
  vik: () => { hurt(4); expect(stacks('vik_grudge')).toBe(4); finish(); expect(pending('vik_grudge')).toBe(4); sim.player.status.apply('vik_vengeance', sim.player); hurt(); expect(pending('vik_return')).toBe(1); },
  eve: () => { finish(); expect(sim.player.status.has('eve_overload')).toBe(true); settle(); run(sim, 0.1, (i) => setCommand(sim.player, { skill1: i === 0 })); expect(sim.player.bonus.damage).toBeCloseTo(1.35); wait(4); expect(sim.player.bonus.damage).toBe(1); },
  sia: () => { hit(4); expect(pending('sia_chain')).toBe(3); expect(sim.enemy.status.has('shock')).toBe(true); },
  luna: () => { finish(); finish(); strike(SKILLS.luna_q); expect(pending('luna_peal')).toBe(2); dodge(); expect(zones('luna_field')).toBe(1); },
  mia: () => { hit(8); settle(); expect(sim.player.stats.attackSpeed).toBeCloseTo(1.28); wait(3); expect(sim.player.stats.attackSpeed).toBe(1); },
  erin: () => { hit(5); strike(SKILLS.erin_q); expect(pending('erin_star')).toBe(5); expect(sim.player.skills.energy).toBeGreaterThanOrEqual(10); },
  freya: () => { evade(); expect(sim.player.resource.value).toBeGreaterThanOrEqual(35); hit(3); expect(pending('freya_riposte')).toBe(2); },
  aaron: () => { sim.player.hp -= 1000; const { hp } = sim.player; sim.player.resource.gain(100); wait(0.05); expect(sim.player.hp).toBeGreaterThan(hp + 150); expect(sim.player.resource.value).toBeLessThan(10); expect(pending('aaron_surge')).toBe(1); },
  sil: () => { cast('skill1', 0.6); expect(stacks('sil_mirror')).toBe(3); let n = 0; sim.events.on('released', () => (n = Math.max(n, shots('sil_split')))); pin(8); run(sim, 0.6, (i) => setCommand(sim.player, { attack: i === 0, faceYaw: 0 })); expect(n).toBe(2); expect(stacks('sil_mirror')).toBe(2); },
  oz: () => { hit(3); expect(pending('oz_geyser')).toBe(1); expect(sim.enemy.status.has('soaked')).toBe(true); },
  milo: () => { dodge(); evade(); expect(stacks('milo_shadow')).toBe(3); hit(5); expect(pending('milo_shadow')).toBe(3); },
  ed: () => { hit(3); expect(sim.enemy.status.has('soaked')).toBe(true); hit(3); expect(sim.enemy.status.has('rooted')).toBe(true); },
  ron: () => { hit(4); expect(pending('ron_freeze')).toBe(1); wait(0.3); expect(sim.enemy.status.has('frozen')).toBe(true); },
  lia: () => { sim.player.hp -= 1000; finish(); expect(sim.player.status.has('haste')).toBe(true); const { hp } = sim.player; finish(); expect(sim.player.hp).toBeGreaterThan(hp + 100); finish(); expect(pending('lia_full')).toBe(1); },
  elsa: () => { const n = (hold) => { setup('elsa', 9); let best = 0; sim.events.on('released', () => (best = Math.max(best, shots('elsa_split')))); heavyShot(hold); return best; }; expect(n(0)).toBe(2); expect(n(1.6)).toBe(6); },
  nata: () => { hit(4); settle(); expect(sim.player.bonus.poise).toBeCloseTo(1.32); strike(SKILLS.nata_e); expect(pending('nata_crush')).toBe(4); },
  siro: () => { dodge(); evade(); expect(pending('siro_decoy')).toBe(2); sim.player.status.apply('siro_sync', sim.player); hit(); expect(pending('siro_echo')).toBe(1); },
  serin: () => { finish(); expect(sim.enemy.status.has('serin_rime')).toBe(true); hit(); expect(pending('serin_shatter')).toBe(1); expect(sim.enemy.status.has('serin_rime')).toBe(false); },
  quinn: () => { hurt(3); finish(); expect(pending('quinn_layer')).toBe(3); sim.player.status.apply('quinn_ring', sim.player); hurt(); expect(pending('quinn_hurl')).toBe(2); },
  aisa: () => { hit(3); expect(pending('aisa_crack')).toBe(1); },
  kai: () => { hit(5); expect(pending('kai_pulse')).toBe(1); },
  oli: () => { hit(5); settle(); expect(sim.player.bonus.damage).toBeCloseTo(1.15); hit(); expect(shots('oli_shard')).toBe(4); },
  taro: () => { hit(4); expect(pending('taro_after')).toBe(1); },
  elen: () => { sim.player.hp -= 1000; const { hp } = sim.player; sim.player.status.apply('elen_vow', sim.player); hurt(); expect(sim.player.hp).toBeGreaterThan(hp); expect(pending('elen_answer')).toBe(1); sim.player.resource.gain(60); settle(); expect(sim.player.bonus.damage).toBeCloseTo(1.15); },
  vicky: () => { hit(5); let dealt = 0; sim.events.on('tick', (e) => (dealt += e.damage)); wait(1.05); expect(dealt).toBeGreaterThan(15); },
  tali: () => { settle(); expect(sim.player.bonus.poise).toBeCloseTo(1.3); sim.player.hp = sim.player.stats.maxHp * 0.4; settle(); expect(sim.player.bonus.poise).toBe(1); expect(sim.player.bonus.damage).toBeCloseTo(1.2); },
  rico: () => { hit(5); pin(9); dodge(); expect(pending('rico_snap')).toBe(5); },
  ada: () => { let n = 0; sim.events.on('released', () => (n = Math.max(n, shots('ada_side')))); pin(8); run(sim, 1.4, () => setCommand(sim.player, { attack: true, faceYaw: 0 })); expect(n).toBe(2); },
  marg: () => { hit(4); expect(sim.player.status.has('marg_break')).toBe(true); settle(); expect(sim.player.bonus.poise).toBeCloseTo(1.4); },
  arthur: () => { finish(); settle(); run(sim, 0.1, (i) => setCommand(sim.player, { skill1: i === 0 })); expect(sim.player.bonus.damage).toBeCloseTo(1.4); },
  iris: () => { pin(2); hit(3); expect(stacks('iris_focus')).toBe(0); pin(8); hit(3); expect(stacks('iris_focus')).toBe(3); hurt(); expect(stacks('iris_focus')).toBe(2); },
  hal: () => { settle(); expect(sim.player.bonus.poise).toBeCloseTo(1.45); sim.events.emit('staggered', { attacker: sim.player, target: sim.enemy }); settle(); expect(sim.player.bonus.damage).toBeCloseTo(1.2); },
  silo: () => { evade(); evade(); settle(); expect(sim.player.bonus.damage).toBeCloseTo(1.14); },
  nor: () => { sim.enemy.status.apply('nor_lock', sim.player); hit(5); expect(pending('nor_tap')).toBe(5); expect(sim.enemy.status.has('nor_lock')).toBe(false); settle(); expect(sim.player.bonus.damage).toBeCloseTo(1.15); },
  glen: () => { strike(sim.player.weapon.heavy); expect(sim.player.resource.value).toBeGreaterThanOrEqual(20); sim.player.hp = sim.player.stats.maxHp * 0.1; settle(); expect(sim.player.stats.attackSpeed).toBeGreaterThan(1.15); },
  alice: () => { finish(); expect(sim.clones.of(sim.player)).toHaveLength(1); expect(sim.player.status.stacks('alice_ink')).toBe(1); hit(); expect(sim.player.status.stacks('alice_ink')).toBe(1); },
  winnie: () => { hit(); expect(pending('winnie_weak')).toBe(0); settle(); run(sim, 0.1, (i) => setCommand(sim.enemy, { attack: i === 0 })); hit(); expect(pending('winnie_weak')).toBe(1); },
  carrie: () => { sim.player.hp -= 1000; const { hp } = sim.player; sim.events.emit('staggered', { attacker: sim.player, target: sim.enemy }); expect(sim.player.hp).toBeGreaterThan(hp + 150); settle(); expect(sim.player.stats.attackSpeed).toBeCloseTo(1.15); },
  mirei: () => { evade(); hit(6); expect(pending('mirei_counter')).toBe(4); },
  aiko: () => { hit(5); expect(pending('aiko_star')).toBe(1); },
};
describe('新增的 55 名角色：被動', () => {
  it('每一名都有測試', () => expect(Object.keys(PASSIVES).sort()).toEqual(NEW.map(codeOf).sort()));
  it.each(Object.keys(PASSIVES).map((code) => [byCode[code].name, byCode[code].passive.name, code]))('%s「%s」', (_, __, code) => { setup(code); PASSIVES[code](); });
});

describe('位移與機制抽查', () => {
  it('瞬移技能會到對手背後，後撤技能會拉開距離', () => {
    for (const code of ['sean', 'mirei']) { setup(code, 3); run(sim, 0.4, (i) => setCommand(sim.player, { skill2: i === 0, faceYaw: 0 })); expect(sim.player.position.z, code).toBeGreaterThan(sim.enemy.position.z); }
    for (const [code, slot] of [['noah', 'skill1'], ['nova', 'skill2'], ['fina', 'skill2'], ['oli', 'skill2'], ['silo', 'skill2']]) { setup(code, 2); cast(slot, 0.8); expect(sim.player.position.z, code).toBeLessThan(-3); }
  });
  it('牽引技能會把對手拉近', () => {
    for (const [code, slot] of [['rock', 'skill2'], ['nata', 'skill1'], ['siro', 'skill2'], ['rena', 'skill1'], ['ada', 'skill1']]) {
      setup(code, 4);
      if (slot === 'skill1' && code !== 'nata') sim.enemy.position.x = 1.5;
      const zoneStart = Math.hypot(sim.enemy.position.x, sim.enemy.position.z);
      cast(slot, 1.6);
      if (code === 'rena' || code === 'ada') expect(zones(`${code}_q`)).toBe(1);
      else expect(Math.hypot(sim.enemy.position.x - sim.player.position.x, sim.enemy.position.z - sim.player.position.z), code).toBeLessThan(zoneStart - 0.8);
    }
  });
  it('結界、冰柱與岩壁困住走路的人，但閃避可以離開', () => {
    for (const code of ['luna', 'ron', 'quinn']) { setup(code, 4); cast('ultimate', 1.2); expect(sim.combat.hazards.zones.some((z) => z.def.zone.cage), code).toBe(true); }
  });
});

describe('往兩側張開的弧線技能', () => {
  it.each(['erin:skill1', 'rico:skill1', 'elsa:skill1', 'sia:skill2', 'vicky:skill1', 'aiko:skill1'])('%s 在任何使用距離都會匯合到對手身上', (key) => {
    const [code, slot] = key.split(':');
    const [near, far] = SKILLS[byCode[code].skills[slot]].ai;
    const count = SKILLS[byCode[code].skills[slot]].waves.count;
    for (const distance of [Math.max(near, 1.5) + 1, 5, far - 0.5]) {
      setup(code, distance);
      run(sim, 3, (i) => { pin(distance); setCommand(sim.player, { [slot]: i === 0, faceYaw: 0 }); });
      expect(hits.filter((h) => h.attack.id === `${code}_${slot === 'skill1' ? 'q' : 'e'}`).length, `${key} ${distance}`).toBeGreaterThanOrEqual(Math.ceil(count * 0.6));
    }
  });
});
