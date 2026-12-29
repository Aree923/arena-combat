import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { skillReach } from '../../src/ai/skillReach.js';
import { CHARACTER_DATABASE } from '../../src/characters/characterDatabase.js';
import { createCharacterConfig } from '../../src/characters/characterFactory.js';
import { BattleSimulation } from '../../src/combat/BattleSimulation.js';
import { BOSS_POISE, HIT_REACTIONS, POISE } from '../../src/config/balanceConfig.js';
import { AIController } from '../../src/controllers/AIController.js';
import { createRng } from '../../src/core/math.js';
import { initPhysics } from '../../src/physics/PhysicsWorld.js';
import { StageBattle, stageFighters } from '../../src/pve/StageBattle.js';
import { bossProfile } from '../../src/pve/bossProfiles.js';
import { boostBossSkills } from '../../src/pve/bossSkills.js';
import { stageEffects, wardOf } from '../../src/pve/stageEffects.js';
import { REGIONS, STAGES, parseId } from '../../src/pve/stages.js';
import { SKILLS } from '../../src/skills/skillDefinitions.js';
import { WEAPONS } from '../../src/weapons/weaponDefinitions.js';
import { createBattle, place, run, setCommand } from '../helpers.js';

const IDS = Object.keys(CHARACTER_DATABASE);
const weaponOf = (id) => parseId(id).weapon;
const isRanged = (id) => /bow|pistol/.test(weaponOf(id));
const pick = (id) => { const { element, weapon, gender } = parseId(id); return { element, weapon, gender }; };
let sim;
beforeAll(initPhysics);
afterEach(() => { sim?.dispose(); sim = null; });

describe('遠程的射程與血量', () => {
  it.each(IDS.filter(isRanged))('%s：普通射擊打不到場地另一端', (id) => {
    const config = createCharacterConfig(pick(id));
    for (const a of config.combo.slice(0, -1)) expect(a.projectile.range).toBeLessThanOrEqual(14.5);
    for (const a of config.combo) expect(a.range).toBe(a.projectile.range);
    expect(config.combo[0].projectile.range, 'AI 出手的距離內要打得到').toBeGreaterThan(WEAPONS[config.weapon].preferredRange);
    for (const key of Object.values(config.skills)) if (SKILLS[key].projectile) expect(Number.isFinite(SKILLS[key].projectile.range)).toBe(true);
  });
  it('近戰明顯比遠程耐打', () => {
    const average = (w) => { const all = IDS.filter((id) => weaponOf(id) === w).map((id) => createCharacterConfig(pick(id)).stats.maxHp); return all.reduce((a, b) => a + b, 0) / all.length; };
    for (const melee of ['sword', 'greatsword', 'axe']) for (const ranged of ['bow', 'pistol']) expect(average(melee) / average(ranged)).toBeGreaterThan(1.3);
    expect(average('daggers')).toBeGreaterThan(average('bow'));
  });
});

describe('武器抗性', () => {
  it('每個領域六關，六種武器各一次；不會抵擋該關加成的武器', () => {
    for (const { stages } of REGIONS) {
      const wards = stages.map((s) => wardOf(s.id)).filter(Boolean);
      expect([...wards].sort()).toEqual(Object.keys(WEAPONS).sort());
      for (const s of stages) expect(wardOf(s.id)).not.toBe(weaponOf(s.character));
    }
  });
  it('只減免那一種武器的傷害，難度越高減免越多；玩家開打前就看得到', () => {
    const stage = Object.keys(STAGES).find((id) => wardOf(id) === 'pistol');
    const damage = (character, difficulty) => {
      const s = new BattleSimulation(stageFighters(stage, character));
      new StageBattle(s, { stageId: stage, difficulty, seed: 1 });
      const scale = s.player.modifiers.damage(null);
      s.dispose();
      return scale;
    };
    const pistol = ['normal', 'hard', 'extreme'].map((d) => damage('earth_pistol_male', d));
    expect(pistol[0]).toBeLessThanOrEqual(0.75);
    expect(pistol[1]).toBeLessThan(pistol[0]);
    expect(pistol[2]).toBeLessThan(pistol[1]);
    expect(damage('earth_bow_male', 'hard')).toBeGreaterThanOrEqual(1);
    expect(stageEffects(stage, 'hard').debuffs.some((e) => e.weapon === 'pistol' && e.name === '手槍抗性')).toBe(true);
  });
});

describe('Boss 的韌性', () => {
  const boss = () => {
    sim = new BattleSimulation(stageFighters('fire_bow_male', 'fire_sword_male'));
    new StageBattle(sim, { stageId: 'fire_bow_male', difficulty: 'normal', seed: 1 });
    sim.controllers.length = 0;
    return sim.enemy;
  };
  const hit = { damage: 1, direction: { x: 0, z: 1 }, knockback: 0, reaction: 'light' };
  it('要累積比一般角色達三倍才會失衡，但失衡久得多，擊飛也不會提早結束', () => {
    const e = boss();
    expect(e.poise).toBe(BOSS_POISE.max);
    expect(BOSS_POISE.max).toBeGreaterThanOrEqual(POISE.max * 3);
    e.receiveHit({ ...hit, poise: POISE.max });
    expect(e.state.is('Stunned')).toBe(false);
    e.poise = 1;
    expect(e.receiveHit({ ...hit, poise: 10 })).toBe(true);
    run(sim, POISE.staggerDuration + 0.5);
    e.receiveHit({ ...hit, reaction: 'knockback', knockback: 8, poise: 40 });
    run(sim, HIT_REACTIONS.knockback.duration);
    expect(e.state.is('Stunned')).toBe(true);
    run(sim, BOSS_POISE.staggerDuration);
    expect(e.state.is('Stunned')).toBe(false);
    expect(e.poise).toBe(BOSS_POISE.max);
  });
  it('只有試煉的 Boss 不同；玩家與其他模式照舊', () => {
    boss();
    expect(sim.player.poise).toBe(POISE.max);
    sim.dispose();
    sim = createBattle({ player: {}, enemy: {} });
    expect([sim.player.poise, sim.enemy.poise]).toEqual([POISE.max, POISE.max]);
  });
});

describe('普攻追擊', () => {
  /** 對手站在普攻剛好差一點的地方；回傳有沒有打中與往前走了多遠 */
  const swing = (id, gap, prepare = () => {}) => {
    sim = createBattle({ player: pick(id), enemy: {} });
    const { player, enemy } = sim;
    place(sim, player, 0, 0, 0);
    place(sim, enemy, 0, gap, Math.PI);
    prepare(enemy);
    let landed = false;
    sim.events.on('hit', (e) => { landed ||= e.attacker === player; });
    const { windup, active } = player.weapon.attacks[0];
    run(sim, windup + active + 0.05, (i) => setCommand(player, { attack: i === 0, faceYaw: 0 }));
    const moved = player.position.z;
    sim.dispose();
    sim = null;
    return { landed, moved };
  };
  it.each(IDS.filter((id) => /_(sword|greatsword)_/.test(id)))('%s：對手稍微超出距離時會補上一步並打中，貼近時不會多衝', (id) => {
    const { weapon, combo } = createCharacterConfig(pick(id));
    const reach = combo[0].range ?? combo[0].radius;
    const far = swing(id, reach + (combo[0].lunge ?? 0) + 0.9);
    expect(far.landed).toBe(true);
    expect(far.moved).toBeLessThanOrEqual((combo[0].lunge ?? 0) + WEAPONS[weapon].pursuit + 0.15);
    expect(swing(id, 1.2).moved).toBeLessThan(0.65);
  });
  it('不會無限追蹤：太遠或在背後都不生效', () => {
    const id = 'fire_greatsword_male';
    const { combo } = createCharacterConfig(pick(id));
    expect(swing(id, 9).landed).toBe(false);
    expect(swing(id, -3.4).moved).toBeLessThanOrEqual(combo[0].lunge + 0.1);
  });
});

describe('AI 知道自己的招式打得到多遠', () => {
  it('落在對手腳下的招式不受距離限制；突進、範圍與投射物以實際觸及距離為準', () => {
    for (const id of IDS) for (const key of Object.values(CHARACTER_DATABASE[id].skills)) {
      const def = SKILLS[key];
      const [min, max] = skillReach(def);
      expect(max, key).toBeGreaterThanOrEqual(min);
      if (def.strike?.place === 'target') expect(max, key).toBeGreaterThan(12);
      if (def.projectile && def.zone?.place !== 'target') expect(max, key).toBeLessThan(def.projectile.range);
    }
  });
  it('Boss 的範圍強化會讓可用距離一起變遠', () => {
    const id = Object.keys(STAGES).find((s) => SKILLS[CHARACTER_DATABASE[s].skills.ultimate].kind === 'area' && skillReach(SKILLS[CHARACTER_DATABASE[s].skills.ultimate])[1] < 10);
    sim = new BattleSimulation(stageFighters(id, 'fire_sword_male'));
    const before = skillReach(sim.enemy.skills.skills.ultimate)[1];
    boostBossSkills(sim, 'extreme');
    expect(skillReach(sim.enemy.skills.skills.ultimate)[1]).toBeGreaterThan(before * 1.1);
  });

  /** 玩家一直站在遠處；統計 Boss 隔著距離放了哪些招式 */
  const castsFromAfar = (id, distance) => {
    sim = createBattle({ player: pick('water_pistol_male'), enemy: pick(id) });
    const { player, enemy } = sim;
    sim.controllers.push(new AIController({ character: enemy, target: player, profile: bossProfile(id, 'hard'), hazards: sim.combat.hazards, random: createRng(5) }));
    const cast = [];
    sim.events.on('skillStarted', ({ character, skill }) => character === enemy && cast.push(skill.slot));
    run(sim, 25, () => {
      player.hp = player.stats.maxHp;
      enemy.skills.energy = 0;
      place(sim, player, 0, -distance / 2, 0);
      place(sim, enemy, 0, distance / 2, Math.PI);
    });
    return cast;
  };
  const far = 9;
  const melee = IDS.filter((id) => !isRanged(id));
  const capable = melee.filter((id) => ['skill1', 'skill2'].some((s) => { const def = SKILLS[CHARACTER_DATABASE[id].skills[s]]; return skillReach(def)[0] <= far && skillReach(def)[1] >= far; }));
  it('近戰角色裡有夠多人帶著遠程招式', () => expect(capable.length).toBeGreaterThanOrEqual(10));
  it.each(capable)('%s：隔著 9 公尺也會放遠程招式', (id) => {
    expect(castsFromAfar(id, far).length).toBeGreaterThan(0);
  });
});

it('邊退邊打不再是必勝法：Boss 有辦法靠近並還手', () => {
  let near = 0;
  let steps = 0;
  let attacks = 0;
  for (const [n, id] of ['fire_sword_male', 'wind_axe_male', 'earth_greatsword_female', 'thunder_daggers_female'].entries()) {
    sim = createBattle({ player: pick('water_pistol_male'), enemy: pick(id) });
    const { player, enemy } = sim;
    sim.controllers.push(new AIController({ character: enemy, target: player, profile: bossProfile(id, 'hard'), hazards: sim.combat.hazards, random: createRng(n + 3) }));
    for (const event of ['attackStarted', 'skillStarted']) sim.events.on(event, ({ character }) => { if (character === enemy) attacks++; });
    run(sim, 30, () => {
      player.hp = player.stats.maxHp;
      enemy.hp = enemy.stats.maxHp;
      const [x, z] = [player.position.x - enemy.position.x, player.position.z - enemy.position.z];
      const d = Math.hypot(x, z) || 1;
      // 往外退，碰到場邊就沿著邊緣繞
      const edge = Math.hypot(player.position.x, player.position.z) > 11;
      setCommand(player, { attack: true, faceYaw: Math.atan2(-x, -z), moveX: edge ? -z / d : x / d, moveZ: edge ? x / d : z / d });
      steps++;
      if (d < 4) near++;
    });
    sim.dispose();
    sim = null;
  }
  expect(near / steps, '近身的時間比例').toBeGreaterThan(0.3);
  expect(attacks / (steps / 3600), '每分鐘出手次數').toBeGreaterThan(25);
});
